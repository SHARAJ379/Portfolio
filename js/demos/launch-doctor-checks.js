// The checks of the Launch Doctor demo. They get a page to look at and never know whether it is this
// site or the bad example, so both are judged by the same code.
//   page = { doc, url, files }   doc: a Document, url: a URL, files: [{ name, text }] or null if unreadable
// A check returns { ok, note, fix }. ok is true, false, or null when it could not be checked.
// why says what a failure means to someone who is not technical.
const KEYS = [ // from the real tool: patterns that only match real-looking keys
  /\b[sr]k_live_[0-9a-zA-Z]{20,}/, /\bsk-ant-[A-Za-z0-9_-]{20,}/, /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, /\bAIza[0-9A-Za-z_-]{35}(?![0-9A-Za-z_-])/, /\bgh[pousr]_[A-Za-z0-9]{36,}/,
  /\bwhsec_[A-Za-z0-9]{24,}/, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s+[A-Za-z0-9+/=]{40,}/,
];
const all = (doc, selector) => [...doc.querySelectorAll(selector)];
const words = (value) => (value ?? "").trim();
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function named(element, doc) {
  const by = words(element.getAttribute("aria-labelledby")).split(/\s+/).map((id) => (id ? words(doc.getElementById(id)?.textContent) : "")).join("");
  if (by || words(element.getAttribute("aria-label")) || words(element.getAttribute("title"))) return true;
  if (words(element.textContent)) return true;
  return all(element, "img[alt], svg[aria-label]").some((picture) => words(picture.getAttribute("alt") ?? picture.getAttribute("aria-label")));
}

export const CHECKS = [
  { name: "HTTPS", critical: true, why: "The page is not encrypted, so others could read or change it.", run: ({ url }) => (url.protocol === "https:"
    ? { ok: true, note: "encrypted connection" }
    : { ok: false, note: "opened over plain http", fix: "The site can be opened over plain http. Redirect every request to https." }) },
  { name: "Exposed keys", critical: true, why: "A secret key was left in the page, so anyone could copy it and use the account.", run: ({ files }) => {
    if (!files) return { ok: null, note: "a file could not be read" };
    for (const { name, text } of files) {
      const key = KEYS.map((pattern) => text.match(pattern)?.[0]).find(Boolean);
      if (key) return { ok: false, note: `a live key in ${name}`, fix: `A secret key (${key.slice(0, 8)}…) is in ${name}, where every visitor can read it. I will replace the key with a new one first. Then move the call that uses it to the server and read the key from an environment variable.` };
    }
    return { ok: true, note: `none in ${count(files.length, "file")}` };
  } },
  { name: "Mixed content", why: "Part of the page is not encrypted, so someone could swap it.", run: ({ doc, url }) => {
    if (url.protocol !== "https:") return { ok: null, note: "only shows on https" };
    const loads = all(doc, "img[src], script[src], iframe[src], video[src], audio[src], source[src], link[rel~=stylesheet][href], link[rel~=preload][href], link[rel~=icon][href]");
    const plain = loads.filter((e) => new URL(e.getAttribute("src") ?? e.getAttribute("href"), url).protocol === "http:");
    return plain.length
      ? { ok: false, note: `${count(plain.length, "file")} over plain http`, fix: `These files load over plain http: ${plain.map((e) => e.getAttribute("src") ?? e.getAttribute("href")).join(", ")}. Load them over https.` }
      : { ok: true, note: "all files over https" };
  } },
  { name: "Search info", why: "The page lacks a title or summary, so searches may show it badly.", run: ({ doc }) => {
    const missing = [!words(doc.querySelector("title")?.textContent) && "title", !words(doc.querySelector('meta[name="description"]')?.content) && "description"].filter(Boolean);
    return missing.length
      ? { ok: false, note: `no ${missing.join(", no ")}`, fix: `The page has no ${missing.join(" and no ")}. Add what is missing to the head, so search results can describe the page.` }
      : { ok: true, note: "title and description" };
  } },
  { name: "Image text", why: "A picture has no description, so blind visitors miss what it shows.", run: ({ doc }) => {
    const pictures = all(doc, "img, svg").filter((e) => !e.parentElement.closest("svg"));
    const silent = pictures.filter((e) => (e.localName === "img" ? !e.hasAttribute("alt") : !e.closest("[aria-hidden=true]") && !words(e.getAttribute("aria-label")) && !e.querySelector("title")));
    return silent.length
      ? { ok: false, note: `${count(silent.length, "picture")} without`, fix: `${count(silent.length, "picture has", "pictures have")} no text for screen readers. Add an alt attribute that says what each one shows, or alt="" if it is only decoration.` }
      : { ok: true, note: `${count(pictures.length, "picture")}, all covered` };
  } },
  { name: "Form labels", why: "A form box has no label, so some people cannot tell what to type.", run: ({ doc }) => {
    const fields = all(doc, "input:not([type=hidden], [type=submit], [type=button], [hidden]), select, textarea");
    const silent = fields.filter((e) => !(e.closest("label") && words(e.closest("label").textContent)) && !(e.id && words(doc.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent)) && !named(e, doc));
    return silent.length
      ? { ok: false, note: `${count(silent.length, "field")} without`, fix: `${count(silent.length, "form field has", "form fields have")} no label. A placeholder is not enough. Add a <label> to each field.` }
      : { ok: true, note: `${count(fields.length, "field")}, all labelled` };
  } },
  { name: "Button names", why: "A button or link has no name, so blind people cannot use it well.", run: ({ doc }) => {
    const targets = all(doc, "button, a[href]").filter((e) => !e.hidden);
    const silent = targets.filter((e) => !named(e, doc));
    return silent.length
      ? { ok: false, note: `${count(silent.length, "button")} without`, fix: `${count(silent.length, "button or link has", "buttons or links have")} no name, so a screen reader only says "button". Add text or an aria-label.` }
      : { ok: true, note: `${targets.length} buttons and links` };
  } },
  { name: "Page setup", why: "Basic settings are missing, so the page may display or read wrongly.", run: ({ doc }) => {
    const missing = [!words(doc.documentElement.lang) && "language", !/width=device-width/.test(doc.querySelector('meta[name="viewport"]')?.content ?? "") && "phone size"].filter(Boolean);
    return missing.length
      ? { ok: false, note: `no ${missing.join(", no ")} set`, fix: `The page does not set its ${missing.join(" or its ")}. ${[missing.includes("language") && "Add lang to <html>.", missing.includes("phone size") && "Add a viewport meta tag with width=device-width."].filter(Boolean).join(" ")}` }
      : { ok: true, note: "language and phone size" };
  } },
];

// The rules of the real tool (src/grade.ts): a critical problem is always an F, a warning costs 15 points,
// and an A means nothing is left to fix. What could not be checked never counts as passed.
export function grade(results) {
  const critical = results.filter((r) => r.ok === false && r.critical).length;
  const warnings = results.filter((r) => r.ok === false && !r.critical).length;
  const unknown = results.filter((r) => r.ok === null).length;
  let score = Math.max(0, 100 - 50 * critical - 15 * warnings);
  if (critical) score = Math.min(score, 39);
  else score = Math.min(Math.max(score, 40), warnings || unknown ? 89 : 100);
  const letter = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  return { letter, score, problems: critical + warnings, unknown };
}

// One line about the failure that matters most.
const WORST_FIRST = ["Exposed keys", "HTTPS", "Mixed content", "Form labels", "Button names", "Page setup", "Image text", "Search info"];

export function headline(results) {
  const worst = WORST_FIRST.map((name) => results.find((r) => r.name === name && r.ok === false)).find(Boolean);
  if (worst) return worst.why;
  return results.some((r) => r.ok === null) ? "Nothing failed, but not everything could be checked." : "All checks passed: nothing to fix.";
}

// This page as it is now, and the text of every file of this site that it has loaded.
export async function thisSite() {
  const own = performance.getEntriesByType("resource").map((entry) => entry.name)
    .filter((name) => name.startsWith(location.origin) && /\.(m?js|css|json)$/.test(new URL(name).pathname));
  const addresses = [...new Set([location.href.split("#")[0], ...own])];
  const files = await Promise.all(addresses.map(async (address) => {
    const answer = await fetch(address, { cache: "force-cache" });
    if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
    return { name: new URL(address).pathname.split("/").pop() || "index.html", text: await answer.text() };
  })).catch(() => null);
  return { doc: document, url: new URL(location.href), files };
}

// A small shop page full of mistakes. It is only parsed: nothing in it runs or loads. The key is put
// together here, so that no scanner takes it for a real one in this repo.
export function badExample() {
  const key = ["sk", "live", "ThisIsMadeUpForTheDemo00"].join("_");
  const html = `<!doctype html><html><head><title>Sock Shop</title><meta name="viewport" content="width=device-width"></head><body>
    <h1>Sock Shop</h1><img src="http://cdn.sock-shop.example/socks.jpg"><button><svg viewBox="0 0 9 9" aria-hidden="true"></svg></button>
    <form><input type="email" placeholder="Email"><input type="text" placeholder="Name"><button>Buy</button></form>
    <script>pay("${key}")</script></body></html>`;
  return { doc: new DOMParser().parseFromString(html, "text/html"), url: new URL("https://sock-shop.example/"), files: [{ name: "index.html", text: html }] };
}
