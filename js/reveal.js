import { motionAllowed } from "./motion.js";

// Entrances only move things that are already visible. If the observer never
// fires, the page simply stays as it is.
const EASE = "cubic-bezier(.2,.8,.2,1)";

function whenSeen(selector, play) {
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach((entry, order) => {
      observer.unobserve(entry.target);
      if (motionAllowed()) play(entry.target, order);
    });
  });
  document.querySelectorAll(selector).forEach((element) => observer.observe(element));
}

const rise = (distance, step) => (element, order) => element.animate(
  { transform: [`translateY(${distance}px)`, "none"] },
  { duration: 700, delay: order * step, easing: EASE, fill: "backwards" },
);

export function initReveals() {
  whenSeen(".section-head .command, h2, .statement, .highlight", rise(32, 0));
  whenSeen(".entry-main", rise(40, 140));
  whenSeen(".card", rise(72, 110));
  whenSeen(".chips", (list) => {
    [...list.children].forEach((chip, i) => chip.animate(
      { transform: ["scaleX(0)", "none"] },
      { pseudoElement: "::before", duration: 600, delay: 150 + i * 90, easing: EASE, fill: "backwards" },
    ));
  });
}
