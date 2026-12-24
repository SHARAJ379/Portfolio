import { motionAllowed, onMotionChange } from "./motion.js";

const TILT = 7; // degrees at the card's edge

export function initCards() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  for (const card of document.querySelectorAll(".card")) {
    const spot = document.createElement("span");
    spot.className = "card-spot";
    spot.setAttribute("aria-hidden", "true");
    card.prepend(spot);
    let box;
    let point;
    let frame = 0;

    const render = () => {
      frame = 0;
      if (!box) return;
      const x = point.x - box.left;
      const y = point.y - box.top;
      spot.style.transform = `translate(${x}px, ${y}px)`;
      card.style.transform = `perspective(${Math.max(900, box.height * 1.6)}px) rotateX(${(0.5 - y / box.height) * TILT}deg) rotateY(${(x / box.width - 0.5) * TILT}deg)`;
    };
    const reset = () => {
      box = undefined;
      card.classList.remove("is-lit");
      card.style.transform = "";
    };

    card.addEventListener("pointermove", (event) => {
      if (!motionAllowed()) return;
      if (!box) { box = card.getBoundingClientRect(); card.classList.add("is-lit"); }
      point = { x: event.clientX, y: event.clientY };
      frame ||= requestAnimationFrame(render);
    }, { passive: true });
    card.addEventListener("pointerleave", reset);
    addEventListener("scroll", () => { if (box) reset(); }, { passive: true });
    onMotionChange(reset);
  }
}
