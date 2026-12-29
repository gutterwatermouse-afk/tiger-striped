// Build the 17 roof finish books, 17 install guides and the combined install guide.
// Run: node scripts/build-roof-finish-pdfs.mjs (fonts need LD_LIBRARY_PATH on this VM).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { chromium } from 'playwright';

const OUT_DIR = 'files/roof-finish-books';
const TS_LOGO_B64 = fs.readFileSync('icons/logo-ts.png').toString('base64');
fs.mkdirSync(OUT_DIR, { recursive: true });

const ctx = { console };
vm.createContext(ctx);
const dataCode =
  fs.readFileSync('src/js/roof-finish-guides.js', 'utf8') + '\n' +
  fs.readFileSync('src/js/roof-finishes.js', 'utf8') + '\n' +
  'this.__rf = { ROOF_FINISHES, ROOF_FINISH_FAMILIES, ROOF_FINISH_BRANDS, ROOF_FINISH_GUIDES, ROOF_FINISH_NOTES, roofFinishList, roofFinishInfo, roofFinishBrandList, roofFinishGuide, roofFinishCost, roofFinishPdfLinks, roofFinishInstallSteps };';
vm.runInContext(dataCode, ctx);
const RF = ctx.__rf;
const FINISHES = RF.roofFinishList();
const FAMILIES = RF.ROOF_FINISH_FAMILIES;
const NOTES = RF.ROOF_FINISH_NOTES;
const SLUG = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cad = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('en-CA');
const num = (n) => Number(n || 0).toLocaleString('en-CA');

const CSS = `
  :root { --ink:#14212d; --muted:#526272; --navy:#0f2436; --slate:#244a66; --line:#c9d5df; --accent:#e2651b; --soft:#eef4f8; --gold:#f2b33d; }
  * { box-sizing:border-box; }
  body { margin:0; color:var(--ink); font-family:"Segoe UI",Arial,Helvetica,sans-serif; font-size:10.6pt; line-height:1.48; }
  h1,h2,h3,h4 { font-family:Georgia,"Times New Roman",serif; color:var(--navy); line-height:1.16; margin:0 0 8px; }
  h2 { font-size:22pt; border-bottom:3px solid var(--accent); padding-bottom:7px; margin-bottom:14px; }
  h3 { font-size:14pt; margin-top:16px; }
  h4 { font-size:11.5pt; margin:12px 0 4px; font-family:"Segoe UI",Arial,sans-serif; letter-spacing:.02em; }
  p { margin:0 0 9px; }
  ul,ol { margin:4px 0 10px 18px; padding:0; }
  ol { margin-left: 20px; padding-left: 18px; }
  li { margin-bottom:4px; }
  .kicker { font-size:8.5pt; letter-spacing:.16em; text-transform:uppercase; color:var(--accent); font-weight:700; margin-bottom:3px; }
  .lead { font-size:12pt; color:#23384b; line-height:1.45; }
  .muted { color:var(--muted); }
  .small { font-size:9pt; }
  .cover { page-break-after:always; min-height:9.35in; background:linear-gradient(160deg,#0d2132 0%,#173b55 62%,#244a66 100%); color:#fff; padding:52px 48px 42px; position:relative; overflow:hidden; }
  .cover:after { content:""; position:absolute; left:0; right:0; bottom:0; height:16px; background:linear-gradient(90deg,var(--accent) 0 42%,#f2b33d 42% 55%,#0d2132 55%); }
  .cover .brand { font-size:10pt; letter-spacing:.24em; text-transform:uppercase; color:#ffd39d; font-weight:700; }
  .cover h1 { color:#fff; font-size:37pt; margin:46px 0 10px; line-height:1.05; }
  .cover .sub { font-size:15.5pt; color:#d8e8f3; font-family:Georgia,serif; font-style:italic; margin-bottom:30px; }
  .cover .tagline { font-size:13pt; color:#f2f7fb; max-width:6.3in; line-height:1.5; }
  .cover .swatch { width:78px; height:78px; border-radius:10px; border:3px solid rgba(255,255,255,.65); margin:26px 0 12px; }
  .cover .meta { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-top:26px; }
  .cover .meta div { background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.22); border-radius:9px; padding:11px 12px; }
  .cover .meta b { display:block; font-size:17pt; color:#fff; }
  .cover .meta span { font-size:8.3pt; letter-spacing:.12em; text-transform:uppercase; color:#ffd39d; }
  .cover .foot { position:absolute; left:48px; bottom:32px; font-size:8.6pt; color:#bcd4e5; max-width:6.6in; }
  .chapter { page-break-before:always; }
  .chapter.first { page-break-before:auto; }
  .card { border:1px solid var(--line); border-radius:8px; padding:11px 13px; margin:0 0 10px; background:#fff; page-break-inside:avoid; }
  .card.soft { background:var(--soft); }
  .card.warn { background:#fff5ec; border-color:#f3c39f; }
  .card.ok { background:#eef8f2; border-color:#b9dfca; }
  .note { border-left:4px solid var(--accent); background:#fff6ee; padding:9px 12px; margin:10px 0; font-size:9.6pt; page-break-inside:avoid; }
  .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  table { width:100%; border-collapse:collapse; margin:7px 0 12px; font-size:9.4pt; page-break-inside:auto; }
  th { background:var(--navy); color:#fff; text-align:left; padding:6px 7px; font-size:8.5pt; letter-spacing:.05em; text-transform:uppercase; }
  td { border:1px solid var(--line); padding:5px 7px; vertical-align:top; }
  tr:nth-child(even) td { background:#f7fafc; }
  tr { page-break-inside:avoid; }
  .step { border:1px solid var(--line); border-left:4px solid var(--slate); border-radius:6px; padding:9px 12px; margin-bottom:8px; page-break-inside:avoid; background:#fff; }
  .step .num { display:inline-block; background:var(--slate); color:#fff; font-weight:700; border-radius:4px; padding:1px 7px; margin-right:7px; font-size:9pt; }
  .step h4 { display:inline; margin:0; font-size:11.3pt; color:var(--navy); }
  .step .check { margin-top:5px; font-size:8.8pt; color:#1c5b3d; background:#eef8f2; border-radius:4px; padding:4px 7px; }
  .step .check b { color:#15472f; }
  .pill { display:inline-block; background:#e7eff5; color:var(--navy); border-radius:999px; padding:2px 9px; font-size:8.4pt; font-weight:700; margin:0 5px 4px 0; }
  .pill.hot { background:#fff0e3; color:#a4440a; }
  .pill.ok { background:#e7f6ee; color:#155c39; }
  .bars .row { display:grid; grid-template-columns:1.1in 1fr 0.55in; gap:8px; align-items:center; margin-bottom:5px; font-size:9pt; page-break-inside:avoid; }
  .bars .track { height:9px; background:#e3ebf1; border-radius:99px; overflow:hidden; }
  .bars .fill { height:100%; background:var(--slate); border-radius:99px; }
  .bars .fill.hot { background:var(--accent); }
  .bars b { text-align:right; }
  .toc { border:1px solid var(--line); border-radius:8px; padding:8px 14px; background:#fff; }
  .toc .row { display:flex; border-bottom:1px dashed #d3dde5; padding:6px 0; font-size:10pt; }
  .toc .row:last-child { border-bottom:0; }
  .toc .n { width:0.55in; color:var(--accent); font-weight:700; }
  .chart { border:1px solid var(--line); border-radius:8px; padding:8px 10px; background:#fbfdff; margin-bottom:10px; page-break-inside:avoid; }
  .chart svg { width:100%; height:auto; display:block; }
  .twocol { column-count:2; column-gap:20px; }
  .twocol li { break-inside:avoid; }
  .doc-title { font-size:9pt; color:#5c6c7a; font-family:Arial,sans-serif; }
  .pagebreak { page-break-before:always; }
  .avoid { page-break-inside:avoid; }
`;

function rankingSvg(highlightId, width = 760) {
  const rows = FINISHES;
  const left = 260, maxBar = 390, right = 60;
  const rowH = 27, top = 12, height = top + rows.length * rowH + 10;
  let out = `<svg viewBox="0 0 ${width} ${top + rows.length * rowH + 10}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ranking of the 17 roof finishes">`;
  out += `<text x="0" y="10" font-family="Arial" font-size="10" font-weight="700" fill="#526272">RANK / FINISH</text>`;
  out += `<text x="${left + maxBar + 8}" y="10" font-family="Arial" font-size="10" font-weight="700" fill="#526272">SCORE</text>`;
  rows.forEach((f, i) => {
    const y = top + i * rowH;
    const hot = f.id === highlightId;
    const w = Math.max(8, (f.score / 10) * maxBar);
    out += `<text x="0" y="${y + 18}" font-family="Arial" font-size="10.2" font-weight="${hot ? 700 : 400}" fill="${hot ? '#a4440a' : '#14212d'}">#${f.rank} ${esc(f.short)}</text>`;
    out += `<rect x="${left}" y="${y + 7}" width="${maxBar}" height="12" rx="6" fill="#e3ebf1"/>`;
    out += `<rect x="${left}" y="${y + 7}" width="${w.toFixed(1)}" height="12" rx="6" fill="${hot ? '#e2651b' : '#355f7d'}"/>`;
    out += `<text x="${left + maxBar + 8}" y="${y + 18}" font-family="Arial" font-size="10.4" font-weight="700" fill="${hot ? '#a4440a' : '#14212d'}">${f.score.toFixed(1)}</text>`;
  });
  out += '</svg>';
  return out;
}

function scoreBars(f) {
  const labels = { durability: 'Durability', weather: 'Alberta weather fit', value: 'Value for money', maintenance: 'Low maintenance', looks: 'Curb appeal', install: 'Install ease' };
  return `<div class="bars">${Object.entries(f.scores).map(([k, v]) => `<div class="row"><span>${labels[k] || k}</span><div class="track"><div class="fill hot" style="width:${v * 10}%"></div></div><b>${Number(v).toFixed(1)}/10</b></div>`).join('')}</div>`;
}

function table(headers, rows) {
  return `<table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function specsTable(f) {
  return table(['Specification', 'Detail'], [
    ['Lifespan', esc(f.specs.lifespan)],
    ['Warranty', esc(f.specs.warranty)],
    ['Weight', esc(f.specs.weight)],
    ['Minimum pitch', esc(f.specs.pitch)],
    ['Fire', esc(f.specs.fire)],
    ['Hail / impact', esc(f.specs.hail)],
    ['Wind', esc(f.specs.wind)],
    ['Maintenance', esc(f.specs.maintenance)]
  ]);
}

function list(items, ordered = false) {
  const tag = ordered ? 'ol' : 'ul';
  return `<${tag}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
}

function headerTemplate(title) {
  return `<div style="width:100%;font-family:Arial,sans-serif;font-size:7.5pt;color:#678;padding:0 0.55in;display:flex;align-items:center;justify-content:space-between;"><span style="flex:1">${esc(title)}</span><img src="data:image/png;base64,${TS_LOGO_B64}" alt="TS" style="height:24px;width:auto;display:block;" /><span style="flex:1;text-align:right">Tiger Striped · Roof Finish Library</span></div>`;
}
function footerTemplate(title) {
  return `<div style="width:100%;font-family:Arial,sans-serif;font-size:7.5pt;color:#678; padding:0 0.55in; display:flex; justify-content:space-between;"><span>${esc(title)} · Planning guide, confirm local code and manufacturer instructions</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
}

function docHtml(title, body) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

function coverHtml(f, kind = 'book') {
  const g = RF.roofFinishGuide(f.id);
  const label = kind === 'book' ? 'Roof Finish Book' : 'Installation Guide';
  return `<section class="cover">
    <div class="brand">Tiger Striped · Roof Finish Library · ${esc(label)}</div>
    <h1>${esc(f.label)}</h1>
    <div class="sub">${esc(f.tagline)}</div>
    <div class="swatch" style="background:${esc(f.swatch)}"></div>
    <div class="tagline">${esc(kind === 'book' ? f.detail : g.intro)}</div>
    <div class="meta">
      <div><span>Ranking</span><b>#${f.rank} of 17</b></div>
      <div><span>Score</span><b>${f.score.toFixed(1)} / 10</b></div>
      <div><span>Installed cost</span><b>$${num(f.pricing.low)}–${num(f.pricing.high)}/sq</b></div>
    </div>
    <div class="foot">${esc(FAMILIES[f.family].label)} · Typical Alberta installed ${cad(f.pricing.typical)} per square · Lifespan ${esc(f.specs.lifespan)}. ${esc(NOTES.source)}</div>
  </section>`;
}

const TOC = ['What this finish is', 'Performance in Alberta', 'Pricing and value', 'Brands compared', 'Design and specification', 'How to install step by step', 'Maintenance, repair and warranty', 'Ranking and scorecard', 'Questions and answers', 'Site checklist and handover'];

function brandsHtml(f) {
  const brands = RF.roofFinishBrandList(f.id);
  return table(['Brand and line', 'Tier', 'Material factor', 'Notes'], brands.map((b) => [
    `<b>${esc(b.label)}</b>`, esc(b.tier), `${b.factor.toFixed(3)}×`, esc(b.note)
  ])) + `<div class="note"><b>How to use the brand list.</b> Pick the finish first, then choose one of its ${brands.length} brands in the estimate or work-order dropdown. The material factor adjusts the roof-cover material line against the finish base cost; labour, flashings and disposal are quoted separately. Class 4 shingle factors already include the impact-resistant premium.</div>`;
}

function pricingHtml(f, guide) {
  const c20 = RF.roofFinishCost(f.id, 20, 5);
  return `<p class="lead">Planning range for Alberta in 2026: <b>${cad(f.pricing.low)} to ${cad(f.pricing.high)} per square installed</b>, with a typical price near <b>${cad(f.pricing.typical)} per square</b> before GST.</p>
  ${table(['Measure', 'Low', 'Typical', 'High'], [
    ['Installed cost per square (100 sq ft)', cad(f.pricing.low), cad(f.pricing.typical), cad(f.pricing.high)],
    ['Covering material allowance per square', cad(Math.round(f.pricing.material * 0.95)), cad(f.pricing.material), cad(Math.round(f.pricing.material * 1.15))],
    ['Example: 20-square roof installed', cad(f.pricing.low * 20), cad(f.pricing.typical * 20), cad(f.pricing.high * 20)],
    ['Example: 20-square material allowance with 5% waste', cad(c20.material), cad(c20.material), cad(c20.material)]
  ])}
  <div class="grid3">
    <div class="card soft"><div class="kicker">Typical per square</div><h3 style="margin:0">${cad(f.pricing.typical)}</h3><div class="small muted">Installed, before GST</div></div>
    <div class="card soft"><div class="kicker">Material allowance</div><h3 style="margin:0">${cad(c20.material)}</h3><div class="small muted">20 squares, 5% waste</div></div>
    <div class="card soft"><div class="kicker">Labour and install</div><h3 style="margin:0">${cad(c20.labour)}</h3><div class="small muted">20 squares, typical band less material</div></div>
  </div>
  <h4>What moves the price</h4>
  ${list([
    'Roof size, pitch, number of planes, valleys, dormers, chimneys and access all change labour hours.',
    'Tear-off of the old roof, deck repairs, new sheathing, structural upgrades and disposal are quoted separately from the covering.',
    'Ice and water membrane, underlayment layers, flashing metal, snow guards, vents and fasteners vary with finish and site.',
    'Brand tier, colour, gauge or grade and freight to Alberta change the material allowance. '
  ])}
  <p class="small muted">${esc(NOTES.source)} ${esc(NOTES.rates)} The finish rate factor used in the app is ${f.rateFactor.toFixed(2)}× the local shingle base rate.</p>`;
}

function bookHtml(f) {
  const g = RF.roofFinishGuide(f.id);
  const brands = RF.roofFinishBrandList(f.id);
  const family = FAMILIES[f.family];
  const tocRows = TOC.map((t, i) => `<div class="row"><span class="n">${String(i + 1).padStart(2, '0')}</span><span>${esc(t)}</span></div>`).join('');
  const steps = RF.roofFinishInstallSteps(f.id);
  const checklist = steps.map((s) => `<li><b>${esc(s.t)}</b> — ${esc(s.check)}</li>`).join('');
  const body = `
  ${coverHtml(f, 'book')}
  <section>
    <div class="kicker">Contents</div><h2>${esc(f.label)}</h2>
    <p class="lead">A complete field book for homeowners, estimators and roofing crews: what the finish is, how it performs in Alberta, what it costs, which brands supply it, how to specify and install it, and how it ranks against the other 16 finishes.</p>
    <div class="toc">${tocRows}</div>
    <div class="card soft" style="margin-top:14px"><b>At a glance.</b> Rank #${f.rank} of 17 · Score ${f.score.toFixed(1)}/10 · ${esc(family.label)} · Typical ${cad(f.pricing.typical)}/sq · ${esc(f.specs.lifespan)} · ${esc(f.specs.hail)}.</div>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 01</div><h2>What this finish is</h2>
    <p class="lead">${esc(f.detail)}</p>
    <p>${esc(g.intro)}</p>
    <h3>Background and development</h3><p>${esc(g.history)}</p>
    <h3>Material and product specifications</h3><p>${esc(g.materialSpecs)}</p>
    <div class="card soft"><b>Finish profile.</b> ${esc(f.short)} · ${esc(family.label)} · surface colour ${esc(f.swatch)} · rank #${f.rank} · overall ${f.score.toFixed(1)}/10.</div>
    <h3>Best uses</h3><p>${esc(f.bestFor)}</p>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 02</div><h2>Performance in Alberta</h2>
    <p>${esc(f.albertaFit)}</p>
    <p>${esc(g.alberta)}</p>
    ${specsTable(f)}
    <div class="grid2"><div class="card ok"><h4>Advantages</h4>${list(f.pros)}</div><div class="card warn"><h4>Watch points</h4>${list(f.cons)}</div></div>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 03</div><h2>Pricing and value</h2>
    ${pricingHtml(f, g)}
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 04</div><h2>Brands compared</h2>
    <p>${brands.length} approved brands are listed for ${esc(family.label)}. The estimate portal and work orders show this brand list under the Roofing product picker once <b>${esc(f.label)}</b> is selected as the roof finish.</p>
    ${brandsHtml(f)}
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 05</div><h2>Design and specification</h2>
    <h3>Roof design</h3><p>${esc(g.design)}</p>
    <h3>Flashing and detailing</h3><p>${esc(g.detailing)}</p>
    <div class="grid2"><div class="card"><h4>Tools and equipment</h4>${list(g.tools)}</div><div class="card"><h4>Materials to order</h4>${list(g.materialsList)}</div></div>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 06</div><h2>How to install step by step</h2>
    <h3>Before the crew starts</h3><p>${esc(g.prep)}</p>
    <div class="card warn"><b>Safety first.</b> ${esc(g.safety)}</div>
    ${steps.map((s) => `<div class="step"><span class="num">${s.n}</span><h4>${esc(s.t)}</h4><p style="margin:6px 0 0">${esc(s.d)}</p><div class="check"><b>Inspection check:</b> ${esc(s.check)}</div></div>`).join('')}
    <div class="note">Follow the selected manufacturer's printed instructions and the Alberta Building Code 2023 Alberta Edition. Where this book and the wrapper differ, the stricter requirement governs.</div>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 07</div><h2>Maintenance, repair and warranty</h2>
    <h3>Maintenance routine</h3><p>${esc(g.maintenance)}</p>
    <h3>Typical warranty</h3><p>${esc(g.warranty)}</p>
    <h3>Common mistakes to avoid</h3>${list(g.mistakes)}
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 08</div><h2>Ranking and scorecard</h2>
    <p class="lead">${esc(f.reason)}</p>
    <div class="grid2"><div><h3>Overall score</h3><div class="card soft"><div style="font-size:38pt;font-weight:800;color:#e2651b;font-family:Georgia,serif;line-height:1">${f.score.toFixed(1)}<span style="font-size:14pt;color:#526272"> / 10</span></div><div class="small muted">Rank #${f.rank} of 17 · ${esc(family.label)}</div></div><p class="small muted">Scores weigh durability, Alberta weather fit, value, low maintenance, curb appeal and ease of installation.</p></div><div><h3>Score breakdown</h3>${scoreBars(f)}</div></div>
    <h3>All 17 finishes ranked</h3>
    <div class="chart">${rankingSvg(f.id)}</div>
    <p class="small muted">Bars show overall score out of 10. Orange marks this finish. Ranking reflects general Alberta residential suitability; a specific home, budget and insurance requirement can change the best choice.</p>
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 09</div><h2>Questions and answers</h2>
    ${g.faq.map((q) => `<div class="card"><h4>${esc(q.q)}</h4><p style="margin:0">${esc(q.a)}</p></div>`).join('')}
  </section>

  <section class="chapter">
    <div class="kicker">Chapter 10</div><h2>Site checklist and handover</h2>
    <h3>Inspection checklist</h3><ol style="margin-left:20px">${checklist}</ol>
    <h3>Handover notes for the owner</h3>
    ${list([
      `Finish: ${f.label} (${family.label}), rank #${f.rank}, score ${f.score.toFixed(1)}/10.`,
      `Selected brand and line: record the exact brand from the estimate or work order (${brands.length} listed brands).`,
      `Expected life: ${f.specs.lifespan}; warranty: ${f.specs.warranty}.`,
      `Care: ${f.specs.maintenance}.`,
      `Keep spare material from the same batch, the manufacturer paperwork and the roof installation photos with the work order file.`
    ])}
    <div class="card soft"><b>Important.</b> This book is a planning and training guide, not a substitute for engineered drawings, permits, manufacturer instructions or a site-specific quote. Prices are Alberta 2026 planning bands before GST and vary with scope, access, deck condition and market.</div>
  </section>`;
  return docHtml(`${f.label} — Roof Finish Book`, body);
}

function bandHeader(f) {
  return `<div style="background:linear-gradient(160deg,#0d2132,#20445f);color:#fff;border-radius:10px;padding:22px 24px;margin-bottom:14px;">
    <div style="font-size:8.5pt;letter-spacing:.18em;text-transform:uppercase;color:#ffd39d;font-weight:700;">Tiger Striped · Install Guide · ${esc(FAMILIES[f.family].label)}</div>
    <h1 style="color:#fff;font-size:26pt;margin:8px 0 6px;">${esc(f.label)}</h1>
    <div style="font-size:11pt;color:#d8e8f3;">${esc(f.tagline)}</div>
    <div style="margin-top:12px;"><span class="pill hot" style="background:#fff0e3">Rank #${f.rank} of 17 · ${f.score.toFixed(1)}/10</span><span class="pill" style="background:#e7eff5">${cad(f.pricing.low)}–${cad(f.pricing.high)}/sq</span><span class="pill" style="background:#e7eff5">${esc(f.specs.lifespan)}</span></div>
  </div>`;
}

function installHtml(f) {
  const g = RF.roofFinishGuide(f.id);
  const steps = RF.roofFinishInstallSteps(f.id);
  const body = `
  ${bandHeader(f)}
  <p class="lead">${esc(f.detail)}</p>
  <p>${esc(g.intro)}</p>
  <div class="grid3"><div class="card soft"><div class="kicker">Minimum pitch</div><b>${esc(f.specs.pitch)}</b></div><div class="card soft"><div class="kicker">Fire</div><b>${esc(f.specs.fire)}</b></div><div class="card soft"><div class="kicker">Hail / impact</div><b>${esc(f.specs.hail)}</b></div></div>
  <div class="card"><b>Alberta note.</b> ${esc(f.albertaFit)}</div>
  <h3>Required tools</h3><div class="twocol">${list(g.tools)}</div>
  <h3>Materials to order</h3><div class="twocol">${list(g.materialsList)}</div>
  <h3>Preparation</h3><p>${esc(g.prep)}</p>
  <div class="card warn"><b>Safety.</b> ${esc(g.safety)}</div>
  <h3>Design and detailing</h3><p>${esc(g.design)}</p><p>${esc(g.detailing)}</p>

  <section class="chapter">
    <div class="kicker">Field sequence</div><h2>Step-by-step installation</h2>
    <p class="small muted">${esc(f.label)} · ${esc(FAMILIES[f.family].label)} · read the whole sequence before starting and follow the selected manufacturer's printed instructions.</p>
    ${steps.map((s) => `<div class="step"><span class="num">${s.n}</span><h4>${esc(s.t)}</h4><p style="margin:6px 0 0">${esc(s.d)}</p><div class="check"><b>Check:</b> ${esc(s.check)}</div></div>`).join('')}
  </section>

  <section class="chapter">
    <div class="kicker">Care and closeout</div><h2>Maintenance, mistakes and handover</h2>
    <h3>Maintenance routine</h3><p>${esc(g.maintenance)}</p>
    <h3>Warranty notes</h3><p>${esc(g.warranty)}</p>
    <h3>Common mistakes to avoid</h3>${list(g.mistakes)}
    <h3>Inspection and handover checklist</h3>
    <ol style="margin-left:20px">${steps.map((s) => `<li><b>${esc(s.t)}</b> — ${esc(s.check)}</li>`).join('')}</ol>
    <div class="card soft"><b>Code and manufacturer note.</b> Install to the manufacturer's current printed instructions and the Alberta Building Code 2023 Alberta Edition. Use licensed trades and permits where required. This guide is a planning aid; site conditions, engineered drawings and the product data sheet govern.</div>
  </section>`;
  return docHtml(`${f.label} — Install Guide`, body);
}

function combinedHtml() {
  const cover = `<section class="cover">
    <div class="brand">Tiger Striped · Roof Finish Library</div>
    <h1>How to install the 17 roof finishes</h1>
    <div class="sub">A field guide for Alberta roofing crews, estimators and homeowners</div>
    <div class="tagline">Five material families, seventeen finishes, one complete installation sequence for each: asphalt shingles, standing seam metal, clay barrel tile, natural slate and cedar shake. Includes pricing bands, brand lists, Alberta climate notes, step checks and maintenance routines.</div>
    <div class="meta"><div><span>Finishes</span><b>17</b></div><div><span>Families</span><b>5</b></div><div><span>Edition</span><b>Alberta 2026</b></div></div>
    <div class="foot">${esc(NOTES.source)} Always follow the selected manufacturer instructions and the Alberta Building Code 2023 Alberta Edition.</div>
  </section>`;
  const famKeys = Object.keys(FAMILIES).filter((k) => FINISHES.some((f) => f.family === k));
  const intro = `<section>
    <div class="kicker">Introduction</div><h2>How to use this guide</h2>
    <p class="lead">This document collects the installation method for every finish in the Tiger Striped library. Use the ranking graph and price table to choose a finish, read the family chapter for the full crew sequence, then open the finish card for colour, brand, spec and maintenance differences.</p>
    <div class="grid2"><div class="card"><h4>Estimators and sales</h4>${list(['Pick one of 17 finishes, then choose a brand from that finish\'s brand list.', 'Use the pricing bands as planning ranges, not fixed quotes.', 'Check pitch, weight, fire treatment and snow shedding before recommending a finish.'])}</div><div class="card"><h4>Crews and supervisors</h4>${list(['Read the family sequence and finish-specific notes before opening material.', 'Use the inspection check under every step as a hold point.', 'Photograph flashings, fasteners and ventilation for the work-order file.'])}</div></div>
    <h3>Ranking of all 17 finishes</h3>
    <p class="small muted">Scores out of 10 weigh durability, Alberta weather fit, value, low maintenance, curb appeal and installation ease. The best choice still depends on budget, roof shape, insurance and the owner\'s priorities.</p>
    <div class="chart">${rankingSvg('')}</div>
  </section>
  <section class="chapter">
    <div class="kicker">Pricing study</div><h2>Alberta 2026 cost bands</h2>
    <p>Installed costs per square (100 sq ft) before GST. Low and high reflect scope, access, deck repairs, pitch and market; the typical column is the planning midpoint.</p>
    ${table(['Rank', 'Finish', 'Family', 'Low', 'Typical', 'High', 'Lifespan', 'Score'], FINISHES.map((f) => [`#${f.rank}`, `<b>${esc(f.short)}</b>`, esc(FAMILIES[f.family].short), cad(f.pricing.low), cad(f.pricing.typical), cad(f.pricing.high), esc(f.specs.lifespan), `${f.score.toFixed(1)}/10`]))}
    <div class="note">${esc(NOTES.source)} ${esc(NOTES.rates)} Material-only bands exclude trim, fasteners, underlayment, ice shield and flashing. Get itemized local quotes with tear-off, deck repair, disposal, permits and snow guards listed separately.</div>
    <h3>Brand groups at a glance</h3>
    ${table(['Family', 'Brands in the app', 'Brands'], famKeys.map((k) => [esc(FAMILIES[k].label), String(RF.ROOF_FINISH_BRANDS[k].length), RF.ROOF_FINISH_BRANDS[k].map((b) => esc(b.label)).join('; ')]))}
  </section>`;
  const familySections = famKeys.map((key) => {
    const fam = FAMILIES[key];
    const g = RF.ROOF_FINISH_GUIDES[key];
    const listF = FINISHES.filter((f) => f.family === key);
    return `<section class="chapter">
      <div class="kicker">Family chapter · ${esc(fam.label)}</div><h2>${esc(fam.label)}: ${listF.length} finishes</h2>
      <p class="lead">${esc(g.intro)}</p>
      <h3>Background</h3><p>${esc(g.history)}</p>
      <h3>Material and product specifications</h3><p>${esc(g.materialSpecs)}</p>
      <h3>Performance in Alberta</h3><p>${esc(g.alberta)}</p>
      <h3>Design, flashing and detailing</h3><p>${esc(g.design)}</p><p>${esc(g.detailing)}</p>
      <div class="grid2"><div class="card"><h4>Tools</h4>${list(g.tools)}</div><div class="card"><h4>Materials</h4>${list(g.materialsList)}</div></div>
      <div class="card warn"><b>Safety.</b> ${esc(g.safety)}</div>
      <h3>Preparation before tear-off or install</h3><p>${esc(g.prep)}</p>
      <h3>Finish-specific notes</h3>
      ${listF.map((f) => `<div class="card"><h4>#${f.rank} ${esc(f.label)} · ${f.score.toFixed(1)}/10 · ${cad(f.pricing.low)}–${cad(f.pricing.high)}/sq</h4><p style="margin:0 0 4px">${esc(f.detail)}</p><p class="small" style="margin:0 0 4px"><b>Alberta fit:</b> ${esc(f.albertaFit)}</p><p class="small muted" style="margin:0">${esc(f.specs.lifespan)} · ${esc(f.specs.pitch)} · ${esc(f.specs.hail)} · Brands: ${RF.roofFinishBrandList(f.id).map((b) => esc(b.label)).join('; ')}</p></div>`).join('')}
      <h3>Step-by-step installation sequence</h3>
      ${g.installSteps.map((s, i) => `<div class="step"><span class="num">${i + 1}</span><h4>${esc(s.t)}</h4><p style="margin:6px 0 0">${esc(s.d)}</p><div class="check"><b>Inspection check:</b> ${esc(s.check)}</div></div>`).join('')}
      <h3>Maintenance and repair</h3><p>${esc(g.maintenance)}</p>
      <h3>Common mistakes</h3>${list(g.mistakes)}
      <h3>Warranty</h3><p>${esc(g.warranty)}</p>
      <h3>Family questions and answers</h3>
      ${g.faq.map((q) => `<div class="card"><h4>${esc(q.q)}</h4><p style="margin:0">${esc(q.a)}</p></div>`).join('')}
    </section>`;
  }).join('');
  const close = `<section class="chapter">
    <div class="kicker">Closeout</div><h2>Universal safety, inspection and maintenance</h2>
    <h3>Site safety rules for every roof</h3>${list(['Set ladders on firm ground, secured and extended 3 ft above the eave per 12 ft of height where possible.', 'Use personal fall-arrest, guardrails or roof jacks on every roof; never work alone near an open edge.', 'Keep bundles, tile and slate over bearing walls and never overload eaves or unsupported deck.', 'Wear eye and hearing protection when cutting; keep cords and air hoses clear of roof edges.', 'Keep roof dry and frost-free; use cold-rated sealants only when temperatures require.', 'Sweep nails and metal shavings from the roof, lawn, walkways and gutters before leaving.']) }
    <h3>Final inspection checklist</h3>
    ${table(['Area', 'What to verify'], [
      ['Deck', 'Sound, flat, refastened and dry before covering.'],
      ['Underlayment and ice shield', 'Correct layers, high laps, valleys and wall transitions covered.'],
      ['Covering', 'Correct exposure, fastening pattern, offset joints and no damaged pieces.'],
      ['Flashings', 'Step, counter, valley, chimney and skylight flashing layered with the water flow.'],
      ['Vents and pipes', 'All boots and vents sealed and tucked under the upper course; ridge vent slot open.'],
      ['Ventilation', 'Intake and exhaust balanced; attic insulation not blocking soffits.'],
      ['Snow guards', 'Fixed above doors, walkways, decks and driveways where snow sheds.'],
      ['Site and handover', 'Roof and ground clear of debris and nails; photos and warranty papers filed.']
    ])}
    <h3>Maintenance schedule</h3>
    ${table(['When', 'Action'], [
      ['After every hail, wind or heavy snow event', 'Inspect covering, flashings, gutters and snow guards; replace damaged pieces.'],
      ['Each spring', 'Clear leaves and needles; check valleys, boots, ridge vent and attic ventilation.'],
      ['Every 3 to 5 years', 'Review sealant joints and flashing; refresh finish care such as washing or coating per maker.'],
      ['Before sale or insurance renewal', 'File roof age, product data, warranty and inspection photos with the property record.']
    ])}
    <div class="card soft"><b>Code and manufacturer note.</b> Every sequence in this guide must be read together with the selected manufacturer's current printed instructions and the Alberta Building Code 2023 Alberta Edition. Where a product requirement is stricter, follow it. This guide is a planning and training aid, not engineering or legal advice.</div>
  </section>`;
  return docHtml('How to install the 17 roof finishes', cover + intro + familySections + close);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const pdfOptions = (title, sub = '') => ({
    format: 'Letter',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: headerTemplate(sub || title),
    footerTemplate: footerTemplate(sub || title),
    margin: { top: '0.72in', bottom: '0.62in', left: '0.55in', right: '0.55in' }
  });
  const writePdf = async (html, outPath, title, sub) => {
    await page.setContent(html, { waitUntil: 'load' });
    await page.pdf({ path: outPath, ...pdfOptions(title, sub) });
    console.log('wrote', outPath);
  };
  for (const f of FINISHES) {
    const nn = String(f.rank).padStart(2, '0');
    const base = path.join(OUT_DIR, `${nn}-${SLUG(f.id)}`);
    await writePdf(bookHtml(f), `${base}-book.pdf`, `${f.label} — Roof Finish Book`, f.label);
    await writePdf(installHtml(f), `${base}-install.pdf`, `${f.label} — Install Guide`, f.label);
  }
  await writePdf(combinedHtml(), 'files/how-to-install-17-roof-finishes.pdf', 'How to install the 17 roof finishes', '17 roof finishes');
  await browser.close();
  const files = fs.readdirSync(OUT_DIR).filter((x) => x.endsWith('.pdf'));
  console.log('done: ' + files.length + ' finish PDFs + 1 combined guide');
}

main().catch((err) => { console.error(err); process.exit(1); });
