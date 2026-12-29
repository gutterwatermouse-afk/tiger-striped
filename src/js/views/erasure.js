  // files/js/views/erasure.js
  /* Deletion and erasure: a customer asks the office to erase what is held about
     them. The office erases the person, not the money: a name, an address, a
     phone, a note and a photo go; an invoice that the tax office may ask for stays,
     with no name on it. Every erasure gives a receipt, and the receipt is written
     into the audit trail. */
  var erasureReceipt = null;
  var erasurePreview = null;
  var erasurePick = "";
  var erasureList = null;
  var erasureListAt = 0;
  /* The desk asks the office for the customer list when it opens. Until the
     answer comes the screen says so, and it never works from the copy on the
     device: a customer added on another machine must be on the list. */
  function openErasureDesk() {
    if (get().role !== "admin") return;
    if (Date.now() - erasureListAt < 6e4) return;
    erasureListAt = Date.now();
    if (typeof eraseList !== "function") return;
    eraseList().then((list) => {
      if (!list) return;
      erasureList = list;
      render();
    }).catch(() => null);
  }
  function erasurePage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Deletion & erasure", eyebrow: "Controls", html: `<div class="page-head"><div><h1>${icon("broom")}Deletion &amp; erasure</h1><p class="muted">This desk is for administrators.</p></div></div>
      <div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can erase a customer's details. Ask an administrator for access.</div></div>` };
    }
    const customers = Array.isArray(erasureList) ? erasureList : null;
    const list = customers ? customers.slice(0, 200) : [];
    const receipt = erasureReceipt;
    const preview = erasurePreview;
    const listRows = (rows, render) => (rows && rows.length ? rows.map(render).join("<br>") : "None");
    return {
      title: "Deletion & erasure",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("broom")}Deletion &amp; erasure</h1><div class="lede">A customer can ask the office to erase what is held about them. This is that flow, with a receipt. The person goes; the invoice that the tax office may ask for stays, with no name on it.</div></div>
        <div class="actions"><a class="btn subtle" href="#/audit">${icon("file")}Audit trail</a><a class="btn subtle" href="#/privacy">${icon("lock")}Privacy &amp; account</a></div>
      </div>

      ${receipt ? `<div class="card mt18" id="erase-receipt">
        <div class="card-head"><h3>${icon("check")}Receipt ${esc(receipt.ref)}</h3>${badge("Erased", "ok")}</div>
        <div class="small muted">Taken ${esc(fmtDateTime(receipt.at))} by ${esc(receipt.by)}. Keep this reference: the audit trail holds the same one.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>What</th><th>Result</th></tr></thead><tbody>
          <tr><td>Customer record</td><td>The name, email, phone and address are gone. The record is marked "Erased customer".</td></tr>
          <tr><td>Jobs</td><td>${receipt.erased.jobs ? `${receipt.erased.jobs} job${receipt.erased.jobs === 1 ? "" : "s"}: the customer name, the site address and the notes are gone. The work and the money stay.` : "No job was on file for this customer."}</td></tr>
          <tr><td>Documents</td><td>${receipt.erased.documents ? `${receipt.erased.documents} removed with the person.` : "No document was on file."}</td></tr>
          <tr><td>Photos</td><td>${receipt.erased.photos ? `${receipt.erased.photos} photo file${receipt.erased.photos === 1 ? "" : "s"} removed from the photo store, and links cleared from records.` : "No photo file was on file."}</td></tr>
          <tr><td>Invoices</td><td>${receipt.kept.invoices ? `${receipt.kept.invoices} kept, with no name on them.` : "No invoice was on file."}</td></tr>
        </tbody></table></div>
        <div class="btn-row mt12"><button class="btn ghost" data-action="erase-print">${icon("file")}Print the receipt</button><button class="btn subtle" data-action="erase-clear">${icon("check")}Done</button></div>
      </div>` : ""}

      ${preview ? `<div class="card mt18" id="erase-preview">
        <div class="card-head"><h3>${icon("search")}What will go for ${esc(preview.name || "this customer")}</h3>${badge(`${preview.counts.erase.customers + preview.counts.erase.jobs + preview.counts.erase.documents + preview.counts.erase.photos} records`, "warn")}</div>
        <div class="small muted">Found in the office for ${esc(preview.email)}. Nothing has been erased yet: read the list, then type the email below to carry it out.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>What</th><th>Found</th><th>Result</th></tr></thead><tbody>
          <tr><td>Customer record</td><td>${esc(preview.name || "Customer")} · ${esc(preview.email)}${preview.customer && preview.customer.phone ? ` · ${esc(preview.customer.phone)}` : ""}</td><td>The name, email, phone, address, company, notes and photos go. The record is marked "Erased customer".</td></tr>
          <tr><td>Jobs</td><td>${preview.counts.erase.jobs ? `${preview.counts.erase.jobs} found:<br>${listRows(preview.records.jobs, (job) => esc(`${job.id || "Job"}${job.status ? ` · ${job.status}` : ""}${job.total ? ` · ${money(job.total)}` : ""}`))}` : "No job was on file."}</td><td>${preview.counts.erase.jobs ? "The customer name, site address, notes and photos go. The work and the money stay without a name." : "Nothing to change."}</td></tr>
          <tr><td>Documents</td><td>${preview.counts.erase.documents ? `${preview.counts.erase.documents} found:<br>${listRows(preview.records.documents, (doc) => esc(`${doc.name || "Document"}${doc.id ? ` · ${doc.id}` : ""}`))}` : "No document was on file."}</td><td>${preview.counts.erase.documents ? "Removed with the person." : "Nothing to remove."}</td></tr>
          <tr><td>Invoices</td><td>${preview.counts.keep.invoices ? `${preview.counts.keep.invoices} found and kept:<br>${listRows(preview.records.invoices, (inv) => esc(`${inv.number || inv.id || "Invoice"}${inv.total ? ` · ${money(inv.total)}` : ""}`))}` : "No invoice was on file."}</td><td>${preview.counts.keep.invoices ? "Kept, with no name on them." : "Nothing to keep."}</td></tr>
          <tr><td>Photo files</td><td>${preview.counts.erase.photos ? `${preview.counts.erase.photos} found` : "No photo file was on file."}</td><td>${preview.counts.erase.photos ? "Removed from the photo store, and links cleared from records." : "Nothing to remove."}</td></tr>
        </tbody></table></div>
        <div class="note mt12">This is everything the office found for ${esc(preview.email)}. To erase it, type the email and press Erase this customer.</div>
      </div>` : ""}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("broom")}Erase a customer's details</h3>${customers ? badge(`${customers.length} on file`, "muted") : badge("Reading the list", "muted")}</div>
        <p class="small muted">Pick the customer and press Find every record to see what will go. Then type their email a second time. Nothing is erased until both match, and every erasure is written into the audit trail.</p>
        <div class="grid g2 mt12">
          <label class="field"><span>Customer</span>
            ${customers ? `<select id="erase-pick" class="input">${list.map((c) => `<option value="${esc(c.email)}"${erasurePick === c.email.toLowerCase() ? " selected" : ""}>${esc(c.name || "Customer")} · ${esc(c.email)}</option>`).join("") || '<option value="">No customers on file</option>'}</select>` : '<select id="erase-pick" class="input" disabled><option value="">Reading the customer list from the office…</option></select>'}
          </label>
          <label class="field"><span>Type the email again</span>
            <input id="erase-confirm" class="input" type="email" autocomplete="off" placeholder="name@example.com" />
          </label>
        </div>
        <div class="btn-row mt12"><button class="btn subtle" data-action="erase-find">${icon("search")}Find every record</button><button class="btn danger block" data-action="erase-submit">${icon("broom")}Erase this customer</button></div>
        <div class="tiny dim mt10">What goes: the name, email, phone, address, company, notes and photos. What stays: the job history, the amounts and the invoices, with no name on them. If the law needs a record kept, this is how it is kept.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this flow does not do</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It does not close a staff seat</b><div class="small muted">A person who left the company is removed on <a href="#/access-review">Access review</a>, which ends their sign-in.</div></div></div>
          <div class="setup-row"><div><b>It does not touch a backup</b><div class="small muted">An hourly or daily copy still holds the record until it ages out. Say so in the receipt if a customer asks.</div></div></div>
          <div class="setup-row"><div><b>It cannot be undone</b><div class="small muted">There is no undo. The audit trail keeps the reference and the counts, not the erased details.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlers29 = {
    "erase-find": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can open a deletion request.", "warn");
      const pick = String(document.getElementById("erase-pick")?.value || "").trim().toLowerCase();
      if (!pick) return toast("Pick a customer", "Choose the customer whose records are to be checked.", "warn");
      let out = null;
      try {
        out = typeof erasePreview === "function" ? await erasePreview(pick) : { ok: false, error: "The office did not answer." };
      } catch (err) {
        return toast("Nothing was found", "The office could not be reached. Try again when you are online.", "warn");
      }
      if (!out || !out.ok) return toast("Nothing was found", out?.error || "The customer could not be read.", "warn");
      erasurePreview = out;
      erasurePick = pick;
      render();
      const gone = out.counts.erase.jobs + out.counts.erase.documents + out.counts.erase.photos;
      toast("Records found", `${out.name || pick}: ${gone} record${gone === 1 ? "" : "s"} and photo file${out.counts.erase.photos === 1 ? "" : "s"} will go, and ${out.counts.keep.invoices} invoice${out.counts.keep.invoices === 1 ? "" : "s"} will stay without a name. Nothing is erased yet.`, "info");
    },
    "erase-submit": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can erase a customer.", "warn");
      const pick = String(document.getElementById("erase-pick")?.value || "").trim().toLowerCase();
      const typed = String(document.getElementById("erase-confirm")?.value || "").trim().toLowerCase();
      if (!pick) return toast("Pick a customer", "Choose the customer whose details are to be erased.", "warn");
      if (typed !== pick) return toast("The email does not match", "Type the customer's email exactly, then press the button again. Nothing was erased.", "warn");
      if (typeof confirm === "function" && !confirm(`Erase the details held about ${pick}? This cannot be undone.`)) return;
      let out = null;
      try {
        const res = await fetch("/api/erase", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: pick, confirm: typed }),
        });
        out = await res.json().catch(() => null);
        if (res.status !== 200 || !out?.ok) return toast("Nothing was erased", out?.error || `The office answered ${res.status}.`, "warn");
      } catch (err) {
        return toast("Nothing was erased", "The office could not be reached. Try again when you are online.", "warn");
      }
      erasureReceipt = out;
      erasurePreview = null;
      erasurePick = "";
      erasureList = null;
      erasureListAt = 0;
      /* The receipt is drawn at once, before the office is read again: the person
         sees what was erased even if the read that follows is slow. */
      render();
      if (typeof syncWorkspace === "function") await syncWorkspace();
      render();
      if (typeof openErasureDesk === "function") openErasureDesk();
      toast("The details are erased", `Receipt ${out.ref}. ${out.erased.jobs} job${out.erased.jobs === 1 ? "" : "s"}, ${out.erased.documents} document${out.erased.documents === 1 ? "" : "s"} and ${out.erased.photos || 0} photo file${out.erased.photos === 1 ? "" : "s"} went with them; ${out.kept.invoices} invoice${out.kept.invoices === 1 ? "" : "s"} stayed without a name.`, "ok");
    },
    "erase-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "erase-clear": () => {
      erasureReceipt = null;
      erasurePreview = null;
      erasurePick = "";
      render();
    }
  };
  /* Changing the picked customer keeps that pick across a redraw and clears an
     old preview, so the list on screen always belongs to the customer shown. */
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (!el || el.id !== "erase-pick") return;
    const value = String(el.value || "").trim().toLowerCase();
    erasurePick = value;
    if (erasurePreview && String(erasurePreview.email || "").toLowerCase() !== value) {
      erasurePreview = null;
      render();
    }
  });
