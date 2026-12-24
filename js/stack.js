// Point at a skill, or tap it, and the featured projects that use it light up. It works the other
// way round too. Skills that no featured project uses only react to the pointer.
import { motionAllowed } from "./motion.js";

const names = new Intl.ListFormat("en", { type: "conjunction" });

export function initStack() {
  const stack = document.querySelector("[data-stack]");
  const links = [...stack.querySelectorAll(".used-in a")];
  const skills = [...stack.querySelectorAll(".skills li")].map((item) => {
    const projects = (item.dataset.in ?? "").split(" ").filter(Boolean);
    const users = links.filter((link) => projects.includes(link.hash.slice(1)));
    if (!users.length) return { item, users, target: item };
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.append(...item.childNodes);
    button.setAttribute("aria-label", `${button.textContent}, used in ${names.format(users.map((link) => link.lastChild.data))}`);
    item.append(button);
    return { item, users, target: button };
  });

  let picked = null;  // by a tap, a click or the keyboard; stays until the next one
  let pointed = null; // under the cursor: a skill or a project

  const paint = () => {
    const now = pointed ?? picked;
    for (const { item, users, target } of skills) {
      target.classList.toggle("is-lit", now === target || users.includes(now));
      if (item !== target) target.setAttribute("aria-pressed", String(picked === target));
    }
    const users = skills.find(({ target }) => target === now)?.users ?? [now];
    for (const link of links) link.classList.toggle("is-lit", users.includes(link));
  };
  const hop = (target) => {
    if (motionAllowed()) target.animate({ transform: ["none", "translateY(-0.12em) rotate(-2deg)", "none"] }, { duration: 320, easing: "ease-out" });
  };

  for (const target of [...skills.map((skill) => skill.target), ...links]) {
    const skill = !links.includes(target);
    target.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      pointed = target;
      if (skill) hop(target);
      paint();
    });
    target.addEventListener("pointerleave", () => { if (pointed === target) { pointed = null; paint(); } });
    if (skill) target.addEventListener("click", () => { picked = picked === target ? null : target; hop(target); paint(); });
    else for (const type of ["focus", "blur"]) target.addEventListener(type, () => { pointed = type === "focus" && target.matches(":focus-visible") ? target : null; paint(); });
  }
  addEventListener("click", (event) => { if (picked && !event.target.closest(".skills li")) { picked = null; paint(); } });
}
