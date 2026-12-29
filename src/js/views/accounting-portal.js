  // files/js/views/accounting-portal.js
  var FLOW = [
    { icon: "camera", title: "Upload it once", body: "Snap a receipt, drop a supplier invoice, or let the app issue the invoice itself. One file, one place, no envelope on the truck seat." },
    { icon: "file", title: "It saves itself", body: "The file is stored with the customer, the job and its type \u2014 invoice, receipt, contract, permit, supplier bill or photo set." },
    { icon: "archive", title: "It files itself", body: "The file room sorts by customer last name, A to Z, and newest document first for each customer. Nothing waits in a downloads folder for somebody to rename it." },
    { icon: "bill", title: "The books post it", body: "Revenue, GST, receivables, job cost and contractor labour land in double-entry books that balance to the cent." }
  ];
  var MAP = [
    { doc: "Customer invoice", lands: "Documents & invoices, filed against the work order", books: "Revenue by trade \xB7 GST collected \xB7 accounts receivable" },
    { doc: "Customer payment", lands: "A receipt written the moment the invoice is paid", books: "Cash in \xB7 GST cleared \xB7 receivable closed" },
    { doc: "Contractor payout", lands: "Payment record in the job file", books: "Job labour cost \xB7 cash out" },
    { doc: "Signed contract, permit or daily note", lands: "Job folder on the work order", books: "Year-end workpapers, already sorted" },
    { doc: "Supplier bill or receipt you upload", lands: "Office uploads, tagged to the job", books: "Input tax credit and material cost, ready for the return" },
    { doc: "Material takeoff and work order", lands: "Created with the job, never retyped", books: "Materials and margin on the job from day one" }
  ];
  var AGENDA = [
    ["Cash and committed costs", "What is in the bank, what is owed, and what is already promised to crews and suppliers."],
    ["Receivables", "Every open invoice by age, and which one needs a phone call this week."],
    ["GST position", "Collected, input tax credits, and the exact amount that is the government's money."],
    ["Margins by job", "Revenue, materials and labour per job \u2014 including the thinnest one."],
    ["Actions for the week", "Three plain decisions, each written into the action list with a name on it."]
  ];
  var BEFORE = [
    "Receipts in the truck, sorted at month end",
    "Invoices rebuilt in a spreadsheet",
    "GST guessed until the accountant asks",
    "Job profit answered weeks later",
    "A shoebox handed over once a year"
  ];
  var AFTER = [
    "Every invoice, receipt and contract saved as it happens",
    "Files sorted by customer and job, newest first",
    "GST known to the dollar, every day",
    "Job margin visible before the week ends",
    "The week closed in a short weekly conversation"
  ];
  var restricted = () => ({
    title: "Accounting portal",
    eyebrow: "Tiger Striped",
    html: `<div class="page-head"><div><h1>The accounting portal</h1><div class="lede">How the books changed \u2014 automatic filing, weekly reviews and bookkeeping that fits in a conversation.</div></div></div>
    <div class="card"><div class="card-head"><h3>Administrator only</h3><div class="right">${badge("Restricted", "muted")}</div></div>
    <div class="small muted">The books, the margins and the GST position are open to the administrator only. Sign in with the administrator account to read the accounting portal.</div>
    <div class="btn-row mt14"><a class="btn subtle" href="#/roofing">Back to the portal</a></div></div>`
  });
  function accountingPortal() {
    const s2 = get();
    if (s2.role !== "admin") return restricted();
    const pl = profitAndLoss();
    const gst = gstSummary();
    const ar = receivables();
    const tb = trialBalance();
    const bs = balanceSheet();
    const cash = (bs.assets.find((a) => a.code === "1000") || {}).amount || 0;
    const docs = s2.roofing.documents || [];
    const uploads = docs.filter((d) => d.kind === "upload");
    const invoices = s2.invoices || [];
    const meetings = s2.accounting && s2.accounting.meetings || [];
    const latest = meetings[0];
    const nextWeekly = s2.accounting && s2.accounting.nextWeekly;
    const billed = invoices.length;
    const paid = invoices.filter((i) => i.status === "paid").length;
    /* The office adds up every invoice it holds, so these are exact on a phone
       that has read only a page of them. */
    const officeSumsNow = typeof officeInvoiceSums === "function" ? officeInvoiceSums() : null;
    /* The office adds up the owed money by age, so these four buckets cover every
       invoice and not the page this device holds. */
    const officeAgeNow = typeof officeAgingSums === "function" ? officeAgingSums() : null;
    const officeAr = {
      total: officeSumsNow ? officeSumsNow.outstanding : ar.total,
      count: officeSumsNow ? officeSumsNow.unpaidCount : ar.rows.length,
      issued: officeSumsNow ? officeSumsNow.count : billed,
      paid: officeSumsNow ? officeSumsNow.paidCount : paid,
    };
    const filed = docs.length;
    const actions = (s2.accounting && s2.accounting.actionItems || []).length;
    const holdback = (typeof holdbackRegister === "function" ? holdbackRegister() : []).reduce((n4, j) => n4 + (Number(j.holdback) || 0), 0);
    const bankBalance = round2(Number(s2.store?.funds) || 0);
    const recDiff = round2(bankBalance - cash);
    const salesBooks = salesStaffBooks();
    const salesCommission = salesBooks.reduce((n4, r) => n4 + (Number(r.grossCommission) || 0), 0);
    const salesDue = salesBooks.reduce((n4, r) => n4 + (Number(r.due) || 0), 0);
    const salesExpenses = salesBooks.reduce((n4, r) => n4 + (Number(r.expenses) || 0), 0);
    const salesCra = salesBooks.reduce((n4, r) => n4 + (Number(r.cra) || 0), 0);
    return {
      title: "Accounting portal",
      eyebrow: "Tiger Striped",
      html: `
      <div class="acct-hero">
        <div class="flex wrap gap8 mb12">${badge("Accounting, changed", "tiger")}${badge("Double-entry books", "viking")}${badge(tb.balanced ? "Balanced to the cent" : "Needs a look", tb.balanced ? "ok" : "bad")}</div>
        <h1>Bookkeeping got very easy.</h1>
        <p class="acct-lede">Upload it once and the app does the rest: it saves the file, puts it in the right folder against the right job, and posts the money the app issues \u2014 invoices, receipts, payouts \u2014 to real double-entry books. Then, once a week, an AI accountant opens those books with you and closes the week.</p>
        <div class="acct-stats">
          <div class="acct-stat"><div class="k">Files saved &amp; filed</div><div class="v num">${filed}</div><div class="s">${filed ? `${uploads.length} upload${uploads.length === 1 ? "" : "s"} \xB7 ${Math.max(0, filed - uploads.length)} written by the app` : "the file room is ready for the first upload"}</div></div>
          <div class="acct-stat"><div class="k">Cash in the bank</div><div class="v num">${money(cash)}</div><div class="s">${Math.abs(recDiff) < 0.01 ? "operating account, reconciled" : `${money(Math.abs(recDiff))} to reconcile`}</div></div>
          <div class="acct-stat"><div class="k">GST kept aside</div><div class="v num">${money(gst.net)}</div><div class="s">collected less input tax credits</div></div>
          <div class="acct-stat"><div class="k">Reviews and check-ins held</div><div class="v num">${meetings.length}</div><div class="s">${nextWeekly ? `next ${new Date(nextWeekly).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Edmonton" })}` : "scheduled from the books"}</div></div>
        </div>
        <div class="btn-row mt18">
          <a class="btn primary" href="#/accounting">${icon("bill")}Open the books</a>
          <button class="btn viking" type="button" data-action="doc-upload-open">${icon("camera")}Upload a file</button>
          <a class="btn ghost" href="#/roofing-documents">${icon("file")}Documents &amp; invoices</a>
        </div>
      </div>

      <div class="between wrap mt26 mb10">
        <div><h2>From upload to filed, without a shoebox</h2><div class="small muted mt4">One pass, four things happen \u2014 none of them need a spreadsheet.</div></div>
        ${badge("No retyping", "ok")}
      </div>
      <div class="acct-steps">
        ${FLOW.map((f, i) => `<div class="acct-step">
          <div class="flex between"><span class="acct-step-num num">0${i + 1}</span><span class="acct-step-icon">${icon(f.icon)}</span></div>
          <div style="font-weight:650;font-size:18px;margin-top:10px">${esc(f.title)}</div>
          <div class="small muted mt6">${esc(f.body)}</div>
        </div>`).join("")}
      </div>

      <div class="grid g-2-1 mt26">
        <div class="card">
          <div class="card-head"><h3>Where every paper lands</h3><div class="right">${badge("Automatic", "viking")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact acct-map">
            <thead><tr><th>Paper</th><th>Filed to</th><th>What the books do</th></tr></thead>
            <tbody>${MAP.map((r) => `<tr><td data-label="Paper"><b>${esc(r.doc)}</b></td><td data-label="Filed to" class="small muted">${esc(r.lands)}</td><td data-label="What the books do" class="small">${esc(r.books)}</td></tr>`).join("")}</tbody>
          </table></div>
          <div class="tiny dim mt10">${icon("lock")}The file room and the ledger are one system. A file cannot be saved without a job, and a job cannot be invoiced without posting to the books.</div>
        </div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>The books right now</h3><div class="right">${badge(tb.balanced ? "Balanced" : "Out", tb.balanced ? "ok" : "bad")}</div></div>
            ${stat({ k: "Revenue", v: money(pl.rev), s: pl.rev ? `${pct(pl.grossPct)} gross margin` : "nothing billed yet" })}
            <div class="mt10">${stat({ k: "Net income", v: money(pl.net), s: pl.rev ? `${pct(pl.netPct)} after commission and office` : "costs only so far" })}</div>
            <div class="mt10">${stat({ k: "Receivables", v: money(officeAr.total), s: `${officeAr.count} open invoice${officeAr.count === 1 ? "" : "s"}` })}</div>
            ${officeAgeNow ? `<div class="owner-aging mt10">
              <div><div class="tiny dim">0\u201330 days</div><div class="num" style="font-weight:650">${money(officeAgeNow.current)}</div></div>
              <div><div class="tiny dim">31\u201360 days</div><div class="num" style="font-weight:650;color:${officeAgeNow.days31 ? "var(--warn)" : "inherit"}">${money(officeAgeNow.days31)}</div></div>
              <div><div class="tiny dim">61\u201390 days</div><div class="num" style="font-weight:650;color:${officeAgeNow.days61 ? "var(--bad)" : "inherit"}">${money(officeAgeNow.days61)}</div></div>
              <div><div class="tiny dim">90+ days</div><div class="num" style="font-weight:650;color:${officeAgeNow.days90 ? "var(--bad)" : "inherit"}">${money(officeAgeNow.days90)}</div></div>
            </div>` : ""}
            <div class="mt10">${stat({ k: "Invoices issued", v: String(officeAr.issued), s: `${officeAr.paid} paid \xB7 ${docs.filter((d) => d.kind === "invoice").length} invoice files in the room` })}</div>
            <div class="tiny dim mt10">Estimated customer holdback on completed jobs: ${money(holdback)} \u2014 released 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete.</div>
            <a class="btn subtle sm mt12" href="#/accounting">${icon("chart")}Open the ledger, P&amp;L and GST</a>
          </div>
          <div class="card">
            <div class="card-head"><h3>Sales staff books</h3><div class="right">${badge(`${salesBooks.length} associates`, "viking")}</div></div>
            <div class="small muted">The den feeds these figures: commission earned, expenses, subcontractor payments and each associate\u2019s CRA set-aside.</div>
            <div class="mt10">${stat({ k: "Commission earned", v: money(salesCommission), s: "8% of sold work" })}</div>
            <div class="mt10">${stat({ k: "Expenses logged", v: money(salesExpenses), s: "Tiger-paid and personal" })}</div>
            <div class="mt10">${stat({ k: "Commission due", v: money(salesDue), s: "owed to associates on invoiced jobs" })}</div>
            <div class="tiny dim mt8">Commission on sold work is shown here; only invoiced commission sits in 2300 until it is paid.</div>
            <div class="tiny dim mt6">CRA set-aside across the team: ${money(salesCra)} \u2014 the associates\u2019 own estimate, not a company liability.</div>
            <a class="btn subtle sm mt12" href="#/sales-den">${icon("star")}Open the sales associates den</a>
            <details class="fold mt12">
              <summary>All ${salesBooks.length} associates</summary>
              <div class="tbl-wrap mt8"><table class="tbl compact">
                <thead><tr><th>Associate</th><th class="r">Commission</th><th class="r">Expenses</th><th class="r">Due</th><th class="r">CRA</th></tr></thead>
                <tbody>${salesBooks.slice().sort((a, b) => b.grossCommission - a.grossCommission).map((r) => `<tr>
                  <td><a href="#/sales-den/${esc(r.id)}">${esc(r.name)}</a><div class="tiny dim">${esc(r.id)}</div></td>
                  <td class="r num">${money(r.grossCommission)}</td>
                  <td class="r num">${money(r.expenses)}</td>
                  <td class="r num">${money(r.due)}</td>
                  <td class="r num">${money(r.cra)}</td>
                </tr>`).join("")}</tbody>
              </table></div>
            </details>
          </div>
        </div>
      </div>

      <div class="card mt26 acct-weekly">
        <div class="grid g-2-1">
          <div>
            <div class="flex wrap gap8 mb8">${badge("Weekly", "tiger")}${badge("AI accountant", "viking")}${latest ? badge(latest.id, "muted") : badge("First review waiting", "warn")}</div>
            <h2>The week, closed in one conversation</h2>
            <p class="small muted mt8">Every week the AI accountant reads the closed week \u2014 bank, receivables, GST, margins and the thinnest job \u2014 and brings a few clear decisions, not a hundred questions. Each answer is written into the action list, so next week starts from what was agreed.</p>
            ${latest ? `
              <div class="acct-quote mt14">
                <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--viking)">${esc(latest.title)} \xB7 ${new Date(latest.clock || latest.at).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Edmonton" })}</div>
                <div class="small mt6">${esc(latest.opening[0] || "")}</div>
                <div class="small muted mt6">${esc(latest.opening[1] || "")}</div>
                <div class="flex wrap gap8 mt10">${stat({ k: "Revenue", v: money(latest.figures?.rev || 0), s: "on the week" })}${stat({ k: "Cash", v: money(latest.figures?.cash || 0), s: "in the bank" })}${stat({ k: "GST", v: money(latest.figures?.gst || 0), s: "not ours" })}</div>
              </div>
              <div class="btn-row mt12"><a class="btn primary sm" href="#/accounting">${icon("chat")}Open the conversation</a><a class="btn ghost sm" href="#/accounting">${icon("bill")}Hold this week's review</a></div>
            ` : `<div class="note mt14">No review has been held yet. Open the books and hold the first weekly review \u2014 it reads the same ledger this page does.</div>
            <div class="btn-row mt12"><a class="btn primary sm" href="#/accounting">${icon("bill")}Open the books</a></div>`}
          </div>
          <div>
            <div class="tiny" style="letter-spacing:.14em;text-transform:uppercase;color:var(--dim);font-weight:600">On the agenda every week</div>
            <div class="col gap10 mt10">
              ${AGENDA.map(([title, body]) => `<div><div class="small" style="font-weight:620">${esc(title)}</div><div class="tiny muted">${esc(body)}</div></div>`).join("")}
            </div>
            ${actions ? `<div class="tiny dim mt12">${actions} action${actions === 1 ? "" : "s"} logged so far.</div>` : ""}
          </div>
        </div>
      </div>

      <div class="grid g2 mt26">
        <div class="card acct-ba">
          <div class="card-head"><h3>Bookkeeping before</h3><div class="right">${badge("The shoebox", "muted")}</div></div>
          <ul class="acct-list">${BEFORE.map((t) => `<li><span class="acct-mark bad">${icon("x")}</span>${esc(t)}</li>`).join("")}</ul>
          <div class="tiny dim mt10">Hours of sorting, guessing and chasing \u2014 and the numbers are still a month old.</div>
        </div>
        <div class="card acct-ba acct-ba-good">
          <div class="card-head"><h3>Bookkeeping with Tiger Striped</h3><div class="right">${badge("Very easy", "ok")}</div></div>
          <ul class="acct-list">${AFTER.map((t) => `<li><span class="acct-mark ok">${icon("check")}</span>${esc(t)}</li>`).join("")}</ul>
          <div class="tiny dim mt10">The file room, the ledger and the review all read the same records \u2014 so there is only one version of the truth.</div>
        </div>
      </div>

      <div class="card mt26" style="border-color:rgba(255,138,31,.35)">
        <div class="between wrap" style="gap:16px">
          <div style="max-width:640px">
            <h2>What actually changed</h2>
            <p class="small muted mt8">Accounting used to be a monthly reconstruction: gather the paper, rebuild the invoices, guess the tax, then ask the jobs how they did. Now the paperwork is written once, filed where it belongs, and posted as it happens \u2014 so the books are current, the GST is known, and the only regular job left is a short weekly conversation about what to do next.</p>
          </div>
          <div class="btn-row">
            <a class="btn primary" href="#/accounting">${icon("bill")}Read the books</a>
            <button class="btn ghost" type="button" data-action="doc-upload-open">${icon("plus")}File a document</button>
          </div>
        </div>
      </div>
    `
    };
  }

