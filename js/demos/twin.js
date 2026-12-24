// Two copies of one small app. Each keeps its logins in its own memory, so the second copy has
// never heard of a visitor who logged in on the first. This is the bug that Twin finds.
import { motionAllowed } from "../motion.js";

const FIX = "Fix: keep logins in a shared store.";

export function open(box) {
  box.innerHTML = `
    <p class="twin-label"><span>Simplified demo</span><a href="https://github.com/SHARAJ379/Twin">Real Twin</a></p>
    <div class="twin-copies">
      ${["A", "B"].map((name) => `<section class="copy" aria-label="Copy ${name}">
        <h4>${name}</h4><p class="copy-answer"></p>
        <p class="copy-words"></p>
        <p class="copy-memory">memory: <b></b></p>
      </section>`).join('<span class="twin-sign" aria-hidden="true">=</span>')}
    </div>
    <p class="twin-line" role="status"></p>
    <div class="twin-actions"><button type="button" class="is-main"></button><button type="button">Restart B</button></div>`;
  const [a, b] = [...box.querySelectorAll(".copy")].map((element) => ({
    element, logins: new Set(), answer: element.querySelector(".copy-answer"), words: element.querySelector(".copy-words"), memory: element.querySelector("b"),
  }));
  const [main, restart] = box.querySelectorAll(".twin-actions button");
  const line = box.querySelector(".twin-line");
  const sign = box.querySelector(".twin-sign");
  let step = "";
  let busy = false;
  let hurry = false;    // set by stop(): jump to the end of what is moving
  let moving = null;

  // Plays an animation and waits for it. Without motion it takes no time.
  const play = async (element, frames, options) => {
    if (hurry || !motionAllowed()) return;
    moving = element.animate(frames, options);
    await moving.finished.catch(() => {});
    moving = null;
  };
  const remember = (copy) => { copy.memory.textContent = copy.logins.size ? "you" : "empty"; };
  const show = (copy, status) => {
    copy.answer.textContent = status;
    copy.element.dataset.answer = status;
    copy.words.textContent = { 200: "knows you", 401: "who are you?" }[status] ?? "";
  };
  const pop = (copy) => play(copy.answer, { transform: ["scale(0.4)", "scale(1.15)", "none"] }, { duration: 320, easing: "ease-out" });

  // A request leaves the button, reaches a copy, and the copy looks into its own memory.
  const request = async (copy, what, log = false) => {
    const parcel = document.createElement("span");
    parcel.className = "twin-request";
    parcel.setAttribute("aria-hidden", "true");
    parcel.textContent = what;
    box.append(parcel);
    const [from, to, own] = [main, copy.element, box].map((element) => element.getBoundingClientRect());
    const at = (r) => `translate(${r.left + r.width / 2 - own.left}px, ${r.top + r.height / 2 - own.top}px) translate(-50%, -50%)`;
    await play(parcel, { transform: [at(from), at(to)] }, { duration: 520, easing: "cubic-bezier(.5,0,.2,1)" });
    parcel.remove();
    if (log) copy.logins.add("you");
    remember(copy);
    show(copy, copy.logins.has("you") ? "200" : "401");
    await pop(copy);
  };

  const go = (next, text, label) => {
    step = next;
    box.dataset.step = next;
    line.textContent = text;
    main.innerHTML = label;
    const hadFocus = document.activeElement === restart;
    restart.hidden = next !== "in";
    if (restart.hidden && hadFocus) main.focus({ preventScroll: true });
  };
  const reset = () => {
    for (const copy of [a, b]) { copy.logins.clear(); remember(copy); show(copy, ""); }
    sign.textContent = "";
    go("start", "One app, two copies. Each has its own memory.", "Log in on A");
  };
  const disagree = async (why) => {
    await request(b, "GET /me");
    sign.textContent = "≠";
    go("apart", `A says 200, B says 401. ${why} ${FIX}`, "Start over");
    line.innerHTML = `<span class="sr-only">A says 200, B says 401. </span>${why} <b>${FIX}</b>`;
    await play(b.element, { transform: ["none", "translateX(-6px)", "translateX(5px)", "translateX(-3px)", "none"] }, { duration: 340 });
  };

  const act = async (work) => {
    if (busy) return;
    busy = true;
    hurry = false;
    await work();
    busy = false;
  };
  main.addEventListener("click", () => act(async () => {
    if (step === "apart") return reset();
    if (step === "in") return disagree("B can't see A's memory.");
    await request(a, "POST /login", true);
    go("in", "A knows you now. Does B?", 'Send <span class="twin-more">request </span>to B');
  }));
  restart.addEventListener("click", () => act(async () => {
    b.logins.clear();
    b.memory.textContent = "restarting";
    await play(b.element, { opacity: [1, 0.15, 0.15, 1] }, { duration: 700 });
    remember(b);
    await disagree("B restarted and forgot you.");
  }));

  reset();
  return {
    stop() { hurry = true; moving?.finish(); },
    close() { hurry = true; moving?.cancel(); },
  };
}
