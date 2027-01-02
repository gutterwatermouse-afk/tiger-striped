  // files/js/stripe-pay.js
  var LINK_SLOTS = [
    { key: "bid-standard", label: "Standard bid fee", amount: 8.93, kind: "bid", hint: "Set this Payment Link to $8.93 including 5% GST." },
    { key: "seat-worker", label: "Partner 1 seat \xB7 $400", amount: 420, kind: "seat", recurring: true, hint: "Set this Payment Link to $420 including 5% GST. Partner crew plan: 1 seat $400 a month for up to 4 workers." },
    { key: "seat-worker-2", label: "Partner 2 seats \xB7 $800", amount: 840, kind: "seat", recurring: true, hint: "Set this Payment Link to $840 including 5% GST. Partner crew plan: 2 seats $800 a month for up to 8 workers." },
    { key: "seat-worker-3", label: "Partner 3+ seat package \xB7 $2,500", amount: 2625, kind: "seat", recurring: true, hint: "Set this Payment Link to $2,625 including 5% GST. Partner crew plan: 3+ seat package $2,500 a month for 12+ workers." },
    { key: "seat-sales", label: "Sales 1 seat \xB7 $400", amount: 420, kind: "seat", recurring: true, hint: "Set this Payment Link to $420 including 5% GST. Sales team: 1 salesman = 1 seat at $400 a month." },
    { key: "seat-sales-2", label: "Sales 2 seats \xB7 $800", amount: 840, kind: "seat", recurring: true, hint: "Set this Payment Link to $840 including 5% GST. Sales team: 2 salesmen = 2 seats at $800 a month." },
    { key: "seat-sales-3", label: "Sales 3 seats \xB7 $2,500", amount: 2625, kind: "seat", recurring: true, hint: "Set this Payment Link to $2,625 including 5% GST. Sales team: 3+ salesmen = 3 seats at the $2,500 package." }
  ];
  var cleanLink = (v) => String(v || "").trim();
  function stripeState() {
    const s2 = get();
    s2.roofing.stripe = s2.roofing.stripe || {};
    const st = s2.roofing.stripe;
    if (!st.links) st.links = {};
    if (!Array.isArray(st.pending)) st.pending = [];
    st.pending = st.pending.filter((p) => p && p.at && Date.now() - new Date(p.at).getTime() < 2 * 36e5);
    if (!Array.isArray(st.payments)) st.payments = [];
    if (!st.mode) st.mode = "test";
    return st;
  }
  function linkForSlot(key) {
    const st = stripeState();
    if (!st.enabled) return "";
    return cleanLink(st.links[key]);
  }
  function stripeSummary() {
    const st = stripeState();
    const slots = LINK_SLOTS.filter((x) => cleanLink(st.links[x.key]));
    const live = st.payments.filter((p) => p && p.mode !== "test");
    const test = st.payments.filter((p) => p && p.mode === "test");
    const sum = (rows) => round2(rows.reduce((n4, p) => n4 + (Number(p.amount) || 0), 0));
    return { enabled: Boolean(st.enabled), connected: slots.length, total: LINK_SLOTS.length, collected: sum(live), collectedTest: sum(test), mode: st.mode, count: st.payments.length, liveCount: live.length, testCount: test.length };
  }
  function checkoutUrl(link, { email, reference } = {}) {
    let url;
    try {
      url = new URL(link);
    } catch (e) {
      return "";
    }
    if (!/^https?:$/.test(url.protocol)) return "";
    if (email) url.searchParams.set("prefilled_email", email);
    if (reference) url.searchParams.set("client_reference_id", reference);
    return url.toString();
  }
  function startCheckout({ slot, kind, label, amount, reference, email, payload }) {
    const st = stripeState();
    const link = linkForSlot(slot);
    if (!link) {
      toast("Stripe is not connected yet", "An administrator needs to paste the Stripe Payment Link for this charge first.", "warn");
      return { ok: false, reason: "no-link" };
    }
    const url = checkoutUrl(link, { email, reference });
    if (!url) {
      toast("That Stripe link is not valid", "Paste the full https://buy.stripe.com/\u2026 link from the Stripe dashboard.", "warn");
      return { ok: false, reason: "bad-link" };
    }
    const ref = reference || uid("PAYREF");
    st.pending = st.pending.filter((p) => p.reference !== ref).concat([{ reference: ref, slot, kind, label, amount: Number(amount) || 0, payload: payload || null, at: (/* @__PURE__ */ new Date()).toISOString(), url, email: email || "" }]);
    save();
    const a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("Stripe checkout opened", `Pay ${money(amount)} in the Stripe tab \u2014 the charge lands here when you come back.`, "info");
    return { ok: true, url, reference: ref };
  }
  var settlers = {};
  function registerStripeSettler(kind, fn) {
    settlers[kind] = fn;
  }
  function currentPending() {
    const st = stripeState();
    return st.pending.length ? st.pending[st.pending.length - 1] : null;
  }
  function pendingStripePayments() {
    return stripeState().pending.filter((p) => p && p.status === "awaiting-confirmation");
  }
  /* The office confirms a Stripe Payment Link payment only after it shows as
     paid in the Stripe dashboard. The matching settler then applies it to the
     account (sales seat, partner seat or bid) and the payment is filed here. */
  function confirmStripePending(reference) {
    const st = stripeState();
    const pending = st.pending.find((p) => p && String(p.reference) === String(reference) && p.status === "awaiting-confirmation");
    if (!pending) return { ok: false, message: "That payment is no longer waiting for confirmation." };
    const fn = settlers[pending.kind];
    if (typeof fn !== "function") return { ok: false, message: "This payment type cannot be confirmed here yet." };
    const payment = { id: uid("PI"), at: (/* @__PURE__ */ new Date()).toISOString(), amount: pending.amount, label: pending.label, method: "Stripe link" };
    let result = { message: "" };
    try {
      result = fn(pending, payment) || {};
    } catch (err) {
      return { ok: false, message: String(err && err.message || err) };
    }
    st.pending = st.pending.filter((p) => p.reference !== reference);
    st.payments = st.payments.concat([{ id: payment.id, at: payment.at, amount: payment.amount, mode: st.mode, reference, label: pending.label, kind: pending.kind }]);
    addAudit({ actor: "Administrator", action: "Stripe payment confirmed", subject: pending.reference, outcome: `${pending.label} \xB7 ${money(pending.amount)} \xB7 applied from Stripe Payment Link: ${result.message || "recorded"}` });
    save();
    return { ok: true, message: result.message || "payment applied", link: result.link || "" };
  }
  function settleStripeReturn() {
    const raw2 = location.hash || "";
    const m = raw2.match(/[?&]stripe=(paid|cancel)\b/);
    if (!m) return null;
    const status2 = m[1];
    const cleanHash = "#" + raw2.replace(/^#/, "").split("?")[0];
    history.replaceState(null, "", location.pathname + location.search + cleanHash);
    const st = stripeState();
    const pending = currentPending();
    if (!pending) {
      toast("Stripe return", "No pending Stripe payment was found for this browser.", "warn");
      return null;
    }
    st.pending = st.pending.filter((p) => p.reference !== pending.reference);
    if (status2 !== "paid") {
      save();
      toast("Stripe checkout cancelled", `${pending.label} was not charged. Nothing changed.`, "warn");
      return { status: status2, pending };
    }
    /* A query flag in the return link is not proof of payment. Hold the
       payment for office confirmation instead of trusting the URL. */
    pending.status = "awaiting-confirmation";
    pending.returnedAt = (/* @__PURE__ */ new Date()).toISOString();
    st.pending = st.pending.concat([pending]);
    save();
    addAudit({ action: "Stripe return awaiting confirmation", subject: pending.reference, outcome: `${pending.label} \xB7 ${money(pending.amount)} \xB7 return link says paid; not applied until the office confirms the Stripe payment` });
    toast("Stripe payment pending", `${pending.label} was not applied yet. The office will confirm the Stripe payment and update your account.`, "info");
    return { status: "pending", pending };
  }
  function stripeSettingsCard() {
    const st = stripeState();
    const sum8 = stripeSummary();
    const recent = st.payments.slice(0, 3);
    const waiting = pendingStripePayments();
    return `
    <div class="card mt18" id="stripe-payments">
      <div class="card-head">
        <h3>Stripe payments</h3>
        <div class="right">
          ${badge(sum8.enabled ? `${sum8.connected} of ${sum8.total} links live` : "Off", sum8.enabled ? "ok" : "muted")}
          <button class="btn xs ghost" data-action="stripe-toggle">${sum8.enabled ? "Pause Stripe" : "Turn on Stripe"}</button>
        </div>
      </div>
      <div class="grid g3 mb14">
        ${kv("Partner funds", "Card / debit via Stripe")}
        ${kv("Partner subscriptions", "Paid from partner funds")}
        ${kv("Collected so far", `${money(sum8.collected)}${sum8.collectedTest > 5e-3 ? ` live \xB7 ${money(sum8.collectedTest)} test` : ""}`)}
      </div>
      <div class="col gap10">
        ${LINK_SLOTS.map((s2) => field({
      label: `${s2.label} \u2014 ${money(s2.amount)}${s2.recurring ? " / month" : ""}`,
      id: `stripe-link-${s2.key}`,
      value: cleanLink(st.links[s2.key]),
      placeholder: "https://buy.stripe.com/\u2026",
      required: false,
      hint: s2.hint
    })).join("")}
      </div>
      <div class="btn-row mt10">
        <button class="btn primary" data-action="stripe-save">${icon("check")}Save Stripe links</button>
        <button class="btn ghost" data-action="stripe-test">${icon("bill")}Test the bid checkout</button>
      </div>
      ${waiting.length ? `<div class="note warn mt14"><b>Waiting for office confirmation</b> \u2014 check the payment in your Stripe dashboard, then confirm it to apply the payment to the account.<div class="tbl-wrap mt10"><table class="tbl compact"><thead><tr><th>Charge</th><th class="r">Amount</th><th>Returned</th><th></th></tr></thead><tbody>${waiting.map((p) => `<tr><td>${esc(p.label)}<div class="tiny dim">${esc(p.reference)}${p.payload?.role === "sales" ? ` \xB7 sales account ${esc(p.payload?.salesId || p.payload?.salesEmail || "")}` : p.payload?.contractorId ? ` \xB7 partner ${esc(p.payload.contractorId)}` : ""}</div></td><td class="r num">${money(p.amount)}</td><td class="small nowrap">${p.returnedAt ? fmtDateTime(p.returnedAt) : ""}</td><td class="r"><button class="btn xs primary" data-action="stripe-confirm" data-id="${esc(p.reference)}">Confirm paid</button></td></tr>`).join("")}</tbody></table></div></div>` : ""}
      ${recent.length ? `<div class="tbl-wrap mt14"><table class="tbl"><thead><tr><th>Payment</th><th>Charge</th><th class="r">Amount</th><th>When</th></tr></thead><tbody>${recent.map((p) => `<tr><td class="mono tiny">${esc(p.id)}</td><td>${esc(p.label)}<div class="tiny dim">${esc(p.mode)} mode \xB7 ${esc(p.reference)}</div></td><td class="r num">${money(p.amount)}</td><td class="small nowrap">${fmtDateTime(p.at)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      <div class="note mt14">
        <b>How partner payments work now:</b> partners preload a funds balance with the secure Stripe card form (credit or debit) or by Interac e-Transfer. Bid fees and seats are paid from that balance.
        These Payment Links are optional: they remain for sales seats and test charges. If you use one, set its confirmation page to redirect to <code>/#/auctions?stripe=paid</code> and its cancel page to <code>/#/auctions?stripe=cancel</code>. A return link never marks an account paid by itself: the payment waits here until an administrator confirms it, and then it is applied to the matching sales account or partner.
      </div>
    </div>`;
  }

