// Invoice approvals (D5): an invoice over the owner's limit needs the owner's
// yes before the office issues it. The rule and the decisions belong to the
// office: an administrator sets them on the Approvals route, and a device save
// never changes them. When the rule is on, the office holds back a new invoice
// (or an invoice whose total changes) over the limit until an administrator
// approves that invoice at that amount.

export const APPROVAL_LIMITS = {
  min: 100,
  max: 500000,
  note: 240,
  keep: 200,
};

export const APPROVAL_DEFAULT_RULE = Object.freeze({ enabled: false, threshold: 5000 });

const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

export const moneyTextOf = (value) => `$${roundMoney(value).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/* The total an invoice is held to: the stored total including GST, or the
   amount plus GST when an older record carries no total. */
export const invoiceTotalOf = (invoice) => {
  if (!invoice || typeof invoice !== 'object') return 0;
  const stored = Number(invoice.total);
  if (Number.isFinite(stored) && stored > 0) return roundMoney(stored);
  const amount = Number(invoice.amount) || 0;
  const gst = Number(invoice.gst);
  return roundMoney(amount + (Number.isFinite(gst) ? gst : 0));
};

/* The rule and the approval requests the office holds, cleaned for the screen
   and for the checks below. */
export const approvalsOf = (workspace) => {
  const held = workspace && workspace.approvals && typeof workspace.approvals === 'object' && !Array.isArray(workspace.approvals)
    ? workspace.approvals
    : {};
  const rawRule = held.rule && typeof held.rule === 'object' ? held.rule : {};
  const threshold = Number(rawRule.threshold);
  const rule = {
    enabled: rawRule.enabled === true,
    threshold: Number.isFinite(threshold) && threshold >= APPROVAL_LIMITS.min && threshold <= APPROVAL_LIMITS.max
      ? roundMoney(threshold)
      : APPROVAL_DEFAULT_RULE.threshold,
  };
  const items = (Array.isArray(held.items) ? held.items : [])
    .filter((one) => one && typeof one === 'object' && one.id && one.invoiceId)
    .map((one) => ({
      id: String(one.id),
      invoiceId: String(one.invoiceId),
      woId: String(one.woId || ''),
      job: String(one.job || ''),
      customer: String(one.customer || ''),
      total: roundMoney(one.total),
      status: ['pending', 'approved', 'rejected'].includes(String(one.status || '')) ? String(one.status) : 'pending',
      requestedAt: String(one.requestedAt || ''),
      requestedBy: String(one.requestedBy || ''),
      decidedAt: String(one.decidedAt || ''),
      decidedBy: String(one.decidedBy || ''),
      note: String(one.note || ''),
    }));
  return { rule, items };
};

export const approvalForInvoice = (workspace, invoice) => {
  const id = String(invoice && invoice.id || '');
  if (!id) return null;
  const total = invoiceTotalOf(invoice);
  return approvalsOf(workspace).items.find((one) => one.invoiceId === id && one.status === 'approved' && Math.abs(one.total - total) < 0.005) || null;
};

/* True when an invoice write must wait for an administrator's yes. An invoice
   already in the office at the same total is left alone, so paying or noting an
   older bill still works; a new invoice, or one whose total moves over the
   limit, needs an approval for that invoice at that total. */
export const invoiceNeedsApproval = (workspace, invoice, liveInvoice = null) => {
  if (!invoice || typeof invoice !== 'object') return false;
  const rule = approvalsOf(workspace).rule;
  if (!rule.enabled) return false;
  const total = invoiceTotalOf(invoice);
  if (!(total > rule.threshold + 0.005)) return false;
  if (liveInvoice && Math.abs(invoiceTotalOf(liveInvoice) - total) < 0.005) return false;
  return !approvalForInvoice(workspace, invoice);
};

/* Add one pending request for a held invoice. The same invoice at the same
   total waits once, not once per save. */
export const requestInvoiceApproval = (approvals, invoice, { by = '', at = '', newId = '' } = {}) => {
  const out = approvalsOf({ approvals });
  const invoiceId = String(invoice && invoice.id || '');
  if (!invoiceId) return out;
  const total = invoiceTotalOf(invoice);
  if (out.items.some((one) => one.invoiceId === invoiceId && one.status === 'pending' && Math.abs(one.total - total) < 0.005)) return out;
  const id = String(typeof newId === 'function' ? newId() : newId || '').toUpperCase();
  out.items.unshift({
    id: id || `AP-${Date.now().toString(36).toUpperCase()}`,
    invoiceId,
    woId: String(invoice.woId || ''),
    job: String(invoice.address || invoice.job || '').slice(0, 120),
    customer: String(invoice.customer || '').slice(0, 120),
    total,
    status: 'pending',
    requestedAt: at,
    requestedBy: by,
    decidedAt: '',
    decidedBy: '',
    note: '',
  });
  if (out.items.length > APPROVAL_LIMITS.keep) out.items.length = APPROVAL_LIMITS.keep;
  return out;
};

/* Hold back the invoice writes that need an owner's yes. A held new invoice is
   left out; a held change keeps the invoice the office already has. Each held
   invoice gets one pending request for the Approvals screen. */
export function planInvoiceGate({ approvals, incoming, live, by = '', at = '', newId = '' } = {}) {
  const liveById = new Map();
  for (const row of Array.isArray(live) ? live : []) {
    const invoice = row && row.data ? row.data : row;
    if (invoice && invoice.id) liveById.set(String(invoice.id), invoice);
  }
  let next = approvalsOf({ approvals });
  const held = [];
  const keep = [];
  for (const invoice of Array.isArray(incoming) ? incoming : []) {
    const id = String(invoice && invoice.id || '');
    const liveInvoice = id ? liveById.get(id) || null : null;
    if (!invoiceNeedsApproval({ approvals: next }, invoice, liveInvoice)) {
      keep.push(invoice);
      continue;
    }
    next = requestInvoiceApproval(next, invoice, { by, at, newId });
    const waiting = next.items.find((one) => one.invoiceId === id && one.status === 'pending' && Math.abs(one.total - invoiceTotalOf(invoice)) < 0.005) || null;
    held.push({
      id,
      invoiceId: id,
      total: invoiceTotalOf(invoice),
      reason: 'approval',
      invoice: liveInvoice || null,
      approval: waiting,
    });
    if (liveInvoice) keep.push(liveInvoice);
  }
  return { invoices: keep, held, approvals: next, changed: held.length > 0 };
}

/* Documents that belong to a held invoice go with it: the invoice sheet and
   any PDF built from it carry the invoice number at the front of the id. */
export const docBelongsToHeld = (doc, held) => {
  const id = String(doc && doc.id || '');
  if (!id) return false;
  for (const one of Array.isArray(held) ? held : []) {
    const front = `INVOICE-${String(one && one.id || '')}`;
    if (one && one.id && (id === front || id.startsWith(`${front}-`))) return true;
  }
  return false;
};

/* Plan a rule change, an approval or a rejection. The route checks that the
   caller is an administrator; the planner checks the values and writes plain
   errors. Returns the new approvals and the audit line when something changed. */
export function planApprovalAction(workspace, payload = {}, { by = '', at = '', newId = '' } = {}) {
  const current = approvalsOf(workspace);
  const body = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const action = String(body.action || (body.id || body.invoiceId ? 'approve' : 'rule')).trim().toLowerCase();

  if (action === 'rule') {
    const enabled = body.enabled === true || body.enabled === 'true' || body.enabled === 'on' || body.enabled === 1;
    const threshold = Number(body.threshold);
    if (!Number.isFinite(threshold) || threshold < APPROVAL_LIMITS.min || threshold > APPROVAL_LIMITS.max) {
      return { error: `Set a limit from ${moneyTextOf(APPROVAL_LIMITS.min)} to ${moneyTextOf(APPROVAL_LIMITS.max)}.` };
    }
    const cleanThreshold = roundMoney(threshold);
    const rule = { enabled, threshold: cleanThreshold };
    const same = current.rule.enabled === rule.enabled && Math.abs(current.rule.threshold - rule.threshold) < 0.005;
    if (same) {
      return { ok: true, op: 'unchanged', changed: false, rule, items: current.items, approvals: { rule, items: current.items } };
    }
    return {
      ok: true,
      op: 'rule',
      changed: true,
      rule,
      items: current.items,
      approvals: { rule, items: current.items },
      action: 'Invoice approval rule changed',
      subject: `Invoices over ${moneyTextOf(cleanThreshold)}`,
      outcome: enabled
        ? `On · an administrator's yes is needed before an invoice over ${moneyTextOf(cleanThreshold)} incl GST is issued`
        : `Off · invoices over ${moneyTextOf(cleanThreshold)} need no approval`,
    };
  }

  if (action === 'approve' || action === 'reject') {
    const wanted = String(body.id || body.invoiceId || '').trim();
    if (!wanted) return { error: 'Choose the invoice approval first.' };
    let index = current.items.findIndex((one) => one.id === wanted && one.status === 'pending');
    if (index < 0) index = current.items.findIndex((one) => one.invoiceId === wanted && one.status === 'pending');
    if (index < 0) {
      const known = current.items.some((one) => one.id === wanted || one.invoiceId === wanted);
      return {
        error: known
          ? 'This invoice already has a decision. A new approval is needed only when its total changes.'
          : 'That invoice approval request is not on file.',
      };
    }
    const note = String(body.note == null ? '' : body.note).replace(/\s+/g, ' ').trim();
    if (note.length > APPROVAL_LIMITS.note) return { error: `Keep the note to ${APPROVAL_LIMITS.note} characters or fewer.` };
    const item = current.items[index];
    const approved = action === 'approve';
    const decided = {
      ...item,
      status: approved ? 'approved' : 'rejected',
      decidedAt: at,
      decidedBy: by,
      note,
    };
    const items = current.items.map((one, i) => (i === index ? decided : one));
    return {
      ok: true,
      op: approved ? 'approved' : 'rejected',
      changed: true,
      item: decided,
      rule: current.rule,
      items,
      approvals: { rule: current.rule, items },
      action: approved ? 'Invoice approved' : 'Invoice rejected',
      subject: item.invoiceId,
      outcome: `${moneyTextOf(item.total)} · ${item.customer || item.woId || 'Customer'}${item.job ? ` · ${item.job}` : ''}${note ? ` · ${note}` : ''}`,
    };
  }

  return { error: 'Use rule, approve or reject for invoice approvals.' };
}
