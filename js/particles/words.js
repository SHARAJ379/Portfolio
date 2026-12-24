// Finds the text that has nothing but open ground behind it. Text on a solid colour, such as a
// card or a button, hides the flakes by itself.
const OPEN = "h2, h3, p, li, a, button, time";

function onSolidGround(element) {
  for (let e = element; e !== document.body; e = e.parentElement) {
    const { backgroundColor, zIndex } = getComputedStyle(e);
    if (backgroundColor.startsWith("rgb(") && !(zIndex < 0)) return true;
  }
  return false;
}

export function findWords() {
  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    if (!walker.currentNode.data.trim() || element.closest("[data-form], .site-header, .sr-only, dialog, [hidden]")) continue;
    if (!onSolidGround(element)) found.add(element.closest(".role-now, .email-part") ?? element.closest(OPEN) ?? element);
  }
  return [...found];
}
