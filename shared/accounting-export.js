// Accounting software export (D3): one zip for QuickBooks Online or Xero with
// invoices.csv, payments.csv, payroll.csv and a README. Built from the same
// invoices, receipts and live pay runs the books use, with no extra writes.
import { zipStream } from './zip.js';

export const ACCOUNTING_SYSTEMS = {
  quickbooks: 'QuickBooks Online',
  xero: 'Xero',
};

export const QUICKBOOKS_INVOICE_COLUMNS = [
  'Invoice No.', 'Customer', 'Invoice Date', 'Due Date', 'Terms', 'Location', 'Memo',
  'Item(Product/Service)', 'Item Description', 'Item Quantity', 'Item Rate', 'Item Amount',
  'Service Date', 'Taxable', 'Tax Rate', 'Tax Amount', 'Discount Percent', 'Discount Amount',
  'Discount Account', 'Shipping', 'Shipping Account', 'Shipping Tracking Number', 'Shipping Date',
  'Shipping Method', 'Deposit', 'Customer Email',
];

export const QUICKBOOKS_PAYMENT_COLUMNS = [
  'Payment Date', 'Payment Method', 'Reference Number', 'Customer', 'Amount', 'Deposit To', 'Memo', 'Invoice No.',
];

export const XERO_INVOICE_COLUMNS = [
  'ContactName', 'InvoiceNumber', 'Reference', 'InvoiceDate', 'DueDate', 'Description', 'Quantity',
  'UnitAmount', 'AccountCode', 'TaxType', 'Discount', 'DiscountAccountCode', 'Status', 'LineAmount',
];

export const XERO_PAYMENT_COLUMNS = ['Date', 'Amount', 'Payee', 'Description', 'Reference'];

export const PAYROLL_COLUMNS = [
  'Pay Run', 'Pay Date', 'Period Start', 'Period End', 'Employee', 'Gross Pay', 'CPP', 'CPP2', 'EI',
  'Federal Tax', 'Alberta Tax', 'Net Pay', 'Employer CPP', 'Employer CPP2', 'Employer EI',
];

const GST_RATE = 0.05;
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const money2 = (value) => round2(value).toFixed(2);
const listOf = (value) => (Array.isArray(value) ? value : []);

const cleanText = (value) => String(value == null ? '' : value).trim();
const dayOf = (value) => {
  const text = cleanText(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : '';
};
const isRealDay = (text) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === text;
};

/* An optional date range for the export. A blank from or to stays open. */
export function cleanExportRange(fromRaw, toRaw) {
  const from = cleanText(fromRaw);
  const to = cleanText(toRaw);
  if (from && !isRealDay(from)) return { error: 'The start date must be a real date in YYYY-MM-DD form.' };
  if (to && !isRealDay(to)) return { error: 'The end date must be a real date in YYYY-MM-DD form.' };
  if (from && to && from > to) return { error: 'The start date must be on or before the end date.' };
  return { from, to };
}

export const csvCell = (value) => {
  const raw = value == null ? '' : String(value);
  return /[",\r\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
};

const csvFile = (columns, rows) => [
  columns.map(csvCell).join(','),
  ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(',')),
].join('\r\n') + '\r\n';

/* The invoice total follows the books: a stored total wins, otherwise the
   pre-tax amount plus 5% GST. Net and tax always add up to the total. */
export function invoiceMoney(inv) {
  const rawAmount = inv && inv.amount;
  const rawTotal = inv && inv.total;
  const amount = Number(rawAmount);
  const total = Number(rawTotal);
  const hasAmount = rawAmount !== '' && rawAmount != null && Number.isFinite(amount) && amount >= 0;
  const hasTotal = Number.isFinite(total) && total > 0;
  if (hasAmount && hasTotal && total + 0.005 >= amount) {
    const net = round2(amount);
    const gross = round2(total);
    return { net, tax: round2(gross - net), gross };
  }
  if (hasTotal && !hasAmount) {
    const gross = round2(total);
    const net = round2(gross / (1 + GST_RATE));
    return { net, tax: round2(gross - net), gross };
  }
  if (hasAmount) {
    const net = round2(amount);
    const rawGst = inv && inv.gst;
    const tax = rawGst !== '' && rawGst != null && Number.isFinite(Number(rawGst)) ? round2(rawGst) : round2(net * GST_RATE);
    return { net, tax, gross: round2(net + tax) };
  }
  return { net: 0, tax: 0, gross: 0 };
}

/* Customer receipts for one invoice, following the accounting ledger: the
   payment on signing first, then payments recorded one by one, or the paid or
   escrow amount. Rows carry the date the money was received. */
export function invoiceReceipts(inv, invoiceNumber, customer) {
  if (!inv || typeof inv !== 'object') return [];
  const { gross } = invoiceMoney(inv);
  const recorded = Number(inv.amountPaid);
  const amountPaid = Number.isFinite(recorded) && recorded > 0 ? recorded : 0;
  const deposit = inv.depositPaidAt ? round2(Math.min(gross, Number(inv.depositAmountPaid) || 0)) : 0;
  const part = Array.isArray(inv.payments)
    ? round2(inv.payments.reduce((sum, payment) => sum + (Number(payment && payment.amount) || 0), 0))
    : 0;
  const paid = String(inv.status) === 'paid'
    ? round2(Math.min(gross, amountPaid > 0 ? amountPaid : gross))
    : round2(Math.min(gross, Math.max(amountPaid, deposit + part)));
  const baseDate = dayOf(inv.issued || inv.issuedAt || inv.date || inv.createdAt || inv.paidAt);
  const baseMethod = cleanText(inv.method || inv.escrowMethod || inv.depositMethod) || 'card';
  const rows = [];
  if (deposit > 0.005) {
    rows.push({
      date: dayOf(inv.depositPaidAt || baseDate),
      amount: deposit,
      method: cleanText(inv.depositMethod) || baseMethod,
      note: 'Payment on signing',
      invoiceNumber,
      customer,
    });
  }
  let rest = round2(Math.max(0, paid - deposit));
  if (rest > 0.005) {
    if (String(inv.status) === 'paid') {
      rows.push({
        date: dayOf(inv.escrowReleasedAt || inv.paidAt || inv.escrowPaidAt || baseDate),
        amount: rest,
        method: baseMethod,
        note: inv.escrowReleasedAt ? 'Payment released from escrow' : 'Payment',
        invoiceNumber,
        customer,
      });
    } else if (String(inv.status) === 'escrow') {
      rows.push({
        date: dayOf(inv.escrowPaidAt || inv.paidAt || baseDate),
        amount: rest,
        method: cleanText(inv.method || inv.escrowMethod) || 'card',
        note: 'Paid into escrow',
        invoiceNumber,
        customer,
      });
    } else if (Array.isArray(inv.payments) && inv.payments.length) {
      inv.payments.forEach((payment) => {
        const amount = round2(Math.min(rest, Number(payment && payment.amount) || 0));
        if (amount > 0.005) {
          rows.push({
            date: dayOf((payment && payment.at) || inv.paidAt || baseDate),
            amount,
            method: cleanText(payment && payment.method) || baseMethod,
            note: 'Payment',
            invoiceNumber,
            customer,
          });
          rest = round2(rest - amount);
        }
      });
      if (rest > 0.005) {
        rows.push({
          date: dayOf(inv.paidAt || baseDate),
          amount: rest,
          method: baseMethod,
          note: 'Payment received',
          invoiceNumber,
          customer,
        });
      }
    } else {
      rows.push({
        date: dayOf(inv.paidAt || inv.escrowPaidAt || baseDate),
        amount: rest,
        method: baseMethod,
        note: 'Payment received',
        invoiceNumber,
        customer,
      });
    }
  }
  return rows.filter((row) => row.amount > 0.005);
}

export const paymentMethodLabel = (raw) => {
  const key = cleanText(raw).toLowerCase();
  if (!key) return 'Bank Transfer';
  const known = {
    card: 'Credit Card',
    credit: 'Credit Card',
    'credit card': 'Credit Card',
    stripe: 'Credit Card',
    debit: 'Credit Card',
    etransfer: 'Bank Transfer',
    'e-transfer': 'Bank Transfer',
    interac: 'Bank Transfer',
    'bank transfer': 'Bank Transfer',
    bank: 'Bank Transfer',
    escrow: 'Bank Transfer',
    cash: 'Cash',
    cheque: 'Cheque',
    check: 'Cheque',
  };
  return known[key] || key.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

/* Build the three CSV files, the README and the counts for one system. */
export function buildAccountingExport({ workspace, system, from: fromRaw = '', to: toRaw = '', who = null, at = new Date().toISOString() } = {}) {
  const key = cleanText(system).toLowerCase();
  const systemLabel = ACCOUNTING_SYSTEMS[key];
  if (!systemLabel) return { error: 'Choose QuickBooks Online or Xero for the accounting export.' };
  const range = cleanExportRange(fromRaw, toRaw);
  if (range.error) return { error: range.error };
  const { from, to } = range;
  const inRange = (day) => {
    if (!from && !to) return true;
    if (!day) return false;
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  };
  const source = workspace && typeof workspace === 'object' ? workspace : {};
  const jobs = listOf(source.roofing && source.roofing.workOrders);
  const jobById = new Map(jobs.filter((job) => job && job.id).map((job) => [String(job.id), job]));
  const customerByName = new Map();
  listOf(source.customers).forEach((customer) => {
    if (!customer || !customer.name) return;
    const name = cleanText(customer.name).toLowerCase();
    if (name && !customerByName.has(name)) customerByName.set(name, customer);
  });

  const invoiceRows = [];
  const receipts = [];
  listOf(source.invoices).forEach((inv) => {
    if (!inv || typeof inv !== 'object') return;
    const job = (inv.woId && jobById.get(String(inv.woId))) || null;
    const customer = cleanText(inv.customer || (job && job.customer)) || 'Customer';
    const lookup = customerByName.get(customer.toLowerCase());
    const email = cleanText(inv.customerEmail || inv.email
      || (job && (job.customerEmail || job.email)) || (lookup && lookup.email));
    const number = cleanText(inv.number || inv.invoiceNumber || inv.id) || `INV-${invoiceRows.length + 1}`;
    const address = cleanText(inv.address || (job && (job.address || job.jobAddress)));
    const city = cleanText(inv.city || (job && job.city));
    const jobId = cleanText(inv.woId || (job && job.id));
    const description = cleanText(inv.description) || (address ? `Work on ${address}` : 'Work on your property');
    const issued = dayOf(inv.issued || inv.issuedAt || inv.date || inv.createdAt);
    const due = dayOf(inv.due || inv.dueDate) || issued;
    const money = invoiceMoney(inv);
    if (inRange(issued)) {
      invoiceRows.push({
        number, customer, email, address, city, jobId, description, issued, due,
        net: money.net, tax: money.tax, gross: money.gross,
      });
    }
    invoiceReceipts(inv, number, customer).forEach((receipt) => {
      if (inRange(receipt.date)) receipts.push({ ...receipt, address, jobId });
    });
  });

  const payrollRows = [];
  const runIds = new Set();
  listOf(source.payroll && source.payroll.runs)
    .filter((run) => run && run.voided !== true)
    .forEach((run) => {
      const payDate = dayOf(run.payDate || run.periodEnd || run.periodStart);
      if (!inRange(payDate)) return;
      const runLines = listOf(run.lines).filter((line) => line && typeof line === 'object');
      if (!runLines.length) return;
      runIds.add(cleanText(run.id) || payDate || 'PAY');
      runLines.forEach((line) => {
        payrollRows.push({
          runId: cleanText(run.id) || payDate || 'PAY',
          payDate,
          periodStart: dayOf(run.periodStart),
          periodEnd: dayOf(run.periodEnd),
          employee: cleanText(line.name || line.employee) || 'Employee',
          gross: money2(line.gross),
          cpp: money2(line.cpp),
          cpp2: money2(line.cpp2),
          ei: money2(line.ei),
          federalTax: money2(line.federalTax),
          albertaTax: money2(line.albertaTax),
          net: money2(line.net),
          employerCpp: money2(line.employerCpp),
          employerCpp2: money2(line.employerCpp2),
          employerEi: money2(line.employerEi),
        });
      });
    });

  invoiceRows.sort((a, b) => (a.issued || '').localeCompare(b.issued || '') || a.number.localeCompare(b.number));
  receipts.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.invoiceNumber.localeCompare(b.invoiceNumber));
  payrollRows.sort((a, b) => (a.payDate || '').localeCompare(b.payDate || '') || a.runId.localeCompare(b.runId) || a.employee.localeCompare(b.employee));

  let invoiceCsv;
  let paymentCsv;
  if (key === 'quickbooks') {
    invoiceCsv = csvFile(QUICKBOOKS_INVOICE_COLUMNS, invoiceRows.map((row) => ({
      'Invoice No.': row.number,
      Customer: row.customer,
      'Invoice Date': row.issued,
      'Due Date': row.due,
      Terms: '',
      Location: row.city,
      Memo: [row.jobId, row.address].filter(Boolean).join(' · '),
      'Item(Product/Service)': 'Services',
      'Item Description': row.description,
      'Item Quantity': '1',
      'Item Rate': money2(row.net),
      'Item Amount': money2(row.net),
      'Service Date': row.issued,
      Taxable: 'Y',
      'Tax Rate': 'GST',
      'Tax Amount': money2(row.tax),
      'Discount Percent': '',
      'Discount Amount': '',
      'Discount Account': '',
      Shipping: '',
      'Shipping Account': '',
      'Shipping Tracking Number': '',
      'Shipping Date': '',
      'Shipping Method': '',
      Deposit: '',
      'Customer Email': row.email,
    })));
    paymentCsv = csvFile(QUICKBOOKS_PAYMENT_COLUMNS, receipts.map((row) => ({
      'Payment Date': row.date,
      'Payment Method': paymentMethodLabel(row.method),
      'Reference Number': row.invoiceNumber,
      Customer: row.customer,
      Amount: money2(row.amount),
      'Deposit To': 'Undeposited Funds',
      Memo: [`Invoice ${row.invoiceNumber}`, row.note, row.address].filter(Boolean).join(' · '),
      'Invoice No.': row.invoiceNumber,
    })));
  } else {
    invoiceCsv = csvFile(XERO_INVOICE_COLUMNS, invoiceRows.map((row) => ({
      ContactName: row.customer,
      InvoiceNumber: row.number,
      Reference: [row.jobId, row.address].filter(Boolean).join(' · '),
      InvoiceDate: row.issued,
      DueDate: row.due,
      Description: row.description,
      Quantity: '1',
      UnitAmount: money2(row.net),
      AccountCode: '200',
      TaxType: 'GSTON',
      Discount: '',
      DiscountAccountCode: '',
      Status: 'AUTHORISED',
      LineAmount: money2(row.net),
    })));
    paymentCsv = csvFile(XERO_PAYMENT_COLUMNS, receipts.map((row) => ({
      Date: row.date,
      Amount: money2(row.amount),
      Payee: row.customer,
      Description: [`Invoice ${row.invoiceNumber}`, row.note, paymentMethodLabel(row.method)].filter(Boolean).join(' · '),
      Reference: row.invoiceNumber,
    })));
  }
  const payrollCsv = csvFile(PAYROLL_COLUMNS, payrollRows.map((row) => ({
    'Pay Run': row.runId,
    'Pay Date': row.payDate,
    'Period Start': row.periodStart,
    'Period End': row.periodEnd,
    Employee: row.employee,
    'Gross Pay': row.gross,
    CPP: row.cpp,
    CPP2: row.cpp2,
    EI: row.ei,
    'Federal Tax': row.federalTax,
    'Alberta Tax': row.albertaTax,
    'Net Pay': row.net,
    'Employer CPP': row.employerCpp,
    'Employer CPP2': row.employerCpp2,
    'Employer EI': row.employerEi,
  })));

  const counts = { invoices: invoiceRows.length, payments: receipts.length, payroll: payrollRows.length, runs: runIds.size };
  const periodLabel = from || to ? `${from || 'the start'} to ${to || 'today'}` : 'All dates';
  const stamp = String(at || new Date().toISOString());
  const day = stamp.slice(0, 10);
  const folder = `tiger-striped-${key}-${day}`;
  const filename = `${folder}.zip`;
  const importSteps = key === 'quickbooks'
    ? [
      '1. Invoices: in QuickBooks Online open Sales, then Invoices, then Import invoices, and choose invoices.csv.',
      '2. Payments: open Sales, then Payments, then Import payments, and choose payments.csv. Payments are assigned to Undeposited Funds.',
      '3. Payroll: payroll.csv is a payroll register by pay run and employee. Enter it in QuickBooks Payroll or give it to your bookkeeper.',
      'The invoice file uses one Services item per invoice, the GST tax rate and the customer email. Check the item, tax rate, account and payment method names against your own company file before you import.',
    ]
    : [
      '1. Invoices: in Xero open Business, then Invoices, then Import, and choose invoices.csv (sales invoice template).',
      '2. Payments: payments.csv is a bank statement layout (date, amount, payee, description, reference). Import it into your bank account or use it to reconcile the receipts.',
      '3. Payroll: payroll.csv is a payroll register by pay run and employee. Enter it in Xero Payroll or give it to your bookkeeper.',
      'The invoice file assumes account code 200 (Sales) and tax type GSTON. Check those against your own Xero company before you import.',
    ];
  const readme = [
    'Tiger Striped accounting export',
    `Program: ${systemLabel}`,
    `Taken: ${stamp}`,
    `By: ${cleanText(who && who.email) || 'office'}`,
    `Period: ${periodLabel}`,
    '',
    'Files in this zip:',
    `- invoices.csv: ${counts.invoices} invoice${counts.invoices === 1 ? '' : 's'}`,
    `- payments.csv: ${counts.payments} customer payment${counts.payments === 1 ? '' : 's'}`,
    `- payroll.csv: ${counts.payroll} payroll line${counts.payroll === 1 ? '' : 's'} from ${counts.runs} pay run${counts.runs === 1 ? '' : 's'}`,
    '',
    'How to import:',
    ...importSteps,
    '',
    'Notes:',
    '- Amounts are in Canadian dollars. GST is 5%. Invoice amounts are shown before GST; payments are shown with GST included, as the customer paid them.',
    '- Each invoice is one line with a single service item, so the invoice totals match the office books.',
    '- Payroll is a register by pay run and employee. Voided pay runs are left out.',
    '- A date range uses the invoice date, the payment date and the pay day. Records with no date are left out when a date range is set.',
    '- This is a copy. Taking it does not change anything in the office.',
    '',
  ].join('\r\n');

  return {
    system: key,
    systemLabel,
    from,
    to,
    periodLabel,
    folder,
    filename,
    at: stamp,
    counts,
    files: [
      { name: 'README.txt', text: readme },
      { name: 'invoices.csv', text: invoiceCsv },
      { name: 'payments.csv', text: paymentCsv },
      { name: 'payroll.csv', text: payrollCsv },
    ],
  };
}

/* Pack the export files into one zip, one entry at a time. */
export function accountingZipStream(parts, { now = new Date() } = {}) {
  const entries = (async function* () {
    for (const file of listOf(parts && parts.files)) {
      yield { name: `${parts.folder}/${file.name}`, data: file.text };
    }
  })();
  return zipStream(entries, { now });
}
