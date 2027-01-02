// Editable material dollar figures and every estimate figure (tb961).
//
//   source scripts/browser-env.sh
//   node scripts/test-figure-edits.mjs
//
// A pass means: every material line has an Edit button, the material modal
// changes qty / unit cost / line total, the summary and estimate math update
// immediately, a saved material price reaches supplier prices, the quote price,
// labour, measured area and extra line figures edit through their Edit buttons,
// and the supplier prices page has an Edit button on every row.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3291;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-figures-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'owner.figures@example.com';
const OWNER_PW = 'FigureEdits2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 } });
  page.on('pageerror', (err) => errors.push(String(err.message)));
  const response = await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  assert.equal(response.status(), 200, 'local server did not answer 200');
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash && location.hash !== '#/signin', null, { timeout: 30000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => sessionStorage.removeItem('tsf-estimate-builder'));
  await page.goto(`${LOCAL}#/estimator`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('[data-est-mode="deep"]', { timeout: 20000 });
  await page.locator('[data-est-mode="deep"]').first().click();
  await page.waitForSelector('table.est-mats [data-est-edit-line="shingle"]', { timeout: 20000 });

  assert.equal(await page.locator('table.est-mats [data-est-edit-line]').count(), 17, 'every material line needs an Edit button');
  assert.ok(await page.locator('[data-est-summary] [data-est-edit-line]').count() >= 1, 'summary material lines need Edit buttons');
  assert.ok(await page.locator('[data-est-edit-figure="quotePrice"]').count() >= 1, 'quote price needs an Edit button');
  assert.ok(await page.locator('[data-est-edit-figure="rate"]').count() >= 1, 'rate needs an Edit button');
  assert.ok(await page.locator('[data-est-edit-figure="labour"]').count() >= 1, 'labour needs an Edit button');
  assert.ok(await page.locator('[data-est-edit-figure="materials"]').count() >= 1, 'materials needs an Edit button');
  assert.equal(await page.locator('[data-roof-takeoff] [data-est-edit-figure]').count(), 7, 'each takeoff fact needs an Edit button');

  const materialTotal = async () => {
    const text = await page.locator('[data-est-summary] .card').nth(1).innerText();
    const match = text.match(/Materials takeoff\s*\$([\d,]+)/i);
    assert.ok(match, `materials total missing from summary: ${text.slice(0, 300)}`);
    return Number(match[1].replace(/,/g, ''));
  };
  const beforeMat = await materialTotal();

  /* Edit the shingle material line: qty, cost and line total. */
  await page.locator('table.est-mats [data-est-edit-line="shingle"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  const beforeLineTotal = (await page.locator('[data-est-total="shingle"]').innerText()).replace(/[^0-9.]/g, '');
  const beforeCost = Number(await page.locator('#est-fig-cost').inputValue());
  const beforeQty = Number(await page.locator('#est-fig-qty').inputValue());
  assert.ok(beforeQty > 0 && beforeCost > 0, 'shingle line has no starting figures');
  const newCost = beforeCost + 7.5;
  await page.fill('#est-fig-cost', String(newCost));
  await page.locator('#est-fig-save-supplier').check();
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
  const afterMat = await materialTotal();
  const expectedDelta = beforeQty * 7.5;
  assert.ok(afterMat - beforeMat > expectedDelta - 2 && afterMat - beforeMat < expectedDelta + 2, `materials total should rise by about ${expectedDelta}, got ${afterMat - beforeMat}`);
  const afterLineTotal = Number((await page.locator('[data-est-total="shingle"]').innerText()).replace(/[^0-9.]/g, ''));
  assert.ok(Math.abs(afterLineTotal - (beforeQty * newCost)) < 1, 'line total did not recalculate');
  assert.ok(Number(beforeLineTotal) !== afterLineTotal, 'line total stayed the same');
  assert.ok(await page.locator('[data-est-auto-math]').count() >= 1, 'AI math status is missing');
  const savedSupplier = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)) || {};
    return JSON.stringify(state.supplierPrices || {});
  }, KEY);
  assert.ok(savedSupplier.includes(String(newCost)), `saved material price did not reach supplier prices: ${savedSupplier}`);
  await page.waitForTimeout(1000);

  /* Edit the line total and check the unit cost back-calculates. */
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.locator('table.est-mats [data-est-edit-line="shingle"]').click();
    try {
      await page.waitForSelector('#modal-root .modal', { timeout: 3000 });
      break;
    } catch {
      if (attempt === 2) throw new Error('estimate line modal did not open after retries');
      await page.waitForTimeout(400);
    }
  }
  const qtyNow = Number(await page.locator('#est-fig-qty').inputValue());
  const targetTotal = 1000;
  await page.fill('#est-fig-total', String(targetTotal));
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const costNow = Number(await page.locator('[data-est-line="shingle"][data-prop="cost"]').inputValue());
  assert.ok(Math.abs(costNow - targetTotal / qtyNow) < 0.02, `line total edit should set cost to ${targetTotal / qtyNow}, got ${costNow}`);

  /* Edit quote price through the summary Edit button. */
  await page.locator('[data-est-summary] [data-est-edit-figure="quotePrice"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.fill('#est-fig-quote', '15000');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  let summaryText = await page.locator('[data-est-summary]').innerText();
  assert.ok(summaryText.includes('$15,000'), 'edited quote price did not appear in the summary');
  assert.ok(/Customer total including GST\s*\$[\d,]+/.test(summaryText), 'customer total missing after quote edit');

  /* Use takeoff math again. */
  await page.locator('[data-est-summary] [data-est-edit-figure="quotePrice"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.locator('[data-est-fig-use-math]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  summaryText = await page.locator('[data-est-summary]').innerText();
  assert.ok(!summaryText.includes('Your price.'), 'quote price did not go back to takeoff math');

  /* Edit crew labour allowance. */
  await page.locator('[data-est-summary] [data-est-edit-figure="labour"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.fill('#est-fig-labour', '4321');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  summaryText = await page.locator('[data-est-summary]').innerText();
  assert.ok(summaryText.includes('$4,321'), 'edited labour allowance did not appear');

  /* Edit measured area through the takeoff fact Edit button. */
  await page.locator('[data-roof-takeoff] [data-est-edit-figure="area"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.fill('#est-fig-area', '2800');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
  const areaInput = await page.locator('[data-est-field="areaSqft"]').inputValue();
  assert.equal(String(areaInput), '2800', 'edited measured area did not update the estimate');
  assert.ok((await page.locator('[data-roof-takeoff]').innerText()).includes('2,800 sq ft'), 'takeoff fact did not update');

  /* Add and edit an extra line. */
  await page.fill('#est-extra-label', 'Dumpster');
  await page.fill('#est-extra-qty', '2');
  await page.fill('#est-extra-cost', '350');
  await page.locator('[data-est-add-line]').click();
  await page.waitForSelector('[data-est-edit-custom="0"]', { timeout: 10_000 }).catch(() => {});
  assert.ok(await page.locator('[data-est-edit-custom="0"]').count() >= 1, 'extra line needs an Edit button');
  await page.locator('[data-est-edit-custom="0"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.fill('#est-fig-cost', '425');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  summaryText = await page.locator('[data-est-summary]').innerText();
  assert.ok(summaryText.includes('$850'), 'edited extra line total did not update to 2 x $425');

  /* Supplier prices page: every material row has an Edit button and the modal saves a price. */
  await page.goto(`${LOCAL}#/supplier-prices`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('[data-sp-edit]', { timeout: 20000 });
  const editCount = await page.locator('[data-sp-edit]').count();
  const rowCount = await page.locator('table tbody tr').count();
  assert.ok(editCount >= 17, `supplier prices has ${editCount} Edit buttons for ${rowCount} rows`);
  await page.locator('[data-sp-edit]').first().click();
  await page.waitForSelector('#modal-root #sp-edit-cost', { timeout: 10000 });
  await page.fill('#sp-edit-cost', '77.77');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const supplierState = await page.evaluate((key) => JSON.stringify((JSON.parse(localStorage.getItem(key)) || {}).supplierPrices || {}), KEY);
  assert.ok(supplierState.includes('77.77'), 'supplier price modal did not save the edited dollar figure');

  /* Work order builder: material prices and figures have Edit buttons and the math updates immediately. */
  await page.goto(`${LOCAL}#/work-orders`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('[data-wo-edit-mat]', { timeout: 20000 });
  assert.equal(await page.locator('[data-wo-edit-mat]').count(), await page.locator('.mat-row').count(), 'every work order material line needs an Edit button');
  for (const kind of ['materials', 'rate', 'takeoff', 'sold', 'listed', 'reserve']) {
    assert.ok(await page.locator(`[data-wo-edit-figure="${kind}"]`).count() >= 1, `work order figure ${kind} needs an Edit button`);
  }
  assert.ok(await page.locator('[data-wo-ai-refresh]').count() >= 1, 'work order builder needs an AI math refresh button');
  assert.ok(await page.locator('[data-wo-auto-math]').count() >= 1, 'work order AI math note is missing');
  const woMatTotal = async () => Number((await page.locator('[data-wo-mattotal]').innerText()).replace(/[^0-9.]/g, ''));
  const woBeforeMat = await woMatTotal();
  await page.locator('[data-wo-edit-mat]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-cost', { timeout: 10000 });
  const woQty = Number(await page.locator('#wo-fig-qty').inputValue());
  const woCost = Number(await page.locator('#wo-fig-cost').inputValue());
  const woNewCost = woCost + 11;
  await page.fill('#wo-fig-name', 'Test custom shingle');
  await page.fill('#wo-fig-unit', 'bundle');
  await page.fill('#wo-fig-cost', String(woNewCost));
  assert.equal(Number(await page.locator('#wo-fig-total').inputValue()), Number((woQty * woNewCost).toFixed(2)), 'work order modal line total did not update as cost changed');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
  const woAfterMat = await woMatTotal();
  const woDelta = woAfterMat - woBeforeMat;
  assert.ok(woDelta > woQty * 11 - 2 && woDelta < woQty * 11 + 2, `work order materials total should rise by about ${woQty * 11}, got ${woDelta}`);
  await page.locator('[data-wo-edit-figure="sold"]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-sold', { timeout: 10000 });
  await page.fill('#wo-fig-sold', '25000');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
  assert.ok((await page.locator('[data-wo-sold]').innerText()).includes('$25,000'), 'work order sold price did not update');
  await page.locator('[data-wo-ai-refresh]').first().click();
  await page.waitForTimeout(500);
  assert.ok((await page.locator('[data-wo-sold]').innerText()).includes('$25,000'), 'AI math refresh should keep the saved sold price');
  const woToast = await page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '));
  assert.ok(/AI math refreshed/i.test(woToast), 'work order AI math refresh should confirm the refresh');

  /* Save the draft and check the saved work order page material Edit button updates the math. */
  const beforeIds = await page.evaluate(async () => {
    const res = await fetch('/api/state', { credentials: 'same-origin' });
    const body = await res.json();
    return ((body.data?.roofing?.workOrders) || []).map((x) => x.id);
  });
  let draftId = '';
  for (let attempt = 0; attempt < 3 && !draftId; attempt += 1) {
    await page.waitForSelector('[data-action="wo-save-draft"]', { timeout: 10000 });
    await page.waitForTimeout(700);
    await page.locator('[data-action="wo-save-draft"]').click();
    for (let i = 0; i < 15 && !draftId; i += 1) {
      await page.waitForTimeout(300);
      draftId = await page.evaluate(async (before) => {
        const res = await fetch('/api/state', { credentials: 'same-origin' });
        const body = await res.json();
        const made = ((body.data?.roofing?.workOrders) || []).find((w) => !before.includes(w.id) && w.status === 'draft');
        return made ? made.id : '';
      }, beforeIds);
    }
  }
  assert.ok(draftId, 'saved draft work order was not found on the office record');
  const draftRecord = await page.evaluate(async (id) => {
    const res = await fetch('/api/state', { credentials: 'same-origin' });
    const body = await res.json();
    return ((body.data?.roofing?.workOrders) || []).find((w) => w.id === id) || null;
  }, draftId);
  assert.ok(draftRecord && Object.values(draftRecord.matLabel || {}).includes('Test custom shingle'), 'draft work order should keep the edited material name');
  assert.ok(draftRecord && Object.values(draftRecord.matUnit || {}).includes('bundle'), 'draft work order should keep the edited material unit');
  await page.goto(`${LOCAL}#/job/${draftId}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  const jobMatFold = page.locator('details.card.fold').filter({ hasText: 'Material estimate' });
  await jobMatFold.locator('summary').click();
  await page.waitForSelector('[data-action="wo-job-edit-mat"]', { timeout: 10000 });
  assert.ok(await page.locator('[data-action="wo-job-edit-figure"][data-kind="materials"]').count() >= 1, 'job page materials editor is missing');
  assert.ok(await page.locator('[data-action="wo-job-edit-figure"][data-kind="sold"]').count() >= 1, 'job page sold price Edit is missing');
  assert.ok(await page.locator('[data-action="wo-job-edit-figure"][data-kind="rate"]').count() >= 1, 'job page base rate Edit is missing');
  assert.ok(await page.locator('[data-action="wo-job-edit-figure"][data-kind="takeoff"]').count() >= 1, 'job page measured dimensions Edit is missing');
  assert.equal(await page.locator('[data-action="wo-job-edit-figure"][data-kind="sold"]').count(), 1, 'job page should show one sold price Edit button');
  const jobPageText = await page.locator('#app').innerText();
  assert.ok(/Test custom shingle/.test(jobPageText), 'saved job page should show the edited material name');
  const jobTotalBefore = await jobMatFold.locator('tfoot').innerText();
  await page.locator('[data-action="wo-job-edit-mat"]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-cost', { timeout: 10000 });
  assert.ok(await page.locator('#modal-root #wo-fig-name').count(), 'job page material modal should edit the material name');
  assert.ok(await page.locator('#modal-root #wo-fig-unit').count(), 'job page material modal should edit the material unit');
  const jobCost = Number(await page.locator('#wo-fig-cost').inputValue());
  await page.fill('#wo-fig-name', 'Test shingle line 2');
  await page.fill('#wo-fig-unit', 'box');
  await page.fill('#wo-fig-cost', String(jobCost + 13));
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const jobTotalAfter = await page.locator('details.card.fold').filter({ hasText: 'Material estimate' }).locator('tfoot').innerText();
  assert.notEqual(jobTotalAfter, jobTotalBefore, 'job page material edit did not update the materials subtotal');
  const jobToast = await page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '));
  assert.ok(/Work order material updated/i.test(jobToast), 'job page material edit should confirm the update');
  assert.ok(/Test shingle line 2/.test(await page.locator('details.card.fold').filter({ hasText: 'Material estimate' }).innerText()), 'job page should show the edited material name after save');

  await page.locator('[data-action="wo-job-edit-figure"][data-kind="rate"]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-rate', { timeout: 10000 });
  const oldRate = Number(await page.locator('#wo-fig-rate').inputValue());
  await page.fill('#wo-fig-rate', String(oldRate + 2));
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
  assert.ok(/Base rate updated/i.test(await page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '))), 'job page base rate edit should confirm the update');
  await page.locator('[data-action="wo-job-edit-figure"][data-kind="takeoff"]').first().click();
  await page.waitForSelector('#modal-root #wo-fig-area', { timeout: 10000 });
  const oldArea = Number(await page.locator('#wo-fig-area').inputValue());
  await page.fill('#wo-fig-area', String(oldArea + 100));
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  assert.ok(/Dimensions updated/i.test(await page.evaluate(() => [...document.querySelectorAll('#toasts *')].map((x) => x.textContent).join(' | '))), 'job page dimensions edit should confirm the update');
  assert.equal(Number(await page.locator('#dim-area').inputValue()), oldArea + 100, 'job page dimensions edit should update the measured area');

  if (errors.length) throw new Error(`page errors: ${errors.join(' | ')}`);
  console.log('figure edit checks passed');
} finally {
  await browser.close();
  stop();
}
