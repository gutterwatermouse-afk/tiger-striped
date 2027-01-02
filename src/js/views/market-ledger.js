// files/js/views/market-ledger.js
/* Tiger Market ledger — the office's record of every marketplace sale and the 5% that
   Tiger Striped keeps. Money moves between the buyer and the seller, so the office
   ticks each fee off here once it has been collected. */
var marketMonthKey = (iso) => {
  /* A sale at 9pm in Alberta is already tomorrow in UTC, so the ledger groups
     by the Alberta calendar day, the same day the rest of the app uses. */
  const day = isoDate(iso);
  return day ? day.slice(0, 7) : "";
};
var marketMonthLabel = (key) => {
  const d = new Date(`${key}-01T12:00:00Z`);
  if (isNaN(d.getTime())) return key;
  return d.toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" });
};
var marketSalePrice = (l) => round2(Number(l.salePrice ?? l.price) || 0);
var marketSaleFee = (l) => {
  const fallback = Number(l.xpCovered) > 0 ? 0 : marketFee(marketSalePrice(l));
  return round2(Number(l.fee ?? fallback) || 0);
};
var marketSaleNet = (l) => round2(Number(l.net ?? (marketSalePrice(l) - marketSaleFee(l))) || 0);
var marketFeePaid = (l) => Boolean(l && l.feeCollectedAt);

function marketLedgerPage(param) {
  const s2 = get();
  const m = marketStore(s2);
  const office = ["admin", "sales"].includes(s2.role);
  if (!office) {
    return {
      title: "Market ledger",
      eyebrow: "Marketplace",
      html: `<div class="page-head"><div><h1>Market ledger</h1><div class="lede">The sale book for Tiger Market is kept by the office.</div></div></div>
      <div class="card">${emptyState("Office only", "Ask the office if you need a copy of a sale record.")}</div>`
    };
  }
  const sales = m.listings
    .filter((l) => l && l.status === "sold" && l.soldAt)
    .sort((a, b) => String(b.soldAt || "").localeCompare(String(a.soldAt || "")));
  const months = [...new Set(sales.map((l) => marketMonthKey(l.soldAt)).filter(Boolean))].sort().reverse();
  const key = months.includes(String(param || "").trim()) ? String(param).trim() : "";
  const rows = key ? sales.filter((l) => marketMonthKey(l.soldAt) === key) : sales;
  const gross = round2(rows.reduce((n, l) => n + marketSalePrice(l), 0));
  const fees = round2(rows.reduce((n, l) => n + marketSaleFee(l), 0));
  const paid = round2(rows.reduce((n, l) => n + marketSaleNet(l), 0));
  const collected = round2(rows.filter(marketFeePaid).reduce((n, l) => n + marketSaleFee(l), 0));
  const outstanding = round2(fees - collected);
  const done = rows.filter(marketFeePaid).length;
  const sellers = new Set(rows.map((l) => String(l.sellerEmail || l.sellerName || "")).filter(Boolean)).size;
  const range = key ? marketMonthLabel(key) : "All time";
  const row = (l) => {
    const paidFee = marketFeePaid(l);
    const covered = round2(Number(l.xpCovered) || 0);
    const dInfo = marketDeliveryInfo(l);
    const dStatus = marketDeliveryStatus(l);
    return `<div class="ml-row" data-xp-covered="${covered}" data-listing-id="${esc(l.id)}" data-delivery-method="${esc(dInfo?.method || "")}" data-signed="${dStatus.signed}" data-delivery-status="${esc(dStatus.label)}">
      <div class="ml-main"><b>${esc(l.title || "Item")}</b><div class="tiny dim">${esc(fmtDate(l.soldAt))} \xB7 ${esc(l.category || "Other")} \xB7 ${esc(l.sellerName || "Crew")} \u2192 ${esc(l.buyerName || "buyer")}${covered > 0 ? ` \xB7 buyer paid ${money(l.buyerPays ?? l.salePrice ?? l.price)}` : ""}</div>
      <div class="tiny mt6">${icon("truck")} Delivery: ${esc(dInfo?.methodLabel || "Not chosen")} \xB7 <b>${esc(dInfo?.priceLabel || "Choose delivery option")}</b> \xB7 Buyer ${dInfo?.buyerSigned ? `signed ${esc(fmtDate(dInfo.buyerSigned.at))}` : "not signed"} \xB7 Seller ${dInfo?.sellerSigned ? `signed ${esc(fmtDate(dInfo.sellerSigned.at))}` : "not signed"}</div>
      <div class="btn-row mt6"><button type="button" class="btn xs ghost" data-action="market-ship-open" data-id="${esc(l.id)}">${icon("truck")}Delivery options &amp; addresses</button><button type="button" class="btn xs ghost" data-action="market-contract-open" data-id="${esc(l.id)}">${icon("file")}Contract &amp; signatures</button></div></div>
      <div class="ml-fig">
        <div class="ml-price">${money(marketSalePrice(l))}<span class="tiny dim">${covered > 0 ? `XP covered ${money(covered)} \xB7 fee ${money(marketSaleFee(l))}` : `fee ${money(marketSaleFee(l))}`}</span></div>
        ${badge(dStatus.label, dStatus.tone)}
        ${covered > 0
          ? `<div class="ml-fee-done">${icon("check")}Tiger Striped covered ${money(covered)}</div>`
          : paidFee
          ? `<div class="ml-fee-done">${icon("check")}Collected ${esc(fmtDate(l.feeCollectedAt))}${l.feeCollectedBy ? ` \xB7 ${esc(l.feeCollectedBy)}` : ""}</div>
             <button type="button" class="btn xs ghost" data-action="market-fee-reopen" data-id="${esc(l.id)}">Undo</button>`
          : `<button type="button" class="btn xs primary" data-action="market-fee-collect" data-id="${esc(l.id)}">${icon("check")}Mark 5% collected</button>`}
      </div>
    </div>`;
  };
  const chip = (label, href, on) => `<a class="ts-chip mk-chip${on ? " on" : ""}" href="${href}">${esc(label)}</a>`;
  return {
    title: "Market ledger",
    eyebrow: "Marketplace",
    html: `
    <div class="page-head">
      <div>
        <h1>Market ledger</h1>
        <div class="lede">Every Tiger Market sale and the 5% Tiger Striped keeps, month by month. Tick a fee off once it has been collected; the ledger keeps the date and who marked it.</div>
      </div>
      <div class="actions">${badge("Office only", "tiger")}</div>
    </div>
    <div class="mk-chips mt14">${chip("All time", "#/market-ledger", !key)}${months.map((k) => chip(marketMonthLabel(k), `#/market-ledger/${k}`, k === key)).join("")}</div>
    <div class="ml-stats">
      <div class="card"><div class="tiny dim">Sales \xB7 ${esc(range)}</div><div class="num" style="font-weight:700;font-size:30px">${rows.length}</div><div class="tiny dim">${sellers} seller${sellers === 1 ? "" : "s"}</div></div>
      <div class="card"><div class="tiny dim">Sold for</div><div class="num" style="font-weight:700;font-size:30px">${money(gross)}</div><div class="tiny dim">Across the ${rows.length === 1 ? "sale" : "sales"} above</div></div>
      <div class="card"><div class="tiny dim">Tiger Striped's 5%</div><div class="num" style="font-weight:700;font-size:30px;color:#ffd7a6">${money(fees)}</div><div class="tiny dim">${money(paid)} to sellers</div></div>
      <div class="card"><div class="tiny dim">Still to collect</div><div class="num" style="font-weight:700;font-size:30px;color:${outstanding > 0 ? "#ffb37a" : "#9fe3b0"}">${money(outstanding)}</div><div class="tiny dim">${done} of ${rows.length} collected \xB7 ${money(collected)} in</div></div>
    </div>
    <div class="mt18">
      ${rows.length ? `<div class="card">
        <div class="card-head"><h3>${icon("chart")}Sales \xB7 ${esc(range)}</h3><div class="right">${badge(`${rows.length} recorded`, "muted")}</div></div>
        <div class="ml-rows">${rows.map(row).join("")}</div>
      </div>` : `<div class="card">${emptyState(key ? `Nothing sold in ${marketMonthLabel(key)}` : "No sales recorded yet", "When someone buys an item on the board, the sale and the 5% fee land here.")}</div>`}
    </div>
    <div class="note mt14">${icon("shield")} Tiger Striped does not take the money at the till: the buyer pays the seller directly, and the office marks the 5% collected once the seller has settled it. Undo a tick if it was made by mistake. The office also keeps every sold item's delivery choice and signed buy and sell and delivery option contract here; Canada Post shipping stays TBD via Canada Post until the quote.</div>`
  };
}

var handlersMarketLedger = {
  "market-fee-collect": (id) => {
    const s2 = get();
    if (!["admin", "sales"].includes(s2.role)) return toast("Office only", "Only the office can tick off a fee.", "warn");
    const m = marketStore(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l || l.status !== "sold") return toast("Sale not found", "That sale is no longer on the ledger.", "warn");
    if (Number(l.xpCovered) > 0) return toast("No fee to collect", "Tiger Striped covered this fee with XP.", "info");
    if (marketSaleFee(l) <= 0) return toast("No fee on this sale", "There is no Tiger Striped cut to collect on this listing.", "info");
    const actor = typeof currentPersona === "function" ? currentPersona().name || "Office" : "Office";
    l.feeCollectedAt = (/* @__PURE__ */ new Date()).toISOString();
    l.feeCollectedBy = actor;
    addAudit({ action: "Market fee collected", subject: l.id, outcome: `${l.title} \xB7 fee ${money(marketSaleFee(l))} \xB7 ${actor}` });
    if (save() === false) {
      l.feeCollectedAt = "";
      l.feeCollectedBy = "";
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    toast("5% marked collected", `${l.title} \xB7 ${money(marketSaleFee(l))}`, "ok");
    render();
  },
  "market-fee-reopen": (id) => {
    const s2 = get();
    if (!["admin", "sales"].includes(s2.role)) return toast("Office only", "Only the office can change a fee.", "warn");
    const m = marketStore(s2);
    const l = m.listings.find((x) => x.id === id);
    if (!l) return toast("Sale not found", "That sale is no longer on the ledger.", "warn");
    const actor = typeof currentPersona === "function" ? currentPersona().name || "Office" : "Office";
    const prevAt = l.feeCollectedAt || "";
    const prevBy = l.feeCollectedBy || "";
    l.feeCollectedAt = "";
    l.feeCollectedBy = "";
    addAudit({ action: "Market fee reopened", subject: l.id, outcome: `${l.title} \xB7 fee ${money(marketSaleFee(l))} \xB7 ${actor}` });
    if (save() === false) {
      l.feeCollectedAt = prevAt;
      l.feeCollectedBy = prevBy;
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    toast("Back to outstanding", `${l.title} \xB7 ${money(marketSaleFee(l))} still to collect`, "info");
    render();
  }
};
