  // files/js/supplier-prices.js
  /* What each supplier charges, line by line. Every material line belongs to the
     supplier that supplies it in Purchase orders, so a price saved against
     Roofmart is the price used everywhere that shingle line is quoted. Lines
     that no supplier on the roster carries sit under "Other suppliers".
     Anything without a saved price keeps the list price. */
  var OTHER_SUPPLIER = "Other suppliers";
  var supplierRoster = (trade) => {
    const list = SUPPLIERS[trade] || [];
    const seen = /* @__PURE__ */ new Set();
    return list.filter((s2) => {
      if (!s2 || !s2.name || seen.has(s2.name)) return false;
      seen.add(s2.name);
      return true;
    });
  };
  var supplierBook = (s2 = get()) => {
    if (!s2.supplierPrices || typeof s2.supplierPrices !== "object") s2.supplierPrices = {};
    return s2.supplierPrices;
  };
  var supplierLineOwner = (trade, matId) => {
    const list = supplierRoster(trade);
    const hit = list.find((s2) => (s2.lines || []).includes(matId));
    return hit ? hit.name : OTHER_SUPPLIER;
  };
  var supplierPriceAt = (trade, supplierName, matId) => {
    const raw = supplierBook()?.[trade]?.[supplierName]?.[matId];
    const n4 = Number(raw);
    return raw == null || raw === "" || !Number.isFinite(n4) || n4 < 0 ? null : n4;
  };
  var supplierPriceFor = (trade, matId) => {
    if (!trade || !matId) return null;
    const owner = supplierLineOwner(trade, matId);
    return supplierPriceAt(trade, owner, matId);
  };
  /* The supplier that carries a line, even before any price is saved for it. */
  var supplierCarrierFor = (trade, matId) => {
    const owner = supplierLineOwner(trade, matId);
    return owner === OTHER_SUPPLIER ? "" : owner;
  };
  var supplierNameFor = (trade, matId) => {
    const owner = supplierLineOwner(trade, matId);
    return supplierPriceAt(trade, owner, matId) != null ? owner : "";
  };
  var setSupplierPrice = (trade, supplierName, matId, value) => {
    const book = supplierBook();
    const text = String(value == null ? "" : value).trim();
    const n4 = Number(text);
    const clear = text === "" || !Number.isFinite(n4) || n4 < 0;
    const tradeBook = book[trade] && typeof book[trade] === "object" ? book[trade] : book[trade] = {};
    const supBook = tradeBook[supplierName] && typeof tradeBook[supplierName] === "object" ? tradeBook[supplierName] : tradeBook[supplierName] = {};
    if (clear) delete supBook[matId];
    else supBook[matId] = Math.round(n4 * 100) / 100;
    if (!Object.keys(supBook).length) delete tradeBook[supplierName];
    if (!Object.keys(tradeBook).length) delete book[trade];
    save();
    return clear ? null : supBook[matId];
  };
  /* Called by the takeoff for every trade, so one saved price reaches the
     estimate, the quote, the work order and the purchase orders built from it. */
  var applySupplierPrices = (trade, materials) => (materials || []).map((m) => {
    const price = supplierPriceFor(trade, m.id);
    return price == null ? m : { ...m, cost: price };
  });
  var supplierPriceCount = (trade) => Object.values(supplierBook()?.[trade] || {}).reduce((n4, rows) => n4 + Object.keys(rows || {}).length, 0);
  document.addEventListener("input", (e) => {
    const el = e.target.closest ? e.target.closest("[data-sp-cost]") : null;
    if (!el) return;
    const trade = el.getAttribute("data-sp-trade");
    const supplier = el.getAttribute("data-sp-sup");
    const matId = el.getAttribute("data-sp-mat");
    if (!trade || !supplier || !matId) return;
    setSupplierPrice(trade, supplier, matId, el.value);
    const row = el.closest("tr");
    const list = Number(el.getAttribute("data-sp-list")) || 0;
    const now = supplierPriceAt(trade, supplier, matId);
    const delta = row?.querySelector("[data-sp-delta]");
    if (delta) {
      if (now == null) {
        delta.textContent = "\u2014";
        delta.className = "num tiny dim";
      } else {
        const diff = now - list;
        delta.textContent = `${diff > 0 ? "+" : diff < 0 ? "\u2212" : ""}${money(Math.abs(diff))}`;
        delta.className = `num tiny ${diff > 0 ? "warn" : diff < 0 ? "ok" : "dim"}`;
      }
    }
    const count = document.querySelector(`[data-sp-count="${CSS.escape(trade)}"]`);
    if (count) {
      const n4 = supplierPriceCount(trade);
      count.textContent = `${n4} saved price${n4 === 1 ? "" : "s"}`;
    }
  });
