import { motionAllowed, onMotionChange } from "./motion.js";

const GLYPHS = "ABCDEFGHKLMNPRSTXYZ0123456789$#/<>";
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

// Each letter gets a reel of random glyphs that spins (transform only) and lands
// on the real one. The h1 text itself never changes, so layout cannot shift.
export async function scrambleName() {
  if (!motionAllowed()) return;
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
  if (!motionAllowed()) return;

  const title = document.querySelector("h1");
  const box = title.getBoundingClientRect();
  const layer = document.createElement("span");
  layer.className = "reels";
  layer.setAttribute("aria-hidden", "true");
  const spins = [];

  for (const line of title.querySelectorAll("[data-line]")) {
    const text = line.firstChild;
    const lineBox = line.getBoundingClientRect();
    for (let i = 0; i < text.length; i++) {
      const letter = text.data[i].toUpperCase();
      if (letter === " ") continue;
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const at = range.getBoundingClientRect();

      const cell = document.createElement("span");
      cell.className = "reel";
      cell.style.cssText = `left:${at.left - box.left}px;top:${lineBox.top - box.top}px;width:${at.width}px;height:${lineBox.height}px;color:${getComputedStyle(line).color}`;
      const strip = document.createElement("span");
      const steps = 5 + Math.floor(Math.random() * 4);
      strip.textContent = [letter, ...Array.from({ length: steps }, glyph)].join("\n");
      cell.append(strip);
      layer.append(cell);
      spins.push([strip, steps * lineBox.height, spins.length]);
    }
  }

  title.append(layer);
  title.classList.add("is-rolling");
  const done = spins.map(([strip, distance, index]) => strip.animate(
    { transform: [`translateY(${-distance}px)`, "none"] },
    { duration: 650 + index * 45, easing: "cubic-bezier(.15,.8,.2,1)", fill: "backwards" },
  ).finished);
  await Promise.allSettled(done);
  title.classList.remove("is-rolling");
  layer.remove();
}

export function initRoles() {
  const host = document.querySelector("[data-roles]");
  const all = host.textContent.trim();
  const roles = all.split(", ");
  let timer;
  let index = 0;

  const show = () => {
    const [previous, next] = [host.querySelector(".is-current"), host.querySelectorAll(".role-item")[index]];
    previous?.classList.remove("is-current");
    next.classList.add("is-current");
    const options = { duration: 350, easing: "cubic-bezier(.2,.8,.2,1)" };
    previous?.animate({ transform: ["none", "translateY(-60%)"], opacity: [1, 0] }, options);
    next.animate({ transform: ["translateY(60%)", "none"], opacity: [0, 1] }, options);
  };

  // Still: the full list. Moving: one role at a time, full list for screen readers.
  const render = () => {
    clearInterval(timer);
    if (!motionAllowed()) { host.textContent = all; return; }
    const label = Object.assign(document.createElement("span"), { className: "sr-only", textContent: all });
    const stage = Object.assign(document.createElement("span"), { className: "role-stage" });
    stage.setAttribute("aria-hidden", "true");
    index = 0;
    stage.append(...roles.map((role, i) => Object.assign(document.createElement("span"), {
      className: i === 0 ? "role-item is-current" : "role-item", textContent: role,
    })));
    host.replaceChildren(label, stage);
    timer = setInterval(() => {
      if (document.hidden) return;
      index = (index + 1) % roles.length;
      show();
    }, 2400);
  };
  onMotionChange(render);
  render();
}
