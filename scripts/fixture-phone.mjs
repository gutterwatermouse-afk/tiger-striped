// Shared phone fixtures: a customer, a few jobs, invoices and staff accounts,
// so a role pass opens screens with something on them.
const OWNER = process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com';
const customers = [
  { id: 'CUS-1', name: 'Dana Whitfield', email: 'dana@example.com', phone: '780-555-0142', address: '11821 44 Ave NW', city: 'Edmonton', stage: 'quoted', createdAt: '2026-09-14' },
  { id: 'CUS-2', name: 'Marco Silveira', email: 'marco@example.com', phone: '587-555-0198', address: '42 Birch Cres', city: 'St. Albert', stage: 'won', createdAt: '2026-08-02' },
  { id: 'CUS-3', name: 'Priya Raman', email: 'priya@example.com', phone: '780-555-0177', address: '903 156 St SW', city: 'Edmonton', stage: 'new', createdAt: '2026-11-18' },
];
const partner = {
  id: 'C-01', name: 'Grant McAllister', company: 'North Ridge Roofing', email: 'office@northridge.ca',
  phone: '(780) 555-0111', city: 'Edmonton', crew: 8, rating: 4.9, reviews: 212, jobsDone: 340,
  crews: ['Crew A', 'Crew B'], crewTarget: 120, subscription: 'active', joined: '2024-03-02',
};
const bid = (by, rate, at) => ({ id: `B-${by}-${rate}`, contractorId: by, rate, at, feePaid: 95 });
const workOrders = [
  {
    id: 'JOB-1042', address: '11821 44 Ave NW', city: 'Edmonton', trade: 'roofing', status: 'in progress',
    estimate: 18400, bundles: 95, product: 'IKO Cambridge', pitch: 6, createdAt: '2026-10-02',
    customerId: 'CUS-1', customer: 'Dana Whitfield', crewName: 'Crew A',
    auction: { winnerId: 'C-01', awardedAt: '2026-10-04T12:00:00.000Z', closesAt: '2026-12-20T12:00:00.000Z', bids: [bid('C-01', 31.25, '2026-10-03T10:00:00.000Z'), bid('C-02', 33.4, '2026-10-03T11:00:00.000Z')] },
    crewInstalled: { 'Crew A': { '2026-12-02': 18, '2026-12-03': 22, '2026-12-04': 15 } },
  },
  {
    id: 'JOB-1043', address: '42 Birch Cres', city: 'St. Albert', trade: 'siding', status: 'awarded',
    estimate: 9200, bundles: 44, product: 'Mitten vinyl', createdAt: '2026-11-04',
    customerId: 'CUS-2', customer: 'Marco Silveira', crewName: 'Crew B',
    auction: { winnerId: 'C-01', awardedAt: '2026-11-08T12:00:00.000Z', closesAt: '2026-12-22T12:00:00.000Z', bids: [bid('C-01', 22.1, '2026-11-07T09:00:00.000Z')] },
    crewInstalled: { 'Crew B': { '2026-12-01': 12, '2026-12-02': 14 } },
  },
  {
    id: 'JOB-1044', address: '903 156 St SW', city: 'Edmonton', trade: 'roofing', status: 'open',
    estimate: 12750, bundles: 68, product: 'CertainTeed Landmark', pitch: 8, createdAt: '2026-11-19',
    customerId: 'CUS-3', customer: 'Priya Raman',
    auction: { winnerId: '', closesAt: '2026-12-09T12:00:00.000Z', bids: [bid('C-02', 34.5, '2026-11-21T10:00:00.000Z'), bid('C-03', 35.2, '2026-11-22T10:00:00.000Z')] },
  },
];
const invoices = [
  { id: 'INV-1042', woId: 'JOB-1042', amount: 18400, gst: 920, total: 19320, status: 'unpaid', issued: '2026-11-20', due: '2026-12-05', customerId: 'CUS-1' },
  { id: 'INV-1043', woId: 'JOB-1043', amount: 9200, gst: 460, total: 9660, status: 'unpaid', issued: '2026-11-05', due: '2026-11-20', customerId: 'CUS-2' },
  { id: 'INV-1044', woId: 'JOB-1044', amount: 12750, gst: 637.5, total: 13387.5, status: 'paid', issued: '2026-06-12', paidAt: '2026-06-28', customerId: 'CUS-3' },
];
const staffAccounts = [
  { email: 'jordan.reeve@northridge.ca', name: 'Jordan Reeve', role: 'worker', refId: 'C-01', crew: 'Crew A', appointed: '2025-05-02', active: true },
  { email: 'sam.duval@northridge.ca', name: 'Sam Duval', role: 'worker', refId: 'C-01', crew: 'Crew B', appointed: '2025-07-19', active: true },
  { email: 'test.sales1@tigerstriped.ca', name: 'Test Sales 1', role: 'sales', refId: 'S-01', appointed: '2025-02-11', active: true },
  { email: 'test.contractor2@tigerstriped.ca', name: 'Test Contractor 2', role: 'contractor', refId: 'C-02', appointed: '2025-03-08', active: true },
  { email: 'dana.admin@tigerstriped.ca', name: 'Dana Okafor', role: 'admin', appointed: '2024-11-01', active: true },
];
const safetySignoffs = [
  { id: 'SF-1', woId: 'JOB-1042', date: '2026-12-06', name: 'Jordan Reeve', at: '2026-12-06T08:10:00.000Z' },
  { id: 'SF-2', woId: 'JOB-1042', date: '2026-12-05', name: 'Jordan Reeve', at: '2026-12-05T08:05:00.000Z' },
  { id: 'SF-3', woId: 'JOB-1043', date: '2026-12-04', name: 'Sam Duval', at: '2026-12-04T07:50:00.000Z' },
];
const baseOffice = (role, email) => ({
  version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role,
  auth: { onboarded: true, signedOut: false, loginDue: false, email },
  profile: { email, name: role === 'worker' ? 'Jordan Reeve' : role === 'contractor' ? partner.name : 'Sunny Okafor' },
  ownerEmail: OWNER, ownerName: 'Sunny Okafor',
  staffSession: role === 'worker' || role === 'contractor' ? email : '',
  staffContractorId: role === 'worker' || role === 'contractor' ? 'C-01' : '',
  customers, invoices, staffAccounts, safetySignoffs: [],
  roofing: {
    workOrders, contractors: [partner], safetySignoffs, watchlist: ['JOB-1044'],
    weatherCity: 'Edmonton',
    weather: { Edmonton: { city: 'Edmonton', temp: 4, feels: 1, condition: 'Partly cloudy', icon: '⛅', wind: 14, gust: 24, rain: 20, workable: true, at: '2026-12-06T08:00:00.000Z', forecast: [{ day: 'Today', icon: '⛅', hi: 5, lo: -3, rain: 20 }] } },
  },
  alerts: [], messages: [],
  payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing', programAccount: '123456789RP0001', albertaAccount: '1234567', businessNumber: '123456789' } },
});

export { customers, workOrders, invoices, staffAccounts, safetySignoffs, baseOffice };
