// Builds the big crest used at the top of the welcome, trade portal and auction
// screens: the copper TS monogram in front of a ghosted tiger head, with a pale
// teal mist behind. Everything comes from the app's own art, so the lettering is
// the same TS as the icon and the tiger is the mascot.
import fs from 'node:fs';
import sharp from 'sharp';

const OUT = 'icons';
const SIZE = 900;

const ghost = async () => {
  const src = 'icons/reno-boy-wave.png';
  const meta = await sharp(src).metadata();
  const head = await sharp(src)
    .extract({ left: 0, top: 0, width: meta.width, height: Math.round(meta.height * 0.52) })
    .resize(700, null, { fit: 'inside' })
    .greyscale()
    .linear(1.25, -18) // a touch more contrast than the photo, so the stripes read
    .modulate({ brightness: 1.05 })
    .blur(1.6)
    .ensureAlpha()
    .png()
    .toBuffer();
  // Knock the whole head back so it reads as a ghost, not a second mascot.
  const m = await sharp(head).metadata();
  const veil = Buffer.from(
    `<svg width="${m.width}" height="${m.height}" xmlns="http://www.w3.org/2000/svg"><rect width="${m.width}" height="${m.height}" fill="#8fb9bd" fill-opacity="0.34"/></svg>`
  );
  return sharp(head).composite([{ input: veil, blend: 'dest-in' }]).png().toBuffer();
};

const mist = () =>
  Buffer.from(
    `<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="m" cx="50%" cy="46%" r="46%">
          <stop offset="0%" stop-color="#cfe7e6" stop-opacity="0.26"/>
          <stop offset="62%" stop-color="#9fc6c8" stop-opacity="0.12"/>
          <stop offset="100%" stop-color="#9fc6c8" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="${SIZE / 2}" cy="${SIZE * 0.46}" rx="${SIZE * 0.46}" ry="${SIZE * 0.42}" fill="url(#m)"/>
    </svg>`
  );

const shade = Buffer.from(
  `<svg width="${SIZE}" height="${SIZE}" xmlns="http://www.w3.org/2000/svg">
     <defs><filter id="s" x="-30%" y="-30%" width="160%" height="160%">
       <feGaussianBlur stdDeviation="16"/>
     </filter></defs>
     <ellipse cx="${SIZE / 2}" cy="${SIZE * 0.78}" rx="${SIZE * 0.3}" ry="${SIZE * 0.05}" fill="#000" opacity="0.5" filter="url(#s)"/>
   </svg>`
);

const build = async () => {
  const head = await ghost();
  const headMeta = await sharp(head).metadata();
  const mark = await sharp('icons/logo-ts.png').resize(Math.round(SIZE * 0.72), null, { fit: 'inside' }).toBuffer();
  const markMeta = await sharp(mark).metadata();

  const img = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      { input: mist(), left: 0, top: 0 },
      { input: head, left: Math.round((SIZE - headMeta.width) / 2), top: Math.round(SIZE * 0.04) },
      { input: shade, left: 0, top: 0 },
      { input: mark, left: Math.round((SIZE - markMeta.width) / 2), top: Math.round(SIZE * 0.5 - markMeta.height / 2) },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();

  // Trim the empty margins so the crest sits tight in the page. Only the webp
  // ships; a full-size png here would cost the deploy its weight budget.
  const trimmed = await sharp(img).trim({ threshold: 6 }).png().toBuffer();
  await sharp(trimmed).resize(520, null, { fit: 'inside' }).webp({ quality: 86 }).toFile(`${OUT}/ts-crest.webp`);
  const meta = await sharp(trimmed).metadata();
  console.log('crest', `${meta.width}x${meta.height}`, '-> webp', fs.statSync(`${OUT}/ts-crest.webp`).size, 'bytes');
};

build();
