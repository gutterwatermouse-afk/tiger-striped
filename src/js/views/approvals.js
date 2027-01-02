  // files/js/views/approvals.js
  /* Approvals screen, for administrators: set the rule (an invoice over a
     limit needs the owner's yes) and approve or reject the invoices waiting
     for it. The office holds back an invoice over the limit until it is
     approved at that amount. */
  var approvalAdminState = null;
  var approvalAdminAskedAt = 0;
  /* A note being typed is kept here, so a redraw of the screen behind it (a
     save finishing on another screen) does not clear what the owner typed. */
  var approvalNoteDrafts = {};
  var approvalNotesBound = false;
  var bindApprovalNotes = () => {
    if (approvalNotesBound || typeof document === "undefined") return;
    approvalNotesBound = true;
    document.addEventListener("input", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-approval-note]") : null;
      if (!el) return;
      const id = String(el.getAttribute("data-approval-note") || "");
      if (id) approvalNoteDrafts[id] = String(el.value || "");
    });
  };
  var approvalNoteOf = (id) => {
    const el = document.querySelector(`[data-approval-note="${id}"]`);
    if (el) return String(el.value || "");
    return String(approvalNoteDrafts[id] || "");
  };
  function openApprovals(force) {
    bindApprovalNotes();
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/approvals")) return;
    if (!force && Date.now() - approvalAdminAskedAt < 5e3) return;
    approvalAdminAskedAt = Date.now();
    if (typeof approvalsGet !== "function") return;
    approvalsGet().then((res) => {
      const keyOf = (st) => (st ? JSON.stringify({ rule: st.rule, items: st.items, error: st.error }) : "");
      const before = keyOf(approvalAdminState);
      if (res && res.ok) {
        approvalAdminState = {
          rule: res.rule || { enabled: false, threshold: 5000 },
          items: Array.isArray(res.items) ? res.items : [],
          limits: res.limits || { note: 240 },
          error: ""
        };
      } else if (res) {
        approvalAdminState = {
          ...(approvalAdminState || { rule: { enabled: false, threshold: 5000 }, items: [] }),
          error: res.error || "Could not read the invoice approvals."
        };
      }
      /* Only redraw when the office's answer differs, so a note being typed
         is not cleared by the reply to opening the screen. */
      if (keyOf(approvalAdminState) !== before) render();
    }).catch(() => null);
  }
  var approvalAdminTake = (res) => {
    approvalAdminState = {
      ...(approvalAdminState || {}),
      rule: res.rule || (approvalAdminState && approvalAdminState.rule) || { enabled: false, threshold: 5000 },
      items: Array.isArray(res.items) ? res.items : [],
      error: ""
    };
    render();
  };
  function approvalsPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Approvals", eyebrow: "Controls", html: `<div class="page-head"><div><h1>Approvals</h1><p class="muted">This screen is for administrators.</p></div></div><div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can set the rule or decide an invoice approval.</div></div>` };
    }
    const st = approvalAdminState;
    const rule = st && st.rule ? st.rule : { enabled: false, threshold: 5000 };
    const items = st && Array.isArray(st.items) ? st.items : [];
    const pending = items.filter((one) => one && one.status === "pending");
    const decided = items.filter((one) => one && one.status !== "pending").sort((a, b) => String(b.decidedAt || "").localeCompare(String(a.decidedAt || "")));
    const limitText = money(Number(rule.threshold) || 0);
    const ruleCard = `<div class="card mb18" id="approvals-rule">
      <div class="card-head"><h3>${icon("shield")}Invoice approval rule</h3><div class="right">${rule.enabled ? badge("On", "warn") : badge("Off", "muted")}</div></div>
      <p class="small muted">When the rule is on, a customer invoice whose total including GST is over the limit is held back until an administrator approves that invoice at that amount. The sales team can issue smaller invoices as usual. A change that moves the total over the limit needs a new yes. Invoices already in the office at the same total are left alone.</p>
      <label class="field mt12" for="ap-rule-enabled" style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input id="ap-rule-enabled" type="checkbox" ${rule.enabled ? "checked" : ""} style="width:auto;min-height:0" />
        <span>Invoices over the limit need an administrator's yes</span>
      </label>
      <div class="grid g2 mt10" style="align-items:end">
        <label class="field" style="margin-bottom:0"><span>Limit (total including GST)</span>
          <input id="ap-rule-threshold" class="input" type="number" min="100" max="500000" step="1" value="${esc(String(Math.round(Number(rule.threshold) || 5000)))}" />
        </label>
        <div class="btn-row" style="margin:0"><button class="btn primary" type="button" data-action="approvals-rule-save">${icon("check")}Save rule</button></div>
      </div>
      <div class="tiny dim mt8">Set a limit from $100 to $500,000. Default is $5,000. The rule starts off. Each change writes an audit line.</div>
    </div>`;
    const pendingCard = `<div class="card mb18" id="approvals-pending">
      <div class="card-head"><h3>${icon("clock")}Waiting for the owner's yes</h3><div class="right">${badge(`${pending.length} waiting`, pending.length ? "warn" : "ok")}</div></div>
      ${st && st.error ? `<div class="note warn mb12">${icon("alert")}${esc(st.error)}</div>` : ""}
      ${pending.length ? `<div class="tbl-wrap"><table class="tbl compact stack" id="approvals-pending-list"><thead><tr><th>Invoice</th><th>Customer and job</th><th>Total</th><th>Asked</th><th>Note and decision</th></tr></thead><tbody>
        ${pending.map((one) => `<tr data-approval-id="${esc(one.id)}" data-invoice-id="${esc(one.invoiceId)}">
          <td data-label="Invoice"><b>${esc(one.invoiceId)}</b><div class="tiny dim">${esc(one.id)}</div></td>
          <td data-label="Customer and job" class="small"><b>${esc(one.customer || "Customer")}</b><div class="tiny dim">${esc(one.woId || "")}${one.job ? ` · ${esc(one.job)}` : ""}</div></td>
          <td data-label="Total"><b>${money(Number(one.total) || 0)}</b></td>
          <td data-label="Asked" class="small">${one.requestedAt ? esc(fmtDate(one.requestedAt)) : "—"}<div class="tiny dim">${esc(one.requestedBy || "")}</div></td>
          <td data-label="Note and decision">
            <div class="field" style="margin-bottom:6px"><input class="input" data-approval-note="${esc(one.id)}" maxlength="240" autocomplete="off" placeholder="Note (optional)" aria-label="Note for ${esc(one.invoiceId)}" value="${esc(approvalNoteDrafts[one.id] || "")}" /></div>
            <div class="btn-row" style="margin:0"><button class="btn sm primary" type="button" data-action="approvals-approve" data-id="${esc(one.id)}">${icon("check")}Approve</button><button class="btn sm ghost" type="button" data-action="approvals-reject" data-id="${esc(one.id)}">${icon("x")}Reject</button></div>
          </td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="note">${icon("check")}No invoice is waiting for approval.${rule.enabled ? ` An invoice over ${limitText} will appear here when the office tries to issue it.` : ` The rule is off, so every invoice goes through. Turn it on above to hold invoices over ${limitText}.`}</div>`}
    </div>`;
    const decidedCard = decided.length ? `<div class="card mb18" id="approvals-decided">
      <div class="card-head"><h3>${icon("file")}Decisions</h3><div class="right">${badge(`${decided.length} on file`, "muted")}</div></div>
      <div class="tbl-wrap"><table class="tbl compact stack" id="approvals-decided-list"><thead><tr><th>Invoice</th><th>Customer and job</th><th>Total</th><th>Decision</th><th>By</th></tr></thead><tbody>
        ${decided.slice(0, 40).map((one) => `<tr data-approval-id="${esc(one.id)}" data-status="${esc(one.status)}">
          <td data-label="Invoice"><b>${esc(one.invoiceId)}</b></td>
          <td data-label="Customer and job" class="small"><b>${esc(one.customer || "Customer")}</b><div class="tiny dim">${esc(one.woId || "")}${one.job ? ` · ${esc(one.job)}` : ""}</div></td>
          <td data-label="Total"><b>${money(Number(one.total) || 0)}</b></td>
          <td data-label="Decision">${one.status === "approved" ? badge("Approved", "ok") : badge("Rejected", "bad")}${one.note ? `<div class="tiny dim">${esc(one.note)}</div>` : ""}</td>
          <td data-label="By" class="small">${one.decidedAt ? esc(fmtDate(one.decidedAt)) : "—"}<div class="tiny dim">${esc(one.decidedBy || "")}</div></td>
        </tr>`).join("")}
      </tbody></table></div>
    </div>` : "";
    const howCard = `<div class="card" id="approvals-how">
      <div class="card-head"><h3>${icon("lock")}How approvals work</h3>${badge("Office only", "muted")}</div>
      <div class="setup-list">
        <div class="setup-row"><div><b>Held at the office</b><div class="small muted">The office checks every invoice save. An invoice over the limit without an approval is not kept: the office keeps any older copy, files a request here, and the phone shows "Owner approval needed".</div></div></div>
        <div class="setup-row"><div><b>One yes for one amount</b><div class="small muted">An approval covers that invoice at that total including GST. If the total changes, the invoice waits again for a new yes. Small invoices and older invoices at the same total are not held.</div></div></div>
        <div class="setup-row"><div><b>The owner decides</b><div class="small muted">Only an administrator sets the rule and approves or rejects. The sales team reads the rule and the requests. Every rule change and decision writes an audit line.</div></div></div>
      </div>
    </div>`;
    return {
      title: "Approvals",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("shield")}Approvals</h1><div class="lede">An invoice over your limit needs the owner's yes before the office issues it. Set the rule and decide the invoices that are waiting.</div></div>
        <div class="actions"><button class="btn ghost" type="button" data-action="approvals-refresh">${icon("activity")}Refresh</button><a class="btn subtle" href="#/audit">${icon("file")}Audit trail</a></div>
      </div>
      ${!st ? `<div class="card mb18"><div class="note">The office is reading the approval rule and requests. This takes a second.</div></div>` : ""}
      ${ruleCard}
      ${pendingCard}
      ${decidedCard}
      ${howCard}`
    };
  }
  var handlersApprovals = {
    "approvals-refresh": () => {
      approvalAdminAskedAt = 0;
      openApprovals(true);
    },
    "approvals-rule-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can set the approval rule.", "warn");
      const enabled = Boolean(document.getElementById("ap-rule-enabled") && document.getElementById("ap-rule-enabled").checked);
      const raw = String(document.getElementById("ap-rule-threshold")?.value || "").trim();
      const threshold = Number(raw);
      if (!raw || !Number.isFinite(threshold) || threshold < 100 || threshold > 500000) {
        return toast("Check the limit", "Set a limit from $100 to $500,000.", "warn");
      }
      const res = await approvalRuleSave({ enabled, threshold });
      if (!res.ok) return toast("Rule not saved", res.error, "warn");
      approvalAdminTake(res);
      toast("Approval rule saved", res.changed ? (enabled ? `Invoices over ${money(threshold)} now need an administrator's yes.` : `Invoices over ${money(threshold)} no longer need approval.`) : "No change was needed.", "ok");
    },
    "approvals-approve": async (id) => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can approve an invoice.", "warn");
      const note = approvalNoteOf(id).slice(0, 240);
      const res = await approvalDecide("approve", id, note);
      if (!res.ok) return toast("Not approved", res.error, "warn");
      delete approvalNoteDrafts[id];
      approvalAdminTake(res);
      toast("Invoice approved", `${res.item ? res.item.invoiceId : "The invoice"} can now be issued.`, "ok");
    },
    "approvals-reject": async (id) => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can reject an invoice.", "warn");
      const note = approvalNoteOf(id).slice(0, 240);
      const res = await approvalDecide("reject", id, note);
      if (!res.ok) return toast("Not rejected", res.error, "warn");
      delete approvalNoteDrafts[id];
      approvalAdminTake(res);
      toast("Invoice rejected", `${res.item ? res.item.invoiceId : "The invoice"} stays held.`, "info");
    }
  };
