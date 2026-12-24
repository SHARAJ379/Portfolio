import { motionAllowed, onMotionChange } from "./motion.js";

const TILT = 7; // degrees at the card's edge

export function initCards() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  for (const card of document.querySelectorAll(".card")) {
    let box;
    let point;
    let frame = 0;

    const render = () => {
      frame = 0;
      if (!box || "running" in card.dataset) return;
      const x = point.x - box.left;
      const y = point.y - box.top;
      card.style.transform = `perspective(900px) rotateX(${(0.5 - y / box.height) * TILT}deg) rotateY(${(x / box.width - 0.5) * TILT}deg)`;
    };
    const reset = () => {
      box = undefined;
      card.style.transform = "";
    };

    card.addEventListener("pointermove", (event) => {
      if ("running" in card.dataset) { if (box) reset(); return; } // a demo needs a steady window
      if (!motionAllowed()) return;
      box ??= card.getBoundingClientRect();
      point = { x: event.clientX, y: event.clientY };
      frame ||= requestAnimationFrame(render);
    }, { passive: true });
    card.addEventListener("pointerleave", reset);
    addEventListener("scroll", () => { if (box) reset(); }, { passive: true });
    onMotionChange(reset);
  }
}
