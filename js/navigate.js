// Scrolls to a section or card and moves focus there, so the next Tab continues
// from that point instead of from wherever the visitor was before.
export function goTo(id) {
  const target = document.getElementById(id);
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  history.pushState(null, "", `#${id}`);
  target.scrollIntoView();
  target.focus({ preventScroll: true });
}
