// Turns something on the page (the name, or a section's symbol) into flakes.
// The page's own text and SVG are the source, so the particles can never drift
// from what visitors see without them.

const SAMPLES = 4; // each lattice cell is measured with 4 x 4 pixels
const MARGIN = 0.11; // extra room around the shape, as a part of its height: type can overhang its box
const SLICES = 36;
const LOOSE = 0.045;

const uppercase = (style) => style.textTransform === "uppercase";

// Paints the element in black, with accent-coloured parts in red.
function paint(ctx, element, accent) {
  const ink = (color) => (color === accent ? "#f00" : "#000");

  for (const path of element.querySelectorAll("path")) {
    const m = path.getScreenCTM();
    ctx.save();
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.fillStyle = ink(getComputedStyle(path).fill);
    ctx.fill(new Path2D(path.getAttribute("d")), path.getAttribute("fill-rule") ?? "nonzero");
    ctx.restore();
  }

  // Letter by letter, at the exact place the browser put each one, so kerning and
  // letter-spacing carry over.
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const style = getComputedStyle(node.parentElement);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = ink(style.color);
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText("H");
    const range = document.createRange();
    for (let i = 0; i < node.length; i++) {
      if (!node.data[i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      const letter = uppercase(style) ? node.data[i].toUpperCase() : node.data[i];
      ctx.fillText(letter, box.left, box.top + (box.height * ascent) / (ascent + descent));
    }
  }
}

// Returns flakes as [x, y, width, height] in CSS pixels, measured from the element's
// top left corner. A negative width marks an accent-coloured flake.
export function trace(element, pitch, accent) {
  const box = element.getBoundingClientRect();
  const spare = Math.ceil((box.height * MARGIN) / pitch);
  const margin = spare * pitch;
  const columns = Math.ceil(box.width / pitch) + 2 * spare;
  const rows = Math.ceil(box.height / pitch) + 2 * spare;
  const width = columns * SAMPLES;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = rows * SAMPLES;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const scale = SAMPLES / pitch;
  ctx.setTransform(scale, 0, 0, scale, (margin - box.left) * scale, (margin - box.top) * scale);
  paint(ctx, element, accent);
  const pixels = ctx.getImageData(0, 0, width, canvas.height).data;

  const flakes = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let ink = 0, red = 0, x = 0, y = 0, xx = 0, yy = 0;
      for (let j = 0; j < SAMPLES; j++) {
        let at = ((row * SAMPLES + j) * width + column * SAMPLES) * 4;
        for (let i = 0; i < SAMPLES; i++, at += 4) {
          const a = pixels[at + 3];
          if (!a) continue;
          ink += a; red += pixels[at] * a;
          x += a * i; y += a * j; xx += a * i * i; yy += a * j * j;
        }
      }
      const cover = ink / (255 * SAMPLES * SAMPLES);
      if (cover < 0.1) continue;
      // A flake on an outline takes the size and place of the ink in its cell,
      // which keeps stems straight and curves smooth.
      x /= ink; y /= ink;
      const spread = (sum, mean) => Math.min(1, Math.sqrt(12 * (sum / ink - mean * mean) + 1) / SAMPLES);
      flakes.push([
        (column + (x + 0.5) / SAMPLES) * pitch - margin,
        (row + (y + 0.5) / SAMPLES) * pitch - margin,
        spread(xx, x) * pitch * (red / ink > 127 ? -1 : 1),
        spread(yy, y) * pitch,
      ]);
    }
  }
  return flakes;
}

// Puts every form in the same order, so flake n of one form becomes flake n of the next.
// Equal slices, each read left to right: neighbours stay neighbours, and the shape can
// stretch from one form to the next like cloth instead of scattering. Every other form is
// read bottom to top, because the lower edge of one form is closest to the top of the next.
export function order(flakes, count, upwards) {
  const list = flakes.slice();
  // Spare flakes lie on top of others, so when one flies off it leaves no hole.
  // A few of them are loose (negative height): they fly like sparks.
  for (let spare = 0; list.length < count; spare++) {
    const [x, y, width, height] = flakes[Math.floor(Math.random() * flakes.length)];
    list.push([x, y, width, spare < count * LOOSE ? -height : height]);
  }
  while (list.length > count) list.splice(Math.floor(Math.random() * list.length), 1);
  list.sort((a, b) => (upwards ? b[1] - a[1] : a[1] - b[1]) || a[0] - b[0]);
  const slice = Math.ceil(count / SLICES);
  const ordered = [];
  for (let i = 0; i < count; i += slice) ordered.push(...list.slice(i, i + slice).sort((a, b) => a[0] - b[0]));
  return Float32Array.from(ordered.flat());
}
