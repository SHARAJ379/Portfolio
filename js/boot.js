// First-visit intro. The inline script in <head> sets data-boot, so the overlay
// is there from the first paint. CSS removes it after 4s if this never runs.
const PROMPT = "sharaj@bangalore:~$ whoami";
const TYPE_MS = 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function playBoot() {
  const root = document.documentElement;
  if (!("boot" in root.dataset)) return;
  const overlay = document.querySelector("[data-boot-overlay]");
  const line = overlay.querySelector("[data-boot-line]");
  const answer = overlay.querySelector("[data-boot-answer]");
  const events = ["keydown", "wheel", "touchmove"];

  let skipped = false;
  let skip;
  const skipping = new Promise((resolve) => { skip = () => { skipped = true; resolve(); }; });
  overlay.querySelector("button").addEventListener("click", skip);
  events.forEach((name) => addEventListener(name, skip, { passive: true }));

  const type = async () => {
    const start = performance.now();
    while (!skipped) {
      const shown = Math.min(PROMPT.length, Math.ceil(((performance.now() - start) / TYPE_MS) * PROMPT.length));
      line.textContent = PROMPT.slice(0, shown);
      if (shown === PROMPT.length) break;
      await wait(30);
    }
    await wait(250);
    if (skipped) return;
    answer.textContent = "Sharaj R Shetty";
    await wait(450);
  };

  await Promise.race([type(), skipping]);
  events.forEach((name) => removeEventListener(name, skip));
  overlay.animate(
    { transform: ["none", "translateY(-100%)"] },
    { duration: skipped ? 150 : 350, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" },
  ).finished.then(() => { delete root.dataset.boot; });
}
