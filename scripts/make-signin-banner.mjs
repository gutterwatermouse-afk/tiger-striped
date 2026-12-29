// Builds the sign-in banner (also used on the partner application): the app's
// own TS mark standing on a shingle roof, with a soft ghost tiger behind and
// warm copper glints running between the shingles.
// Layers, bottom to top: tiger-and-roof backdrop, softened tiger veil,
// copper glints along the shingle courses, then the TS mark with glow/shadow.
import sharp from 'sharp';
import fs from 'node:fs';

const BG = 'artifacts/banner-bg-2.jpg';
const OUT = 'icons/tiger-striped-signin.webp';

const W = 1392;
const H = 752;

// 1. Soften the tiger: a soft, blurred copy of the backdrop faded in through a
//    radial mask centred on the head, so its cut-out edge melts into the black.
const maskSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="m" cx="0.5" cy="0.35" r="0.42">
    <stop offset="0%" stop-color="#fff" stop-opacity="0.85"/>
    <stop offset="60%" stop-color="#fff" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
  </radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#m)"/>
</svg>`;

const blurred = await sharp(BG).blur(11).toBuffer();
const softTiger = await sharp(blurred)
  .composite([{ input: Buffer.from(maskSvg), blend: 'dest-in' }])
  .png()
  .toBuffer();

// 2. Copper glints: warm light seeping up between the shingle courses.
const glints = [
  [180, 600, 120], [330, 640, 90], [470, 585, 70], [620, 660, 130],
  [760, 610, 85], [900, 665, 115], [1080, 600, 80], [1230, 650, 110],
  [60, 690, 95],
];
const glowDefs = glints
  .map(([x, y, r], i) => `<radialGradient id="g${i}" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0%" stop-color="#e2953f" stop-opacity="0.62"/>
    <stop offset="45%" stop-color="#b86522" stop-opacity="0.28"/>
    <stop offset="100%" stop-color="#b86522" stop-opacity="0"/>
  </radialGradient>`)
  .join('');
const glowCircles = glints
  .map(([x, y, r], i) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${Math.round(r * 0.34)}" fill="url(#g${i})"/>`)
  .join('');
const glintSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>${glowDefs}</defs>${glowCircles}
</svg>`;

// 3. The TS mark, with the same glow and contact shadow as the crest.
const SIZE = 420, LEFT = 320, TOP = 225;
const mark = await sharp('icons/logo-ts.png').resize(SIZE, SIZE, { fit: 'inside' }).toBuffer();
const ts = await sharp(mark).modulate({ brightness: 1.03, saturation: 1.12 }).sharpen({ sigma: 0.6 }).toBuffer();
const tsGlow = await sharp(ts).blur(34).modulate({ saturation: 1.25 }).linear(0.5, 0).png().toBuffer();
const tsShadow = await sharp(ts).blur(12).linear(0.3, 0).png().toBuffer();

const composed = await sharp(BG)
  .composite([
    { input: softTiger },
    { input: Buffer.from(glintSvg), blend: 'screen' },
    { input: tsGlow, left: LEFT - 12, top: TOP + 34 },
    { input: tsShadow, left: LEFT + 16, top: TOP + 28 },
    { input: ts, left: LEFT, top: TOP },
  ])
  .toBuffer();

await sharp(composed).resize(1200, null, { fit: 'inside' }).webp({ quality: 86 }).toFile(OUT);
const meta = await sharp(OUT).metadata();
console.log('sign-in banner', `${meta.width}x${meta.height}`, Math.round(fs.statSync(OUT).size / 1024) + ' KB');
