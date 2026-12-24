// Converts one image in the browser, with nothing but <img> and <canvas>. The file never leaves the
// page: there is no request in this file. The real Chameleon does far more with its own converters.
import { motionAllowed } from "../motion.js";
import { drawSample } from "./sample.js";

const MAX_BYTES = 50e6;
const MAX_PIXELS = 50e6;
const FORMATS = { "image/jpeg": ["JPG", "jpg", 0.82], "image/webp": ["WebP", "webp", 0.8] };
const COMMON = /^(jpe?g|png|webp|gif)$/i; // every browser opens these
const PICTURE = /^(jpe?g|png|webp|gif|avif|bmp|svg|heic|heif|tiff?|jxl|ico)$/i;

const size = (bytes) => (bytes < 1000 ? `${Math.round(bytes)} B` : bytes < 999500 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);
const short = (name) => (name.length > 24 ? `${name.slice(0, 14)}…${name.slice(-8)}` : name);

function openPicture(url) {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => (picture.naturalWidth ? resolve(picture) : reject(new Error("no size")));
    picture.onerror = () => reject(new Error("cannot open"));
    picture.src = url;
  });
}

export function open(box) {
  box.innerHTML = `
    <canvas class="morph" aria-hidden="true"></canvas>
    <p class="morph-label">Nothing is uploaded</p>
    <button type="button" class="morph-new" data-do="new">New<span> image</span></button>
    <p class="morph-drop" aria-hidden="true">${matchMedia("(hover: hover)").matches ? "Drop an image" : "Your image here"}</p>
    <div class="morph-panel">
      <p class="morph-line" role="status"></p>
      <p class="morph-bar" aria-hidden="true"><span></span></p>
      <div class="morph-actions">
        <button type="button" class="is-main" data-do="pick">Pick an image</button>
        <button type="button" data-do="sample">Use a sample</button>
        <button type="button" class="is-main" data-to="image/jpeg">To JPG</button>
        <button type="button" class="is-main" data-to="image/webp">To WebP</button>
        <a class="morph-save" hidden>Download</a>
      </div>
    </div>
    <input type="file" accept="image/*,.heic,.heif" hidden>`;
  const find = (selector) => box.querySelector(selector);
  const [canvas, line, bar, save, input] = [".morph", ".morph-line", ".morph-bar span", ".morph-save", "input"].map(find);
  const ctx = canvas.getContext("2d");

  let source = null;   // { name, type, bytes, picture, url }
  let result = null;   // { picture, url }
  let job = 0;         // the newest task wins; older ones notice and give up
  let morph = null;    // { finish }

  // ---- drawing ----
  const cover = (picture, x, y, w, h) => { // the part of the picture behind one piece of the stage
    const scale = Math.max(canvas.width / picture.naturalWidth, canvas.height / picture.naturalHeight);
    const left = (picture.naturalWidth - canvas.width / scale) / 2;
    const top = (picture.naturalHeight - canvas.height / scale) / 2;
    return [left + x / scale, top + y / scale, w / scale, h / scale];
  };
  const paint = (picture, x = 0, y = 0, w = canvas.width, h = canvas.height) => ctx.drawImage(picture, ...cover(picture, x, y, w, h), x, y, w, h);
  const redraw = () => {
    morph?.finish();
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (source) paint(result?.picture ?? source.picture);
  };
  const watch = new ResizeObserver(redraw);
  watch.observe(canvas);

  // Like skin changing colour: a wave of scales closes over the old picture and opens on the new one.
  const change = (from, to, onStep) => new Promise((done) => {
    if (!motionAllowed()) { paint(to); onStep(1); return done(); }
    const { width, height } = canvas;
    const cell = Math.ceil(Math.max(width, height) / 18);
    const style = getComputedStyle(box);
    const colours = [style.getPropertyValue("--ground"), style.getPropertyValue("--pop")];
    const scales = [];
    for (let y = 0; y < height; y += cell) for (let x = 0; x < width; x += cell) {
      scales.push({ x, y, start: 0.62 * (0.75 * (x / width) + 0.25 * (y / height)), colour: colours[((x + y) / cell) % 2] });
    }
    const began = performance.now();
    let frame = 0;
    const draw = (t) => {
      ctx.clearRect(0, 0, width, height);
      paint(from);
      for (const { x, y, start, colour } of scales) {
        const own = Math.min(1, Math.max(0, (t - start) / 0.38));
        if (!own) continue;
        const w = Math.min(cell, width - x), h = Math.min(cell, height - y);
        if (own >= 0.5) { ctx.clearRect(x, y, w, h); paint(to, x, y, w, h); }
        const cover = 1 - Math.abs(own * 2 - 1);
        if (!cover) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.fillStyle = colour;
        ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cover * cell * 0.75, 0, 7); ctx.fill();
        ctx.restore();
      }
      onStep(t);
    };
    const finish = () => { cancelAnimationFrame(frame); morph = null; ctx.clearRect(0, 0, width, height); paint(to); onStep(1); done(); };
    const step = (now) => {
      const t = (now - began) / 1100;
      if (t >= 1) return finish();
      draw(Math.max(0, t));
      frame = requestAnimationFrame(step);
    };
    morph = { finish };
    step(began);
  });

  // ---- states ----
  const state = (name) => { box.dataset.state = name; };
  const say = (text, problem = false) => { line.textContent = text; line.toggleAttribute("data-problem", problem); };
  const release = () => { if (result) URL.revokeObjectURL(result.url); result = null; save.hidden = true; save.removeAttribute("href"); };
  const forget = () => {
    job += 1;
    morph?.finish();
    release();
    if (source) URL.revokeObjectURL(source.url);
    source = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    bar.style.width = "0";
    state("empty");
  };
  const fail = (text) => { forget(); say(text, true); };

  const take = async (file) => {
    forget();
    const mine = job;
    const ending = file.name.includes(".") ? file.name.split(".").pop() : "";
    const kind = PICTURE.test(ending) ? ending.toUpperCase().replace("JPEG", "JPG").replace("WEBP", "WebP") : (file.type.split("/")[1] ?? "").toUpperCase();
    if (!file.type.startsWith("image/") && !PICTURE.test(ending)) return fail(`${short(file.name)} is not an image. Try a JPG or PNG.`);
    if (file.size > MAX_BYTES) return fail(`${size(file.size)} is too big for this demo. It takes up to 50 MB.`);
    say("Opening…");
    const url = URL.createObjectURL(file);
    try {
      const picture = await openPicture(url);
      if (mine !== job) return URL.revokeObjectURL(url);
      const pixels = picture.naturalWidth * picture.naturalHeight;
      if (pixels > MAX_PIXELS) { URL.revokeObjectURL(url); return fail(`${Math.round(pixels / 1e6)} megapixels is too big for this demo. It takes up to 50.`); }
      await picture.decode().catch(() => {});
      if (mine !== job) return URL.revokeObjectURL(url);
      const held = document.activeElement;
      source = { name: file.name.replace(/\.[^.]*$/, "") || "image", kind, bytes: file.size, picture, url };
      state("ready");
      redraw();
      bar.style.width = "100%";
      say(`${kind} ${size(file.size)}${kind === "GIF" ? ". Only the first frame is kept." : ""}`);
      if (box.contains(held) && !held.offsetParent) find("[data-to]").focus({ preventScroll: true });
    } catch {
      URL.revokeObjectURL(url);
      if (mine === job) fail(COMMON.test(kind) ? `${short(file.name)} looks damaged and won't open.` : `This browser can't open ${kind || "this format"}. Try a JPG or PNG.`);
    }
  };

  const convert = async (type) => {
    if (!source || morph) return;
    const mine = ++job;
    const [name, ending, quality] = FORMATS[type];
    const before = source;
    const shown = result?.picture ?? before.picture;
    try {
      const paper = document.createElement("canvas");
      paper.width = before.picture.naturalWidth;
      paper.height = before.picture.naturalHeight;
      const pen = paper.getContext("2d");
      pen.fillStyle = "#fff"; // JPG has no transparency
      pen.fillRect(0, 0, type === "image/jpeg" ? paper.width : 1, type === "image/jpeg" ? paper.height : 1);
      if (!pen.getImageData(0, 0, 1, 1).data[3]) throw new Error("the canvas is too big for this browser");
      if (type !== "image/jpeg") pen.clearRect(0, 0, 1, 1);
      pen.drawImage(before.picture, 0, 0);
      const blob = await new Promise((resolve) => paper.toBlob(resolve, type, quality));
      paper.width = paper.height = 0;
      if (mine !== job) return;
      if (!blob) throw new Error("no result");
      if (blob.type !== type) return say(`This browser can't save ${name}. Try JPG.`, true);
      const url = URL.createObjectURL(blob);
      const picture = await openPicture(url);
      await picture.decode().catch(() => {});
      if (mine !== job) return URL.revokeObjectURL(url);
      release();
      result = { picture, url };
      const share = blob.size / before.bytes;
      const percent = Math.round(Math.abs(1 - share) * 100);
      const text = `${before.kind} ${size(before.bytes)} → ${name} ${size(blob.size)}, ${percent ? `${percent}% ${share < 1 ? "smaller" : "bigger"}` : "same size"}`;
      line.setAttribute("aria-busy", "true"); // the rolling number is for the eyes only
      await change(shown, picture, (t) => {
        const now = 1 - (1 - share) * (1 - (1 - t) ** 3);
        bar.style.width = `${Math.min(1, now) * 100}%`;
        if (t < 1) line.textContent = `${before.kind} ${size(before.bytes)} → ${name} ${size(before.bytes * now)}`;
      });
      line.removeAttribute("aria-busy");
      if (mine !== job) return;
      say(text);
      save.href = url;
      save.download = `${before.name}.${ending}`;
      save.setAttribute("aria-label", `Download ${save.download}`);
      save.hidden = false;
      state("done");
    } catch {
      if (mine === job) say("This image is too big for this browser. Try a smaller one.", true);
    }
  };

  // ---- controls ----
  const start = () => { forget(); say("Turn it into a JPG or WebP, right here."); };
  box.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.to) convert(button.dataset.to);
    if (button.dataset.do === "pick") input.click();
    if (button.dataset.do === "new") { start(); find('[data-do="pick"]').focus({ preventScroll: true }); }
    if (button.dataset.do === "sample") {
      say("Drawing a sample…");
      drawSample().then((file) => { if (box.isConnected && !source) take(file); });
    }
  });
  input.addEventListener("change", () => { if (input.files[0]) take(input.files[0]); input.value = ""; });
  const drag = (event) => {
    if (![...event.dataTransfer.types].includes("Files")) return;
    event.preventDefault();
    box.toggleAttribute("data-over", event.type === "dragenter" || event.type === "dragover");
    if (event.type === "drop" && event.dataTransfer.files[0]) take(event.dataTransfer.files[0]);
  };
  const drags = ["dragenter", "dragover", "dragleave", "drop"];
  for (const type of drags) box.addEventListener(type, drag);

  start();
  return {
    stop() { morph?.finish(); },
    close() {
      forget();
      watch.disconnect();
      for (const type of drags) box.removeEventListener(type, drag);
    },
  };
}
