// One line through the jobs. It runs from dot to dot, turns under the last role and ends in the
// hackathon block. It follows the scroll position, glows at its tip and lights each role it reaches.
import { motionAllowed, onMotionChange } from "./motion.js";

const REACH = 0.66;  // how far down the window the tip stays, as a part of its height
const TURN = 0.28;   // the last stretch, sideways, takes this much more scrolling
const BEND = 32;     // px, radius of the turn
const PULL = 9;      // per second; how eagerly the tip catches up with the scroll position
const LIGHTS = 10;   // soft lights in a row behind the tip, each one smaller and dimmer
const APART = 0.55;  // the way from one light to the next, as a part of its radius

const make = (name, attributes) => {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const key in attributes) element.setAttribute(key, attributes[key]);
  return element;
};

export function initTimeline() {
  const host = document.querySelector("[data-timeline]");
  const entries = [...host.querySelectorAll(".entry")];
  const dots = [...host.querySelectorAll(".entry-dot")];
  const block = host.querySelector(".highlight");

  const svg = make("svg", { class: "line", "aria-hidden": "true" });
  const rail = make("path", { class: "line-rail" });
  const drawnLines = ["line-glow", "line-glow line-glow-near", "line-core"].map((name) => make("path", { class: name }));
  const core = drawnLines.at(-1);
  const lights = Array.from({ length: LIGHTS }, (_, i) => make("image", { opacity: ((1 - i / LIGHTS) ** 1.6).toFixed(2) }));
  const tip = make("circle", { class: "line-tip", r: 5 });
  const comet = make("g", { class: "line-comet" });
  comet.append(...lights, tip);
  svg.append(rail, ...drawnLines, comet);
  host.prepend(svg);
  host.dataset.timeline = "drawn"; // the plain line of the stylesheet makes room

  // One soft light, as a small picture. Gradients drawn in place froze the first frame that
  // showed them.
  const shine = () => {
    const picture = document.createElement("canvas");
    picture.width = picture.height = 96;
    const pen = picture.getContext("2d", { willReadFrequently: true }); // drawn without the graphics chip, which would hold up the first frame
    const light = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
    pen.fillStyle = getComputedStyle(core).stroke;
    for (const [at, strength] of [[0, 0.5], [0.4, 0.17], [1, 0]]) light.addColorStop(at, `rgb(0 0 0 / ${strength})`);
    pen.fillRect(0, 0, 96, 96);
    pen.globalCompositeOperation = "destination-in";
    pen.fillStyle = light;
    pen.fillRect(0, 0, 96, 96);
    const address = picture.toDataURL();
    for (const one of lights) one.setAttribute("href", address);
  };

  let top = 0;       // px from the top of the host to the first dot
  let stops = [];    // px along the line to each dot
  let straight = 0;  // px of the line before its turn
  let total = 0;
  let radius = 0;    // of the first light
  let drawn = 0;
  let frame = 0;
  let last = 0;

  // Reads the layout and lays the line through it.
  const lay = () => {
    const area = host.getBoundingClientRect();
    const middles = dots.map((dot) => { const box = dot.getBoundingClientRect(); return [box.left - area.left + box.width / 2, box.top - area.top + box.height / 2]; });
    const text = entries[0].querySelector("h3").getBoundingClientRect().left - area.left;
    const end = block.getBoundingClientRect();
    const right = end.left - area.left;
    const [x] = middles[0];
    const sideways = right > x + 2 * BEND; // on wide screens the block stands to the right
    const y = end.top - area.top + (sideways ? end.height / 2 : 0);
    top = middles[0][1];
    const path = sideways ? `M${x} ${top}V${y - BEND}Q${x} ${y} ${x + BEND} ${y}H${right}` : `M${x} ${top}V${y}`;
    for (const line of [rail, ...drawnLines]) line.setAttribute("d", path);
    total = core.getTotalLength();
    straight = sideways ? y - BEND - top : total;
    stops = middles.map((middle) => middle[1] - top);
    radius = Math.min(64, text - x); // the light never reaches the words
    lights.forEach((one, i) => {
      const size = radius * (1 - 0.6 * i / LIGHTS);
      for (const [name, value] of [["width", 2 * size], ["height", 2 * size], ["x", -size], ["y", -size]]) one.setAttribute(name, value);
    });
  };

  const goal = () => {
    if (!motionAllowed()) return total;
    const y = innerHeight * REACH - host.getBoundingClientRect().top - top;
    const turned = Math.max(0, Math.min(1, (y - straight) / (innerHeight * TURN)));
    return Math.max(0, Math.min(straight, y)) + (total - straight) * turned;
  };

  const paint = () => {
    for (const line of drawnLines) line.style.strokeDasharray = `${drawn} ${total + 9}`;
    const moving = drawn > 0 && drawn < total;
    comet.style.opacity = moving ? 1 : 0;
    if (moving) {
      const put = (element, length) => { const point = core.getPointAtLength(length); element.setAttribute("transform", `translate(${point.x} ${point.y})`); };
      lights.forEach((one, i) => put(one, Math.max(0, drawn - i * APART * radius)));
      put(tip, drawn);
    }
    entries.forEach((entry, i) => entry.toggleAttribute("data-waiting", drawn < stops[i]));
    block.toggleAttribute("data-waiting", drawn < total);
  };

  const step = (now) => {
    const gap = goal() - drawn;
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    drawn = Math.abs(gap) < 0.5 ? drawn + gap : drawn + gap * (1 - Math.exp(-seconds * PULL));
    paint();
    frame = gap ? requestAnimationFrame(step) : 0;
  };
  const follow = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const settle = () => { lay(); drawn = goal(); paint(); };

  shine();
  settle();
  new MutationObserver(shine).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  addEventListener("scroll", follow, { passive: true });
  onMotionChange(settle);
  new ResizeObserver(settle).observe(host);
}
