// Find every record the office holds about one customer.
//
// A deletion request starts here: the same lookup serves the "what will go"
// preview and the erasure itself, so the list the office shows is the list it
// acts on. The person and the place go; the work, the amounts and the invoices
// stay with no name on them.

const listOf = (value) => (Array.isArray(value) ? value : []);
const norm = (value) => String(value == null ? '' : value).trim().toLowerCase();

const PHOTO_REF = /\/api\/photo\/(p-[a-f0-9]{24}\.[a-z0-9]+)/gi;

/* Every picture file key linked from a value, at any depth. */
export const photoKeysIn = (value, into = new Set()) => {
  if (typeof value === 'string') {
    PHOTO_REF.lastIndex = 0;
    let match = PHOTO_REF.exec(value);
    while (match) {
      into.add(String(match[1]).toLowerCase());
      match = PHOTO_REF.exec(value);
    }
  } else if (Array.isArray(value)) {
    for (const one of value) photoKeysIn(one, into);
  } else if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) photoKeysIn(value[key], into);
  }
  return into;
};

export function findCustomerRecords(workspace, email) {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  const want = norm(email);
  if (!want) return { found: false, email: want };

  const customer = listOf(ws.customers).find((c) => c && norm(c.email) === want);
  if (!customer) return { found: false, email: want };

  const name = String(customer.name || '');
  const emails = [...new Set([want, norm(customer.email), norm(customer.email2)].filter(Boolean))];

  const jobs = listOf(roof.workOrders).filter((job) => {
    if (!job) return false;
    if (customer.id && String(job.customerId || '') === String(customer.id)) return true;
    if (job.customerEmail && emails.includes(norm(job.customerEmail))) return true;
    return name.length > 1 && norm(job.customer) === norm(name);
  });
  const jobIds = new Set(jobs.map((job) => String(job.id || '')).filter(Boolean));

  /* Documents can sit on the top-level list or under roofing, from older saves.
     Read both so a copy of a document does not escape the erasure. */
  const documents = [];
  const seenDocs = new Set();
  for (const source of [listOf(ws.documents), listOf(roof.documents)]) {
    for (const doc of source) {
      if (!doc) continue;
      const id = String(doc.id || '');
      const groupKey = id || JSON.stringify(doc);
      if (seenDocs.has(groupKey)) continue;
      const byEmail = doc.customerEmail && emails.includes(norm(doc.customerEmail));
      const byJob = doc.jobId && jobIds.has(String(doc.jobId));
      const byCustomer = customer.id && doc.customerId && String(doc.customerId) === String(customer.id);
      if (byEmail || byJob || byCustomer) {
        seenDocs.add(groupKey);
        documents.push(doc);
      }
    }
  }

  const invoices = listOf(ws.invoices).filter((inv) => {
    if (!inv) return false;
    const byEmail = inv.customerEmail && emails.includes(norm(inv.customerEmail));
    const byJob = inv.jobId && jobIds.has(String(inv.jobId));
    const byCustomer = customer.id && inv.customerId && String(inv.customerId) === String(customer.id);
    return byEmail || byJob || byCustomer;
  });

  const linked = new Set();
  photoKeysIn(customer, linked);
  for (const job of jobs) photoKeysIn(job, linked);
  for (const doc of documents) photoKeysIn(doc, linked);
  for (const inv of invoices) photoKeysIn(inv, linked);

  const photos = [...linked];
  return {
    found: true,
    email: want,
    customer,
    name,
    emails,
    jobs,
    documents,
    invoices,
    photos,
    counts: {
      customers: 1,
      jobs: jobs.length,
      documents: documents.length,
      invoices: invoices.length,
      photos: photos.length,
    },
  };
}
