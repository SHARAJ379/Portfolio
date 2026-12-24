// The name and the section symbols are ordinary text and SVG. While this runs, a canvas of
// flakes stands in for them. Whenever it cannot run, or should not (no WebGL, a hidden tab,
// paused motion), it steps aside and the originals show, so nothing depends on it.
import { motionAllowed, onMotionChange } from "../motion.js";
import { createEngine } from "./engine.js";
import { order, trace } from "./forms.js";
import { createInput } from "./input.js";
import { createQuality } from "./quality.js";
import { WORDS } from "./shaders.js";
import { findWords } from "./words.js";

const STEP = 1 / 90;       // s, the longest physics step
const PAUSE = 180;         // ms without scrolling before the flakes gather in one form
const LOOK = 100;          // ms between two looks at where the words are, while the page rests
const FALL = 1500;         // ms to keep drawing once every form is off screen
const IDLE = 20000;        // ms without input before the loop sleeps
const CALM = 2000;         // ms before that, the shimmer starts to fade

const root = document.documentElement;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const breathe = () => new Promise((resolve) => setTimeout(resolve));

let shakeForm = () => {};
export const shake = () => shakeForm();
export let lastFlight = -Infinity; // ms, when flakes were last on their way from form to form

export function initParticles() {
  const canvas = document.querySelector("[data-particle-canvas]");
  const header = document.querySelector(".site-header");
  const elements = [...document.querySelectorAll("[data-form]")];
  let making = null;  // the engine on its way
  let engine = null;  // null until it is made, and again after a lost context
  let shapes = null;  // the traced forms, null when they have to be traced again
  let broken = false; // this browser cannot do it, or not fast enough
  let words = [];     // pieces of text with open ground behind them
  let greeted = false;
  let view = {};
  let colors = {};

  // ---------- Where the forms are ----------

  // Two dials follow the scroll position. A form empties as it nears the header, and the next
  // one fills as it rises into view. "fuller" says which of the two shows more of itself.
  const locate = () => {
    const boxes = elements.map((element) => element.getBoundingClientRect());
    const left = root.scrollHeight - innerHeight - scrollY; // px until the end of the page
    const leaving = (i) => {
      const middle = boxes[i].top + boxes[i].height / 2;
      const begin = Math.min(innerHeight * 0.3, i ? Infinity : middle + scrollY - 16);
      const end = Math.min(begin - 60, view.header + boxes[i].height * 0.1);
      // On a tall screen the last symbols never get that high, so the end of the page will do.
      const lift = i ? Math.max(0, middle - left - end) : 0;
      return clamp((begin + lift - middle) / (begin - end));
    };
    const joining = (i) => clamp((innerHeight * 1.08 - boxes[i].top) / (innerHeight * 0.06 + boxes[i].height * 0.7));

    let from = 0;
    while (from < elements.length - 2 && leaving(from) === 1 && joining(from + 1) === 1) from++;
    const pair = [boxes[from], boxes[from + 1]];
    const [leave, join] = [leaving(from), joining(from + 1)];
    const shown = pair.map((box) => clamp((Math.min(box.bottom, innerHeight) - Math.max(box.top, view.header)) / box.height));
    const fuller = Number(shown[1] > shown[0] || (shown[1] === shown[0] && leave > 0.5));
    return { from, leave, join, boxes: pair, fuller, onScreen: shown[0] + shown[1] > 0 };
  };

  // While the page scrolls, the dials follow it. When it stops, the flakes gather in the
  // fuller form, so nothing is left half dissolved.
  const dials = { from: -1, leave: 0, join: 0 };
  const turnDials = (at, scrolling, seconds) => {
    if (dials.from !== at.from) Object.assign(dials, { from: at.from, leave: at.leave, join: at.join });
    const blend = 1 - Math.exp(-seconds * (scrolling ? 25 : 5));
    for (const name of ["leave", "join"]) {
      const gap = (scrolling ? at[name] : at.fuller) - dials[name];
      dials[name] += Math.abs(gap) < 0.004 ? gap : gap * blend;
    }
  };

  // The boxes of the words in view, as the drawing wants them. Unused places lie far away.
  // Words only move while the page scrolls and shortly after. At rest, a look now and then is enough.
  const range = document.createRange();
  let boxes = null;
  let looked = 0; // ms
  const wordsOnScreen = (now) => {
    if (boxes && now - lastScrolled > 1000 && now - looked < LOOK) return boxes;
    looked = now;
    boxes = new Float32Array(WORDS * 4).fill(-1e4);
    let found = 0;
    for (const element of words) {
      range.selectNodeContents(element);
      // The box of a text has room for accents. The @ stands closer to the rest of the address than that.
      const box = (element.matches(".email-part") ? element : range).getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight || !box.width) continue;
      boxes.set([box.left, box.top, box.right, box.bottom], found * 4);
      if (++found === WORDS) break;
    }
    return boxes;
  };

  const holderBox = () => locate().boxes[Number(dials.leave > 0.5 && dials.join > 0.5)];
  // Snapped to device pixels, so resting flakes stay sharp.
  const corner = (box) => [box.left, box.top].map((value) => Math.round(value * view.ratio) / view.ratio);

  // ---------- Showing and hiding ----------

  const showOriginals = () => {
    delete root.dataset.particles;
    elements.forEach((element) => element.removeAttribute("data-empty"));
  };
  const showFlakes = () => {
    if (root.dataset.particles !== "live") root.dataset.particles = "live";
    elements.forEach((element, i) => {
      const full = i === dials.from ? dials.leave < 1 : i === dials.from + 1 && dials.join === 1;
      if (element.hasAttribute("data-empty") === full) element.toggleAttribute("data-empty", !full);
    });
  };
  const readColors = () => {
    const style = getComputedStyle(root);
    const color = (name) => [1, 3, 5].map((i) => parseInt(style.getPropertyValue(name).trim().slice(i, i + 2), 16) / 255);
    colors = { uInk: color("--text"), uAccent: color("--accent"), uFast: color("--flake-fast"), uGround: color("--bg") };
  };

  // ---------- The loop ----------

  let frame = 0;
  let time = 0;         // s, drives the wind and the sheen
  let shimmer = 0;
  let last = 0;         // ms, the previous frame
  let lastInput = 0;
  let lastSeen = 0;     // when a form was last on screen
  let lastScroll = 0;   // px
  let lastScrolled = 0; // ms

  const render = (now) => {
    frame = requestAnimationFrame(render);
    const passed = Math.max(now - last, 1) / 1000;
    const seconds = Math.min(passed, 0.05);
    last = now;
    time += seconds;
    shimmer += ((now - lastInput < IDLE - CALM ? 1 : 0) - shimmer) * (1 - Math.exp(-seconds * 3));

    const at = locate();
    const scroll = scrollY - lastScroll;
    lastScroll = scrollY;
    if (scroll) lastScrolled = now;
    if (at.onScreen) lastSeen = now;
    turnDials(at, now - lastScrolled < PAUSE, seconds);
    if (dials.leave % 1 || dials.join % 1) lastFlight = now;

    const shared = {
      uFlip: at.from % 2, uLeave: dials.leave, uJoin: dials.join, uTime: time, uScale: view.scale,
      uView: [view.width, view.height], uFromAt: corner(at.boxes[0]), uToAt: corner(at.boxes[1]),
    };
    const touch = input.advance(now, seconds, scroll, view.radius);
    const steps = Math.ceil(seconds / STEP);
    for (let i = 0; i < steps; i++) {
      engine.step(at.from, at.from + 1, { ...shared, ...touch, uDt: seconds / steps, uScroll: i ? 0 : scroll });
    }
    engine.draw(at.from, at.from + 1, { ...shared, ...colors, uCalm: shimmer, uWords: wordsOnScreen(now) });

    showFlakes(); // in the same frame as the first drawing, so the hand-over cannot be seen
    quality.watch(passed);
    if (now - lastInput > IDLE || now - lastSeen > FALL) sleep();
  };

  const sleep = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const wake = () => {
    lastInput = performance.now();
    if (frame || root.dataset.particles !== "live" || !locate().onScreen) return;
    last = lastSeen = lastInput;
    quality.reset();
    frame = requestAnimationFrame(render);
  };
  const input = createInput(wake, (x, y) => {
    if (root.dataset.particles !== "live") return false;
    const box = holderBox();
    return x > box.left - 20 && x < box.right + 20 && y > box.top - 20 && y < box.bottom + 20;
  });

  // ---------- Starting and stopping ----------

  let turn = 0; // a newer start or stop cancels an older one that is still preparing

  const stop = () => {
    turn++;
    sleep();
    showOriginals();
  };
  const giveUp = () => {
    broken = true;
    stop();
  };
  const quality = createQuality(() => { stop(); shapes = null; start(); }, giveUp);

  // In short tasks, so typing and scrolling never wait for this.
  const traceForms = async (outdated) => {
    const size = parseFloat(getComputedStyle(elements[0]).fontSize);
    const accent = getComputedStyle(elements[0].lastElementChild).color;
    const ratio = Math.min(devicePixelRatio || 1, quality.level.sharp);
    const pitch = Math.round(clamp(size / 100, 1.5, 4) * quality.level.coarse * ratio) / ratio;
    view = {
      width: canvas.clientWidth, height: canvas.clientHeight, header: header.offsetHeight, ratio,
      scale: clamp(size / 300, 0.45, 1.1), radius: clamp(size / 4.5, 34, 70),
    };
    const traced = [];
    for (const element of elements) {
      // A small symbol gets finer flakes than the name, or its edges would look ragged.
      const fine = Math.max(1, Math.round((element.getBoundingClientRect().height / 100) * ratio) / ratio) * quality.level.coarse;
      traced.push(trace(element, Math.min(pitch, fine), accent));
      await breathe();
      if (outdated()) return;
    }
    const count = Math.round(traced[0].length * 1.15);
    const ordered = [];
    for (const [i, flakes] of traced.entries()) {
      ordered.push(order(flakes, count, i % 2 === 1));
      await breathe();
      if (outdated()) return;
    }
    engine.resize(view.width, view.height, ratio);
    engine.load(ordered);
    const fine = await engine.rehearse();
    if (outdated()) return;
    broken = !fine;
    shapes = ordered;
  };

  const start = async () => {
    const mine = ++turn;
    const outdated = () => mine !== turn;
    if (broken || frame || !motionAllowed() || document.hidden || matchMedia("(forced-colors: active)").matches) return;

    if (!engine) {
      const font = document.fonts.load("800 1em 'Big Shoulders Display'").catch(() => {});
      making ??= createEngine(canvas);
      const [made] = await Promise.all([making, font]);
      if (outdated()) return;
      engine = made;
      broken = !engine;
    }
    if (!broken && !shapes) await traceForms(outdated);
    if (broken || outdated()) return;

    readColors();
    words = findWords();
    const at = locate();
    Object.assign(dials, { from: at.from, leave: at.fuller, join: at.fuller });
    engine.settle(shapes[at.from + at.fuller], corner(at.boxes[at.fuller]));
    lastScroll = scrollY;
    last = lastInput = lastSeen = performance.now();
    quality.reset();
    frame = requestAnimationFrame(render);
    // The first time, a single wave rolls through the name.
    if (!greeted && at.from + at.fuller === 0) {
      greeted = true;
      const [box] = at.boxes;
      input.ripple(box.left - 420 * view.scale, box.top + box.height * 0.4, -1.9);
    }
  };

  shakeForm = () => {
    if (root.dataset.particles !== "live") return;
    const box = holderBox();
    input.ripple(box.left + box.width * 0.3, box.top + box.height / 2, 1.8);
  };

  // ---------- What it listens to ----------

  onMotionChange(() => (motionAllowed() ? start() : stop()));
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  addEventListener("scroll", wake, { passive: true });
  new MutationObserver(() => { readColors(); wake(); }).observe(root, { attributeFilter: ["data-theme"] });

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault(); // asks the browser to bring it back
    stop();
    making = engine = shapes = null;
  });
  canvas.addEventListener("webglcontextrestored", () => start());

  // The canvas is as tall as the largest viewport, so a phone's address bar moving in and out
  // changes nothing here.
  const measure = () => [canvas.clientWidth, canvas.clientHeight, devicePixelRatio,
    ...elements.map((element) => Math.round(element.getBoundingClientRect().height))].join();
  let known = measure();
  let settling = 0;
  const resized = new ResizeObserver(() => {
    const size = measure();
    if (size === known) return;
    known = size;
    stop();
    shapes = null;
    clearTimeout(settling);
    settling = setTimeout(start, 150);
  });
  resized.observe(canvas);
  resized.observe(document.body);

  // Start once the browser reports its first paint. The text comes first, and by then the
  // graphics process is awake: asking for WebGL sooner can freeze the page for 300 ms.
  new PerformanceObserver((list, observer) => {
    observer.disconnect();
    start();
  }).observe({ type: "paint", buffered: true });
}
