// Builds every logo file the app uses from one picture of the TS monogram.
// Run: node scripts/make-logo.mjs
import fs from 'node:fs';
import sharp from 'sharp';

const SRC = 'tmp/ts-logo.jpg';
const OUT = 'icons';

/* The picture arrives on black. Key the black out to transparency so the mark
   sits on the app's own dark surfaces without a box around it. */
async function cutout() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const lum = 0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2];
    const alpha = Math.max(0, Math.min(1, (lum - 16) / 34));
    out[i + 3] = Math.round(out[i + 3] * alpha);
  }
  const trimmed = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .trim({ threshold: 1 })
    .toBuffer();
  return trimmed;
}

const mark = await cutout();
const markMeta = await sharp(mark).metadata();
console.log('mark', markMeta.width, 'x', markMeta.height);

const square = async (size, inset, radius, background) => {
  const inner = Math.round(size * inset);
  const art = await sharp(mark).resize(inner, inner, { fit: 'inside' }).toBuffer();
  const artMeta = await sharp(art).metadata();
  let canvas = sharp({
    create: { width: size, height: size, channels: 4, background: background || { r: 0, g: 0, b: 0, alpha: 0 } },
  });
  if (radius) {
    const mask = Buffer.from(
      `<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`
    );
    canvas = canvas.composite([{ input: mask, blend: 'dest-in' }]);
  }
  const buf = await canvas.png().toBuffer();
  return sharp(buf)
    .composite([
      {
        input: art,
        left: Math.round((size - artMeta.width) / 2),
        top: Math.round((size - artMeta.height) / 2),
      },
    ])
    .png()
    .toBuffer();
};

/* The mark on its own, for the sidebar and the opening screen. */
await sharp(mark)
  .resize(640, 640, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png({ compressionLevel: 9, effort: 10 })
  .toFile(`${OUT}/logo-ts.png`);
/* A webp twin for the sidebar tile: same picture, a quarter of the bytes. */
await sharp(mark)
  .resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .webp({ quality: 92, alphaQuality: 96 })
  .toFile(`${OUT}/logo-ts.webp`);

/* App icons: the mark on a black tile, the way a home screen likes it. */
fs.writeFileSync(`${OUT}/logo-1024.png`, await square(1024, 0.84, 190, { r: 5, g: 5, b: 5, alpha: 1 }));
fs.writeFileSync(`${OUT}/logo-512.png`, await square(512, 0.84, 96, { r: 5, g: 5, b: 5, alpha: 1 }));
fs.writeFileSync(`${OUT}/logo-192.png`, await square(192, 0.84, 36, { r: 5, g: 5, b: 5, alpha: 1 }));
fs.writeFileSync(`${OUT}/logo-256.png`, await square(256, 0.84, 48, { r: 5, g: 5, b: 5, alpha: 1 }));
fs.writeFileSync(`${OUT}/apple-touch-icon-logo.png`, await square(180, 0.76, 0, { r: 5, g: 5, b: 5, alpha: 1 }));
/* Maskable needs the art inside the safe circle. */
fs.writeFileSync(`${OUT}/logo-maskable-512.png`, await square(512, 0.6, 0, { r: 5, g: 5, b: 5, alpha: 1 }));

/* A tab favicon: transparent, with a little air around the mark. */
fs.writeFileSync(`${OUT}/favicon-64.png`, await square(64, 0.94, 0));

console.log('logo files written');
