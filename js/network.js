import { motionAllowed, onMotionChange } from "./motion.js";

const LINK = 140;     // px between two linked nodes
const REACH = 200;    // px around the cursor that reacts

export function initNetwork() {
  const canvas = document.querySelector("[data-network]");
  const hero = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const pointer = { x: -9999, y: -9999 };
  let nodes = [];
  let width = 0;
  let height = 0;
  let colors = {};
  let onScreen = true;
  let frame = 0;
  let last = 0;

  const readColors = () => {
    const style = getComputedStyle(document.documentElement);
    colors = { node: style.getPropertyValue("--control"), accent: style.getPropertyValue("--accent") };
  };

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const next = [hero.clientWidth, hero.clientHeight];
    if (next[0] === width && next[1] === height) return;
    [width, height] = next;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.min(90, Math.round((width * height) / 14000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * width, y: Math.random() * height,
      vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24,
    }));
    draw();
  };

  const move = (seconds) => {
    for (const n of nodes) {
      const dx = pointer.x - n.x;
      const dy = pointer.y - n.y;
      const distance = Math.hypot(dx, dy);
      const pull = distance < REACH && distance > 40 ? (1 - distance / REACH) * 60 / distance : 0;
      n.x += (n.vx + dx * pull) * seconds;
      n.y += (n.vy + dy * pull) * seconds;
      if (n.x < 0 || n.x > width) { n.vx *= -1; n.x = Math.max(0, Math.min(width, n.x)); }
      if (n.y < 0 || n.y > height) { n.vy *= -1; n.y = Math.max(0, Math.min(height, n.y)); }
    }
  };

  const line = (a, b, alpha) => {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = colors.node;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < LINK) line(nodes[i], nodes[j], (1 - d / LINK) * 0.9);
      }
    }
    ctx.strokeStyle = colors.accent;
    ctx.fillStyle = colors.node;
    for (const n of nodes) {
      const d = Math.hypot(n.x - pointer.x, n.y - pointer.y);
      if (d < REACH) line(n, pointer, Math.min(1, (1 - d / REACH) * 1.6));
      ctx.globalAlpha = 1;
      ctx.fillRect(n.x - 2, n.y - 2, 4, 4);
    }
  }

  const loop = (now) => {
    move(Math.min(now - last, 50) / 1000);
    last = now;
    draw();
    frame = requestAnimationFrame(loop);
  };

  // Runs only while it can be seen.
  const update = () => {
    const run = motionAllowed() && onScreen && !document.hidden;
    if (run && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    canvas.dataset.running = String(run);
  };

  hero.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
  }, { passive: true });
  const clearPointer = () => { pointer.x = pointer.y = -9999; if (!frame) draw(); };
  hero.addEventListener("pointerleave", clearPointer);
  hero.addEventListener("pointercancel", clearPointer);

  new MutationObserver(() => { readColors(); draw(); })
    .observe(document.documentElement, { attributeFilter: ["data-theme"] });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }).observe(hero);
  document.addEventListener("visibilitychange", update);
  onMotionChange(update);

  readColors();
  new ResizeObserver(resize).observe(hero);
  resize();
  update();
}
