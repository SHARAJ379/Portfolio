// Runs eight real checks, one after another, and stamps on the grade that follows from them.
import { motionAllowed } from "../motion.js";
import { CHECKS, badExample, grade, headline, thisSite } from "./launch-doctor-checks.js";

const MARKS = { true: ["✓", "passed"], false: ["✗", "failed"], null: ["?", "not checked"] };

export function open(box) {
  box.innerHTML = `
    <p class="scan-label">Mini demo, not the <a href="https://github.com/SHARAJ379/Launch-Doctor">full tool</a></p>
    <ol class="scan-list"></ol>
    <div class="scan-side"><p class="scan-what"></p><p class="scan-grade" aria-hidden="true">A-F</p><p class="scan-score"></p></div>
    <p class="scan-why" aria-hidden="true"></p>
    <pre class="scan-prompt" tabindex="0" aria-label="Fix prompt" hidden></pre>
    <div class="scan-actions">
      <button type="button" class="is-main" data-do="site">Scan<span class="scan-more"> this</span> site</button>
      <button type="button" data-do="copy" hidden></button>
      <button type="button" data-do="bad">Break <span class="scan-wide">something</span><span class="scan-tiny">it</span></button>
    </div>
    <p class="sr-only" role="status"></p>`;
  const find = (selector) => box.querySelector(selector);
  const [list, what, stamp, score, prompt, copy, status] = [".scan-list", ".scan-what", ".scan-grade", ".scan-score", ".scan-prompt", '[data-do="copy"]', "[role=status]"].map(find);
  const why = find(".scan-why"); // hidden from screen readers: the status says it
  let job = 0;      // the newest scan wins
  let hurry = null; // ends the pause between two results

  const pause = (ms) => new Promise((resolve) => {
    if (!motionAllowed() || hurry === "all") return resolve();
    const timer = setTimeout(resolve, ms);
    hurry = () => { clearTimeout(timer); hurry = "all"; resolve(); };
  });
  const label = (text) => { copy.innerHTML = text; };
  const rows = () => {
    list.innerHTML = CHECKS.map(({ name }) => `<li><span class="scan-mark" aria-hidden="true">·</span><span class="scan-name">${name}</span><span class="sr-only"></span><span class="scan-note"></span></li>`).join("");
    return [...list.children];
  };

  const scan = async (kind) => {
    const mine = ++job;
    hurry = null;
    box.dataset.state = "scanning";
    box.dataset.scan = kind;
    prompt.hidden = true;
    copy.hidden = true;
    what.textContent = kind === "site" ? "This site" : "Bad example, made up";
    stamp.textContent = "";
    score.textContent = "";
    why.textContent = "";
    delete why.dataset.failed;
    status.textContent = "Scanning";
    const lines = rows();
    const page = kind === "site" ? await thisSite() : badExample();
    const results = [];
    for (const [i, check] of CHECKS.entries()) {
      await pause(i ? 230 : 120);
      if (mine !== job) return;
      const result = { ...check, ...check.run(page) };
      results.push(result);
      const [mark, meaning] = MARKS[result.ok];
      const [sign, , said, note] = lines[i].children;
      sign.textContent = mark;
      said.textContent = ` ${meaning}: `;
      note.textContent = result.note;
      lines[i].dataset.ok = result.ok;
    }
    await pause(350);
    if (mine !== job) return;
    const { letter, score: points, problems, unknown } = grade(results);
    stamp.textContent = letter;
    stamp.dataset.grade = letter;
    score.textContent = `${points}/100`;
    if (motionAllowed() && hurry !== "all") stamp.animate({ transform: ["rotate(-5deg) scale(2.6)", "rotate(-5deg) scale(0.92)", "rotate(-5deg)"], opacity: [0, 1, 1] }, { duration: 340, easing: "ease-in" });
    const found = problems ? ` ${problems} to fix: ${results.filter((r) => r.ok === false).map((r) => r.name).join(", ")}${unknown ? `, ${unknown} not checked` : ""}.` : ""; // the line says it when nothing failed
    why.textContent = headline(results);
    if (problems) why.dataset.failed = "";
    status.textContent = `${what.textContent}: grade ${letter}, ${points} of 100. ${why.textContent}${found}`;
    if (problems) {
      const fixes = results.filter((r) => r.ok === false);
      prompt.textContent = `My web page has ${problems === 1 ? "this problem" : "these problems"}. Fix them one at a time, and tell me what you changed.\n\n${fixes.map((r, i) => `${i + 1}. ${r.critical ? "[critical] " : ""}${r.fix}`).join("\n")}`;
      label('Copy fix<span class="scan-more"> prompt</span>');
      copy.hidden = false;
    }
    const held = document.activeElement;
    box.dataset.state = "done";
    if (box.contains(held) && !held.offsetParent) copy.focus({ preventScroll: true }); // on phones the button just used goes
  };

  box.addEventListener("click", async (event) => {
    const todo = event.target.closest("button")?.dataset.do;
    if (todo === "site" || todo === "bad") return scan(todo);
    if (todo !== "copy") return;
    prompt.hidden = false; // seen as well as copied, so it also helps where copying is not allowed
    prompt.scrollTop = 0;
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      label("Copied");
      status.textContent = "Fix prompt copied";
    } catch {
      getSelection().selectAllChildren(prompt);
      label("Selected");
      status.textContent = "Copying is not allowed here. The fix prompt is selected.";
    }
  });

  rows();
  return {
    stop() { if (typeof hurry === "function") hurry(); },
    close() { job += 1; if (typeof hurry === "function") hurry(); },
  };
}
