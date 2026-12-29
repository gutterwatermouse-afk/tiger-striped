// Cut the flat magenta studio backdrop off Reno's 3D artwork, leaving a
// transparent PNG the app can drop over any screen. Magenta is a strong key:
// it is the only colour in the frame with a low green channel next to high red
// and blue, so alpha comes from min(R, B) - G rather than from a fixed colour.
//
// The key alone also punches holes where magenta light bounces back off the
// suit, so only backdrop that is joined to the edge of the picture is removed
// and anything enclosed by artwork is kept.
import fs from 'node:fs';
import sharp from 'sharp';

const JOBS = [
  ['scripts/art/reno-boy.jpg', 'icons/reno-boy.png'],
  ['scripts/art/reno-boy-think.jpg', 'icons/reno-boy-think.png'],
  ['scripts/art/reno-boy-wave.jpg', 'icons/reno-boy-wave.png'],
  // One pose per role, plus the hammer swing Reno does when a job is signed off.
  ['scripts/art/reno-role-admin.jpg', 'icons/reno-role-admin.png'],
  ['scripts/art/reno-role-sales.jpg', 'icons/reno-role-sales.png'],
  ['scripts/art/reno-role-contractor.jpg', 'icons/reno-role-contractor.png'],
  ['scripts/art/reno-swing.jpg', 'icons/reno-swing.png'],
];

const OUT_HEIGHT = 760;
const T0 = 26;   // below this the pixel is solid artwork
const T1 = 52;   // above this it is pure backdrop

for (const [src, out] of JOBS) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const px = new Uint8Array(data.length);
  px.set(data);

  // 1. Work out the keyed alpha for every pixel.
  const alpha = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < alpha.length; p++, i += channels) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const key = (r + b) / 2 - g;
    alpha[p] = key <= T0 ? 255 : key >= T1 ? 0 : Math.round(255 * (1 - (key - T0) / (T1 - T0)));
  }

  // 2. Only keep the cut for backdrop joined to the edge of the frame. Anything
  //    the key removed or thinned inside the figure is light bouncing off the
  //    suit, not background, so it goes back to solid artwork — and any magenta
  //    cast left in those patches is pulled out to plain suit grey.
  const seen = new Uint8Array(width * height);
  const queue = [];
  for (let x = 0; x < width; x++) {
    queue.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    queue.push(y * width, y * width + width - 1);
  }
  let holes = 0;
  while (queue.length) {
    const p = queue.pop();
    if (seen[p] || alpha[p] >= 24) continue;
    seen[p] = 1;
    const x = p % width, y = (p - x) / width;
    if (x > 0) queue.push(p - 1);
    if (x < width - 1) queue.push(p + 1);
    if (y > 0) queue.push(p - width);
    if (y < height - 1) queue.push(p + width);
  }
  for (let p = 0, i = 0; p < alpha.length; p++, i += channels) {
    if (alpha[p] < 255 && !seen[p]) {
      alpha[p] = 255;
      holes++;
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const key = (r + b) / 2 - g;
      if (key > 40) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const mix = Math.min(1, key / 70);
        px[i] = Math.round(r + (lum - r) * mix);
        px[i + 1] = Math.round(g + (lum - g) * mix);
        px[i + 2] = Math.round(b + (lum - b) * mix);
      }
    }
  }

  // 2b. largest piece only: drop specks and fragments of backdrop or dust that
  //     sit away from him, so nothing small floats around the character.
  {
    const comp = new Int32Array(width * height).fill(-1);
    const sizes = [];
    const stack = [];
    for (let p0 = 0; p0 < alpha.length; p0++) {
      if (alpha[p0] < 128 || comp[p0] !== -1) continue;
      const id = sizes.length;
      let size = 0;
      stack.push(p0);
      comp[p0] = id;
      while (stack.length) {
        const q = stack.pop();
        size++;
        const x = q % width, y = (q - x) / width;
        const neigh = [x > 0 ? q - 1 : -1, x < width - 1 ? q + 1 : -1, y > 0 ? q - width : -1, y < height - 1 ? q + width : -1];
        for (const n of neigh) {
          if (n >= 0 && comp[n] === -1 && alpha[n] >= 128) { comp[n] = id; stack.push(n); }
        }
      }
      sizes.push(size);
    }
    if (sizes.length > 1) {
      const biggest = Math.max(...sizes);
      const floor = Math.max(24, Math.round(biggest * 0.004));
      for (let p0 = 0; p0 < comp.length; p0++) {
        const id = comp[p0];
        if (id >= 0 && sizes[id] < floor) alpha[p0] = 0;
      }
    }
  }

  // 3. Write the alpha back and pull the magenta fringe out of the soft edge so
  //    no pink halo survives on the cut.
  let kept = 0;
  for (let p = 0, i = 0; p < alpha.length; p++, i += channels) {
    const a = alpha[p];
    if (a > 0) {
      kept++;
      if (a < 255) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        const spill = (r + b) / 2 - g;
        if (spill > 0) {
          const fix = spill * 0.55;
          px[i] = Math.max(0, Math.round(r - fix * 0.5));
          px[i + 1] = Math.min(255, Math.round(g + fix * 0.35));
          px[i + 2] = Math.max(0, Math.round(b - fix * 0.5));
        }
      }
    }
    px[i + 3] = a;
  }

  const trimmed = await sharp(Buffer.from(px), { raw: { width, height, channels } })
    .trim({ threshold: 1 })
    .png({ compressionLevel: 9 })
    .toBuffer();
  const meta = await sharp(trimmed).metadata();
  await sharp(trimmed)
    .resize({ height: OUT_HEIGHT, fit: 'inside' })
    .png({ compressionLevel: 9 })
    .toFile(out);
  const final = await sharp(out).metadata();
  const bytes = fs.statSync(out).size;
  console.log(`${out} ${final.width}x${final.height} ${Math.round(bytes / 1024)}kB  (artwork pixels ${kept}, enclosed filled ${holes}, source ${meta.width}x${meta.height})`);
}
