import { motionAllowed } from "./motion.js";

// Progress bar, current section in the nav, and the timeline line.
// One scroll listener, one frame, reads before writes.
export function initScroll() {
  const root = document.documentElement;
  const bar = document.querySelector("[data-progress]");
  const links = [...document.querySelectorAll(".site-nav a")];
  const sections = links.map((link) => document.querySelector(link.hash));
  const lines = [...document.querySelectorAll(".entry-line")];
  let queued = false;

  const update = () => {
    queued = false;
    const max = root.scrollHeight - innerHeight;
    const progress = max > 0 ? Math.min(1, scrollY / max) : 0;
    const tops = sections.map((section) => section.getBoundingClientRect().top);
    const fills = lines.map((line) => {
      const box = line.parentElement.getBoundingClientRect();
      return Math.max(0, Math.min(1, (innerHeight * 0.7 - box.top) / box.height));
    });

    let current = tops.findLastIndex((top) => top <= innerHeight * 0.4);
    if (max > 0 && scrollY >= max - 2) current = links.length - 1;
    bar.style.transform = `scaleX(${progress})`;
    links.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    lines.forEach((line, i) => { line.style.transform = `scaleY(${motionAllowed() ? fills[i] : 1})`; });
  };

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
}
