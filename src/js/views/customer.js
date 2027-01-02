  // files/js/views/customer.js
  var signedCustomer = () => {
    const s2 = get();
    if (!s2.customerSession) return null;
    return (s2.customers || []).find((c) => String(c.email).toLowerCase() === String(s2.customerSession).toLowerCase()) || null;
  };
  /* Office staff can open one customer's page from that customer's job. The job
     decides whose pages are shown, so the view stays on the right customer. */
  var officeCustomerForJob = (jobId) => {
    const s2 = get();
    /* The office and a crew login can open the customer's side of their own job
       read only, so a crew sees exactly what the homeowner sees. */
    if (!["sales", "admin", "worker"].includes(s2.role) || !jobId) return null;
    const w = (s2.roofing.workOrders || []).find((x) => x.id === jobId);
    if (!w) return null;
    const email = String(w.customerEmail || "").toLowerCase();
    return (s2.customers || []).find((c) => email && String(c.email || "").toLowerCase() === email) || (s2.customers || []).find((c) => w.customer && String(c.name || "").toLowerCase() === String(w.customer).toLowerCase()) || { id: w.customerEmail || w.id, name: w.customer || "Customer", email: w.customerEmail || "", address: w.address, city: w.city };
  };
  var customerForPage = (jobId) => signedCustomer() || officeCustomerForJob(jobId);
  var trimAddress = (a) => String(a || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  /* A job belongs to the signed-in email. Name and address are only a fallback for
     older jobs saved before the email was kept on the work order. */
  var myJobs = (c) => (get().roofing.workOrders || []).filter((w) => {
    const mail = String(c.email || "").toLowerCase();
    if (w.customerEmail) return String(w.customerEmail).toLowerCase() === mail;
    return Boolean(w.customer && c.name && w.customer.toLowerCase() === c.name.toLowerCase() || c.address && trimAddress(w.address) === trimAddress(c.address));
  });
  var escrowForInvoice = (inv) => (get().escrows || []).find((e) => e && e.invoiceId === (inv?.id || inv)) || null;
  var escrowDueOf = (inv) => Boolean(inv) && Boolean(inv.escrowRequired) && !inv.escrowPaidAt && inv.status !== "paid";
  var escrowFundedOf = (e) => round2(Number(e?.funded != null ? e.funded : e?.amount) || 0);
  /* The customer pays the price on their signed quote into escrow. The auction
     saving and Tiger Striped's own cuts are refunded once the job is finished. */
  var escrowTargetOf = (inv) => escrowPayTarget(inv);
  var escrowTopUpOf = (inv) => {
    const e = escrowForInvoice(inv);
    if (!e) return 0;
    const required = escrowTargetOf(inv);
    const topUp = Number(e.topUp);
    return round2(Math.max(0, Number.isFinite(topUp) ? topUp : required - escrowFundedOf(e)));
  };
  var escrowHeldOf = (inv) => {
    const e = escrowForInvoice(inv);
    return e && e.status !== "released" ? round2(Math.max(0, escrowFundedOf(e) - (Number(e.materialReleased) || 0))) : 0;
  };
  var invoiceOpen = (inv) => Boolean(inv) && inv.status !== "paid" && (inv.status !== "escrow" || escrowTopUpOf(inv) > 5e-3);
  /* What can be paid today: the full invoice into escrow after the auction, then
     the deposit or balance on the older payment plan. */
  var dueNow = (inv) => escrowTopUpOf(inv) > 5e-3 ? escrowTopUpOf(inv) : escrowDueOf(inv) ? round2(Math.max(0, escrowTargetOf(inv) - invoicePaidToDate(inv))) : depositDueOf(inv) ? round2(Number(depositFigures(inv).total) || 0) : invDueOf(inv);
  var estimateMatchesCustomer = (e, c) => {
    const email = String(c.email || "").toLowerCase();
    const name = String(c.name || "").toLowerCase();
    const address = trimAddress(c.address);
    /* When the quote carries an email, that email decides; the looser name and address
       match stays only for quotes saved before the email was kept. */
    if (String(e.customerEmail || "").trim()) return String(e.customerEmail).toLowerCase() === email;
    return Boolean(address && trimAddress(e.address) === address || name && String(e.customer || "").toLowerCase() === name);
  };
  var myEstimates = (c) => (get().roofing && get().roofing.estimates || []).filter((e) => e && e.sentAt && estimateMatchesCustomer(e, c)).sort((a, b) => new Date(b.sentAt || 0) - new Date(a.sentAt || 0));
  /* 3D models the office or sales associate sent to this customer's 3D Studio. */
  var myStudio3d = (c) => (get().roofing && get().roofing.estimates || []).filter((e) => e && e.studio3d && e.studio3d.sentAt && estimateMatchesCustomer(e, c)).sort((a, b) => new Date(b.studio3d.sentAt || 0) - new Date(a.studio3d.sentAt || 0));
  var estimateWorkOrder = (e) => e?.woId ? (get().roofing?.workOrders || []).find((w) => w.id === e.woId) || null : null;
  var estimatePriceBook = (e) => customerPriceBook(estimateWorkOrder(e), e);
  var estimateFees = (e) => {
    const b = estimatePriceBook(e);
    return { procurement: b.procurement, office: b.officeFee, fees: b.fees };
  };
  var estimateGst = (e) => estimatePriceBook(e).gst;
  var estimateTotal = (e) => estimatePriceBook(e).total;
  var estimateSavings = (e) => {
    const b = estimatePriceBook(e);
    return round2(Math.max(0, b.sold - b.price));
  };
  var measuredUnit = (rec2) => (rec2?.trade || "roofing") === "welding" ? "inches of weld" : "sq ft";
  var measuredAmount = (rec2) => `${numFmt(rec2?.areaSqft)} ${measuredUnit(rec2)}`;
  var scopeStepsFor = (rec2) => {
    const saved = Array.isArray(rec2?.quoteScope) ? rec2.quoteScope.filter((x) => x && x.t) : [];
    if (saved.length) return saved;
    if (!rec2) return [];
    return tradeScopeSteps(rec2.trade || "roofing", rec2).filter((x) => x && x.t);
  };
  var scopeList = (steps) => `<div class="scope-steps">${steps.map((x) => `<div class="scope-step">
  <span class="rhino-rank">${esc(x.n)}</span>
  <div><div class="small" style="font-weight:600">${esc(x.t)}</div><div class="tiny muted">${esc(x.d)}</div></div>
</div>`).join("")}</div>`;
  var scopeFold = (steps, { open = false, note = "Read every step before you sign" } = {}) => steps.length ? `<details class="scope-fold mt12"${open ? " open" : ""}>
  <summary><b>Scope of work \u2014 start to finish</b>${badge(`${steps.length} steps`, "ok")}<span class="tiny dim scope-note">${esc(note)}</span></summary>
  ${scopeList(steps)}
</details>` : "";
  var estimateStatus = (e) => e.signedAt ? badge("Quote accepted", "ok") : e.quoteId || e.sentAt ? badge(e.woId ? `Quote sent \xB7 work order ${e.woId}` : "Quote sent", "warn") : badge("Draft", "muted");
  var quoteCountFor = (rec2) => {
    const w = rec2?.woId ? (get().roofing.workOrders || []).find((x) => x.id === rec2.woId) : null;
    const held = Boolean(w && w.counts);
    return {
      units: held ? Number(w.bundles) : Number(rec2?.units),
      label: held ? tradeOf(w).unitMany : rec2?.unitsLabel || tradeOf(rec2).unitMany,
      product: held && w.product || rec2?.product || ""
    };
  };
  var estimatesCard = (c) => {
    const list2 = myEstimates(c);
    if (!list2.length) return "";
    const latest = list2[0];
    const latestCount = quoteCountFor(latest);
    return `<div class="card mb18" id="customer-estimates">
    <div class="card-head"><h3>${icon("file")}Your quotes</h3><div class="right">${badge(`${list2.length} sent to you`, "viking")}</div></div>
    <div class="between wrap" style="gap:14px">
      <div>
        <div class="tiny dim">Latest quote${latest.quoteId ? ` \xB7 ${esc(latest.quoteId)}` : ""} \xB7 ${esc(fmtDate(latest.sentAt))}</div>
        <div style="font-weight:700;font-size:21px">${esc(latest.address)}${latest.city ? `, ${esc(latest.city)}` : ""}</div>
        <div class="tiny dim mt4">${esc(tradeLabel(latest))} \xB7 ${measuredAmount(latest)}${latestCount.units ? ` \xB7 ${numFmt(latestCount.units)} ${esc(latestCount.label)}` : ""}</div>
        <div class="small mt8">${latest.signedAt ? `${icon("check")} Accepted ${esc(fmtDate(latest.signedAt))} \u2014 your work order is in the portal.` : "Read the full scope and price, then accept the quote when you are ready. Nothing is charged by accepting."}</div>
      </div>
      <div class="right">
        <div class="num" style="font-size:27px;font-weight:750">${money(estimateTotal(latest))}</div>
        <div class="tiny dim">total incl. GST \xB7 work ${money(estimatePriceBook(latest).price)} + ${money(estimateFees(latest).fees)} fees${estimateSavings(latest) ? ` \xB7 ${money(round2(estimateSavings(latest) * 1.05))} in savings comes back to you at completion` : ""}</div>
        <div class="mt6">${estimateStatus(latest)}</div>
      </div>
    </div>
    ${latest.auctionSaving ? `<div class="note ok mt12">${icon("check")} <b>Your auction saving was passed on.</b> The bill is ${money(latest.auctionSaving)} less than your original quote of ${money(latest.priceBeforeAuction)}. You fund the price on your signed quote, and this saving plus GST comes back to you as a refund when the job is finished and accepted.</div>` : ""}
    <div class="btn-row mt14"><a class="btn primary sm" href="#/customer-estimates">${icon("file")}Open your quotes</a><a class="btn ghost sm" href="#/customer-sales">${icon("user")}Ask your sales associate</a></div>
  </div>`;
  };
  var signedQuoteHtml = (e, c) => {
    const book = estimatePriceBook(e);
    const fees = estimateFees(e);
    const sub = book.subtotal;
    const gst = book.gst;
    const total = book.total;
    const savings = estimateSavings(e);
    const steps = scopeStepsFor(e).map((x) => `<li><b>${esc(x.t)}</b>${x.d ? ` \u2014 ${esc(x.d)}` : ""}</li>`).join("");
    return `<!doctype html><html><head><meta charset="utf-8"><title>Signed quote ${esc(e.quoteId || e.id)}</title>
<style>body{font:15px/1.55 Georgia,serif;color:#1b1b1b;max-width:700px;margin:40px auto;padding:0 24px}h1{font-size:26px;margin:0 0 4px}.muted{color:#666}.box{border:1px solid #ddd;border-radius:8px;padding:16px;margin:18px 0}.sig{border-top:1px solid #999;margin-top:36px;padding-top:10px;font-family:cursive;font-size:24px}ul{padding-left:20px}@media print{body{margin:0}.noprint{display:none}}</style></head><body>
<h1>Tiger Striped</h1><div class="muted">Accepted quote \xB7 ${esc(e.quoteId || e.id)}</div>
<div class="box"><b>${esc(c.name)}</b><br>${esc(e.address)}, ${esc(e.city)}, AB<br>${esc(c.email || "")}</div>
        <div class="box"><div><b>Trade:</b> ${esc(tradeLabel(e))}</div><div><b>Work price:</b> ${money(book.price)} CAD</div>${savings ? `<div><b>Savings passed to you:</b> \u2212 ${money(savings)}</div>` : ""}<div><b>Materials procurement fee:</b> ${money(fees.procurement)}</div><div><b>Office administration fee:</b> ${money(fees.office)}</div><div><b>Subtotal before GST:</b> ${money(sub)}</div><div><b>GST (5%):</b> ${money(gst)}</div><div><b>Total including GST:</b> ${money(total)}</div>${savings ? `<div><b>Your savings added on top:</b> ${money(round2(savings + savings * 0.05))}</div><div><b>Price you pay into escrow:</b> ${money(round2(total + round2(savings + savings * 0.05)))}</div><div><b>Refunded to you at completion:</b> ${money(round2(savings + savings * 0.05))}</div>` : `<div><b>Price you pay into escrow:</b> ${money(total)}</div>`}<div><b>Accepted:</b> ${esc(fmtDateTime(e.signedAt))}</div></div>
${steps ? `<h3>Scope of work</h3><ul>${steps}</ul>` : ""}
<p>This quote is valid for 30 days and does not charge a card when accepted. Any change to scope or price is a new quote.</p>
<p>Typing a name is an electronic signature under Alberta's Electronic Transactions Act.</p>
<div class="sig">${esc(e.signedBy || c.name)}</div><div class="muted">Signed electronically ${esc(fmtDateTime(e.signedAt))} \xB7 ${esc(e.signedEmail || c.email || "")}</div>
<p class="noprint"><button onclick="window.print()">Print or save as PDF</button></p>
</body></html>`;
  };
  var estimateDetailModal = (e, c) => {
    const signed2 = Boolean(e.signedAt);
    const book = estimatePriceBook(e);
    const total = book.total;
    const savings = estimateSavings(e);
    const qty = quoteCountFor(e);
    const photos = (e.photos || []).slice(0, 6);
    openModal({
      title: signed2 ? "Your accepted quote" : "Read and accept your quote",
      subtitle: `${e.quoteId || e.id} \xB7 ${e.address}, ${e.city} \xB7 ${tradeLabel(e)}`,
      submitLabel: signed2 ? "Close" : "Accept quote",
      action: signed2 ? "cust-estimate-close" : "cust-estimate-sign",
      wide: true,
      body: `<input type="hidden" id="cst-est-id" value="${esc(e.id)}">
      <div class="ep-brand" style="display:flex;align-items:baseline;justify-content:space-between"><b>TIGER STRIPED</b><span class="tiny dim">Alberta</span></div>
      <div class="small muted mt8">Prepared for ${esc(e.customer || c.name)} \xB7 ${esc(e.address)}${e.city ? `, ${esc(e.city)}` : ""}</div>
      <div class="receipt mt12">
        ${kv("Quote", esc(e.quoteId || e.id))}
        ${kv("Trade", esc(tradeLabel(e)))}
        ${kv("Scope", `${measuredAmount(e)} \xB7 ${numFmt(qty.units)} ${esc(qty.label)}`)}
        ${kv("Product", esc(qty.product || "\u2014"))}
        ${kv("Colour", esc(e.colour || "\u2014"))}
        ${kv("Work price", `${money(book.price)} CAD`)}
        ${savings ? kv("Savings passed to you", `\u2212 ${money(savings)}`) : ""}
        ${kv(`Materials procurement fee`, money(book.procurement))}
        ${kv("Office administration fee", money(book.officeFee))}
        ${kv("Subtotal before GST", money(book.subtotal))}
        ${kv("GST (5%)", money(estimateGst(e)))}
        ${kv("Total including GST", `<b>${money(total)}</b>`)}
        ${e.auctionSaving ? kv("Auction saving passed on to you", `\u2212 ${money(e.auctionSaving)} \xB7 your quote was ${money(e.priceBeforeAuction)}`) : ""}
      </div>
      <div class="receipt mt12">
        <div class="eyebrow mb6">What you pay and what comes back</div>
        ${kv("Bill when the work is finished", money(total))}
        ${savings ? kv("Your savings added on top", `+ ${money(round2(savings + savings * 0.05))}`) : ""}
        ${kv("Price you pay into escrow", `<b>${money(round2(total + (savings ? round2(savings + savings * 0.05) : 0)))}</b>`)}
        ${savings ? kv("Refunded to you at completion", `${money(round2(savings + savings * 0.05))} back to you`) : ""}
        <div class="tiny dim mt6">${savings ? "You pay the price on this quote into escrow, and the savings come back to you once the job is finished and you and Tiger Striped both accept the work. Your receipt shows the refund then." : "You pay the price on this quote into escrow. Nothing is charged by accepting the quote."}</div>
      </div>
      ${e.notes ? `<div class="note mt12"><b>Estimator notes.</b> ${esc(e.notes)}</div>` : ""}
      ${scopeStepsFor(e).length ? `<div class="mt14"><div class="between mb8"><h4>Full scope of work \u2014 review before you accept</h4>${badge(`${scopeStepsFor(e).length} steps`, "ok")}</div>${scopeList(scopeStepsFor(e))}<div class="tiny dim mt8">${icon("check")} This is the complete sequence the crew follows on your property. It is part of the quote you are accepting.</div></div>` : ""}
      ${photos.length ? `<div class="grid g4 mt12" style="gap:6px">${photos.map((ph) => `<img src="${ph.data}" alt="${esc(ph.name || "Site photo")}" style="width:100%;height:82px;object-fit:cover;border-radius:8px" loading="lazy" decoding="async">`).join("")}</div>` : ""}
      <div class="terms-box mt14">
        <p><b>What you are accepting.</b> This quote is for the ${esc(tradeLabel(e).toLowerCase())} work described above at ${esc(e.address)}, ${esc(e.city)}. The work price is ${money(book.price)} CAD${savings ? ` after ${money(savings)} in savings passed to you` : ""}, plus the materials procurement fee of ${money(book.procurement)} and the office administration fee of ${money(book.officeFee)} \u2014 all taxable \u2014 bringing it to ${money(book.subtotal)} plus GST, for a total of ${money(total)}. It includes the materials, labour and disposal shown in the scope.</p>
        <p><b>What happens next.</b> Your draft work order is already started in the Tiger Striped work order portal. Accepting the quote confirms the scope and price so the office can schedule the work; accepting this quote does not charge your card.</p>
        <p><b>Valid for 30 days.</b> After that the office may need to re-price materials. Any change to the scope or price is a new quote, not a change to this one.</p>
        <p><b>Electronic signature.</b> Typing your name below is your signature under Alberta's Electronic Transactions Act.</p>
      </div>
      ${signed2 ? `<div class="note ok mt12">${icon("check")} Accepted by <b>${esc(e.signedBy || c.name)}</b> on ${esc(fmtDateTime(e.signedAt))}. Your work order is in the portal and the office has been notified. A confirmation email is in <a href="#/customer">Your portal</a>.</div>
        <div class="btn-row mt10"><button class="btn ghost sm" data-action="cust-estimate-copy" data-id="${esc(e.id)}">${icon("download")}Download signed quote</button></div>` : `<label class="checkline mt12"><input type="checkbox" id="cst-est-agree"> I have read this quote and accept the scope, price and terms above.</label>
          ${field({ label: "Signature \u2014 type your full legal name", id: "cst-est-name", value: c.name || "", placeholder: "e.g. Dana Whitfield", attrs: 'class="sig-input" autocomplete="off"', hint: "Typing your name here is your electronic signature." })}
          <div class="tiny dim mt6">Signing for ${esc(c.name)} \xB7 ${esc(e.address)}</div>`}`
    });
  };
  function yourEstimates(param) {
    const c = signedCustomer();
    if (!c) return login3();
    const all = myEstimates(c);
    const jobId = String(param || "").trim();
    const list2 = jobId ? all.filter((e) => e.woId === jobId) : all;
    return {
      title: "Quote portal",
      eyebrow: "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Customer portal", "tiger")}${badge("Quotes sent to you", "viking")}</div>
          <h1>Quote portal</h1>
          <div class="lede">Every quote the Tiger Striped sales desk or office sends to you lands here with its photos, full trade scope and price. Your draft work order is started at the same time; accept the quote when you are ready.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a><a class="btn ghost" href="#/customer-sales">${icon("user")}Your sales associate</a></div>
      </div>

      ${phoneDeck(list2.map((e) => ({
        action: "cust-estimate-open",
        id: esc(e.id),
        tags: `${badge(tradeLabel(e), "viking")}${e.signedAt ? badge("Accepted", "ok") : badge("Waiting on you", "tiger")}`,
        title: esc(e.address),
        sub: `${esc(e.quoteId || e.id)} \xB7 ${esc(fmtDate(e.sentAt))}`,
        value: money(estimateTotal(e)),
        lines: [["Quote", esc(e.quoteId || e.id)], ["Trade", esc(tradeLabel(e))]],
        valueKey: "your quote",
        metaKey: e.signedAt ? "Accepted" : "Next",
        meta: e.signedAt ? esc(fmtDate(e.signedAt)) : "Accept it",
        cta: e.signedAt ? "Read quote" : "Accept this quote"
      })), "Swipe for the next quote")}

      ${list2.length ? `<div class="grid g2">${list2.map((e) => `<div class="card quote-card">
        <div class="card-head"><div><div class="tiny dim">${esc(e.quoteId || e.id)} \xB7 ${esc(fmtDate(e.sentAt))}</div><h3>${esc(tradeLabel(e))} quote</h3></div><div class="right">${estimateStatus(e)}</div></div>
        ${e.signedAt ? sameRecordLinks(e, { bare: true }) : ""}
        <div class="small" style="font-weight:650">${esc(e.address)}${e.city ? `, ${esc(e.city)}` : ""}</div>
        <div class="tiny dim mt4">${measuredAmount(e)} \xB7 ${numFmt(quoteCountFor(e).units)} ${esc(quoteCountFor(e).label)}${quoteCountFor(e).product ? ` \xB7 ${esc(quoteCountFor(e).product)}` : ""}</div>
        <div class="quote-decision">
          <div><div class="tiny dim">Your all-in quote</div><div class="num" style="font-size:30px;font-weight:750;letter-spacing:-.02em">${money(estimateTotal(e))}</div><div class="tiny dim">total incl. GST \xB7 work ${money(estimatePriceBook(e).price)}${estimateSavings(e) ? ` \xB7 savings ${money(estimateSavings(e))}` : ""} \xB7 procurement ${money(estimateFees(e).procurement)} \xB7 office ${money(estimateFees(e).office)}</div></div>
          <div class="quote-decision-side">
            <div class="tiny dim">${e.signedAt ? `Accepted ${esc(fmtDate(e.signedAt))}` : "No charge when you accept"}</div>
            ${e.signedAt ? `<button class="btn ghost sm" data-action="cust-estimate-open" data-id="${esc(e.id)}">${icon("eye")}Read quote</button>` : `<button class="btn primary" data-action="cust-estimate-open" data-id="${esc(e.id)}">${icon("check")}Accept this quote</button>`}
          </div>
        </div>
        ${e.auctionSaving ? `<div class="note ok mt10">${icon("check")} <b>Auction saving passed on.</b> Your bill dropped from ${money(e.priceBeforeAuction)} to ${money(e.estimate)} \u2014 ${money(e.auctionSaving)} less. You fund the price on your signed quote, and this saving plus GST comes back to you as a refund when the job is finished and accepted.</div>` : ""}
        ${e.notes ? `<div class="small muted mt10">${esc(e.notes)}</div>` : ""}
        <div class="quote-next">
          <div class="quote-next-title">What happens next</div>
          <div class="quote-next-steps">
            <div><b>1</b><span>You accept the quote<em>Nothing is charged</em></span></div>
            <div><b>2</b><span>The job goes to auction<em>Checked partners bid; you watch the board</em></span></div>
            <div><b>3</b><span>You sign and fund escrow<em>Full invoice after the crew is awarded</em></span></div>
            <div><b>4</b><span>Work is completed and accepted<em>Savings refunded and receipt filed</em></span></div>
          </div>
        </div>
        <details class="finish-compare">
          <summary>${icon("star")}Compare three finishes</summary>
          <div class="finish-grid">
            ${(() => {
            const allIn = estimateTotal(e);
            return `<div class="finish-option current"><span class="badge ok">Your quote</span><b>Standard</b><div class="num">${money(allIn)}</div><em>The product and colour in this quote, all-in incl. GST.</em><a href="#/customer-sales">Ask about this finish</a></div>
            <div class="finish-option"><span class="badge tiger">Popular</span><b>Premium</b><div class="num">${money(round2(allIn * 1.08))}</div><em>Indicative all-in upgrade to a higher-grade material.</em><a href="#/customer-sales">Ask about this finish</a></div>
            <div class="finish-option"><span class="badge viking">Top tier</span><b>Signature</b><div class="num">${money(round2(allIn * 1.16))}</div><em>Indicative all-in upgrade to the best material and finish.</em><a href="#/customer-sales">Ask about this finish</a></div>`;
          })()}
          </div>
          <div class="tiny dim mt8">Premium and Signature are indicative allowances, not a final price. Your sales associate confirms the exact product, colour and total before anything changes.</div>
        </details>
        ${scopeFold(scopeStepsFor(e), { open: list2.indexOf(e) === 0, note: "Review the full process before you accept" })}
        ${(e.photos || []).length ? `<div class="grid g4 mt10" style="gap:6px">${(e.photos || []).slice(0, 4).map((ph) => `<img src="${ph.data}" alt="${esc(ph.name || "Site photo")}" style="width:100%;height:72px;object-fit:cover;border-radius:8px" loading="lazy" decoding="async">`).join("")}</div>` : ""}
        <div class="btn-row mt14"><button class="btn ${e.signedAt ? "ghost" : "primary"} sm" data-action="cust-estimate-open" data-id="${esc(e.id)}">${icon(e.signedAt ? "eye" : "file")}${e.signedAt ? "Read accepted quote" : "Read &amp; accept"}</button>${e.studio3d?.sentAt ? `<a class="btn ghost sm" href="#/customer-3d/${esc(e.id)}">${icon("roof")}Open 3D Studio</a>` : ""}${e.woId ? `<a class="btn ghost sm" href="#/customer-progress/${esc(e.woId)}">${icon("hammer")}See the job progress</a>` : ""}<a class="btn ghost sm" href="#/customer-sales">${icon("chat")}Ask about an upgrade</a></div>
      </div>`).join("")}</div>` : `<div class="card"><div class="empty"><b>No quote has been sent yet</b>When your Tiger Striped estimator finishes your quote, it will appear here automatically. You can read it, see the site photos, review the full scope and accept it without leaving your portal.</div><a class="btn primary mt14" href="#/quote">${icon("send")}Request a quote</a></div>`}

      <div class="note mt18">${icon("shield")} A quote is not an invoice. Accepting it confirms the scope and starts the work order process; nothing is charged when you accept.</div>`
    };
  }
  var auctionsHref = () => "#/customer-auctions";
  var roofPitchOf = (w) => w && (w.trade || "roofing") === "roofing" ? Math.min(12, Math.max(2, Math.round((Number(w.pitch) || 6) * 10) / 10)) : null;
  var pitchWords = (p) => p <= 4 ? "a low slope" : p <= 8 ? "a typical Alberta slope" : "a steep roof";
  var pitchDegrees = (p) => Math.round(Math.atan(p / 12) * 180 / Math.PI);
  var showCustomerReset = false;
  /* The sign-up form keeps what was typed when the page redraws, so a missing
     phone number or a refresh does not clear the new account details. */
  var signupDraft = null;
  function login3() {
    const s2 = get();
    const carried = carriedQuoteForSignup();
    const quotePlace = carried?.place || { address: "", city: "" };
    const sd = signupDraft || {};
    const doors = ["customer", "sales", "contractor", "worker", "admin"];
    const door = doors.includes(signinDoor) ? signinDoor : "customer";
    return {
      title: "Customer sign in",
      bare: true,
      html: `
    <div class="auth-shell">
      ${signinHero()}
      ${installAppRow()}
      <div class="auth-card">
        <aside class="auth-aside">
          <div><h1>Watch your job move.</h1><p class="lede mt10">Sign in to see the live auction board, follow your project and know when the crew is on site.</p></div>
          <div class="auth-points">
            <div class="auth-point"><span class="tick">${icon("gavel")}</span><div><b>Real local bidding.</b> Carefully selected Alberta partners compete for your job; Tiger Striped runs the auction for you.</div></div>
          </div>
        </aside>
        <main class="auth-main">
          <h2>Sign in</h2>
          ${signedOutNotice()}
          <p class="sub">Choose the door that fits, then use the email and password on your Tiger Striped account.</p>
          ${signinDoorList(door)}
          <form data-action="cust-signin" class="mt10">
            ${field({ label: "Email", id: "ci-email", type: "email", placeholder: "you@example.com", attrs: 'autocomplete="username"' })}
            ${field({ label: "Password", id: "ci-password", type: "password", placeholder: "Your password", attrs: 'autocomplete="current-password"' })}
            <button class="btn primary block mt10" type="submit">${icon("lock")}Sign in</button>
          </form>
          <div class="auth-links mt12">
            <a href="#" data-action="customer-reset-open">Forgot your password?</a>
            <a href="#" data-action="guest-mode">Browse the site first</a>
            <a href="#/signin">Partner or staff sign in</a>
            <a href="#/contractor-apply">Apply as a partner</a>
          </div>
          ${showCustomerReset ? passwordResetPanel(s2, { prefix: "fr", action: "customer-reset-submit", cancelAction: "customer-reset-cancel", title: "Set a new password with a code sent to you" }) : ""}
          ${door === "admin" ? ownerSetupCard() : ""}

          <div class="between mt18" style="border-top:1px solid rgba(255,255,255,.08);padding-top:16px"><h3 style="margin:0">Create an account</h3><span class="tiny dim">New customer</span></div>
          <form data-action="cust-signup" class="mt10">
            ${carried ? `<div class="note mb12" style="border-left:3px solid var(--tiger)">${icon("send")} <b>Your quote request is here.</b> ${esc(carried.requests.map((q) => q.trade || "Quote").join(" + "))} \xB7 ${esc(carried.latest.address)}. Your details are filled in \u2014 choose a password and the request stays with your new account.</div>` : ""}
            ${field({ label: "Your name", id: "cu-name", value: sd.name ?? carried?.latest.name ?? "", placeholder: "First and last name" })}
            ${field({ label: "Email", id: "cu-email", type: "email", value: sd.email ?? carried?.latest.email ?? "", placeholder: "you@example.com" })}
            ${field({ label: "Password", id: "cu-password", type: "password", value: sd.pw || "", placeholder: "At least 12 characters", hint: "At least 12 characters, with a letter and a number", attrs: 'autocomplete="new-password"' })}
            <details class="mt10" ${carried || signupDraft ? "open" : ""}>
              <summary class="small muted" style="cursor:pointer">${carried ? "Your quote details are filled in below" : "Add your property and phone now (optional)"}</summary>
              <div class="mt10">
                ${field({ label: "Phone", id: "cu-phone", type: "tel", value: sd.phone ?? carried?.latest.phone ?? "", placeholder: "(403) 555-0123", hint: "Your crew can text you at this number after the auction.", required: false })}
                <label class="optin-box" for="cu-review-text">
                  <input type="checkbox" id="cu-review-text"${sd.reviewTextOptIn ? " checked" : ""}>
                  <span class="optin-copy">
                    <b>Review request text</b>
                    <span class="optin-text">Text me a review request when my job is done. I agree to get these texts on this phone number. Message and data rates may apply. Reply STOP to opt out.</span>
                    <span class="optin-hint">Optional. Add a mobile number above and tick this box to get one review request text after your job is closed. You can untick it at any time.</span>
                  </span>
                </label>
                ${field({ label: "Property address", id: "cu-address", value: sd.address ?? quotePlace.address, placeholder: "e.g. 148 Maple Ave", required: false })}
                ${field({ label: "City", id: "cu-city", value: sd.city ?? quotePlace.city, placeholder: "Calgary", required: false })}
              </div>
            </details>
            <button class="btn viking block mt10" type="submit">${icon("plus")}Create my account</button>
            <p class="tiny dim mt6" style="margin-bottom:0">${carried ? "Your quote request moves into the new account as soon as it is created." : "Name, email and password are all you need. You can add the property from your portal or when you request your first quote."}</p>
          </form>
        </main>
      </div>
    </div>`
    };
  }
  var shareLinkFor = (c) => `${location.origin}${location.pathname}#/customer?ref=${referralCode(c)}`;
  /* Demo referrals added by the sample data are not real invitations. Only
     referrals created from this account are shown. */
  var myReferrals = (c) => (get().referrals || []).filter((r) => r && !r.simulated && String(r.owner).toLowerCase() === String(c.email).toLowerCase());
  var referralCodeFromUrl = () => {
    try {
      const hash = String(location.hash || "");
      const query = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : String(location.search || "").replace(/^\?/, "");
      return String(new URLSearchParams(query).get("ref") || "").trim().toUpperCase();
    } catch {
      return "";
    }
  };
  /* A new customer who arrives with a referral link is recorded on the
     referrer's list, once. The office credits the reward when the job books. */
  var recordReferralSignup = (s2, customer) => {
    const code = referralCodeFromUrl();
    if (!code || !customer) return null;
    const mail = String(customer.email || "").toLowerCase();
    const referrer = (s2.customers || []).find((c) => c && c.email && referralCode(c) === code && String(c.email).toLowerCase() !== mail);
    if (!referrer) return null;
    s2.referrals = Array.isArray(s2.referrals) ? s2.referrals : [];
    if (s2.referrals.some((r) => r && !r.simulated && String(r.email || "").toLowerCase() === mail && String(r.owner || "").toLowerCase() === String(referrer.email).toLowerCase())) return null;
    const rec = {
      id: nextStampId("REF", s2.referrals.map((r) => r && r.id)),
      owner: referrer.email,
      name: customer.name || customer.email,
      email: customer.email,
      code,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      status: "Quote requested",
      reward: REFERRAL_REWARD,
      note: "Signed up with your link"
    };
    s2.referrals.unshift(rec);
    return rec;
  };
  var referralTone = (status2) => status2 === "Credited" ? "ok" : status2 === "Job booked" ? "tiger" : "muted";
  var referralRows = (c) => myReferrals(c).slice().sort((a, b) => new Date(b.at) - new Date(a.at)).map((r) => `<div class="list-item contract-row">
  <div class="ico">${icon(r.status === "Credited" ? "check" : "user")}</div>
  <div class="main">
    <div class="t">${esc(r.name)} ${badge(r.status, referralTone(r.status))}</div>
    <div class="s">${esc(r.email)} \xB7 sent ${esc(fmtDate(r.at))}${r.note ? ` \xB7 ${esc(r.note)}` : ""}</div>
  </div>
  <div class="right"><div class="num" style="font-weight:650">${money(r.reward || REFERRAL_REWARD)}</div><div class="tiny dim">${r.status === "Credited" ? "paid" : "on booking"}</div></div>
</div>`).join("");
  /* The customer keeps their own details current from the portal, and the office
     can edit the same fields on the customer file. Both go through the one routine
     below, so an address change behaves the same wherever it is made. */
  /* A refused email change must not throw the customer's corrections away: the
     page re-renders after every form, so the typed values are kept for the next
     try and only for the customer's own form. */
  var customerDetailsDraft = null;
  /* The portal form and the office dialog can be on the page at the same time, so
     each gets its own field ids and reads its own. */
  var customerDetailsFields = (c, job, { password = false, prefix = "cud", office = false } = {}) => {
    const draft = password && customerDetailsDraft && customerDetailsDraft.id === c.id ? customerDetailsDraft.values : null;
    const address = String(draft ? draft.address : c.address || job?.address || "").trim();
    const city = String(draft ? draft.city : c.city || job?.city || "").trim();
    const postal = String(draft ? draft.postalRaw : c.postal || job?.postal || "").replace(/\u2014/g, "").trim();
    const reviewOptIn = c.reviewTextOptIn === true || (job && job.reviewTextOptIn === true);
    return `${field({ label: "Street address", id: `${prefix}-address`, value: address, placeholder: "e.g. 148 Maple Ave", attrs: 'autocomplete="street-address"', hint: "The property your quote and the crew's job are for." })}
      ${field({ label: "City", id: `${prefix}-city`, value: city || "Calgary", placeholder: "Calgary", attrs: 'autocomplete="address-level2"' })}
      ${field({ label: "Postal code", id: `${prefix}-postal`, value: postal, placeholder: "T3L 1A1", required: false, attrs: 'autocomplete="postal-code"', hint: "The crew drives to this. Optional, but it saves a call." })}
      ${field({ label: "Phone", id: `${prefix}-phone`, type: "tel", value: String(draft ? draft.phone : c.phone || ""), placeholder: "(403) 555-0123", required: false, attrs: 'autocomplete="tel"', hint: "The number the office and the crew call." })}
      ${field({ label: "Email", id: `${prefix}-email`, type: "email", value: String(draft ? draft.email : c.email || ""), placeholder: "you@example.com", attrs: 'autocomplete="email"', hint: "Where quotes, invoices and receipts are sent." })}
      <label class="optin-box" for="${prefix}-review-text">
        <input type="checkbox" id="${prefix}-review-text"${reviewOptIn ? " checked" : ""}>
        <span class="optin-copy">
          <b>${office ? "Customer review text opt-in" : "Review request text"}</b>
          <span class="optin-text">${office ? "The customer agreed to get review request texts on this phone number. Only tick this when the customer said yes. Message and data rates may apply. Reply STOP to opt out." : "Text me a review request when my job is done. I agree to get these texts on this phone number. Message and data rates may apply. Reply STOP to opt out."}</span>
          <span class="optin-hint">${office ? "Optional. The customer gets one review request text after a job is closed, and only when this box is ticked." : "Optional. We send one review request text after your job is closed. You can untick this box at any time."}</span>
        </span>
      </label>
      ${password ? field({ label: "Your current password", id: `${prefix}-password`, type: "password", value: "", placeholder: "Only needed to change your email", required: false, attrs: 'autocomplete="current-password"', hint: "Asked only when the sign-in email changes. It proves the change is yours." }) : ""}`;
  };
  var customerDetailsForm = (c, job) => `<form data-action="cust-address-save" class="mt14" style="border-top:1px solid var(--line);padding-top:12px">
      <div class="eyebrow mb8">${icon("user")}Correct your details</div>
      ${customerDetailsFields(c, job, { password: true })}
      <button class="btn subtle sm" type="submit">${icon("check")}Save my details</button>
      <div class="tiny dim mt8">Saving updates your customer file, every job at this address, its signed quote and its acceptance record, and tells the office and the assigned crew. After an address change the measurement is re-checked before the crew is sent.</div>
    </form>`;
  var readCustomerDetails = (prefix = "cud") => ({
    address: String(val(`${prefix}-address`) || "").trim(),
    city: String(val(`${prefix}-city`) || "").trim(),
    postalRaw: String(val(`${prefix}-postal`) || "").trim(),
    phone: String(val(`${prefix}-phone`) || "").trim(),
    email: String(val(`${prefix}-email`) || "").trim(),
    reviewTextOptIn: checked(`${prefix}-review-text`),
    password: String(val(`${prefix}-password`) || "")
  });
  /* One routine writes a customer's details down, whoever made the change: the
     customer in their portal or the office on the customer file. A customer's
     sign-in email is guarded: they have to type the password that still goes with
     the old email, so a borrowed session cannot lock them out of their account.
     The office can change it, and every change is written to the audit trail. */
  /* A staff address is how the office signs in. A customer must never be able
     to claim the owner's, an administrator's, a sales associate's or the office
     mailbox address, or the rest of the app would treat them as staff. */
  var staffEmailFor = (email) => {
    const s2 = get();
    const mail = String(email || "").trim().toLowerCase();
    if (!mail) return "";
    const staff = [
      { who: "the owner account", email: s2.ownerEmail },
      { who: "the Tiger Striped office", email: "office@tigerstriped.ca" }
    ];
    (s2.staffAccounts || []).forEach((a) => {
      if (a) staff.push({ who: "a staff account", email: a.email });
    });
    ((s2.roofing && s2.roofing.salesStaff) || []).forEach((a) => {
      if (a) staff.push({ who: "a sales associate", email: a.email });
    });
    ((s2.roofing && s2.roofing.contractors) || []).forEach((a) => {
      if (a) staff.push({ who: "a partner contractor", email: a.email });
    });
    const found = staff.find((x) => x.email && String(x.email).trim().toLowerCase() === mail);
    return found ? found.who : "";
  };
  var saveCustomerDetails = async (lo, raw, { by = "Customer" } = {}) => {
    const s2 = get();
    const address = raw.address;
    const city = raw.city;
    if (address.length < 4) return { ok: false, error: "Enter the house number and street, like 148 Maple Ave." };
    if (!city) return { ok: false, error: "Enter the city the property is in." };
    if (city.includes(",")) return { ok: false, error: "Enter the city on its own, like Airdrie, without the province." };
    const postalClean = raw.postalRaw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (postalClean && !/^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(postalClean)) return { ok: false, error: "Use a Canadian postal code such as T3L 1A1." };
    const postal = postalClean ? `${postalClean.slice(0, 3)} ${postalClean.slice(3)}` : "";
    if (raw.phone && raw.phone.replace(/\D/g, "").length < 10) return { ok: false, error: "Enter a phone number with at least 10 digits, or leave it blank." };
    if (!validEmail(raw.email)) return { ok: false, error: "Enter a valid email address." };
    if ((s2.customers || []).some((x) => x !== lo && String(x.email || "").toLowerCase() === raw.email.toLowerCase())) return { ok: false, error: "Another customer file already uses that email address." };
    const oldEmail = String(lo.email || "").trim();
    if (raw.email.toLowerCase() !== oldEmail.toLowerCase()) {
      const staff = staffEmailFor(raw.email);
      if (staff) return { ok: false, error: `That email belongs to ${staff}. Use your own email address, or ask the office to set up that account.` };
    }
    const mine2 = myJobs(lo);
    const current = {
      address: String(lo.address || mine2[0]?.address || "").trim(),
      city: String(lo.city || mine2[0]?.city || "").trim(),
      postal: String(lo.postal || mine2[0]?.postal || "").replace(/\u2014/g, "").trim(),
      phone: String(lo.phone || "").trim()
    };
    const moved = address !== current.address || city !== current.city || Boolean(postal && postal !== current.postal);
    const emailChanged = raw.email.toLowerCase() !== oldEmail.toLowerCase();
    const phoneChanged = raw.phone !== current.phone;
    const wantsReviewText = raw.reviewTextOptIn === true;
    const reviewChanged = (lo.reviewTextOptIn === true) !== wantsReviewText || mine2.some((w) => w && (w.reviewTextOptIn === true) !== wantsReviewText);
    if (!moved && !emailChanged && !phoneChanged && !reviewChanged) return { ok: true, changed: false, moved: false, moving: [], crews: [], emailChanged: false, phoneChanged: false, reviewChanged: false, reviewOptIn: lo.reviewTextOptIn === true };
    if (by === "Customer" && emailChanged) {
      customerDetailsDraft = { id: lo.id, values: raw };
      if (!raw.password) return { ok: false, error: "Enter your current password to change your sign-in email." };
      if (!await verifyPassword(oldEmail, raw.password)) return { ok: false, error: "That is not the password for your current sign-in email." };
    }
    customerDetailsDraft = null;
    const at = (/* @__PURE__ */ new Date()).toISOString();
    /* Only jobs at the old property move. A second property on the same customer
       file keeps its own address. */
    const moving = mine2.filter((w) => w && w.status !== "completed" && trimAddress(w.address) === trimAddress(current.address));
    const stayed = mine2.filter((w) => w && !moving.includes(w));
    if (moved) {
      moving.forEach((w) => {
        const oldGeoKey = geoKey(w.address, w.city, w.postal);
        w.address = address;
        w.city = city;
        w.postal = postal || "\u2014";
        delete w.mapPin;
        if (s2.roofing.geoCache) delete s2.roofing.geoCache[oldGeoKey];
        w.remeasure = { at, by, byEmail: by === "Customer" ? oldEmail : "", reason: `The address changed from ${current.address}, ${current.city} to ${address}, ${city}. The measurement, pitch and material take-off were taken at the old address.` };
        (s2.roofing.documents || []).forEach((doc) => {
          if (!doc || doc.woId !== w.id || doc.kind !== "acceptance") return;
          const movedBy = by === "Customer" ? lo.name : by;
          if (!moveAcceptanceDoc(doc, current, { address, city }, movedBy)) return;
          sendAcceptanceMovedEmail(w, doc, current, { address, city }, movedBy);
          /* The sales team looks after the signed paperwork, so it hears about a
             record that follows the property rather than finding it later. */
          addAlert({
            tone: "viking",
            title: "Acceptance record moved",
            body: `${doc.quoteNo ? `Quote ${doc.quoteNo}` : "The quote acceptance"} on ${w.id} moved from ${current.address}, ${current.city} to ${address}, ${city}. ${movedBy} made the change, and the filed copy in Documents now names the new property with the old one and the date kept on the record.`,
            icon: "file",
            link: "#/roofing-documents/receipts",
            roles: ["sales", "admin"],
            kind: "acceptance-moved"
          });
          addAudit({ action: "Acceptance record moved with the property", subject: `${doc.quoteNo || doc.id} \xB7 ${w.id}`, outcome: `${current.address}, ${current.city} \u2192 ${address}, ${city} \xB7 ${movedBy} \xB7 the filed copy keeps the old property and the date it moved` });
        });
      });
      const movedIds = moving.map((w) => w.id);
      (s2.roofing.estimates || []).forEach((e) => {
        if (!e) return;
        if (movedIds.includes(e.woId) || trimAddress(e.address) === trimAddress(current.address)) {
          e.address = address;
          e.city = city;
        }
      });
      (s2.roofing.quotes || []).forEach((q) => {
        if (!q) return;
        const est = (s2.roofing.estimates || []).find((e) => e && e.id === q.estimateId);
        if (movedIds.includes(q.workOrderId) || est && movedIds.includes(est.woId) || trimAddress(q.address) === trimAddress(current.address)) {
          q.address = address;
          q.city = city;
        }
      });
      lo.addressHistory = Array.isArray(lo.addressHistory) ? lo.addressHistory : [];
      lo.addressHistory.unshift({ at, by, byName: by === "Customer" ? lo.name : by, from: { address: current.address, city: current.city, postal: current.postal }, to: { address, city, postal }, jobs: movedIds });
    }
    lo.address = address;
    lo.city = city;
    lo.postal = postal;
    lo.phone = raw.phone;
    lo.reviewTextOptIn = wantsReviewText;
    mine2.forEach((w) => { if (w) w.reviewTextOptIn = wantsReviewText; });
    if (emailChanged) {
      lo.email = raw.email;
      if (by === "Customer") s2.customerSession = raw.email;
      if (s2.remote && String(s2.remote.email || "").toLowerCase() === oldEmail.toLowerCase()) s2.remote.email = raw.email;
      if (s2.referrals) s2.referrals.forEach((r) => {
        if (r && String(r.owner || "").toLowerCase() === oldEmail.toLowerCase()) r.owner = raw.email;
      });
      (s2.roofing.estimates || []).forEach((e) => {
        if (!e) return;
        if (String(e.customerEmail || "").toLowerCase() === oldEmail.toLowerCase()) e.customerEmail = raw.email;
        if (String(e.signedEmail || "").toLowerCase() === oldEmail.toLowerCase()) e.signedEmail = raw.email;
      });
      (s2.roofing.quotes || []).forEach((q) => {
        if (q && String(q.customerEmail || "").toLowerCase() === oldEmail.toLowerCase()) q.customerEmail = raw.email;
      });
      renameLocalPassword(oldEmail, raw.email);
    }
    /* A record saved before the email was kept on it is tied to the address. Keep
       that link on the email now, so a later move can never detach it. */
    stayed.forEach((w) => {
      const sameAddress = trimAddress(w.address) === trimAddress(current.address);
      const sameName = String(w.customer || "").toLowerCase() === String(lo.name || "").toLowerCase();
      if (!w.customerEmail && (sameName || sameAddress)) w.customerEmail = raw.email;
      if (w.customerEmail && emailChanged && String(w.customerEmail).toLowerCase() === oldEmail.toLowerCase()) w.customerEmail = raw.email;
    });
    moving.forEach((w) => {
      w.customerEmail = raw.email;
    });
    const crews = [...new Set(moving.map((w) => w.auction && w.auction.winnerId).filter(Boolean))];
    crews.forEach((id) => {
      const theirs = moving.filter((w) => w.auction && w.auction.winnerId === id);
      addAlert({
        tone: "warn",
        title: "Job address changed",
        body: `${by === "Customer" ? `${lo.name} changed` : `The office (${by}) changed`} the address on ${theirs.map((w) => w.id).join(", ")} from ${current.address}, ${current.city} to ${address}, ${city}${postal ? ` ${postal}` : ""}. Do not send the crew until the office has re-checked the measurement; the old postal code and map pin have been cleared.${raw.phone ? ` Call ahead on ${raw.phone}.` : ""}`,
        icon: "home",
        link: theirs[0] ? `#/job/${theirs[0].id}` : "",
        roles: ["contractor"],
        contractorId: id
      });
    });
    if (crews.length) addAudit({ action: "Assigned crew told about the address change", subject: crews.join(", "), outcome: `${moving.map((w) => w.id).join(", ")} \xB7 ${current.address}, ${current.city} \u2192 ${address}, ${city} \xB7 the crew waits for the re-check` });
    addAudit({ action: by === "Customer" ? "Customer updated their details" : "Office updated the customer details", subject: lo.id, outcome: `${lo.name} \xB7 ${moved ? `${current.address}, ${current.city} \u2192 ${address}, ${city}` : "address unchanged"}${postal ? ` \xB7 ${postal}` : ""}${emailChanged ? ` \xB7 email ${oldEmail} \u2192 ${raw.email}` : ""}${phoneChanged ? ` \xB7 phone \u2192 ${raw.phone || "cleared"}` : ""}${reviewChanged ? ` \xB7 review texts ${wantsReviewText ? "agreed" : "not agreed"}` : ""}${moved ? moving.length ? ` \xB7 ${moving.length} job${moving.length === 1 ? "" : "s"} moved, measurement flagged` : " \xB7 no job on file at the old address" : ""}${crews.length ? ` \xB7 ${crews.length} crew${crews.length === 1 ? "" : "s"} told` : ""}${by === "Customer" ? "" : ` \xB7 by ${by}`}` });
    /* A changed sign-in email is the office's business the same way a changed
       address is: the sales team is told the old email and the new one, so it can
       follow up rather than discover it the next time the customer calls. */
    if (emailChanged) {
      addAlert({
        tone: "viking",
        title: by === "Customer" ? "Customer changed their sign-in email" : "Office changed a customer's sign-in email",
        body: `${lo.name} changed the email they sign in with from ${oldEmail} to ${raw.email}. The customer file, the jobs, the quotes and the acceptance record now name the new email, their password still signs in, and the old email no longer opens their portal.${raw.phone ? ` Follow up on ${raw.phone}.` : ""}${by === "Customer" ? "" : ` Changed by ${by} in the office.`}`,
        icon: "mail",
        link: "#/sales-customers",
        roles: ["sales", "admin"],
        kind: "email-changed"
      });
    }
    /* The general notice is for a property or phone change. When only the email
       changed, the email notice above is the one the office needs. */
    if (moved || phoneChanged) addAlert({ tone: "viking", title: moved ? by === "Customer" ? "Customer changed their address" : "Office changed a customer address" : "Customer details updated", body: `${lo.name} \xB7 ${raw.email} \xB7 ${address}, ${city}${postal ? ` ${postal}` : ""}${raw.phone ? ` \xB7 ${raw.phone}` : ""}. ${moved ? moving.length ? `${moving.length} job${moving.length === 1 ? "" : "s"} at the old address moved with it, the signed quote and the acceptance record moved too, and the measurement is flagged for a re-check.${crews.length ? ` ${crews.length} assigned crew${crews.length === 1 ? " was" : "s were"} told.` : " No crew is assigned yet."}` : "No job is on file at the old address yet, so no quote, acceptance record or measurement moved with it." : "No job address changed."}${by === "Customer" ? "" : ` Changed by ${by} in the office.`}`, icon: "home", link: "#/sales-customers", roles: ["sales", "admin"] });
    save();
    return { ok: true, changed: true, moved, moving, crews, emailChanged, phoneChanged, reviewChanged, reviewOptIn: wantsReviewText, current, at };
  };
  var detailsSavedToast = (result) => {
    const parts = [];
    if (result.moved && result.moving.length) {
      parts.push(`${result.moving.length} job${result.moving.length === 1 ? "" : "s"} moved with ${result.moving.length === 1 ? "its quote" : "their quotes"} and acceptance record${result.moving.length === 1 ? "" : "s"}`);
      parts.push("measurement flagged for a re-check");
    }
    if (result.moved && !result.moving.length) parts.push("address updated on the customer file");
    if (result.crews.length) parts.push(`${result.crews.length} crew${result.crews.length === 1 ? "" : "s"} alerted`);
    if (result.emailChanged) parts.push("sign-in email updated");
    if (result.reviewChanged) parts.push(result.reviewOptIn ? "review texts turned on" : "review texts turned off");
    if (!result.moved && !result.emailChanged && !result.phoneChanged && !result.reviewChanged) parts.push("contact details updated");
    return parts.join(" \xB7 ");
  };
  /* Every address change is kept on the customer file, so the office, the crew and
     the customer read the same story of where the job has been. */
  var addressHistoryRows = (c, limit = 4) => {
    const list = (Array.isArray(c.addressHistory) ? c.addressHistory : []).slice(0, limit);
    if (!list.length) return "";
    return list.map((h) => `<div class="tiny" style="padding:7px 0;border-top:1px solid var(--line)"><b>${esc(fmtDate(h.at))}</b> \xB7 ${esc(h.from?.address || "\u2014")}, ${esc(h.from?.city || "")} \u2192 ${esc(h.to?.address || "")}, ${esc(h.to?.city || "")}${(h.jobs || []).length ? ` \xB7 ${h.jobs.length} job${h.jobs.length === 1 ? "" : "s"}` : ""}</div>`).join("");
  };
  function index15() {
    const s2 = get();
    const c = signedCustomer();
    if (!c) return login3();
    const mine = myJobs(c);
    const myJobIds = new Set(mine.map((w) => w && w.id).filter(Boolean));
    const myDisputes = (s2.roofing.disputes || []).filter((d) => {
      if (!d) return false;
      if (d.customerEmail && c.email) return String(d.customerEmail).toLowerCase() === String(c.email).toLowerCase();
      if (d.woId && myJobIds.has(d.woId)) return true;
      return !d.customerEmail && !d.woId && String(d.customer || "").toLowerCase() === String(c.name || "").toLowerCase();
    });
    const activeDisputes = myDisputes.filter((d) => d.status !== "resolved");
    const disputeMorale = activeDisputes.length ? Math.round(activeDisputes.reduce((n4, d) => n4 + (Number(d.morale) || 0), 0) / activeDisputes.length) : 100;
    const mineReferrals = myReferrals(c);
    const book = completedTotals();
    const mineFinished = mine.filter((w) => w && w.status === "completed");
    const savingsRows = mineFinished.map((w) => typeof customerReturnFor === "function" ? customerReturnFor(w) : { total: 0, auction: 0, rates: 0, profit: 0 });
    const savingsSum = (k) => round2(savingsRows.reduce((n4, r) => n4 + (Number(r[k]) || 0), 0));
    const savings = {
      total: savingsSum("total"),
      auction: savingsSum("auction"),
      rates: savingsSum("rates"),
      profit: savingsSum("profit"),
      jobs: savingsRows.filter((r) => Number(r.total) > 0).length
    };
    const billTotal = billTotalForJobs(mineFinished);
    const creditedTotal = mineReferrals.filter((r) => r.status === "Credited").reduce((n4, r) => n4 + Number(r.reward || REFERRAL_REWARD), 0);
    const pendingTotal = mineReferrals.filter((r) => r.status !== "Credited").reduce((n4, r) => n4 + Number(r.reward || REFERRAL_REWARD), 0);
    const shareLink = shareLinkFor(c);
    const live2 = mine.filter((w) => w.auction?.status === "open" && (!w.auction.endsAt || new Date(w.auction.endsAt).getTime() > Date.now()));
    const active = mine.find((w) => w.auction?.winnerId && w.status !== "completed") || mine[0];
    /* Every finished job that still needs this homeowner's acceptance, even when
       another job is the active one. Without this, a finished job sits hidden
       behind the project card and the completion money waits on nobody. */
    const awaitingAcceptance = mine.filter((w) => w && isJobComplete(w) && !completionAcceptanceOf(w).customerAt);
    const progress2 = active ? (() => {
      const done = Object.values(active.installed || {}).reduce((n4, v) => n4 + Number(v || 0), 0);
      const latestReport = (s2.roofing.dailyProgress || []).filter((r) => r.woId === active.id && r.pct != null).sort((a, b) => new Date(b.at) - new Date(a.at))[0];
      const reported = latestReport ? Number(latestReport.pct) : NaN;
      const pct3 = Math.max(0, Math.min(100, Math.round(Number.isFinite(reported) ? reported : done / Math.max(1, active.bundles) * 100)));
      return { done, pct: pct3 };
    })() : null;
    const pitchJob = mine.find((w) => roofPitchOf(w)) || null;
    const pitch = roofPitchOf(pitchJob);
    const pitchPremium = pitch ? pitchPremiumPct(pitch) : 0;
    return {
      title: "Welcome",
      eyebrow: "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Customer", "tiger")}${badge("Alberta", "muted")}</div>
          <h1>Welcome, ${esc(c.name.split(" ")[0])}.</h1>
          <div class="lede">This is your side of Tiger Striped. Watch the auction board, follow your project and see when the crew is on site. Prices stay with your quote \u2014 the board shows work, not dollars.</div>
        </div>
        <div class="actions">${tdRequestButton("customer")}<button class="btn ghost" data-action="cust-crew-complaint-open">${icon("alert")}Log a dispute</button><button class="btn ghost" data-action="cust-share-open">${icon("send")}Share app</button><a class="btn ghost" href="#/advertising" id="customer-advertise-link">${icon("star")}Advertise your business</a><a class="btn ghost" href="#/customer-help">${icon("chat")}Ask Tiger Striped</a><a class="btn primary" href="${auctionsHref()}">${icon("gavel")}Open the auction board</a></div>
      </div>

      ${activeDisputes.length ? `<div class="card morale-overview mb18">
        <div class="card-head"><h3>${icon("chat")}How you are feeling about the job</h3><div class="right">${badge(`${disputeMorale}/100 \xB7 ${moraleLabel(disputeMorale)}`, moraleTone(disputeMorale))}</div></div>
        ${moraleBar(disputeMorale)}
        <div class="between wrap mt10" style="gap:10px"><div class="small muted">${activeDisputes.length === 1 ? "One open dispute is moving this bar." : `${activeDisputes.length} open disputes are moving this bar.`} Full means you are happy with how the office is handling it.</div><a class="btn subtle sm" href="#/customer-disputes">${icon("eye")}See the conversation</a></div>
      </div>` : ""}

      ${modeCard(!isManualMode())}

      ${(() => {
        const sw = typeof superWalletFind === "function" ? superWalletFind("customer", String(c.email || "").trim().toLowerCase()) : null;
        const sx = sw || { superXp: 0, superXpHistory: [] };
        const sxNow = superXpBalance(sx);
        const sxTokens = superTokensOf(sx);
        return `<div class="card mb18" id="customer-super-xp" data-super-xp="${sxNow}" data-tokens="${sxTokens}">
          <div class="card-head"><h3>${icon("star")}Super XP</h3><div class="right flex gap8 wrap">${superTokenChipHtml("customer", c.id || c.email || "", "customer-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" data-id="account" id="customer-super-xp-open">${icon("star")}Buy Super XP</button></div></div>
          <div class="small muted">Super XP is separate from career XP and stays with your account. $8.50 + GST buys 2 super tokens (1,700 Super XP). 1 super token = 850 Super XP.</div>
          ${superXpHistoryOf(sx).length ? `<details class="mt10"><summary class="small" style="cursor:pointer">Super XP history</summary><div class="mt8">${superXpHistoryOf(sx).slice(0, 12).map((row) => superXpRowHtml(row)).join("")}</div></details>` : ""}
        </div>`;
      })()}

      ${awaitingAcceptance.length ? `<div class="mb18">${awaitingAcceptance.map((w) => completionAcceptanceCard(w)).join("")}</div>` : ""}

      ${(() => {
        const models = myStudio3d(c);
        if (!models.length) return "";
        const m = models[0];
        const s3 = m.studio3d || {};
        return `<div class="card mb18" id="customer-3d-card" style="border-color:rgba(255,138,31,.3)">
          <div class="card-head"><h3>${icon("roof")}Your 3D Studio</h3><div class="right">${badge(models.length === 1 ? "1 model ready" : `${models.length} models ready`, "tiger")}</div></div>
          <div class="between wrap" style="gap:12px">
            <div><div class="small" style="font-weight:650">${esc(m.address || "Your home")}${m.city ? `, ${esc(m.city)}` : ""}</div><div class="tiny dim mt4">Sent ${esc(fmtDate(s3.sentAt))} by ${esc(s3.sentBy || "Tiger Striped")} \xB7 turn the 3D house and see the roof pictures</div></div>
            <a class="btn primary sm" href="#/customer-3d">${icon("roof")}Open your 3D Studio</a>
          </div>
        </div>`;
      })()}

      ${(() => {
        const ratedJobs = mine.filter((w) => w && isJobComplete(w) && jobEscrowReleased(w));
        if (!ratedJobs.length) return "";
        const ts = companyRatingSummary();
        return `<div class="card mb18" id="customer-job-ratings">
          <div class="card-head"><h3>${icon("star")}Rate your finished job</h3><div class="right">${badge(ts.reviews ? `Tiger Striped ${ts.rating.toFixed(2)} \u2605` : "Tiger Striped rating starts here", ts.reviews ? "tiger" : "muted")}</div></div>
          <div class="small muted">The completion money has left escrow. Tell us how the job was and how dealing with Tiger Striped was. Your stars update the partner, the crew and Tiger Striped across the site.</div>
          <div class="col gap8 mt12">${ratedJobs.map((w) => {
            const jr = jobRatingFor(w.id);
            const partnerName = w.auction?.winnerId && contractorById(w.auction.winnerId) ? (contractorById(w.auction.winnerId).company || "") : "";
            const crewName = (typeof crewOnJob === "function" ? crewOnJob(w) : "") || "";
            const who = [partnerName, crewName && crewName !== partnerName ? crewName : ""].filter(Boolean).join(" \xB7 ");
            const starsText = (n4) => `${`\u2605`.repeat(Math.max(0, Math.min(5, Number(n4) || 0)))}${`\u2606`.repeat(Math.max(0, 5 - Math.max(0, Math.min(5, Number(n4) || 0))))}`;
            return jr
              ? `<div class="between wrap" style="gap:10px;border-top:1px solid var(--line);padding-top:8px"><div><b>${esc(w.id)}</b>${who ? ` <span class="tiny dim">${esc(who)}</span>` : ""}<div class="tiny dim">${esc(w.address || "")}</div></div><div class="small">Work ${starsText(jr.workStars)} \xB7 Tiger Striped ${starsText(jr.stars)}</div></div>`
              : `<div class="between wrap" style="gap:10px;border-top:1px solid var(--line);padding-top:8px"><div><b>${esc(w.id)}</b>${who ? ` <span class="tiny dim">${esc(who)}</span>` : ""}<div class="tiny dim">${esc(w.address || "")}</div></div><button class="btn primary sm" type="button" data-action="cust-job-rating-open" data-id="${esc(w.id)}">${icon("star")}Rate this job</button></div>`;
          }).join("")}</div>
          <div class="tiny dim mt10">${icon("star")} Tiger Striped's own rating builds from these stars. Google and Facebook sharing connects when those APIs are added.</div>
        </div>`;
      })()}

      ${savings.jobs === 0 ? `<div class="card mb18" id="customer-savings">
        <div class="card-head"><h3>${icon("gavel")}What the auction saves customers</h3><div class="right">${badge("Savings start with your first finished job", "muted")}</div></div>
        <div class="small muted">When a winning partner bid comes in under what the job was budgeted for, the difference comes off your price before the invoice. Your first finished job will show the saving here.</div>
      </div>` : `<div class="card mb18" id="customer-savings">
        <div class="card-head"><h3>${icon("gavel")}What the auction saves customers</h3><div class="right">${badge(`${savings.jobs} finished job${savings.jobs === 1 ? "" : "s"} with a saving`, "tiger")}</div></div>
        <div class="grid g-2-1" style="gap:18px">
          <div>
            <div class="tiny dim">Saved on your Tiger Striped jobs</div>
            <div class="num" style="font-size:41.1px;font-weight:750;letter-spacing:-.02em">${money(savings.total)}</div>
            <div class="tiny dim mt6">Auction savings passed on as a lower price, plus any other Tiger Striped discount on your bill.</div>
            <div class="receipt mt12">
              ${kv("Bill for your finished jobs", money(billTotal))}
              ${kv("Auction saving \xB7 off the price", money(savings.auction))}
              ${kv("Other Tiger Striped discounts", money(round2(savings.rates + savings.profit)))}
              ${kv("Refunded to you at completion", `<b>${money(round2(savings.total * 1.05))}</b>`)}
            </div>
          </div>
          <div class="small muted">When a winning partner bid comes in under what the job was budgeted for, the difference is taken off your price before the invoice. Any other Tiger Striped discount is shown on your invoice too. Your crew is still paid in full for the work. Your savings are added on top of that bill when you pay into escrow, and the refund \u2014 your savings plus GST \u2014 comes back to you once the job is finished and you and Tiger Striped both accept the work.</div>
        </div>
      </div>`}

      <div class="card mb18" id="customer-partners">
        <div class="card-head"><h3>${icon("star")}Why Tiger Striped partners are different</h3><div class="right">${badge("Our partner promise", "viking")}</div></div>
        <div class="grid g-2-1" style="gap:18px">
          <div class="col gap10">
            <p class="small muted" style="margin:0">Tiger Striped moves quickly because strong partners are bidding for the work. Each partner bids inside a limited window and knows the job has to be finished properly in the time allowed, so every bid is placed carefully \u2014 not guessed at.</p>
            <p class="small muted" style="margin:0">Log in to Tiger Striped to get a quote and let us handle the service movement from the first call to the finished job. We have added layer after layer of security to make our mission real: bring the best partners together and monitor the work to a high standard.</p>
            <p class="small muted" style="margin:0">No tail-light warranties. No unqualified people on your property. We scout the best partners, and we have their backs, so they can build a lasting business through our service. In a highly volatile industry, that is how we all win.</p>
          </div>
          <div class="receipt">
            ${kv("Bidding", "Limited window \xB7 careful bids")}
            ${kv("Partners", "Scouted, checked and monitored")}
            ${kv("On your property", "Qualified people only")}
            ${kv("Our promise", "No tail-light warranties")}
          </div>
        </div>
        <div class="note mt14">${icon("shield")} A partner's name and contact card appear after you sign your customer agreement. Their own subcontractor paperwork can still be pending; once you have signed, you will see them on your auction board, in your contracts page and in the job chat.</div>
      </div>

      <div class="grid g3 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("home")}Your property</h3>${c.address || mine[0]?.address ? badge("On file", "ok") : badge("Add it any time", "muted")}</div>
          <div class="receipt">
            ${`<div class="kv"><span class="k">Address</span><span class="v">${esc(c.address ? `${c.address}, ${c.city}` : mine[0]?.address ? `${mine[0].address}, ${mine[0].city || "Calgary"}` : "Not on file yet")}</span></div>`}
            ${c.postal ? `<div class="kv"><span class="k">Postal code</span><span class="v">${esc(c.postal)}</span></div>` : ""}
            ${pitch ? `<div class="kv"><span class="k">Roof pitch</span><span class="v">${pitch}/12 \xB7 ${pitchWords(pitch)}</span></div>` : ""}
            ${`<div class="kv"><span class="k">Customer since</span><span class="v">${esc(c.since || "2026")}</span></div>`}
            ${`<div class="kv"><span class="k">Contact</span><span class="v">${esc(c.email)}</span></div>`}
            ${c.phone ? `<div class="kv"><span class="k">Phone</span><span class="v">${esc(c.phone)}</span></div>` : ""}
          </div>
          ${customerDetailsForm(c, mine[0])}
          ${(Array.isArray(c.addressHistory) ? c.addressHistory : []).length ? `<div class="mt14"><div class="between mb4"><span class="eyebrow">Address history</span><span class="tiny dim">${c.addressHistory.length} change${c.addressHistory.length === 1 ? "" : "s"}</span></div>${addressHistoryRows(c)}</div>` : ""}
        </div>
        <div class="card">
          <div class="card-head"><h3>Your auction</h3>${badge(live2.length ? "Accepting bids" : "Not listed", live2.length ? "tiger" : "muted")}</div>
          <div class="small muted">${live2.length ? "Local crews are bidding on your job right now. You see your own auction and nothing else \u2014 bid amounts and pricing stay with Tiger Striped." : "Your job is not on the auction board right now. When Tiger Striped lists it, only your property appears here."}</div>
          <a class="btn subtle sm mt12" href="${auctionsHref()}">${icon("eye")}Open your auction</a>
        </div>
        <div class="card">
          <div class="card-head"><h3>Your projects</h3>${badge(mine.length ? `${mine.length} on file` : "None yet", mine.length ? "viking" : "muted")}</div>
          ${active ? `<div class="small" style="font-weight:600">${esc(active.address)}</div><div class="tiny dim">${esc(tradeLabel(active))} \xB7 ${numFmt(active.bundles)} ${tradeOf(active).unitMany}${roofPitchOf(active) ? ` \xB7 ${roofPitchOf(active)}/12 pitch` : ""}</div>
            <div class="mt10"><div class="between tiny"><span>${active.status === "completed" ? "Completed" : "In progress"}</span><span class="num">${progress2.pct}%</span></div><div class="mt6">${`<div class="bar" role="progressbar" aria-valuenow="${progress2.pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress2.pct}%"></span></div>`}</div></div>${completionAcceptanceOf(active).customerAt ? completionAcceptanceCard(active) : ""}${payNowRow(active)}` : `<div class="small muted">No project on file yet. Once Tiger Striped measures your property it appears here with its progress.</div>`}
        </div>
      </div>

      ${pitch ? `<div class="card mb18" id="customer-pitch">
        <div class="card-head"><h3>${icon("roof")}Your roof: a ${pitch}/12 pitch</h3><div class="right">${badge(pitchWords(pitch), "muted")}<span class="tiny dim">${pitchJob.id}</span></div></div>
        <div class="small muted">Pitch is how steep the roof is: it rises ${pitch} inches for every 12 inches it runs \u2014 about ${pitchDegrees(pitch)}\xB0. Almost every house in Alberta sits between 4/12 and 8/12, so yours is ${pitchWords(pitch)}.</div>
        <div class="grid g2 mt14" style="gap:14px">
          <div>
            <div class="eyebrow">What it means for the price</div>
            <div class="small mt6">A steeper roof is more roof: the same floor area carries more shingle surface, and stripping and shingling it takes longer because the crew works carefully on a slope. At ${pitch}/12 that adds about ${pitchPremium}% over a 4/12 roof, and it is already inside the one price on your quote \u2014 there is no pitch surcharge waiting for you at the end of the job.</div>
          </div>
          <div>
            <div class="eyebrow">What it means for safety</div>
            <div class="small mt6">${pitch >= 9 ? `Above 8/12 nobody walks this roof casually. The crew ties off to anchors at the ridge, sets roof jacks and a walkway, and stops for rain, frost or wind \u2014 a lost day is our problem, not a change to your price. A steep roof sheds snow and ice quickly, which is easier on the shingles, but that snow lands hard at the eaves and on the walkways below, so keep those clear in winter.` : pitch <= 4 ? `A low slope is walkable, but snow sits on it longer, so ice can build up at the eaves. That is exactly what the ice and water shield under your shingles is for. The crew still works to fall-protection rules, ties the ladder off and stops for rain or frost.` : `A roof this steep is walkable in dry weather, but the crew still works under fall-protection rules, ties the ladder off, and stops for rain, frost or high wind. Snow sheds off it reasonably well, which is easier on the shingles than a flat roof.`}</div>
          </div>
        </div>
        <div class="note mt14">${icon("shield")} Please don't climb up to look at anything yourself \u2014 not after a storm, not to check a leak. Call the office and we will send someone with the right equipment. Anything the crew finds up there that changes the work is photographed, priced and sent to you for approval before it is done.</div>
      </div>` : ""}
      ${active ? ticketCard(active) : ""}
      ${escrowExplainerCard()}
      ${estimatesCard(c)}
      ${emailsCard((mine || []).map((w) => w.id))}

      <div class="card">
        <div class="card-head"><h3>How a Tiger Striped job runs</h3><span class="right tiny dim">Four steps</span></div>
        <div class="grid g4">
          <div><div class="eyebrow">1 \xB7 Visit</div><div class="small mt6" style="font-weight:600">We measure</div><div class="tiny dim">A sales associate measures the roof, wall or stone area and records the materials.</div></div>
          <div><div class="eyebrow">2 \xB7 Quote</div><div class="small mt6" style="font-weight:600">You get one price</div><div class="tiny dim">Materials, labour, disposal and tax are bundled into a single all-in quote for you.</div></div>
          <div><div class="eyebrow">3 \xB7 Auction</div><div class="small mt6" style="font-weight:600">Partners compete</div><div class="tiny dim">Carefully selected Alberta partners bid for the work. You can watch the board while it runs.</div></div>
          <div><div class="eyebrow">4 \xB7 Build</div><div class="small mt6" style="font-weight:600">We install</div><div class="tiny dim">The winning crew signs the safety plans, installs, and files progress photos as it goes.</div></div>
        </div>
        <div class="note mt14">The board shows live auction activity on your property \u2014 how many partners are bidding and the crew assigned. Bid amounts stay private, and every payment is recorded in your account.</div>
      </div>

      <div class="grid g2 mt18">
        <div class="card">
          <div class="card-head"><h3>${icon("star")}Company stats &amp; the top 50</h3>${badge("Customer access", "viking")}</div>
          <div class="small muted">Completed jobs and units in the records on file, bids placed, and the partner roster ranked by customer rating and jobs finished.</div>
          <div class="receipt mt12">
            ${kv("Jobs completed", numFmt(book.jobs))}
            ${kv("Units installed", numFmt(book.totalUnits))}
            ${kv("Signed off today", `${numFmt(book.todayJobs)} job${book.todayJobs === 1 ? "" : "s"}`)}
          </div>
          <a class="btn subtle sm mt12" href="#/customer-stats">${icon("star")}See the numbers</a>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("shield")}How Tiger Striped runs</h3>${badge("In depth", "tiger")}</div>
          <div class="small muted">The auction explained step by step, how partners are chosen and checked, what happens before a crew reaches your home, and the 30-year workmanship warranty.</div>
          <a class="btn subtle sm mt12" href="#/customer-inside">${icon("file")}Read how it works</a>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("send")}Refer a friend, get ${money(REFERRAL_REWARD)} back</h3>${badge(creditedTotal ? money(creditedTotal) + " paid" : "Cash back", creditedTotal ? "ok" : "muted")}</div>
        <div class="small muted">Send Tiger Striped to a friend or family member with your own link. When their job is booked, Tiger Striped credits ${money(REFERRAL_REWARD)} cash back to your account \u2014 no limit on how many you send. Your link: <b class="tiny share-url" style="color:var(--text)">${esc(shareLink)}</b></div>
        <div class="receipt mt12">
          ${kv("Friends referred", String(mineReferrals.length))}
          ${kv("Cash back paid", money(creditedTotal))}
          ${kv("On the way", money(pendingTotal))}
        </div>
        <div class="btn-row mt12"><button class="btn primary sm" data-action="cust-share-open">${icon("send")}Share app</button></div>
      </div>`
    };
  }
  function auctions2() {
    const s2 = get();
    const c = signedCustomer();
    if (!c) return login3();
    const all = myJobs(c).filter((w) => w.auction);
    const live2 = all.filter((w) => auctionOpen(w.auction));
    const awaiting = all.filter((w) => auctionPast(w.auction));
    const awarded = all.filter((w) => w.auction.status === "closed");
    const jobs = [...live2, ...awaiting, ...awarded];
    const bidderCount = (w) => new Set((w.auction.bids || []).map((b) => b.contractorId)).size;
    const status2 = (w) => {
      if (w.status === "completed") return { label: "Completed", tone: "ok" };
      if (auctionPast(w.auction)) return { label: "Bidding closed", tone: "muted" };
      if (w.auction.status === "open") return { label: "Accepting bids", tone: "tiger" };
      if (w.status === "awarded" || w.status === "progress") return { label: "Crew assigned", tone: "viking" };
      return { label: "Awarded", tone: "viking" };
    };
    const card = (w) => {
      const st = status2(w);
      const t = tradeOf(w);
      const live = auctionOpen(w.auction);
      const ended = auctionPast(w.auction);
      const done = Object.values(w.installed || {}).reduce((n4, v) => n4 + Number(v || 0), 0);
      const pct3 = Math.max(0, Math.min(100, Math.round(done / Math.max(1, w.bundles) * 100)));
      const selected = w.auction?.winnerId ? contractorById(w.auction.winnerId) : null;
      const winner = selected && w.contract?.signedAt ? selected : null;
      const awaitingSignature = Boolean(selected && !w.contract?.signedAt);
      return `<div class="card">
      <div class="card-head">
        <div><div class="flex gap8 mb6">${badge(tradeLabel(w), t.id === "roofing" ? "tiger" : "viking")}${badge(st.label, st.tone)}</div><h3>${esc(w.address)}</h3><div class="tiny dim">${esc(w.city)}, AB \xB7 ${esc(w.product)}</div></div>
        <div class="right tiny dim">${live ? `Posted ${esc(timeAgo(w.auction.postedAt))}` : ended ? "Bidding closed" : w.auction.awardedAt ? `Awarded ${fmtDate(w.auction.awardedAt)}` : "Closed"}</div>
      </div>
      <div class="grid g3 spec-grid">
        <div><div class="tiny dim">Work</div><div style="font-weight:600">${numFmt(w.bundles)} ${esc(t.unitMany)}</div></div>
        <div><div class="tiny dim">Partners bidding</div><div style="font-weight:600">${bidderCount(w)} of 5</div></div>
        <div><div class="tiny dim">${live ? "Closes in" : ended ? "Bidding" : "Progress"}</div><div style="font-weight:600">${live && w.auction.endsAt ? countdown(w.auction.endsAt) : ended ? "Closed" : `${pct3}%`}</div></div>
      </div>
      ${live ? `<div class="note mt12">Sealed bids are in. The lowest compliant bid wins the work; pricing is handled by Tiger Striped and does not appear here.</div>` : ended ? `<div class="note mt12">${icon("clock")} Bidding has closed. Tiger Striped is choosing the winning bid; the crew and their contact card appear here once the job is awarded.</div>` : `<div class="mt12"><div class="between tiny"><span>Installed</span><span class="num">${numFmt(done)} of ${numFmt(w.bundles)} ${esc(t.unitMany)}</span></div><div class="bar mt6" role="progressbar" aria-valuenow="${pct3}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct3}%"></span></div></div>${winner ? `<div class="between wrap mt12" style="gap:10px;border-top:1px solid var(--line);padding-top:10px">
          <div><div class="tiny dim">Assigned crew</div><a href="#/customer-contractor/${esc(winner.id)}" style="color:var(--text);font-weight:700;text-decoration:none">${esc(winner.company || winner.name)}</a><div class="tiny dim">${esc(winner.city)}, AB \xB7 ${Number(winner.rating || 0).toFixed(2)} \u2605</div></div>
          <div class="btn-row"><a class="btn xs primary" href="#/customer-contractor/${esc(winner.id)}">${icon("user")}View crew &amp; contact</a><a class="btn xs ghost" href="#/job-chat/${esc(w.id)}">${icon("chat")}Chat</a></div>
        </div>` : awaitingSignature ? `<div class="note mt12">${icon("lock")} Your partner has been selected. Sign your customer agreement to see who is doing the work; after that, their card, contact details and job chat open here.</div>` : ""}        ${priceDropNotice(w)}${completionAcceptanceCard(w)}${payNowRow(w)}`}
    </div>`;
    };
    return {
      title: "Auction portal",
      eyebrow: "Customer view",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Live board", "tiger")}${badge("No pricing shown", "muted")}</div>
          <h1>Auction portal</h1>
          <div class="lede">Your property, and only your property. Follow your own auction, the crew count and the install progress \u2014 bid amounts and pricing are never shown on the customer side.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/customer">${icon("home")}Back to welcome</a></div>
      </div>

      <div class="grid g3 mb18">
        <div class="card"><div class="tiny dim">Your job</div><div class="num" style="font-size:36.6px;font-weight:700">${all.length}</div><div class="tiny dim">${esc(all[0]?.address || c.address || "Not on file yet")}${all[0]?.address || c.address ? `, ${esc(all[0]?.city || c.city)}` : ""}</div></div>
        <div class="card"><div class="tiny dim">Crews bidding</div><div class="num" style="font-size:36.6px;font-weight:700">${live2.reduce((n4, w) => n4 + bidderCount(w), 0)}</div><div class="tiny dim">${live2.length ? "Carefully selected Alberta partners" : "No auction running"}</div></div>
        <div class="card"><div class="tiny dim">Status</div><div class="num" style="font-size:36.6px;font-weight:700">${live2.length ? "Bidding" : awarded.length ? "Awarded" : "\u2014"}</div><div class="tiny dim">${live2.length ? "Accepting sealed bids now" : awarded.length ? "Crew assigned" : "Not listed yet"}</div></div>
      </div>

      <div class="note mb18">${icon("shield")} <b>Your quote is separate.</b> The auction decides which crew does the work. Your all-in price and escrow payment terms come from Tiger Striped directly \u2014 not from this board.</div>

      <div class="card mb18">
        <div class="card-head"><h3>While the bids come in</h3><div class="right">${badge("Customer guide", "muted")}</div></div>
        <div class="grid g3">
          <div><div class="eyebrow">Company stats</div><div class="small muted mt6">Completed jobs and units in the records on file, bids placed, and the partner roster ranked by customer rating and jobs finished.</div><a class="btn xs ghost mt10" href="#/customer-stats">${icon("star")}Open company stats &amp; top 50</a></div>
          <div><div class="eyebrow">How the machine runs</div><div class="small muted mt6">The auction, the partners, the checks before a crew reaches your home, and what it takes to be approved as a partner subcontractor.</div><a class="btn xs ghost mt10" href="#/customer-inside">${icon("shield")}How it works</a></div>
          <div><div class="eyebrow">Your warranty</div><div class="small muted mt6">30-year workmanship warranty.</div><a class="btn xs ghost mt10" href="#/customer-inside">${icon("check")}Read the warranty</a></div>
        </div>
      </div>

      ${phoneDeck(jobs.map((w) => {
        const st = status2(w);
        return {
          href: "#/customer-progress",
          tags: `${badge(tradeLabel(w), "tiger")}${badge(st.label, st.tone)}`,
          title: esc(w.address),
          sub: `${esc(w.city)}, AB \xB7 ${esc(w.product)}`,
          value: `${bidderCount(w)} of 5`,
          lines: [["Work order", esc(w.id)], ["Customer", "You"]],
          valueKey: "partners bidding",
          metaKey: "Your job",
          meta: w.status === "completed" ? "Completed" : auctionOpen(w.auction) ? "Bidding now" : w.auction?.status === "open" ? "Bidding closed" : "Crew assigned",
          cta: "Open your job"
        };
      }), "Swipe for the next job")}

      ${jobs.length ? `<div class="grid g2">${jobs.map(card).join("")}</div>` : `<div class="card">${`<h3>Your job is not at auction yet</h3><p class="small muted mt6">When Tiger Striped launches your ${esc(c.address)} job for bidding it appears here \u2014 and only your property is ever shown on this board.</p><a class="btn ghost sm mt12" href="#/quote">${icon("send")}Request a quote</a>`}</div>`}
      <div class="note mt18">Your customer account and records are stored on the server, so you can sign in on any device.</div>`
    };
  }
  function contractorCard(param) {
    const s2 = get();
    const c = signedCustomer();
    if (!c) return login3();
    let id = String(param || "").split("/").pop();
    const needsSignature = () => ({
      title: "Sign your agreement first",
      eyebrow: "Your crew",
      html: `<div class="page-head"><div><h1>Your partner appears after you sign</h1><div class="lede">Tiger Striped reveals the assigned partner's name, card and contact details once you have signed your customer agreement. That keeps the crew attached to a real, signed job before the introduction.</div></div><div class="btn-row"><a class="btn primary" href="#/customer-contracts">${icon("file")}Open your contracts</a><a class="btn ghost" href="${auctionsHref()}">${icon("gavel")}Back to the auction board</a></div></div>`
    });
    if (!id) {
      const signedJobs = myJobs(c).filter((w) => w.auction?.winnerId && w.contract?.signedAt);
      const active = signedJobs.find((w) => w.status !== "completed") || signedJobs[0];
      if (!active) return needsSignature();
      id = active.auction.winnerId;
    }
    const crew = contractorById(id);
    if (!crew) {
      return {
        title: "Crew not found",
        eyebrow: "Your crew",
        html: `<div class="page-head"><div><h1>Crew not found</h1><div class="lede">That partner card is not on the roster.</div></div><a class="btn ghost" href="${auctionsHref()}">${icon("gavel")}Back to the auction board</a></div>`
      };
    }
    const jobs = myJobs(c).filter((w) => w.auction?.winnerId === id && w.contract?.signedAt);
    if (!jobs.length) return needsSignature();
    const st = contractorStats(id);
    const active = jobs.find((w) => w.status !== "completed") || jobs[0] || null;
    const contact = contractorContact(crew);
    const subject = active ? `Tiger Striped \xB7 ${active.id} \xB7 ${active.address}` : `Tiger Striped \xB7 ${crew.company || crew.name}`;
    const body = active ? `Hi ${crew.name || "there"}, this is ${c.name} about job ${active.id} at ${active.address}, ${active.city}.` : `Hi ${crew.name || "there"}, this is ${c.name} from Tiger Striped.`;
    const emailLink = mailtoHref(contact.email, subject, body);
    const smsLink = smsHref(contact.phone, body);
    return {
      title: `${crew.company || crew.name} \xB7 your crew`,
      eyebrow: "Your crew",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Assigned crew", "viking")}${st ? badge(`${st.rating.toFixed(2)} \u2605`, "tiger") : ""}</div>
          <h1>${esc(crew.company || crew.name)}</h1>
          <div class="lede">${esc(crew.name)} \xB7 ${esc(crew.city)}, Alberta${active ? ` \xB7 assigned to ${esc(active.address)}` : ""}</div>
        </div>
        <div class="actions"><a class="btn ghost" href="${auctionsHref()}">${icon("gavel")}Back to the auction board</a></div>
      </div>

      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${icon("user")}The crew</h3><div class="right">${badge("Tiger Striped partner", "ok")}</div></div>
          <div class="grid g3">
            ${stat({ k: "Customer rating", v: st ? `${st.rating.toFixed(2)} \u2605` : "\u2014", s: st ? `${numFmt(st.reviews)} reviews` : "new crew" })}
            ${stat({ k: "Jobs completed", v: st ? numFmt(st.completed.length) : "\u2014", s: "on Tiger Striped" })}
            ${stat({ k: "On time", v: st ? `${st.onTime}%` : "\u2014", s: "crew arrivals" })}
          </div>
          <div class="receipt mt14">
            ${kv("Company", esc(crew.company || "\u2014"))}
            ${kv("Crew lead", esc(crew.name || "\u2014"))}
            ${kv("Home base", `${esc(crew.city || "")}, AB`)}
            ${kv("Crew size", `${numFmt(crew.crew || 0)} workers`)}
            ${kv("Safety rating", esc(crew.safety || "A"))}
            ${active ? kv("Your job", `${esc(active.id)} \xB7 ${esc(active.address)}`) : ""}
          </div>
          <div class="note mt14">${icon("shield")} This is the public partner card. Pricing, bids, payments and account details stay with Tiger Striped.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("chat")}Connect</h3><div class="right">${badge(active ? "Ready" : "After award", active ? "ok" : "muted")}</div></div>
          <p class="small muted">${active ? "Message the crew directly about your job. You can also email or text them from here." : "Once a crew is assigned to your job, their chat, email and text buttons appear here."}</p>
          ${active ? `<div class="col gap8 mt14">
            <a class="btn primary block" href="#/job-chat/${esc(active.id)}">${icon("chat")}Chat with the crew</a>
            ${emailLink ? `<a class="btn ghost block" href="${emailLink}">${icon("mail")}Email ${esc(contact.email)}</a>` : ""}
            ${smsLink ? `<a class="btn ghost block" href="${smsLink}">${icon("send")}Text ${esc(contact.phone)}</a>` : ""}
          </div>` : ""}
          <div class="tiny dim mt14">${icon("lock")} Chat stays attached to your job record. Email and text open your own mail or messages app.</div>
        </div>
      </div>

      ${jobs.length ? `<div class="card mt18">
        <div class="card-head"><h3>Jobs with this crew</h3><div class="right">${badge(`${jobs.length} job${jobs.length === 1 ? "" : "s"}`, "muted")}</div></div>
        <div class="col gap8">
          ${jobs.map((w) => `<div class="between wrap" style="gap:10px;padding:10px 0;border-top:1px solid var(--line)">
            <div><div style="font-weight:650">${esc(w.address)}</div><div class="tiny dim">${esc(w.id)} \xB7 ${esc(tradeLabel(w))} \xB7 ${w.status === "completed" ? "Completed" : "In progress"}</div></div>
            <a class="btn xs ghost" href="#/job-chat/${esc(w.id)}">${icon("chat")}Chat</a>
          </div>`).join("")}
        </div>
      </div>` : `<div class="card mt18"><div class="small muted">No job assigned to this crew yet.</div></div>`}
    `
    };
  }
  var TRADE_NOTES = {
    roofing: "Tear-offs, re-roofs, flat and low-slope, repairs",
    siding: "Vinyl, hardie-style panel, soffit, fascia and eavestrough",
    stone: "Manufactured ledgestone, fieldstone and thin veneer",
    solar: "Roof-mounted PV, inverters, racking and permits",
    hvac: "Furnaces, AC, heat pumps, sheet metal and permits",
    electrical: "Services, panels, rewires, EV chargers and permits",
    plumbing: "Repipes, water heaters, drain work, fixtures and permits",
    steam: "Hydronic boilers, in-floor loops, radiators, steam and ABSA permits",
    carpentry: "House frames, basements, decks, garages, additions and mass timber",
    drywall: "Board, taping, Level 4 and Level 5 finishes, texture and repairs",
    welding: "Structural steel, pressure pipe, aluminum, stainless, repairs and CWB certification",
    windows: "Replacement windows, entry doors and patio sliders, capping, casing and flashing",
    eavestrough: "Seamless aluminum, downspouts, leaf guards and drainage",
    painting: "Interior and exterior repaints, two coats, prep and finish",
    insulation: "Attic top-ups, air sealing, spray foam and dense-pack walls",
    concrete: "Driveways, sidewalks, pads, patios and footings"
  };
  function inside() {
    const c = signedCustomer();
    if (!c) return login3();
    return {
      title: "How your job runs",
      eyebrow: "Customer guide",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Your guide", "tiger")}${badge("Alberta", "muted")}</div>
          <h1>How your job runs</h1>
          <div class="lede">One company, one quote and one crew accountable for the work. Here is what happens from the first measurement to the 30-year warranty — and what you never have to chase.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/customer">${icon("home")}Back to welcome</a><a class="btn primary" href="#/customer-stats">${icon("star")}Stats &amp; top 50</a></div>
      </div>

      <div class="grid g4 mb18">
        <div class="card"><div class="eyebrow">Your price</div><div style="font-weight:700;font-size:23.1px;margin-top:4px">One number</div><div class="tiny dim mt6">Materials, labour, disposal and GST in one quote. No line-item surprises and no change orders for things we should have measured.</div></div>
        <div class="card"><div class="eyebrow">Your crew</div><div style="font-weight:700;font-size:23.1px;margin-top:4px">Checked first</div><div class="tiny dim mt6">WCB clearance, liability insurance, safety record and workmanship are checked before a partner can bid on your job.</div></div>
        <div class="card"><div class="eyebrow">Your progress</div><div style="font-weight:700;font-size:23.1px;margin-top:4px">Every day</div><div class="tiny dim mt6">Daily notes and photos from the crew, in your portal as the job moves.</div></div>
        <div class="card"><div class="eyebrow">Your warranty</div><div style="font-weight:700;font-size:23.1px;margin-top:4px">30 years</div><div class="tiny dim mt6">Tiger Striped's workmanship warranty stays with the job.</div></div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("gavel")}The auction, step by step</h3>${badge("Sealed bids", "viking")}</div>
          <div class="col gap10 small">
            <div><b>1 · Quote.</b> An estimator measures the roof, wall or stone area, records the pitch and material, and builds one all-in quote including GST.</div>
            <div><b>2 · Work order.</b> Your quote becomes a work order and goes to the auction for checked partners. They see the work and the scope — never your price. The lowest compliant bid wins after WCB, insurance, safety and rating checks.</div>
            <div><b>3 · Signed customer agreement.</b> You sign the contract for the measured scope and price. Nothing is charged before you sign.</div>
            <div><b>4 · Invoice.</b> Tiger Striped raises the invoice from the signed contract and the measured job, with GST shown separately.</div>
            <div><b>5 · Paid money in escrow.</b> You pay the price on your signed quote into escrow after the auction. It is your money held for the work — not a deposit, and paid out only under the material invoice and completion rules below.</div>
            <div><b>6 · Only material costs release from escrow.</b> Tiger Striped can draw only the exact material invoice, and only after it has paid the supplier in full. Nothing else leaves escrow while the work runs.</div>
            <div><b>7 · Crew signing and subcontractor agreement.</b> The winning partner signs the labour and installation agreement before anyone starts.</div>
            <div><b>8 · Safety crew signing.</b> Every worker signs the day's fall protection and site safety plans before starting.</div>
            <div><b>9 · Job in progress with updates.</b> Daily photos, notes and progress are filed in the work order and in your portal as the crew works.</div>
            <div><b>10 · Job complete.</b> The crew signs the finished job off and you walk it with the crew lead.</div>
            <div><b>11 · Escrow released on customer satisfaction.</b> The completion balance leaves escrow to Tiger Striped only when you and Tiger Striped both accept the finished work.</div>
            <div><b>12 · Subcontractor payment.</b> Tiger Striped pays the winning crew from company funds after the escrow has released.</div>
            <div><b>13 · Receipt.</b> Your final receipt and the subcontractor payment receipt are filed in Documents for you to open or save.</div>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("bill")}What you never have to chase</h3>${badge("All in your file", "ok")}</div>
          <div class="small muted mb10">Your quote, contract, daily photos, invoices and receipts stay together, against your job.</div>
          <div class="receipt">
            ${kv("Quote & contract", "Read, accept and sign in your portal")}
            ${kv("Daily progress", "Notes and photos from the crew")}
            ${kv("Invoices & receipts", "Open or save a copy any time")}
            ${kv("Questions", "Your sales associate and the office")}
          </div>
          <div class="note mt12">${icon("chat")} If something is missing, call the office and quote your work order number.</div>
        </div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("user")}A crew that earned your job</h3>${badge("Checked before day one", "viking")}</div>
          <div class="small muted mb12">Tiger Striped keeps a roster of partner subcontractors across Alberta. The work goes to the partner who earned it, and the crew on your property has passed the checks below.</div>
          <div class="receipt">
            ${kv("Before your job", "WCB, insurance and safety checked")}
            ${kv("On your property", "Qualified people only")}
            ${kv("Work standard", "30-year workmanship warranty")}
            ${kv("Questions", "A named contact from quote to finish")}
          </div>
          <div class="small muted mt12">A partner's rating, on-time record and safety grade decide who gets invited to bid. A clean record earns more invitations; a poor one takes them off the list.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("shield")}What we check before a crew reaches your home</h3>${badge("No shortcuts", "bad")}</div>
          <div class="col gap8 small">
            <div><b>1 · Application.</b> Company, WCB number, liability insurance, trade, years of crew lead or supervisory experience, crew size, references and photos of finished work.</div>
            <div><b>2 · Documents.</b> A current WCB clearance letter, a certificate of insurance, and a business number. Expired paperwork means no work, every time.</div>
            <div><b>3 · Interview.</b> A structured interview on waterproofing, flashing, ventilation, ice dams, fall protection and what they do when a customer complains.</div>
            <div><b>4 · Agreement.</b> The partner subcontractor agreement: scope, safety, photo and progress reporting, and the 30-year workmanship warranty.</div>
            <div><b>5 · Probation.</b> The first jobs are watched: cleanliness, on-time, safety sign-off and photo discipline. Ratings below the line are removed from the auction pool.</div>
          </div>
          <div class="note mt12">If a crew cannot pass the safety, insurance or workmanship check, they never see your address.</div>
        </div>
      </div>

      <div class="card mb18" id="terms">
        <div class="card-head"><h3>${icon("check")}30-year workmanship warranty</h3></div>
        <p class="small muted">Your job carries Tiger Striped's 30-year workmanship warranty. The office will explain what it covers and how to make a claim. Manufacturer product warranties apply separately.</p>
      </div>

      <div class="note">Your quote, signed contract and documents are the record for your job. If anything here does not match them, call the office.</div>`
    };
  }
  var emailsCard = (jobIds) => {
    const mails = emailsForCustomer(jobIds || []);
    if (!mails.length) {
      return `<div class="card mt18" id="customer-emails">
      <div class="card-head"><h3>${icon("send")}Your emails</h3><div class="right">${badge("None yet", "muted")}</div></div>
      <div class="small muted">Each step on your job is emailed to you as it happens \u2014 the quote request, the meeting, your contract, the sale, the materials, the auction, crew updates, the sign-off, your satisfaction, your review, the invoice, your payment and the receipt. The first one lands as soon as the office opens your job.</div>
    </div>`;
    }
    return `<div class="card mt18" id="customer-emails">
    <div class="card-head"><h3>${icon("send")}Your emails</h3><div class="right">${badge(`${mails.length} sent to you`, "viking")}</div></div>
    <div class="small muted">Every step on your job is emailed to you as it happens. The same messages are kept here, in date order, so you never have to search an inbox.</div>
    <div class="col gap10 mt12">
      ${mails.slice(0, 8).map((m) => `<details style="padding:10px 12px;border:1px solid var(--line);border-radius:10px" ${mails.indexOf(m) === 0 ? "open" : ""}>
        <summary style="cursor:pointer;list-style:none"><div class="between wrap" style="gap:6px"><span class="small" style="font-weight:620">${esc(m.subject)}</span><span class="tiny dim nowrap">${esc(fmtDateTime(m.at))}</span></div><div class="tiny dim mt4">${esc(m.stepLabel)} \xB7 to ${esc(m.to)}${m.auto ? " \xB7 sent automatically" : ""}</div></summary>
        <pre class="note mt10" style="white-space:pre-wrap;font:inherit;margin:0">${esc(m.body)}</pre>
        ${(m.photos || []).length ? `<div class="grid g4 mt10" style="gap:6px">${m.photos.map((ph) => `<img src="${ph.data}" alt="${esc(ph.name)}" style="width:100%;height:82px;object-fit:cover;border-radius:8px" loading="lazy" decoding="async">`).join("")}</div>` : ""}
      </details>`).join("")}
    </div>
    <div class="tiny dim mt10">A copy of this email is kept with the job and in your documents.</div>
  </div>`;
  };
  var ticketCard = (wo) => {
    if (!wo) return "";
    const tp = ticketProgress(wo);
    return `<div class="card mt18" id="customer-ticket">
    <div class="card-head"><h3>${icon("check")}Your job steps</h3><div class="right">${badge(`${tp.done} of ${tp.total} done`, tp.done === tp.total ? "ok" : "tiger")}</div></div>
    <div class="small muted">Tiger Striped ticks this off as your job moves \u2014 the quote request, the estimate meeting, your contract and timeline, the sale, the material order, the auction, the crew's updates, the sign-off, your satisfaction, your review, then the invoice, your payment and the receipt. You never have to update it.</div>
    <div class="mt12">${bar(tp.pct, 100, "viking", true)}</div>
    <div class="grid g2 mt14" style="gap:8px">
      ${TICKET_STEPS.map((x, i) => {
      const rec2 = ticketStep(wo, x.id);
      return `<div class="flex gap8" style="align-items:center;padding:7px 9px;border:1px solid ${rec2 ? "rgba(255,140,0,.4)" : "var(--line)"};border-radius:10px;background:${rec2 ? "rgba(255,140,0,.06)" : "transparent"}">
          <span style="width:20px;height:20px;border-radius:6px;display:grid;place-items:center;border:1px solid ${rec2 ? "var(--tiger)" : "var(--line)"};color:${rec2 ? "var(--tiger)" : "var(--muted)"};font-size:12.4px;flex:0 0 auto">${rec2 ? icon("check") : i + 1}</span>
          <span class="small" style="font-weight:${rec2 ? "600" : "500"};min-width:0">${esc(x.label)}</span>
          <span class="tiny dim nowrap" style="margin-left:auto">${rec2 ? esc(fmtDate(rec2.at)) : ""}</span>
        </div>`;
    }).join("")}
    </div>
    <div class="note mt12">${icon("home")} ${tp.next ? `Next up: <b>${esc(tp.next.label)}</b>.` : "Every step is done \u2014 thank you for building with Tiger Striped."} Questions? Call the office and quote ${esc(wo.id)}.</div>
  </div>`;
  };
  /* Company figures come from the records on file, never from a fixed
     promotional number. A workspace with two jobs shows two jobs. */
  var allTime = () => {
    const s2 = get();
    const wos = s2.roofing && s2.roofing.workOrders || [];
    const completed = wos.filter((w) => w && w.status === "completed");
    const bids = wos.reduce((n4, w) => n4 + (Array.isArray(w?.auction?.bids) ? w.auction.bids.length : 0), 0);
    const squares = completed.reduce((n4, w) => {
      const id = w?.trade || "roofing";
      const units = Number(w?.bundles) || 0;
      if (id === "roofing") return n4 + units / 3;
      if (id === "siding") return n4 + units;
      return n4;
    }, 0);
    const years = wos.map((w) => {
      const d = new Date(w?.createdAt || w?.quoteAcceptedAt || w?.completedAt || 0);
      return Number.isFinite(d.getTime()) && d.getFullYear() > 2000 ? d.getFullYear() : null;
    }).filter(Boolean);
    return {
      jobs: completed.length,
      squares: Math.round(squares),
      bids,
      since: years.length ? Math.min(...years) : null,
      hasRecord: wos.length > 0,
      liveJobs: wos.length,
      crews: (s2.roofing && s2.roofing.contractors || []).filter((c) => c && !c.removedAt).length
    };
  };
  var contractorFor = (w) => {
    const id = w.auction?.winnerId || w.contractorContract?.contractorId;
    if (!id) return null;
    const list2 = get().roofing.contractors || [];
    return list2.find((c) => c.id === id) || null;
  };
  var GST_NO3 = () => companyGstNo();
  var invTotalOf = (inv) => {
    if (inv && inv.total != null && Number.isFinite(Number(inv.total))) return Number(inv.total);
    const amount = round2(Number(inv?.amount) || 0);
    return round2(amount + round2(amount * 0.05));
  };
  /* The bill on the customer's home page: what their finished jobs were
     invoiced at, so the savings and the refund have a bill to sit against. */
  var billTotalForJobs = (jobs) => round2((jobs || []).filter((w) => w && w.status === "completed").reduce((n4, w) => {
    const invs = (get().invoices || []).filter((i) => i && i.woId === w.id);
    return n4 + invs.reduce((m4, i) => m4 + invTotalOf(i), 0);
  }, 0));
  var invDueOf = (inv) => round2(Math.max(0, invTotalOf(inv) - invoicePaidToDate(inv)));
  var depositDueOf = (inv) => Boolean(inv) && Number(inv.depositPct) > 0 && !inv.depositPaidAt && inv.status !== "paid";
  var payCta = (woId) => reviewForJob(woId) ? "Pay now" : "Review & pay";
  /* Local demo workspaces can record a manual payment without a card reader.
     A deployed office never marks an invoice paid from the customer side. */
  var localDemoHost = () => ["localhost", "127.0.0.1", "[::1]"].includes(String(location.hostname || "").toLowerCase());
  var priceDropNotice = (w) => {
    const a = w?.auction || {};
    const saving = Number(a.customerSaving) || 0;
    if (!(saving > 0)) return "";
    const text = (get().roofing.texts || []).find((t) => t.woId === w.id && t.step === "customer-price-drop");
    return `<div class="note ok mt12">${icon("check")} <b>Your price went down ${money(saving)}.</b> The auction on ${esc(w.address)} closed under the crew budget, so that difference comes off your bill: ${money(a.priceBefore)} \u2192 <b>${money(a.priceAfter)}</b> plus GST. You fund the price on your signed quote, and the saving comes back to you once the job is finished and accepted.${text ? ` We emailed and texted you${text.to ? ` at ${esc(text.to)}` : ""} the moment it happened.` : " We emailed you the moment it happened."}</div>`;
  };
  var payNowRow = (wo) => {
    if (!wo) return "";
    const invs = (get().invoices || []).filter((i) => i.woId === wo.id);
    const due = invs.find((i) => invoiceOpen(i));
    if (due) {
      const topUp = escrowTopUpOf(due) > 5e-3;
      return `<div class="between wrap mt10" style="gap:8px">
      <span class="tiny dim">${esc(due.id)} \xB7 ${money(dueNow(due))} ${topUp ? "change order top-up" : escrowDueOf(due) ? "price into escrow" : depositDueOf(due) ? `payment on signing (${due.depositPct}%)` : "balance"} due incl GST</span>
      <button class="btn viking sm" data-action="cust-pay-open" data-id="${esc(due.id)}">${icon("card")}${topUp ? `Fund top-up \xB7 ${money(dueNow(due))}` : escrowDueOf(due) ? `Fund escrow \xB7 ${money(dueNow(due))}` : `${payCta(wo.id)} \xB7 ${money(dueNow(due))}`}</button>
    </div>`;
    }
    const escrowed = invs.find((i) => i.status === "escrow");
    if (escrowed) {
      const e = escrowForInvoice(escrowed);
      const held = escrowHeldOf(escrowed);
      const material = round2(Number(e?.materialReleased) || 0);
      const paidSupplier = materialInvoicePaidFor(escrowed.woId);
      return `<div class="note mt8">${icon("lock")} <b>Paid in full into escrow \xB7 ${money(invTotalOf(escrowed))}.</b> ${paidSupplier ? `Tiger Striped has received only the exact material invoice ${money(material)}.` : "No material money has left escrow because Tiger Striped has not paid the supplier invoice for this job in full."} ${money(held)} stays in escrow. It does not release when the crew signs off: Tiger Striped and you must both accept the finished work before the completion money leaves escrow.${e ? ` Escrow ${esc(e.id)}.` : ""}</div>`;
    }
    const paid = invs.find((i) => i.status === "paid");
    if (paid) return `<div class="tiny dim mt8" style="color:var(--ok)">${icon("check")} Paid in full \xB7 ${money(invTotalOf(paid))} \xB7 receipt in your documents</div>`;
    return "";
  };
  /* The same escrow statement as a PDF the customer can keep, with the top-up
     movements included in the running balance. The date filter is applied to the
     movements, while "still held" stays the current escrow balance. */
  var escrowStatementFilters = {};
  var escrowStatementRange = (wo) => {
    const f = wo?.id ? escrowStatementFilters[wo.id] : null;
    let from = /^\d{4}-\d{2}-\d{2}$/.test(String(f?.from || "")) ? String(f.from) : "";
    let to = /^\d{4}-\d{2}-\d{2}$/.test(String(f?.to || "")) ? String(f.to) : "";
    if (from && to && from > to) [from, to] = [to, from];
    const label = from || to ? `${from ? fmtDate(from, true) : "The beginning"} to ${to ? fmtDate(to, true) : "today"}` : "All dates";
    return { from, to, label };
  };
  var escrowStatementPdfData = (wo, list2, range = { from: "", to: "" }) => {
    wo = wo || {};
    const order = { funded: 0, "top-up": 1, materials: 2, released: 3, refund: 4 };
    const labelFor = (kind) => kind === "funded" ? "Paid into escrow" : kind === "top-up" ? "Change order top-up paid in" : kind === "materials" ? "Paid out for materials" : kind === "refund" ? "Savings refunded to you" : "Paid out on job completion";
    const allRows = [];
    let held = 0;
    let topUpDue = 0;
    list2.forEach((inv) => {
      const e = escrowForInvoice(inv);
      if (!e && !inv.escrowRequired && !inv.escrowId) return;
      held = round2(held + escrowHeldOf(inv));
      topUpDue = round2(topUpDue + escrowTopUpOf(inv));
      escrowEventsFor(e).forEach((event) => {
        const amount = round2(Number(event.amount) || 0);
        if (!(amount > 5e-3)) return;
        allRows.push({
          date: event.at || inv.issued || "",
          ref: inv.id,
          desc: labelFor(event.kind),
          kind: event.kind,
          inAmount: event.kind === "funded" || event.kind === "top-up" ? amount : 0,
          outAmount: event.kind === "materials" || event.kind === "released" || event.kind === "refund" ? amount : 0,
          order: order[event.kind] == null ? 9 : order[event.kind]
        });
      });
    });
    allRows.sort((a, b) => String(a.date).slice(0, 10) === String(b.date).slice(0, 10) ? a.order - b.order : String(a.date) < String(b.date) ? -1 : 1);
    const from = range.from || "0000-01-01";
    const to = range.to || "9999-12-31";
    const opening = round2(allRows.filter((r) => String(r.date).slice(0, 10) < from).reduce((n4, r) => n4 + r.inAmount - r.outAmount, 0));
    const selected = allRows.filter((r) => {
      const day = String(r.date).slice(0, 10);
      return day >= from && day <= to;
    });
    let running = opening;
    selected.forEach((r) => {
      running = round2(running + r.inAmount - r.outAmount);
      r.balance = running;
    });
    const sum = (kind) => round2(selected.filter((r) => r.kind === kind).reduce((n4, r) => n4 + r.inAmount + r.outAmount, 0));
    const period = {
      from: range.from || "",
      to: range.to || "",
      label: range.from || range.to ? `${range.from ? fmtDate(range.from, true) : "The beginning"} to ${range.to ? fmtDate(range.to, true) : "today"}` : "All dates"
    };
    return {
      customer: {
        name: String(wo.customer || "Customer"),
        email: wo.customerEmail || "",
        address: [wo.address, wo.city].filter(Boolean).join(", ")
      },
      asOf: range.to || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      period,
      gstNo: typeof companyGstNo === "function" ? companyGstNo() : "",
      rows: selected,
      summary: {
        /* The statement explains the escrow in the customer's own numbers:
           the bill, the savings added on top of it, the price that goes in
           and the refund those savings bring at completion. */
        ...(() => {
          let bill = 0;
          let price = 0;
          let refund = 0;
          list2.forEach((inv) => {
            const e = escrowForInvoice(inv);
            if (!e && !inv.escrowRequired && !inv.escrowId) return;
            bill = round2(bill + invTotalOf(inv));
            /* The price on the quote is what the customer actually funded.
               The refund is the savings that came back at completion, so it
               is the savings even on an older invoice with no written rate. */
            price = round2(price + Math.max(escrowFundedOf(e), escrowTargetOf(inv)));
            refund = round2(refund + (Number(e?.refundedAmount) || 0));
          });
          const savings = round2(Math.max(price - bill, refund));
          return { bill, quote: round2(bill + savings), savings, refund };
        })(),
        paidIn: sum("funded"),
        topUpPaid: sum("top-up"),
        material: sum("materials"),
        completion: sum("released"),
        held,
        topUpDue,
        opening,
        closing: running
      },
      note: `${period.label === "All dates" ? "Every escrow movement to date is shown." : `Only the movements from ${period.label} are shown. The balance brought forward includes everything before that date.`} The exact supplier invoice is paid out for materials only after Tiger Striped has paid the supplier. The completion balance is paid out only after the customer and Tiger Striped accept the finished work. Change order top-ups stay held until the changed work is accepted.`
    };
  };
  /* Escrow, in the customer's own words. It is the safest way to pay for a
     roof for both sides because neither side has to trust the other's promise:
     the money is already in the account, and the rules decide when it moves. */
  var escrowExplainerCard = () => `<div class="card mt18" id="customer-escrow-explained">
    <div class="card-head"><h3>${icon("lock")}Why escrow is the safest way to pay</h3><div class="right">${badge("Protects you and the crew", "viking")}</div></div>
    <div class="grid g3 mt12" style="gap:16px">
      <div><div class="eyebrow">For you</div><div class="small muted mt6">Your money goes into escrow after the crew is awarded, not into a contractor's pocket. Tiger Striped can draw only the exact supplier invoice for materials, and only after it has paid that supplier in full. The rest stays locked until you and Tiger Striped both accept the finished work. If the work is not right, you do not accept it, and the completion money does not move.</div></div>
      <div><div class="eyebrow">For Tiger Striped and the crew</div><div class="small muted mt6">The job is funded before the crew starts, so nobody is financing your roof out of pocket or chasing a cheque after the fact. We pay the supplier with our own money first, then recover exactly that invoice from escrow. The completion balance is paid only when the work is finished and accepted \u2014 the same standard we hold our own crew to.</div></div>
      <div><div class="eyebrow">For both of you</div><div class="small muted mt6">There is no cash handoff and no "trust me" payment. Every movement in and out of escrow is dated, recorded on the job and tied to a supplier invoice or an acceptance. You get a final receipt for the full amount, and Tiger Striped gets a clean, funded job with the supplier paid.</div></div>
    </div>
    <div class="note mt14">${icon("shield")} <b>The short version:</b> you are never paying for work that is not done, and the crew is never working on a promise. The money is already there, the supplier is paid first, and the balance releases only when you and Tiger Striped both accept the finished roof.</div>
  </div>`;
  /* The customer's escrow statement: every figure from the day they paid in
     to the day the job finished, in one place next to their invoices. */
  var escrowStatementCard = (wo, list2) => {
    const rows = list2.map((inv) => ({ inv, e: escrowForInvoice(inv) })).filter((r) => r.e || r.inv.escrowRequired || r.inv.escrowId);
    if (!rows.length) return "";
    const range = escrowStatementRange(wo);
    const data = escrowStatementPdfData(wo, list2, range);
    const required = round2(rows.reduce((n4, r) => n4 + escrowTargetOf(r.inv), 0));
    const fundedAll = round2(rows.reduce((n4, r) => n4 + escrowFundedOf(r.e), 0));
    const funded = data.summary.paidIn;
    const material = data.summary.material;
    const held = round2(rows.reduce((n4, r) => n4 + escrowHeldOf(r.inv), 0));
    const topUp = round2(rows.reduce((n4, r) => n4 + escrowTopUpOf(r.inv), 0));
    const topUpPaid = data.summary.topUpPaid;
    const released = data.summary.completion;
    const line2 = (r) => {
      const status2 = r.e?.status === "released" ? ["Released", "ok"] : escrowTopUpOf(r.inv) > 5e-3 ? ["Top-up due", "warn"] : escrowFundedOf(r.e) > 0 ? ["In escrow", "warn"] : ["Awaiting payment", "muted"];
      const materialOut = round2(Number(r.e?.materialReleased) || 0);
      const releasedOut = round2(Number(r.e?.releasedAmount) || 0);
      const refundedOut = round2(Number(r.e?.refundedAmount) || 0);
      const topUpEvents = escrowEventsFor(r.e).filter((x) => x.kind === "top-up");
      const topUpLine = round2(topUpEvents.reduce((m4, x) => m4 + (Number(x.amount) || 0), 0));
      const topUpWhen = topUpEvents.length ? ` on ${esc(fmtDate(topUpEvents[topUpEvents.length - 1].at))}` : "";
      const materialWhen = r.e?.materialReleasedAt ? ` on ${esc(fmtDate(r.e.materialReleasedAt))}` : "";
      const releasedWhen = r.e?.releasedAt ? ` on ${esc(fmtDate(r.e.releasedAt))}` : "";
      return `<div class="list-item contract-row">
      <div class="ico">${icon("lock")}</div>
      <div class="main">
        <div class="t">Escrow \xB7 ${esc(r.inv.id)} ${badge(status2[0], status2[1])}</div>
        <div class="s">Paid in ${money(escrowFundedOf(r.e))} of ${money(escrowTargetOf(r.inv))} quote price required${topUpLine > 5e-3 ? ` (includes ${money(topUpLine)} top-up paid in${topUpWhen})` : ""} \xB7 paid out for materials ${money(materialOut)}${materialWhen} \xB7 ${money(escrowHeldOf(r.inv))} still held${releasedOut > 5e-3 ? ` \xB7 paid out on job completion ${money(releasedOut)}${releasedWhen}` : ""}${refundedOut > 5e-3 ? ` \xB7 refunded to you ${money(refundedOut)}${releasedWhen}` : ""}${escrowTopUpOf(r.inv) > 5e-3 ? ` \xB7 ${money(escrowTopUpOf(r.inv))} change order top-up due` : ""}</div>
      </div>
    </div>`;
    };
    return `<div class="card mt14">
      <div class="card-head"><h3>${icon("lock")}Escrow statement</h3><div class="right">${wo ? `<button class="btn ghost xs" data-action="cust-escrow-email-open" data-id="${esc(wo.id)}">${icon("send")}Email statement</button><button class="btn ghost xs" data-action="cust-escrow-statement" data-id="${esc(wo.id)}">${icon("download")}Download PDF</button>` : ""}${badge(topUp > 5e-3 ? "Top-up due" : held > 5e-3 ? "Holding" : fundedAll > 5e-3 ? "Released" : "Not funded", topUp > 5e-3 || held > 5e-3 ? "warn" : "ok")}</div></div>
      <div class="grid g2 mt12">
        ${field({ label: "Statement from", id: "es-from", type: "date", value: range.from, hint: "Leave blank to start at the first movement" })}
        ${field({ label: "Statement to", id: "es-to", type: "date", value: range.to, hint: "Leave blank to end today" })}
      </div>
      <div class="btn-row mt8">
        <button class="btn subtle sm" data-action="cust-escrow-filter" data-id="${esc(wo ? wo.id : "")}">${icon("calendar")}Apply dates</button>
        <button class="btn ghost sm" data-action="cust-escrow-clear" data-id="${esc(wo ? wo.id : "")}">${icon("refresh")}All dates</button>
        <span class="tiny dim">Showing: ${esc(data.period.label)}</span>
      </div>
      <div class="receipt mt8">
        ${data.summary.bill > 5e-3 ? kv("Bill for the job", money(data.summary.bill)) : ""}
        ${data.summary.savings > 5e-3 ? kv("Your savings added on top", `${money(data.summary.savings)} \xB7 this is your refund at completion`) : ""}
        ${kv("Escrow required", money(data.summary.quote || required))}
        ${range.from || range.to ? kv("Balance brought forward", money(data.summary.opening)) : ""}
        ${kv(range.label === "All dates" ? "Paid in by you" : "Paid in during this period", money(funded))}
        ${topUpPaid > 5e-3 ? kv("Change order top-ups paid in", money(topUpPaid)) : ""}
        ${kv("Paid out for materials", `${money(material)}${material > 5e-3 ? " \xB7 exact supplier invoice, already paid by Tiger Striped" : " \xB7 waits for Tiger Striped to pay the supplier invoice"}`)}
        ${kv("Still held until completion", money(held))}
        ${topUp > 5e-3 ? kv("Change order top-up due", money(topUp)) : ""}
        ${released > 5e-3 ? kv("Paid out on job completion", `${money(released)} \xB7 final receipt in your documents`) : ""}
        ${data.summary.refund > 5e-3 ? kv("Refunded to you at completion", `${money(data.summary.refund)} \xB7 paid back to you, not kept in escrow`) : ""}
        ${range.from || range.to ? kv("Balance at end of period", money(data.summary.closing)) : ""}
      </div>
      <div class="mt10">${rows.map(line2).join("")}</div>
      <div class="note mt10">${topUp > 5e-3 ? `A change order raised the bill. The ${money(topUp)} top-up is still owed; the extra stays held until the changed work is complete and accepted by you and Tiger Striped, then it is paid out and your final receipt is filed.` : held > 5e-3 ? `Your money is in escrow. ${material > 5e-3 ? `Only the ${money(material)} exact supplier invoice has been paid out to Tiger Striped.` : "No material money has been paid out yet because Tiger Striped must first pay the supplier invoice for this job in full."} The ${money(held)} left in escrow does not release when the crew signs off. It releases only when you and Tiger Striped both accept the finished work to a high standard, and your final receipt is filed then. Any savings above your finished bill are refunded to you at the same time.` : fundedAll > 5e-3 ? `This escrow is closed. ${money(material)} was paid out for materials while the work ran and ${money(released)} was paid out after you and Tiger Striped accepted the finished job, with the final receipt in your documents.` : `This escrow has not been paid into yet. The full invoice is paid into escrow after the award. Tiger Striped can draw only the exact supplier invoice after it has paid the supplier in full, and the completion balance follows only after you and Tiger Striped accept the finished work.`}</div>
    </div>`;
  };
  /* The customer's own completion acceptance. Tiger Striped's acceptance and the
     customer's acceptance are both required before completion money releases. */
  var completionAcceptanceOf = (wo) => wo?.completionAcceptance || {};
  var completionAcceptanceCard = (wo) => {
    if (!wo || !isJobComplete(wo)) return "";
    const a = completionAcceptanceOf(wo);
    if (a.customerAt) {
      return `<div class="card mt14" id="customer-completion-accept">
        <div class="card-head"><h3>${icon("shield")}Completed work accepted</h3><div class="right">${badge("Accepted by you", "ok")}</div></div>
        <div class="small muted">You accepted the finished work on ${esc(fmtDate(a.customerAt))}. ${a.officeAt ? `Tiger Striped accepted it on ${esc(fmtDate(a.officeAt))}, so the completion money can release from escrow.` : "Tiger Striped's acceptance is still needed before the completion money leaves escrow. The workmanship warranty and your other rights are unaffected."}</div>
        ${(() => {
          if (!jobEscrowReleased(wo)) return "";
          const jr = jobRatingFor(wo.id);
          const starsText = (n4) => `${`\u2605`.repeat(Math.max(0, Math.min(5, Number(n4) || 0)))}${`\u2606`.repeat(Math.max(0, 5 - Math.max(0, Math.min(5, Number(n4) || 0))))}`;
          if (jr) return `<div class="small mt10">${icon("star")} Your rating: work ${starsText(jr.workStars)} \xB7 Tiger Striped ${starsText(jr.stars)}</div>`;
          return `<div class="btn-row mt12"><button class="btn primary sm" type="button" data-action="cust-job-rating-open" data-id="${esc(wo.id)}">${icon("star")}Rate this job &amp; Tiger Striped</button></div>`;
        })()}
      </div>`;
    }
    return `<div class="card mt14" id="customer-completion-accept">
      <div class="card-head"><div><h3>${icon("shield")}Your finished job is waiting for your acceptance</h3><div class="tiny dim mt4">${esc(wo.id)} \xB7 ${esc(wo.address || "Your property")}</div></div><div class="right">${badge("Your acceptance needed", "warn")}</div></div>
      <div class="small muted">The crew has signed the work complete. Tiger Striped does not get the completion money from escrow until you and Tiger Striped both accept the finished work. Read the daily photos and the closing note, look over the property, and report anything that is not right. If something is wrong, do not accept it \u2014 Tiger Striped must fix it and have it inspected before the completion money releases.</div>
      <div class="receipt mt10">
        ${kv("Your acceptance", a.customerAt ? fmtDate(a.customerAt) : "Needed")}
        ${kv("Tiger Striped acceptance", a.officeAt ? fmtDate(a.officeAt) : "Needed")}
        ${kv("Completion money", `${money(round2((get().invoices || []).filter((i) => i && i.woId === wo.id).reduce((sum, i) => sum + escrowHeldOf(i), 0)))} still held in escrow`)}
      </div>
      <div class="btn-row mt12"><button class="btn viking sm" data-action="cust-completion-open" data-id="${esc(wo.id)}">${icon("check")}Work accepted</button><a class="btn ghost sm" href="#/customer-progress/${esc(wo.id)}">${icon("camera")}Review the photos</a><a class="btn ghost sm" href="#/customer-documents/${esc(wo.id)}">${icon("file")}Open documents</a></div>
    </div>`;
  };
  function documents2(param) {
    const jobId = String(param || "").trim();
    const cust = customerForPage(jobId);
    if (!cust) return login3();
    const s2 = get();
    const officePreview = s2.role !== "customer";
    /* A crew login reads the work, never the homeowner's invoices and payments. */
    if (s2.role === "worker") {
      return {
        title: "Documents",
        eyebrow: "Crew",
        html: `
        <div class="crumbs"><a href="#/job/${esc(jobId)}">${esc(jobId)}</a> / Documents</div>
        <div class="page-head">
          <div><h1>Invoices stay with the office</h1><div class="lede">The homeowner's invoices, receipts and payments are between them and Tiger Striped. Your job file carries the work: the daily log, the pictures and the safety papers.</div></div>
          <div class="actions"><a class="btn ghost" href="#/job/${esc(jobId)}">${icon("hammer")}Open the job</a><a class="btn ghost" href="#/customer-progress/${esc(jobId)}">${icon("camera")}Progress &amp; photos</a></div>
        </div>
        <div class="card"><div class="note">${icon("lock")} Nothing on this page shows the homeowner's bill or the partner's pay. Ask the office if you need a copy of a signed paper.</div></div>`
      };
    }
    const allJobs = myJobs(cust);
    const selected = jobId ? allJobs.find((w) => w.id === jobId) : null;
    const jobs = selected ? [selected] : allJobs;
    const invoices = (s2.invoices || []).filter((i) => jobs.some((w) => w.id === i.woId)).sort((a, b) => new Date(b.issued || 0) - new Date(a.issued || 0));
    const invoiceIds = new Set(invoices.map((i) => i.id));
    const sentReceipts = (s2.roofing.receipts || []).filter((r) => r.sentAt && jobs.some((w) => w.id === r.jobId) && Number(r.total ?? r.amount ?? 0) > 0 && !invoiceIds.has(r.invoiceId) && !invoiceIds.has(r.id));
    const invoiceReceiptCount = invoices.filter((i) => i.status === "paid" || i.depositPaidAt || i.status === "escrow").length;
    const jobIds = [.../* @__PURE__ */ new Set([...invoices.map((i) => i.woId), ...sentReceipts.map((r) => r.jobId)])];
    const fileRow = (inv, kind) => {
      const isReceipt = kind === "receipt";
      const interimEscrow = isReceipt && inv.status === "escrow";
      const title = isReceipt ? `${interimEscrow ? "Interim escrow receipt" : "Payment receipt"} \xB7 ${esc(inv.id)}` : `Invoice \xB7 ${esc(inv.id)}`;
      const sub = isReceipt ? inv.status === "paid" ? `Paid ${money(invoicePaidToDate(inv))} on ${esc(fmtDate(inv.paidAt || ""))} \xB7 ${esc(inv.method || "card")} \xB7 balance $0.00` : interimEscrow ? `${money(invoicePaidToDate(inv))} paid into escrow ${esc(fmtDate(inv.escrowPaidAt || ""))} \xB7 ${money(escrowHeldOf(inv))} held until completion \xB7 final receipt follows` : `Payment on signing ${money(invoicePaidToDate(inv))} paid ${esc(fmtDate(inv.depositPaidAt || ""))} \xB7 ${money(invDueOf(inv))} balance due on completion` : inv.status === "escrow" ? `Issued ${esc(fmtDate(inv.issued))} \xB7 total ${money(invTotalOf(inv))} \xB7 paid into escrow \xB7 ${money(escrowHeldOf(inv))} held until completion${escrowTopUpOf(inv) > 5e-3 ? ` \xB7 ${money(escrowTopUpOf(inv))} change order top-up due` : ""} \xB7 by ${esc(inv.createdBy || "Tiger Striped")}` : `Issued ${esc(fmtDate(inv.issued))} \xB7 total ${money(invTotalOf(inv))}${dueNow(inv) ? ` \xB7 ${money(dueNow(inv))} ${escrowDueOf(inv) ? "full invoice into escrow" : depositDueOf(inv) ? "payment on signing" : "balance"} due ${esc(fmtDate(depositDueOf(inv) ? inv.depositDue || inv.issued : inv.due))}` : " \xB7 paid in full"} \xB7 by ${esc(inv.createdBy || "Tiger Striped")}`;
      return `<div class="list-item contract-row">
      <div class="ico">${icon(isReceipt ? "check" : "bill")}</div>
      <div class="main">
        <div class="t">${title} ${badge(isReceipt ? interimEscrow ? "Interim receipt" : "Receipt" : inv.status === "paid" ? "Paid" : inv.status === "escrow" ? "In escrow" : depositDueOf(inv) ? "Payment on signing due" : "Balance due", isReceipt || inv.status === "paid" || inv.status === "escrow" ? "ok" : "warn")}</div>
        <div class="s">${sub}</div>
      </div>
      <div class="right flex gap6 wrap">
        ${!isReceipt && invoiceOpen(inv) && !officePreview ? `<button class="btn xs viking" data-action="cust-pay-open" data-id="${esc(inv.id)}">${icon("card")}${payCta(inv.woId)}</button>` : ""}
        <button class="btn xs ghost" data-action="${isReceipt ? "cust-receipt-open" : "cust-invoice-open"}" data-id="${esc(inv.id)}">${icon("eye")}Open</button>
        <button class="btn xs subtle" data-action="${isReceipt ? "cust-receipt-save" : "cust-invoice-save"}" data-id="${esc(inv.id)}">${icon("file")}Save a copy</button>
      </div>
    </div>`;
    };
    const receiptRow = (rec2) => `<div class="list-item contract-row">
    <div class="ico">${icon("bill")}</div>
    <div class="main">
      <div class="t">Receipt \xB7 ${esc(rec2.id)} ${badge("Receipt", "ok")}</div>
      <div class="s">Issued ${esc(fmtDate(rec2.at))} \xB7 ${(rec2.items || []).length} line${(rec2.items || []).length === 1 ? "" : "s"} \xB7 ${money(rec2.total ?? rec2.amount ?? 0)}</div>
    </div>
    <div class="right flex gap6 wrap">
      <button class="btn xs ghost" data-action="cust-receipt-file-open" data-id="${esc(rec2.id)}">${icon("eye")}Open</button>
      <button class="btn xs subtle" data-action="cust-receipt-file-save" data-id="${esc(rec2.id)}">${icon("file")}Save a copy</button>
    </div>
  </div>`;
    const cards = jobIds.map((woId) => {
      const wo = jobs.find((w) => w.id === woId) || {};
      const list2 = invoices.filter((i) => i.woId === woId);
      const sent = sentReceipts.filter((r) => r.jobId === woId);
              const rows = [...list2.map((inv) => `${fileRow(inv, "invoice")}${inv.status === "paid" || inv.depositPaidAt || inv.status === "escrow" ? fileRow(inv, "receipt") : ""}`), ...sent.map(receiptRow)].join("");
      return `<div class="card mt18">
      <div class="card-head">
        <div><h3>${esc(wo.address || "Your property")}</h3><div class="tiny dim mt4">${esc(wo.city || "")}${wo.city ? ", AB" : ""}${roofPitchOf(wo) ? ` \xB7 ${roofPitchOf(wo)}/12 pitch` : ""} \xB7 ${esc(woId)}</div></div>
        <div class="right">${badge(list2.some((i) => invoiceOpen(i)) ? "Amount due" : list2.some((i) => i.status === "escrow") ? "In escrow" : "Paid in full", list2.some((i) => invoiceOpen(i)) ? "warn" : "ok")}</div>
      </div>
      ${sameRecordLinks(wo, { skipDocuments: true, bare: true })}
      <div class="mt10">${rows}</div>
      ${completionAcceptanceCard(wo)}
      ${escrowStatementCard(wo, list2)}
      ${(() => {
        const due = list2.filter((i) => invoiceOpen(i));
        if (!due.length) return `<div class="tiny dim mt10" style="color:var(--ok)">${icon(list2.some((i) => i.status === "escrow") ? "lock" : "check")} ${list2.some((i) => i.status === "escrow") ? "Paid in full into escrow. The balance releases only after you and Tiger Striped accept the finished work, with your final receipt." : "Everything on this job is paid in full."}</div>`;
        if (due.length === 1) return "";
        const owed = due.reduce((n4, i) => n4 + dueNow(i), 0);
        return `<div class="between wrap mt12" style="gap:8px">
          <span class="tiny dim">${due.length} invoices open \xB7 ${money(owed)} due incl GST</span>
          ${!officePreview ? `<div class="flex gap6 wrap">${due.map((i) => `<button class="btn viking sm" data-action="cust-pay-open" data-id="${esc(i.id)}">${icon("card")}Pay ${esc(i.id)} \xB7 ${money(dueNow(i))}</button>`).join("")}</div>` : ""}
        </div>`;
      })()}
    </div>`;
    }).join("");
    const totalDue = invoices.filter((i) => invoiceOpen(i)).reduce((n4, i) => n4 + dueNow(i), 0);
    const paidTotal = invoices.reduce((n4, i) => n4 + invoicePaidToDate(i), 0);
    /* For a finished job the page says the same three things the escrow
       statement says: the bill, the savings added on top and the refund.
       The figures come from the same data the statement PDF uses. */
    const finishedMoney = jobs.filter((w) => w && isJobComplete(w) && invoices.some((i) => i.woId === w.id)).reduce((acc, w) => {
      const list2 = invoices.filter((i) => i.woId === w.id);
      const data = escrowStatementPdfData(w, list2, { from: "", to: "" });
      acc.bill = round2(acc.bill + data.summary.bill);
      acc.savings = round2(acc.savings + data.summary.savings);
      acc.refund = round2(acc.refund + data.summary.refund);
      return acc;
    }, { bill: 0, savings: 0, refund: 0 });
    return {
      title: officePreview ? "Customer documents" : "Your documents",
      eyebrow: officePreview ? "Office view \xB7 Customer portal" : "Customer portal",
      html: `
      <div class="crumbs">${officePreview ? `<a href="#/job/${esc(jobId)}">${esc(jobId)}</a> / Customer documents` : `<a href="#/customer">Your home</a> / Your documents`}</div>
      ${officePreview ? `<div class="note mb18">${icon("eye")} <b>Office view.</b> This is the customer's documents page for ${esc(jobId)}. Payment buttons are hidden here; the office records payments from the job.</div>` : ""}
      <div class="page-head">
        <div>
          <h1>${officePreview ? "Customer documents" : "Your documents"}</h1>
          <div class="lede">Every invoice Tiger Striped issues on your job lands here, and its receipt appears the moment it is paid. Open one to read it or save a copy for your own records \u2014 these are your copies, kept for as long as you need them.</div>
        </div>
        <div class="actions">
          ${officePreview ? `<a class="btn ghost" href="#/job/${esc(jobId)}">${icon("hammer")}Back to the job</a><a class="btn ghost" href="#/customer-progress/${esc(jobId)}">${icon("camera")}Customer progress</a>` : `<button class="btn ghost" data-action="cust-crew-complaint-open">${icon("alert")}Log a dispute</button><a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a><a class="btn ghost" href="#/customer-contracts">${icon("file")}Your contracts</a>`}
        </div>
      </div>

      ${invoices.length || sentReceipts.length ? `<div class="grid g3">
        ${kv("Invoices on file", String(invoices.length))}
        ${invoiceReceiptCount + sentReceipts.length ? kv("Receipts from the office", String(invoiceReceiptCount + sentReceipts.length)) : ""}
        ${kv("Paid to date", money(paidTotal))}
        ${kv("Outstanding", money(totalDue))}
      </div>
      ${finishedMoney.bill > 5e-3 ? `<div class="grid g3 mt12" id="cust-docs-money">
        ${kv("Bill for the job", money(finishedMoney.bill))}
        ${kv("Your savings added on top", money(finishedMoney.savings))}
        ${kv("Refunded to you at completion", money(finishedMoney.refund))}
      </div>` : ""}` : ""}

      ${invoices.length || sentReceipts.length ? cards : `<div class="card">
        <div class="empty"><b>No invoices yet</b>Your invoice appears here as soon as the office issues it \u2014 and the receipt follows the payment. Contracts are on your contracts page in the meantime.</div>
        <div class="btn-row mt14"><a class="btn primary" href="#/customer-contracts">${icon("file")}Your contracts</a><a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a></div>
      </div>`}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Kept for your records</h3></div>
        <div class="small muted">Invoices show the work, the subtotal, the 5% GST and the total \u2014 the same figures Tiger Striped files with the Canada Revenue Agency. A receipt is issued for every payment: a payment on signing shows the balance still due, and the final receipt shows the balance as zero. Both carry the GST number, the job address and the date, which is what an insurer or a lender will ask for years from now.</div>
        <div class="receipt mt14">
          ${kv("Office line", "1-587-914-6423")}
          ${kv("Email", "office@tigerstriped.ca")}
          ${GST_NO3() ? kv("GST no", GST_NO3()) : ""}
        </div>
      </div>`
    };
  }
  function disputes() {
    const s2 = get();
    const lo = signedCustomer();
    if (!lo) return login3();
    const myJobIds = new Set(myJobs(lo).map((w) => w && w.id).filter(Boolean));
    const mine = (s2.roofing.disputes || []).filter((d) => {
      if (!d) return false;
      if (d.customerEmail && lo.email) return String(d.customerEmail).toLowerCase() === String(lo.email).toLowerCase();
      if (d.woId && myJobIds.has(d.woId)) return true;
      return !d.customerEmail && !d.woId && String(d.customer || "").toLowerCase() === String(lo.name || "").toLowerCase();
    }).slice().sort((a, b) => new Date(b.openedAt) - new Date(a.openedAt));
    const active = mine.filter((d) => d.status !== "resolved");
    const morale = active.length ? Math.round(active.reduce((n4, d) => n4 + (Number(d.morale) || 0), 0) / active.length) : 100;
    const openLabel = (d) => d.status === "resolved" ? ["Resolved", "ok"] : d.status === "escalated" ? ["With the owner", "bad"] : ["Open", "warn"];
    const officePlain = (h, dispute) => h.customerText || ({
      listen: "We hear you. The office is listening, and the crew is not going to argue with you.",
      fix: "We are sending the crew lead and a crew back to put it right.",
      credit: dispute.credit ? `We have put ${money(dispute.credit)} against your invoice.` : "We are putting money against your invoice.",
      plan: "We have put the plan in writing, with names and dates."
    }[h.move] || "The Tiger Striped office is handling this.");
    const line2 = (h, dispute) => `<div class="room-line ${h.role === "office" ? "office" : "customer"}">
    <div class="room-meta">${h.role === "office" ? "Tiger Striped" : "You"} \xB7 ${fmtDateTime(h.at)}</div>
    <div class="room-text">${esc(h.role === "office" ? officePlain(h, dispute) : h.text)}</div>
  </div>`;
    return {
      title: "Disputes & morale",
      eyebrow: "Your voice",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("You are heard", "viking")}${badge("The office answers, not the crew", "ok")}</div>
          <h1>Disputes &amp; morale</h1>
          <div class="lede">If something is not going right on your job, put it on the record here. You deal with the Tiger Striped office, not the crew. Every conversation moves how you feel about the job \u2014 and the office can see it too.</div>
        </div>
        <div class="actions"><button class="btn primary" data-action="cust-crew-complaint-open">${icon("plus")}Log a dispute</button><a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a></div>
      </div>

      ${active.length ? `<div class="card morale-overview">
        <div class="card-head"><h3>How you are feeling about the job</h3><div class="right">${badge(`${morale}/100 \xB7 ${moraleLabel(morale)}`, moraleTone(morale))}</div></div>
        ${moraleBar(morale)}
        <div class="small muted mt10">Full means you are happy with how this is going. Empty means you are ready to walk. The bar moves as the office talks, listens and makes things right. It is not a score you have to manage \u2014 it is how the conversation is landing.</div>
      </div>` : ""}

      <div class="card mt18">
        <div class="card-head"><h3>Your disputes</h3><div class="right">${badge(`${mine.length} on file`, mine.length ? "muted" : "ok")}</div></div>
        ${mine.length ? `<div class="col gap14 mt12">${mine.map((d) => {
        const [status2, tone] = openLabel(d);
        const w = myJobs(lo).find((x) => x.id === d.woId);
        const history2 = Array.isArray(d.history) ? d.history.slice(-6) : [];
        return `<div class="card" style="background:rgba(255,255,255,.025)">
            <div class="between wrap">
              <div class="flex gap8 wrap" style="align-items:center">
                ${badge(status2, tone)}${d.category ? badge(d.category, "tiger") : ""}
                <span class="tiny dim">${esc(d.id)} \xB7 opened ${fmtDateTime(d.openedAt)}</span>
              </div>
              <span class="tiny dim">${esc(d.woId)} \xB7 ${esc(w?.address || d.address)}, ${esc(w?.city || d.city)}</span>
            </div>
            <div class="small mt8" style="font-weight:600">${esc(d.complaint)}</div>
            ${moraleBar(d)}
            ${history2.length ? `<div class="room-chat mt12">${history2.map((h) => line2(h, d)).join("")}</div>` : ""}
            ${d.status === "resolved" ? `<div class="note mt12">${icon("check")} <b>Closed.</b> ${esc(d.resolution?.note || "The office resolved this with you.")}${d.resolution?.amount ? ` ${money(d.resolution.amount)} came off the job.` : ""}</div>` : d.status === "escalated" ? `<div class="note bad mt12">${icon("alert")} This is with the owner now. You will get a personal call, not another crew visit.</div>` : `<div class="note mt12">${icon("chat")} The office is handling this. You can add another dispute if something new comes up, and you will see every reply here.</div>`}
          </div>`;
      }).join("")}</div>` : `<div class="empty mt14"><b>Nothing on the record</b>If a crew leaves a mess, the work is not what you agreed, or someone on site behaves badly, log it here. The office takes it from there.<div class="btn-row mt12"><button class="btn primary" data-action="cust-crew-complaint-open">${icon("plus")}Log a dispute</button></div></div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>What happens after you log it</h3><div class="right">${badge("A real person, not a bot", "viking")}</div></div>
        <div class="grid g3 mt12">
          <div><div class="hs-kicker">1 \xB7 The record</div><div class="small mt6">Your complaint goes into the office register with the date, the job and the crew. Nothing is deleted, even after it is fixed.</div></div>
          <div><div class="hs-kicker">2 \xB7 The conversation</div><div class="small mt6">The office chooses how to approach it \u2014 listening, sending the crew back, putting a plan in writing, or money off. Different people need different things.</div></div>
          <div><div class="hs-kicker">3 \xB7 The close</div><div class="small mt6">When you are satisfied, the file closes with the outcome and any credit written down. The crew is not charged back.</div></div>
        </div>
      </div>`
    };
  }
  function progress(param) {
    const jobId = String(param || "").trim();
    const c = customerForPage(jobId);
    if (!c) return login3();
    const s2 = get();
    const officePreview = s2.role !== "customer";
    const crewView = s2.role === "worker";
    const allJobs = myJobs(c);
    const selected = jobId ? allJobs.find((w) => w.id === jobId) : null;
    const jobs = selected ? [selected] : allJobs;
    const reports = (s2.roofing.dailyProgress || []).filter((r) => jobs.some((w) => w.id === r.woId)).sort((a, b) => new Date(b.at) - new Date(a.at));
    const pctOf2 = (wo) => {
      const last = reports.find((r) => r.woId === wo.id);
      if (last && last.pct != null) return Math.max(0, Math.min(100, Math.round(Number(last.pct) || 0)));
      const done = Object.values(wo.installed || {}).reduce((n4, v) => n4 + (Number(v) || 0), 0);
      const total = Number(wo.bundles) || 0;
      return total ? Math.max(0, Math.min(100, Math.round(done / total * 100))) : 0;
    };
    const tilesOf = (r) => (r.photosData || []).map((src, i) => `<a href="${src}" target="_blank" rel="noopener" title="Open full size \xB7 ${esc((r.photos || [])[i] || "Progress photo")}"><img src="${src}" alt="Progress photo ${i + 1}" loading="lazy" decoding="async"></a>`).join("");
    /* The homeowner's own copy of the picture email, kept on the same daily
       log the office reads. Only their own copy is here, never the office's. */
    const emailCopy = (r) => {
      const day = r.photoDate || String(r.at || "").slice(0, 10);
      const mine = String(c.email || "").toLowerCase();
      const mails = (s2.roofing.emails || []).filter((m) => m && m.woId === r.woId && String(m.step || "").indexOf("eod") === 0 && mine && String(m.to || "").toLowerCase() === mine && (m.reportId === r.id || !m.reportId && m.photoDate === day));
      if (!mails.length) return "";
      return `<details class="how mt10" id="customer-eod-email-${esc(r.id)}">
      <summary>${icon("send")} Copy of the email you were sent</summary>
      <div class="how-body">
      <div class="tiny dim">The pictures were emailed to you with this message. The office keeps the same copy on the job, so both of you can see it went out.</div>
      ${mails.map((m) => `<div style="margin-top:10px;padding:9px 11px;border:1px solid var(--line);border-radius:10px">
        <div class="between wrap" style="gap:6px;align-items:center"><span class="small" style="font-weight:620">${esc(m.subject)}</span><span class="flex gap6 wrap" style="align-items:center">${m.revisedAt ? badge("Updated", "warn") : ""}${badge("To you", "ok")}</span></div>
        <div class="tiny dim mt4">To ${esc(m.to)} \xB7 ${esc(fmtDateTime(m.at))}${m.revisedAt ? ` \xB7 updated ${esc(fmtDateTime(m.revisedAt))}` : ""}${m.attachmentName ? ` \xB7 ${icon("file")}${esc(m.attachmentName)}` : ""}</div>
        <div class="tiny muted mt8" style="white-space:pre-wrap">${esc(m.body)}</div>
      </div>`).join("")}
      </div>
      </details>`;
    };
    const reportRows = (list2, opts = {}) => list2.map((r) => {
      const p = Math.max(0, Math.min(100, Math.round(Number(r.pct) || 0)));
      const names = r.photos || [];
      const tiles = tilesOf(r);
      const showPhotos = !opts.skipPhotosId || r.id !== opts.skipPhotosId;
      const kind = r.kind === "complete" ? "Job signed off" : r.kind === "customer" ? "Update from the crew" : r.kind === "photos" ? "Photo update" : "Progress update";
      return `<div class="progress-report">
      <div class="between"><div style="font-weight:600;font-size:15.2px">${kind} <span class="tiny dim">\xB7 ${esc(timeAgo(r.at))}</span></div><div class="tiny dim"><b class="num" style="color:var(--text)">${p}%</b> \xB7 ${esc(fmtDateTime(r.at))}</div></div>
      <div class="bar lg mt10" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="End-of-day completion"><span style="width:${p}%"></span></div>
      ${r.bundles ? `<div class="tiny dim mt4">${numFmt(r.bundles)} ${numFmt(r.bundles) === "1" ? "bundle" : "bundles"} logged today</div>` : ""}
      ${showPhotos && tiles ? `<div class="progress-photos">${tiles}</div>` : ""}
      ${showPhotos && names.length ? `<div class="tiny dim">${names.length} photo${names.length === 1 ? "" : "s"} from the crew \u2014 tap any picture to open it full size</div>` : ""}
      ${showPhotos && tiles && !officePreview ? `<div class="btn-row mt6"><button class="btn xs ghost" data-action="cust-ask-photo" data-id="${esc(r.woId)}|${esc(r.at)}">${icon("chat")}Ask about these pictures</button></div>` : ""}
      ${r.note ? `<div class="tiny muted">${esc(r.note)}</div>` : ""}
      ${emailCopy(r)}
    </div>`;
    }).join("");
    const cards = jobs.map((wo) => {
      const mine = reports.filter((r) => r.woId === wo.id);
      const latestPhotos = mine.find((r) => (r.photosData || []).length);
      const p = pctOf2(wo);
      const t = tradeOf(wo);
      return `<div class="card mt18">
      <div class="card-head">
        <div>
          <h3>${esc(wo.address)}</h3>
          <div class="tiny dim mt4">${esc(wo.city)}, AB \xB7 ${esc(t.label)}${roofPitchOf(wo) ? ` \xB7 ${roofPitchOf(wo)}/12 pitch` : ""} \xB7 ${esc(wo.id)}</div>
        </div>
        <div class="right">${badge(p >= 100 ? "Complete" : `${p}% complete`, p >= 100 ? "ok" : p > 0 ? "tiger" : "muted")}</div>
      </div>
      ${sameRecordLinks(wo, { skipProgress: true, bare: true })}
      <div class="mt10"><div class="between"><span class="small">Work done on your ${esc(t.label.toLowerCase())}</span><span class="small num">${p}%</span></div><div class="mt6">${bar(p, 100, "viking", true)}</div>${latestPhotos ? `<div class="progress-photos">${tilesOf(latestPhotos)}</div><div class="tiny dim">Latest photos from the crew \xB7 ${esc(timeAgo(latestPhotos.at))}; tap any picture to open it full size</div>${!officePreview ? `<div class="btn-row mt6"><button class="btn xs ghost" data-action="cust-ask-photo" data-id="${esc(latestPhotos.woId)}|${esc(latestPhotos.at)}">${icon("chat")}Ask about these pictures</button></div>` : ""}` : ""}${(wo.crewPhotos || []).length ? `<div class="mt14"><div class="tiny dim" style="letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">Photos from the crew</div><div class="crew-photos">${(wo.crewPhotos || []).slice().reverse().map((ph) => `<figure class="crew-photo"><a href="${ph.data}" target="_blank" rel="noopener"><img src="${ph.data}" alt="Photo from ${esc(wo.address)}" loading="lazy" decoding="async"></a><figcaption>${esc(ph.crew || "Crew")} \xB7 ${esc(fmtDate(ph.at))}${ph.note ? `<span class="crew-photo-note">${esc(ph.note)}</span>` : ""}</figcaption></figure>`).join("")}</div><div class="tiny dim mt6">Taken on site and sent from the crew's phone. Tap any picture to open it full size.</div></div>` : ""}</div>
      ${p >= 100 ? `<div class="note ok mt14">${icon("check")} <b>The crew has signed this job off.</b> ${mine[0] && mine[0].kind === "complete" ? esc(mine[0].note || "") : "The final day report and pictures are below."} Your invoice follows from the office.</div>` : ""}
      ${mine.length ? `<div class="mt14">${reportRows(mine, { skipPhotosId: latestPhotos?.id })}</div>` : `<div class="note mt14">${icon("camera")} No crew notes yet. The crew lead files a note and pictures at the end of every day on site, and they appear here the moment they land.</div>`}
    </div>`;
    }).join("");
    /* The homeowner can reply right where they read the daily log, and the
       crew gets the same words on the job and by email. */
    const chatCard = (wo, readonly = false) => {
      const thread = Array.isArray(wo.crewChat) ? wo.crewChat : [];
      return `<div class="card mt18" id="customer-message">
        <div class="card-head"><h3>${icon("chat")}${readonly ? "The homeowner's replies" : "Message your crew"}</h3><div class="right">${badge(thread.length ? `${thread.length} message${thread.length === 1 ? "" : "s"}` : "Start the conversation", thread.length ? "ok" : "muted")}</div></div>
        <div class="small muted">${readonly ? "The replies the homeowner sends from their portal show here, word for word, as the crew sees them." : "Type below and send. Your crew sees it on the job and the same words go to them by email."}</div>
        ${thread.length ? `<div class="chat mt12">${thread.slice(-4).map((m) => `<div class="msg ${m.from === "customer" ? "me" : ""}"><div><div class="who">${esc(m.author || (m.from === "customer" ? wo.customer : "Your crew"))} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${esc(m.body)}${m.photoData ? `<div style="margin-top:8px"><a href="${m.photoData}" target="_blank" rel="noopener"><img src="${m.photoData}" alt="Picture in the message" style="max-width:240px;width:100%;border-radius:10px;border:1px solid var(--line)" loading="lazy" decoding="async"></a></div>` : ""}</div></div></div>`).join("")}</div>` : `<div class="note mt12">No messages yet. Ask the crew what you need to know.</div>`}
        ${readonly ? "" : `<form data-action="crew-chat-send" class="mt14">
          <input type="hidden" id="cc-wo" value="${esc(wo.id)}">
          <div class="field"><label for="cc-body">Your message</label><textarea id="cc-body" rows="3" placeholder="Type to your crew about the job\u2026"></textarea></div>
          <div class="btn-row mt10"><label class="btn sm ghost photo-pick">${icon("camera")}Add a picture<input id="cc-photo" type="file" accept="image/*" capture="environment" aria-label="Take a picture with the camera"></label><label class="btn sm ghost photo-pick">${icon("image")}From your photos<input id="cc-photo-file" type="file" accept="image/*" aria-label="Attach a picture from your photos"></label><span class="tiny dim">A picture of the problem helps your crew.</span></div>
          <div class="between wrap mt10"><span class="tiny dim">${icon("mail")} Goes to your crew on the job and by email, picture included.</span><button class="btn primary" type="submit">${icon("send")}Send message</button></div>
        </form>`}
      </div>`;
    };
    const latest = reports[0];
    return {
      title: officePreview ? "Customer progress" : "Job progress & photos",
      eyebrow: officePreview ? "Office view \xB7 Customer portal" : "Customer portal",
      html: `
      <div class="crumbs">${officePreview ? `<a href="#/job/${esc(jobId)}">${esc(jobId)}</a> / Customer progress` : `<a href="#/customer">Your home</a> / Progress &amp; photos`}</div>
      ${officePreview && !crewView ? `<div class="note mb18">${icon("eye")} <b>Office view.</b> This is the customer's progress page for ${esc(jobId)} \u2014 the same daily notes and pictures the homeowner sees.</div>` : ""}
      <div class="page-head">
        <div>
          <h1>${officePreview ? "Customer progress" : "Progress &amp; photos"}</h1>
          <div class="lede">Every end-of-day note and picture the crew files on your job, newest first \u2014 what was finished, what is next and how far along the work is. Nothing here is a bill; it is the same daily log the office works from.</div>
        </div>
        <div class="actions">
          ${officePreview ? `<a class="btn ghost" href="#/job/${esc(jobId)}">${icon("hammer")}Back to the job</a><a class="btn ghost" href="#/customer-documents/${esc(jobId)}">${icon("bill")}Customer documents</a>` : `<button class="btn ghost" data-action="cust-crew-complaint-open">${icon("alert")}Log a dispute</button><a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a><a class="btn ghost" href="#/customer-contracts">${icon("file")}Your contracts</a>`}
        </div>
      </div>

      ${latest ? `<div class="card tint-viking">
        <div class="flex gap10" style="align-items:center">${icon("camera")}<div><div style="font-weight:650">Latest from the crew</div><div class="small muted mt4">${esc(fmtDateTime(latest.at))} \xB7 ${esc(latest.note || "End-of-day progress filed.")}</div></div></div>
      </div>` : ""}

      ${jobs.length ? cards : `<div class="card">
        <div class="empty"><b>No job on file yet</b>Once you accept a quote and the crew starts, their daily notes and pictures land on this page.</div>
        <div class="btn-row mt14"><a class="btn primary" href="#/quote">${icon("send")}Request a quote</a></div>
      </div>`}

      ${jobs.length ? chatCard(jobs[0], officePreview) : ""}
      ${jobs[0] ? ticketCard(jobs[0]) : ""}
      ${crewView ? "" : emailsCard(jobs.map((w) => w.id))}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}How the daily log works</h3></div>
        <div class="small muted">The crew lead pushes three buttons on your work order while the crew is on site: the progress bar, the day's pictures, and \u2014 on the last day \u2014 the job-complete sign-off. Each one files a dated record and a short note on weather or surprises. It updates the bar on this page and the job's file at Tiger Striped at the same time. If something in a picture concerns you, call the office and quote the day's date \u2014 every report is filed against your address.</div>
        <div class="grid g2 mt14" style="gap:14px">
          <div>
            <div class="tiny dim" style="letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">What you can expect of the crew</div>
            <div class="col gap8">
              ${[
        "On site and safety-signed before the first bundle goes up \u2014 target 7:00 a.m.",
        "The bar and the day's note filed by 5:00 p.m. every working day, pictures with them.",
        "A late start or a weather stop filed the same day, so you hear it from us first."
      ].map((x) => `<div class="flex gap8" style="align-items:flex-start"><span style="color:var(--viking);line-height:1.3">${icon("clock")}</span><span class="small">${esc(x)}</span></div>`).join("")}
            </div>
          </div>
          <div>
            <div class="tiny dim" style="letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px">How the job is signed off</div>
            <div class="col gap8">
              ${[
        "The bar only reads complete when the work is finished to the contract.",
        "The site is swept, nails are magnet-picked and the waste is gone before sign-off.",
        "You walk the finished job with the crew, then the report and pictures are filed."
      ].map((x) => `<div class="flex gap8" style="align-items:flex-start"><span style="color:var(--tiger);line-height:1.3">${icon("check")}</span><span class="small">${esc(x)}</span></div>`).join("")}
            </div>
          </div>
        </div>
        <div class="receipt mt14">
          ${kv("Office line", "1-587-914-6423")}
          ${kv("Email", "office@tigerstriped.ca")}
          ${kv("Warranty", "30-year workmanship warranty")}
        </div>
      </div>`
    };
  }
  function contracts(param) {
    const jobId = String(param || "").trim();
    const c = customerForPage(jobId);
    if (!c) return login3();
    const s2 = get();
    const officePreview = s2.role !== "customer";
    const allJobs = myJobs(c);
    const selected = jobId ? allJobs.find((w) => w.id === jobId) : null;
    const jobs = selected ? [selected] : allJobs;
    const signedRow = (wo, kind) => {
      const isCustomer = kind === "customer";
      const rec2 = isCustomer ? wo.contract : wo.contractorContract;
      const crew = isCustomer ? null : contractorFor(wo);
      const shownCrew = crew && wo.contract?.signedAt ? crew : null;
      const title = isCustomer ? "Your agreement with Tiger Striped" : rec2?.signedAt || shownCrew ? `Tiger Striped &amp; ${esc(shownCrew?.company || crew?.company || "the partner")}` : "Tiger Striped &amp; your partner subcontractor";
      const sub = rec2?.signedAt ? `Signed by ${esc(rec2.signedBy || "\u2014")} \xB7 ${esc(fmtDate(rec2.signedAt))}${isCustomer ? "" : " \xB7 subcontractor agreement"}` : isCustomer ? "Ready to read and sign \u2014 nothing is charged until you approve it" : crew ? "Awaiting the partner\u2019s signature before work starts" : "The partner subcontractor agreement is signed once the job is awarded";
      const openAction = isCustomer ? "contract-open" : "contractor-contract-open";
      const dlAction = isCustomer ? "contract-download" : "contractor-contract-download";
      const signAction = isCustomer ? "contract-sign-open" : "contractor-sign-open";
      const pkgInfo = isCustomer && typeof contractPackagesFor === "function" ? contractPackagesFor(wo) : null;
      const pkgLabel = (pkgInfo && pkgInfo.label) || "Better";
      const subLine = isCustomer ? `${sub} \xB7 ${esc(pkgLabel)} package` : sub;
      return `<div class="list-item contract-row">
      <div class="ico">${icon(isCustomer ? "file" : "shield")}</div>
      <div class="main">
        <div class="t">${title} ${rec2?.signedAt ? badge("Signed", "ok") : badge(isCustomer ? "To sign" : "Awaiting", "muted")}</div>
        <div class="s">${subLine}</div>
      </div>
      <div class="right flex gap6">
        ${rec2?.signedAt ? `<button class="btn xs ghost" data-action="${openAction}" data-id="${esc(wo.id)}">${icon("eye")}Open PDF</button>
             <button class="btn xs subtle" data-action="${dlAction}" data-id="${esc(wo.id)}">${icon("download")}Download PDF</button>` : isCustomer ? officePreview ? `<span class="tiny dim">The customer signs in their portal</span>` : `<button class="btn xs primary" data-action="${signAction}" data-id="${esc(wo.id)}">${icon("check")}Read &amp; sign</button>` : ""}
      </div>
    </div>`;
    };
    return {
      title: officePreview ? "Customer contracts" : "Your contracts",
      eyebrow: officePreview ? "Office view \xB7 Customer portal" : "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Contracts", "tiger")}${badge(officePreview ? "Customer file" : "Stays with your file", "muted")}</div>
          <h1>${officePreview ? "Customer contracts" : "Your contracts"}</h1>
          <div class="lede">The agreement you sign with Tiger Striped and the agreement Tiger Striped signs with the partner subcontractor working on your property \u2014 both kept here, in your portal, for as long as you own the house.</div>
        </div>
        <div class="actions">${officePreview ? `<a class="btn ghost" href="#/job/${esc(jobId)}">${icon("hammer")}Back to the job</a><a class="btn ghost" href="#/customer-documents/${esc(jobId)}">${icon("bill")}Customer documents</a>` : `<a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a><a class="btn ghost" href="#/customer-help">${icon("chat")}Ask Tiger Striped</a>`}</div>
      </div>

      ${jobs.length ? jobs.slice(0, 4).map((w) => `
        <div class="card mb18">
          <div class="card-head">
            <div><h3>${esc(w.address)}</h3><div class="tiny dim">${esc(w.city)}, AB \xB7 ${esc(tradeLabel(w))}${roofPitchOf(w) ? ` \xB7 ${roofPitchOf(w)}/12 pitch` : ""} \xB7 ${esc(w.id)}</div></div>
            <div class="right">${badge(w.contract?.signedAt ? "Contract signed" : "Contract to sign", w.contract?.signedAt ? "ok" : "warn")}</div>
          </div>
          ${sameRecordLinks(w, { skipContracts: true, bare: true })}
          ${typeof contractPackagesCard === "function" ? contractPackagesCard(w, { flat: true, heading: "Good \xB7 Better \xB7 Best packages", currentLabel: "Picked for this contract", pickable: !w.contract?.signedAt && s2.role === "customer" }) : ""}
          ${scopeFold(scopeStepsFor(w), { note: "Review the full process before you sign" })}
          <div class="list">
            ${signedRow(w, "customer")}
            ${signedRow(w, "contractor")}
            <div class="list-item contract-row">
              <div class="ico">${icon("shield")}</div>
              <div class="main">
                <div class="t">30-year workmanship warranty</div>
              </div>
              <div class="right flex gap6">
                <button class="btn xs ghost" data-action="warranty-open" data-id="${esc(w.id)}">${icon("eye")}Open</button>
                <button class="btn xs subtle" data-action="warranty-download" data-id="${esc(w.id)}">${icon("file")}Save a copy</button>
              </div>
            </div>
          </div>
          <div class="note mt14">All three are locked to this job. Your contract is the price you agreed, the scope, the schedule and the 30-year workmanship warranty; the partner subcontractor agreement covers the labour, safety and photo reporting they owe Tiger Striped. Neither one can be edited after signing \u2014 a change is a new document.</div>
        </div>`).join("") : `
        <div class="card">
          <div class="empty"><b>No contract yet</b>Once you accept a quote, your agreement appears here to read and sign \u2014 and the partner subcontractor agreement joins it as soon as the job is awarded.</div>
          <div class="btn-row mt14"><a class="btn primary" href="#/quote">${icon("send")}Request a quote</a></div>
        </div>`}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("user")}A copy for your records</h3></div>
        <div class="small muted">Open your signed agreement to read it, or save a copy to your own computer. The partner's signed copy is held on your job file. The same files are filed on your job at Tiger Striped, so the paperwork is still there years from now \u2014 including who signed, when, and for which address.</div>
        <div class="receipt mt14">
          ${kv("Office line", "1-587-914-6423")}
          ${kv("Email", "office@tigerstriped.ca")}
          ${kv("Warranty", "30-year workmanship warranty")}
        </div>
      </div>`
    };
  }
  function salesContactPage() {
    const c = signedCustomer();
    if (!c) return login3();
    ensureCustomerBook();
    const a = customerSales(c);
    const contact = salesContact(a);
    const thread = threadForCustomer(c);
    const messages = thread?.messages || [];
    const events2 = customerEvents(c).slice(0, 10);
    const orders = customerOrders(c);
    const quotes2 = customerQuotes(c);
    const activeJob = orders.find((w) => w.status !== "completed") || orders[0];
    const subject = `Tiger Striped \u2014 ${c.address || c.name}`;
    const intro = `Hi ${String(c.name || "").split(/\s+/)[0] || "there"}, this is ${String(a?.name || "Tiger Striped").split(/\s+/)[0]} about ${c.address || "your property"}.`;
    return {
      title: "Your Tiger Striped partner",
      eyebrow: "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb8">${badge("Your Tiger Striped partner", "tiger")}${badge(a ? "One person owns your file" : "Office", a ? "ok" : "muted")}${badge("Every message saved", "viking")}</div>
          <h1>${a ? esc(a.name) : "The Tiger Striped office"}</h1>
          <div class="lede">${a ? `${esc(a.region || "Alberta")} \xB7 your sales associate from the first quote through the finished job.` : "Your file is looked after by the Tiger Striped office."} Use the saved messenger below, or email and text from your own phone.</div>
        </div>
        <div class="actions">
          ${contact?.email ? `<a class="btn ghost" href="${mailtoHref(contact.email, subject, intro)}">${icon("mail")}Email</a>` : ""}
          ${contact?.phone ? `<a class="btn ghost" href="${smsHref(contact.phone, intro)}">${icon("send")}Text</a>` : ""}
          <a class="btn ghost" href="#/customer">${icon("home")}Your home</a>
        </div>
      </div>

      <div class="grid g-2-1">
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("chat")}Your saved conversation</h3><div class="right">${badge(`${messages.length} message${messages.length === 1 ? "" : "s"}`, messages.length ? "ok" : "muted")}</div></div>
            <div class="small muted">This is the written record between you and ${a ? esc(a.name) : "the office"}. It stays on your customer file, so nobody has to remember a phone call.</div>
            <div class="chat msg-chat" aria-label="Conversation with your Tiger Striped partner">
              ${messages.length ? messages.map((m) => `<div class="msg ${m.from === "customer" ? "me" : ""}">
                <div class="avatar ${m.from === "customer" ? "tiger" : "viking"}" style="width:30px;height:30px;border-radius:9px;font-size:12.4px">${m.from === "customer" ? "You" : "T"}</div>
                <div><div class="who">${esc(m.author || (m.from === "customer" ? c.name : a?.name || "Tiger Striped"))} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${esc(m.body)}</div></div>
              </div>`).join("") : `<div class="note">No messages yet. Ask about your quote, the crew, a date or the invoice \u2014 ${a ? esc(String(a.name).split(/\s+/)[0]) : "the office"} will answer here and you will get a notification.</div>`}
            </div>
            <form class="chat-input" data-action="customer-sales-send">
              <input id="cs-body" placeholder="Write to ${a ? esc(String(a.name).split(/\s+/)[0]) : "the office"}\u2026" aria-label="Message your Tiger Striped partner" autocomplete="off">
              <button class="btn primary" type="submit">${icon("send")}Send</button>
            </form>
            <div class="tiny dim mt6">${a ? `Your message notifies ${esc(a.name)} and stays in this thread permanently.` : "Your message is saved in this thread on your customer file."}</div>
          </div>

          <div class="card">
            <div class="card-head"><h3>${icon("clock")}Your file at a glance</h3><div class="right">${badge(`${events2.length} latest updates`, "muted")}</div></div>
            ${events2.length ? `<div class="timeline mt8">${events2.map((e, i) => `<div class="tl-item ${i === 0 ? "now" : "done"}">
              <span class="tl-dot"></span>
              <div><div class="t">${esc(e.label)}</div><div class="s">${esc(e.detail)}</div><div class="tiny dim mt2">${esc(fmtDateTime(e.at))}</div></div>
            </div>`).join("")}</div>` : `<div class="small muted">Nothing filed yet. <a href="#/quote">Request a quote</a> and your file starts here.</div>`}
            <div class="btn-row mt14"><a class="btn ghost sm" href="#/customer-progress">${icon("camera")}Progress &amp; photos</a><a class="btn ghost sm" href="#/customer-contracts">${icon("file")}Your contracts</a></div>
          </div>
        </div>

        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("user")}Who owns your file</h3><div class="right">${badge(a?.id || "Office", "tiger")}</div></div>
            ${a ? `<div class="flex gap10" style="align-items:center"><span class="avatar tiger">${esc(String(a.name || "T").split(/\s+/).map((x) => x[0]).slice(0, 2).join(""))}</span><div><div style="font-weight:650">${esc(a.name)}</div><div class="tiny dim">${esc(a.region || "Alberta")} \xB7 sales associate</div></div></div>
            <div class="receipt mt12">
              ${kv("Email", contact?.email || "Not on file")}
              ${kv("Phone", contact?.phone || "Not on file")}
              ${kv("Office", "1-587-914-6423")}
              ${kv("Hours", "Mon\u2013Fri 7am\u20137pm \xB7 Sat 8am\u20134pm")}
            </div>
            <div class="btn-row mt12">
              ${contact?.email ? `<a class="btn xs ghost" href="${mailtoHref(contact.email, subject, intro)}">${icon("mail")}Email ${esc(String(a.name).split(/\s+/)[0])}</a>` : ""}
              ${contact?.phone ? `<a class="btn xs ghost" href="${smsHref(contact.phone, intro)}">${icon("send")}Text ${esc(String(a.name).split(/\s+/)[0])}</a>` : ""}
            </div>` : `<div class="small muted">The office will assign your file to a sales associate before the first call.</div>`}
          </div>

          <div class="card">
            <div class="card-head"><h3>${icon("file")}Your file</h3><div class="right">${badge(activeJob ? activeJob.status === "completed" ? "Completed" : "In progress" : "Quote stage", activeJob?.status === "completed" ? "ok" : "warn")}</div></div>
            <div class="receipt">
              ${kv("Property", c.address || "\u2014")}
              ${kv("City", c.city || "\u2014")}
              ${kv("Quote requests", String(quotes2.length))}
              ${kv("Jobs", String(orders.length))}
              ${activeJob ? kv("Current job", `${esc(activeJob.id)} \xB7 ${esc(activeJob.address)}`) : ""}
            </div>
            ${activeJob ? `<a class="btn subtle sm block mt12" href="#/customer-progress">${icon("camera")}Follow the job</a>` : `<a class="btn primary sm block mt12" href="#/quote">${icon("send")}Request a quote</a>`}
          </div>
        </div>
      </div>`
    };
  }
  function help() {
    const s2 = get();
    const c = signedCustomer();
    if (!c) return login3();
    const chat = Array.isArray(s2.customerChat) && s2.customerChat.length ? s2.customerChat : [{ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: `Hi ${String(c.name).split(" ")[0]} \u2014 I'm the Tiger Striped assistant. I can tell you where your quote is, how the auction works, what happens on the day and the 30-year workmanship warranty. What would you like to know?` }];
    const mine = (s2.roofing?.quoteRequests || []).filter((q) => q.customerId && q.customerId === c.id || String(q.email || "").toLowerCase() === String(c.email || "").toLowerCase());
    const jobs = myJobs(c);
    const job2 = jobs[0];
    return {
      title: "Ask Tiger",
      eyebrow: "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Assistant", "viking")}${badge("Your file only", "muted")}</div>
          <h1>Ask Tiger</h1>
          <div class="lede">Questions about your quote, the auction, the crew or the warranty \u2014 answered from your own file with built-in rules on this device. It never sees another homeowner, a partner rate or a bid, and this chat does not call an outside AI service.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/customer">${icon("home")}Back to your home</a></div>
      </div>

      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head">
            <div class="flex gap8"><span class="avatar viking">${icon("chat")}</span><div><h3>Tiger Striped assistant</h3><div class="tiny dim">Quotes \xB7 auction \xB7 job progress \xB7 warranty</div></div></div>
            <div class="right">${badge("Assistant", "viking")}</div>
          </div>
          <div class="chat" id="ai-chat">
            ${chat.map((m) => `<div class="msg ${m.from === "me" ? "me" : ""}">
              <div class="avatar ${m.from === "me" ? "tiger" : "viking"}" style="width:28px;height:28px;border-radius:9px;font-size:13.5px">${m.from === "me" ? "You" : "AI"}</div>
              <div><div class="who">${m.from === "me" ? "You" : "Tiger Striped assistant"} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${esc(m.body)}</div></div>
            </div>`).join("")}
          </div>
          <div class="flex wrap gap6 mt14">
            ${customerSuggestions().map((q) => `<button class="btn xs ghost" data-action="cust-ai-suggest" data-id="${esc(q)}">${esc(q)}</button>`).join("")}
          </div>
          <form class="chat-input" data-action="cust-ai-send">
            <input id="cust-ai-input" placeholder="Ask about your quote, the crew, the warranty\u2026" aria-label="Message the assistant">
            <button class="btn primary" type="submit">${icon("send")}Send</button>
          </form>
          <div class="tiny dim mt6">Answers come from your own quote requests and your job using built-in rules on this device. No prices, bids or other homeowners are visible here, and this Ask Tiger chat does not call an outside AI service.</div>
        </div>

        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>Your requests</h3><div class="right">${badge(String(mine.length), "muted")}</div></div>
            ${mine.length ? `<div style="max-height:300px;overflow:auto">${mine.slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).map((q) => `<div style="padding:9px 0;border-top:1px solid rgba(255,255,255,.08)"><div class="between"><div style="font-weight:600;font-size:15.2px">${esc(q.address)}</div>${badge(q.status || "New", "muted")}</div><div class="tiny dim">${esc(q.id)} \xB7 ${esc(q.trade)} \xB7 ${esc(fmtDate(q.at))}</div></div>`).join("")}</div><div class="btn-row mt10"><a class="btn ghost sm" href="#/quote">${icon("file")}Open quote requests</a></div>` : `<div class="note">No request yet. <a href="#/quote">Request a quote</a> and the assistant can tell you where it sits.</div>`}
          </div>
          <div class="card">
            <div class="card-head"><h3>Your job</h3>${badge(job2 ? job2.status === "completed" ? "Completed" : "In progress" : "None yet", job2 ? "ok" : "muted")}</div>
            ${job2 ? `<div class="small" style="font-weight:600">${esc(job2.address)}</div><div class="tiny dim">${esc(tradeLabel(job2))} \xB7 ${numFmt(job2.bundles)} ${tradeOf(job2).unitMany}</div>` : `<div class="small muted">No job on file yet. Once you approve a quote it appears here.</div>`}
          </div>
          <div class="card">
            <div class="card-head"><h3>${icon("user")}Talk to a person</h3></div>
            <div class="receipt">
              ${kv("Office line", `<a href="tel:+15879146423">1-587-914-6423</a>`)}
              ${kv("Hours", "Mon\u2013Fri 7am\u20137pm \xB7 Sat 8am\u20134pm")}
              ${kv("Email", `<a href="mailto:office@tigerstriped.ca">office@tigerstriped.ca</a>`)}
            </div>
          </div>
        </div>
      </div>`
    };
  }
  function stats() {
    const c = signedCustomer();
    if (!c) return login3();
    const s2 = get();
    const totals = allTime();
    const roster2 = (s2.roofing && s2.roofing.contractors || []).slice().filter((c) => c && !c.removedAt);
    const ranked = roster2.slice().sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.jobsDone) || 0) - (Number(a.jobsDone) || 0)).slice(0, 50);
    const completedJobs = (s2.roofing?.workOrders || []).filter((w) => w && w.status === "completed");
    const tradeRows = Object.keys(TRADE_NOTES).map((id) => ({
      id,
      trade: tradeOf(id).label,
      jobs: completedJobs.filter((w) => (w.trade || "roofing") === id).length,
      note: TRADE_NOTES[id]
    }));
    const tradeTotal = tradeRows.reduce((n4, r) => n4 + r.jobs, 0);
    const tsRating = typeof companyRatingSummary === "function" ? companyRatingSummary() : { rating: 0, reviews: 0 };
    return {
      title: "Company stats",
      eyebrow: "Customer view",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Company records", "tiger")}${totals.hasRecord ? badge(totals.since ? `Since ${totals.since}` : "On file", "muted") : badge("No jobs on file yet", "muted")}</div>
          <h1>Company stats &amp; the top 50</h1>
          <div class="lede">The figures below come from the work orders, auctions and partner roster on file in this workspace \u2014 not from a fixed company total. The partner list is ranked by rating and jobs finished.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/customer-inside">${icon("shield")}How it works</a><a class="btn primary" href="${auctionsHref()}">${icon("gavel")}Your auction</a></div>
      </div>

      <div class="grid g3 mb18">
        ${stat({ k: "Jobs completed", v: numFmt(totals.jobs), s: totals.hasRecord ? (totals.since ? `completed jobs on file since ${totals.since}` : "completed jobs on file") : "no completed jobs on file yet" })}
        ${stat({ k: "Squares installed", v: numFmt(totals.squares), s: "roofing and siding work on file, in 100 sq ft squares" })}
        ${stat({ k: "Bids placed", v: numFmt(totals.bids), s: "sealed partner bids recorded on these jobs" })}
        ${stat({ k: "Partners on roster", v: numFmt(totals.crews), s: "active partner companies on file" })}
        ${stat({ k: "Warranty", v: "30-year", s: "workmanship warranty in the signed contract" })}
        ${stat({ k: "Tiger Striped rating", v: tsRating.reviews ? `${Number(tsRating.rating).toFixed(2)} \u2605` : "No ratings yet", s: tsRating.reviews ? `${numFmt(tsRating.reviews)} customer rating${tsRating.reviews === 1 ? "" : "s"} on file` : "ratings appear after a finished job" })}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Completed jobs by trade</h3><div class="right">${badge("Sixteen trades, one company", "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact">
          <thead><tr><th>Trade</th><th class="r">Jobs</th><th class="r">Share</th><th>What it covers</th></tr></thead>
          <tbody>${tradeRows.map((row2) => `<tr>
            <td class="small"><b>${esc(row2.trade)}</b></td>
            <td class="r num">${numFmt(row2.jobs)}</td>
            <td class="r num">${tradeTotal ? Math.round(row2.jobs / tradeTotal * 100) : 0}%</td>
            <td class="small muted">${esc(row2.note)}</td>
          </tr>`).join("")}
          <tr><td><b>Total</b></td><td class="r num"><b>${numFmt(tradeTotal)}</b></td><td class="r num"><b>${tradeTotal ? "100%" : "0%"}</b></td><td></td></tr>
          </tbody>
        </table></div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Top ${ranked.length ? Math.min(50, ranked.length) : ""} partners</h3><div class="right">${badge("Ranked by rating, then jobs finished", "viking")}</div></div>
        <div class="small muted mb12">Active partner companies on the Tiger Striped roster, ranked by rating and jobs finished. Ratings come from customer reviews; on-time and safety figures are recorded on partner files. No revenue is shown \u2014 what a crew earns is between the crew and Tiger Striped.</div>
        <div class="tbl-wrap"><table class="tbl compact">
          <thead><tr><th class="r">#</th><th>Partner</th><th>City</th><th class="r">Rating</th><th class="r">Jobs</th><th class="r">On time</th><th class="r">Safety</th><th class="r">Crew</th></tr></thead>
          <tbody>${ranked.map((k, i) => `<tr>
            <td class="r num">${i + 1}</td>
            <td class="small"><b>${esc(k.name)}</b><div class="tiny dim">${esc(k.company)}</div></td>
            <td class="small">${esc(k.city)}</td>
            <td class="r num">${Number(k.rating).toFixed(1)} \u2605 <span class="tiny dim">(${numFmt(k.reviews)})</span></td>
            <td class="r num">${numFmt(k.jobsDone)}</td>
            <td class="r num">${k.onTime}%</td>
            <td class="r"><span class="tiny">${esc(k.safety)}</span></td>
            <td class="r num">${k.crew}</td>
          </tr>`).join("")}</tbody>
        </table></div>
        <div class="tiny dim mt10">Roster of Tiger Striped partners. Ratings, job counts and safety grades come from completed jobs.</div>
      </div>`
    };
  }
  var validEmail = (email) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(String(email || ""));
  /* A guest can send a quote request before creating an account. Keep that
     request attached to the person, so creating the account does not make them
     type the same name, phone and property again. */
  var carriedQuoteForSignup = () => {
    const s2 = get();
    if (!(s2.auth?.signedOut || !s2.auth?.onboarded)) return null;
    const requests = (s2.roofing?.quoteRequests || []).filter((q) => q && q.guest === true && !["Closed", "Withdrawn"].includes(String(q.status || "")));
    if (!requests.length) return null;
    const latest = requests.slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))[0];
    const group = latest.group || latest.id;
    const groupRequests = requests.filter((q) => (q.group || q.id) === group);
    const place = splitPlace(latest.address, latest.city);
    return { latest, group, requests: groupRequests, place };
  };
  var attachCarriedQuote = (s2, customer, values, carried) => {
    if (!carried) return [];
    const ids = new Set(carried.requests.map((q) => q.id));
    s2.roofing = s2.roofing || {};
    s2.roofing.quoteRequests = (s2.roofing.quoteRequests || []).map((q) => {
      if (!ids.has(q.id)) return q;
      return {
        ...q,
        guest: false,
        customerId: customer.id,
        name: values.name || q.name,
        email: values.email || q.email,
        phone: values.phone || q.phone,
        address: values.address || q.address,
        city: values.city || q.city || ""
      };
    });
    return [...ids];
  };
  var signIn = (c) => {
    const s2 = get();
    s2.customerSession = c.email;
    s2.role = "customer";
    /* The account email is the customer's own address, so store orders, cart,
       receipts and the tracking link all use the email that signed in. */
    s2.auth = { ...s2.auth || {}, email: c.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false };
    s2.profile = { ...s2.profile || {}, email: c.email };
    signedOutNoteForget();
    save();
    /* Their own portal is the customer home; the public welcome page is not. */
    if (!String(location.hash || "").startsWith("#/customer")) location.hash = "#/customer";
    else window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  var openCustomerReview = (inv, lo) => {
    const w = myJobs(lo).find((x) => x.id === inv.woId);
    openModal({
      title: "Review your crew before you pay",
      subtitle: `${inv.id} \xB7 ${inv.address}`,
      submitLabel: "Post review & continue to payment",
      action: "cust-review-submit",
      wide: true,
      body: `<div class="note">${icon("star")} A review is optional. Post it now, or after you have paid, and it appears on the Tiger Striped reviews page and the partner card for everyone to read.</div>
      <div class="grid g2 mt14">
        ${field({ label: "Your rating", id: "crv-stars", type: "select", options: [
        { value: "5", label: "5 stars \u2014 excellent" },
        { value: "4", label: "4 stars \u2014 good" },
        { value: "3", label: "3 stars \u2014 fair" },
        { value: "2", label: "2 stars \u2014 poor" },
        { value: "1", label: "1 star \u2014 bad" }
      ] })}
        ${field({ label: "Review headline", id: "crv-title", placeholder: "The crew was careful and the roof looks great" })}
      </div>
      ${field({ label: "Tell homeowners what the crew did", id: "crv-body", type: "textarea", rows: 5, placeholder: "What went well, how the crew treated your home, and anything you would want the next homeowner to know." })}
      <div class="receipt mt14">
        ${kv("Invoice", esc(inv.id))}
        ${kv("Job", `${esc(inv.woId)} \xB7 ${esc(inv.address)}`)}
        ${kv("Crew", esc(crewOnInvoice(inv).company || "Your assigned crew"))}
      </div>
      <input type="hidden" id="crv-inv" value="${esc(inv.id)}">`
    });
  };
  /* End-of-job rating pop-up. It opens right after the completion money leaves
     escrow, and once more when the customer next opens their home while the
     rating is still missing. One rating per job. */
  var jobRatingPromptKey = "";
  var pendingJobRating = (lo) => myJobs(lo).filter((w) => w && isJobComplete(w) && jobEscrowReleased(w) && !jobRatingFor(w.id)).sort((a, b) => new Date(b.completionAcceptance?.officeAt || b.completionAcceptance?.customerAt || 0) - new Date(a.completionAcceptance?.officeAt || a.completionAcceptance?.customerAt || 0))[0] || null;
  var starPickerHtml = (name, label, hint) => `<div class="star-rate" role="radiogroup" aria-label="${esc(label)}">${[5, 4, 3, 2, 1].map((n4) => `<input type="radio" name="${esc(name)}" id="${esc(name)}-${n4}" value="${n4}"><label for="${esc(name)}-${n4}" title="${n4} star${n4 === 1 ? "" : "s"}" aria-label="${n4} star${n4 === 1 ? "" : "s"}">\u2605</label>`).join("")}</div><div class="tiny dim">${esc(hint || "Click one to five stars.")}</div>`;
  var openJobRatingModal = (w, lo) => {
    const winner = w.auction?.winnerId ? contractorById(w.auction.winnerId) : null;
    const crew = typeof crewOnJob === "function" ? crewOnJob(w) : "";
    const partner = winner ? (winner.company || winner.name || "") : "";
    const workLabel = crew && partner && crew !== partner ? `${crew} and ${partner}` : (partner || crew || "the crew");
    jobRatingPromptKey = w.id;
    openModal({
      title: "How did we do?",
      subtitle: `${w.id} \xB7 ${w.address || "Your property"}`,
      submitLabel: "Submit rating",
      action: "cust-job-rating-submit",
      wide: true,
      body: `<div class="note">${icon("star")} Both sides accepted the finished work and the completion money has left escrow. Rate the work and rate Tiger Striped itself. Your stars update the partner, the crew and Tiger Striped across the whole site.</div>
      <div class="jr-block">
        <div class="jr-label">How was the work by ${esc(workLabel)}?</div>
        ${starPickerHtml("jr-crew-stars", "Rate the work", "Click one to five stars for the work.")}
      </div>
      <div class="jr-block">
        <div class="jr-label">How was dealing with Tiger Striped?</div>
        ${starPickerHtml("jr-ts-stars", "Rate Tiger Striped", "Click one to five stars for Tiger Striped itself.")}
      </div>
      ${field({ label: "Describe how the job was and how dealing with Tiger Striped was (optional)", id: "jr-body", type: "textarea", rows: 5, required: false, placeholder: "What went well? How was the crew and the work? What was dealing with Tiger Striped like?" })}
      <div class="tiny dim mt10">${icon("star")} Your Tiger Striped rating is saved with your job and builds Tiger Striped's own rating. Sharing ratings to Google and Facebook will be connected when those APIs are added.</div>
      <input type="hidden" id="jr-wo" value="${esc(w.id)}">`
    });
  };
  function autoOpenJobRatingPrompt() {
    const s2 = get();
    if (s2.role !== "customer" || s2.auth?.signedOut) return;
    const lo = signedCustomer();
    if (!lo) return;
    const hash = String(location.hash || "").split("?")[0];
    if (!(hash === "#/customer" || hash === "#/customer/" || hash === "#/" || hash === "")) return;
    if (document.querySelector("#modal-root .modal")) return;
    const w = pendingJobRating(lo);
    if (!w) return;
    if (jobRatingPromptKey === w.id) return;
    openJobRatingModal(w, lo);
  }
  /* ---------- Customer 3D Studio: view only, runs on this device ---------- */
  var c3dLook = { raf: 0, last: 0, engine: null, canvas: null, design: null, pointers: /* @__PURE__ */ new Map(), pinch: { dist: 0, mx: 0, my: 0 }, mode: "", queued: false };
  var c3dStop = () => {
    if (c3dLook.raf) { cancelAnimationFrame(c3dLook.raf); c3dLook.raf = 0; }
    if (c3dLook.engine && typeof c3dLook.engine.dispose === "function") {
      try { c3dLook.engine.dispose(); } catch (err) {}
    }
    c3dLook.engine = null;
    c3dLook.canvas = null;
    c3dLook.design = null;
    c3dLook.pointers.clear();
    c3dLook.mode = "";
  };
  var c3dSync = () => {
    document.querySelectorAll("[data-c3d-view]").forEach((b) => b.classList.toggle("on", b.getAttribute("data-c3d-view") === (r3dCam.viewName || "")));
    const auto = document.querySelector('[data-c3d-cam="auto"]');
    if (auto) auto.classList.toggle("on", Boolean(r3dCam.auto));
  };
  var c3dSetCamera = (id) => {
    if (!c3dLook.engine || typeof R3D_VIEWS === "undefined") return;
    const v = R3D_VIEWS[id] || R3D_VIEWS.hero;
    if (id === "hero" || id === "front") c3dLook.engine.fit(false);
    r3dCam.yaw = v.yaw;
    r3dCam.pitch = v.pitch;
    r3dCam.auto = false;
    r3dCam.viewName = id;
    r3dCam.dirty = true;
    c3dSync();
  };
  var c3dAction = (action) => {
    if (!c3dLook.engine) return;
    r3dCam.auto = action === "auto" ? !r3dCam.auto : false;
    if (action === "orbit-left") { r3dCam.yaw -= 0.28; r3dCam.viewName = ""; }
    else if (action === "orbit-right") { r3dCam.yaw += 0.28; r3dCam.viewName = ""; }
    else if (action === "tilt-up") { r3dCam.pitch = r3dClamp(r3dCam.pitch + 0.13, -0.06, 1.5); r3dCam.viewName = ""; }
    else if (action === "tilt-down") { r3dCam.pitch = r3dClamp(r3dCam.pitch - 0.13, -0.06, 1.5); r3dCam.viewName = ""; }
    else if (action === "zoom-in") r3dCam.dist = r3dClamp(r3dCam.dist * 0.85, 14, 260);
    else if (action === "zoom-out") r3dCam.dist = r3dClamp(r3dCam.dist * 1.17, 14, 260);
    else if (action === "reset") {
      c3dLook.engine.fit(false);
      r3dCam.yaw = 0.68;
      r3dCam.pitch = 0.39;
      r3dCam.viewName = "hero";
    }
    r3dCam.dirty = true;
    c3dSync();
  };
  var c3dStep = (now) => {
    const route = typeof parseHash === "function" ? parseHash().route : "";
    const canvas = document.getElementById("c3d-canvas");
    if (!canvas || !c3dLook.engine || c3dLook.engine.canvas !== canvas || route !== "customer-3d") { c3dStop(); return; }
    const dt = c3dLook.last ? Math.min(0.06, Math.max(0.001, (now - c3dLook.last) / 1000)) : 0.016;
    c3dLook.last = now;
    if (r3dCam.auto && !c3dLook.pointers.size) {
      r3dCam.yaw += dt * 0.34;
      r3dCam.dirty = true;
    }
    if (r3dCam.dirty) {
      r3dCam.dirty = false;
      try { c3dLook.engine.draw(); } catch (err) { console.error("Customer 3D Studio draw failed", err); }
    }
    c3dLook.raf = requestAnimationFrame(c3dStep);
  };
  var c3dBind = (canvas) => {
    canvas.addEventListener("pointerdown", (ev) => {
      if (ev.button !== undefined && ev.button !== 0 && ev.button !== 2) return;
      try { canvas.setPointerCapture(ev.pointerId); } catch (err) {}
      c3dLook.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      r3dCam.auto = false;
      if (c3dLook.pointers.size === 1) {
        c3dLook.mode = (ev.button === 2 || ev.shiftKey) ? "pan" : "orbit";
        c3dLook.pinch.mx = ev.clientX;
        c3dLook.pinch.my = ev.clientY;
        if (c3dLook.mode === "orbit") { r3dCam.viewName = ""; c3dSync(); }
      } else if (c3dLook.pointers.size === 2) {
        const pts = [...c3dLook.pointers.values()];
        c3dLook.mode = "pinch";
        c3dLook.pinch.dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        c3dLook.pinch.mx = (pts[0].x + pts[1].x) / 2;
        c3dLook.pinch.my = (pts[0].y + pts[1].y) / 2;
      }
      ev.preventDefault();
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!c3dLook.pointers.has(ev.pointerId)) return;
      c3dLook.pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (c3dLook.pointers.size === 1) {
        const dx = ev.clientX - c3dLook.pinch.mx;
        const dy = ev.clientY - c3dLook.pinch.my;
        c3dLook.pinch.mx = ev.clientX;
        c3dLook.pinch.my = ev.clientY;
        if (c3dLook.mode === "pan" && typeof r3dCameraBasis === "function") {
          const basis = r3dCameraBasis();
          const scale = r3dCam.dist * 0.00155;
          r3dCam.tx += (-basis.right[0] * dx + basis.up[0] * dy) * scale;
          r3dCam.ty += (-basis.right[1] * dx + basis.up[1] * dy) * scale;
          r3dCam.tz += (-basis.right[2] * dx + basis.up[2] * dy) * scale;
          r3dCam.tx = r3dClamp(r3dCam.tx, -60, 60);
          r3dCam.ty = r3dClamp(r3dCam.ty, 0.3, 45);
          r3dCam.tz = r3dClamp(r3dCam.tz, -60, 60);
        } else {
          r3dCam.yaw -= dx * 0.0082;
          r3dCam.pitch = r3dClamp(r3dCam.pitch - dy * 0.0062, -0.06, 1.5);
        }
        r3dCam.dirty = true;
        return;
      }
      if (c3dLook.pointers.size >= 2) {
        const pts = [...c3dLook.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mx = (pts[0].x + pts[1].x) / 2;
        const my = (pts[0].y + pts[1].y) / 2;
        if (c3dLook.pinch.dist > 0) {
          r3dCam.dist = r3dClamp(r3dCam.dist * (c3dLook.pinch.dist / Math.max(20, dist)), 14, 260);
          if (typeof r3dCameraBasis === "function") {
            const basis = r3dCameraBasis();
            const scale = r3dCam.dist * 0.00155;
            const dx = mx - c3dLook.pinch.mx;
            const dy = my - c3dLook.pinch.my;
            r3dCam.tx += (-basis.right[0] * dx + basis.up[0] * dy) * scale;
            r3dCam.ty += (-basis.right[1] * dx + basis.up[1] * dy) * scale;
            r3dCam.tz += (-basis.right[2] * dx + basis.up[2] * dy) * scale;
            r3dCam.tx = r3dClamp(r3dCam.tx, -60, 60);
            r3dCam.ty = r3dClamp(r3dCam.ty, 0.3, 45);
            r3dCam.tz = r3dClamp(r3dCam.tz, -60, 60);
          }
        }
        c3dLook.pinch.dist = dist;
        c3dLook.pinch.mx = mx;
        c3dLook.pinch.my = my;
        r3dCam.dirty = true;
      }
    });
    const up = (ev) => {
      c3dLook.pointers.delete(ev.pointerId);
      if (c3dLook.pointers.size === 0) c3dLook.mode = "";
      else if (c3dLook.pointers.size === 1) {
        const only = [...c3dLook.pointers.values()][0];
        c3dLook.mode = "orbit";
        c3dLook.pinch.mx = only.x;
        c3dLook.pinch.my = only.y;
      }
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      r3dCam.auto = false;
      r3dCam.dist = r3dClamp(r3dCam.dist * Math.exp((ev.deltaY || 0) * 0.0011), 14, 260);
      r3dCam.dirty = true;
      c3dSync();
    }, { passive: false });
    canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
    canvas.addEventListener("dblclick", () => c3dSetCamera("hero"));
  };
  var c3dBoot = () => {
    const canvas = document.getElementById("c3d-canvas");
    if (!canvas) return;
    if (typeof parseHash === "function" && parseHash().route !== "customer-3d") return;
    if (c3dLook.engine && c3dLook.engine.canvas === canvas && canvas.__c3dBound) return;
    c3dStop();
    const status = document.getElementById("c3d-gl-status");
    const est = (get().roofing?.estimates || []).find((x) => x && x.id === canvas.getAttribute("data-est-id"));
    const raw = est && est.studio3d && est.studio3d.design;
    if (!raw || typeof r3NormDesign !== "function" || typeof r3Build !== "function" || typeof r3dCreateEngine !== "function") {
      if (status) { status.classList.add("err"); status.innerHTML = "<b>3D model not found</b><span>Ask the Tiger Striped office to send this 3D model again.</span>"; }
      return;
    }
    let eng = null;
    let model = null;
    try { eng = r3dCreateEngine(canvas); } catch (err) { eng = null; }
    if (eng) { try { model = r3Build(r3NormDesign(raw)); } catch (err) { model = null; } }
    if (!eng || !model) {
      if (status) { status.classList.add("err"); status.innerHTML = "<b>3D view could not start</b><span>This browser did not give the page WebGL 2. The roof pictures below still work. Try a current Chrome, Edge, Safari or Firefox with hardware acceleration on.</span>"; }
      return;
    }
    const design = r3NormDesign(raw);
    eng.setModel(model);
    c3dLook.engine = eng;
    c3dLook.canvas = canvas;
    c3dLook.design = design;
    if (!canvas.__c3dBound) { canvas.__c3dBound = true; c3dBind(canvas); }
    if (status) status.classList.add("hidden");
    eng.fit(false);
    const v = (typeof R3D_VIEWS !== "undefined" && R3D_VIEWS.hero) || { yaw: 0.68, pitch: 0.39 };
    r3dCam.yaw = v.yaw;
    r3dCam.pitch = v.pitch;
    r3dCam.auto = false;
    r3dCam.viewName = "hero";
    r3dCam.dirty = true;
    c3dSync();
    c3dLook.last = 0;
    c3dLook.raf = requestAnimationFrame(c3dStep);
  };
  var c3dQueue = () => {
    if (c3dLook.queued) return;
    c3dLook.queued = true;
    requestAnimationFrame(() => {
      c3dLook.queued = false;
      if (typeof parseHash === "function" && parseHash().route !== "customer-3d") { c3dStop(); return; }
      const c = document.getElementById("c3d-canvas");
      if (!c) return;
      if (c3dLook.engine && c3dLook.engine.canvas === c && c.__c3dBound) return;
      c3dBoot();
    });
  };
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
    new MutationObserver(() => {
      if (typeof parseHash === "function" && parseHash().route === "customer-3d") c3dQueue();
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const viewBtn = t.closest("[data-c3d-view]");
    if (viewBtn) { e.preventDefault(); e.stopPropagation(); c3dSetCamera(viewBtn.getAttribute("data-c3d-view")); return; }
    const camBtn = t.closest("[data-c3d-cam]");
    if (camBtn) { e.preventDefault(); e.stopPropagation(); c3dAction(camBtn.getAttribute("data-c3d-cam")); return; }
    const saveBtn = t.closest("[data-c3d-save]");
    if (!saveBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const canvas = document.getElementById("c3d-canvas");
    if (!canvas || !c3dLook.engine) return toast("Model still loading", "Wait for the 3D model to finish drawing, then save the picture.", "warn");
    try {
      const url = canvas.toDataURL("image/jpeg", 0.92);
      const name = `tiger-striped-3d-${(saveBtn.getAttribute("data-c3d-name") || "model").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "model"}.jpg`;
      if (typeof downloadDataUrl === "function") downloadDataUrl(name, url);
      else { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); }
      toast("3D picture saved", `${name} was saved to this device.`, "ok");
    } catch (err) {
      toast("Could not save the picture", "Try again once the 3D model has finished drawing.", "bad");
    }
  }, true);
  function customer3dPage(param) {
    const c = signedCustomer();
    if (!c) return login3();
    const all = myStudio3d(c);
    if (!all.length) {
      return {
        title: "3D Studio",
        eyebrow: "Customer portal",
        html: `
        <div class="page-head">
          <div><div class="flex gap8 mb6">${badge("Customer portal", "tiger")}${badge("Your 3D Studio", "viking")}</div><h1>Your 3D Studio</h1><div class="lede">Your Tiger Striped sales associate or office can send a 3D model of your home here with your quote. When it arrives, you can turn the house to see every side of the roof and open the roof pictures.</div></div>
          <div class="actions"><a class="btn ghost" href="#/customer-estimates">${icon("file")}Open your quotes</a><a class="btn ghost" href="#/customer-sales">${icon("chat")}Ask your sales associate</a></div>
        </div>
        <div class="card"><div class="empty"><b>No 3D model sent yet</b>Nothing has been sent to your 3D Studio yet. Open your quote portal to see your quotes, or ask your Tiger Striped sales associate to send a 3D model of your property.<div class="btn-row mt12"><a class="btn primary" href="#/customer-estimates">${icon("file")}Open quote portal</a><a class="btn ghost" href="#/customer-sales">${icon("chat")}Message your sales associate</a></div></div></div>`
      };
    }
    const id = String(param || "").trim();
    const est = all.find((e) => e.id === id) || all[0];
    const s2 = get();
    const wo = est.woId ? (s2.roofing.workOrders || []).find((w) => w.id === est.woId) || null : null;
    const s3 = est.studio3d || {};
    const plan = s3.plan || (typeof quoteRoofPlan === "function" ? quoteRoofPlan(est, priceEstimate(est), wo) : null);
    const pics = [];
    if (plan && Array.isArray(plan.ring) && plan.ring.length >= 3 && typeof roofDrawImages === "function") {
      try {
        const draw = roofDrawImages({ ...plan, pitch: Number(plan.pitch) || Number(est.pitch) || 6, roofType: plan.roofType || est.roofType || "gable", addressLabel: plan.addressLabel || est.address || "", scope: "studio" });
        if (draw && draw.roof3d && draw.roof3d.data) pics.push({ label: "3D roof drawing", note: `Every slope and edge lifted into a 3D line drawing \xB7 ${Number(plan.pitch) || Number(est.pitch) || 6}/12 pitch`, src: draw.roof3d.data });
        if (draw && draw.plan && draw.plan.data) pics.push({ label: "Roof blueprint", note: plan.estimated ? "Dimensioned roof plan from the quoted area \xB7 confirm on site" : "Dimensioned roof plan from the measured roof \xB7 every side labelled", src: draw.plan.data });
      } catch (err) {}
    }
    const top = typeof sitePhotoData === "function" ? sitePhotoData(est.sitePhotos || {}, "top") : "";
    const street = typeof sitePhotoData === "function" ? sitePhotoData(est.sitePhotos || {}, "street") : "";
    if (top) pics.push({ label: "Satellite view", note: "Overhead view of the property", src: top });
    if (street) pics.push({ label: "Street front", note: "Front of the home from the street", src: street });
    (est.photos || []).filter((ph) => ph && ph.data).slice(0, 6).forEach((ph, i) => pics.push({ label: ph.name || `Site photo ${i + 1}`, note: "Photo from your quote", src: ph.data }));
    const tierLabel = { good: "Good", better: "Better", best: "Best" }[String(s3.packageTier || est.packageTier || "").toLowerCase()] || "";
    const shapeRaw = String(s3.roofType || est.roofType || "gable").toLowerCase();
    const shapeLabel = `${shapeRaw.charAt(0).toUpperCase()}${shapeRaw.slice(1)} roof`;
    const viewBtns = [["hero", "3/4 view"], ["front", "Front"], ["right", "Right side"], ["back", "Back"], ["left", "Left side"], ["top", "Top"]];
    return {
      title: "3D Studio",
      eyebrow: "Customer portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Customer portal", "tiger")}${badge("Your 3D Studio", "viking")}${badge(`${pics.length} picture${pics.length === 1 ? "" : "s"}`, "muted")}</div>
          <h1>${esc(est.address || "Your home")} in 3D</h1>
          <div class="lede">Quote ${esc(s3.quoteId || est.quoteId || est.id)} \xB7 sent ${esc(fmtDateTime(s3.sentAt))} by ${esc(s3.sentBy || "Tiger Striped")}. Turn the house to see the roof from every side, then open the pictures below.</div>
        </div>
        <div class="actions"><button class="btn primary" type="button" data-c3d-save data-c3d-name="${esc(est.address || "home")}">${icon("download")}Save a picture</button><button class="btn ghost" type="button" data-action="cust-estimate-open" data-id="${esc(est.id)}">${icon("file")}Open your quote</button><a class="btn ghost" href="#/customer-sales">${icon("chat")}Ask about this model</a></div>
      </div>

      ${all.length > 1 ? `<div class="card mb18"><div class="card-head"><h3>${icon("roof")}Your 3D models</h3><div class="right">${badge(`${all.length} sent`, "muted")}</div></div><div class="flex gap8 wrap">${all.map((x) => `<a class="btn xs ${x.id === est.id ? "primary" : "ghost"}" href="#/customer-3d/${esc(x.id)}">${esc(x.address || x.id)} \xB7 ${esc(fmtDate(x.studio3d.sentAt))}</a>`).join("")}</div></div>` : ""}

      <div class="col gap16">
        <div class="r3d-card r3d-stage-card" id="c3d-viewer">
          <div class="r3d-stage" id="c3d-stage">
            <canvas id="c3d-canvas" data-est-id="${esc(est.id)}" aria-label="Interactive 3D model of ${esc(est.address || "your home")}. Drag to turn the house, scroll or pinch to zoom."></canvas>
            <div id="c3d-gl-status" class="r3d-gl-status"><span class="r3d-spin"></span><span>Building your 3D model\u2026</span></div>
            <div class="r3d-hud r3d-hud-top">
              <div class="r3d-hud-left"><span class="r3d-live-pill"><i></i>LIVE 3D</span><span class="r3d-hud-text">Your 3D model \xB7 drag to turn</span></div>
            </div>
            <div class="r3d-hud r3d-hud-bottom">
              <div class="r3d-views" role="group" aria-label="Camera views">${viewBtns.map(([vid, label]) => `<button type="button" class="r3d-view-btn${vid === "hero" ? " on" : ""}" data-c3d-view="${vid}" title="${esc(label)} view">${esc(label)}</button>`).join("")}</div>
              <div class="r3d-cam-ctrls" role="group" aria-label="Orbit and zoom controls">
                <button type="button" data-c3d-cam="orbit-left" title="Turn left" aria-label="Turn left">\u21ba</button>
                <button type="button" data-c3d-cam="orbit-right" title="Turn right" aria-label="Turn right">\u21bb</button>
                <button type="button" data-c3d-cam="tilt-up" title="Tilt up" aria-label="Tilt up">\u2191</button>
                <button type="button" data-c3d-cam="tilt-down" title="Tilt down" aria-label="Tilt down">\u2193</button>
                <button type="button" data-c3d-cam="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
                <button type="button" data-c3d-cam="zoom-out" title="Zoom out" aria-label="Zoom out">\u2212</button>
                <button type="button" data-c3d-cam="auto" title="Turn by itself" aria-label="Auto-rotate 360 degrees">360\xB0</button>
                <button type="button" data-c3d-cam="reset" title="Reset view" aria-label="Reset view">\u2302</button>
              </div>
            </div>
            <div class="r3d-drag-hint">Drag to turn the house \xB7 scroll or pinch to zoom</div>
          </div>
        </div>
        <div class="grid g-2-1" style="align-items:start">
          <div class="card" id="c3d-pictures">
            <div class="card-head"><h3>${icon("camera")}Pictures of your roof</h3><div class="right">${badge(`${pics.length} picture${pics.length === 1 ? "" : "s"}`, "tiger")}</div></div>
            ${pics.length ? `<div class="c3d-pics">${pics.map((p) => `<figure class="c3d-pic"><a class="c3d-pic-open" href="${p.src}" target="_blank" rel="noopener" title="Open this picture full size"><img src="${p.src}" alt="${esc(p.label)} for ${esc(est.address || "your home")}" loading="lazy" decoding="async"></a><figcaption><b>${esc(p.label)}</b>${esc(p.note)}</figcaption></figure>`).join("")}</div>` : `<div class="empty"><b>No pictures with this model yet</b>Ask the office to add roof photos or a measured outline to your quote, then send the model again.</div>`}
            <div class="tiny dim mt10">Tap a picture to open it full size. These roof drawings and photos belong to quote ${esc(s3.quoteId || est.quoteId || est.id)}.</div>
          </div>
          <div class="card" id="c3d-details">
            <div class="card-head"><h3>${icon("roof")}Model details</h3><div class="right">${badge("From your quote", "viking")}</div></div>
            <div class="receipt">
              ${kv("Property", `${esc(est.address || "")}${est.city ? `, ${esc(est.city)}` : ""}`)}
              ${kv("Quote", esc(s3.quoteId || est.quoteId || est.id))}
              ${kv("Product", esc(s3.product || est.product || "\u2014"))}
              ${s3.finishName ? kv("Roof finish", esc(s3.finishName)) : ""}
              ${tierLabel ? kv("Package", `${esc(tierLabel)} package`) : ""}
              ${kv("Roof shape", esc(shapeLabel))}
              ${kv("Pitch", `${Number(s3.pitch) || Number(est.pitch) || 6}/12`)}
              ${kv("Roof area", `${numFmt(Number(s3.areaSqft) || Number(est.areaSqft) || 0)} sq ft`)}
              ${kv("Sent by", esc(s3.sentBy || "Tiger Striped"))}
              ${kv("Sent on", esc(fmtDateTime(s3.sentAt)))}
            </div>
            <div class="note mt12">${icon("shield")} This model is yours to view. Drag to turn it, scroll or pinch to zoom, or use the view and turn buttons on the model. Press <b>Save a picture</b> to keep a copy on this device.</div>
          </div>
        </div>
      </div>`
    };
  }
  var handlers11 = {
    "customer-reset-open": () => {
      showCustomerReset = true;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      setTimeout(() => document.getElementById("fr-email")?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    },
    "customer-reset-cancel": () => {
      showCustomerReset = false;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "customer-reset-submit": async () => {
      await submitPasswordReset("fr");
    },
    "cust-signin": async () => {
      const email = String(val("ci-email") || "").trim();
      const pw = String(val("ci-password") || "");
      const s2 = get();
      /* The owner's own address signs in from the customer door too: the email
         decides the account, so a trimmed sign-in page never locks anyone out. */
      const ownerAddress = String(s2.ownerEmail || OWNER_EMAIL).toLowerCase();
      if (email && pw && ownerAddress && email.toLowerCase() === ownerAddress) {
        const apply = (person, application) => {
          const who = person || { email, name: s2.ownerName || "Owner", role: "admin", status: "hired" };
          s2.role = "admin";
          s2.staffSession = who.email || email;
          s2.staffContractorId = null;
          s2.ownerEmail = s2.ownerEmail || who.email || email;
          s2.ownerName = who.name || s2.ownerName || "Owner";
          s2.auth = { ...s2.auth || {}, email: who.email || email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: Boolean(who.mustChange) };
          s2.profile = { ...s2.profile || {}, name: who.name || "Owner", email: who.email || email };
          s2.remote = { email: who.email || email, name: who.name || "Owner", company: who.company || "Tiger Striped", role: "admin", status: who.status || "hired", application: application || null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
          save();
          window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
          location.hash = who.mustChange ? "#/change-password" : "#/welcome";
        };
        if (await verifyPassword(email, pw)) {
          apply(null);
          toast("Signed in", "Owner access is active.", "ok");
          return;
        }
        if (remote.available !== false) {
          await probe();
          if (remote.available) {
            const res = await login(email, pw, "");
            if (res.ok && res.person) {
              apply(res.person, res.application);
              toast("Signed in", `Welcome, ${res.person.name || "owner"}.`, "ok");
              return;
            }
            if (!res.ok) return toast("Sign-in failed", res.error || "Check the owner email and password.", "warn");
          }
        }
        return toast("Sign-in failed", "Check the owner email and password, or ask the office to reset it.", "warn");
      }
      /* A staff address opens its seat from this door too: the email on the
         account decides what opens, so nobody is sent to the other page to find
         their seat, and the customer door never quietly creates one. */
      const staffRoster = [
        ...(s2.staffAccounts || []),
        ...((s2.roofing && s2.roofing.salesStaff) || []),
        ...((s2.roofing && s2.roofing.contractors) || [])
      ];
      const staffAcct = email && staffRoster.find((a) => a && String(a.email || "").toLowerCase() === email.toLowerCase());
      if (staffAcct && pw) {
        const trialLogin = TRIAL_ACCOUNTS.some((t) => t.email === String(staffAcct.email).toLowerCase() && t.password === pw);
        let person = null;
        if (await verifyPassword(staffAcct.email, pw) || trialLogin) {
          person = staffAcct;
        } else if (remote.available !== false) {
          await probe();
          if (remote.available) {
            const res = await login(email, pw);
            if (res.ok && res.person && ["admin", "sales", "contractor", "worker"].includes(res.person.role)) person = res.person;
            else if (res.status === 401) return toast("Wrong password", "Check the password for this portal account.", "warn");
          }
        }
        if (!person) return toast("Wrong password", "Check the password for this portal account.", "warn");
        s2.role = person.role;
        s2.roleName = String(person.roleName || "");
        s2.staffSession = person.email;
        s2.staffContractorId = person.refId || null;
        s2.auth = { ...s2.auth || {}, email: person.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
        s2.profile = { ...s2.profile || {}, name: person.name, email: person.email };
        save();
        await rememberPassword(person.email, pw);
        toast("Signed in", `Welcome, ${person.name}. ${person.role === "worker" ? "Your crew portal is open." : "Your seat is waiting."}`, "ok");
        location.hash = person.role === "worker" ? "#/crew" : "#/welcome";
        return;
      }
      if (email && pw && remote.available !== false) {
        await probe();
        if (remote.available) {
          const res = await login(email, pw, "", "customer");
          if (res.ok) window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
          if (res.ok && res.person?.role === "customer") {
            const p = res.person;
            s2.customers = s2.customers || [];
            let c2 = s2.customers.find((x) => String(x.email).toLowerCase() === p.email.toLowerCase());
            if (!c2) {
              c2 = { id: nextCustomerId(), name: p.name, email: p.email, phone: p.phone || "", address: p.address || "", city: p.city || "Calgary", since: String((/* @__PURE__ */ new Date()).getFullYear()), remote: true };
              s2.customers.unshift(c2);
            }
            if (p.phone) c2.phone = p.phone;
            s2.remote = { email: p.email, name: p.name, company: "", role: "customer", status: "active", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
            await rememberPassword(email, pw);
            save();
            signIn(c2);
            toast("Signed in", `Welcome back, ${c2.name}. This account opens on any device.`, "ok");
            return;
          }
          if (res.status === 401 && !(s2.customers || []).some((x) => String(x.email).toLowerCase() === email.toLowerCase())) {
            return toast("Sign-in failed", "No account with that email on this device or on the server. Create one below.", "warn");
          }
        }
      }
      const c = (s2.customers || []).find((x) => String(x.email).toLowerCase() === email.toLowerCase());
      if (!c || !await verifyPassword(c.email, pw)) return toast("Sign-in failed", "Check the email and password, or create an account below.", "warn");
      signIn(c);
      toast("Signed in", `Welcome back, ${c.name}.`, "ok");
    },
    "cust-signup": async () => {
      const name = String(val("cu-name") || "").trim();
      const email = String(val("cu-email") || "").trim();
      const phone = String(val("cu-phone") || "").trim();
      const pw = String(val("cu-password") || "");
      const address = String(val("cu-address") || "").trim();
      const city = String(val("cu-city") || "").trim() || "Calgary";
      const reviewTextOptIn = checked("cu-review-text");
      signupDraft = { name, email, phone, address, city, pw, reviewTextOptIn };
      if (name.length < 2) return toast("Name required", "Enter your first and last name.", "warn");
      if (!validEmail(email)) return toast("Check the email", "Enter a valid email address.", "warn");
      const staff = staffEmailFor(email);
      if (staff) return toast("That is a staff address", `${email} belongs to ${staff}. Use your own email address, or ask the office to set up a staff account.`, "warn");
      if (phone && phone.replace(/\D/g, "").length < 10) return toast("Check the phone", "Enter a phone number with at least 10 digits, or leave it blank.", "warn");
      if (reviewTextOptIn && phone.replace(/\D/g, "").length < 10) return toast("Add your phone number", "Enter the mobile number for your review request text, or untick the review text box.", "warn");
      const pwProblem = passwordProblem(pw, { email, name });
      if (pwProblem) return toast("Password needs work", pwProblem, "warn");
      /* Name, email and password are enough to create the account. The property
         can be added in the portal or on the first quote. */
      const s2 = get();
      const carried = carriedQuoteForSignup();
      s2.customers = s2.customers || [];
      if (s2.customers.some((x) => String(x.email).toLowerCase() === email.toLowerCase())) {
        return toast("Account already exists", "Sign in with that email address instead.", "warn");
      }
      if (remote.available !== false) {
        await probe();
        if (remote.available) {
          const res = await signup({ name, email, phone, password: pw, city, address, reviewTextOptIn });
          if (!res.ok) {
            if (res.status === 409) return toast("Account already exists", "Sign in with that email and password instead.", "warn");
            return toast("Could not create the account", res.error || "Try again in a moment.", "warn");
          }
          signupDraft = null;
          const c2 = { id: nextCustomerId(), name, email, phone, address, city, since: String((/* @__PURE__ */ new Date()).getFullYear()), reviewTextOptIn, remote: true };
          const carriedIds = attachCarriedQuote(s2, c2, { name, email, phone, address, city }, carried);
          s2.customers.unshift(c2);
          recordReferralSignup(s2, c2);
          s2.remote = { email, name, company: "", role: "customer", status: "active", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
          await rememberPassword(email, pw);
          markPostSignupInstall();
          save();
          signIn(c2);
          toast("Account created", `${carriedIds.length ? `Quote request ${carriedIds.join(" \xB7 ")} is saved with this account. ` : ""}Welcome, ${name}. Sign in with this email and password on any device.`, "ok");
          return;
        }
      }
      await rememberPassword(email, pw);
      signupDraft = null;
      const c = { id: nextCustomerId(), name, email, phone, address, city, since: String((/* @__PURE__ */ new Date()).getFullYear()), reviewTextOptIn };
      const carriedIds = attachCarriedQuote(s2, c, { name, email, phone, address, city }, carried);
      s2.customers.unshift(c);
      recordReferralSignup(s2, c);
      markPostSignupInstall();
      save();
      signIn(c);
      toast("Account created", `${carriedIds.length ? `Quote request ${carriedIds.join(" \xB7 ")} is saved with this account. ` : ""}Welcome, ${name}. Your property is on file.`, "ok");
    },
    "staff-signin": async () => {
      const email = String(val("st-email") || "").trim();
      const pw = String(val("st-password") || "");
      const s2 = get();
      s2.staffAccounts = s2.staffAccounts || [];
      const acct2 = s2.staffAccounts.find((a) => String(a.email).toLowerCase() === email.toLowerCase());
      if (!acct2) {
        const app = (s2.contractorApplications || []).find((a) => String(a.email || "").toLowerCase() === email.toLowerCase());
        if (app && app.decision === "hired") return toast("Account not created yet", "The office has hired you but the portal login is still being set up. Try again in a moment.", "warn");
        if (app) return toast("Application in review", "Your application is with the hiring desk. You can sign in once you are hired.", "warn");
        return toast("No portal account", "Use the work email you applied with. A partner portal account is created when the office approves you and your subscription starts.", "warn");
      }
      if (!await verifyPassword(acct2.email, pw)) return toast("Wrong password", "Check the password you chose when you applied.", "warn");
      s2.role = acct2.role;
      s2.staffSession = acct2.email;
      s2.staffContractorId = acct2.refId || null;
      s2.auth = { ...s2.auth || {}, email: acct2.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false };
      s2.profile = { ...s2.profile || {}, name: acct2.name, email: acct2.email };
      save();
      toast("Signed in", `Welcome, ${acct2.name}. ${acct2.role === "sales" ? "Your sales seat is waiting." : "Your seat and the auction feed are waiting."}`, "ok");
      location.hash = "#/welcome";
    },
    "cust-ai-send": () => {
      const s2 = get();
      const c = signedCustomer();
      const q = String(val("cust-ai-input") || "").trim() || "Hello";
      const reply = customerAnswer(q, s2, c);
      s2.customerChat = Array.isArray(s2.customerChat) ? s2.customerChat : [];
      s2.customerChat.push({ from: "me", at: (/* @__PURE__ */ new Date()).toISOString(), body: q });
      s2.customerChat.push({ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: reply.text });
      if (s2.customerChat.length > 80) s2.customerChat = s2.customerChat.slice(-80);
      s2.customerAiTopic = reply.topic;
      save();
    },
    "cust-ai-suggest": (question) => {
      const s2 = get();
      const c = signedCustomer();
      const q = String(question || "Hello");
      const reply = customerAnswer(q, s2, c);
      s2.customerChat = Array.isArray(s2.customerChat) ? s2.customerChat : [];
      s2.customerChat.push({ from: "me", at: (/* @__PURE__ */ new Date()).toISOString(), body: q });
      s2.customerChat.push({ from: "ai", at: (/* @__PURE__ */ new Date()).toISOString(), body: reply.text });
      if (s2.customerChat.length > 80) s2.customerChat = s2.customerChat.slice(-80);
      s2.customerAiTopic = reply.topic;
      save();
    },
    "cust-share-open": () => {
      const s2 = get();
      const c = signedCustomer();
      if (!c) return;
      const link = shareLinkFor(c);
      const list2 = myReferrals(c);
      const credited = list2.filter((r) => r.status === "Credited").reduce((n4, r) => n4 + Number(r.reward || REFERRAL_REWARD), 0);
      const pending = list2.filter((r) => r.status !== "Credited").reduce((n4, r) => n4 + Number(r.reward || REFERRAL_REWARD), 0);
      openModal({
        title: "Share app",
        subtitle: `Refer a friend or family member \xB7 ${money(REFERRAL_REWARD)} cash back`,
        submitLabel: "Send the invitation",
        action: "cust-refer-send",
        body: `<div class="between"><div><div class="eyebrow">Your referral link</div><div style="font-weight:700;font-size:21.9px">${money(REFERRAL_REWARD)} for every job booked</div><div class="tiny dim">Tiger Striped</div></div><div class="right">${badge(referralCode(c), "viking")}</div></div>
      <div class="receipt mt14">
        ${kv("Your link", `<span class="tiny" id="ref-link-text">${esc(link)}</span>`)}
        ${kv("Cash back paid", money(credited))}
        ${kv("On the way", money(pending))}
        ${kv("Friends referred", String(list2.length))}
      </div>
      <div class="btn-row mt10"><button type="button" class="btn xs ghost" data-action="cust-share-copy">${icon("file")}Copy link</button></div>
      <div class="mt16"><div class="small" style="font-weight:650">Who are you sending it to?</div>
        ${field({ label: "Friend or family member's name", id: "ref-name", placeholder: "First and last name" })}
        ${field({ label: "Their email address", id: "ref-email", type: "email", placeholder: "name@example.com" })}
      </div>
      <div class="note mt10">${icon("send")} They can ask for their own quote through your link. When their job is booked, Tiger Striped credits ${money(REFERRAL_REWARD)} cash back to your account \u2014 no limit on how many people you send.</div>
      ${list2.length ? `<div class="mt16"><div class="small" style="font-weight:650">People you have sent</div><div class="mt8">${referralRows(c)}</div></div>` : ""}`
      });
    },
    "cust-share-copy": () => {
      const c = signedCustomer();
      if (!c) return;
      const link = shareLinkFor(c);
      const done = () => toast("Link copied", "Paste it into a text, an email or a group chat.", "ok");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(done).catch(() => toast("Copy it by hand", link, "info"));
        return;
      }
      toast("Your link", link, "info");
    },
    "cust-refer-send": async () => {
      const s2 = get();
      const c = signedCustomer();
      if (!c) return;
      const name = String(val("ref-name") || "").trim();
      const email = String(val("ref-email") || "").trim();
      if (name.length < 2) return toast("Name needed", "Enter the name of the friend or family member you are sending.", "warn");
      if (!validEmail(email)) return toast("Check the email", "Enter a valid email address for them.", "warn");
      if (String(email).toLowerCase() === String(c.email).toLowerCase()) return toast("That is you", "Send the link to someone else \u2014 your own address is already an account.", "warn");
      s2.referrals = Array.isArray(s2.referrals) ? s2.referrals : [];
      if (s2.referrals.some((r) => r && !r.simulated && String(r.email).toLowerCase() === email.toLowerCase() && String(r.owner).toLowerCase() === String(c.email).toLowerCase())) {
        return toast("Already invited", `${name} is already on your list.`, "info");
      }
      const link = shareLinkFor(c);
      const sent = await deliverEmail({
        to: email,
        subject: `${c.name || "A neighbour"} thought you should see Tiger Striped`,
        text: `Hi ${name},\n\n${c.name || "A Tiger Striped customer"} shared their Tiger Striped link with you. Tiger Striped is an Alberta renovation company that runs a sealed-bid partner auction and one fixed quote for roofing, siding, stone and 13 other trades.\n\nAsk for your own quote here: ${link}\n\nIf you book a job through this link, Tiger Striped records the referral for ${c.name || "your friend"}.\n\nTiger Striped\noffice@tigerstriped.ca\n1-587-914-6423`
      }).catch((err) => ({ ok: false, reason: String(err && err.message ? err.message : err) }));
      const rec = {
        id: nextStampId("REF", (s2.referrals || []).map((r) => r && r.id)),
        owner: c.email,
        name,
        email,
        code: referralCode(c),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        status: "Invited",
        reward: REFERRAL_REWARD,
        note: sent && sent.ok ? (sent.mode === "postbox" ? "Invitation captured in mail test mode" : "Invitation emailed from your link") : "Invite saved \u2014 email not sent",
        emailSent: Boolean(sent && sent.ok && sent.mode !== "postbox"),
        deliveryError: sent && sent.ok ? null : sent?.reason || "not-sent"
      };
      s2.referrals.unshift(rec);
      save();
      closeModal();
      if (sent && sent.ok) {
        if (sent.mode === "postbox") {
          toast("Invite saved \u00B7 email is in test mode", `No mail key is set, so the invite to ${email} was captured instead of delivered. Copy your link and send it yourself.`, "warn");
        } else {
          toast("Invitation sent", `${name} has your link. ${money(REFERRAL_REWARD)} is credited when their job is booked.`, "ok");
        }
      } else {
        toast("Invite saved \u2014 email not sent", `The email to ${email} did not send (${emailReason(sent && sent.reason)}). Copy your link and send it yourself.`, "warn");
      }
      if (String(location.hash || "").startsWith("#/customer")) window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "cust-staff": () => {
      const s2 = get();
      s2.customerSession = s2.customerSession || null;
      s2.role = "sales";
      s2.auth.signedOut = true;
      save();
      location.hash = "#/signin";
    },
    /* Tapping Ask about these pictures puts the question in the message box, so the
       homeowner can ask the crew about a picture without retyping the day. */
    "cust-ask-photo": (value) => {
      const parts = String(value || "").split("|");
      const at = parts[1] || "";
      const box = document.getElementById("cc-body");
      if (!box) return toast("Open your job", "Open the progress page for your job to ask the crew.", "warn");
      const day = at ? fmtDate(String(at).slice(0, 10), true) : "today";
      box.value = `About the pictures from ${day}: `;
      box.focus();
      box.scrollIntoView({ block: "center" });
      toast("Ask about the picture", "Finish your question and send it to the crew.", "ok");
    },
    /* A homeowner can put a complaint about the crew on the record from here. It goes
       straight into the office dispute register with the date, the job and the crew. */
    "cust-crew-complaint-open": () => {
      const s2 = get();
      const lo = signedCustomer();
      if (!lo) return toast("Sign in first", "Complaints are tied to your own job.", "warn");
      const mine = myJobs(lo);
      if (!mine.length) return toast("No job on file", "A complaint needs a job at your address. Call the office and quote your name.", "warn");
      openModal({
        title: "Log a dispute",
        subtitle: "The office answers this, not the crew",
        submitLabel: "Send the dispute",
        action: "cust-crew-complaint-submit",
        body: `<div class="note mb12">${icon("shield")} This goes to the Tiger Striped office with the date and time. The crew is not charged back, and the office will call you back on the number on file.</div>
        ${field({ label: "What is it about", id: "ccc-cat", type: "select", options: CREW_COMPLAINT_CATEGORIES })}
        ${field({ label: "Tell us what happened", id: "ccc-text", type: "textarea", rows: 4, placeholder: "In your words \u2014 what you saw, when, and what you want fixed" })}
        <div class="field"><span>Which job</span><select id="ccc-wo">${mine.map((w) => `<option value="${esc(w.id)}">${esc(w.id)} \xB7 ${esc(w.address)}, ${esc(w.city)}</option>`).join("")}</select></div>`
      });
    },
    "cust-crew-complaint-submit": () => {
      const s2 = get();
      const lo = signedCustomer();
      if (!lo) return closeModal();
      const text = val("ccc-text");
      if (String(text).trim().length < 12) return toast("Add the details", "Write what happened so the office can act on it.", "warn");
      const w = myJobs(lo).find((x) => x.id === val("ccc-wo"));
      if (!w) return toast("Not your job", "That dispute must belong to one of your own jobs.", "warn");
      const d = createCrewComplaint(w, { category: val("ccc-cat"), text, by: lo.name, source: "customer" });
      closeModal();
      toast("Dispute logged", `${d.id} \xB7 ${d.category} \xB7 the office will call you back`, "ok");
      location.hash = "#/customer-disputes";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* The customer keeps their own details current from the portal. */
    "cust-address-save": async () => {
      const lo = signedCustomer();
      if (!lo) return toast("Sign in first", "Your details are tied to your own customer file.", "warn");
      const result = await saveCustomerDetails(lo, readCustomerDetails(), { by: "Customer" });
      if (!result.ok) return toast("Check your details", result.error, "warn");
      if (!result.changed) return toast("No change", "Your details already match what is on file.", "info");
      toast("Details saved", detailsSavedToast(result), "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* The office edits the same fields on the customer file, through the same
       routine, so an address change behaves the same wherever it is made. */
    "sales-customer-details-open": (id) => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Sales or admin only", "The office keeps the customer book.", "warn");
      const c = (s2.customers || []).find((x) => x && x.id === id);
      if (!c) return toast("Customer not found", "That file is not in the book.", "warn");
      openModal({
        title: "Edit customer details",
        subtitle: `${c.name} \xB7 ${c.id}`,
        submitLabel: "Save details",
        action: "sales-customer-details-save",
        body: `${customerDetailsFields(c, myJobs(c)[0], { prefix: "scd", office: true })}
        ${cfInputs(s2, "customer", c.customFields, "scd-cf")}
        <div class="note mt12">${icon("shield")} ${myJobs(c).length ? "An address change moves every job at it, its signed quote and its acceptance record, tells the assigned crew and flags the measurement for a re-check." : "No job is on file yet, so an address change is saved on the customer file only. The first job opened for them starts at this address."} The customer sees the same file in their portal.</div>
        <input type="hidden" id="scd-id" value="${esc(c.id)}">`
      });
    },
    "sales-customer-details-save": async () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return closeModal();
      const c = (s2.customers || []).find((x) => x && x.id === val("scd-id"));
      if (!c) return closeModal();
      const cfVals = cfReadValues(s2, "customer", "scd-cf");
      const result = await saveCustomerDetails(c, readCustomerDetails("scd"), { by: currentPersona().name || "The office" });
      if (!result.ok) return toast("Check the details", result.error, "warn");
      const cfChanged = cfApplyValues(c, cfVals);
      if (cfChanged) {
        addAudit({ action: "Customer custom fields updated", subject: c.id, outcome: `${c.name} \xB7 custom fields saved` });
        save();
      }
      closeModal();
      if (!result.changed && !cfChanged) return toast("No change", "Those details already match the file.", "info");
      if (result.changed) {
        toast("Customer details saved", `${detailsSavedToast(result)}${cfChanged ? " \xB7 custom fields updated" : ""}`, "ok");
      } else {
        toast("Custom fields saved", `${c.name} \xB7 custom fields updated`, "ok");
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "cust-review-submit": () => {
      const s2 = get();
      const lo = signedCustomer();
      if (!lo) return closeModal();
      const inv = (s2.invoices || []).find((i) => i.id === val("crv-inv"));
      if (!inv) return closeModal();
      const w = myJobs(lo).find((x) => x.id === inv.woId);
      if (!w) return toast("Not your job", "This review belongs to another property.", "warn");
      if (reviewForJob(w.id)) {
        closeModal();
        return handlers11["cust-pay-open"](inv.id);
      }
      const stars2 = Number(val("crv-stars"));
      const title = val("crv-title").trim();
      const body = val("crv-body").trim();
      if (!Number.isInteger(stars2) || stars2 < 1 || stars2 > 5) return toast("Choose a rating", "Pick one to five stars for the crew.", "warn");
      if (title.length < 4) return toast("Add a headline", "A short headline helps the next homeowner.", "warn");
      if (body.length < 20) return toast("Write a little more", "Tell homeowners what the crew actually did \u2014 at least a sentence.", "warn");
      const c = w.auction?.winnerId ? contractorById(w.auction.winnerId) : null;
      const outcome = recordCustomerReview({ w, c, stars: stars2, title, body, customer: lo.name });
      if (!outcome) return toast("Review not saved", "The crew on this job could not be found. Call the office.", "warn");
      closeModal();
      toast("Review posted", `${stars2} stars \xB7 saved to the reviews page and the contractor card`, "ok");
      return handlers11["cust-pay-open"](inv.id);
    },
    /* The customer's acceptance of the finished work. It does not release the
       completion money on its own: Tiger Striped must accept too. */
    "cust-completion-open": (id) => {
      const lo = signedCustomer();
      if (!lo) return toast("Sign in first", "Your acceptance is tied to your own job.", "warn");
      const w = myJobs(lo).find((x) => x.id === id);
      if (!w) return toast("Not your job", "This job belongs to another property.", "warn");
      if (!isJobComplete(w)) return toast("Crew still working", "You can accept the work after the crew signs it complete.", "warn");
      const a = completionAcceptanceOf(w);
      if (a.customerAt) return toast("Already accepted", `You accepted ${w.id} on ${fmtDate(a.customerAt)}.`, "info");
      openModal({
        title: "Work accepted \u2014 accept the finished work",
        subtitle: `${w.id} \xB7 ${w.address || "Your property"}`,
        submitLabel: "Work accepted",
        action: "cust-completion-submit",
        body: `<div class="note">${icon("shield")} <b>What your acceptance does.</b> It tells Tiger Striped the finished work is up to the contract and done in a good fashion. The completion money releases from escrow when Tiger Striped accepts too. After the release, a rating pop-up opens for the work and for Tiger Striped. If something is wrong, do not accept it \u2014 report it first and Tiger Striped must fix it.</div>
        ${field({ label: "Signature \u2014 type your full legal name", id: "cca-name", value: lo.name || "", placeholder: "Type your full legal name", attrs: 'class="sig-input" autocomplete="off"', hint: "Typing your name here is your electronic signature, the same in-app signature you use for your contract." })}
        <label class="checkline mt12"><input type="checkbox" id="cca-inspect"> I have looked over the work and reviewed the daily photos and the closing note.</label>
        <label class="checkline mt10"><input type="checkbox" id="cca-standard"> The work is complete to the contract and a high standard, and I have no outstanding deficiency to report.</label>
        <label class="checkline mt10"><input type="checkbox" id="cca-warranty"> I understand that accepting the work does not waive the 30-year workmanship warranty or any other right I have.</label>
        <input type="hidden" id="cca-wo" value="${esc(w.id)}">`
      });
    },
    "cust-completion-submit": () => {
      const lo = signedCustomer();
      if (!lo) return closeModal();
      const w = myJobs(lo).find((x) => x.id === val("cca-wo"));
      if (!w) return closeModal();
      if (!checked("cca-inspect") || !checked("cca-standard") || !checked("cca-warranty")) return toast("Finish the acceptance checks", "Tick all three lines to accept the work.", "warn");
      const sigName = String(val("cca-name") || "").trim();
      if (sigName.length < 3) return toast("Enter your full legal name", "Type the name of the person accepting the work.", "warn");
      const at = (/* @__PURE__ */ new Date()).toISOString();
      w.completionAcceptance = w.completionAcceptance || {};
      w.completionAcceptance.customerAt = at;
      w.completionAcceptance.customerBy = lo.name;
      w.completionAcceptance.customerSignature = signatureRecordFor({ name: sigName, at, role: "customer", email: lo.email || "", method: "In-app typed name \xB7 customer completion acceptance", agreed: "Inspection, standard and warranty checks ticked", text: `Completion acceptance ${w.id} \xB7 ${w.address || ""} \xB7 customer ${sigName} \xB7 ${at}` });
      addAudit({ action: "Customer accepted completed work", subject: w.id, outcome: `${lo.name} \xB7 Tiger Striped acceptance ${w.completionAcceptance.officeAt ? "recorded" : "still needed"} \xB7 material invoice ${materialInvoicePaidFor(w) ? "paid" : "unpaid"}` });
      save();
      const released = w.completionAcceptance.officeAt ? releaseEscrow(w, { by: lo.name }) : null;
      closeModal();
      toast(released ? "Work accepted and completion released" : "Work accepted", released ? `${money(released.releasedAmount || 0)} completion balance released from escrow \xB7 your receipt is in documents` : w.completionAcceptance.officeAt ? "Tiger Striped has accepted too. The completion money waits for the supplier invoice to be paid in full." : "Your acceptance is recorded. The completion money waits for Tiger Striped's acceptance as well.", released ? "ok" : "info");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      if (released) {
        jobRatingPromptKey = "";
        openJobRatingModal(w, lo);
      }
    },
    /* End-of-job rating pop-up, after the completion money has left escrow. */
    "cust-job-rating-open": (id) => {
      const lo = signedCustomer();
      if (!lo) return toast("Sign in first", "Ratings are tied to your own job.", "warn");
      const w = myJobs(lo).find((x) => x.id === id);
      if (!w) return toast("Not your job", "This job belongs to another property.", "warn");
      if (!jobEscrowReleased(w)) return toast("Rating opens after escrow releases", "Rate the job once both sides accept the work and the completion money leaves escrow.", "info");
      if (jobRatingFor(w.id)) return toast("Already rated", `You rated ${w.id} on ${fmtDate(jobRatingFor(w.id).at)}.`, "info");
      openJobRatingModal(w, lo);
    },
    "cust-job-rating-submit": () => {
      const lo = signedCustomer();
      if (!lo) return closeModal();
      const w = myJobs(lo).find((x) => x.id === val("jr-wo"));
      if (!w) return closeModal();
      if (jobRatingFor(w.id)) {
        closeModal();
        return toast("Already rated", `You already rated ${w.id}.`, "info");
      }
      const pick = (name) => {
        const el = document.querySelector(`#modal-root input[name="${name}"]:checked`);
        return el ? Number(el.value) : 0;
      };
      const workStars = pick("jr-crew-stars");
      const tsStars = pick("jr-ts-stars");
      if (!(workStars >= 1 && workStars <= 5)) return toast("Pick a star rating", "Click one to five stars for the work.", "warn");
      if (!(tsStars >= 1 && tsStars <= 5)) return toast("Rate Tiger Striped", "Click one to five stars for dealing with Tiger Striped.", "warn");
      const out = recordJobRating({ w, crewStars: workStars, companyStars: tsStars, body: val("jr-body"), customer: lo.name });
      if (!out || out.already) {
        closeModal();
        return toast("Already rated", `You already rated ${w.id}.`, "info");
      }
      closeModal();
      toast("Thank you \u2014 rating posted", `${workStars} \u2605 for the work \xB7 ${tsStars} \u2605 for Tiger Striped \xB7 saved to the partner, crew and Tiger Striped ratings`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* Pay now, from the homeowner's side of the progress bar. */
    "cust-pay-open": async (id) => {
      const s2 = get();
      const lo = signedCustomer();
      if (!lo) return toast("Sign in first", "Payments are tied to your own job.", "warn");
      const inv = (s2.invoices || []).find((i) => i.id === id);
      if (!inv) return toast("Invoice not found", "The office has not issued it yet.", "warn");
      const mine = myJobs(lo).some((w) => w.id === inv.woId);
      if (!mine) return toast("Not your invoice", "This invoice belongs to another property.", "warn");
      if (inv.status === "paid") return toast("Already paid", `${inv.id} \xB7 ${money(invTotalOf(inv))} \xB7 receipt in your documents`, "info");
      const topUp = escrowTopUpOf(inv);
      if (inv.status === "escrow" && !(topUp > 5e-3)) return toast("Already paid into escrow", `${money(invTotalOf(inv))} is held in escrow. Tiger Striped receives no material money until it has paid the supplier invoice in full, and the balance releases only when you and Tiger Striped accept the finished work, with your receipt filed then.`, "info");
      const due = dueNow(inv);
      if (!(due > 5e-3)) return toast("Nothing due", `${inv.id} has no outstanding balance.`, "info");
      const card = await openCardPayment({
        invoiceId: inv.id,
        amount: due,
        description: `${inv.id} \xB7 ${inv.description || inv.address || "Tiger Striped work"}`,
        email: lo.email,
        onPaid: () => {
          payCustomerInvoice(inv.id, { method: "Stripe card" });
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        }
      });
      if (card.ok) return;
      const localDemo = localDemoHost();
      if (!localDemo && card.reason && card.reason !== "not-configured") {
        return toast("Card payment not started", "No money was taken. Try again, or contact the office to pay by e-transfer or cash.", "warn");
      }
      const sub = round2(due / 1.05);
      const gst = round2(due - sub);
      const escrowPending = escrowDueOf(inv);
      /* The pay sheet explains the full escrow in the customer's own figures:
         the bill, the savings added on top, the price that goes in and the
         refund those savings bring at completion. */
      const payJob = workOrderById(inv.woId);
      const paySavings = round2((payJob ? invoicePriceDrops(payJob, inv).total : 0) * 1.05);
      const payBill = invTotalOf(inv);
      openModal({
        title: topUp > 5e-3 ? "Fund your change order" : escrowPending ? "Fund your escrow" : "Pay your invoice",
        subtitle: `${inv.id} \xB7 ${inv.address}`,
        submitLabel: localDemo ? (topUp > 5e-3 ? `Pay ${money(due)} top-up into escrow` : escrowPending ? `Pay ${money(due)} into escrow` : `Pay ${money(due)} now`) : "Notify the office I want to pay",
        action: "cust-pay-submit",
        body: `<div class="eyebrow">Tiger Striped</div>
      <div class="small" style="font-weight:650;margin:2px 0 10px">Tiger Striped \xB7 Alberta</div>
      <div class="receipt">
        ${kv("Invoice", esc(inv.id))}
        ${kv("Job", `${esc(inv.woId)} \xB7 ${esc(inv.address)}`)}
        ${(() => {
          const w = myJobs(lo).find((x) => x.id === inv.woId);
          if (!w) return "";
          return invoiceLines(w, inv).map((l) => kv(l.label, money(l.amount))).join("");
        })()}
        ${(() => {
          const w = myJobs(lo).find((x) => x.id === inv.woId);
          if (!w) return "";
          const drops = invoicePriceDrops(w, inv);
          if (!(drops.total > 5e-3)) return "";
          return `<div class="eyebrow mt12">What you saved</div>${drops.rows.map((r) => kv(esc(r.label), `\u2212 ${money(r.amount)}`)).join("")}${kv("Total saved", `<b>${money(drops.total)}</b>`)}        <div class="tiny dim mt6">You fund the price on your signed quote, and these savings come back to you once the job is finished and you and Tiger Striped both accept the work. Your receipt shows the refund then.</div>`;
        })()}
        ${(() => {
          const c = crewOnInvoice(inv);
          if (!c.company && !c.foreman) return "";
          return `${c.company ? kv("Crew assigned", esc(c.company) + (c.size ? ` \xB7 ${c.size} workers` : "")) : ""}${c.foreman ? kv("Crew lead", esc(c.foreman)) : ""}`;
        })()}
        ${kv("Invoice subtotal (before GST)", money(invSubtotal(inv)))}
        ${kv("GST (5%) on invoice", money(invGst(inv)))}
        ${kv("Invoice total", money(invTotalOf(inv)))}
        ${invoicePaidToDate(inv) ? kv("Already paid", money(invoicePaidToDate(inv))) : ""}
        ${topUp > 5e-3 ? `${kv("Change order subtotal (before GST)", money(sub))}${kv("GST (5%) in this payment", money(gst))}` : depositDueOf(inv) ? `${kv("Payment subtotal (before GST)", money(sub))}${kv("GST (5%) in this payment", money(gst))}` : ""}
        ${kv(topUp > 5e-3 ? "Change order top-up due" : escrowPending ? "Quote price into escrow (incl. GST)" : depositDueOf(inv) ? `Payment on signing due (${inv.depositPct}%)` : "Balance due", `<b>${money(due)}</b>`)}
        ${kv("Paying with", localDemo ? "Manual payment record \xB7 no card charged" : "Card payment not connected \xB7 no money taken")}
      </div>
      ${escrowPending && !(topUp > 5e-3) ? `<div class="receipt mt12" id="cust-pay-sheet-summary">
        <div class="eyebrow mb6">What you pay and what comes back</div>
        ${kv("Bill when the work is finished", money(payBill))}
        ${paySavings > 5e-3 ? kv("Your savings added on top", `+ ${money(paySavings)}`) : ""}
        ${kv("Price you pay into escrow", `<b>${money(due)}</b>`)}
        ${paySavings > 5e-3 ? kv("Refunded to you at completion", `${money(paySavings)} back to you`) : ""}
      </div>` : ""}
      <div class="note mt12">${icon(topUp > 5e-3 || escrowPending ? "lock" : "shield")} ${localDemo ? (topUp > 5e-3 ? `A change order raised the bill. This puts the ${money(due)} extra into escrow. It stays held until your whole job is complete, then it releases with the rest of your balance and your final receipt is filed.` : escrowPending ? `This puts the price on your signed quote into escrow. Tiger Striped receives no material money until it has paid the supplier invoice for this job in full. Your savings above the finished bill come back to you, and the completion balance releases only when you and Tiger Striped both accept the finished work to a high standard. Your receipt is filed with your documents then.` : `No card payment was completed, so this records the payment against ${esc(inv.id)} as a manual payment (e-transfer or cash), emails your receipt and puts it in your documents straight away.${depositDueOf(inv) ? " The balance is collected when the work is finished." : ""}`) : `Card payment is not connected on this site, so no money has been taken and ${esc(inv.id)} stays open. Send a payment request to the office. They will call you to arrange e-transfer or cash and mark the invoice paid only once the money arrives.`}</div>
      <input type="hidden" id="cpy-id" value="${esc(inv.id)}">`
      });
    },
    "cust-pay-submit": () => {
      const s2 = get();
      const lo = signedCustomer();
      if (!lo) return closeModal();
      const inv = (s2.invoices || []).find((i) => i.id === val("cpy-id"));
      if (!inv) return closeModal();
      if (!myJobs(lo).some((w) => w.id === inv.woId)) return closeModal();
      const wasPaid = inv.status === "paid";
      const amountDue = dueNow(inv);
      const wasTopUp = escrowTopUpOf(inv) > 5e-3;
      if (!localDemoHost()) {
        closeModal();
        addAudit({ actor: lo.name || "Customer", action: "Customer payment requested", subject: inv.id, outcome: `${money(amountDue)} wanted by ${lo.email} \xB7 no money taken yet` });
        addAlert({ tone: "warn", title: "Customer wants to pay", body: `${lo.name || lo.email} wants to pay ${money(amountDue)} on ${inv.id} (${inv.woId || "job"}). No money has been taken. Call them to arrange e-transfer or cash.`, icon: "card", link: inv.woId ? `#/job/${inv.woId}` : "#/roofing-documents" });
        save();
        toast("Payment request sent", `No money has been taken. The office will call you to arrange payment, and ${inv.id} stays open until the money arrives.`, "info");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
      }
      const paidInv = payCustomerInvoice(inv.id, { method: "Manual payment (e-transfer or cash)" });
      closeModal();
      const held = Boolean(paidInv && paidInv.status === "escrow");
      toast(wasPaid ? "Already paid" : wasTopUp ? "Change order top-up paid" : held ? "Paid into escrow" : paidInv && paidInv.status === "paid" ? "Payment sent" : "Payment on signing sent", held ? `${money(amountDue)} ${wasTopUp ? "change order extra added to escrow" : "held in escrow"} \xB7 your final receipt follows when the job is complete` : `${money(wasPaid ? invTotalOf(inv) : amountDue)} incl GST \xB7 receipt in your documents`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      if (!wasPaid && !reviewForJob(inv.woId)) openCustomerReview(inv, lo);
    },
    "cust-escrow-filter": (id) => {
      const s2 = get();
      const lo = signedCustomer();
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === id);
      if (!w) return toast("Job not found", "That job is not on this file.", "warn");
      if (lo ? !myJobs(lo).some((x) => x.id === w.id) : !["sales", "admin"].includes(s2.role)) return toast("Not your job", "Escrow statements stay with the homeowner and the office.", "warn");
      const from = val("es-from") || "";
      const to = val("es-to") || "";
      if (from && to && from > to) return toast("Check the dates", "The start date is after the end date.", "warn");
      escrowStatementFilters[w.id] = { from, to };
      toast("Statement dates updated", escrowStatementRange(w).label, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "cust-escrow-clear": (id) => {
      const s2 = get();
      const lo = signedCustomer();
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === id);
      if (!w) return;
      if (lo ? !myJobs(lo).some((x) => x.id === w.id) : !["sales", "admin"].includes(s2.role)) return;
      delete escrowStatementFilters[w.id];
      toast("Statement dates cleared", "The statement again shows every escrow movement.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "cust-escrow-email-open": (id) => {
      const s2 = get();
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === id);
      if (!w) return toast("Job not found", "That job is not on this file.", "warn");
      const lo = signedCustomer();
      if (lo && !myJobs(lo).some((x) => x.id === w.id)) return toast("Not your job", "This escrow statement belongs to another property.", "warn");
      if (!lo && !["sales", "admin"].includes(s2.role)) return toast("Sign in first", "The statement is emailed from your own portal.", "warn");
      const list2 = (s2.invoices || []).filter((i) => i.woId === w.id);
      const data = escrowStatementPdfData(w, list2, escrowStatementRange(w));
      if (!data.rows.length) return toast("No escrow movements in these dates", "Widen the dates and try again.", "info");
      const to = String(lo?.email || w.customerEmail || "").trim();
      openModal({
        title: "Email the escrow statement",
        subtitle: `${w.id} \xB7 ${data.period.label}`,
        submitLabel: "Send the statement",
        action: "cust-escrow-email-submit",
        body: `${field({ label: "Send to", id: "ese-to", type: "email", value: to, placeholder: "you@example.com", hint: "The statement PDF is attached to the email." })}
        <div class="note">${icon("lock")} The email carries ${esc(data.period.label.toLowerCase())} only: ${data.rows.length} movement${data.rows.length === 1 ? "" : "s"}, ${money(data.summary.paidIn)} paid in, ${money(data.summary.material)} for materials, ${money(data.summary.completion)} on completion, and ${money(data.summary.held)} still held. The PDF is attached, not linked.</div>
        <input type="hidden" id="ese-wo" value="${esc(w.id)}">`
      });
    },
    "cust-escrow-email-submit": async () => {
      const s2 = get();
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === val("ese-wo"));
      if (!w) return closeModal();
      const lo = signedCustomer();
      if (lo && !myJobs(lo).some((x) => x.id === w.id)) return closeModal();
      const to = String(val("ese-to") || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Check the address", "That does not look like an email address.", "warn");
      const list2 = (s2.invoices || []).filter((i) => i.woId === w.id);
      const data = escrowStatementPdfData(w, list2, escrowStatementRange(w));
      if (!data.rows.length) return toast("No escrow movements in these dates", "Widen the dates and try again.", "info");
      const blob = buildEscrowStatementPdf(data);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const attachment = { filename: escrowStatementPdfName(data), contentType: "application/pdf", content: pdfBase64(bytes) };
      const subject = `Your escrow statement \u2014 ${w.id} \xB7 ${data.period.label}`;
      const text = [
        `Hello ${w.customer || "there"},`,
        "",
        `Your escrow statement for ${w.address}, ${w.city} is attached, for ${data.period.label}.`,
        `Paid in during this period ${money(data.summary.paidIn)} \xB7 paid out for materials ${money(data.summary.material)} \xB7 paid out on completion ${money(data.summary.completion)}.`,
        `${money(data.summary.held)} is still held in escrow.`,
        "",
        "The exact supplier invoice is paid out only after Tiger Striped has paid the supplier. The completion balance is paid out only when you and Tiger Striped both accept the finished work.",
        "",
        "Tiger Striped"
      ].join("\n");
      const sent = await deliverEmail({ to, subject, text, job: emailJobInfo(w), attachments: [attachment] }).catch((err) => ({ ok: false, reason: String(err && err.message ? err.message : err) }));
      const status = await mailStatus();
      const captured = Boolean(sent && sent.ok) && Boolean(status && status.mode === "postbox");
      const mail = {
        id: uid("MAIL"),
        key: `${w.id}|escrow-statement|${to}|${Date.now()}`,
        woId: w.id,
        step: "escrow-statement",
        stepLabel: "Escrow statement",
        to,
        customer: w.customer || "Homeowner",
        subject,
        body: text,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        by: lo ? lo.name : currentPersona().name || "Tiger Striped",
        simulated: captured,
        delivered: sent && sent.ok ? sent.id || true : false,
        deliveryError: sent && sent.ok ? null : sent?.reason || "not-configured",
        attachment: { name: attachment.filename, fileName: attachment.filename, mime: attachment.contentType }
      };
      s2.roofing.emails = s2.roofing.emails || [];
      s2.roofing.emails.unshift(mail);
      save();
      closeModal();
      if (sent && sent.ok) {
        if (captured) toast("Email is in test mode", `No mail key is set, so the statement was captured for ${to} instead of delivered. The PDF still downloads from the statement.`, "warn");
        else toast("Escrow statement emailed", `${to} \xB7 ${data.period.label} \xB7 ${money(data.summary.held)} still held`, "ok");
      } else {
        toast("The statement could not be emailed", `${to} \xB7 ${emailReason(sent && sent.reason)}`, "bad");
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "cust-escrow-statement": (id) => {
      const s2 = get();
      const lo = signedCustomer();
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === id);
      if (!w) return toast("Job not found", "That job is not on this file.", "warn");
      if (lo ? !myJobs(lo).some((x) => x.id === w.id) : !["sales", "admin"].includes(s2.role)) return toast("Not your job", "Escrow statements stay with the homeowner and the office.", "warn");
      const list2 = (s2.invoices || []).filter((i) => i.woId === w.id);
      const range = escrowStatementRange(w);
      const data = escrowStatementPdfData(w, list2, range);
      if (!data.rows.length) return toast("No escrow movements in these dates", "Widen the dates and try again.", "info");
      const name = saveEscrowStatementPdf(data);
      toast("Escrow statement downloaded", `${name} \xB7 ${data.period.label} \xB7 ${money(data.summary.paidIn)} in \xB7 ${money(data.summary.material)} for materials \xB7 ${money(data.summary.held)} held`, "ok");
    },
    "cust-estimate-open": (id) => {
      const c = signedCustomer();
      if (!c) return toast("Sign in first", "Quotes are tied to your own customer file.", "warn");
      const e = myEstimates(c).find((x) => x.id === id);
      if (!e) return toast("Quote not found", "That quote is not on your file.", "warn");
      estimateDetailModal(e, c);
    },
    "cust-estimate-close": () => closeModal(),
    "cust-estimate-copy": (id) => {
      const c = signedCustomer();
      if (!c) return;
      const e = myEstimates(c).find((x) => x.id === id);
      if (!e || !e.signedAt) return toast("Not signed yet", "Accept the quote first, then the signed copy is available.", "warn");
      const blob = new Blob([signedQuoteHtml(e, c)], { type: "text/html;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `tiger-striped-signed-${(e.quoteId || e.id).replace(/[^A-Za-z0-9-]+/g, "-")}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
      toast("Signed quote downloaded", "Open it and print or save as PDF. The same confirmation is in your emails.", "ok");
    },
    "cust-estimate-sign": () => {
      const c = signedCustomer();
      if (!c) return closeModal();
      const s2 = get();
      const e = (s2.roofing.estimates || []).find((x) => x.id === val("cst-est-id"));
      if (!e || !myEstimates(c).some((x) => x.id === e.id)) return closeModal();
      if (e.signedAt) {
        closeModal();
        return toast("Already accepted", `${e.quoteId || e.id} was accepted on ${fmtDate(e.signedAt)}.`, "info");
      }
      if (!document.getElementById("cst-est-agree")?.checked) return toast("Agreement required", "Tick the box to confirm you accept the quote terms.", "warn");
      const name = String(val("cst-est-name") || "").trim();
      if (name.length < 3) return toast("Enter your full legal name", "Type the name of the person accepting the quote.", "warn");
      const previous = { signedAt: e.signedAt, signedBy: e.signedBy, signature: e.signature, status: e.status };
      const signedAt = (/* @__PURE__ */ new Date()).toISOString();
      e.signedAt = signedAt;
      e.signedBy = name;
      e.signature = name;
      e.signedEmail = c.email;
      e.status = "signed";
      const quote2 = (s2.roofing.quotes || []).find((q) => q.estimateId === e.id);
      if (quote2) {
        quote2.status = "accepted";
        quote2.acceptedAt = signedAt;
        quote2.signedAt = signedAt;
        quote2.signedBy = name;
      }
      const wo = (s2.roofing.workOrders || []).find((w) => w.id === e.woId);
      if (wo) {
        wo.quoteAcceptedAt = signedAt;
        wo.quoteAcceptedBy = name;
      }
      const acceptance = fileQuoteAcceptance(e, c, name, signedAt);
      addAudit({ action: "Customer quote accepted", subject: e.quoteId || e.id, outcome: `${name} \xB7 ${money(e.estimate)} \xB7 ${e.address}, ${e.city}${e.woId ? ` \xB7 work order ${e.woId}` : ""}` });
      addAlert({ tone: "ok", title: "Quote accepted", body: `${c.name} accepted ${e.quoteId || e.id} for ${money(e.estimate)} at ${e.address}. The work order ${e.woId || "is ready"} is in the portal.`, icon: "file", link: "#/work-orders" });
      const confirmation = sendQuoteAcceptedEmail(e, c, name, signedAt);
      if (save() === false) {
        Object.assign(e, previous);
        if (confirmation) s2.roofing.emails = (s2.roofing.emails || []).filter((m) => m.id !== confirmation.id);
        if (acceptance) s2.roofing.documents = (s2.roofing.documents || []).filter((d) => d.id !== acceptance.id);
        return toast("Could not save the signature", "Remove a saved file and try again.", "warn");
      }
      closeModal();
      haptic("success");
      toast("Quote accepted", `${e.quoteId || e.id} \xB7 ${name}${e.woId ? ` \xB7 work order ${e.woId}` : ""} \xB7 the office has been notified.`, "ok");
      window.location.hash = "#/customer-estimates";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "customer-sales-send": () => {
      const c = signedCustomer();
      if (!c) return toast("Sign in first", "Messages are tied to your own customer file.", "warn");
      const res = sendCustomerThreadMessage(c, "customer", val("cs-body"));
      if (!res.ok) return toast("Message not sent", res.error, "warn");
      const salesPerson = customerSales(c);
      toast("Message sent", salesPerson ? `It is saved on your file and ${salesPerson.name || "your sales associate"} has been notified.` : "It is saved on your file for the Tiger Striped office.", "ok");
    }
  };

