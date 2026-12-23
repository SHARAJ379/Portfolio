import { toggleTheme } from "./theme.js";
import { toggleMotion } from "./motion.js";
import { focusTerminal } from "./terminal.js";
import { goTo } from "./navigate.js";

const label = (element) => element.textContent.trim();

function buildItems() {
  const jump = (name, id, kind) => ({ name, kind, run: () => goTo(id) });
  return [
    jump("Top", "top", "Section"),
    ...[...document.querySelectorAll(".site-nav a")].map((a) => jump(label(a), a.hash.slice(1), "Section")),
    ...[...document.querySelectorAll(".card")].map((card) => jump(label(card.querySelector("h3")), card.id, "Project")),
    { name: "Use the terminal", kind: "Action", run: focusTerminal },
    { name: "Switch theme", kind: "Action", run: toggleTheme },
    { name: "Pause or play motion", kind: "Action", run: toggleMotion },
  ];
}

export function initPalette() {
  const dialog = document.querySelector("[data-palette]");
  const input = dialog.querySelector("input");
  const list = dialog.querySelector("[role=listbox]");
  const empty = dialog.querySelector("[data-palette-empty]");
  const opener = document.querySelector("[data-palette-open]");
  const items = buildItems();
  let shown = [];
  let active = 0;

  const mark = (index) => {
    active = index;
    [...list.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === active)));
    const option = list.children[active];
    if (option) { input.setAttribute("aria-activedescendant", option.id); option.scrollIntoView({ block: "nearest", behavior: "instant" }); }
    else input.removeAttribute("aria-activedescendant");
  };

  const choose = (item) => {
    dialog.close();
    item?.run();
  };

  const render = () => {
    const query = input.value.trim().toLowerCase();
    shown = items.filter((item) => `${item.name} ${item.kind}`.toLowerCase().includes(query));
    list.replaceChildren(...shown.map((item, i) => {
      const option = document.createElement("li");
      option.id = `palette-option-${i}`;
      option.setAttribute("role", "option");
      const kind = Object.assign(document.createElement("span"), { textContent: item.kind });
      option.append(item.name, " ", kind);
      option.addEventListener("click", () => choose(item));
      option.addEventListener("pointermove", () => { if (i !== active) mark(i); });
      return option;
    }));
    empty.textContent = shown.length ? "" : "No match.";
    mark(0);
  };

  const open = () => {
    input.value = "";
    // On a touch screen the menu opens without the on-screen keyboard, which would cover half of it.
    input.inputMode = matchMedia("(pointer: coarse)").matches ? "none" : "text";
    dialog.showModal();
    render();
    // Start at the section the visitor is in.
    const here = document.querySelector(".site-nav [aria-current]");
    if (here) mark(shown.findIndex((item) => item.name === label(here)));
  };

  addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (dialog.open) dialog.close(); else open();
  });
  opener.addEventListener("click", open);
  input.addEventListener("input", render);
  // A tap on the field asks for the keyboard after all. It only appears on a fresh focus.
  input.addEventListener("click", () => {
    if (input.inputMode !== "none") return;
    input.blur();
    input.inputMode = "text";
    input.focus();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); if (shown[active]) choose(shown[active]); return; }
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !shown.length) return;
    event.preventDefault();
    mark((active + step + shown.length) % shown.length);
  });
  // A click on the backdrop lands on the dialog element itself.
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

  if (/Mac|iPhone|iPad/.test(navigator.platform)) opener.querySelector("kbd").textContent = "Cmd K";
}
