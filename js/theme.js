import { motionAllowed } from "./motion.js";

const BAR_COLOR = { dark: "#17181a", light: "#f4ecdc" };
const root = document.documentElement;

export const currentTheme = () => (root.dataset.theme === "dark" ? "dark" : "light");

export function setTheme(theme) {
  root.dataset.theme = theme;
  try { localStorage.setItem("theme", theme); } catch { /* storage blocked: lasts for this visit */ }
  render();
}

// The new theme spreads as a circle from the button. Without view transitions, or without motion, it
// is simply there. Returns the new theme, because the page may only change a moment later.
export function toggleTheme() {
  const other = () => (currentTheme() === "dark" ? "light" : "dark");
  const change = () => setTheme(other());
  const next = other();
  if (!document.startViewTransition || !motionAllowed()) {
    change();
    return next;
  }
  const box = document.querySelector("[data-theme-toggle]").getBoundingClientRect();
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.dataset.themeChange = ""; // css/styles.css: no fade, and the colours of the page change at once
  const transition = document.startViewTransition(change);
  transition.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 620, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
  )).catch(() => { /* skipped, for instance by a second press: the theme has changed all the same */ });
  transition.finished.finally(() => { if (transition === latest) delete root.dataset.themeChange; });
  latest = transition;
  return next;
}
let latest = null;

function render() {
  const theme = currentTheme();
  document.querySelector('meta[name="theme-color"]').content = BAR_COLOR[theme];
  document.querySelector("[data-theme-toggle]").firstChild.data = theme === "dark" ? "Light" : "Dark";
}

export function initTheme() {
  const button = document.querySelector("[data-theme-toggle]");
  button.addEventListener("click", toggleTheme);
  render();
}
