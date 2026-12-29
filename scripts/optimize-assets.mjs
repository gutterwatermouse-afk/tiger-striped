// Trim the picture weight so the site has room for more artwork.
// Reno poses and the TradeSbook photos become webp; the social share card stays
// a png (some networks only accept png/jpg there) but is re-compressed.
// Run once: renames are applied to the source references below, so running it
// again finds nothing left to convert.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const kb = (f) => Math.round(fs.statSync(f).size / 1024);
const jobs = [];

for (const f of fs.readdirSync('icons')) {
  if (/^reno-(boy|role)/.test(f) && f.endsWith('.png')) jobs.push({ from: `icons/${f}`, to: `icons/${f.replace(/\.png$/, '.webp')}` });
}
for (const f of fs.readdirSync('photos')) {
  if (/\.jpe?g$/i.test(f)) jobs.push({ from: `photos/${f}`, to: `photos/${f.replace(/\.jpe?g$/i, '.webp')}` });
}

for (const { from, to } of jobs) {
  await sharp(from).webp({ quality: 84, alphaQuality: 90 }).toFile(to);
  console.log(`${from} ${kb(from)}KB -> ${to} ${kb(to)}KB`);
  fs.unlinkSync(from);
}

const share = 'icons/share-card.png';
if (fs.existsSync(share)) {
  const before = kb(share);
  const tmp = `${share}.tmp`;
  await sharp(share).png({ compressionLevel: 9, palette: true, quality: 82, effort: 8 }).toFile(tmp);
  if (fs.statSync(tmp).size < fs.statSync(share).size) {
    fs.renameSync(tmp, share);
    console.log(`${share} ${before}KB -> ${kb(share)}KB`);
  } else {
    fs.unlinkSync(tmp);
    console.log(`${share} left as it was (already tight)`);
  }
}

// Point the source at the new files.
const edits = [
  ['src/js/reno-tiger.js', '.png?v=reno1', '.webp?v=reno2'],
  ['src/js/views/tradesbook.js', './photos/roof-crew.jpg', './photos/roof-crew.webp'],
  ['src/js/views/tradesbook.js', './photos/siding-wall.jpg', './photos/siding-wall.webp'],
  ['src/js/views/tradesbook.js', './photos/tailgate-tools.jpg', './photos/tailgate-tools.webp'],
];
for (const [file, find, replace] of edits) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(find)) continue;
  fs.writeFileSync(file, text.split(find).join(replace));
  console.log(`${file}: ${find} -> ${replace}`);
}
