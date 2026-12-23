// Describes the cursor or finger to the physics: a moving disc, the whirls it leaves
// behind it, and ripples from taps. Nothing here ever blocks a scroll.
const RIPPLE_LIFE = 1800; // ms
const EDDY_FADE = 260;    // ms

const TAP = 10;           // px a finger may slip and still count as a tap
const FASTEST = 4500;     // px per second; a cursor can jump, but no hand moves faster

export function createInput(onInput, isOnForm) {
  const pointer = { x: 0, y: 0, lastX: 0, lastY: 0, vx: 0, vy: 0, over: false, presence: 0 };
  const eddies = [];
  let ripples = [];
  let travelled = 0;
  let side = 1;
  let down = [0, 0];

  const move = (event) => {
    if (!pointer.over) [pointer.lastX, pointer.lastY] = [event.clientX, event.clientY];
    [pointer.x, pointer.y, pointer.over] = [event.clientX, event.clientY, true];
    onInput();
  };
  const leave = () => { pointer.over = false; };
  const ripple = (x, y, strength = 1) => {
    ripples.push({ x, y, strength, since: performance.now() });
    onInput();
  };
  const press = (event) => { if (isOnForm(event.clientX, event.clientY)) ripple(event.clientX, event.clientY); };

  addEventListener("pointermove", move, { passive: true });
  addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") { press(event); return; }
    down = [event.clientX, event.clientY];
    leave();
    move(event);
  }, { passive: true });
  // A finger that starts to scroll ends in "pointercancel", so only real taps make ripples.
  addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch") return;
    leave();
    if (Math.hypot(event.clientX - down[0], event.clientY - down[1]) < TAP) press(event);
  }, { passive: true });
  addEventListener("pointercancel", leave);
  document.documentElement.addEventListener("pointerleave", leave);

  // Called once per frame. Speeds are measured against the page, not the screen: a finger
  // that drags the page along is not moving through the flakes.
  const advance = (now, dt, scroll, radius) => {
    const { x, y } = pointer;
    const [lastX, lastY] = [pointer.lastX, pointer.lastY - scroll];
    const blend = 1 - Math.exp(-dt * 42);
    const brake = Math.min(1, (FASTEST * dt) / (Math.hypot(x - lastX, y - lastY) || 1)) / dt;
    pointer.vx += ((x - lastX) * brake - pointer.vx) * blend;
    pointer.vy += ((y - lastY) * brake - pointer.vy) * blend;
    pointer.presence += ((pointer.over ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 14));
    [pointer.lastX, pointer.lastY] = [x, y];

    const speed = Math.hypot(pointer.vx, pointer.vy);
    travelled += speed * dt;
    if (travelled > radius * 1.5 && speed > 150 && pointer.presence > 0.2) {
      travelled = 0;
      side = -side;
      const offset = (radius * 0.7 * side) / speed;
      eddies.push({ x: lastX - pointer.vy * offset, y: lastY + pointer.vx * offset, spin: side * Math.min(speed, 2600), since: now });
      if (eddies.length > 8) eddies.shift();
    }
    ripples = ripples.filter((r) => now - r.since < RIPPLE_LIFE).slice(-4);

    const uEddies = new Float32Array(32);
    eddies.forEach((eddy, i) => {
      eddy.y -= scroll;
      uEddies.set([eddy.x, eddy.y, eddy.spin * Math.exp((eddy.since - now) / EDDY_FADE), radius], i * 4);
    });
    const uWaves = new Float32Array(16);
    ripples.forEach((r, i) => {
      r.y -= scroll;
      uWaves.set([r.x, r.y, (now - r.since) / 1000, r.strength], i * 4);
    });
    return { uBrush: [x, y, lastX, lastY], uStroke: [pointer.vx, pointer.vy, radius, pointer.presence], uEddies, uWaves };
  };

  return { advance, ripple };
}
