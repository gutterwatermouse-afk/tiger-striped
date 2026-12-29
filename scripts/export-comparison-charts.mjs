// Exports the comparison, roadmap, deep-dive and cost charts as high-resolution PNGs.
// Run: LD_LIBRARY_PATH=/tmp/tsf-browser-libs/usr/lib/x86_64-linux-gnu node scripts/export-comparison-charts.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'files', 'charts');
fs.mkdirSync(outDir, { recursive: true });

const COLORS = {
  ink: '#0f172a', muted: '#64748b', line: '#e2e8f0', navy: '#123c4b',
  tiger: '#d97706', st: '#dc2626', teal: '#166554', soft: '#f8fafc',
};
const products = [
  { name: 'ServiceTitan', score: 92, price: 1, color: '#dc2626' },
  { name: 'Tiger Striped', score: 83, price: 1, color: '#d97706' },
  { name: 'Leap', score: 77, price: 3, color: '#db2777' },
  { name: 'AccuLynx', score: 74, price: 1, color: '#059669' },
  { name: 'JobNimbus', score: 72, price: 1, color: '#7c3aed' },
  { name: 'Roofr', score: 68, price: 5, color: '#2563eb' },
  { name: 'Jobber', score: 67, price: 5, color: '#16a34a' },
  { name: 'RoofSnap', score: 47, price: 5, color: '#0891b2' },
  { name: 'SumoQuote', score: 36, price: 2, color: '#ca8a04' },
];
const cats = [
  { key: 'measure', label: 'Roof measurement & takeoff', short: 'Roof measure', tiger: 8, st: 8 },
  { key: 'crm', label: 'CRM & customer records', short: 'CRM & records', tiger: 8, st: 8 },
  { key: 'estimate', label: 'Estimating, proposals & contracts', short: 'Estimating', tiger: 9, st: 10 },
  { key: 'schedule', label: 'Scheduling & dispatch', short: 'Scheduling', tiger: 7, st: 10 },
  { key: 'production', label: 'Production & field documentation', short: 'Production', tiger: 9, st: 10 },
  { key: 'payments', label: 'Invoicing & customer payments', short: 'Payments', tiger: 8, st: 10 },
  { key: 'accounting', label: 'Job costing & accounting', short: 'Accounting', tiger: 10, st: 10 },
  { key: 'payroll', label: 'Payroll & tax', short: 'Payroll', tiger: 10, st: 7 },
  { key: 'comms', label: 'Customer communications & portal', short: 'Comms & portal', tiger: 8, st: 10 },
  { key: 'integrations', label: 'Integrations, openness & AI', short: 'Integrations & AI', tiger: 6, st: 9 },
];
const matrix = {
  'ServiceTitan': [8,8,10,10,10,10,10,7,10,9],
  'Tiger Striped': [8,8,9,7,9,8,10,10,8,6],
  'Leap': [8,8,10,8,9,8,7,1,9,9],
  'AccuLynx': [8,10,9,7,8,8,7,1,8,8],
  'JobNimbus': [7,9,8,8,8,9,6,0,8,9],
  'Roofr': [10,9,9,6,6,8,4,0,8,8],
  'Jobber': [4,8,7,8,7,9,5,1,9,9],
  'RoofSnap': [10,4,8,1,3,7,4,0,5,5],
  'SumoQuote': [5,2,10,1,3,3,2,0,5,5],
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const svgOpen = (w, h, label) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" font-family="Segoe UI, Arial, Helvetica, sans-serif">`;

function overallChart() {
  const w = 1200, h = 650, x0 = 200, x1 = 1070, top = 142, rowH = 47;
  let s = svgOpen(w, h, 'Overall capability score out of 100');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">Overall capability score — 9 roofing products</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">Equal-weight total of 10 categories, out of 100. Price, brand and review volume are not included.</text>`;
  s += `<text x="40" y="102" font-size="13" fill="#475569"><tspan font-weight="800" fill="#b45309">Tiger Striped: 83/100 · #2 of 9</tspan> · ServiceTitan leads at 92/100</text>`;
  for (const v of [0,20,40,60,80,100]) {
    const x = x0 + (v/100)*(x1-x0);
    s += `<line x1="${x}" y1="${top-10}" x2="${x}" y2="${top+9*rowH-2}" stroke="${v===0?'#94a3b8':'#e2e8f0'}" stroke-width="${v===0?1.4:1}"/>`;
    s += `<text x="${x}" y="${top+9*rowH+18}" text-anchor="middle" font-size="12" fill="#64748b">${v}</text>`;
  }
  products.forEach((p, i) => {
    const y = top + i*rowH;
    const bw = (p.score/100)*(x1-x0);
    const bold = p.name === 'Tiger Striped' ? '800' : '700';
    s += `<text x="${x0-14}" y="${y+21}" text-anchor="end" font-size="15.5" font-weight="${bold}" fill="#1e293b">${esc(p.name)}</text>`;
    s += `<rect x="${x0}" y="${y+5}" width="${x1-x0}" height="23" rx="4" fill="#f1f5f9"/>`;
    s += `<rect x="${x0}" y="${y+5}" width="${bw}" height="23" rx="4" fill="${p.color}"/>`;
    s += `<text x="${x0+bw+8}" y="${y+22}" font-size="15.5" font-weight="800" fill="#0f172a">${p.score}</text>`;
    s += `<text x="${w-40}" y="${y+22}" text-anchor="end" font-size="12.5" fill="#64748b">#${i+1}</text>`;
  });
  s += `<text x="40" y="${h-22}" font-size="12" fill="#64748b">Source: roofing-software-comparison-2026-12-22-scores.csv · Scores: 0–10 per category, equal weight · December 22, 2026</text>`;
  return s + '</svg>';
}

function priceChart() {
  const w = 1120, h = 600, x0 = 190, x1 = 1010, top = 136, rowH = 44;
  const sorted = [...products].sort((a,b) => b.price - a.price || a.name.localeCompare(b.name));
  let s = svgOpen(w, h, 'Public price clarity out of 5');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">Public price clarity — 9 roofing products</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">5 = full public plan or rate card. 1 = quote-only or no public platform price list. This is separate from the capability score.</text>`;
  for (let v=0; v<=5; v++) {
    const x = x0 + (v/5)*(x1-x0);
    s += `<line x1="${x}" y1="${top-10}" x2="${x}" y2="${top+9*rowH-2}" stroke="${v===0?'#94a3b8':'#e2e8f0'}"/>`;
    s += `<text x="${x}" y="${top+9*rowH+18}" text-anchor="middle" font-size="12" fill="#64748b">${v}</text>`;
  }
  sorted.forEach((p, i) => {
    const y = top + i*rowH;
    const bw = (p.price/5)*(x1-x0);
    const col = p.name === 'Tiger Striped' ? COLORS.tiger : p.price >= 5 ? '#16a34a' : p.price >= 3 ? '#0891b2' : '#94a3b8';
    const bold = p.name === 'Tiger Striped' ? '800' : '700';
    s += `<text x="${x0-14}" y="${y+22}" text-anchor="end" font-size="15.5" font-weight="${bold}" fill="#1e293b">${esc(p.name)}</text>`;
    s += `<rect x="${x0}" y="${y+7}" width="${x1-x0}" height="21" rx="4" fill="#f1f5f9"/>`;
    s += `<rect x="${x0}" y="${y+7}" width="${bw}" height="21" rx="4" fill="${col}"/>`;
    s += `<text x="${x0+bw+8}" y="${y+23}" font-size="14.5" font-weight="800" fill="#0f172a">${p.price}/5</text>`;
  });
  s += `<text x="40" y="${h-22}" font-size="12" fill="#64748b">Price clarity is not part of the capability total. Tiger Striped: in-app partner/sales seat at C$420 incl. GST; no public platform price list found.</text>`;
  return s + '</svg>';
}

function roadmapChart() {
  const w = 1340, h = 750, x0 = 380, x1 = 1110, top = 138, rowH = 49;
  const rows = [...cats].map(c => ({ ...c, target: c.tiger + (c.key==='integrations'?3:c.key==='schedule'?2:c.key==='payments'?1:c.key==='crm'?1:c.key==='comms'?1:c.key==='measure'?1:0) }))
    .sort((a,b) => (b.target-b.tiger) - (a.target-a.tiger) || a.tiger - b.tiger);
  let s = svgOpen(w, h, 'Tiger Striped today vs 90-day target');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">Tiger Striped: today vs. 90-day target</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">Each bar is the capability score out of 10. Sorted by gap to the category leader. Target total: 92/100 (from 83/100).</text>`;
  s += `<rect x="40" y="95" width="18" height="9" rx="2" fill="#d97706"/><text x="64" y="104" font-size="12.5" fill="#475569">Today</text>`;
  s += `<rect x="122" y="95" width="18" height="9" rx="2" fill="#166554" opacity=".8"/><text x="146" y="104" font-size="12.5" fill="#475569">90-day target</text>`;
  s += `<text x="${w-40}" y="104" text-anchor="end" font-size="13" font-weight="800" fill="#166554">83 → 92</text>`;
  for (let v=0; v<=10; v+=2) {
    const x = x0 + (v/10)*(x1-x0);
    s += `<line x1="${x}" y1="${top-8}" x2="${x}" y2="${top+10*rowH-6}" stroke="${v===0?'#94a3b8':'#e2e8f0'}"/>`;
  }
  rows.forEach((c, i) => {
    const y = top + i*rowH;
    const b1 = (c.tiger/10)*(x1-x0), b2 = (c.target/10)*(x1-x0);
    s += `<text x="${x0-14}" y="${y+24}" text-anchor="end" font-size="14" font-weight="600" fill="#334155">${esc(c.label)}</text>`;
    s += `<rect x="${x0}" y="${y+5}" width="${x1-x0}" height="22" rx="3" fill="#f1f5f9"/>`;
    s += `<rect x="${x0}" y="${y+7}" width="${b1}" height="8" rx="3" fill="#d97706"/>`;
    s += `<rect x="${x0}" y="${y+19}" width="${b2}" height="8" rx="3" fill="#166554" opacity=".8"/>`;
    s += `<text x="${x1+10}" y="${y+25}" font-size="13.5" font-weight="800" fill="#334155">${c.tiger} → ${c.target}</text>`;
  });
  s += `<text x="40" y="${h-22}" font-size="12" fill="#64748b">Source: prioritized roadmap, December 22, 2026. Targets assume each release ships with evidence and passes the same rubric; not a promise of score.</text>`;
  return s + '</svg>';
}

function vsChart() {
  const w = 1360, h = 790, x0 = 380, x1 = 1100, top = 150, rowH = 55;
  const order = ['schedule','integrations','comms','payments','estimate','production','measure','crm','accounting','payroll'];
  const rows = order.map(k => cats.find(c => c.key === k));
  let s = svgOpen(w, h, 'Tiger Striped vs ServiceTitan category scores');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">Tiger Striped vs. ServiceTitan — category scores</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">Same 0–10 rubric. Sorted by ServiceTitan's lead. Tiger Striped leads on payroll; ServiceTitan leads on dispatch, integrations, payments and scale.</text>`;
  s += `<rect x="40" y="96" width="18" height="9" rx="2" fill="#d97706"/><text x="64" y="105" font-size="12.5" fill="#475569">Tiger Striped — 83/100</text>`;
  s += `<rect x="246" y="96" width="18" height="9" rx="2" fill="#dc2626"/><text x="270" y="105" font-size="12.5" fill="#475569">ServiceTitan — 92/100</text>`;
  s += `<text x="${w-40}" y="105" text-anchor="end" font-size="12.5" fill="#64748b">Scores out of 10</text>`;
  for (let v=0; v<=10; v+=2) {
    const x = x0 + (v/10)*(x1-x0);
    s += `<line x1="${x}" y1="${top-8}" x2="${x}" y2="${top+10*rowH-4}" stroke="${v===0?'#94a3b8':'#e2e8f0'}"/>`;
    s += `<text x="${x}" y="${top+10*rowH+18}" text-anchor="middle" font-size="12" fill="#64748b">${v}</text>`;
  }
  rows.forEach((c, i) => {
    const y = top + i*rowH;
    const bt = (c.tiger/10)*(x1-x0), bs = (c.st/10)*(x1-x0);
    const diff = c.st - c.tiger;
    s += `<text x="${x0-16}" y="${y+25}" text-anchor="end" font-size="14.5" font-weight="600" fill="#334155">${esc(c.label)}</text>`;
    s += `<rect x="${x0}" y="${y+5}" width="${x1-x0}" height="29" rx="3" fill="#f8fafc"/>`;
    s += `<rect x="${x0}" y="${y+8}" width="${bt}" height="10" rx="3" fill="#d97706"/>`;
    s += `<rect x="${x0}" y="${y+21}" width="${bs}" height="10" rx="3" fill="#dc2626"/>`;
    s += `<text x="${x1+12}" y="${y+18}" font-size="13" font-weight="800" fill="#334155">${c.tiger}</text>`;
    s += `<text x="${x1+12}" y="${y+31}" font-size="13" font-weight="800" fill="#334155">${c.st}</text>`;
    if (diff > 0) s += `<text x="${w-40}" y="${y+25}" text-anchor="end" font-size="12" font-weight="700" fill="#b91c1c">ST +${diff}</text>`;
    else if (diff < 0) s += `<text x="${w-40}" y="${y+25}" text-anchor="end" font-size="12" font-weight="700" fill="#b45309">Tiger +${Math.abs(diff)}</text>`;
    else s += `<text x="${w-40}" y="${y+25}" text-anchor="end" font-size="12" font-weight="600" fill="#64748b">Tie</text>`;
  });
  s += `<text x="40" y="${h-22}" font-size="12" fill="#64748b">Source: comparison scores, December 22, 2026. Net difference: ServiceTitan +9 points (11 points ahead in 6 categories, 3 behind in payroll).</text>`;
  return s + '</svg>';
}

function heatmapChart() {
  const w = 1460, h = 840, x0 = 238, colW = 108, top = 166, rowH = 60;
  let s = svgOpen(w, h, 'Category score matrix heatmap');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">Category score matrix — all 9 products</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">Scores 0–10, to scale by colour. Amber outline = category leader (ties outlined). Total = sum of the 10 categories.</text>`;
  const colLabels = [
    ['Roof', 'measure'], ['CRM &', 'records'], ['Estimating', '& proposals'], ['Scheduling', '& dispatch'], ['Production', '& field docs'],
    ['Invoicing', '& payments'], ['Job costing', '& accounting'], ['Payroll', '& tax'], ['Customer', 'comms & portal'], ['Integrations', 'API & AI'],
  ];
  colLabels.forEach((lines, j) => {
    const cx = x0 + j*colW + colW/2;
    s += `<text x="${cx}" y="112" text-anchor="middle" font-size="12.5" font-weight="800" fill="#334155">${esc(lines[0])}</text>`;
    s += `<text x="${cx}" y="130" text-anchor="middle" font-size="12.5" font-weight="800" fill="#334155">${esc(lines[1])}</text>`;
  });
  s += `<text x="${x0+10*colW+40}" y="122" text-anchor="middle" font-size="12.5" font-weight="800" fill="#334155">Total</text>`;
  const heat = (v) => {
    if (v <= 0) return '#f8fafc';
    if (v <= 2) return '#ffedd5';
    if (v <= 4) return '#fed7aa';
    if (v <= 5) return '#fdba74';
    if (v <= 6) return '#86c8b6';
    if (v <= 7) return '#4fa38e';
    if (v <= 8) return '#2a8572';
    if (v <= 9) return '#166554';
    return '#0b3f35';
  };
  products.forEach((p, i) => {
    const y = top + i*rowH;
    const row = matrix[p.name];
    s += `<text x="${x0-16}" y="${y+37}" text-anchor="end" font-size="16" font-weight="800" fill="#1e293b">${esc(p.name)}</text>`;
    row.forEach((v, j) => {
      const x = x0 + j*colW;
      const leaders = cats.map((_, k) => Math.max(...products.map(pp => matrix[pp.name][k])));
      const isLeader = v === leaders[j];
      const fill = heat(v);
      const light = v >= 7;
      s += `<rect x="${x+3}" y="${y+5}" width="${colW-6}" height="${rowH-10}" rx="5" fill="${fill}" stroke="${isLeader ? '#d97706' : 'none'}" stroke-width="${isLeader ? 3.2 : 0}"/>`;
      s += `<text x="${x+colW/2}" y="${y+36}" text-anchor="middle" font-size="17" font-weight="800" fill="${light ? '#ffffff' : '#334155'}">${v}</text>`;
    });
    const totalX = x0 + 10*colW + 40;
    s += `<rect x="${totalX-38}" y="${y+7}" width="76" height="${rowH-14}" rx="5" fill="#f1f5f9"/>`;
    s += `<text x="${totalX}" y="${y+37}" text-anchor="middle" font-size="17" font-weight="800" fill="#0b2a38">${p.score}</text>`;
  });
  const legY = h - 64;
  s += `<text x="40" y="${legY}" font-size="12.5" fill="#64748b">Colour scale:</text>`;
  [0,2,4,6,8,10].forEach((v, i) => {
    const x = 132 + i*76;
    s += `<rect x="${x}" y="${legY-13}" width="42" height="16" rx="3" fill="${heat(v)}"/>`;
    s += `<text x="${x+21}" y="${legY+18}" text-anchor="middle" font-size="11.5" fill="#64748b">${v}</text>`;
  });
  s += `<text x="${w-40}" y="${legY}" text-anchor="end" font-size="12" fill="#64748b">0 = no public evidence or not offered; it does not prove absence.</text>`;
  s += `<text x="40" y="${h-22}" font-size="12" fill="#64748b">Source: roofing-software-comparison-2026-12-22-scores.csv · Equal-weight categories · December 22, 2026</text>`;
  return s + '</svg>';
}

function costCohortChart() {
  const w = 1220, h = 720, x0 = 300, x1 = 1040, top = 158, rowH = 96, max = 210000;
  const rows = [
    { name: 'Tiger Striped', sub: '3 seats × C$400/mo · no setup fee in model', val: 43200, color: '#d97706' },
    { name: 'ServiceTitan · Low', sub: 'US$199/tech/mo · US$5,000 setup', val: 58781, color: '#f87171' },
    { name: 'ServiceTitan · Mid', sub: 'US$299/tech/mo · US$15,000 setup', val: 99101, color: '#dc2626' },
    { name: 'ServiceTitan · High', sub: 'US$500/tech/mo · US$50,000 setup', val: 201600, color: '#7f1d1d' },
  ];
  const money = (n) => 'C$' + Math.round(n).toLocaleString('en-CA');
  let s = svgOpen(w, h, 'Three-year cost scenario for Tiger Striped and ServiceTitan');
  s += `<rect width="${w}" height="${h}" fill="#fff"/>`;
  s += `<text x="40" y="47" font-size="27" font-weight="800" fill="#0b2a38">3-year software cost — Tiger Striped vs. ServiceTitan</text>`;
  s += `<text x="40" y="76" font-size="14" fill="#64748b">5 field technicians + 2 sales seats · CAD before tax · USD converted at 1.44 CAD/USD.</text>`;
  s += `<text x="40" y="101" font-size="12.5" fill="#64748b">ServiceTitan is quote-only: Low/Mid/High are scenario estimates from vendor calculator and third-party reports, not a quote.</text>`;
  for (let v=0; v<=200000; v+=50000) {
    const x = x0 + (v/max)*(x1-x0);
    s += `<line x1="${x}" y1="${top-14}" x2="${x}" y2="${top+4*rowH-2}" stroke="${v===0?'#94a3b8':'#e2e8f0'}"/>`;
    s += `<text x="${x}" y="${top+4*rowH+18}" text-anchor="middle" font-size="12" fill="#64748b">${v===0?'0':'C$'+(v/1000)+'k'}</text>`;
  }
  rows.forEach((r, i) => {
    const y = top + i*rowH;
    const bw = Math.min(x1-x0, (r.val/max)*(x1-x0));
    s += `<text x="${x0-16}" y="${y+22}" text-anchor="end" font-size="16" font-weight="800" fill="#1e293b">${esc(r.name)}</text>`;
    s += `<text x="${x0-16}" y="${y+42}" text-anchor="end" font-size="11.5" fill="#64748b">${esc(r.sub)}</text>`;
    s += `<rect x="${x0}" y="${y+5}" width="${x1-x0}" height="39" rx="6" fill="#f1f5f9"/>`;
    s += `<rect x="${x0}" y="${y+5}" width="${bw}" height="39" rx="6" fill="${r.color}"/>`;
    s += `<text x="${x0+bw > x1-130 ? x0+bw-12 : x0+bw+10}" y="${y+31}" text-anchor="${x0+bw > x1-130 ? 'end' : 'start'}" font-size="16" font-weight="800" fill="${x0+bw > x1-130 ? '#ffffff' : '#0f172a'}">${money(r.val)}</text>`;
    if (i > 0) {
      const diff = r.val - rows[0].val;
      s += `<text x="${x0}" y="${y+63}" font-size="12" font-weight="700" fill="#b91c1c">+${money(diff)} vs. Tiger Striped planning cost</text>`;
    }
  });
  s += `<text x="40" y="${h-38}" font-size="11.8" fill="#64748b">Tiger Striped planning cost uses the in-app C$400/seat/month + GST seat rate: 1 contractor seat covering the crew + 2 sales seats. Confirm your actual quote.</text>`;
  s += `<text x="40" y="${h-20}" font-size="11.8" fill="#64748b">Excludes Pro add-ons, report fees, card fees, taxes and third-party payroll/accounting software. ServiceTitan figures are not confirmed by ServiceTitan.</text>`;
  return s + '</svg>';
}

const charts = [
  ['overall-capability-scores', overallChart()],
  ['category-score-matrix', heatmapChart()],
  ['price-clarity', priceChart()],
  ['roadmap-current-vs-target', roadmapChart()],
  ['tiger-vs-servicetitan-scores', vsChart()],
  ['three-year-cost-scenarios', costCohortChart()],
];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, deviceScaleFactor: 2 });
for (const [name, svg] of charts) {
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:#fff}svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: 'load' });
  const el = await page.$('svg');
  const box = await el.boundingBox();
  await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: Math.round(box.width), height: Math.round(box.height) } });
  console.log('exported', name + '.png', `${Math.round(box.width)}x${Math.round(box.height)}`);
}
await browser.close();
