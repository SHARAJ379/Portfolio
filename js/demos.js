// The demos inside the project windows. A window with data-demo="name" gets a "Try it" button. Only
// then are js/demos/name.js and css/demo-name.css loaded. One demo runs at a time, and it stops when
// its window leaves the screen. Without JavaScript the picture simply stays.
import { motionAllowed, onMotionChange } from "./motion.js";

let running = null; // { card, close, demo }

function loadStyle(name) {
  const href = new URL(`../css/demo-${name}.css`, import.meta.url).href;
  if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.onload = resolve;
    link.onerror = () => { link.remove(); reject(new Error(`${href} did not load`)); };
    document.head.append(link);
  });
}

function prepare(card) {
  const project = card.querySelector("h3").textContent;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "demo-toggle";
  card.querySelector(".window-bar").append(button);
  const box = document.createElement("div");
  box.className = "demo";
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", `${project} demo`);

  const label = (text) => {
    button.textContent = text;
    button.setAttribute("aria-label", `${text}: ${project} demo`);
    button.setAttribute("aria-expanded", String(text === "Close"));
  };
  const close = () => {
    running?.demo?.close();
    running = null;
    box.remove();
    box.replaceChildren();
    delete card.dataset.running;
    label("Try it");
  };
  const open = async () => {
    running?.close();
    const mine = running = { card, close, demo: null };
    card.dataset.running = "";
    card.style.transform = ""; // js/cards.js may have tilted it
    label("Close");
    card.querySelector(".card-stage").append(box);
    const name = card.dataset.demo;
    try {
      const [{ open: start }] = await Promise.all([import(`./demos/${name}.js`), loadStyle(name)]);
      if (running !== mine) return;
      mine.demo = start(box);
      if (document.activeElement === button) [...box.querySelectorAll("button")].find((e) => e.offsetParent)?.focus({ preventScroll: true });
    } catch (error) {
      if (running !== mine) return;
      console.warn(error);
      box.innerHTML = '<p class="demo-failed" role="alert">The demo did not load. Check your connection, then close it and try again.</p>';
    }
  };

  label("Try it");
  button.addEventListener("click", () => (running?.card === card ? close() : open()));
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || running?.card !== card) return;
    close();
    button.focus();
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && running?.card === card) running.demo?.stop();
  }).observe(card);
}

export function initDemos() {
  document.querySelectorAll("[data-demo]").forEach(prepare);
  onMotionChange(() => { if (!motionAllowed()) running?.demo?.stop(); });
}
