// Cut the flat magenta backdrop off Reno's sixteen trade artworks, the same way
// the suit poses are cut: alpha comes from min(R, B) - G, never a fixed colour,
// and the soft edge is de-spilled so no pink halo survives. Only backdrop that
// is joined to the edge of the picture is removed, so magenta light bouncing
// back off a jacket or trousers cannot punch a hole in him.
import fs from 'node:fs';
import sharp from 'sharp';

const IDS = [
  'roofing', 'siding', 'stone', 'solar', 'hvac', 'electrical', 'plumbing', 'steam',
  'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete',
];

const OUT_HEIGHT = 760;
const T0 = 26;
const T1 = 52;

for (const id of IDS) {
  const src = `scripts/art/trades/${id}.jpg`;
  const out = `icons/reno-trade-${id}.webp`;
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const px = new Uint8Array(data.length);
  px.set(data);

  // 1. Key strength to alpha, per pixel.
  const alpha = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < alpha.length; p++, i += channels) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const key = (r + b) / 2 - g;
    alpha[p] = key <= T0 ? 255 : key >= T1 ? 0 : Math.round(255 * (1 - (key - T0) / (T1 - T0)));
  }

  // 2. Walk the backdrop in from the edge of the frame; anything the key cut
  //    inside the figure is reflection, so it goes back to solid artwork.
  const seen = new Uint8Array(width * height);
  const queue = [];
  for (let x = 0; x < width; x++) queue.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) queue.push(y * width, y * width + width - 1);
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
  let holes = 0;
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

  // 3. Alpha out, magenta fringe pulled out of the soft edge.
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
  await sharp(trimmed).resize({ height: OUT_HEIGHT, fit: 'inside' }).webp({ quality: 84, effort: 5 }).toFile(out);
  const final = await sharp(out).metadata();
  console.log(`${out} ${final.width}x${final.height} ${Math.round(fs.statSync(out).size / 1024)}kB  (artwork pixels ${kept}, enclosed filled ${holes}, source ${meta.width}x${meta.height})`);
}
