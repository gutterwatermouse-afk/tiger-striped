// The office data model, shared by the local Node server and the deployed Worker.
// A store is whatever key/value blob backend it is given: a JSON file on a laptop,
// an R2 object in the cloud. Reads and writes are serialised so two requests can
// never interleave a read-modify-write.
const FIELDS = {
  rev: 0,
  updatedAt: null,
  updatedBy: null,
  workspace: null,
  shares: {},
  /* Jobber connection: sealed tokens, last sync summary and a short log. */
  jobber: {},
  sessions: {},
  users: {},
  applications: [],
  outbox: [],
  events: [],
  /* The save that last changed each part of the office record, so an old copy
     cannot be put back over a newer one. */
  parts: {},
  /* How many records each list holds, written by every save. A phone opening
     the office without its big lists is told these numbers, so it reads no rows. */
  rowCounts: {},
  /* The ids of every row, list by list, written by every save. A request takes
     the names from here instead of listing the row folder, which is one of the
     storage calls the host counts. */
  rowIndex: null,
  /* The rows each of the last sixty-four saves changed. A save reads this to
     tell "this row changed since your copy" from "nobody touched it", so no
     snapshot of every row is written for each save. */
  rowLog: [],
  /* The name of each invoice the office holds, and the row it was saved under,
     so the office can refuse a second phone posting the same invoice. Null until
     the first save that needs it builds the names from the invoices on file. */
  invoicePosts: null,
  /* The pay period of each live pay run the office holds, and the row it was
     saved under, so the office can refuse a second phone saving the same pay
     period. Null until the first save that needs it builds the names from the
     pay runs on file. */
  payRunPosts: null,
  /* The name and email of each payroll person the office holds, and the row it
     was saved under, so the office can refuse a second phone adding the same
     person. Null until the first save that needs it builds the names from the
     payroll people on file. */
  employeePosts: null,
  /* The email address of each customer the office holds, and the row it was
     saved under, so the office can refuse a second phone adding the same
     customer. Null until the first save that needs it builds the names from
     the customers on file. */
  customerPosts: null,
  /* The email address of each contractor the office holds, and the row it was
     saved under, so the office can refuse a second phone adding the same
     contractor. Null until the first save that needs it builds the names from
     the contractors on file. */
  contractorPosts: null,
  /* The person and subject of each message thread the office holds, and the row
     it was saved under, so the office can refuse a second phone starting the
     same conversation. Null until the first save that needs it builds the names
     from the threads on file. */
  threadPosts: null,
  /* The job and kind of each review the office holds, and the row it was saved
     under, so the office can refuse a second phone saving the same review. Null
     until the first save that needs it builds the names from the reviews on
     file. */
  reviewPosts: null,
  /* The job and name of each document the office holds, and the row it was
     saved under, so the office can refuse a second phone filing the same
     document. Null until the first save that needs it builds the names from the
     documents on file. */
  documentPosts: null,
  /* The words, link and audience of each named alert the office holds, and the
     row it was saved under, so the office can refuse a second phone raising the
     same notice. Null until the first save that needs it builds the names from
     the alerts on file. */
  alertPosts: null,
  /* The reference and words of each audit line the office holds, and the row it
     was saved under, so the office can refuse a second phone recording the same
     line under the same reference. Null until the first save that needs it
     builds the names from the audit lines on file. */
  auditPosts: null,
  /* The estimate, quote request or sale room each job the office holds was
     started from, and the row it was saved under, so the office can refuse a
     second phone starting the same job. Null until the first save that needs
     it builds the names from the jobs on file. */
  jobPosts: null,
  /* The quote request each estimate the office holds was started from, and the
     row it was saved under, so the office can refuse a second phone pricing the
     same request. Null until the first save that needs it builds the names from
     the estimates on file. */
  estimatePosts: null,
  /* The estimate each roofing quote the office holds belongs to, and the row it
     was saved under, so the office can refuse a second phone turning the same
     estimate into a quote. Null until the first save that needs it builds the
     names from the quotes on file. */
  quotePosts: null,
  /* The job and supplier of each purchase order the office holds, and the row
     it was saved under, so the office can refuse a second phone raising the
     same supplier order. Null until the first save that needs it builds the
     names from the orders on file. */
  poPosts: null,
  /* The invoice each live escrow record the office holds belongs to, and the
     row it was saved under, so the office can refuse a second phone opening
     escrow for the same invoice. Null until the first save that needs it
     builds the names from the escrow rows on file. */
  escrowPosts: null,
  /* Wrong passwords counted per address, and sign-ins waiting for their second
     step. Neither holds a password. */
  loginAttempts: {},
  pendingLogins: {},
  /* Ad tracking counts and rate windows: kept beside the workspace so a phone
     saving its copy cannot change them. */
  adTrack: { rate: {}, seen: {} },
  /* Stripe sessions already checked for the advertising tier, so one payment
     cannot turn on a second account. */
  adTierChecks: {},
  /* Per-account page data: assistant memory, drafts, map view and bid costs.
     Kept beside the workspace, keyed by the signed-in account's email. */
  accountData: {},
};

const blank = () => JSON.parse(JSON.stringify(FIELDS));

function normalise(doc) {
  const base = blank();
  if (!doc || typeof doc !== 'object') return base;
  for (const key of Object.keys(base)) if (doc[key] === undefined) doc[key] = base[key];
  return doc;
}

export function createStore(io) {
  let queue = Promise.resolve();
  const run = (fn) => {
    const next = queue.then(fn, fn);
    queue = next.then(
      () => {},
      () => {},
    );
    return next;
  };
  const load = async () => normalise(await io.load());
  /* A save from one copy of the app can land while another copy is saving the
     same record. The cloud bucket refuses a save that is built on an older copy
     (`io.save` marks that refusal with `conflict`), and the shape of the record
     is handled here again on the fresh copy: the last writer never wipes out the
     one before it, and nobody is told "try again". This is what makes a morning
     of sign-ins safe: thirty people arriving at once add thirty sessions, not
     eight and a lost record. */
  /* `options` travels to the storage with the save. A save that has already
     counted its own record write in the counts it folds into that write passes
     `{ count: false }`, so the same write is not counted twice. */
  const update = (fn, options = {}) =>
    run(async () => {
      let last = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const doc = await load();
        // fn may hash a password before it writes the record, so it is awaited:
        // saving first would store the change without that record in it.
        const out = await fn(doc);
        try {
          await io.save(doc, options);
          return out;
        } catch (err) {
          if (!err || !err.conflict) throw err;
          last = err;
          // A short, growing wait, so two copies do not collide again at once.
          await new Promise((resolve) => setTimeout(resolve, 10 + Math.floor(Math.random() * 30) * (attempt + 1)));
        }
      }
      throw last || new Error('The office record stayed busy.');
    });
  return { read: () => run(load), update };
}
