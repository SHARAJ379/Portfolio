// A soft light behind the page, and a very fine grain on it. The light has a place for every
// section and glides to the next one when the visitor gets there.
const SIZE = 256;  // px of the picture of the light. It is shown far larger, which keeps it soft
const UNEVEN = 4;  // of 255; without it, the steps between the few tones of a dark light show as rings
const TILE = 160;  // px of the picture of the grain, which repeats
// Where the light stands, in % of the window.
const HOME = [74, -6];
const PLACES = { about: [22, 4], experience: [96, 62], projects: [18, 0], stack: [88, 18], contact: [60, 96] };
const SLOW = 1.5;  // per second; a heavy lamp, about three seconds from one place to the next

const ease = (value) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };

// Draws a square picture pixel by pixel and returns its address. `pixel` gets the place of the
// pixel and answers with red, green, blue and alpha, each up to 255.
const picture = (size, pixel) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d", { willReadFrequently: true }); // no detour over the graphics chip
  const image = pen.createImageData(size, size);
  const { data } = image;
  for (let i = 0, at = 0; i < size * size; i++) [data[at++], data[at++], data[at++], data[at++]] = pixel(i % size, Math.floor(i / size));
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
};

export function initLight() {
  const root = document.documentElement;
  const light = new Image(); // browsers keep a small picture as it is and only stretch it on the way to the screen
  light.className = "light";
  light.alt = "";
  const sections = Object.keys(PLACES).map((id) => document.getElementById(id));

  const paint = () => {
    const token = (name) => getComputedStyle(root).getPropertyValue(name).trim();
    const color = (name) => [1, 3, 5].map((i) => parseInt(token(name).slice(i, i + 2), 16));

    // Bright in the middle, then nothing, then a little deeper than the page far away from it.
    const [near, far] = [color("--light"), color("--depth")];
    light.src = picture(SIZE, (x, y) => {
      const away = Math.hypot(x - SIZE / 2, y - SIZE / 2) / (SIZE / 2);
      const bright = 0.6 * ease(1 - away / 0.5) ** 1.4; // never solid, so the grain shows through
      const [red, green, blue] = bright ? near : far;
      return [red, green, blue, 255 * (bright || ease((away - 0.5) / 0.5)) + (Math.random() * 2 - 1) * UNEVEN];
    });

    // The grain is part of the page's surface, not a layer of its own, so it costs nothing while
    // scrolling.
    const strength = Number(token("--grain-strength"));
    const grain = picture(TILE, () => {
      const tone = Math.random() < 0.5 ? 0 : 255;
      return [tone, tone, tone, Math.random() * strength];
    });
    root.style.setProperty("--grain", `url(${grain})`);
    root.style.setProperty("--grain-size", `${TILE / Math.min(2, devicePixelRatio)}px`);
  };

  const at = [...HOME];
  const speed = [0, 0];
  const place = () => { light.style.transform = `translate(${at[0].toFixed(2)}vw, ${at[1].toFixed(2)}vh)`; };
  // Moves the light a little further. Returns whether it is still on its way.
  const glide = (seconds) => {
    let aim = HOME;
    for (const section of sections) if (section.getBoundingClientRect().top < innerHeight * 0.55) aim = PLACES[section.id];
    if (aim.every((value, i) => Math.abs(value - at[i]) < 0.25 && Math.abs(speed[i]) < 0.25)) return false;
    aim.forEach((value, i) => {
      speed[i] += ((value - at[i]) * SLOW * SLOW - 2 * SLOW * speed[i]) * seconds;
      at[i] += speed[i] * seconds;
    });
    place();
    return true;
  };

  paint();
  place();
  document.body.append(light);
  new MutationObserver(paint).observe(root, { attributeFilter: ["data-theme"] });
  return glide;
}
