// Named screen roles that the office itself enforces.
//
// A custom role is a name, a base role and the list of screens it opens. The
// base role (admin, sales, contractor, worker, customer) still decides what the
// person can do. The screen list decides what they open, and the office now
// applies that list when it answers: lists tied to screens the role does not
// open are left out of the answer, rows for those screens are refused, and a
// save from that person never rewrites the lists it never saw.
//
// The role table lives on the office workspace (workspace.permissions.roles) and
// is changed only by an administrator.

export const ROLE_BASES = ['admin', 'sales', 'contractor', 'worker', 'customer'];

/* Screens whose presence opens the money lists (invoices, escrow, purchase
   orders, accounting, partner pay, seat payments). A role that lists none of
   them gets no money lists from the office. */
export const MONEY_SCREENS = [
  'money', 'escrow', 'escrow-register', 'accounting', 'accounting-portal',
  'receipts', 'purchase-orders', 'subscriptions', 'market-ledger', 'partner-money',
  'partner-receipts', 'owner-dashboard', 'morning', 'usage', 'insights',
];

const ROLE_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;

export const roleTableOf = (workspace) => {
  const roles = workspace && workspace.permissions && workspace.permissions.roles;
  return roles && typeof roles === 'object' && !Array.isArray(roles) ? roles : {};
};

export const peopleOf = (workspace) => {
  const people = workspace && workspace.permissions && workspace.permissions.people;
  return people && typeof people === 'object' && !Array.isArray(people) ? people : {};
};

/* The custom role a signed-in person holds, or null when they hold none. A name
   that is no longer on the table is ignored, so the whole base view comes back. */
export const roleOf = (workspace, who) => {
  const name = String((who && who.roleName) || '').trim();
  if (!name) return null;
  const held = roleTableOf(workspace)[name];
  if (!held || typeof held !== 'object' || !Array.isArray(held.screens)) return null;
  const screens = [...new Set(held.screens.map((one) => String(one || '').trim()).filter(Boolean))];
  return {
    name,
    label: String(held.label || name),
    base: ROLE_BASES.includes(String(held.base || '')) ? String(held.base) : String((who && who.role) || 'sales'),
    screens,
  };
};

export const screenFlags = (role) => {
  const screens = role && Array.isArray(role.screens) ? role.screens : [];
  return {
    payroll: screens.includes('payroll'),
    audit: screens.includes('audit'),
    money: screens.some((one) => MONEY_SCREENS.includes(one)),
  };
};

/* Validate what the owner typed on the Roles & screens page. */
export const cleanRoleInput = (payload) => {
  const label = String((payload && payload.label) || '').replace(/\s+/g, ' ').trim();
  if (label.length < 2) return { ok: false, error: 'Give the role a name the office will recognise, like Estimator.' };
  if (label.length > 40) return { ok: false, error: 'Keep the role name to 40 characters or fewer.' };
  if (/[\u0000-\u001f<>]/.test(label)) return { ok: false, error: 'The role name has a character the office does not allow.' };
  const base = String((payload && payload.base) || '').trim().toLowerCase();
  if (!ROLE_BASES.includes(base)) return { ok: false, error: 'Choose a base role: admin, sales, contractor, worker or customer.' };
  const raw = Array.isArray(payload && payload.screens) ? payload.screens : [];
  const screens = [...new Set(raw.map((one) => String(one || '').trim()).filter((one) => ROLE_KEY.test(one)))];
  if (!screens.length) return { ok: false, error: 'Tick at least one screen for the role.' };
  if (screens.length > 120) return { ok: false, error: 'That role lists too many screens.' };
  return { ok: true, role: { label, base, screens } };
};

/* The office's answer for a person with a custom role: lists their screens do
   not open are left out. A person with no custom role gets the view untouched. */
export const screenView = (workspace, role) => {
  if (!role || !workspace || typeof workspace !== 'object') return workspace;
  const flags = screenFlags(role);
  if (flags.payroll && flags.audit && flags.money) return workspace;
  const view = { ...workspace };
  const roof = workspace.roofing && typeof workspace.roofing === 'object' ? workspace.roofing : null;
  if (!flags.payroll) {
    const held = workspace.payroll && typeof workspace.payroll === 'object' ? workspace.payroll : {};
    view.payroll = { ...held, employees: [], runs: [] };
  }
  if (!flags.audit) view.audit = [];
  if (!flags.money) {
    view.invoices = [];
    view.escrows = [];
    view.purchaseOrders = [];
    view.accounting = {};
    view.receiptScans = [];
    view.store = { ...(workspace.store && typeof workspace.store === 'object' ? workspace.store : {}), funds: 0, owned: [] };
    if (roof) {
      const subs = roof.subscriptions && typeof roof.subscriptions === 'object' ? roof.subscriptions : null;
      view.roofing = { ...roof, payouts: [], ...(subs ? { subscriptions: { ...subs, seatPayments: [] } } : {}) };
    }
  }
  return view;
};

/* A save from a custom role never changes the lists its screens hide. The
   office's copy is put back, and any new line the person's device wrote to the
   audit trail is kept beside the office lines so nothing they did is lost. */
export const restoreScreenHidden = (live, workspace, role) => {
  if (!role || !workspace || typeof workspace !== 'object' || !live || typeof live !== 'object') return workspace;
  const flags = screenFlags(role);
  if (flags.payroll && flags.audit && flags.money) return workspace;
  const out = { ...workspace };
  if (!flags.payroll) out.payroll = live.payroll && typeof live.payroll === 'object' ? live.payroll : { employees: [], runs: [] };
  if (!flags.audit) {
    const liveLines = Array.isArray(live.audit) ? live.audit : [];
    const liveIds = new Set(liveLines.map((line) => String((line && (line.id || line.ref)) || '')));
    const fresh = (Array.isArray(out.audit) ? out.audit : []).filter((line) => line && !liveIds.has(String(line.id || line.ref || '')));
    out.audit = [...fresh, ...liveLines];
  }
  if (!flags.money) {
    out.invoices = Array.isArray(live.invoices) ? live.invoices : [];
    out.escrows = Array.isArray(live.escrows) ? live.escrows : [];
    out.purchaseOrders = Array.isArray(live.purchaseOrders) ? live.purchaseOrders : [];
    out.accounting = live.accounting && typeof live.accounting === 'object' ? live.accounting : {};
    out.receiptScans = Array.isArray(live.receiptScans) ? live.receiptScans : [];
    out.store = live.store && typeof live.store === 'object' ? live.store : out.store;
    const liveRoof = live.roofing && typeof live.roofing === 'object' ? live.roofing : null;
    const roof = out.roofing && typeof out.roofing === 'object' ? { ...out.roofing } : null;
    if (roof && liveRoof) {
      const liveSubs = liveRoof.subscriptions && typeof liveRoof.subscriptions === 'object' ? liveRoof.subscriptions : {};
      const subs = roof.subscriptions && typeof roof.subscriptions === 'object' ? roof.subscriptions : {};
      roof.payouts = Array.isArray(liveRoof.payouts) ? liveRoof.payouts : [];
      roof.subscriptions = { ...subs, seatPayments: Array.isArray(liveSubs.seatPayments) ? liveSubs.seatPayments : [] };
      out.roofing = roof;
    }
  }
  return out;
};

/* Lists the paged rows route may answer for this role. */
export const screenRowAllowed = (role, collection) => {
  if (!role) return true;
  const flags = screenFlags(role);
  const name = String(collection || '');
  if (!flags.payroll && ['payrollRuns', 'payrollEmployees'].includes(name)) return false;
  if (!flags.audit && name === 'audit') return false;
  if (!flags.money && ['invoices', 'escrows', 'purchaseOrders'].includes(name)) return false;
  return true;
};
