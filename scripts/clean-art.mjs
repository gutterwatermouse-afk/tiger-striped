// Erase stray marks that float in the empty studio backdrop: each box below is
// painted with the backdrop colour taken from the top edge of the picture, so
// the cut that follows removes it and leaves nothing behind. Boxes are
// fractions of the picture: x0, y0, x1, y1.
import sharp from 'sharp';
import fs from 'node:fs';

const JOBS = [
  // A paint roller hanging in mid air beside his head, held by nobody.
  ['scripts/art/trades/painting.jpg', [[0.04, 0.02, 0.42, 0.23]]],
  // A stray metal spike left floating at the top left.
];

for (const [file, boxes] of JOBS) {
  const img = sharp(file);
  const { width, height } = await img.metadata();
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = new Uint8Array(data.length);
  px.set(data);
  const { channels } = info;
  for (const [x0, y0, x1, y1] of boxes) {
    const ax = Math.floor(x0 * width), bx = Math.ceil(x1 * width);
    const ay = Math.floor(y0 * height), by = Math.ceil(y1 * height);
    for (let y = ay; y < by; y++) {
      for (let x = ax; x < bx; x++) {
        const i = (y * width + x) * channels;
        // The top edge of the picture is always plain backdrop, so its colour
        // is the right fill for every column.
        const si = (3 * width + x) * channels;
        px[i] = px[si];
        px[i + 1] = px[si + 1];
        px[i + 2] = px[si + 2];
        px[i + 3] = 255;
      }
    }
  }
  const out = file.replace(/\.jpg$/, '.clean.jpg');
  await sharp(Buffer.from(px), { raw: { width, height, channels } }).jpeg({ quality: 95 }).toFile(out);
  fs.renameSync(out, file);
  console.log(`cleaned ${file} (${boxes.length} box${boxes.length === 1 ? '' : 'es'})`);
}
