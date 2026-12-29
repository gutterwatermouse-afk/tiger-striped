// Full-page phone screenshots for every portal and every route in the app.
// Runs offline with a seeded office, so no live data is touched. Saves one
// full-page PNG per route as files/phone-all-<role>-<route>.png and copies a
// curated set of portal shots to files/phone-portal-<role>-<route>.png.
//   source scripts/browser-env.sh; node scripts/shots-phone-tour.mjs [--role=admin]
import fs from 'node:fs';
import { firefox } from 'playwright';
import sharp from 'sharp';
import { baseOffice } from './fixture-phone.mjs';

const DPR = 2;
const TOUR_OUT = 'files/demo/tour-hi';
fs.mkdirSync(TOUR_OUT, { recursive: true });
const ONLY = String(process.argv.find((a) => a.startsWith('--role=')) || '').split('=')[1] || '';
const ONLY_ROUTE = String(process.argv.find((a) => a.startsWith('--route=')) || '').split('=')[1] || '';
if (!ONLY && !ONLY_ROUTE) {
  for (const f of fs.readdirSync(TOUR_OUT)) if (f.endsWith('.jpg')) fs.unlinkSync(`${TOUR_OUT}/${f}`);
}

const TARGET = String(process.env.PREVIEW_URL || process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://127.0.0.1:3566/').trim();
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'shots-owner@tigermail.ca';
const now = Date.now();
const HOUR = 36e5;
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const pdfUrl = (name) => `data:application/pdf;base64,${fs.readFileSync(`files/${name}`).toString('base64')}`;

const bid = (by, rate, at) => ({ id: `B-${by}-${rate}`, contractorId: by, rate, at, feePaid: 95 });
const JOB_A = {
  id: 'JOB-1042', address: '11821 44 Ave NW', city: 'Edmonton', postal: 'T5E 0A1', trade: 'roofing', status: 'in progress',
  estimate: 18400, bundles: 95, product: 'IKO Cambridge', colour: 'Charcoal', pitch: 6, areaSqft: 4200,
  createdAt: new Date(now - 72 * HOUR).toISOString(), createdBy: 'Test Sales 1', soldBy: 'Test Sales 1',
  customerId: 'CUS-1', customer: 'Dana Whitfield', customerEmail: 'dana@example.com', crewName: 'Crew A',
  notes: 'Phone tour demo job. No real work or money.',
  materials: [{ sku: 'SH-IKO', label: 'IKO Cambridge bundles', qty: 95, cost: 100 }],
  installed: { '2026-12-02': 18, '2026-12-03': 12 }, reportedPct: 33, reportedAt: new Date(now - 6 * HOUR).toISOString(),
  contract: { signedAt: new Date(now - 60 * HOUR).toISOString(), signedBy: 'Dana Whitfield' },
  contractorContract: { signedAt: new Date(now - 58 * HOUR).toISOString(), signedBy: 'Grant McAllister', contractorId: 'C-01' },
  auction: {
    status: 'closed', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 70 * HOUR).toISOString(),
    endsAt: new Date(now - 55 * HOUR).toISOString(), awardedAt: new Date(now - 55 * HOUR).toISOString(),
    listedPerBundle: 110, reservePerBundle: 90, winnerId: 'C-01', watchers: [],
    bids: [{ contractorId: 'C-01', company: 'North Ridge Roofing', perBundle: 95, amount: 8550, status: 'won', feePaid: 195, crew: 6, crewName: 'Crew A', at: new Date(now - 56 * HOUR).toISOString() }, bid('C-02', 98, new Date(now - 57 * HOUR).toISOString())],
  },
  crewInstalled: { 'Crew A': { '2026-12-02': 18, '2026-12-03': 22, '2026-12-04': 15 } },
  crewChat: [
    { from: 'customer', author: 'Dana Whitfield', body: 'Is the crew on site tomorrow?', at: new Date(now - 8 * HOUR).toISOString() },
    { from: 'crew', author: 'Grant McAllister', body: 'Yes, 7 a.m. start.', at: new Date(now - 7 * HOUR).toISOString() },
  ],
  crewPhotos: [{ data: PIXEL, crew: 'Crew A', by: 'Crew A', at: new Date(now - 6 * HOUR).toISOString(), note: 'Tear-off done.' }],
  safetySignoffs: [{ id: 'SF-1', woId: 'JOB-1042', date: '2026-12-06', at: new Date(now - 5 * HOUR).toISOString(), name: 'Jordan Reeve', role: 'Foreman', docs: ['Fall Protection Plan', 'Site Safety Plan'] }],
  siteCheckins: [{ woId: 'JOB-1042', by: 'Jordan Reeve', crew: 'Crew A', at: new Date(now - 5 * HOUR).toISOString(), note: 'On site 7:10.' }],
  photos: [], permits: [], crewLog: [],
};
const JOB_B = {
  ...JOB_A, id: 'JOB-1043', address: '42 Birch Cres', city: 'St. Albert', postal: 'T8N 1A1', trade: 'siding', status: 'awarded',
  estimate: 9200, bundles: 44, product: 'Mitten vinyl', colour: 'Sand', customerId: 'CUS-2', customer: 'Marco Silveira', customerEmail: 'marco@example.com',
  crewName: 'Crew B', installed: { '2026-12-01': 12, '2026-12-02': 14 }, reportedPct: 0, reportedAt: null,
  auction: { ...JOB_A.auction, winnerId: 'C-01', awardedAt: new Date(now - 40 * HOUR).toISOString(), endsAt: new Date(now - 42 * HOUR).toISOString(), bids: [bid('C-01', 22.1, new Date(now - 43 * HOUR).toISOString())] },
  crewInstalled: { 'Crew B': { '2026-12-01': 12, '2026-12-02': 14 } },
  crewChat: [], crewPhotos: [], safetySignoffs: [], siteCheckins: [],
};
const JOB_C = {
  ...JOB_A, id: 'JOB-1044', address: '903 156 St SW', city: 'Edmonton', postal: 'T6W 0A1', trade: 'roofing', status: 'open',
  estimate: 12750, bundles: 68, product: 'CertainTeed Landmark', colour: 'Weathered Wood', customerId: 'CUS-3', customer: 'Priya Raman', customerEmail: 'priya@example.com',
  crewName: '', installed: {}, reportedPct: 0, reportedAt: null, contract: null, contractorContract: null,
  auction: { status: 'open', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 4 * HOUR).toISOString(), endsAt: new Date(now + 20 * HOUR).toISOString(), listedPerBundle: 120, reservePerBundle: 95, winnerId: null, watchers: [], bids: [bid('C-02', 34.5, new Date(now - 3 * HOUR).toISOString()), bid('C-03', 35.2, new Date(now - 2 * HOUR).toISOString())] },
  crewInstalled: {}, crewChat: [], crewPhotos: [], safetySignoffs: [], siteCheckins: [],
};
const EST = { id: 'EST-1042', woId: 'JOB-1042', quoteId: 'Q-1042', customer: 'Dana Whitfield', customerEmail: 'dana@example.com', address: JOB_A.address, city: 'Edmonton', trade: 'roofing', product: 'IKO Cambridge', colour: 'Charcoal', estimate: 18400, units: 95, unitsLabel: 'bundles', at: new Date(now - 66 * HOUR).toISOString(), sentAt: new Date(now - 66 * HOUR).toISOString(), signedAt: new Date(now - 60 * HOUR).toISOString(), signedBy: 'Dana Whitfield' };
const QUOTE = { id: 'Q-1042', estimateId: 'EST-1042', customer: 'Dana Whitfield', customerEmail: 'dana@example.com', address: JOB_A.address, city: 'Edmonton', trade: 'roofing', tradeLabel: 'Roofing', estimate: 18400, areaSqft: 4200, units: 95, unitsLabel: 'bundles', product: 'IKO Cambridge', sentAt: new Date(now - 66 * HOUR).toISOString(), status: 'accepted', acceptedAt: new Date(now - 60 * HOUR).toISOString(), acceptedBy: 'Dana Whitfield' };
const INV_A = { id: 'INV-1042', woId: 'JOB-1042', customer: 'Dana Whitfield', address: JOB_A.address, amount: 18400, gst: 920, total: 19320, status: 'unpaid', escrowRequired: true, issued: new Date(now - 30 * HOUR).toISOString(), createdBy: 'Test Sales 1', materialTotal: 9000 };
const INV_B = { id: 'INV-1043', woId: 'JOB-1043', customer: 'Marco Silveira', address: JOB_B.address, amount: 9200, gst: 460, total: 9660, status: 'paid', escrowRequired: true, issued: new Date(now - 40 * HOUR).toISOString(), paidAt: new Date(now - 25 * HOUR).toISOString(), createdBy: 'Test Sales 1', materialTotal: 4000 };
const INV_C = { id: 'INV-1044', woId: 'JOB-1044', customer: 'Priya Raman', address: JOB_C.address, amount: 12750, gst: 637.5, total: 13387.5, status: 'escrow', escrowRequired: true, escrowPaidAt: new Date(now - 20 * HOUR).toISOString(), amountPaid: 13387.5, escrowAmount: 13387.5, issued: new Date(now - 20 * HOUR).toISOString(), createdBy: 'Test Sales 1', materialTotal: 6000 };
const ESC_C = { id: 'ESC-1044', invoiceId: 'INV-1044', woId: 'JOB-1044', customer: 'Priya Raman', address: `${JOB_C.address}, Edmonton`, amount: 13387.5, funded: 13387.5, topUp: 0, changeOrders: [], materialInvoice: 6000, materialReleased: 6000, held: 7387.5, status: 'holding', createdAt: new Date(now - 20 * HOUR).toISOString(), materialReleasedAt: new Date(now - 18 * HOUR).toISOString(), releasedAt: null, events: [{ kind: 'funded', at: new Date(now - 20 * HOUR).toISOString(), amount: 13387.5, by: 'Priya Raman' }, { kind: 'materials', at: new Date(now - 18 * HOUR).toISOString(), amount: 6000, by: 'System' }] };

const rich = baseOffice('admin', OWNER);
rich.ownerEmail = OWNER;
rich.ownerName = 'Sunny Okafor';
rich.customers = [
  { id: 'CUS-1', name: 'Dana Whitfield', email: 'dana@example.com', phone: '780-555-0142', address: JOB_A.address, city: 'Edmonton', postal: 'T5E 0A1', stage: 'won', createdAt: '2026-09-14' },
  { id: 'CUS-2', name: 'Marco Silveira', email: 'marco@example.com', phone: '587-555-0198', address: JOB_B.address, city: 'St. Albert', postal: 'T8N 1A1', stage: 'won', createdAt: '2026-08-02' },
  { id: 'CUS-3', name: 'Priya Raman', email: 'priya@example.com', phone: '780-555-0177', address: JOB_C.address, city: 'Edmonton', postal: 'T6W 0A1', stage: 'quoted', createdAt: '2026-11-18' },
  { id: 'CUS-4', name: 'Tobias Fenrich', email: 'tobias@example.com', phone: '780-555-0110', address: '17 Aspen Way', city: 'Sherwood Park', stage: 'install', createdAt: '2026-06-21' },
  { id: 'CUS-5', name: 'Amara Okafor', email: 'amara@example.com', phone: '587-555-0133', address: '2204 118 Ave', city: 'Edmonton', stage: 'paid', createdAt: '2026-04-09' },
];
rich.roofing = rich.roofing || {};
rich.roofing.workOrders = [JOB_A, JOB_B, JOB_C];
rich.roofing.estimates = [EST];
rich.roofing.quotes = [QUOTE];
rich.roofing.contractors = [
  { ...rich.roofing.contractors[0], id: 'C-01', name: 'Grant McAllister', company: 'North Ridge Roofing', email: 'office@northridge.ca', phone: '(780) 555-0111', city: 'Edmonton', crew: 8, rating: 4.9, reviews: 212, jobsDone: 340, crews: ['Crew A', 'Crew B'], crewTarget: 120, subscription: 'active', joined: '2024-03-02', trades: ['roofing', 'siding'], region: 'Edmonton', mainPartner: { active: true, trade: 'roofing', headline: 'North Ridge Roofing · Tiger Striped partner', serviceArea: 'Edmonton and area', specialties: ['Roofing', 'Storm repair'], appointedAt: new Date(now - 100 * HOUR).toISOString(), appointedBy: 'North Ridge Roofing (advertising tier)', updatedAt: new Date(now - 100 * HOUR).toISOString(), revokedAt: null }, adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: new Date(now - 100 * HOUR).toISOString(), expiresAt: new Date(now + 265 * 24 * HOUR).toISOString(), periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-TOUR-1' } },
  { id: 'C-02', name: 'Test Contractor 2', company: 'Prairie Peak Exteriors', email: 'test.contractor2@tigerstriped.ca', phone: '403-555-0122', city: 'Calgary', crew: 5, rating: 4.7, reviews: 88, jobsDone: 140, crews: ['Crew C'], subscription: 'active', trades: ['roofing'], region: 'Calgary' },
  { id: 'C-03', name: 'Test Contractor 3', company: 'Foothills Roof & Siding', email: 'contractor3@tigerstriped.ca', phone: '403-555-0133', city: 'Airdrie', crew: 4, rating: 4.6, reviews: 51, jobsDone: 90, crews: ['Crew D'], subscription: 'active', trades: ['roofing', 'siding'], region: 'Airdrie' },
];
rich.roofing.salesStaff = [{ id: 'S-01', name: 'Test Sales 1', email: 'test.sales1@tigerstriped.ca', phone: '780-555-0101', region: 'Edmonton', active: true }];
rich.roofing.safetySignoffs = JOB_A.safetySignoffs;
rich.roofing.dailyProgress = [{ id: 'DP-1', woId: 'JOB-1042', at: new Date(now - 6 * HOUR).toISOString(), pct: 33, note: 'Tear-off done, deck checked.', bundles: 30, photos: ['Deck'], photosData: [PIXEL] }];
rich.roofing.reviews = [{ id: 'REV-1', contractorId: 'C-01', customer: 'Dana Whitfield', rating: 5, body: 'Fast, tidy and on time.', at: new Date(now - 30 * HOUR).toISOString(), status: 'published' }];
rich.roofing.documents = [
  { id: 'DOC-INV-1042', woId: 'JOB-1042', kind: 'invoice', name: 'Invoice INV-1042.pdf', mime: 'application/pdf', dataUrl: pdfUrl('invoice-final-sample.pdf'), at: new Date(now - 2 * HOUR).toISOString(), by: 'Tiger Striped' },
  { id: 'DOC-REC-1042', woId: 'JOB-1042', kind: 'receipt', name: 'Receipt INV-1042.pdf', mime: 'application/pdf', dataUrl: pdfUrl('receipt-final-sample.pdf'), at: new Date(now - 2 * HOUR).toISOString(), by: 'Tiger Striped' },
  { id: 'DOC-INV-1043', woId: 'JOB-1043', kind: 'invoice', name: 'Invoice INV-1043.pdf', mime: 'application/pdf', dataUrl: pdfUrl('invoice-sample.pdf'), at: new Date(now - 20 * HOUR).toISOString(), by: 'Tiger Striped' },
];
rich.roofing.emails = [{ id: 'EM-1', to: 'dana@example.com', subject: 'Your roof is underway', at: new Date(now - 8 * HOUR).toISOString(), status: 'sent' }];
rich.invoices = [INV_A, INV_B, INV_C];
rich.escrows = [ESC_C];
rich.purchaseOrders = [{ id: 'PO-1042', woId: 'JOB-1042', supplier: 'Calgary Roof Supply', amount: 9000, status: 'sent', issued: new Date(now - 50 * HOUR).toISOString() }];
rich.alerts = [{ id: 'AL-1', tone: 'ok', title: 'Crew on site', body: 'Crew A checked in at 11821 44 Ave NW.', at: new Date(now - 5 * HOUR).toISOString(), read: false, icon: 'check', link: '#/job/JOB-1042', roles: null, kind: 'job' }];
rich.messages = [{ id: 'MSG-1', from: 'Dana Whitfield', email: 'dana@example.com', subject: 'Roof colour question', body: 'Can we see the charcoal sample on site?', at: new Date(now - 9 * HOUR).toISOString(), read: false }];
rich.messenger = { threads: [{ id: 'TH-1', with: 'Dana Whitfield', email: 'dana@example.com', subject: 'JOB-1042', messages: [{ from: 'Dana Whitfield', body: 'Is the crew on site tomorrow?', at: new Date(now - 8 * HOUR).toISOString() }, { from: 'Tiger Striped', body: 'Yes, 7 a.m. start.', at: new Date(now - 7 * HOUR).toISOString() }], updatedAt: new Date(now - 7 * HOUR).toISOString() }] };
rich.audit = [{ id: 'AUD-1', at: new Date(now - 2 * HOUR).toISOString(), actor: 'Sunny Okafor', role: 'admin', action: 'Invoice PDF filed', outcome: 'INV-1042 · JOB-1042' }];
rich.tigerStore = {
  ads: [{ id: 'AD-TOUR-1', contractorId: 'C-01', business: 'North Ridge Roofing', advertiserEmail: 'office@northridge.ca', headline: 'Storm-ready roofs, on time.', text: 'Free roof look, honest price and a local crew that cleans up. Serving Edmonton and area all year.', cta: 'Book a free roof look', font: 'Georgia', bg: '#102030', ink: '#fefefe', accent: '#ffcc00', image: './photos/roof-crew.webp', imageName: 'roof-crew.webp', pages: ['store', 'welcome', 'partners', 'auctions', 'customer'], active: true, status: 'approved', createdAt: new Date(now - 100 * HOUR).toISOString(), updatedAt: new Date(now - 100 * HOUR).toISOString(), expiresAt: new Date(now + 265 * 24 * HOUR).toISOString() }],
  adPayments: [{ id: 'ADPAY-TOUR-1', at: new Date(now - 100 * HOUR).toISOString(), contractorId: 'C-01', business: 'North Ridge Roofing', amount: 2625, monthly: 2500, gst: 125, method: 'card', periodDays: 365, expiresAt: new Date(now + 265 * 24 * HOUR).toISOString() }],
  orders: [{ id: 'TSO-TOUR-1', at: new Date(now - 12 * HOUR).toISOString(), buyerName: 'Dana Whitfield', buyerEmail: 'dana@example.com', buyerRole: 'customer', itemId: 'ts-mug', itemName: 'Tiger Striped TS logo mug', qty: 1, unitPrice: 18, subtotal: 18, amountDue: 18, status: 'To mail', paymentMethod: 'delivery', paymentStatus: 'Due on delivery', shipTo: { name: 'Dana Whitfield', street: '11821 44 Ave NW', city: 'Edmonton', province: 'Alberta', postal: 'T5E 0A1' } }],
};
rich.store = { ...(rich.store || {}), city: 'Edmonton', funds: 2842, ledger: [{ at: new Date(now - 100 * HOUR).toISOString(), amount: 2625, base: 2500, gst: 125, kind: 'ad-charge', note: 'Advertising tier · North Ridge Roofing · 365 days' }] };
rich.staffAccounts = [
  ...(rich.staffAccounts || []),
  { email: 'office@northridge.ca', name: 'Grant McAllister', role: 'contractor', refId: 'C-01', appointed: '2024-03-02', active: true },
];

const ROUTES = {
  today: '', 'whats-new': '', money: '', 'owner-dashboard': '', 'data-tools': '', setup: '',
  inbox: '', 'customer-timeline': '', welcome: '', rhino: '', honeybadger: '', solar: '', hvac: '',
  electrical: '', plumbing: '', steam: '', carpentry: '', drywall: '', welding: '', windows: '',
  eavestrough: '', painting: '', insulation: '', concrete: '', 'auction-portal': '', contractors: '',
  partners: '', 'main-partner': '', 'outside-partner': '', reviews: '', olympics: '',
  contractor: 'C-01', roofing: '', map: '', auctions: '', 'bid-rules': '', job: 'JOB-1042',
  'measure-roof': 'JOB-1042', codes: '', cloud: '', privacy: '', scan: '', disputes: '',
  contract: 'JOB-1042', 'contractor-agreement': 'JOB-1042', 'jobs-in-progress': '',
  estimator: '', 'work-orders': '', 'supplier-prices': '', 'saved-work-orders': '',
  'manual-estimate': '', 'customer-tickets': '', 'sales-leaderboard': '',
  'contractor-apply': '', 'contractor-applications': '', interview: '',
  'roofing-documents': '', 'insurance-portal': '', insurance: '', receipts: '',
  'escrow-register': '', escrow: '', 'partner-receipts': '', subscriptions: '',
  quote: '', ballpark: '', support: '', audit: '', team: '', 'admin-edit': '',
  catalogue: '', assets: '', quotes: '', 'quote-view': 'Q-1042', 'partner-money': '',
  'quote-portal': '', accounting: '', reno: '', 'accounting-portal': '', morning: '',
  'health-safety': '', 'purchase-orders': '', 'sales-den': '', 'sales-customers': '',
  'sales-customer': 'CUS-1', messenger: '', 'make-the-sale': '', customer: '',
  'customer-inside': '', 'customer-stats': '', 'customer-help': '',
  'customer-contracts': 'JOB-1042', 'customer-estimates': '', 'customer-progress': 'JOB-1042',
  'customer-documents': 'JOB-1042', 'customer-disputes': '', 'customer-auctions': '',
  'customer-contractor': 'C-01', 'customer-sales': '', 'contractor-customer': 'JOB-1042',
  'job-chat': 'JOB-1042', crew: '', checkin: 'JOB-1042', 'on-site': '', market: '',
  'market-ledger': '', tradesbook: '', advertising: '', 'tiger-store': '',
  signin: '', security: '', status: '', 'tiger-store-track': '',
};
const ROLE_ROUTES = {
  admin: Object.keys(ROUTES),
  sales: ['today', 'inbox', 'sales-den', 'sales-customers', 'sales-customer', 'sales-leaderboard', 'estimator', 'work-orders', 'job', 'quotes', 'quote-view', 'tiger-store', 'advertising', 'make-the-sale', 'customer-timeline', 'messenger', 'roofing-documents', 'auctions', 'partners', 'main-partner', 'health-safety', 'support'],
  contractor: ['contractor', 'today', 'inbox', 'auction-portal', 'auctions', 'jobs-in-progress', 'work-orders', 'job', 'partner-money', 'partner-receipts', 'advertising', 'tiger-store', 'crew', 'health-safety', 'map', 'bid-rules', 'contract', 'contractor-agreement', 'contractor-customer', 'job-chat', 'support', 'welcome'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'job', 'checkin', 'on-site', 'job-chat', 'health-safety', 'tradesbook', 'auctions', 'auction-portal', 'map', 'inbox', 'welcome', 'market', 'scan', 'support', 'customer-progress', 'customer-documents', 'customer-contracts', 'customer-estimates', 'customer-disputes', 'customer-sales', 'customer-stats', 'customer-help', 'customer-inside', 'customer-auctions', 'customer-contractor'],
  customer: ['today', 'inbox', 'welcome', 'job-chat', 'customer', 'customer-contracts', 'customer-estimates', 'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'market', 'quote', 'quote-view', 'contractor-apply', 'health-safety', 'main-partner', 'outside-partner', 'privacy', 'tiger-store'],
  public: ['welcome', 'signin', 'customer', 'quote', 'contractor-apply', 'main-partner', 'outside-partner', 'advertising', 'ballpark', 'roofing', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'quote-view', 'tiger-store-track', 'security', 'status'],
};
const CURATED = {
  admin: ['today', 'morning', 'work-orders', 'job', 'roofing-documents', 'sales-customers', 'sales-customer', 'accounting', 'team', 'health-safety', 'auctions', 'advertising', 'tiger-store', 'whats-new', 'inbox', 'map', 'contractors', 'partners', 'main-partner', 'reviews', 'olympics', 'audit', 'setup', 'data-tools', 'owner-dashboard', 'messenger', 'sales-den', 'estimator', 'purchase-orders', 'escrow-register', 'insurance', 'subscriptions', 'catalogue', 'quotes', 'quote-portal', 'accounting-portal', 'customer-timeline', 'saved-work-orders', 'supplier-prices', 'manual-estimate', 'customer-tickets', 'sales-leaderboard', 'contractor-applications', 'interview', 'insurance-portal', 'receipts', 'partner-receipts', 'partner-money', 'support', 'welcome', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'reno', 'cloud', 'privacy', 'scan', 'disputes', 'bid-rules', 'codes', 'measure-roof', 'market', 'market-ledger', 'tradesbook', 'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'customer-estimates', 'customer-contracts', 'job-chat', 'crew', 'checkin', 'on-site', 'contractor', 'roofing', 'outside-partner', 'contractor-apply', 'contractor-agreement', 'contract', 'quote', 'ballpark', 'assets', 'admin-edit', 'make-the-sale', 'customer'],
  sales: ['today', 'sales-den', 'sales-customers', 'sales-customer', 'sales-leaderboard', 'estimator', 'work-orders', 'job', 'quotes', 'tiger-store', 'advertising', 'make-the-sale', 'customer-timeline', 'messenger', 'roofing-documents'],
  contractor: ['contractor', 'auction-portal', 'auctions', 'jobs-in-progress', 'work-orders', 'job', 'partner-money', 'partner-receipts', 'advertising', 'tiger-store', 'crew', 'health-safety', 'map', 'bid-rules', 'contract', 'contractor-agreement', 'job-chat'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'job', 'checkin', 'on-site', 'job-chat', 'health-safety', 'tradesbook', 'auctions', 'auction-portal', 'map', 'inbox', 'welcome', 'market'],
  customer: ['today', 'customer', 'customer-contracts', 'customer-estimates', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'customer-inside', 'customer-stats', 'customer-help', 'job-chat', 'quote', 'quote-view', 'tiger-store'],
  public: ['welcome', 'signin', 'customer', 'quote', 'contractor-apply', 'main-partner', 'outside-partner', 'advertising', 'ballpark', 'roofing', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'quote-view', 'tiger-store-track', 'security', 'status'],
};

const roleState = (role) => {
  const s = JSON.parse(JSON.stringify(rich));
  s.adminView = null;
  s.role = role === 'public' ? 'customer' : role;
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: role === 'public', loginDue: false, email: '' };
  s.profile = { ...(s.profile || {}), email: '', name: '' };
  s.customerSession = '';
  s.staffSession = '';
  s.staffContractorId = null;
  if (role === 'admin') {
    s.auth.email = OWNER; s.profile.email = OWNER; s.profile.name = 'Sunny Okafor';
  } else if (role === 'sales') {
    s.auth.email = 'test.sales1@tigerstriped.ca'; s.profile.email = s.auth.email; s.profile.name = 'Test Sales 1';
    s.staffSession = s.auth.email; s.staffContractorId = 'S-01';
  } else if (role === 'contractor') {
    s.auth.email = 'office@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = 'Grant McAllister';
    s.staffSession = s.auth.email; s.staffContractorId = 'C-01';
  } else if (role === 'worker') {
    s.auth.email = 'jordan.reeve@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = 'Jordan Reeve';
    s.staffSession = s.auth.email; s.staffContractorId = 'C-01';
  } else if (role === 'customer') {
    s.auth.email = 'dana@example.com'; s.profile.email = s.auth.email; s.profile.name = 'Dana Whitfield';
    s.customerSession = s.auth.email;
  } else if (role === 'public') {
    s.auth.email = ''; s.profile.email = ''; s.profile.name = '';
  }
  return s;
};

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
page.on('console', async (msg) => {
  if (msg.type() !== 'error') return;
  const parts = [];
  for (const a of msg.args()) {
    try { parts.push(await a.evaluate((o) => (o && o.stack ? o.stack : String(o)))); } catch (err) { parts.push(String(err)); }
  }
  console.log('CONSOLE', parts.join(' ').slice(0, 1500));
});
await page.route('**/api/**', (r) => r.abort());
await page.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '#tour-invite,#install-banner,#voice-drive-button,#toasts{display:none!important}';
    document.head.appendChild(st);
  });
});
const settle = async () => {
  await page.waitForTimeout(420);
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
    await Promise.all([...document.images].map((img) => (img.complete ? 0 : new Promise((res) => { img.onload = img.onerror = res; setTimeout(res, 700); }))));
    document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
  }).catch(() => {});
  await page.waitForTimeout(120);
};
const roles = ONLY ? [ONLY] : ['public', 'admin', 'sales', 'contractor', 'worker', 'customer'];
let total = 0;
try {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  for (const role of roles) {
    const state = roleState(role);
    await page.evaluate(({ key, data }) => {
      localStorage.setItem(key, JSON.stringify(data));
      for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
      localStorage.removeItem('tsf-install-dismissed-at');
    }, { key: KEY, data: state });
    await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 }).catch(() => {});
    const routes = ONLY_ROUTE ? [ONLY_ROUTE] : ROLE_ROUTES[role] || [];
    for (const route of routes) {
      if (!(route in ROUTES)) continue;
      const param = ROUTES[route];
      const path = param ? `${route}/${encodeURIComponent(param)}` : route;
      await page.evaluate((hash) => { location.hash = hash; }, `#/${path}`);
      await settle();
      const base = `phone-all-${role}-${route}`;
      const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
      const maxCss = Math.floor(32600 / DPR);
      if (height <= maxCss) {
        await page.screenshot({ path: `${TOUR_OUT}/${base}.jpg`, type: 'jpeg', quality: 92, fullPage: true, animations: 'disabled' });
      } else {
        // Very long pages go into numbered JPEG parts, each under the JPEG height limit.
        let part = 1;
        const chunkCss = 16000;
        for (let y = 0; y < height; y += chunkCss) {
          const sh = Math.min(chunkCss, height - y);
          await page.screenshot({ path: `${TOUR_OUT}/${base}-part${part}.jpg`, type: 'jpeg', quality: 92, fullPage: true, clip: { x: 0, y, width: 390, height: sh }, animations: 'disabled' });
          part += 1;
        }
      }
      total += 1;
      console.log('shot', role, route, height);
    }
  }
  console.log('PHONE_TOUR_SHOTS', total, 'errors', JSON.stringify(errors.slice(0, 5)));
  console.log('PHONE_TOUR_OK');
} finally {
  await browser.close();
}
