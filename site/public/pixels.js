// A field of squares, like the ones in the logo. It drifts for a few seconds and stops
const CELL = 12;
const LEVELS = 6;
const STRENGTH = 0.5;
const UMBER = [27, 19, 16];
// Position, reach and color of each light: the colors of the parts, much darker
const LIGHTS = [
  [0.08, 0.15, 0.42, [104, 58, 34]],
  [0.42, 0.6, 0.38, [58, 66, 36]],
  [0.72, 0.05, 0.4, [110, 48, 28]],
  [0.98, 0.65, 0.4, [98, 68, 26]],
];
const DRIFT = 0.12;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// Motion that starts by itself has to end within five seconds (WCAG 2.2.2)
const RUN = 4500;
const FRAME = 40;

const still = matchMedia('(prefers-reduced-motion: reduce)');

function field(layer) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const until = document.querySelector(layer.dataset.until);
  const rises = 'rises' in layer.dataset;
  let clock = 0;
  let end = 0;
  let last = 0;
  let frame = 0;
  layer.append(canvas);

  function paint() {
    const { width, height } = canvas;
    if (!width || !height) return;
    const image = context.createImageData(width, height);
    const ratio = width / height;
    const lights = LIGHTS.map(([x, y, reach, color], index) => ({
      x: (x + Math.sin(clock * 0.5 + index * 2.1) * DRIFT) * ratio,
      y: (rises ? 1 - y : y) + Math.cos(clock * 0.4 + index * 1.7) * DRIFT,
      reach: reach * Math.max(1, ratio * 0.62),
      color,
    }));
    for (let row = 0; row < height; row += 1) {
      const y = row / height;
      // Ends in the page color, on the side of the next section
      const fade = Math.min(1, (rises ? y : 1 - y) * 2.2);
      for (let column = 0; column < width; column += 1) {
        const x = (column / width) * ratio;
        const sum = [0, 0, 0];
        let total = 0;
        for (const light of lights) {
          const distance = (x - light.x) ** 2 + (y - light.y) ** 2;
          const weight = Math.exp((-2.4 * distance) / light.reach ** 2);
          total += weight;
          for (let c = 0; c < 3; c += 1) sum[c] += light.color[c] * weight;
        }
        const dither = BAYER[(row % 4) * 4 + (column % 4)] / 16;
        const amount = Math.floor(Math.min(1, total) * fade * LEVELS * 0.8 + dither) / LEVELS;
        const at = (row * width + column) * 4;
        for (let c = 0; c < 3; c += 1) {
          image.data[at + c] = UMBER[c] + (sum[c] / total - UMBER[c]) * amount * STRENGTH;
        }
        image.data[at + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  function tick(now) {
    frame = 0;
    const left = end - now;
    if (left <= 0) return;
    if (now - last > FRAME) {
      // Slows down before it stops
      clock += (Math.min(now - last, FRAME * 2) / 1000) * Math.min(1, left / 1500);
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }

  function move(time) {
    if (still.matches) return;
    end = Math.max(end, performance.now() + time);
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function size() {
    if (until) layer.style.height = `${until.offsetTop}px`;
    const width = Math.ceil(layer.clientWidth / CELL);
    const height = Math.ceil(layer.clientHeight / CELL);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * CELL}px`;
    canvas.style.height = `${height * CELL}px`;
    paint();
  }

  new ResizeObserver(size).observe(document.body);
  new IntersectionObserver(([entry]) => entry.isIntersecting && move(RUN)).observe(layer);
  // After that, it moves only while the pointer does
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const { top, bottom } = layer.getBoundingClientRect();
    if (event.clientY > top && event.clientY < bottom) move(1500);
  });
}

document.querySelectorAll('.pixels').forEach(field);
