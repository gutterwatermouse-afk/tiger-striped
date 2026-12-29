// Compose the office/portal pictures (quote portal, accounting portal, partners
// portal, customer auction and customer quote portals): each is a tiger scene
// with the same TS mark in front, sized and placed like the trade pictures.
import sharp from 'sharp';
import fs from 'node:fs';

const SRC = 'artifacts/portal-src';
const OUT = 'files/portal-art';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(SRC, { recursive: true });

const PAGES = [
  ['portal-quote', 'Quote portal', '848fbed5-3a6c-4824-9959-b57db3b0460b'],
  ['portal-accounting', 'Accounting portal', '525e6ecb-68cc-48f4-8df7-8286335dda9b'],
  ['portal-partners', 'Partners portal', '8373a8dc-387a-4a1c-814d-efc199dabb88'],
  ['portal-auctions', 'Auction portal (customer)', 'fa831e8b-f39b-4870-b67c-349c060724ae'],
  ['portal-estimates', 'Quote portal (customer)', 'fd4dc6ea-91d0-4e9f-b396-39529f7d80f5'],
  ['page-today', 'Today', 'bd44e306-fd52-4577-b65d-8e413826d5f3'],
  ['page-inbox', 'Inbox', '7e45d969-a7ce-4243-ac80-c3aeeb89b665'],
  ['page-money', 'Money', '7c1c8ae9-7967-466e-838c-15310aa25086'],
  ['page-work-orders', 'Estimator & work orders', '8f0f6b95-a1a0-449b-b7b1-bff45ad2c955'],
  ['page-tradesbook', 'TradeSbook', 'c728244f-f62b-4073-ade6-7e1b5406607d'],
  ['page-messenger', 'Messenger', 'c436a17e-b0aa-4b5c-aa2f-fc59977e1e2d'],
  ['page-quote', 'Request a quote', 'b6ce5a85-6f8f-4380-95d1-f10bea288bd3'],
];
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);

async function shot(id) {
  const file = `${SRC}/${id}.jpg`;
  if (fs.existsSync(file) && fs.statSync(file).size > 1000) return file;
  const res = await fetch(`https://www.codebuff.com/api/v1/generate-image/${id}.jpg`);
  if (!res.ok) throw new Error(`${id} ${res.status}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

const tiles = [];
for (const [slug, label, id] of PAGES) {
  if (ONLY.length && !ONLY.includes(slug)) continue;
  const bg = await sharp(await shot(id)).toBuffer();
  const meta = await sharp(bg).metadata();
  const H = meta.height, W = meta.width;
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
  fs.writeFileSync(`icons/${slug}.webp`, webp);
  fs.writeFileSync(`${OUT}/${slug}.webp`, webp);
  fs.writeFileSync(`artifacts/${slug}.jpg`, await sharp(webp).jpeg({ quality: 88 }).toBuffer());
  tiles.push({ slug, label, buffer: webp });
  console.log('done', slug, Math.round(webp.length / 1024) + ' KB');
}

// Review sheet, 3 x 2, no text labels (fonts are not installed here).
const TW = 560, TH = 302, PAD = 10;
const cols = 3;
const W = PAD + cols * (TW + PAD);
const H = PAD + 2 * (TH + PAD);
const layers = [];
for (let i = 0; i < tiles.length; i++) {
  const b = await sharp(tiles[i].buffer).resize(TW, TH, { fit: 'cover' }).toBuffer();
  layers.push({ input: b, left: PAD + (i % cols) * (TW + PAD), top: PAD + Math.floor(i / cols) * (TH + PAD) });
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0a08' } })
  .composite(layers)
  .jpeg({ quality: 90 })
  .toFile('artifacts/portal-art-sheet.jpg');
console.log('sheet', `${W}x${H}`);
