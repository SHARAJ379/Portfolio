const BAR_COLOR = { dark: "#17181a", light: "#f4ecdc" };
const root = document.documentElement;

export const currentTheme = () => (root.dataset.theme === "light" ? "light" : "dark");

export function setTheme(theme) {
  root.dataset.theme = theme;
  try { localStorage.setItem("theme", theme); } catch { /* storage blocked: lasts for this visit */ }
  render();
}

export const toggleTheme = () => setTheme(currentTheme() === "dark" ? "light" : "dark");

function render() {
  const theme = currentTheme();
  document.querySelector('meta[name="theme-color"]').content = BAR_COLOR[theme];
  document.querySelector("[data-theme-toggle]").firstChild.data = theme === "dark" ? "Light" : "Dark";
}

export function initTheme() {
  const button = document.querySelector("[data-theme-toggle]");
  button.addEventListener("click", toggleTheme);
  render();
}
