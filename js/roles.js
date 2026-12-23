import { motionAllowed, onMotionChange } from "./motion.js";

const HOLD = 2400; // ms each role stays

// Still: the full list, exactly as in the HTML. Moving: one line that turns over like a
// departure board. Its text changes while the line is edge-on, so two roles never show at once.
export function initRoles() {
  const host = document.querySelector("[data-roles]");
  const all = host.textContent.trim();
  const roles = all.split(", ");
  let timer;

  const turnTo = async (line, role) => {
    const flat = "perspective(30rem) rotateX(0deg)";
    await line.animate({ transform: [flat, "perspective(30rem) rotateX(90deg)"] }, { duration: 150, easing: "ease-in", fill: "forwards" }).finished;
    line.textContent = role;
    line.getAnimations().forEach((animation) => animation.cancel());
    line.animate(
      { transform: [-90, 22, -9, 3, 0].map((degrees) => `perspective(30rem) rotateX(${degrees}deg)`), offset: [0, 0.36, 0.62, 0.82, 1] },
      { duration: 620, easing: "ease-out" },
    );
  };

  const render = () => {
    clearInterval(timer);
    if (!motionAllowed()) { host.textContent = all; return; }
    // Screen readers get the full list once, not a line that keeps changing.
    const label = Object.assign(document.createElement("span"), { className: "sr-only", textContent: all });
    const line = Object.assign(document.createElement("span"), { className: "role-now", textContent: roles[0] });
    line.setAttribute("aria-hidden", "true");
    host.replaceChildren(label, line);
    let index = 0;
    timer = setInterval(() => {
      if (document.hidden) return;
      index = (index + 1) % roles.length;
      turnTo(line, roles[index]);
    }, HOLD);
  };
  onMotionChange(render);
  render();
}
