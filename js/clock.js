const format = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

export function initClock() {
  const clock = document.querySelector("[data-clock]");
  const tick = () => { clock.textContent = format.format(new Date()); };
  tick();
  clock.closest("[data-clock-row]").hidden = false;
  setInterval(tick, 1000);
}
