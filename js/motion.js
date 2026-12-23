// One place that decides whether things may move.
// Off when the visitor asks for reduced motion, or presses "Pause motion".
const query = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const listeners = new Set();
let paused = false;
try { paused = localStorage.getItem("motion") === "paused"; } catch { /* storage blocked */ }

export const motionAllowed = () => !query.matches && !paused;
export const onMotionChange = (fn) => listeners.add(fn);

function render() {
  const button = document.querySelector("[data-motion-toggle]");
  root.dataset.motion = motionAllowed() ? "on" : "off";
  button.hidden = query.matches;
  button.textContent = paused ? "Play motion" : "Pause motion";
  listeners.forEach((fn) => fn());
}

export function toggleMotion() {
  paused = !paused;
  try { localStorage.setItem("motion", paused ? "paused" : "on"); } catch { /* lasts for this visit */ }
  render();
}

export function initMotion() {
  document.querySelector("[data-motion-toggle]").addEventListener("click", toggleMotion);
  query.addEventListener("change", render);
  render();
}
