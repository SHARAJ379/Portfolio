// Four records in a chain. The hash of each covers its text and the hash before it, so a change in
// one shows in all that follow. This is the idea of the audit log in BorderMesh, with invented data.
import { motionAllowed } from "../motion.js";

const RECORDS = ["Crate arrives", "Crate: 40 kg", "Crate to bay 2", "Crate leaves"];
const CHANGE = [1, "Crate: 90 kg"]; // what the button does
const START = "0".repeat(64);
const LIVE = "https://sharaj379.github.io/Portfolio/#bordermesh";

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function chain(texts) {
  const hashes = [];
  for (const text of texts) hashes.push(await sha256(`${hashes.at(-1) ?? START}\n${text}`));
  return hashes;
}

export function open(box) {
  const label = '<p class="chain-label"><b>Sample data.</b> Only the audit chain idea, not the document screening.</p>';
  if (!globalThis.crypto?.subtle) {
    box.innerHTML = `${label}<p class="chain-off" role="status">Browsers only allow SHA-256 on a secure page, and this one was opened over plain http. <a href="${LIVE}">Try it on the live site</a></p>`;
    return { stop() {}, close() {} };
  }
  box.innerHTML = `${label}
    <ol class="chain">${RECORDS.map((text, i) => `<li>
      <span class="chain-number" aria-hidden="true">${i + 1}</span>
      <input type="text" maxlength="40" autocomplete="off" spellcheck="false" aria-label="Record ${i + 1}" aria-describedby="chain-hash-${i}">
      <span class="chain-hash" id="chain-hash-${i}"></span></li>`).join("")}</ol>
    <div class="chain-actions"><button type="button"></button><p role="status"></p></div>`;
  const rows = [...box.querySelectorAll("li")].map((element) => ({ element, input: element.querySelector("input"), hash: element.querySelector(".chain-hash") }));
  const button = box.querySelector("button");
  const status = box.querySelector("[role=status]");
  let sealed = [];  // the hashes written down when the records were made
  let job = 0;      // the newest change wins
  let finish = null;

  const pause = (ms) => new Promise((resolve) => {
    if (!motionAllowed()) return resolve();
    const timer = setTimeout(resolve, ms);
    finish = () => { clearTimeout(timer); resolve(); };
  });
  const show = ({ element, hash }, value, broken) => {
    hash.textContent = value.slice(0, 6);
    hash.title = value;
    const news = broken && !element.hasAttribute("data-broken");
    element.toggleAttribute("data-broken", broken);
    if (news && motionAllowed() && !document.hidden) element.animate({ transform: ["none", "translateX(-7px)", "translateX(5px)", "none"] }, { duration: 260 });
    return news;
  };

  // Works the chain out again from what the records say now, and compares it with what was sealed.
  const verify = async () => {
    const mine = ++job;
    finish?.();
    let slow = true;
    const now = await chain(rows.map(({ input }) => input.value));
    if (mine !== job) return;
    const first = now.findIndex((hash, i) => hash !== sealed[i]);
    button.textContent = rows.every(({ input }, i) => input.value === RECORDS[i]) ? `Change record ${CHANGE[0] + 1}` : "Reset";
    if (first >= 0) status.textContent = "";
    for (const [i, row] of rows.entries()) {
      const news = show(row, now[i], first >= 0 && i >= first);
      if (news && slow && i < rows.length - 1) { await pause(330); if (hurried) slow = false; }
      if (mine !== job) return;
    }
    hurried = false;
    status.textContent = first < 0 ? "Chain intact" : `Tampering found at record ${first + 1}`;
    status.toggleAttribute("data-broken", first >= 0);
  };
  let hurried = false;

  const reset = async () => {
    rows.forEach(({ input }, i) => { input.value = RECORDS[i]; });
    if (!sealed.length) sealed = await chain(RECORDS);
    verify();
  };
  button.addEventListener("click", () => {
    if (button.textContent === "Reset") return reset();
    rows[CHANGE[0]].input.value = CHANGE[1];
    verify();
  });
  for (const { input } of rows) input.addEventListener("input", verify);

  button.textContent = `Change record ${CHANGE[0] + 1}`;
  reset();
  return {
    stop() { hurried = true; finish?.(); },
    close() { job += 1; finish?.(); },
  };
}
