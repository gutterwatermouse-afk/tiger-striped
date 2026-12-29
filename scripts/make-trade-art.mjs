// Composes the sixteen trade pictures: each generated trade scene with the same
// TS monogram (icons/logo-ts.png) placed in front of it, so the set matches.
// Nothing here is wired into the site; it only writes the pictures for review.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'artifacts/trade-src';
const OUT = 'files/trade-art';
fs.mkdirSync(OUT, { recursive: true });

const TRADES = [
  ['roofing', 'Roofing', 'f0569c41-8a2d-49b1-a65c-a1a40e439de1'],
  ['siding', 'Siding', '4d20e284-11da-4448-ad30-39c37090b2bb', 0.32],
  ['stone', 'Masonry stone', '046ddba0-3f53-4b41-b789-8345d5082cd9', 0.14],
  ['solar', 'Solar', 'f4eded68-bc9e-43e7-8e7d-e3af08c83ff2'],
  ['hvac', 'Heating & cooling', '810fe159-5d10-4490-9c58-7f0b3bbe71ad'],
  ['electrical', 'Electrical', 'd4001c50-d8ad-4767-be69-8d2bd196873f'],
  ['plumbing', 'Plumbing', '910b0e31-37d0-4b25-b133-d4f1175457f6'],
  ['steam', 'Steamfitting', 'fc61196c-2d78-44fa-a39a-290fb8010353'],
  ['carpentry', 'Carpentry', '22935444-a848-46d9-9205-2c66fafd61e6'],
  ['drywall', 'Drywall', '6e385dd8-c4bd-4993-931a-c8d649e03d63'],
  ['welding', 'Welding', '1c7297df-c4ac-45c1-b732-e8bc0c7e1968'],
  ['windows', 'Windows & doors', 'e17ca7f0-0abb-474c-a864-6221ed2339b4'],
  ['eavestrough', 'Eavestrough', '8adc8e5a-4029-42f6-b37f-55327de1527e', 0.10],
  ['painting', 'Painting', 'ab824b87-a4e1-40a6-bf5d-c7d8065c838b'],
  ['insulation', 'Insulation', '2d9a636e-9197-4683-8c01-f10ac8925257'],
  ['concrete', 'Concrete', '6147e1ee-32e5-4469-96b7-76c853c8abbb'],
];

async function shot(id) {
  const file = path.join(SRC, `${id}.jpg`);
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return file;
  const res = await fetch(`https://www.codebuff.com/api/v1/generate-image/${id}.jpg`);
  if (!res.ok) throw new Error(`${id} ${res.status}`);
  fs.mkdirSync(SRC, { recursive: true });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

const tiles = [];
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
for (const [slug, label, id, stripTop] of TRADES) {
  if (ONLY.length && !ONLY.includes(slug)) continue;
  const bg = await sharp(await shot(id)).toBuffer();
  const meta = await sharp(bg).metadata();
  const W = meta.width, H = meta.height;
  const size = Math.round(H * 0.44);
  const left = Math.round((W - size) / 2);
  const top = Math.round(H - size - H * 0.03);

  const mark = await sharp('icons/logo-ts.png').resize(size, size, { fit: 'inside' }).toBuffer();
  const ts = await sharp(mark).modulate({ brightness: 1.03, saturation: 1.12 }).sharpen({ sigma: 0.6 }).toBuffer();
  const glow = await sharp(ts).blur(34).modulate({ saturation: 1.25 }).linear(0.5, 0).png().toBuffer();
  const shadow = await sharp(ts).blur(12).linear(0.3, 0).png().toBuffer();

  const composed = await sharp(bg)
    .composite([
      { input: glow, left: left - 12, top: top + 34 },
      { input: shadow, left: left + 16, top: top + 28 },
      { input: ts, left, top },
    ])
    .toBuffer();

  const webp = await sharp(composed).resize(1200, null, { fit: 'inside' }).webp({ quality: 84 }).toBuffer();
  fs.writeFileSync(path.join(OUT, `${slug}.webp`), webp);
  /* A wide strip cut from the top of the same picture, for the auction cards:
     the tiger whole, the roof running away, and no half-cropped monogram. */
  const strip = await sharp(bg)
    .extract({ left: 0, top: Math.round(H * (stripTop ?? 0.02)), width: W, height: Math.round(H * 0.56) })
    .resize(900, null, { fit: 'inside' })
    .webp({ quality: 82 })
    .toBuffer();
  fs.mkdirSync(path.join(OUT, 'strips'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'strips', `${slug}.webp`), strip);
  fs.writeFileSync(`artifacts/trade-${slug}.jpg`, await sharp(webp).jpeg({ quality: 88 }).toBuffer());
  tiles.push({ slug, label, buffer: webp });
  console.log('done', slug, Math.round(webp.length / 1024) + ' KB');
}

// Contact sheet: 4 x 4, each tile labelled.
const TW = 440, TH = 260, PAD = 14, LBL = 34;
const sheetW = PAD + 4 * (TW + PAD);
const sheetH = PAD + 4 * (TH + LBL + PAD);
const layers = [];
for (let i = 0; i < tiles.length; i++) {
  const col = i % 4, row = Math.floor(i / 4);
  const x = PAD + col * (TW + PAD);
  const y = PAD + row * (TH + LBL + PAD);
  const tile = await sharp(tiles[i].buffer).resize(TW, TH, { fit: 'cover', position: 'center' }).toBuffer();
  layers.push({ input: tile, left: x, top: y });
  const safeLabel = tiles[i].label.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const label = `<svg width="${TW}" height="${LBL}" xmlns="http://www.w3.org/2000/svg">
    <text x="2" y="24" font-family="Georgia, serif" font-size="21" fill="#f2c58c">${safeLabel}</text></svg>`;
  layers.push({ input: Buffer.from(label), left: x, top: y + TH + 4 });
}
await sharp({ create: { width: sheetW, height: sheetH, channels: 3, background: '#0b0a08' } })
  .composite(layers)
  .jpeg({ quality: 90 })
  .toFile('files/trade-art/contact-sheet.jpg');
console.log('sheet', sheetW + 'x' + sheetH);
