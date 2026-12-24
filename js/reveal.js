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
  // The layers slide in from alternate sides and stack up.
  whenSeen(".stack-group", (layer, order) => layer.animate(
    { transform: [`translateX(${[...layer.parentElement.children].indexOf(layer) % 2 ? 48 : -48}px)`, "none"] },
    { duration: 700, delay: order * 110, easing: EASE, fill: "backwards" },
  ));
}
