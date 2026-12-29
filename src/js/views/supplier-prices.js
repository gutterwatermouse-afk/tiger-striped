  // files/js/views/supplier-prices.js
  var spTrade = (s2) => (TRADES[s2?.supplierUi?.trade] ? s2.supplierUi.trade : "roofing");
  var spRow = (trade, supplierName, m) => {
    const saved = supplierPriceAt(trade, supplierName, m.id);
    const list = Number(m.cost) || 0;
    const diff = saved == null ? null : saved - list;
    return `<tr>
      <td><div style="font-weight:560">${esc(m.label)}</div><div class="tiny dim">${esc(m.unit)}${m.basis ? ` \xB7 ${esc(m.basis.split(" \xB7 ")[0])}` : ""}</div><div class="tiny dim">${esc(m.id)}</div></td>
      <td class="r num">${money(list)}</td>
      <td class="r"><input data-sp-cost data-sp-trade="${esc(trade)}" data-sp-sup="${esc(supplierName)}" data-sp-mat="${esc(m.id)}" data-sp-list="${list}" type="number" min="0" step="0.01" value="${saved == null ? "" : saved}" placeholder="" style="width:104px;text-align:right" aria-label="${esc(`${supplierName} cost for ${m.label}`)}"></td>
      <td class="r"><span data-sp-delta class="num tiny ${diff == null ? "dim" : diff > 0 ? "warn" : diff < 0 ? "ok" : "dim"}">${diff == null ? "\u2014" : `${diff > 0 ? "+" : diff < 0 ? "\u2212" : ""}${money(Math.abs(diff))}`}</span></td>
      <td class="r">${saved == null ? "" : `<button class="btn xs ghost" type="button" data-action="sp-reset" data-sp-trade="${esc(trade)}" data-sp-sup="${esc(supplierName)}" data-sp-mat="${esc(m.id)}" title="Go back to the list price">\xD7</button>`}</td>
    </tr>`;
  };
  var supplierPricesPage = () => {
    const s2 = get();
    const trade = spTrade(s2);
    const tr = TRADES[trade] || TRADES.roofing;
    const rows = catalogueFor(trade).filter((m) => m && m.id);
    const roster = supplierRoster(trade);
    const other = rows.filter((m) => supplierLineOwner(trade, m.id) === OTHER_SUPPLIER);
    const priced = supplierPriceCount(trade);
    const tradeOptions = Object.values(TRADES).map((t) => `<option value="${esc(t.id)}"${t.id === trade ? " selected" : ""}>${esc(t.label)}</option>`).join("");
    const cardFor = (name, meta, lines2) => {
      const savedCount = lines2.filter((m) => supplierPriceAt(trade, name, m.id) != null).length;
      return `<div class="card mt16">
        <div class="card-head"><h3>${esc(name)}</h3><div class="right small dim">${savedCount}/${lines2.length} priced</div></div>
        ${meta ? `<div class="small dim mb8">${esc(meta)}</div>` : ""}
        <div class="tbl-wrap"><table class="tbl compact">
          <thead><tr><th>Material line</th><th class="r">List</th><th class="r">${esc(name === OTHER_SUPPLIER ? "Your cost" : `${name} cost`)}</th><th class="r">vs list</th><th></th></tr></thead>
          <tbody>${lines2.map((m) => spRow(trade, name, m)).join("")}</tbody>
        </table></div>
      </div>`;
    };
    return {
      title: "Supplier prices",
      eyebrow: "Estimator & work orders",
      html: `<div class="page-head">
        <div><h1>Supplier prices</h1><div class="lede">What each supplier actually charges for a line. Type a cost and it saves as you go \u2014 every estimate, quote and work order in this trade prices that line from it.</div></div>
        <div class="right"><span class="pill viking" data-sp-count="${esc(trade)}">${priced} saved price${priced === 1 ? "" : "s"}</span></div>
      </div>

      <div class="card">
        <div class="between wrap" style="gap:16px">
          <div class="field" style="min-width:260px">
            <span>Trade</span>
            <select id="sp-trade">${tradeOptions}</select>
          </div>
          <div class="small dim" style="max-width:560px">
            Leave a box empty to keep the list price, or clear a saved one to go back to it. Lines follow the supplier that carries them in Purchase orders; anything no supplier carries \u2014 including every line for a trade with no roster yet \u2014 sits under ${esc(OTHER_SUPPLIER)}.
          </div>
        </div>
      </div>

      ${roster.map((sup2) => {
        const lines2 = rows.filter((m) => supplierLineOwner(trade, m.id) === sup2.name);
        if (!lines2.length) return "";
        const meta = [sup2.city, sup2.phone, sup2.account ? `account ${sup2.account}` : ""].filter(Boolean).join(" \xB7 ");
        return cardFor(sup2.name, meta, lines2);
      }).join("")}

      ${other.length ? cardFor(OTHER_SUPPLIER, "Lines no supplier on the roster carries \u2014 the cost you buy them at.", other) : ""}

      ${!roster.length ? `<div class="card mt16"><div class="small dim">No supplier roster for this trade yet.</div></div>` : ""}

      <div class="tiny dim mt16">Saved with the workspace, so it follows your account onto every phone and laptop. Prices already written into a saved work order stay as they were when it was priced.</div>
    `
    };
  };
  var handlers26 = {
    "sp-reset": (id, el) => {
      const trade = el?.getAttribute("data-sp-trade");
      const supplier = el?.getAttribute("data-sp-sup");
      const matId = el?.getAttribute("data-sp-mat");
      if (!trade || !supplier || !matId) return;
      setSupplierPrice(trade, supplier, matId, "");
      toast("Back to the list price", `${supplier} \xB7 ${matId}`);
      render();
    }
  };
  document.addEventListener("change", (e) => {
    if (!e.target || e.target.id !== "sp-trade") return;
    const s2 = get();
    s2.supplierUi = { ...s2.supplierUi || {}, trade: e.target.value };
    save();
    render();
  });
