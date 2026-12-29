// Render Reno the tiger into the app icon sizes the manifest, the favicon and
// iOS look for. Source art: icons/tiger-icon.svg (rounded tile) and
// icons/tiger-icon-maskable.svg (full bleed, extra padding).
import fs from 'node:fs';
import sharp from 'sharp';

const jobs = [
  ['icons/tiger-icon.svg', 'icons/logo-1024.png', 1024],
  ['icons/tiger-icon.svg', 'icons/logo-512.png', 512],
  ['icons/tiger-icon.svg', 'icons/logo-256.png', 256],
  ['icons/tiger-icon.svg', 'icons/logo-192.png', 192],
  ['icons/tiger-icon.svg', 'icons/apple-touch-icon-logo.png', 180],
  ['icons/tiger-icon.svg', 'icons/favicon-64.png', 64],
  ['icons/tiger-icon-maskable.svg', 'icons/logo-maskable-512.png', 512],
];

for (const [src, out, size] of jobs) {
  const svg = fs.readFileSync(src);
  await sharp(svg, { density: 384 }).resize(size, size, { fit: 'cover' }).png({ compressionLevel: 9 }).toFile(out);
  console.log(`${out} ${size}x${size}`);
}
