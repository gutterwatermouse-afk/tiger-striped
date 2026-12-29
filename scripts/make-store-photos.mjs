// Tiger Striped Store product photos for the Devices and Mugs items.
// Renders each picture in headless Firefox and saves it as photos/store-*.jpg
// (PNG data with a .jpg name, like the other store photos) plus a copy in
// public/photos/. Run: source scripts/browser-env.sh; node scripts/make-store-photos.mjs
import fs from 'node:fs';
import { firefox } from 'playwright';

const BG = `<defs>
  <radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0%" stop-color="#fbf5ea"/><stop offset="100%" stop-color="#eadbc4"/></radialGradient>
  <linearGradient id="copper" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e08a3c"/><stop offset="100%" stop-color="#a8551a"/></linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#3a3f45"/><stop offset="35%" stop-color="#d9dde1"/><stop offset="55%" stop-color="#9aa0a6"/><stop offset="100%" stop-color="#2b2f34"/></linearGradient>
  <linearGradient id="white" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#e7e0d5"/></linearGradient>
  <linearGradient id="black" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b3b3b"/><stop offset="100%" stop-color="#111"/></linearGradient>
  <linearGradient id="kraft" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d2a86e"/><stop offset="100%" stop-color="#b0844b"/></linearGradient>
  <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>`;

const shadow = (cx = 512, cy = 800, rx = 250, ry = 42) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#6b4a2a" opacity=".28" filter="url(#soft)"/>`;

/* Black and copper tiger stripes clipped to a shape. */
const stripes = (id, shape, x, y, w, h, n = 6) => {
  const out = [`<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`];
  let paths = '';
  for (let i = 0; i < n; i += 1) {
    const sy = y + (h / n) * i + h / n * 0.45;
    const dir = i % 2 ? 1 : -1;
    paths += `<path d="M ${x - 20} ${sy} C ${x + w * 0.3} ${sy - 26 * dir}, ${x + w * 0.6} ${sy + 30 * dir}, ${x + w + 20} ${sy - 12 * dir}" stroke="#151515" stroke-width="${h / n * 0.42}" fill="none" stroke-linecap="round"/>`;
    paths += `<path d="M ${x - 20} ${sy + h / n * 0.34} C ${x + w * 0.3} ${sy + h / n * 0.34 - 26 * dir}, ${x + w * 0.6} ${sy + h / n * 0.34 + 30 * dir}, ${x + w + 20} ${sy + h / n * 0.34 - 12 * dir}" stroke="url(#copper)" stroke-width="${h / n * 0.2}" fill="none" stroke-linecap="round"/>`;
  }
  return `${out.join('')}<g clip-path="url(#${id})">${paths}</g>`;
};
const tsLogo = (cx, cy, size = 92, color = '#151515') => `<g>
  <text x="${cx}" y="${cy + size * 0.34}" text-anchor="middle" font-family="Georgia, 'DejaVu Serif', serif" font-weight="900" font-size="${size}" fill="${color}" letter-spacing="2">TS</text>
  <rect x="${cx - size * 0.62}" y="${cy + size * 0.52}" width="${size * 1.24}" height="${Math.max(6, size * 0.09)}" rx="4" fill="url(#copper)"/>
</g>`;

const mug = () => `${BG}${shadow(512, 742, 235, 36)}
  <g>
    <path d="M 665 330 C 800 330, 820 560, 660 580" fill="none" stroke="url(#white)" stroke-width="46" stroke-linecap="round"/>
    <path d="M 665 330 C 800 330, 820 560, 660 580" fill="none" stroke="#c9bfae" stroke-width="8" stroke-linecap="round" opacity=".55"/>
    <path d="M 318 270 L 706 270 L 678 690 C 674 726, 644 742, 512 742 C 380 742, 350 726, 346 690 Z" fill="url(#white)"/>
    <ellipse cx="512" cy="270" rx="194" ry="38" fill="#f3ede2" stroke="#c9bfae" stroke-width="5"/>
    <ellipse cx="512" cy="272" rx="164" ry="26" fill="#4a2a12"/>
    ${stripes('m1', null, 330, 500, 370, 120, 4)}
    ${tsLogo(512, 392, 110)}
    <path d="M 352 640 C 420 700, 610 700, 674 640" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="14" opacity=".5"/>
  </g>`;

const travelMug = () => `${BG}${shadow(512, 806, 195, 34)}
  <g>
    <rect x="392" y="170" width="240" height="82" rx="34" fill="url(#black)"/>
    <rect x="428" y="204" width="168" height="26" rx="10" fill="#2a2a2a"/>
    <rect x="376" y="236" width="272" height="548" rx="46" fill="url(#steel)"/>
    <rect x="376" y="300" width="272" height="150" fill="#1a1a1a" opacity=".92"/>
    ${stripes('t1', null, 376, 300, 272, 150, 4)}
    <rect x="376" y="470" width="272" height="12" fill="url(#copper)"/>
    ${tsLogo(512, 540, 104, '#151515')}
    <rect x="406" y="262" width="26" height="500" rx="13" fill="rgba(255,255,255,.35)" opacity=".5"/>
  </g>`;

const campMug = () => `${BG}${shadow(512, 748, 240, 36)}
  <g>
    <path d="M 655 345 C 790 345, 800 560, 650 575" fill="none" stroke="#e9e4da" stroke-width="40" stroke-linecap="round"/>
    <path d="M 655 345 C 790 345, 800 560, 650 575" fill="none" stroke="#1d1d1d" stroke-width="12" stroke-linecap="round" opacity=".75"/>
    <path d="M 326 274 L 698 274 L 671 692 C 667 727, 640 744, 512 744 C 384 744, 357 727, 353 692 Z" fill="url(#white)"/>
    <ellipse cx="512" cy="274" rx="186" ry="36" fill="#f2ece2"/>
    <ellipse cx="512" cy="274" rx="186" ry="36" fill="none" stroke="#1f1f1f" stroke-width="16"/>
    <ellipse cx="512" cy="276" rx="160" ry="25" fill="#4a2a12"/>
    ${stripes('c1', null, 336, 506, 354, 116, 4)}
    ${tsLogo(512, 392, 104)}
    <rect x="300" y="286" width="30" height="420" rx="15" fill="#1f1f1f"/>
    <rect x="692" y="286" width="30" height="420" rx="15" fill="#1f1f1f"/>
  </g>`;

const mugSet = () => `${BG}${shadow(512, 820, 360, 44)}
  <g>
    <path d="M 170 540 L 854 540 L 810 830 L 214 830 Z" fill="url(#kraft)"/>
    <path d="M 170 540 L 854 540 L 842 600 L 182 600 Z" fill="#c79a5f"/>
    <g transform="translate(-70,-40)">
      <path d="M 590 400 C 700 400, 706 590, 568 596" fill="none" stroke="url(#white)" stroke-width="34" stroke-linecap="round"/>
      <path d="M 590 400 C 700 400, 706 590, 568 596" fill="none" stroke="#c9bfae" stroke-width="6" stroke-linecap="round" opacity=".5"/>
      <path d="M 300 320 L 600 320 L 578 660 C 574 690, 550 702, 450 702 C 350 702, 326 690, 322 660 Z" fill="url(#white)"/>
      <ellipse cx="450" cy="320" rx="150" ry="30" fill="#f3ede2" stroke="#c9bfae" stroke-width="5"/>
      <ellipse cx="450" cy="322" rx="124" ry="20" fill="#4a2a12"/>
      ${stripes('s1', null, 308, 520, 286, 100, 4)}
      ${tsLogo(450, 416, 86)}
    </g>
    <g transform="translate(165,55)">
      <path d="M 232 370 C 344 370, 352 548, 226 560" fill="none" stroke="url(#white)" stroke-width="34" stroke-linecap="round"/>
      <path d="M 300 320 L 600 320 L 578 660 C 574 690, 550 702, 450 702 C 350 702, 326 690, 322 660 Z" fill="url(#white)"/>
      <ellipse cx="450" cy="320" rx="150" ry="30" fill="#f3ede2" stroke="#c9bfae" stroke-width="5"/>
      <ellipse cx="450" cy="322" rx="124" ry="20" fill="#4a2a12"/>
      ${stripes('s2', null, 308, 520, 286, 100, 4)}
      ${tsLogo(450, 416, 86)}
    </g>
    <g transform="translate(360,560)">
      <rect x="0" y="0" width="250" height="170" rx="18" fill="url(#black)"/>
      ${stripes('s3', null, 0, 0, 250, 170, 5)}
      <rect x="0" y="0" width="250" height="170" rx="18" fill="none" stroke="url(#copper)" stroke-width="8"/>
    </g>
    <g transform="translate(240,610)">
      <rect x="0" y="0" width="210" height="140" rx="16" fill="url(#black)"/>
      ${stripes('s4', null, 0, 0, 210, 140, 5)}
      <rect x="0" y="0" width="210" height="140" rx="16" fill="none" stroke="url(#copper)" stroke-width="8"/>
    </g>
  </g>`;

const powerBank = () => `${BG}${shadow(512, 760, 250, 38)}
  <g transform="rotate(-8 512 512)">
    <rect x="292" y="300" width="440" height="440" rx="56" fill="url(#black)"/>
    <rect x="292" y="300" width="440" height="440" rx="56" fill="none" stroke="#2f2f2f" stroke-width="6"/>
    <rect x="312" y="360" width="400" height="130" fill="#161616"/>
    ${stripes('p1', null, 312, 360, 400, 130, 5)}
    ${tsLogo(512, 520, 120, '#f1e5d2')}
    <g fill="url(#copper)"><circle cx="420" cy="676" r="12"/><circle cx="458" cy="676" r="12"/><circle cx="496" cy="676" r="12"/><circle cx="534" cy="676" r="12"/></g>
    <circle cx="632" cy="676" r="15" fill="#2c2c2c" stroke="url(#copper)" stroke-width="4"/>
    <rect x="372" y="700" width="90" height="18" rx="9" fill="#242424" stroke="#444" stroke-width="3"/>
    <rect x="550" y="700" width="64" height="18" rx="9" fill="#242424" stroke="#444" stroke-width="3"/>
  </g>`;

const phoneCharger = () => `${BG}${shadow(512, 790, 280, 40)}
  <g>
    <rect x="330" y="270" width="330" height="330" rx="64" fill="url(#white)"/>
    <rect x="330" y="270" width="330" height="330" rx="64" fill="none" stroke="#d6cdbd" stroke-width="8"/>
    <rect x="362" y="380" width="266" height="104" fill="#f6f1e8"/>
    ${stripes('w1', null, 362, 380, 266, 104, 4)}
    ${tsLogo(495, 322, 82)}
    <rect x="440" y="212" width="44" height="74" rx="10" fill="#c9cfd4"/>
    <rect x="512" y="212" width="44" height="74" rx="10" fill="#c9cfd4"/>
    <rect x="458" y="592" width="72" height="46" rx="14" fill="#2a2a2a"/>
    <path d="M 494 638 C 494 770, 650 820, 800 700" fill="none" stroke="#222" stroke-width="26" stroke-linecap="round"/>
    <path d="M 494 638 C 494 770, 650 820, 800 700" fill="none" stroke="url(#copper)" stroke-width="8" stroke-linecap="round" stroke-dasharray="1 30"/>
    <rect x="770" y="664" width="84" height="56" rx="12" fill="#1d1d1d" transform="rotate(24 812 692)"/>
    <rect x="812" y="676" width="36" height="32" rx="6" fill="#c9cfd4" transform="rotate(24 830 692)"/>
  </g>`;

const speaker = () => `${BG}${shadow(512, 760, 270, 40)}
  <g>
    <rect x="352" y="240" width="320" height="520" rx="120" fill="url(#black)"/>
    <rect x="352" y="240" width="320" height="520" rx="120" fill="none" stroke="#333" stroke-width="8"/>
    <rect x="392" y="330" width="240" height="330" rx="70" fill="#191919"/>
    ${stripes('b1', null, 392, 330, 240, 330, 9)}
    <rect x="392" y="330" width="240" height="330" rx="70" fill="none" stroke="url(#copper)" stroke-width="10"/>
    ${tsLogo(512, 262, 56, '#f1e5d2')}
    <circle cx="426" cy="694" r="11" fill="url(#copper)"/><circle cx="512" cy="694" r="11" fill="#444"/><circle cx="598" cy="694" r="11" fill="#444"/>
    <path d="M 404 274 C 360 250, 340 210, 356 168" fill="none" stroke="#1f1f1f" stroke-width="22" stroke-linecap="round"/>
    <rect x="340" y="140" width="54" height="44" rx="12" fill="url(#copper)"/>
  </g>`;

const earbuds = () => `${BG}${shadow(512, 780, 280, 40)}
  <g>
    <path d="M 250 470 C 250 360, 774 360, 774 470 L 774 690 C 774 760, 700 790, 512 790 C 324 790, 250 760, 250 690 Z" fill="url(#white)"/>
    <path d="M 250 470 C 250 520, 774 520, 774 470 L 774 690 C 774 760, 700 790, 512 790 C 324 790, 250 760, 250 690 Z" fill="url(#white)"/>
    <ellipse cx="512" cy="470" rx="262" ry="86" fill="#d9d2c6"/>
    <ellipse cx="512" cy="466" rx="236" ry="66" fill="#2a2019"/>
    ${stripes('e1', null, 262, 520, 500, 96, 4)}
    ${tsLogo(512, 668, 104)}
    <g transform="translate(392,336) rotate(-14)">
      <ellipse cx="0" cy="0" rx="64" ry="58" fill="#161616"/>
      <ellipse cx="-8" cy="-6" rx="44" ry="38" fill="#262626"/>
      <rect x="-14" y="24" width="28" height="120" rx="14" fill="#161616"/>
      <rect x="-14" y="70" width="28" height="46" rx="14" fill="url(#copper)"/>
    </g>
    <g transform="translate(632,336) rotate(14)">
      <ellipse cx="0" cy="0" rx="64" ry="58" fill="#161616"/>
      <ellipse cx="8" cy="-6" rx="44" ry="38" fill="#262626"/>
      <rect x="-14" y="24" width="28" height="120" rx="14" fill="#161616"/>
      <rect x="-14" y="70" width="28" height="46" rx="14" fill="url(#copper)"/>
    </g>
  </g>`;

const items = [
  ['store-mug', mug],
  ['store-travel-mug', travelMug],
  ['store-camp-mug', campMug],
  ['store-mug-set', mugSet],
  ['store-power-bank', powerBank],
  ['store-phone-charger', phoneCharger],
  ['store-bt-speaker', speaker],
  ['store-earbuds', earbuds],
];

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  for (const [name, make] of items) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${make()}</svg>`;
    await page.setContent(`<html><body style="margin:0;background:#efe4d3">${svg}</body></html>`);
    const buf = await page.screenshot({ type: 'png' });
    for (const dir of ['photos', 'public/photos']) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(`${dir}/${name}.jpg`, buf);
    }
    console.log('wrote', `${name}.jpg`, buf.length, 'bytes');
  }
} finally {
  await browser.close();
}
