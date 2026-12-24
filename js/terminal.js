import { currentTheme, setTheme, toggleTheme } from "./theme.js";
import { shake } from "./particles/index.js";
import { goTo } from "./navigate.js";

const EMAIL = "sharajrsudp@gmail.com";
const GITHUB = "https://github.com/SHARAJ379";
const LINKEDIN = "https://www.linkedin.com/in/sharajrshetty";

const text = (selector, root = document) => root.querySelector(selector).textContent.trim();
const all = (selector, root = document) => [...root.querySelectorAll(selector)];

function link(label, href, onClick) {
  const a = Object.assign(document.createElement("a"), { href, textContent: label });
  if (onClick) a.addEventListener("click", (event) => { event.preventDefault(); onClick(); });
  return a;
}

// Every answer is read from the page itself, so there is one copy of the facts.
// A command returns lines; a line is a string or a list of strings and links.
const COMMANDS = {
  help: { about: "list the commands", run: () => Object.entries(COMMANDS)
    .filter(([, command]) => command.about)
    .map(([name, command]) => `${name.padEnd(11)}${command.about}`) },
  about: { about: "who I am", run: () => [all("#about .band p").map((part) => part.textContent.trim().replace(/\s+/g, " ")).join(" ")] },
  experience: { about: "roles, newest first", run: () => all("#experience .entry").flatMap((entry) => [
    `${text("h3", entry)}, ${text(".entry-org", entry)}`,
    `  ${text(".entry-dates", entry)}`,
  ]) },
  projects: { about: "list projects, pick one to jump to it", run: () => all("#projects .card").map((card) => [
    link(text("h3", card), `#${card.id}`, () => goTo(card.id)),
    `  ${text(".pitch", card)}`,
  ]) },
  stack: { about: "languages and tools", run: () => all("#stack .stack-group").map((group) =>
    `${text("h3", group)}: ${all("li", group).map((item) => item.textContent).join(", ")}`) },
  contact: { about: "how to reach me", run: () => [
    ["email     ", link(EMAIL, `mailto:${EMAIL}`)],
    ["github    ", link("SHARAJ379", GITHUB)],
    ["linkedin  ", link("sharajrshetty", LINKEDIN)],
  ] },
  github: { about: "open my GitHub profile", run: () => {
    window.open(GITHUB, "_blank", "noopener");
    return [["Opening ", link("github.com/SHARAJ379", GITHUB)]];
  } },
  theme: { about: "switch between dark and light", run: (choice) => {
    if (choice === "dark" || choice === "light") setTheme(choice);
    else if (choice) return ["usage: theme [dark|light]"];
    else toggleTheme();
    return [`Theme set to ${currentTheme()}.`];
  } },
  clear: { about: "empty the terminal", run: () => null },
  whoami: { run: () => [text("#name").replace(/\s+/g, " ")] },
  sudo: { run: () => {
    shake();
    return ["guest is not in the sudoers file. This incident will be reported to Sharaj."];
  } },
};

export function initTerminal() {
  const terminal = document.querySelector("[data-terminal]");
  const output = terminal.querySelector("[data-terminal-output]");
  const form = terminal.querySelector("form");
  const input = form.querySelector("input");
  const past = [];
  let position = 0;

  const print = (line, className) => {
    const row = document.createElement("p");
    if (className) row.className = className;
    row.append(...[line].flat());
    output.append(row);
    return row;
  };

  const run = (raw) => {
    const typed = raw.trim();
    if (!typed) return;
    past.push(typed);
    position = past.length;
    const [name, argument] = typed.toLowerCase().split(/\s+/);
    const echo = print(typed, "command");
    const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : null;
    const lines = command ? command.run(argument) : [`${name}: command not found. Type help to see the list.`];
    if (lines === null) { output.replaceChildren(); return; }
    lines.forEach((line) => print(line, "output"));
    // Show the answer from its first line. Never scrolls the page.
    output.scrollTop = echo.offsetTop - output.offsetTop - 8;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run(input.value);
    input.value = "";
  });

  // Only the arrows and Escape are used. Tab is left alone so focus can always leave.
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { input.value = ""; return; }
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || !past.length) return;
    event.preventDefault();
    position = Math.max(0, Math.min(past.length, position + step));
    input.value = past[position] ?? "";
  });

  terminal.querySelectorAll("[data-run]").forEach((button) => {
    button.addEventListener("click", () => run(button.dataset.run));
  });

  // A mouse click on the panel focuses the prompt. Not on touch, where it would open the keyboard.
  output.addEventListener("click", (event) => {
    if (matchMedia("(pointer: fine)").matches && !event.target.closest("a") && !String(getSelection())) input.focus();
  });

  all("a[href^='#']", output).forEach((a) => a.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(a.hash.slice(1));
  }));

  output.tabIndex = 0;
}

export const focusTerminal = () => {
  const input = document.querySelector("[data-terminal] input");
  input.scrollIntoView({ block: "center" });
  input.focus({ preventScroll: true });
};
