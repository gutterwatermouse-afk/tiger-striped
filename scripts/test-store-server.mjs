// Server-side store and advertising rules:
// - wheel spins need a real prize slice, two free spins in 24 hours, and the XP cost
// - Super XP history rows only add allowed amounts and need their XP spend row
// - Market stock is a whole number 0..9999 set by the seller or office
// - sales seat payments are $420 for the current month, tied to the sales account, once a month
// - ads keep the paid term from the office record and need a headline and text to submit or approve
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3197;
const DIR = `/tmp/store-srv-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const srv = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '', APP_ORIGIN: '' }, stdio: 'ignore' });
const stop = () => { try { srv.kill('SIGTERM'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
const BASE = `http://127.0.0.1:${PORT}/api`;
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${BASE}/health`)).ok) break; } catch {} await sleep(250); }
const jars = {};
const call = async (who, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (who && jars[who]) headers.cookie = jars[who];
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (who && set.length) jars[who] = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};
const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };
const clone = (v) => JSON.parse(JSON.stringify(v));
const albertaDay = (ms) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
const monthNow = albertaDay(Date.now()).slice(0, 7);
const now = new Date().toISOString();
const adExp = new Date(Date.now() + 100 * 864e5).toISOString();
const expired = new Date(Date.now() - 864e5).toISOString();
const superPrice = (tokens) => {
  const base = Math.round(tokens * 4.25 * 100) / 100;
  const gst = Math.round(base * 0.05 * 100) / 100;
  return { base, gst, total: Math.round((base + gst) * 100) / 100, xp: tokens * 850 };
};

const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner', security: { requireTwoFactor: false },
  customers: [], staffAccounts: [{ email: 'crewmember@test.local', role: 'worker', refId: 'C-1', name: 'Crew Member', crew: 'Roofers' }, { email: 'solo@test.local', role: 'worker', refId: 'C-1', name: 'Solo Worker', crew: '' }], invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  accounting: { journal: [], expenses: [], seq: 0 }, payroll: { employees: [], runs: [] }, store: { funds: 1000, owned: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: {
    listings: [
      { id: 'MK-1', title: 'Framing nailer', price: 300, floorPrice: 300, stock: 1, category: 'Tools', condition: 'Used', city: 'Calgary', note: 'Works well', photo: '', sellerEmail: 'crew1@test.local', sellerName: 'Crew One', sellerRole: 'contractor', at: now, status: 'live', bids: [] },
    ],
  },
  messenger: { threads: [], seeded: true }, tradesbook: { posts: [] },
  roofing: {
    contractors: [
      { id: 'C-1', name: 'Crew One', company: 'Crew Co', email: 'crew1@test.local', walletBalance: 100, walletTxns: [], rating: 4.8, crew: 2, subscription: 'active', mainPartner: { active: true, trade: 'roofing' }, adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: now, expiresAt: adExp, periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-1' }, superXp: 0, superXpHistory: [] },
      { id: 'C-2', name: 'Crew Two', company: 'Crew Two Co', email: 'crew2@test.local', walletBalance: 0, walletTxns: [], rating: 4.5, crew: 1, subscription: 'active', mainPartner: { active: false, trade: 'roofing' }, superXp: 0, superXpHistory: [] },
    ],
    salesStaff: [{ id: 'S-1', name: 'Sally Sales', email: 'sales@test.local', superXp: 0, superXpHistory: [], seatPaidMonth: '', subscription: 'trial' }],
    workOrders: [], documents: [], dailyProgress: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [], quotes: [], estimates: [], quoteRequests: [], safetySignoffs: [],
    subscriptions: { perSeat: 100, mrr: 0, seatPayments: [] }, bidFee: 25, feeTiers: [], weatherCity: 'Calgary', watchlist: [], passed: [],
    xpWheel: { spins: [] }, xpEarn: [], xpSpend: [], superWallets: [],
  },
};
try {
  let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
  check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
  r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
  check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 160)}`);
  for (const [who, email, name, role, pw] of [['partner', 'crew1@test.local', 'Crew One', 'contractor', 'PartnerPass123!'], ['partner2', 'crew2@test.local', 'Crew Two', 'contractor', 'PartnerTwo123!'], ['sales', 'sales@test.local', 'Sally Sales', 'sales', 'SalesPass123!'], ['workerCrew', 'crewmember@test.local', 'Crew Member', 'worker', 'WorkerPass123!'], ['workerSolo', 'solo@test.local', 'Solo Worker', 'worker', 'WorkerSolo123!']]) {
    r = await call('owner', '/team/password', { body: { email, name, password: pw, role } });
    check(`${who} password created`, r.status === 200, `${r.status} ${r.data?.error || ''}`);
    r = await call(who, '/login', { body: { email, password: pw } });
    check(`${who} login`, r.status === 200, `${r.status} ${r.data?.error || ''}`);
  }
  const whole = async () => clone((await call('owner', '/state')).data.data);
  const ownerSave = async (mutate) => {
    const st = await call('owner', '/state');
    const data = clone(st.data.data);
    mutate(data);
    return call('owner', '/state', { method: 'PUT', body: { data, baseRev: st.data.rev, partial: false } });
  };
  const roleSave = async (who, mutate) => {
    const st = await call(who, '/state');
    const data = clone(st.data.data);
    mutate(data);
    return call(who, '/state', { method: 'PUT', body: { data, baseRev: st.data.rev, partial: false } });
  };

  /* 1. Admin wheel: prize slice must match, two free spins in 24 hours, no paid spin without XP. */
  const spinOf = (id, sliceId, label, xp, superXp, tokens, extra = {}) => ({
    id, at: now, accountKey: 'admin:owner@test.local', walletKey: 'admin:owner@test.local', role: 'admin', kind: 'admin', partnerId: '', crew: '', email: 'owner@test.local', name: 'Owner',
    sliceId, label, type: sliceId === 'super' ? 'super' : sliceId === 'token' ? 'token' : 'xp', xp, superXp, tokens, paid: 'free', costXp: 0, spendId: '', earnId: '', superAwarded: superXp > 0, auditRef: '', ...extra,
  });
  r = await ownerSave((d) => {
    d.roofing.xpWheel.spins = [
      spinOf('XPW-FREE-3', 'xp-25a', '25 XP', 25, 0, 0),
      spinOf('XPW-FREE-2', 'xp-10a', '10 XP', 10, 0, 0),
      spinOf('XPW-FREE-1', 'xp-5a', '5 XP', 5, 0, 0),
    ];
  });
  let state = await whole();
  let spins = state.roofing.xpWheel.spins;
  check('three free spins in one save only keep two', r.status === 200 && spins.length === 2 && spins.some((s) => s.id === 'XPW-FREE-1') && spins.some((s) => s.id === 'XPW-FREE-2') && !spins.some((s) => s.id === 'XPW-FREE-3'), `${r.status} ${spins.map((s) => s.id).join(',')}`);
  r = await ownerSave((d) => {
    d.roofing.xpWheel.spins = [
      spinOf('XPW-FORGED', 'xp-5a', '5 XP', 99999, 0, 0),
      spinOf('XPW-FREE-MORE', 'xp-25a', '25 XP', 25, 0, 0),
      ...d.roofing.xpWheel.spins,
    ];
  });
  state = await whole();
  spins = state.roofing.xpWheel.spins;
  check('forged wheel prize and a third free spin are refused', !spins.some((s) => s.id === 'XPW-FORGED' || s.id === 'XPW-FREE-MORE') && spins.length === 2, spins.map((s) => s.id).join(','));
  r = await ownerSave((d) => {
    d.roofing.xpWheel.spins = [
      spinOf('XPW-PAID-NOXP', 'xp-200a', '200 XP', 200, 0, 0, { paid: 'xp', costXp: 250 }),
      ...d.roofing.xpWheel.spins,
    ];
  });
  state = await whole();
  check('paid wheel spin without enough XP is refused', !state.roofing.xpWheel.spins.some((s) => s.id === 'XPW-PAID-NOXP'));

  /* 2. Admin Super XP wallet: allowed buy amount only, wrong amount refused. */
  const price1 = superPrice(1);
  r = await ownerSave((d) => {
    d.roofing.superWallets = [{
      id: 'SW-OWNER', kind: 'admin', key: 'owner@test.local', email: 'owner@test.local', name: 'Owner', company: 'Tiger Striped', roleLabel: 'Administrator', superXp: 999999, superXpHistory: [
        { id: 'SXP-OWN-FORGED', at: now, type: 'buy', tokens: 5, superXp: 999999, amount: 1, base: 0, gst: 0, paidWith: 'card', label: 'Forged' },
        { id: 'SXP-OWN-BADPRICE', at: now, type: 'buy', tokens: 1, superXp: 850, amount: 1, base: 1, gst: 0, paidWith: 'card', label: 'Cheap' },
        { id: 'SXP-OWN-OK', at: now, type: 'buy', tokens: 1, superXp: 850, amount: price1.total, base: price1.base, gst: price1.gst, paidWith: 'card', label: 'Bought 1 super token' },
      ], superTokensUsed: 0, superUpgradesUsed: 0, at: now,
    }];
  });
  state = await whole();
  let wallet = state.roofing.superWallets.find((x) => x.id === 'SW-OWNER');
  check('admin wallet keeps only the valid Super XP purchase', Boolean(wallet) && wallet.superXp === 850 && wallet.superXpHistory.length === 1 && wallet.superXpHistory[0].id === 'SXP-OWN-OK', JSON.stringify(wallet && { xp: wallet.superXp, ids: wallet.superXpHistory.map((h) => h.id) }));

  /* 3. Partner wheel spin needs linked earn/spend rows, and Super XP needs valid amounts. */
  r = await roleSave('partner', (d) => {
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    d.roofing.xpEarn.unshift({ id: 'XPE-W1', kind: 'partner', partnerId: 'C-1', crew: '', crewKey: '', area: 'wheel', action: 'spin', refId: 'XPW-W1', name: 'XP Spin Wheel win', amount: 0, xp: 50, at: now, spinId: 'XPW-W1' });
    d.roofing.xpWheel.spins.unshift({ id: 'XPW-W1', at: now, accountKey: 'contractor:crew1@test.local', walletKey: 'partner:C-1', role: 'contractor', kind: 'partner', partnerId: 'C-1', crew: '', email: 'crew1@test.local', name: 'Crew One', sliceId: 'xp-50a', label: '50 XP', type: 'xp', xp: 50, superXp: 0, tokens: 0, paid: 'free', costXp: 0, spendId: '', earnId: 'XPE-W1', superAwarded: false, auditRef: '' });
    d.roofing.xpWheel.spins.unshift({ id: 'XPW-W-BAD', at: now, accountKey: 'contractor:crew1@test.local', walletKey: 'partner:C-1', role: 'contractor', kind: 'partner', partnerId: 'C-1', email: 'crew1@test.local', name: 'Crew One', sliceId: 'xp-50a', label: '50 XP', type: 'xp', xp: 99999, superXp: 0, tokens: 0, paid: 'free', costXp: 0, spendId: '', earnId: 'XPE-W1', superAwarded: false });
    d.roofing.xpWheel.spins.unshift({ id: 'XPW-W-NOSPEND', at: now, accountKey: 'contractor:crew1@test.local', walletKey: 'partner:C-1', role: 'contractor', kind: 'partner', partnerId: 'C-1', email: 'crew1@test.local', name: 'Crew One', sliceId: 'xp-100a', label: '100 XP', type: 'xp', xp: 100, superXp: 0, tokens: 0, paid: 'xp', costXp: 250, spendId: '', earnId: '', superAwarded: false });
    void c;
  });
  state = await whole();
  spins = state.roofing.xpWheel.spins;
  check('partner free spin saves with its XP earn row', spins.some((s) => s.id === 'XPW-W1') && state.roofing.xpEarn.some((row) => row.id === 'XPE-W1'), `${r.status}`);
  check('partner forged prize and unpaid paid spin are refused', !spins.some((s) => s.id === 'XPW-W-BAD' || s.id === 'XPW-W-NOSPEND'), spins.map((s) => s.id).join(','));

  r = await roleSave('partner', (d) => {
    d.roofing.xpSpend.unshift({ id: 'XPS-SUPER-1', kind: 'partner', partnerId: 'C-1', crew: '', crewKey: '', area: 'super-xp', rewardId: 'super-xp', name: 'Super XP · 2 super tokens', cost: 2000, at: now, tokens: 2, superXp: 1700, marginXp: 300, paidWith: 'xp' });
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.superXp = 999999;
    c.superXpHistory = [
      { id: 'SXP-BUY-OK', at: now, type: 'buy', tokens: 2, superXp: 1700, amount: 0, paidWith: 'xp', xpSpent: 2000, marginXp: 300, xpSpendId: 'XPS-SUPER-1', label: 'Bought 2 super tokens with XP' },
      { id: 'SXP-BUY-BAD', at: now, type: 'buy', tokens: 10, superXp: 8500, amount: 0, paidWith: 'xp', xpSpent: 10000, marginXp: 1500, xpSpendId: 'XPS-MISSING', label: 'Forged' },
      { id: 'SXP-BUY-NO-XP', at: now, type: 'buy', tokens: 1, superXp: 850, amount: 0, paidWith: 'xp', xpSpent: 1000, marginXp: 150, xpSpendId: '', label: 'Forged' },
    ];
  });
  state = await whole();
  let partnerRec = state.roofing.contractors.find((c) => c.id === 'C-1');
  check('partner Super XP buy with XP needs its matching spend row', partnerRec.superXp === 1700 && partnerRec.superXpHistory.some((h) => h.id === 'SXP-BUY-OK') && !partnerRec.superXpHistory.some((h) => h.id === 'SXP-BUY-BAD' || h.id === 'SXP-BUY-NO-XP'), JSON.stringify({ xp: partnerRec.superXp, ids: partnerRec.superXpHistory.map((h) => h.id) }));

  r = await roleSave('partner', (d) => {
    d.roofing.xpWheel.spins.unshift({ id: 'XPW-W2', at: now, accountKey: 'contractor:crew1@test.local', walletKey: 'partner:C-1', role: 'contractor', kind: 'partner', partnerId: 'C-1', crew: '', email: 'crew1@test.local', name: 'Crew One', sliceId: 'x p-200a'.replace(' ', ''), label: '200 XP', type: 'xp', xp: 200, superXp: 0, tokens: 0, paid: 'xp', costXp: 250, spendId: 'XPS-W2', earnId: 'XPE-W2', superAwarded: false });
    d.roofing.xpSpend.unshift({ id: 'XPS-W2', kind: 'partner', partnerId: 'C-1', crew: '', crewKey: '', area: 'wheel', rewardId: 'wheel-spin', name: 'XP Spin Wheel spin', cost: 250, at: now, spinId: 'XPW-W2' });
    d.roofing.xpEarn.unshift({ id: 'XPE-W2', kind: 'partner', partnerId: 'C-1', crew: '', crewKey: '', area: 'wheel', action: 'spin', refId: 'XPW-W2', name: 'XP Spin Wheel win', amount: 0, xp: 200, at: now, spinId: 'XPW-W2' });
    d.roofing.xpWheel.spins.unshift({ id: 'XPW-W3', at: now, accountKey: 'contractor:crew1@test.local', walletKey: 'partner:C-1', role: 'contractor', kind: 'partner', partnerId: 'C-1', crew: '', email: 'crew1@test.local', name: 'Crew One', sliceId: 'token', label: 'TOKEN', type: 'token', xp: 0, superXp: 850, tokens: 1, paid: 'free', costXp: 0, spendId: '', earnId: '', superAwarded: true });
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.superXpHistory = [
      { id: 'SXP-WHEEL-OK', at: now, type: 'wheel', tokens: 1, superXp: 850, amount: 0, paidWith: 'wheel', wheelSpinId: 'XPW-W3', label: 'XP Spin Wheel win · TOKEN' },
      { id: 'SXP-WHEEL-BAD', at: now, type: 'wheel', tokens: 1, superXp: 850, amount: 0, paidWith: 'wheel', wheelSpinId: 'XPW-NOPE', label: 'Forged' },
      ...c.superXpHistory,
    ];
  });
  state = await whole();
  partnerRec = state.roofing.contractors.find((c) => c.id === 'C-1');
  check('partner paid wheel spin saves with its XP spend row', state.roofing.xpWheel.spins.some((s) => s.id === 'XPW-W2') && state.roofing.xpSpend.some((row) => row.id === 'XPS-W2'));
  check('partner token wheel spin adds Super XP only for a real spin', partnerRec.superXp === 2550 && partnerRec.superXpHistory.some((h) => h.id === 'SXP-WHEEL-OK') && !partnerRec.superXpHistory.some((h) => h.id === 'SXP-WHEEL-BAD'), JSON.stringify({ xp: partnerRec.superXp, ids: partnerRec.superXpHistory.map((h) => h.id) }));

  r = await roleSave('partner', (d) => {
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.superXpHistory = [
      { id: 'SXP-REWARD-OK', at: now, type: 'bid-reward', tokens: 0, superXp: 150, area: 'market', itemId: 'market-bid-reward-token', refId: 'MK-1', label: 'Bidder reward' },
      { id: 'SXP-BID-OK', at: now, type: 'bid', tokens: -1, superXp: -850, area: 'market', itemId: 'market-bid-token', refId: 'MK-1', label: 'Token bid' },
      { id: 'SXP-REWARD-BAD', at: now, type: 'bid-reward', tokens: 0, superXp: 150, area: 'market', label: 'Forged reward' },
      { id: 'SXP-BID-GIANT', at: now, type: 'bid', tokens: 0, superXp: -99999, area: 'market', label: 'Forged spend' },
      ...c.superXpHistory,
    ];
  });
  state = await whole();
  partnerRec = state.roofing.contractors.find((c) => c.id === 'C-1');
  check('partner bid spend and linked reward follow the token rules', partnerRec.superXp === 1850 && partnerRec.superXpHistory.some((h) => h.id === 'SXP-BID-OK') && partnerRec.superXpHistory.some((h) => h.id === 'SXP-REWARD-OK') && !partnerRec.superXpHistory.some((h) => h.id === 'SXP-REWARD-BAD' || h.id === 'SXP-BID-GIANT'), JSON.stringify({ xp: partnerRec.superXp, ids: partnerRec.superXpHistory.map((h) => h.id) }));

  /* 4. Market stock: seller changes it to a whole number 0..9999 or blank, invalid reverts. */
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.stock = 5;
  });
  state = await whole();
  let listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('seller changes stock and server records who and when', r.status === 200 && listing.stock === 5 && listing.stockUpdatedBy === 'Crew One' && Boolean(listing.stockUpdatedAt), `${r.status} ${JSON.stringify({ stock: listing.stock, by: listing.stockUpdatedBy })}`);
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.stock = 10000;
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('invalid stock count 10000 is refused', listing.stock === 5, String(listing.stock));
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.stock = 2.5;
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('fractional stock count is refused', listing.stock === 5, String(listing.stock));
  r = await ownerSave((d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.stock = null;
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('office can set stock to blank (not counted)', listing.stock === null, String(listing.stock));
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.stock = 0;
    d.market.listings.unshift({ id: 'MK-NEW', title: 'Test ladder', price: 120, floorPrice: 120, stock: 0, category: 'Tools', condition: 'Used', sellerEmail: 'crew1@test.local', sellerName: 'Crew One', sellerRole: 'contractor', status: 'sold', at: now, buyerEmail: 'fake@test.local', commission: 0 });
    d.market.listings.unshift({ id: 'MK-BAD', title: 'Bad stock item', price: 50, stock: 10000, sellerEmail: 'crew1@test.local', sellerName: 'Crew One', status: 'live', at: now });
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  const brandNew = state.market.listings.find((l) => l.id === 'MK-NEW');
  check('seller can set stock to zero sold out', listing.stock === 0, String(listing.stock));
  check('new listing is cleaned and cannot be born sold', Boolean(brandNew) && brandNew.status === 'live' && brandNew.stock === 0 && brandNew.sellerEmail === 'crew1@test.local' && Array.isArray(brandNew.bids) && !brandNew.buyerEmail, JSON.stringify(brandNew && { status: brandNew.status, stock: brandNew.stock, buyer: brandNew.buyerEmail }));
  check('new listing with invalid stock is refused', !state.market.listings.some((l) => l.id === 'MK-BAD'));
  const sellerView = await call('partner', '/state');
  const mineListing = (sellerView.data.data?.market?.listings || []).find((l) => l.id === 'MK-1');
  check('seller reads back their own stock count', mineListing && mineListing.stock === 0, JSON.stringify(mineListing && { stock: mineListing.stock }));

  /* 5. Sales seats: $420, current month, own sales account, one payment a month, paid state tied to it. */
  r = await roleSave('sales', (d) => {
    d.roofing.subscriptions.seatPayments = [
      ...(d.roofing.subscriptions.seatPayments || []),
      { id: 'SEAT-OK', at: now, amount: 420, base: 400, gst: 20, salesId: 'S-1', salesEmail: 'sales@test.local', salesName: 'Sally Sales', role: 'Sales', contractorId: null, month: monthNow, seats: 1 },
      { id: 'SEAT-BAD', at: now, amount: 100, base: 95, gst: 5, salesId: 'S-1', salesEmail: 'sales@test.local', role: 'Sales', month: monthNow, seats: 1 },
    ];
    const a = d.roofing.salesStaff.find((s) => s.id === 'S-1');
    a.seatPaidMonth = monthNow;
    a.seatPaidAt = now;
    a.seatPaidAmount = 420;
    a.seatSeats = 1;
    a.seatMethod = 'Interac e-Transfer';
    a.subscription = 'active';
  });
  state = await whole();
  let seatPays = state.roofing.subscriptions.seatPayments;
  let salesRec = state.roofing.salesStaff.find((s) => s.id === 'S-1');
  check('sales associate records own $420 seat payment for this month', r.status === 200 && seatPays.some((p) => p.id === 'SEAT-OK' && p.amount === 420 && p.month === monthNow) && !seatPays.some((p) => p.id === 'SEAT-BAD'), `${r.status} ${seatPays.map((p) => `${p.id}:${p.amount}`).join(',')}`);
  check('seat paid state follows the payment row', salesRec.seatPaidMonth === monthNow && salesRec.seatPaidAmount === 420 && salesRec.subscription === 'active', JSON.stringify({ m: salesRec.seatPaidMonth, amt: salesRec.seatPaidAmount }));
  r = await roleSave('sales', (d) => {
    d.roofing.subscriptions.seatPayments = [...(d.roofing.subscriptions.seatPayments || []), { id: 'SEAT-DUP', at: now, amount: 420, base: 400, gst: 20, salesId: 'S-1', salesEmail: 'sales@test.local', role: 'Sales', month: monthNow, seats: 1 }];
    const a = d.roofing.salesStaff.find((s) => s.id === 'S-1');
    a.seatPaidMonth = '2099-01';
  });
  state = await whole();
  seatPays = state.roofing.subscriptions.seatPayments;
  salesRec = state.roofing.salesStaff.find((s) => s.id === 'S-1');
  check('second seat payment in the same month is refused', !seatPays.some((p) => p.id === 'SEAT-DUP'));
  check('paid month cannot change without a new payment', salesRec.seatPaidMonth === monthNow, String(salesRec.seatPaidMonth));

  /* 6. Ads: paid term comes from the office record, copy is needed to submit/approve, expired tier cannot go live. */
  r = await roleSave('partner', (d) => {
    const adBase = { id: 'AD-1', contractorId: 'C-1', advertiserKind: 'partner', business: 'Crew Co', advertiserEmail: 'crew1@test.local', headline: 'Storm ready roofs across Calgary', text: 'Roof repair done right, first time.', cta: 'Book now', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', image: 'data:image/png;base64,iVBORw0KGgo=', pages: ['store'], formats: ['feed'], status: 'approved', active: true, expiresAt: '2099-01-01T00:00:00.000Z', schedule: { startDate: '2026-12-28', endDate: '2027-12-28', quietStart: '22:00', quietEnd: '06:00' } };
    d.tigerStore.ads = [
      { ...adBase, id: 'AD-2', headline: '', text: '', status: 'in review' },
      adBase,
    ];
  });
  state = await whole();
  let ad = state.tigerStore.ads.find((a) => a.id === 'AD-1');
  const emptyAd = state.tigerStore.ads.find((a) => a.id === 'AD-2');
  check('partner cannot self-approve a new ad', Boolean(ad) && ad.status === 'in review' && ad.active === false, JSON.stringify(ad && { status: ad.status, active: ad.active }));
  const adTermMs = ad ? new Date(ad.expiresAt).getTime() : 0;
  check('ad term ignores the browser 2099 date and follows the server term', Boolean(ad) && ad.expiresAt !== '2099-01-01T00:00:00.000Z' && adTermMs > Date.now() && adTermMs <= Date.now() + 366 * 864e5, JSON.stringify(ad && ad.expiresAt));
  const serverAdExpiry = ad ? ad.expiresAt : '';
  check('ad without headline or text cannot go in review', !emptyAd || (emptyAd.status === 'draft' && emptyAd.active === false), JSON.stringify(emptyAd && { status: emptyAd.status, active: emptyAd.active }));
  r = await ownerSave((d) => {
    const a = d.tigerStore.ads.find((x) => x.id === 'AD-1');
    a.status = 'approved';
    a.active = true;
  });
  state = await whole();
  ad = state.tigerStore.ads.find((a) => a.id === 'AD-1');
  check('office approval keeps the server term and approves the clean ad', Boolean(ad) && ad.status === 'approved' && ad.active === true && ad.expiresAt === serverAdExpiry && adExp !== serverAdExpiry, JSON.stringify(ad && { status: ad.status, sameTerm: ad.expiresAt === serverAdExpiry }));
  r = await roleSave('partner2', (d) => {
    d.tigerStore.ads = [{
      id: 'AD-EXP', contractorId: 'C-2', advertiserKind: 'partner', business: 'Crew Two Co', advertiserEmail: 'crew2@test.local', headline: 'Expired tier roofs', text: 'This ad has expired cover and must stay hidden.', cta: 'Book now', font: 'Arial', bg: '#fff4e6', ink: '#23150c', accent: '#ff6b1a', pages: ['store'], formats: ['feed'], status: 'approved', active: true, expiresAt: '2099-01-01T00:00:00.000Z',
    }];
  });
  state = await whole();
  const expAd = state.tigerStore.ads.find((a) => a.id === 'AD-EXP');
  check('ad with no paid tier or main partner cannot be approved or live', !expAd || (expAd.status !== 'approved' && expAd.active === false), JSON.stringify(expAd && { status: expAd.status, active: expAd.active }));

  /* 7. Partner seat payments: $400 + $20 GST = $420, or main partner $2500 + $125 GST = $2625.
     The row survives the save and paid state follows a real row. */
  r = await roleSave('partner2', (d) => {
    d.roofing.subscriptions.seatPayments = [
      ...(d.roofing.subscriptions.seatPayments || []),
      { id: 'SEATP-OK', at: now, amount: 420, base: 400, gst: 20, contractorId: 'C-2', month: monthNow, seats: 1, label: 'Crew Two Co · partner subscription · ' + monthNow },
      { id: 'SEATP-CROSS', at: now, amount: 420, base: 400, gst: 20, contractorId: 'C-1', month: monthNow, seats: 1 },
      { id: 'SEATP-CHEAP', at: now, amount: 100, base: 95, gst: 5, contractorId: 'C-2', month: monthNow, seats: 1 },
    ];
    const c = d.roofing.contractors.find((x) => x.id === 'C-2');
    c.seatPaidMonth = monthNow; c.seatPaidAt = now; c.seatPaidAmount = 420; c.seatSeats = 1; c.seatMethod = 'Interac e-Transfer'; c.subscription = 'active';
  });
  state = await whole();
  seatPays = state.roofing.subscriptions.seatPayments;
  let c2Rec = state.roofing.contractors.find((c) => c.id === 'C-2');
  check('partner seat payment row is kept and paid state set', r.status === 200 && seatPays.some((p) => p.id === 'SEATP-OK' && p.contractorId === 'C-2' && p.amount === 420) && !seatPays.some((p) => p.id === 'SEATP-CROSS' || p.id === 'SEATP-CHEAP') && c2Rec.seatPaidMonth === monthNow && c2Rec.seatPaidAmount === 420, `${r.status} ${seatPays.map((p) => `${p.id}:${p.amount}`).join(',')} ${c2Rec.seatPaidMonth}`);
  r = await roleSave('partner2', (d) => {
    const c = d.roofing.contractors.find((x) => x.id === 'C-2');
    c.seatPaidMonth = '2099-01'; c.seatPaidAmount = 1; c.subscription = 'active';
  });
  state = await whole();
  c2Rec = state.roofing.contractors.find((c) => c.id === 'C-2');
  check('partner paid state cannot change without a payment row', c2Rec.seatPaidMonth === monthNow && c2Rec.seatPaidAmount === 420, JSON.stringify({ m: c2Rec.seatPaidMonth, amt: c2Rec.seatPaidAmount }));
  r = await roleSave('partner', (d) => {
    d.roofing.subscriptions.seatPayments = [
      ...(d.roofing.subscriptions.seatPayments || []),
      { id: 'SEATP-MAIN-BAD', at: now, amount: 420, base: 400, gst: 20, contractorId: 'C-1', month: monthNow, seats: 1 },
    ];
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.seatPaidMonth = monthNow; c.seatPaidAmount = 420; c.subscription = 'active';
  });
  state = await whole();
  let c1Rec = state.roofing.contractors.find((c) => c.id === 'C-1');
  check('main partner seat at the single-partner price is refused', !state.roofing.subscriptions.seatPayments.some((p) => p.id === 'SEATP-MAIN-BAD') && c1Rec.seatPaidMonth !== monthNow, JSON.stringify({ m: c1Rec.seatPaidMonth }));
  r = await roleSave('partner', (d) => {
    d.roofing.subscriptions.seatPayments = [
      ...(d.roofing.subscriptions.seatPayments || []),
      { id: 'SEATP-MAIN-OK', at: now, amount: 2625, base: 2500, gst: 125, contractorId: 'C-1', month: monthNow, seats: 1, label: 'Crew Co · partner subscription · ' + monthNow },
    ];
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.seatPaidMonth = monthNow; c.seatPaidAt = now; c.seatPaidAmount = 2625; c.seatSeats = 1; c.seatMethod = 'Stripe'; c.subscription = 'active';
  });
  state = await whole();
  c1Rec = state.roofing.contractors.find((c) => c.id === 'C-1');
  check('main partner seat payment $2625 is kept and paid state set', state.roofing.subscriptions.seatPayments.some((p) => p.id === 'SEATP-MAIN-OK' && p.contractorId === 'C-1' && p.amount === 2625 && p.base === 2500 && p.gst === 125) && c1Rec.seatPaidMonth === monthNow && c1Rec.seatPaidAmount === 2625, JSON.stringify({ m: c1Rec.seatPaidMonth, amt: c1Rec.seatPaidAmount }));

  /* 8. Job auction super-token bid row: tokens -1, Super XP -850, linked to a real job. */
  partnerRec = state.roofing.contractors.find((c) => c.id === 'C-1');
  const xpBeforeJobBid = partnerRec.superXp;
  r = await roleSave('partner', (d) => {
    const c = d.roofing.contractors.find((x) => x.id === 'C-1');
    c.superXpHistory = [
      { id: 'SXP-JOB-OK', at: now, type: 'bid', tokens: -1, superXp: -850, area: 'auction', woId: 'WO-9', address: '12 Test St', value: 50, label: 'Super token bid fee · WO-9', by: 'Crew One' },
      { id: 'SXP-JOB-NOID', at: now, type: 'bid', tokens: -1, superXp: -850, area: 'auction', woId: '', label: 'Forged' },
      { id: 'SXP-JOB-SUPER', at: now, type: 'bid', tokens: 0, superXp: -425, area: 'auction', woId: 'WO-9', label: 'Forged' },
      ...c.superXpHistory,
    ];
  });
  state = await whole();
  partnerRec = state.roofing.contractors.find((c) => c.id === 'C-1');
  const jobBidRow = partnerRec.superXpHistory.find((h) => h.id === 'SXP-JOB-OK');
  check('job super-token bid row is kept and takes 850 Super XP', r.status === 200 && partnerRec.superXp === xpBeforeJobBid - 850 && jobBidRow && jobBidRow.area === 'auction' && jobBidRow.woId === 'WO-9' && !partnerRec.superXpHistory.some((h) => h.id === 'SXP-JOB-NOID' || h.id === 'SXP-JOB-SUPER'), JSON.stringify({ xp: partnerRec.superXp, ids: partnerRec.superXpHistory.map((h) => h.id) }));

  /* 9. Worker spin wheel: crew member with partner and crew counts as crew; no crew falls back to wheel-only worker. */
  r = await roleSave('workerCrew', (d) => {
    d.roofing.xpEarn = [
      { id: 'XPE-CREW-1', kind: 'crew', partnerId: 'C-1', crew: 'Roofers', crewKey: 'roofers', area: 'wheel', action: 'spin', refId: 'XPW-CREW-1', name: 'XP Spin Wheel win', amount: 0, xp: 50, at: now, spinId: 'XPW-CREW-1' },
      ...(d.roofing.xpEarn || []),
    ];
    d.roofing.xpWheel = { spins: [
      { id: 'XPW-CREW-1', at: now, accountKey: 'worker:crewmember@test.local', walletKey: 'crew:C-1:roofers', role: 'worker', kind: 'crew', partnerId: 'C-1', crew: 'Roofers', email: 'crewmember@test.local', name: 'Crew Member', sliceId: 'xp-50a', label: '50 XP', type: 'xp', xp: 50, superXp: 0, tokens: 0, paid: 'free', costXp: 0, spendId: '', earnId: 'XPE-CREW-1', superAwarded: false, auditRef: '' },
      { id: 'XPW-CREW-BAD', at: now, accountKey: 'worker:crewmember@test.local', walletKey: 'crew:C-1:roofers', role: 'worker', kind: 'crew', partnerId: 'C-1', crew: 'Other Crew', email: 'crewmember@test.local', name: 'Crew Member', sliceId: 'xp-50a', label: '50 XP', type: 'xp', xp: 50, superXp: 0, tokens: 0, paid: 'free', costXp: 0, spendId: '', earnId: 'XPE-CREW-1', superAwarded: false },
      ...(d.roofing.xpWheel?.spins || []),
    ] };
  });
  state = await whole();
  check('crew worker spin saves and pays crew XP', r.status === 200 && state.roofing.xpWheel.spins.some((s) => s.id === 'XPW-CREW-1') && state.roofing.xpEarn.some((e) => e.id === 'XPE-CREW-1') && !state.roofing.xpWheel.spins.some((s) => s.id === 'XPW-CREW-BAD'), `${r.status} ${state.roofing.xpWheel.spins.map((s) => s.id).join(',')}`);
  r = await roleSave('workerSolo', (d) => {
    d.roofing.xpWheel = { spins: [
      { id: 'XPW-SOLO-1', at: now, accountKey: 'worker:solo@test.local', walletKey: 'worker:solo@test.local', role: 'worker', kind: 'worker', partnerId: '', crew: '', email: 'solo@test.local', name: 'Solo Worker', sliceId: 'xp-50a', label: '50 XP', type: 'xp', xp: 50, superXp: 0, tokens: 0, paid: 'free', costXp: 0, spendId: '', earnId: '', superAwarded: false, auditRef: '' },
      ...(d.roofing.xpWheel?.spins || []),
    ] };
  });
  state = await whole();
  check('worker with no crew gets wheel-only worker spin', r.status === 200 && state.roofing.xpWheel.spins.some((s) => s.id === 'XPW-SOLO-1' && s.kind === 'worker'), `${r.status} ${state.roofing.xpWheel.spins.map((s) => `${s.id}:${s.kind}`).join(',')}`);

  /* 10. Market auction and seller locks: bids save, seller field tamper refused, floor boost and valid close kept. */
  r = await roleSave('partner2', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.bids = [...(l.bids || []), { id: 'MB-TEST-1', at: now, listingId: 'MK-1', bidderEmail: 'crew2@test.local', bidderName: 'Crew Two', bidderRole: 'contractor', amount: 300, baseAmount: 300, boost: null, tier: 'xp', tierRank: 1, fee: 250, feeLabel: '250 XP', feeXp: 250, feeSuperXp: 0, feeTokens: 0, bidderRewardXp: 50, bidderRewardSuperXp: 0, tigerProfitXp: 200, tigerProfitSuperXp: 0, status: 'leading' }];
    l.bidCount = 1; l.highestBid = 300; l.lastBidAt = now;
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('partner bid saves on the listing', r.status === 200 && listing.bids.length === 1 && listing.bids[0].id === 'MB-TEST-1' && listing.bids[0].id === 'MB-TEST-1' && listing.highestBid === 300, `${r.status} ${listing.bids.length}`);
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    l.title = 'Hacked title'; l.sellerEmail = 'other@test.local'; l.price = 1; l.floorPrice = 1; l.status = 'sold'; l.buyerEmail = 'fake@test.local'; l.salePrice = 1; l.fee = 0; l.net = 1; l.winningBidId = 'MB-FAKE';
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('seller tampering with title, price, seller or sale is refused', r.status === 200 && listing.title === 'Framing nailer' && listing.sellerEmail === 'crew1@test.local' && listing.price === 300 && listing.status === 'live' && !listing.buyerEmail && listing.bids.length === 1, JSON.stringify({ title: listing.title, price: listing.price, status: listing.status, buyer: listing.buyerEmail }));
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-NEW');
    l.price = 123.6; l.floorPrice = 123.6; l.floorBoost = { id: 'floor-xp', label: 'XP floor boost', pct: 0.03, before: 120, after: 123.6, add: 3.6, cost: 250, costLabel: '250 XP', payWith: 'xp', tokens: 0, by: 'crew1@test.local', byName: 'Crew One', at: now };
    d.roofing.xpSpend = d.roofing.xpSpend || [];
    d.roofing.xpSpend.unshift({ id: 'XPS-FLOOR-1', kind: 'partner', partnerId: 'C-1', crew: '', crewKey: '', area: 'market', itemId: 'market-bid-floor-xp', name: 'Market floor boost', cost: 250, at: now, refId: 'MK-NEW' });
  });
  state = await whole();
  let boosted = state.market.listings.find((l) => l.id === 'MK-NEW');
  check('seller floor boost with the published rule is kept', r.status === 200 && boosted.floorPrice === 123.6 && boosted.price === 123.6 && boosted.floorBoost && boosted.floorBoost.id === 'floor-xp', JSON.stringify({ price: boosted.price, boost: boosted.floorBoost && boosted.floorBoost.id }));
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-NEW');
    l.price = 100000; l.floorPrice = 100000; l.floorBoost = { ...(l.floorBoost || {}), id: 'floor-token', after: 100000, before: 99999 };
  });
  state = await whole();
  boosted = state.market.listings.find((l) => l.id === 'MK-NEW');
  check('second or forged floor boost is refused', boosted.price === 123.6 && boosted.floorBoost.id === 'floor-xp', JSON.stringify({ price: boosted.price, boost: boosted.floorBoost.id }));
  r = await roleSave('partner', (d) => {
    const l = d.market.listings.find((x) => x.id === 'MK-1');
    const lead = l.bids.slice().sort((a, b) => Number(b.amount) - Number(a.amount))[0];
    Object.assign(l, { status: 'sold', soldAt: now, saleType: 'auction', buyerEmail: lead.bidderEmail, buyerName: lead.bidderName, salePrice: 300, buyerPays: 300, fee: 15, net: 285, winningBidId: lead.id, winningTier: 'xp', bidCount: 1, sellerPremium: false, xpDiscount: 0, xpCovered: 0, xpSpent: 0, buyerXpEarned: 0, sellerXpEarned: 0 });
  });
  state = await whole();
  listing = state.market.listings.find((l) => l.id === 'MK-1');
  check('seller close with the real winning bid is kept', r.status === 200 && listing.status === 'sold' && listing.buyerEmail === 'crew2@test.local' && listing.salePrice === 300 && listing.fee === 15 && listing.net === 285 && listing.winningBidId === 'MB-TEST-1', JSON.stringify({ status: listing.status, buyer: listing.buyerEmail, fee: listing.fee }));
  const buyerView = await call('partner2', '/state');
  const buyerListing = (buyerView.data.data?.market?.listings || []).find((l) => l.id === 'MK-1');
  check('signed-in buyer sees their bid on the listing', Boolean(buyerListing) && (buyerListing.bids || []).some((b) => b.id === 'MB-TEST-1' && b.bidderEmail === 'crew2@test.local'), JSON.stringify((buyerListing?.bids || []).map((b) => b.id)));
} finally {
  stop();
}
const failed = out.filter((ok) => !ok).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
process.exit(failed ? 1 : 0);
