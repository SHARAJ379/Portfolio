// The sample is drawn here, so it needs no download: the mountains of the project's own picture,
// printed on grainy paper. The grain makes the PNG heavy, as it does in a photo.
const [WIDTH, HEIGHT] = [1200, 800];

export async function drawSample() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f0e2c4";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#e8472b";
  ctx.beginPath(); ctx.arc(790, 290, 150, 0, 7); ctx.fill();
  const layers = [["#8fa3c4", 430, 90, 0.006], ["#4d6fb5", 520, 80, 0.0085], ["#1d49c9", 610, 70, 0.011], ["#17181a", 700, 45, 0.016]];
  layers.forEach(([colour, base, tall, wide], i) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 4) {
      const saw = Math.abs(((x * wide + i * 1.7) % 2) - 1); // sharp peaks
      ctx.lineTo(x, base - tall * (1.6 * saw + 0.35 * Math.sin(x * wide * 5 + i) + 0.12 * Math.sin(x * 0.09 + i * 3)));
    }
    ctx.lineTo(WIDTH, HEIGHT); ctx.fill();
  });
  const image = ctx.getImageData(0, 0, WIDTH, HEIGHT);
  let seed = 7;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const grain = (seed / 2147483647 - 0.5) * 22;
    for (let c = 0; c < 3; c++) image.data[i + c] += grain;
  }
  ctx.putImageData(image, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return new File([blob], "mountains.png", { type: "image/png" });
}
