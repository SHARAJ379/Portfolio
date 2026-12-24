// The history of this site, drawn faintly behind the page. Every dot is a merged pull request from
// data/pulls.json. The line draws itself as the page is scrolled. Near the cursor or a tap, a dot
// glows and shows its title, which is a link.
import { motionAllowed, onMotionChange } from "../motion.js";
import { lastFlight } from "../particles/index.js";
import { initLight } from "./light.js";
import { layGraph } from "./route.js";

const FRONT = 0.8;  // how far down the window the line has got, as a part of its height
const PULL = 3;     // per second; how eagerly it catches up
const REST = 600;   // ms that everything here stays still after the flakes have landed
const NEAR = 140;   // px from a dot at which it starts to glow
const HERE = 56;    // px at which it shows its title

const make = (name, attributes) => {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const key in attributes) element.setAttribute(key, attributes[key]);
  return element;
};

export async function initBackground() {
  if (document.readyState !== "complete") await new Promise((resolve) => addEventListener("load", resolve, { once: true }));
  await document.fonts.ready;
  await new Promise((resolve) => (window.requestIdleCallback ?? setTimeout)(resolve));
  const glide = initLight();
  const pulls = await fetch(new URL("../../data/pulls.json", import.meta.url)).then((answer) => answer.json()).catch(() => []);

  const graph = document.createElement("div");
  graph.className = "graph";
  graph.innerHTML = '<svg aria-hidden="true"></svg><nav aria-label="Merged pull requests of this site"><ol></ol></nav>';
  const [svg, list] = [graph.firstChild, graph.querySelector("ol")];
  document.querySelector("main").after(graph);

  let lines = [];  // { path, from, to }: the main line first, then the branches
  let dots = [];   // { x, y, line, part, mark, link }
  let front = 0;   // px down the page that the line has reached
  let frame = 0;
  let last = 0;

  const paint = () => {
    for (const line of lines) {
      const part = Math.min(1, Math.max(0, (front - line.from) / (line.to - line.from)));
      if (part !== line.part) line.path.style.strokeDasharray = `${line.part = part} 2`;
    }
    for (const dot of dots) {
      const reached = dot.line ? dot.line.part >= dot.part : front >= dot.y;
      if (reached !== dot.reached) dot.mark.toggleAttribute("data-reached", dot.reached = reached);
    }
  };

  // What has been drawn stays drawn. At the end of the page the line gets there too.
  const goal = () => {
    const end = lines[0].to;
    if (!motionAllowed() || scrollY + innerHeight > end - 4) return end;
    return Math.max(front, scrollY + innerHeight * FRONT);
  };
  const step = (now) => {
    frame = 0;
    const moves = motionAllowed();
    if (moves && now - lastFlight < REST) { last = 0; frame = requestAnimationFrame(step); return; }
    const seconds = last ? Math.min((now - last) / 1000, 0.05) : 0.01;
    last = now;
    const aim = goal();
    front = moves && aim - front > 0.5 ? front + (aim - front) * (1 - Math.exp(-seconds * PULL)) : aim;
    paint();
    const gliding = moves && glide(seconds);
    if (front < aim || gliding) frame = requestAnimationFrame(step); else last = 0;
  };
  const follow = () => { if (!frame && lines.length) frame = requestAnimationFrame(step); };

  const lay = () => {
    const width = document.documentElement.clientWidth;
    const height = document.body.offsetHeight;
    const gutter = parseFloat(getComputedStyle(document.querySelector(".site-header")).paddingRight);
    const x = Math.round(width - gutter / 2);
    const found = layGraph(pulls, width, height, x, matchMedia("(min-width: 56.01rem)").matches);
    const draw = (d, className) => make("path", { d, class: className, pathLength: 1 });
    lines = [{ path: draw(`M${x} 0V${height}`, "graph-line"), from: 0, to: height }, ...found.branches.map(({ path, from, to }) => ({ path: draw(path, "graph-line"), from, to }))];
    dots = found.dots.map(({ pull, x, y, line, part, left }) => {
      const mark = make("circle", { cx: x, cy: y, r: 5, class: "graph-dot" });
      const item = document.createElement("li");
      const link = document.createElement("a");
      const title = document.createElement("span");
      title.textContent = `#${pull.number} ${pull.title}`;
      link.setAttribute("aria-label", title.textContent); // the title itself is hidden until it is asked for
      link.href = pull.url;
      link.style.left = `${x}px`;
      link.style.top = `${y}px`;
      link.classList.toggle("opens-left", left);
      link.append(title);
      item.append(link);
      return { x, y, line: line === null ? null : lines[line + 1], part, mark, link, item };
    });
    svg.replaceChildren(...lines.map((line) => line.path), ...dots.map((dot) => dot.mark));
    list.replaceChildren(...dots.map((dot) => dot.item));
    shown = null;
    paint();
    follow();
  };

  // ---------- Titles ----------

  let shown = null;
  const show = (dot) => {
    if (dot === shown) return;
    shown?.link.removeAttribute("data-shown");
    shown = dot;
    shown?.link.setAttribute("data-shown", "");
  };
  const nearest = (event) => {
    let [best, distance] = [null, Infinity];
    for (const dot of dots) {
      if (!dot.reached) continue;
      const away = Math.hypot(dot.x - event.pageX, dot.y - event.pageY);
      const near = Math.max(0, 1 - away / NEAR).toFixed(2);
      if (near !== dot.near) dot.link.style.setProperty("--near", dot.near = near);
      if (away < distance) [best, distance] = [dot, away];
    }
    return [best, distance];
  };
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || event.target.closest?.(".graph a")) return;
    const [dot, distance] = nearest(event);
    show(distance < HERE ? dot : null);
  }, { passive: true });
  // A tap beside a link or a button shows the title of the dot next to it. The dots themselves
  // let every touch through, so they never get in the way of a tap or a scroll.
  addEventListener("click", (event) => {
    if (event.pointerType === "mouse" || event.target.closest("a, button, input, dialog")) return;
    const [dot, distance] = nearest(event);
    show(distance < HERE ? dot : null);
  });
  addEventListener("keydown", (event) => { if (event.key === "Escape") show(null); });

  let settling = 0;
  new ResizeObserver(() => { clearTimeout(settling); settling = setTimeout(lay, lines.length ? 200 : 0); }).observe(document.body);
  addEventListener("scroll", follow, { passive: true });
  onMotionChange(follow);
}
