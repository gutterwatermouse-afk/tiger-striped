// The trade thumbnails: the tiger-stripe tile, one per trade.
// Each is the same mark as the app icon — orange fur, dark diagonal stripes,
// a dark inner outline — with the stripe phase nudged per trade so the sixteen
// tiles are family, not copies.
import fs from 'node:fs';
import sharp from 'sharp';

const TRADES = [
  'roofing', 'siding', 'stone', 'solar', 'hvac', 'electrical', 'plumbing', 'steam',
  'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete',
];

const W = 480;
const H = 760;
const STEP = 96; // stripe pitch
const BAR = 46; // stripe width

function tile(index) {
  const phase = (index * 19) % STEP;
  const bars = [];
  for (let x = -600 + phase; x < W + 600; x += STEP) {
    bars.push(`<rect x="${x}" y="-500" width="${BAR}" height="1800"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="fur" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffc266"/>
      <stop offset=".45" stop-color="#ff8a1f"/>
      <stop offset="1" stop-color="#ff5c00"/>
    </linearGradient>
    <clipPath id="tile"><rect width="${W}" height="${H}" rx="92"/></clipPath>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="${W}" height="${H}" fill="url(#fur)"/>
    <g transform="rotate(-28 ${W / 2} ${H / 2})" fill="#0e0e0e" fill-opacity=".82">${bars.join('')}</g>
    <rect x="58" y="58" width="${W - 116}" height="${H - 116}" rx="58" fill="none" stroke="#0b0b0b" stroke-opacity=".3" stroke-width="10"/>
  </g>
</svg>`;
}

fs.mkdirSync('icons', { recursive: true });
let made = 0;
for (const [i, id] of TRADES.entries()) {
  const file = `icons/reno-trade-${id}.webp`;
  await sharp(Buffer.from(tile(i))).webp({ quality: 88 }).toFile(file);
  made += 1;
}
console.log(`wrote ${made} striped trade tiles`);
