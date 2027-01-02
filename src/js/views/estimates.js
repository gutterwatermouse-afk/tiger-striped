  // files/js/views/estimates.js
  var FINANCE_RATE = 7.99;
  var monthlyPayment2 = (principal, months) => {
    const r = FINANCE_RATE / 100 / 12;
    return r > 0 ? principal * r / (1 - Math.pow(1 + r, -months)) : principal / months;
  };
  var financeCardHtml = (amount) => {
    const sub0 = round2(Number(amount) || 0);
    const total = round2(sub0 + round2(sub0 * 0.05));
    if (!(total > 0)) return "";
    return `<div class="card">
    <div class="card-head"><h3>Monthly payment options</h3><div class="right">${badge(`${FINANCE_RATE.toFixed(2)}% \xB7 OAC`, "viking")}</div></div>
    <div class="col gap6">
      ${[60, 120, 180].map((m) => `<div class="between small"><span class="muted">${m / 12} year${m === 60 ? "" : "s"} \xB7 ${m} payments</span><b class="num">${money(monthlyPayment2(total, m))} / mo</b></div>`).join("")}
    </div>
    <div class="tiny dim mt8">On ${money(total)} including GST. Estimate only \u2014 the lender sets the final rate and term, and the customer can pay cash instead.</div>
  </div>`;
  };
  var EST_KEY = "tsf-estimate-builder";
  var MAX_PHOTOS = 12;
  /* Good, Better and Best are built from the trade's own product shelf. Good is the
     lowest-cost brand, Best is the premium brand and Better is the standard brand.
     Better is the anchor price: every existing quote keeps its price. */
  var PACKAGE_TIERS = [
    { key: "good", label: "Good", tag: "Solid value", blurb: "Lower-cost brand with the same scope and workmanship." },
    { key: "better", label: "Better", tag: "Recommended", blurb: "Balanced brand and value. This is the package quoted." },
    { key: "best", label: "Best", tag: "Top grade", blurb: "Premium brand with the top material option in this trade." }
  ];
  var quotePackageProducts = (trade, finish) => {
    if (trade === "roofing" && typeof roofFinishBrandList === "function") {
      return roofFinishBrandList(finish).map((b) => ({ value: b.value, label: b.label || b.value, tier: b.tier || "Standard", factor: Number(b.factor) || 1 }));
    }
    return (TRADES[trade]?.products || []).map((value) => ({
      value,
      label: value,
      tier: typeof brandTier === "function" ? brandTier(trade, value) : "Standard",
      factor: typeof brandFactor === "function" ? Number(brandFactor(trade, value)) || 1 : 1
    }));
  };
  var normalizePackagePlan = (plan) => {
    if (!plan || typeof plan !== "object") return null;
    const out = {};
    ["good", "better", "best"].forEach((key) => {
      const value = String(plan[key] || "").trim();
      if (value) out[key] = value;
    });
    return Object.keys(out).length ? out : null;
  };
  var quotePackagePlan = (trade, finish, customPlan) => {
    const list = quotePackageProducts(trade, finish);
    if (!list.length) list.push({ value: "", label: "Standard materials", tier: "Standard", factor: 1 });
    const sorted = list.slice().sort((a, b) => a.factor - b.factor);
    const good = sorted[0];
    const best = sorted[sorted.length - 1];
    const standards = sorted.filter((x) => /^standard/i.test(String(x.tier || "")));
    const better = standards.length
      ? standards.slice().sort((a, b) => Math.abs(a.factor - 1) - Math.abs(b.factor - 1))[0]
      : sorted[Math.floor((sorted.length - 1) / 2)];
    const baseF = better && better.factor > 0 ? better.factor : 1;
    const goodRaw = good && good.factor < baseF - 5e-3 ? good.factor / baseF : 0.94;
    const bestRaw = best && best.factor > baseF + 5e-3 ? best.factor / baseF : 1.12;
    const defaultRatios = {
      good: Math.max(0.7, Math.min(0.98, goodRaw)),
      better: 1,
      best: Math.max(1.02, Math.min(1.6, bestRaw))
    };
    const defaults = { good, better: better || good, best };
    const custom = normalizePackagePlan(customPlan);
    const chosen = custom ? {
      good: list.find((x) => x.value === custom.good) || defaults.good,
      better: list.find((x) => x.value === custom.better) || defaults.better,
      best: list.find((x) => x.value === custom.best) || defaults.best
    } : defaults;
    const cBetter = chosen.better;
    const ratios = custom && cBetter && cBetter.factor > 0 ? {
      good: Math.max(0.5, Math.min(2, Number(chosen.good.factor || 1) / cBetter.factor)),
      better: 1,
      best: Math.max(0.5, Math.min(2, Number(chosen.best.factor || 1) / cBetter.factor))
    } : defaultRatios;
    return PACKAGE_TIERS.map((t) => ({
      ...t,
      product: (chosen[t.key] && chosen[t.key].value) || "",
      productLabel: (chosen[t.key] && chosen[t.key].label) || "Standard materials",
      productTier: (chosen[t.key] && chosen[t.key].tier) || "",
      factor: (chosen[t.key] && chosen[t.key].factor) || 1,
      ratio: ratios[t.key]
    }));
  };
  var quotePackageTierForProduct = (trade, finish, product) => {
    const hit = quotePackageProducts(trade, finish).find((x) => x.value === product);
    if (!hit) return "better";
    const t = String(hit.tier || "").toLowerCase();
    if (/value|builder|commercial/.test(t)) return "good";
    if (/premium|insulated/.test(t)) return "best";
    return "better";
  };
  var defaultPackageProduct = (trade, finish) => {
    const plan = quotePackagePlan(trade, finish);
    const better = plan.find((x) => x.key === "better");
    return (better && better.product) || (TRADES[trade]?.products || [])[0] || "";
  };
  var packagePrices = (plan, betterBase) => plan.map((pk) => ({ ...pk, price: round2((Number(betterBase) || 0) * pk.ratio) }));
  var scalePackages = (packages, targetSelectedPrice, selectedTier) => {
    const selected = (packages || []).find((x) => x.key === selectedTier) || (packages || []).find((x) => x.key === "better") || (packages || [])[0];
    const cur = selected ? Number(selected.price) || 0 : 0;
    const scale = cur > 0 && Number(targetSelectedPrice) > 0 ? Number(targetSelectedPrice) / cur : 1;
    return (packages || []).map((pk) => ({ ...pk, price: round2((Number(pk.price) || 0) * scale), current: pk.key === selectedTier }));
  };
  var withPackageTotals = (packages, procurement, officeFee) => (packages || []).map((pk) => {
    const sub = round2((Number(pk.price) || 0) + (Number(procurement) || 0) + (Number(officeFee) || 0));
    const gst = round2(sub * 0.05);
    return { ...pk, procurement: round2(Number(procurement) || 0), officeFee: round2(Number(officeFee) || 0), subtotal: sub, gst, total: round2(sub + gst) };
  });
  var quotePackagesForEstimate = (est, jobPrice, procurement, officeFee) => {
    const trade = est.trade || "roofing";
    const finish = est.finish || (trade === "roofing" && typeof roofFinishOfJob === "function" ? roofFinishOfJob(est).id : "charcoal");
    const tier = ["good", "better", "best"].includes(est.packageTier) ? est.packageTier : "better";
    const plan = quotePackagePlan(trade, finish, est.packagePlan);
    const selected = plan.find((x) => x.key === tier) || plan[1];
    const ratioSel = (selected && selected.ratio) || 1;
    const quoted = Number(est.estimate) || 0;
    const anchor = quoted > 0 ? quoted : Number(jobPrice) || 0;
    const baseBetter = anchor / ratioSel;
    const pkgs = scalePackages(packagePrices(plan, baseBetter), jobPrice, tier);
    return withPackageTotals(pkgs, procurement, officeFee);
  };
  /* Packages shown on the customer contract and sign screen. The picked tier comes
     from the signed contract once it exists, otherwise the quote estimate, and the
     selected package total is always the contract price the customer signs at. */
  var packageTierKey = (v) => {
    const k = String(v || "").trim().toLowerCase();
    return ["good", "better", "best"].includes(k) ? k : "better";
  };
  var contractPackagesFor = (w, facts = {}) => {
    if (!w) return null;
    const s2 = typeof get === "function" ? get() : null;
    const est = (s2?.roofing?.estimates || []).find((x) => x && (
      (w.estimateId && x.id === w.estimateId) ||
      (w.quoteId && (x.quoteId === w.quoteId || x.id === w.quoteId)) ||
      (w.id && x.woId === w.id)
    )) || null;
    const trade = w.trade || est?.trade || "roofing";
    const finish = w.finish || est?.finish || (trade === "roofing" && typeof roofFinishOfJob === "function" ? roofFinishOfJob(w).id : "charcoal");
    const tier = packageTierKey(facts.packageTier || w.contract?.packageTier || est?.packageTier || w.packageTier || "better");
    let book = null;
    try { book = typeof customerPriceBook === "function" ? customerPriceBook(w, est) : null; } catch (err) { book = null; }
    const price = book ? Number(book.price) || 0 : Math.max(0, Number(w.estimate ?? est?.estimate) || 0);
    const procurement = book ? Number(book.procurement) || 0 : 0;
    const officeFee = book ? Number(book.officeFee) || 0 : 0;
    const wHasPlan = Boolean(w && Object.prototype.hasOwnProperty.call(w, "packagePlan"));
    const customPlan = wHasPlan ? normalizePackagePlan(w.packagePlan) : normalizePackagePlan(est?.packagePlan);
    let packages = typeof quotePackagesForEstimate === "function"
      ? quotePackagesForEstimate({ ...(est || {}), trade, finish, packageTier: tier, estimate: price, packagePlan: customPlan }, price, procurement, officeFee)
      : [];
    if (Array.isArray(packages) && w.product) packages = packages.map((pk) => pk.key === tier && !pk.productLabel ? { ...pk, productLabel: w.product } : pk);
    const selected = packages.find((pk) => pk.key === tier) || packages[1] || packages[0] || { key: tier, label: tier[0].toUpperCase() + tier.slice(1), tag: "", blurb: "", productLabel: w.product || "Standard materials", total: book ? book.total : price, current: true };
    return {
      key: tier, tier,
      label: selected.label || "Better",
      tag: selected.tag || "",
      blurb: selected.blurb || "",
      productLabel: selected.productLabel || w.product || "Standard materials",
      selected, packages,
      total: Number(selected.total) || (book ? book.total : price)
    };
  };
  var packageCompareHtml = (packages, opts = {}) => {
    if (!Array.isArray(packages) || !packages.length) return "";
    const currentLabel = opts.currentLabel || "This contract";
    const pickable = Boolean(opts.pickable);
    const workOrderId = opts.workOrderId || "";
    return `<div class="grid g3 mt12">${packages.map((pk) => {
      const pickControl = pickable ? (pk.current
        ? `<div class="tiny mt8" style="display:flex;align-items:center;gap:6px;color:var(--ok);font-weight:650">${icon("check")}Selected</div>`
        : `<button type="button" class="btn xs ghost mt8" data-action="contract-pick-package" data-id="${esc(workOrderId)}" data-tier="${esc(pk.key)}" aria-label="Choose the ${esc(pk.label)} package">${icon("check")}Choose ${esc(pk.label)}</button>`) : "";
      return `<div class="card pad-sm" data-package-key="${esc(pk.key)}" data-package-total="${Number(pk.total) || 0}" style="border:1px solid ${pk.current ? "var(--tiger)" : "var(--line)"};background:${pk.current ? "rgba(255,138,31,.12)" : "transparent"}">
      <div class="flex between gap6" style="align-items:center"><b style="font-size:17px">${esc(pk.label)}</b>${pk.current ? badge(currentLabel, "ok") : badge(pk.tag || "", "muted")}</div>
      <div class="num mt6" style="font-weight:750;font-size:24px">${money(pk.total)}</div>
      <div class="tiny dim">Total including GST</div>
      <div class="tiny mt8" style="font-weight:600">${esc(pk.productLabel || pk.product || "Standard materials")}</div>
      <div class="tiny dim mt4">${esc(pk.blurb || "")}</div>
      ${pickControl}
    </div>`;
    }).join("")}</div>`;
  };
  var contractPackagesCard = (w, opts = {}) => {
    const info = contractPackagesFor(w);
    if (!info || !info.packages.length) return "";
    const heading = opts.heading || "Good \xB7 Better \xB7 Best";
    const badgeText = opts.badge || `Picked: ${info.label}`;
    const pickable = Boolean(opts.pickable);
    const note = opts.note || (pickable
      ? `Three packages for the same scope, fees and GST. Pick the package you want. Your contract and signed copy will use the ${esc(info.label)} package at ${money(info.total)} including GST.`
      : `Three packages for the same scope, fees and GST. This contract is for the ${esc(info.label)} package. The total below is the price being signed.`);
    const inner = `<div class="card-head"><h3>${heading}</h3><div class="right">${badge(badgeText, "viking")}</div></div>
    <div class="small muted">${note}</div>
    ${packageCompareHtml(info.packages, { currentLabel: opts.currentLabel || "This contract", pickable, workOrderId: w.id })}
    <div class="tiny dim mt10">${pickable ? "Your picked package sets the price and product in this contract. You can change it until you sign." : "Every package uses the same scope, fees and 5% GST. The picked package is the price and product in this contract."}</div>`;
    return `<div class="${opts.flat ? "" : "card "}mb18" data-contract-packages>${inner}</div>`;
  };
  var MAX_PHOTO_BYTES = 140 * 1024;
  var DEFAULT_ROOF_PRODUCT = defaultPackageProduct("roofing", "charcoal");
  /* The address saved on the customer file, so an estimate can pull it in. */
  var estimateCustomerAddress = (name, email) => {
    const c = typeof customerRecord === "function" ? customerRecord(get(), name, email) : null;
    if (!c) return null;
    return {
      address: String(c.address || "").trim(),
      city: String(c.city || "").trim(),
      postal: String(c.postal || "").replace(/\u2014/g, "").trim()
    };
  };
  var blankBuilder = () => ({
    mode: "quick",
    trade: "roofing",
    customer: "",
    customerEmail: "",
    address: "",
    city: "Calgary",
    postal: "",
    title: "",
    finish: "charcoal",
    product: DEFAULT_ROOF_PRODUCT,
    colour: defaultColour("roofing", DEFAULT_ROOF_PRODUCT),
    packageTier: "better",
    packageCustom: false,
    packagePlan: null,
    rateOverride: "",
    areaSqft: 2200,
    pitch: 6,
    /* Wall height for siding taken from the satellite: the outline gives the run
       around the building, this gives the height it is multiplied by. */
    wallHeightFt: 18,
    /* Share of the roof the solar array covers — one plane is the usual start. */
    solarShare: 0.5,
    roofType: "gable",
    /* Materials waste allowance for the takeoff: bundles, squares and the order list follow it. */
    wastePct: 5,
    style: "lap",
    notes: "",
    photos: [],
    cameraKey: "",
    /* The two pictures that print on the sheet: the front of the house and the roof from above. */
    sitePhotos: { street: null, top: null },
    lineEdits: {},
    lineChoice: {},
    customLines: [],
    equipment: [],
    roofPanels: [],
    roofRuns: {},
    roofLookup: null,
    satellite: null,
    measure: blankMeasure(),
    savedId: "",
    sentAt: "",
    sentTo: "",
    /* Typed by the office to override the calculated quote price. Empty means the
       price follows the takeoff. */
    quotePrice: "",
    /* Typed by the office to override the calculated crew labour allowance. Empty
       means crew labour follows the takeoff and city labour table. */
    labourOverride: "",
    studio3d: null
  });
  var loadBuilder = () => {
    try {
      const raw2 = sessionStorage.getItem(EST_KEY);
      if (!raw2) return blankBuilder();
      const parsed = JSON.parse(raw2);
      const base = blankBuilder();
      const merged = { ...base, ...parsed, photos: Array.isArray(parsed.photos) ? parsed.photos : [] };
      if (merged.trade === "roofing" && typeof roofFinishOfJob === "function") {
        const fin = roofFinishOfJob(merged);
        merged.finish = fin.id;
        if (!roofFinishBrandList(fin.id).some((b) => b.value === merged.product)) merged.product = roofFinishDefaultBrand(fin.id);
      } else if (!merged.finish) merged.finish = "charcoal";
      merged.packagePlan = normalizePackagePlan(merged.packagePlan);
      merged.packageCustom = Boolean(merged.packagePlan);
      return merged;
    } catch {
      return blankBuilder();
    }
  };
  var B = loadBuilder();
  if (!B.measure) B.measure = blankMeasure();
  var accountDraftApplying = false;
  var remember2 = () => {
    try {
      sessionStorage.setItem(EST_KEY, JSON.stringify(B));
    } catch {
    }
    if (!accountDraftApplying && typeof accountDataPut === "function") accountDataPut("estimator.draft", B);
  };
  function accountEstimatorApply(value) {
    if (!value || typeof value !== "object") return;
    try { sessionStorage.setItem(EST_KEY, JSON.stringify(value)); } catch (err) { return; }
    accountDraftApplying = true;
    try {
      B = loadBuilder();
      if (!B.measure) B.measure = blankMeasure();
      if (document.querySelector("[data-est-summary]") && typeof rerender === "function") rerender();
    } catch (err) {
      /* keep the local draft as it was */
    } finally {
      accountDraftApplying = false;
    }
  }
  if (typeof accountDataRegister === "function") {
    accountDataRegister("estimator.draft", {
      apply: accountEstimatorApply,
      read: () => {
        try {
          const raw = sessionStorage.getItem(EST_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          return parsed && typeof parsed === "object" ? parsed : null;
        } catch (err) {
          return null;
        }
      },
    });
  }
  var num2 = (v, fallback = 0) => {
    const n4 = Number(v);
    return Number.isFinite(n4) ? n4 : fallback;
  };
  var priceEstimate = (b = B) => {
    const p = priceEstimateRaw(b);
    const tier = ["good", "better", "best"].includes(b?.packageTier) ? b.packageTier : "better";
    const plan = quotePackagePlan(p.trade, p.finish || b?.finish || "charcoal", b?.packagePlan);
    const selectedPlan = plan.find((x) => x.key === tier) || plan[1] || plan[0];
    const ratioSel = selectedPlan && selectedPlan.ratio ? selectedPlan.ratio : 1;
    const typed = num2(b?.quotePrice, 0);
    const overridden = typed > 0;
    const baseBetter = overridden ? round2(typed / ratioSel) : p.estimate;
    const basePkgs = packagePrices(plan, baseBetter);
    const selected = basePkgs.find((x) => x.key === tier) || basePkgs[1];
    const calculated = selected ? selected.price : baseBetter;
    const estimate = overridden ? round2(typed) : calculated;
    const packages = scalePackages(basePkgs, estimate, tier);
    return { ...p, calculated, estimate, priceOverridden: overridden, packageTier: tier, packages };
  };
  var priceEstimateRaw = (b = B) => {
    const trade = TRADES[b.trade] ? b.trade : "roofing";
    const tr = tradeOf(trade);
    const fallbackArea = trade === "windows" ? 14 : 2e3;
    const area = Math.max(measureMinimum(trade), Math.round(num2(b.areaSqft, fallbackArea)));
    if (trade === "roofing") {
      const finish = roofFinishOfJob(b);
      const wastePct = b.wastePct === "" || b.wastePct == null ? 5 : clamp(num2(b.wastePct, 5), 0, 40);
      const job2 = { id: "EST", title: b.title || "Estimate", areaSqft: area, roofType: b.roofType || "gable", pitch: num2(b.pitch, 6), product: b.product, finish: finish.id, wastePct };
      const base = takeoff(job2);
      const t = takeoff({ ...job2, roof: withRuns(base.roof, b.roofRuns || {}) });
      const autoRate = round2(cityBaseRate(b.city) * roofFinishRateFactor(finish.id));
      const pitchNow = num2(b.pitch, 6);
      let rate2 = Number(b.rateOverride) > 0 ? round2(num2(b.rateOverride, autoRate)) : autoRate;
      let estimate2 = pitchEstimate(t.bundles, rate2, pitchNow);
      const typedNow = num2(b.quotePrice, 0);
      if (typedNow > 0) {
        estimate2 = round2(typedNow);
        const planNow = quotePackagePlan(trade, finish.id, b.packagePlan);
        const tierNow = ["good", "better", "best"].includes(b.packageTier) ? b.packageTier : "better";
        const ratioNow = ((planNow.find((x) => x.key === tierNow) || planNow[1] || {}).ratio) || 1;
        const denom = squaresFor(t.bundles) * pitchMultiplier(pitchNow) * ratioNow;
        if (denom > 0) rate2 = round2(typedNow / denom);
      }
      const lines2 = t.lines.map((takeoffLine) => {
        const base5 = MATERIALS.find((m) => m.id === takeoffLine.id) || takeoffLine;
        const chosen = materialById(trade, b.lineChoice?.[takeoffLine.id]) || null;
        const lineEdit = b.lineEdits?.[takeoffLine.id] || {};
        const label = lineEdit.label || (chosen ? chosen.label : takeoffLine.label || base5.label);
        const unit = lineEdit.unit || (chosen ? chosen.unit : takeoffLine.unit || base5.unit);
        return {
          ...base5,
          ...takeoffLine,
          label,
          unit,
          qty: Number(lineEdit.qty ?? t.matQty[takeoffLine.id] ?? takeoffLine.qty ?? 0),
          cost: Number(lineEdit.cost ?? (chosen ? (supplierPriceFor(trade, chosen.id) ?? chosen.cost) : (takeoffLine.cost ?? base5.cost))),
          supplier: supplierNameFor(trade, chosen ? chosen.id : takeoffLine.id),
          carrier: supplierCarrierFor(trade, chosen ? chosen.id : takeoffLine.id),
          baseQty: t.matQty[takeoffLine.id] ?? takeoffLine.qty ?? 0,
          edited: Object.keys(lineEdit).length > 0
        };
      });
      const typedShingle = Math.round(Number(b.lineEdits?.shingle?.qty) || 0);
      const costInfo = roofFinishCost(finish.id, area / 100, Math.round((t.waste || 0) * 100));
      return {
        trade,
        tr,
        area,
        units: typedShingle > 0 ? typedShingle : t.bundles,
        unitsLabel: "bundles",
        squares: t.squares,
        wastePct: Math.round((t.waste || 0) * 100),
        rate: rate2,
        pitch: num2(b.pitch, 6),
        estimate: estimate2,
        finish: finish.id,
        finishName: finish.label,
        finishRank: finish.rank,
        finishScore: finish.score,
        finishCost: costInfo,
        lines: lines2,
        colour: colourFor(trade, b.product, b.colour),
        matQty: Object.fromEntries(lines2.map((l) => [l.id, l.qty])),
        roof: t.roof,
        runs: b.roofRuns || {},
        materialsTotal: materialTotalOf(Object.fromEntries(lines2.map((l) => [l.id, l.qty])), Object.fromEntries(lines2.map((l) => [l.id, l.cost]))),
        customLines: b.customLines || []
      };
    }
    const tk = tradeEstimate({ trade, areaSqft: area, product: b.product, style: b.style || "lap" });
    const rate = cityTradeRate(trade, b.city, b.product);
    const units = trade === "siding" ? tk.squares : tk.units;
    const catalogue = tradeMaterials(trade);
    const lines = catalogue.map((m) => {
      const derived = (tk.materials || []).find((x) => x.id === m.id);
      const chosen = materialById(trade, b.lineChoice?.[m.id]) || m;
      const lineEdit = b.lineEdits?.[m.id] || {};
      return {
        ...m,
        label: lineEdit.label || chosen.label,
        unit: lineEdit.unit || chosen.unit,
        qty: Number(lineEdit.qty ?? derived?.qty ?? 0),
        cost: Number(lineEdit.cost ?? supplierPriceFor(trade, chosen.id) ?? (b.lineChoice?.[m.id] ? chosen.cost : derived?.cost ?? chosen.cost ?? m.cost)),
        supplier: supplierNameFor(trade, chosen.id),
        baseQty: derived?.qty ?? 0,
        edited: Object.keys(lineEdit).length > 0
      };
    });
    const estimate = round2(units * rate);
    return {
      trade,
      tr,
      area,
      units,
      unitsLabel: tr.unitMany,
      squares: tk.squares,
      wastePct: tk.wastePct || 0,
      rate,
      estimate,
      lines,
      colour: colourFor(trade, b.product, b.colour),
      matQty: Object.fromEntries(lines.map((l) => [l.id, l.qty])),
      roof: null,
      runs: {},
      materialsTotal: materialTotalOf(Object.fromEntries(lines.map((l) => [l.id, l.qty])), Object.fromEntries(lines.map((l) => [l.id, l.cost]))),
      customLines: b.customLines || []
    };
  };
  var customTotal = (lines = []) => round2((lines || []).reduce((n4, l) => n4 + num2(l.qty) * num2(l.cost), 0));
  var labourPerUnit = (p) => {
    const rate = labourForDraft(p.trade, B.city, B.product, p.estimate, p.units, p.materialsTotal);
    if (rate) return round2(rate);
    return p.units > 0 ? round2(p.estimate * 0.34 / p.units) : 0;
  };
  var labourFor = (p, b = B) => {
    const typed = b?.labourOverride;
    if (typed !== "" && typed != null && Number.isFinite(Number(typed)) && Number(typed) >= 0) return round2(Number(typed));
    return round2(labourPerUnit(p) * Math.max(1, p.units));
  };
  var selectField = (label, field2, value, options2, hint = "") => `
  <div class="field">
    <span>${esc(label)}</span>
    ${buttonChoices({
    id: `est-${field2}`,
    label,
    value: String(value),
    options: options2.map((o) => ({ value: o.value ?? o, label: o.label ?? o })),
    attrs: `data-est-field="${field2}"`
  })}
    ${hint ? `<div class="tiny dim" style="margin-top:5px">${esc(hint)}</div>` : ""}
  </div>`;
  var textField = (label, field2, value, opts = {}) => `
  <div class="field${opts.wide ? " full" : ""}">
    <span>${esc(label)}</span>
    <input data-est-field="${field2}" value="${esc(value)}" placeholder="${esc(opts.placeholder || "")}"${opts.type ? ` type="${opts.type}"` : ""}${opts.min != null ? ` min="${opts.min}"` : ""}${opts.max != null ? ` max="${opts.max}"` : ""}${opts.step != null ? ` step="${opts.step}"` : ""}>
    ${opts.hint ? `<div class="tiny dim" style="margin-top:5px">${esc(opts.hint)}</div>` : ""}
  </div>`;
  var pickerField = (label, field2, value, options2, hint = "") => `
  <div class="field">
    <span>${esc(label)}</span>
    ${searchPicker({ id: `est-${field2}`, key: field2, value, options: options2, className: "spick-field", placeholder: `Choose ${label.toLowerCase()}`, ariaLabel: label, browse: true })}
    ${hint ? `<em>${esc(hint)}</em>` : ""}
  </div>`;
  var money0 = (v) => money(Math.round(num2(v)));
  var printNum = (v) => new Intl.NumberFormat("en-CA", { maximumFractionDigits: 2 }).format(Number(v) || 0);
  var editFigureBtn = (attrs, label) => `<button type="button" class="btn xs ghost est-edit-btn" ${attrs} aria-label="Edit ${esc(String(label || "figure"))}">${icon("edit")}Edit</button>`;
  var estFigField = (label, id, value, opts = {}) => `<label class="field"><span>${esc(label)}</span><input id="${id}" type="${opts.type || "number"}"${opts.type === "text" ? "" : ` min="${opts.min ?? 0}" step="${opts.step ?? "0.01"}"`} value="${esc(String(value ?? ""))}"${opts.placeholder ? ` placeholder="${esc(opts.placeholder)}"` : ""}></label>`;
  var wireFigureModal = (handler) => {
    const form = document.querySelector("#modal-root [data-modal-form]");
    if (!form) return;
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      handler();
    });
    form.addEventListener("click", (ev) => {
      const useMath = ev.target.closest("[data-est-fig-use-math]");
      if (!useMath || typeof handler !== "function") return;
      ev.preventDefault();
      form.dataset.useMath = "1";
      form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    });
  };
  var clearEstimatorQtyEdits = () => {
    const edits = B.lineEdits || {};
    Object.keys(edits).forEach((id) => {
      const row = edits[id];
      if (!row || typeof row !== "object") return;
      const { qty, ...rest } = row;
      if (Object.keys(rest).length) edits[id] = rest;
      else delete edits[id];
    });
  };
  var applyEstimateMathEdit = (source, detail) => {
    const p = priceEstimate(B);
    remember2();
    if (typeof closeModal === "function") {
      try { closeModal(); } catch (err) {}
    }
    rerender();
    const fees = quoteFeesFor(p.materialsTotal);
    const sub = round2(p.estimate + fees.fees);
    const total = round2(sub + round2(sub * 0.05));
    toast(source || "Figures updated", `${detail ? `${detail} \xB7 ` : ""}AI math updated: job ${money0(p.estimate)} \xB7 materials ${money0(p.materialsTotal)} \xB7 GST ${money(round2(p.estimate * 0.05))} \xB7 customer total ${money(total)}`, "ok");
    return p;
  };
  var openFigureEditor = (kind, id = "") => {
    if (typeof openModal !== "function") return;
    const p = priceEstimate(B);
    const titleFor = {
      line: "Edit material line",
      custom: "Edit extra line",
      quotePrice: "Edit quote price",
      rate: "Edit installed rate",
      labour: "Edit crew labour allowance",
      area: "Edit measured area",
      pitch: "Edit roof pitch",
      waste: "Edit waste allowance",
      roofType: "Edit roof type",
      units: "Edit order quantity",
      runs: "Edit roof edge runs",
      materials: "Edit material prices"
    };
    const title = titleFor[kind] || "Edit figure";
    const subtitle = "AI math recalculates every figure the moment you save.";
    if (kind === "line") {
      const l = (p.lines || []).find((x) => x.id === id);
      if (!l) return;
      const chosenId = B.lineChoice?.[id] || id;
      const known = (typeof catalogueFor === "function" ? catalogueFor(p.trade) : []).some((m) => m && m.id === chosenId);
      openModal({
        title,
        subtitle,
        action: "",
        body: `<div class="grid g2">
          ${estFigField("Material / line name", "est-fig-name", l.label, { type: "text" })}
          ${estFigField("Unit", "est-fig-unit", l.unit, { type: "text" })}
          ${estFigField("Quantity", "est-fig-qty", l.qty, { min: 0, step: 1 })}
          ${estFigField("Unit cost (CAD)", "est-fig-cost", l.cost, { min: 0, step: 0.01 })}
          ${estFigField("Line total (CAD)", "est-fig-total", round2(l.qty * l.cost), { min: 0, step: 0.01 })}
        </div>
        <div class="tiny dim mt6">Change unit cost or change line total \u2014 the other one and the estimate update together.</div>
        ${known ? `<label class="checkline mt10"><input type="checkbox" id="est-fig-save-supplier"> <span>Save this unit cost for <b>${esc(l.label)}</b> everywhere this material is priced (supplier prices, new estimates and work orders).</span></label>` : ""}
        <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button></div>`
      });
      wireFigureModal(() => {
        const name = String(document.getElementById("est-fig-name")?.value || "").trim();
        const unit = String(document.getElementById("est-fig-unit")?.value || "").trim();
        const qty = Math.max(0, num2(document.getElementById("est-fig-qty")?.value, l.qty));
        let cost = Math.max(0, num2(document.getElementById("est-fig-cost")?.value, l.cost));
        const totalRaw = String(document.getElementById("est-fig-total")?.value ?? "").trim();
        const initTotal = round2(num2(l.qty) * num2(l.cost));
        if (totalRaw !== "" && Math.abs(num2(totalRaw, initTotal) - initTotal) > 0.004) cost = qty > 0 ? round2(Math.max(0, num2(totalRaw, 0)) / qty) : 0;
        const edit = { ...(B.lineEdits?.[id] || {}), qty, cost };
        if (name) edit.label = name; else delete edit.label;
        if (unit) edit.unit = unit; else delete edit.unit;
        B.lineEdits = B.lineEdits || {};
        B.lineEdits[id] = edit;
        const saveEverywhere = Boolean(document.getElementById("est-fig-save-supplier")?.checked) && known && typeof setSupplierPrice === "function";
        if (saveEverywhere) {
          const owner = typeof supplierLineOwner === "function" ? supplierLineOwner(p.trade, chosenId) : "Other suppliers";
          setSupplierPrice(p.trade, owner, chosenId, cost);
        }
        applyEstimateMathEdit("Material line updated", `${name || l.label} \xB7 ${numFmt(qty)} \xD7 ${money(cost)} = ${money(round2(qty * cost))}${saveEverywhere ? " \xB7 saved for this material" : ""}`);
      });
      return;
    }
    if (kind === "custom") {
      const idx = Number(id);
      const l = (B.customLines || [])[idx];
      if (!l) return;
      openModal({
        title,
        subtitle,
        action: "",
        body: `<div class="grid g2">
          ${estFigField("Line name", "est-fig-name", l.label || "", { type: "text" })}
          ${estFigField("Unit", "est-fig-unit", l.unit || "each", { type: "text" })}
          ${estFigField("Quantity", "est-fig-qty", num2(l.qty), { min: 0, step: 1 })}
          ${estFigField("Unit cost (CAD)", "est-fig-cost", num2(l.cost), { min: 0, step: 0.01 })}
          ${estFigField("Line total (CAD)", "est-fig-total", round2(num2(l.qty) * num2(l.cost)), { min: 0, step: 0.01 })}
        </div>
        <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button></div>`
      });
      wireFigureModal(() => {
        const label = String(document.getElementById("est-fig-name")?.value || "").trim() || l.label || "Extra line";
        const unit = String(document.getElementById("est-fig-unit")?.value || "").trim() || l.unit || "each";
        const qty = Math.max(0, num2(document.getElementById("est-fig-qty")?.value, num2(l.qty)));
        let cost = Math.max(0, num2(document.getElementById("est-fig-cost")?.value, num2(l.cost)));
        const totalRaw = String(document.getElementById("est-fig-total")?.value ?? "").trim();
        const initTotal = round2(num2(l.qty) * num2(l.cost));
        if (totalRaw !== "" && Math.abs(num2(totalRaw, initTotal) - initTotal) > 0.004) cost = qty > 0 ? round2(Math.max(0, num2(totalRaw, 0)) / qty) : 0;
        B.customLines = B.customLines || [];
        B.customLines[idx] = { ...l, label, unit, qty, cost };
        applyEstimateMathEdit("Extra line updated", `${label} \xB7 ${numFmt(qty)} \xD7 ${money(cost)} = ${money(round2(qty * cost))}`);
      });
      return;
    }
    if (kind === "quotePrice") {
      const pkgKey = id ? packageTierKey(id) : p.packageTier;
      const pk = (p.packages || []).find((x) => x.key === pkgKey) || null;
      const current = pkgKey === p.packageTier ? p.estimate : pk ? pk.price : p.estimate;
      openModal({
        title: `${title}${pk ? ` \xB7 ${pk.label} package` : ""}`,
        subtitle,
        action: "",
        body: `${estFigField("Final quote price before GST (CAD)", "est-fig-quote", current, { min: 0, step: 1, placeholder: money0(p.calculated) })}
          <div class="tiny dim mt6">Leave the box empty and press Save to follow the takeoff math again. The rate per square, package prices, fees, GST and total recalculate immediately.</div>
          <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button><button class="btn ghost" type="button" data-est-fig-use-math="quote">${icon("settings")}Use takeoff math</button></div>`
      });
      wireFigureModal(() => {
        const form = document.querySelector("#modal-root [data-modal-form]");
        const useMath = form?.dataset.useMath === "1";
        if (useMath) {
          B.quotePrice = "";
          applyEstimateMathEdit("Quote price back on the takeoff math", "");
          return;
        }
        if (id) {
          const chosen = quotePackagePlan(B.trade, B.finish || "charcoal", B.packagePlan).find((x) => x.key === pkgKey);
          B.packageTier = pkgKey;
          if (chosen && chosen.product) {
            B.product = chosen.product;
            B.colour = defaultColour(B.trade, B.product);
            B.lineEdits = {};
            B.lineChoice = {};
          }
        }
        const raw = String(document.getElementById("est-fig-quote")?.value ?? "").trim();
        B.quotePrice = raw === "" ? "" : Math.max(0, num2(raw, 0));
        applyEstimateMathEdit("Quote price updated", raw === "" ? "back on takeoff math" : `${pk ? `${pk.label} package \xB7 ` : ""}${money(B.quotePrice)} before GST`);
      });
      return;
    }
    if (kind === "rate") {
      openModal({
        title,
        subtitle,
        action: "",
        body: `${estFigField("Installed rate per square at 4/12 (CAD)", "est-fig-rate", p.rate, { min: 0, step: 0.01 })}
          <div class="tiny dim mt6">Leave the box empty and press Save to follow the city and finish rate again. The quote price, package prices, fees, GST and total recalculate immediately.</div>
          <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button><button class="btn ghost" type="button" data-est-fig-use-math="rate">${icon("settings")}Use city rate</button></div>`
      });
      wireFigureModal(() => {
        const form = document.querySelector("#modal-root [data-modal-form]");
        const raw = form?.dataset.useMath === "1" ? "" : String(document.getElementById("est-fig-rate")?.value ?? "").trim();
        B.rateOverride = raw === "" ? "" : Math.max(0, round2(num2(raw, p.rate)));
        B.quotePrice = "";
        applyEstimateMathEdit("Installed rate updated", raw === "" ? "city rate restored" : `${money(B.rateOverride)} per square`);
      });
      return;
    }
    if (kind === "labour") {
      openModal({
        title,
        subtitle,
        action: "",
        body: `${estFigField("Crew labour allowance (CAD)", "est-fig-labour", labourFor(p), { min: 0, step: 1 })}
          <div class="tiny dim mt6">Leave the box empty and press Save to use the calculated city labour again. Gross before overhead and margin recalculate immediately.</div>
          <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button><button class="btn ghost" type="button" data-est-fig-use-math="labour">${icon("settings")}Use labour math</button></div>`
      });
      wireFigureModal(() => {
        const form = document.querySelector("#modal-root [data-modal-form]");
        const raw = form?.dataset.useMath === "1" ? "" : String(document.getElementById("est-fig-labour")?.value ?? "").trim();
        B.labourOverride = raw === "" ? "" : Math.max(0, round2(num2(raw, 0)));
        applyEstimateMathEdit("Crew labour updated", raw === "" ? "labour math restored" : `${money(B.labourOverride)}`);
      });
      return;
    }
    if (kind === "area" || kind === "pitch" || kind === "waste" || kind === "roofType" || kind === "units" || kind === "runs") {
      let body = "";
      if (kind === "area") body = estFigField("Measured roof area (sq ft)", "est-fig-area", p.area, { min: p.trade === "roofing" ? 50 : measureMinimum(p.trade), step: 1 });
      else if (kind === "pitch") body = estFigField("Roof pitch (rise per 12)", "est-fig-pitch", num2(B.pitch, 6), { min: 2, step: 0.1 });
      else if (kind === "waste") body = estFigField("Waste allowance (%)", "est-fig-waste", p.wastePct, { min: 0, step: 1 });
      else if (kind === "roofType") body = `<label class="field"><span>Roof type</span><select id="est-fig-rooftype">${ROOF_TYPES.map((t) => `<option value="${esc(t.id)}"${String(B.roofType || "gable") === t.id ? " selected" : ""}>${esc(t.label)}</option>`).join("")}</select></label>`;
      else if (kind === "units") body = estFigField("Shingle order quantity (bundles)", "est-fig-units", p.units, { min: 1, step: 1 });
      else if (kind === "runs") {
        const r = p.roof || {};
        const keys = typeof RUN_KEYS !== "undefined" ? RUN_KEYS : ["eavesLF", "valleyLF", "hipLF", "ridgeLF", "rakesLF", "sidewallLF"];
        body = `<div class="grid g2">${keys.map((key) => estFigField(key.replace(/LF$/, "") + " (LF)", `est-fig-run-${key}`, num2(r[key]), { min: 0, step: 1 })).join("")}</div>`;
      }
      openModal({
        title,
        subtitle,
        action: "",
        body: `${body}
          <div class="tiny dim mt6">${kind === "units" ? "Other material quantities stay on the takeoff math." : "Material quantities, the order list, the estimate and every dependent figure recalculate immediately."}</div>
          <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save &amp; update math</button></div>`
      });
      wireFigureModal(() => {
        let detail = "";
        if (kind === "area") {
          B.areaSqft = Math.max(p.trade === "roofing" ? 50 : measureMinimum(p.trade), Math.round(num2(document.getElementById("est-fig-area")?.value, p.area)));
          clearEstimatorQtyEdits();
          B.quotePrice = "";
          detail = `${numFmt(B.areaSqft)} sq ft`;
        } else if (kind === "pitch") {
          B.pitch = clamp(round2(num2(document.getElementById("est-fig-pitch")?.value, 6)), 2, 12);
          clearEstimatorQtyEdits();
          B.quotePrice = "";
          detail = `${numFmt(B.pitch)}/12`;
        } else if (kind === "waste") {
          B.wastePct = clamp(Math.round(num2(document.getElementById("est-fig-waste")?.value, 5)), 0, 40);
          clearEstimatorQtyEdits();
          B.quotePrice = "";
          detail = `${B.wastePct}% waste`;
        } else if (kind === "roofType") {
          B.roofType = String(document.getElementById("est-fig-rooftype")?.value || "gable");
          clearEstimatorQtyEdits();
          B.quotePrice = "";
          detail = B.roofType;
        } else if (kind === "units") {
          B.lineEdits = B.lineEdits || {};
          B.lineEdits.shingle = { ...(B.lineEdits.shingle || {}), qty: Math.max(1, Math.round(num2(document.getElementById("est-fig-units")?.value, p.units))) };
          detail = `${numFmt(B.lineEdits.shingle.qty)} bundles`;
        } else if (kind === "runs") {
          const keys = typeof RUN_KEYS !== "undefined" ? RUN_KEYS : ["eavesLF", "valleyLF", "hipLF", "ridgeLF", "rakesLF", "sidewallLF"];
          B.roofRuns = { ...(B.roofRuns || {}) };
          keys.forEach((key) => {
            const el = document.getElementById(`est-fig-run-${key}`);
            if (!el) return;
            B.roofRuns[key] = Math.max(0, Math.round(num2(el.value, num2((p.roof || {})[key]))));
          });
          clearEstimatorQtyEdits();
          B.quotePrice = "";
          detail = "edge runs updated";
        }
        applyEstimateMathEdit("Takeoff figures updated", detail);
      });
      return;
    }
    if (kind === "materials") {
      openModal({
        title,
        subtitle: "Change any material quantity or unit cost. All lines and totals update together.",
        action: "",
        wide: true,
        body: `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Material</th><th class="r">Qty</th><th class="r">Unit cost (CAD)</th><th class="r">Line total</th></tr></thead><tbody>
          ${(p.lines || []).map((l) => `<tr data-est-mat-row="${esc(l.id)}"><td><b>${esc(l.label)}</b><div class="tiny dim">${esc(l.unit)}</div></td><td class="r"><input data-est-mat-qty="${esc(l.id)}" type="number" min="0" step="1" value="${l.qty}" style="width:82px;text-align:right" aria-label="${esc(`${l.label} quantity`)}"></td><td class="r"><input data-est-mat-cost="${esc(l.id)}" type="number" min="0" step="0.01" value="${l.cost}" style="width:96px;text-align:right" aria-label="${esc(`${l.label} unit cost`)}"></td><td class="r num" data-est-mat-line-total="${esc(l.id)}">${money(round2(l.qty * l.cost))}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="tiny dim mt8">Line totals follow quantity \xD7 unit cost as you type. For a name, unit, line total or to save a supplier price, use Edit on that material line.</div>
        <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Save all &amp; update math</button></div>`
      });
      const modalForm = document.querySelector("#modal-root [data-modal-form]");
      if (modalForm) modalForm.addEventListener("input", (ev) => {
        const input = ev.target.closest("[data-est-mat-qty],[data-est-mat-cost]");
        if (!input) return;
        const lineId = input.getAttribute("data-est-mat-qty") || input.getAttribute("data-est-mat-cost");
        const row = modalForm.querySelector(`[data-est-mat-row="${CSS.escape(lineId)}"]`);
        if (!row) return;
        const q = num2(row.querySelector("[data-est-mat-qty]")?.value, 0);
        const c = num2(row.querySelector("[data-est-mat-cost]")?.value, 0);
        const cell = row.querySelector("[data-est-mat-line-total]");
        if (cell) cell.textContent = money(round2(q * c));
      });
      wireFigureModal(() => {
        B.lineEdits = B.lineEdits || {};
        let changed = 0;
        (p.lines || []).forEach((l) => {
          const qEl = document.querySelector(`[data-est-mat-qty="${CSS.escape(l.id)}"]`);
          const cEl = document.querySelector(`[data-est-mat-cost="${CSS.escape(l.id)}"]`);
          if (!qEl || !cEl) return;
          const qNow = Math.max(0, num2(qEl.value, l.qty));
          const cNow = Math.max(0, num2(cEl.value, l.cost));
          const existing = { ...(B.lineEdits[l.id] || {}) };
          if (Math.abs(qNow - l.qty) > 0.0001) existing.qty = qNow;
          if (Math.abs(cNow - l.cost) > 0.0001) existing.cost = round2(cNow);
          if (Object.keys(existing).length) B.lineEdits[l.id] = existing;
          else delete B.lineEdits[l.id];
          if (Math.abs(qNow - l.qty) > 0.0001 || Math.abs(cNow - l.cost) > 0.0001) changed += 1;
        });
        applyEstimateMathEdit("Material figures updated", `${changed} line${changed === 1 ? "" : "s"} changed`);
      });
      return;
    }
  };
  var estimatePrintHtml = (b, p) => {
    const panels = b.roofPanels || [];
    const panelTotal = panelsTotal(panels);
    const auto = autoRuns(panels);
    const typedRuns = b.roofRuns || {};
    const runs = ROOF_RUN_FIELDS.map(([key, label]) => {
      const typed = typedRuns[key];
      const n4 = Number(typed);
      const value = typed !== "" && typed != null && Number.isFinite(n4) ? n4 : auto[key] || 0;
      return { key, label, value };
    });
    const hasRuns = runs.some((r) => r.value > 0);
    const gst = round2(p.estimate * 0.05);
    const total = round2(p.estimate + gst);
    const today2 = (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Edmonton" });
    const panelRows = panels.map((panel, i) => {
      const shape = roofPanelShape(panel.shape);
      const dims = shape.dims.map(([key, label]) => `${label} ${printNum(panel[key])} ft`).join(" \xB7 ");
      return `<tr><td>${i + 1}</td><td>${esc(shape.label)}</td><td>${esc(dims)}</td><td>${printNum(panel.pitch)}/12</td><td class="num">${printNum(panelArea(panel))} sq ft</td></tr>`;
    }).join("");
    return `
    <div class="ep-brand"><b>TIGER STRIPED</b><span>Alberta</span></div>
    <div class="ep-head">
      <div>
        <div class="ep-kicker">Prepared for</div>
        <h1>${esc(p.tr.label)} estimate</h1>
        <div class="ep-customer">${esc(b.customer || "Customer")}</div>
        <div class="ep-muted">${esc(b.address || "Property address")}${b.city ? `, ${esc(b.city)}, AB` : ""}</div>
      </div>
      <div class="ep-head-right">
        <div class="ep-kicker">Estimate</div>
        <div class="ep-ref">${esc(b.savedId || "DRAFT")}</div>
        <div class="ep-muted">${esc(today2)}</div>
        <div class="ep-muted">${b.customerEmail ? esc(b.customerEmail) : "Prepared by Tiger Striped"}</div>
      </div>
    </div>

    <div class="ep-rule"></div>

    <section class="ep-section">
      <h2>Your ${esc(p.tr.label.toLowerCase())}</h2>
      <div class="ep-kpis">
        <div><span>Product</span><b>${esc(b.product)}</b></div>
        ${p.trade === "roofing" && p.finishName ? `<div><span>Roof finish</span><b>#${p.finishRank} ${esc(p.finishName)}</b></div>` : ""}
        <div><span>Colour</span><b>${esc(p.colour || b.colour || "\u2014")}</b></div>
        <div><span>Priced area</span><b>${printNum(p.area)} sq ft</b></div>
        <div><span>Quantity</span><b>${printNum(p.units)} ${esc(p.unitsLabel)}</b></div>
        ${p.trade === "roofing" ? `<div><span>Pitch</span><b>${printNum(num2(b.pitch, 6))}/12</b></div><div><span>Waste allowance</span><b>${printNum(p.wastePct)}%</b></div>` : ""}
      </div>
    </section>

    ${panels.length ? `<section class="ep-section">
      <h2>${b.trade === "roofing" ? "Roof panel schedule" : "Measured section schedule"}</h2>
      <table class="ep-table">
        <thead><tr><th>#</th><th>Panel</th><th>Measurements</th><th>Pitch</th><th class="num">Measured area</th></tr></thead>
        <tbody>${panelRows}</tbody>
        <tfoot><tr><td colspan="4">Panel total</td><td class="num">${printNum(panelTotal)} sq ft</td></tr></tfoot>
      </table>
      ${Math.abs(panelTotal - p.area) > 0.5 ? `<div class="ep-note">The priced area above is ${printNum(p.area)} sq ft; the panel schedule total is ${printNum(panelTotal)} sq ft.</div>` : ""}
    </section>` : ""}

    ${hasRuns ? `<section class="ep-section">
      <h2>Edge-run summary</h2>
      <table class="ep-table ep-runs">
        <thead><tr><th>Edge</th><th class="num">Run (LF)</th></tr></thead>
        <tbody>${runs.map((r) => `<tr><td>${esc(r.label)}</td><td class="num">${printNum(r.value)} LF</td></tr>`).join("")}</tbody>
      </table>
      <div class="ep-note">Edge runs are used for starter strip, drip edge, ridge cap and valley metal ordering.</div>
    </section>` : ""}

    <section class="ep-section ep-price-section">
      <h2>Price</h2>
      <table class="ep-price">
        <tr><td>${esc(p.tr.label)} \u2014 ${printNum(p.units)} ${esc(p.unitsLabel)}</td><td class="num">${money(p.estimate)}</td></tr>
        <tr><td>GST (5%)</td><td class="num">${money(gst)}</td></tr>
        <tr class="ep-total"><td>Total including GST</td><td class="num">${money(total)}</td></tr>
      </table>
      <div class="ep-note">Prices are in Canadian dollars and valid for 30 days. Materials, labour and disposal for the scope above are included.</div>
      ${b.notes ? `<div class="ep-notes"><b>Notes</b><div>${esc(b.notes)}</div></div>` : ""}
    </section>

    <div class="ep-rule ep-footer-rule"></div>
    <div class="ep-footer">
      <div><b>Tiger Striped</b> \xB7 Alberta${companyGstNo() ? ` \xB7 GST no. ${esc(companyGstNo())}` : ""}</div>
      <div>${esc(b.customer || "Customer")} \xB7 ${esc(b.address || "Property address")}${b.city ? `, ${esc(b.city)}` : ""}</div>
    </div>`;
  };
  var readinessCard = (b, p) => {
    const steps = [
      { label: "Customer name and email", ok: Boolean(String(b.customer || "").trim() && String(b.customerEmail || "").trim()), hint: "The quote cannot be emailed without both." },
      { label: "Property address and city", ok: Boolean(String(b.address || "").trim() && String(b.city || "").trim()), hint: "This is what the customer sees at the top of the quote." },
      { label: "Trade, product and colour", ok: Boolean(b.trade && b.product && b.colour), hint: "Every line of the scope follows this choice." },
      { label: "Measurements", ok: Number(b.areaSqft) > 0, hint: "Add the measured area before sending." },
      { label: "Site photos", ok: (b.photos || []).length > 0, hint: "Photos travel with the customer quote and the work order." },
      { label: "Price checked", ok: Number(p.estimate) > 0, hint: "Review the estimate and margin on the right." }
    ];
    const done = steps.filter((x) => x.ok).length;
    const pct3 = Math.round(done / steps.length * 100);
    const lab = labourFor(p);
    const custom = customTotal(p.customLines);
    const gross = round2(p.estimate - p.materialsTotal - custom - lab);
    const marginPct = p.estimate > 0 ? gross / p.estimate * 100 : 0;
    return `<div class="card readiness-card">
    <div class="card-head"><h3>${icon("check")}Quote readiness</h3><div class="right">${badge(`${done} of ${steps.length}`, done === steps.length ? "ok" : "warn")}</div></div>
    <div class="progress"><span style="width:${pct3}%"></span></div>
    <div class="tiny dim mt6">${done === steps.length ? "Ready to send. The customer gets the quote and a draft work order starts." : "Finish the open items before you send. You can still save a draft at any point."}</div>
    <div class="readiness-list mt10">
      ${steps.map((x) => `<div class="readiness-step ${x.ok ? "ok" : "open"}"><span class="readiness-tick">${x.ok ? icon("check") : icon("plus")}</span><span><b>${esc(x.label)}</b><em>${esc(x.hint)}</em></span></div>`).join("")}
    </div>
    ${marginPct < 15 ? `<div class="note warn mt12">${icon("alert")} <b>Margin guardrail: ${marginPct.toFixed(0)}%.</b> That is below the 15% target${marginPct < 10 ? ". A sales associate cannot send this quote below 10%; an administrator must review it." : ". Review the price before sending."}</div>` : `<div class="tiny dim mt10">${icon("check")} Margin after materials and crew labour: ${marginPct.toFixed(0)}%.</div>`}
    ${done < steps.length ? `<div class="btn-row mt10"><button class="btn xs ghost" type="button" data-est-mode="deep">${icon("camera")}Add measurements &amp; photos</button></div>` : ""}
  </div>`;
  };
  var estimatePricingNote = (b, p) => {
    if (p.trade !== "roofing") {
      return `Priced at ${money(p.rate)} per ${esc(p.tr.unit)} for ${numFmt(p.units)} ${esc(p.tr.unitMany)} in ${esc(b.city)}.`;
    }
    const city = cityRateInfo(b.city);
    const fallback = city.fallback ? ` Priced on the provincial average \u2014 no rate card for ${esc(b.city)}.` : "";
    const selPk = (p.packages || []).find((x) => x.key === p.packageTier);
    const pkgFactor = selPk && Math.abs((selPk.ratio || 1) - 1) > 0.001 ? ` and the ${esc(selPk.label)} package factor (${Number(selPk.ratio).toFixed(3)}\xD7)` : "";
    if (p.priceOverridden) {
      return `Worked back from the final price of ${money(p.estimate)} before GST: ${numFmt(squaresFor(p.units))} squares at ${money(p.rate)} per square base rate in ${esc(city.city)}, plus the ${numFmt(p.pitch)}/12 pitch premium${pkgFactor}.${fallback}`;
    }
    const basis = Number(b.rateOverride) > 0
      ? ` \u2014 starting rate${b.satellite ? " after the satellite measure" : ""} in ${esc(city.city)}`
      : ` \u2014 updated 2026 city rate in ${esc(city.city)}`;
    return `Priced from ${numFmt(squaresFor(p.units))} squares at ${money(p.rate)} per square${basis} plus the ${numFmt(p.pitch)}/12 pitch premium${pkgFactor}.${fallback}`;
  };
  var summaryHtml = (b, p) => {
    const lab = labourFor(p);
    const custom = customTotal(p.customLines);
    const gross = round2(p.estimate - p.materialsTotal - custom - lab);
    const margin = p.estimate > 0 ? gross / p.estimate * 100 : 0;
    const pkgFees = quoteFeesFor(p.materialsTotal);
    const chosenPkg = (p.packages || []).find((x) => x.key === p.packageTier) || (p.packages || [])[1] || null;
    return `
    ${readinessCard(b, p)}
    <div class="card" style="border-color:rgba(255,138,31,.3)">
      <div class="card-head"><h3>Estimate</h3><div class="right"><button class="btn xs ghost est-edit-btn" type="button" data-est-ai-refresh aria-label="AI math refresh">${icon("spark")}AI math refresh</button>${badge(p.tr.label, "viking")}</div></div>
      <div class="between gap8" style="align-items:flex-start">
        <div class="num" style="font-size:38.2px;font-weight:750;letter-spacing:-.02em">${money0(p.estimate)}</div>
        ${editFigureBtn('data-est-edit-figure="quotePrice"', "final quote price")}
      </div>
      <div class="between gap8 mt4">
        <div class="tiny dim">${numFmt(p.units)} ${esc(p.unitsLabel)}${p.trade === "roofing" ? ` \xB7 ${numFmt(p.squares)} squares \xB7 ${p.wastePct}% waste` : ` \xB7 ${esc(p.tr.measuredLabel.toLowerCase())} ${numFmt(p.area)}`}</div>
        ${editFigureBtn('data-est-edit-figure="area"', "measured area")}
      </div>
      <div class="field mt12"><span>Final quote price before GST (CAD)</span>
        <input data-est-quote-price type="number" min="0" step="1" value="${b.quotePrice === "" || b.quotePrice == null ? "" : esc(String(b.quotePrice))}" placeholder="${money0(p.calculated)}">
        <em>${p.priceOverridden ? `Your price. Calculated from the takeoff: ${money0(p.calculated)} (${p.calculated > 0 ? `${((p.estimate - p.calculated) / p.calculated * 100).toFixed(1)}%` : "\u2014"}). <button class="btn xs ghost" type="button" data-est-quote-reset>Use math</button>` : `Following the takeoff. Type the final price before GST here and the rate per square below works back from it.`}</em>
      </div>
      ${p.trade === "roofing" && b.satellite ? `<div class="between small mt6" data-est-startrate><span class="muted">Starting price / square \xB7 ${esc(cityRateInfo(b.city).city)}</span><b>${money(roofSatelliteStartRate(b.city, p.finish))} / square</b></div>` : ""}
      ${p.trade === "roofing" ? `<div class="field mt10"><div class="between gap6"><span>Installed rate per square (CAD)</span>${editFigureBtn('data-est-edit-figure="rate"', "installed rate per square")}</div>
        <input data-est-rate type="number" min="0" step="0.01" value="${esc(String(p.rate))}">
        <em>Base rate per square at 4/12 before the pitch premium. It follows the city and finish, updates when you type the final price, and stays editable after a satellite measure.</em>
      </div>` : ""}
      <div class="tiny dim mt4">Material colour \xB7 ${colourChip(p.trade, b.product, p.colour)}</div>
      ${p.trade === "roofing" && p.finishName ? `<div class="tiny dim mt4">Roof finish \xB7 <b>#${p.finishRank} ${esc(p.finishName)}</b> \xB7 score ${Number(p.finishScore || 0).toFixed(1)}/10</div>` : ""}
      <div class="col gap6 mt14">
        <div class="between small"><span class="muted">Materials takeoff</span><span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end"><b>${money0(p.materialsTotal)}</b>${editFigureBtn('data-est-edit-figure="materials"', "materials takeoff prices")}</span></div>
        ${custom ? `<div class="between small"><span class="muted">Extra lines</span><span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end"><b>${money0(custom)}</b>${(p.customLines || []).map((l, i) => editFigureBtn(`data-est-edit-custom="${i}"`, l.label || `extra line ${i + 1}`)).join("")}</span></div>` : ""}
        <div class="between small"><span class="muted">Crew labour allowance</span><span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end"><b>${money0(lab)}</b>${editFigureBtn('data-est-edit-figure="labour"', "crew labour allowance")}</span></div>
        <div class="between small" style="border-top:1px solid var(--line);padding-top:6px"><span class="muted">Gross before overhead <span class="tiny dim">\xB7 auto</span></span><b style="color:${gross >= 0 ? "var(--ok)" : "var(--bad)"}">${money0(gross)} \xB7 ${margin.toFixed(0)}%</b></div>
      </div>
      <div class="note mt14" data-est-rate-note>${estimatePricingNote(b, p)}</div>
      ${(() => {
        const fq = quoteFeesFor(p.materialsTotal);
        const qsub = round2(p.estimate + fq.fees);
        const qgst = round2(qsub * 0.05);
        return `<div class="col gap6 mt12" data-quote-prices>
          <div class="between tiny"><span class="muted">Quote price (job price)</span><span>${money(p.estimate)}</span></div>
          <div class="between tiny"><span class="muted">Materials procurement fee</span><span>${money(fq.procurement)}</span></div>
          <div class="between tiny"><span class="muted">Office administration fee</span><span>${money(fq.office)}</span></div>
          <div class="between tiny" style="border-top:1px solid var(--line);padding-top:6px"><span class="muted">Subtotal before GST</span><span>${money(qsub)}</span></div>
          <div class="between tiny"><span class="muted">GST (5%)</span><span>${money(qgst)}</span></div>
          <div class="between small"><span class="muted">Customer total including GST</span><b>${money(round2(qsub + qgst))}</b></div>
        </div>`;
      })()}
      <div class="note ok mt12" data-est-auto-math>${icon("spark")} <b>AI math auto-updates.</b> Every figure edit recalculates the takeoff, fees, GST, packages and totals immediately.${p.trade === "roofing" ? " Pick Edit on any material, takeoff fact or dollar figure to change it." : ""} Press <b>AI math refresh</b> to recalculate the estimate totals from the current prices and quantities without wiping manual edits. The math is the built-in estimator calculator and does not call an outside AI service.</div>
    </div>
    <div class="card" id="est-packages">
      <div class="card-head"><h3>Good \xB7 Better \xB7 Best</h3><div class="right">${badge(`Quoted: ${chosenPkg ? chosenPkg.label : "Better"}`, "viking")}</div></div>
      <div class="small muted">Pick the package to quote. Each one uses a real product from the ${esc(p.tr.label)} shelf, and the quote shows all three options to the customer.</div>
      ${b.trade === "roofing" ? `<div class="between wrap gap8 mt10"><span class="tiny dim">Office option: change the shingle brand and class for Good, Better or Best.</span><button type="button" class="btn xs ${b.packageCustom ? "primary" : "ghost"}" data-est-package-toggle aria-pressed="${b.packageCustom ? "true" : "false"}">${icon("settings")}${b.packageCustom ? "Custom brands on" : "Customize brands & classes"}</button></div>` : ""}
      ${b.trade === "roofing" && b.packageCustom ? `<div class="grid g3 mt10" data-est-pkg-brands>${PACKAGE_TIERS.map((t) => {
        const brands = roofFinishBrandList(p.finish || b.finish || "charcoal");
        const selectedBrand = (normalizePackagePlan(b.packagePlan) || {})[t.key] || ((p.packages || []).find((pk) => pk.key === t.key) || {}).product || "";
        return `<label class="field"><span>${esc(t.label)} brand &amp; class</span><select data-est-pkg-brand="${esc(t.key)}" aria-label="${esc(t.label)} shingle brand and class">${brands.map((br) => `<option value="${esc(br.value)}" ${br.value === selectedBrand ? "selected" : ""}>${esc(br.label)}</option>`).join("")}</select></label>`;
      }).join("")}</div>` : ""}
      <div class="col gap8 mt12">
        ${(p.packages || []).map((pk) => {
          const sub = round2(pk.price + pkgFees.fees);
          const gst = round2(sub * 0.05);
          const total = round2(sub + gst);
          const on = pk.key === p.packageTier;
          return `<div role="button" tabindex="0" data-est-package="${esc(pk.key)}" class="card pad-sm" style="width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;border:1px solid ${on ? "var(--tiger)" : "var(--line)"};background:${on ? "rgba(255,138,31,.12)" : "transparent"}">
            <div class="between gap10" style="align-items:flex-start">
              <div style="min-width:0">
                <div class="flex gap8 wrap" style="align-items:center"><b style="font-size:17px">${esc(pk.label)}</b>${on ? badge("Quoted", "ok") : badge(pk.tag, "muted")}</div>
                <div class="tiny mt6" style="font-weight:600">${esc(pk.productLabel)}</div>
                <div class="tiny dim mt4">${esc(pk.blurb)}</div>
              </div>
              <div class="right" style="flex-shrink:0"><div class="num" style="font-weight:750;font-size:21px;white-space:nowrap">${money(pk.price)}</div><div class="tiny dim" style="white-space:nowrap">Total incl GST ${money(total)}</div></div>
            </div>
            <div class="flex gap6 mt8" style="justify-content:flex-end"><button type="button" class="btn xs ghost est-edit-btn" data-est-edit-package="${esc(pk.key)}" aria-label="Edit ${esc(pk.label)} package price">${icon("edit")}Edit price</button></div>
          </div>`;
        }).join("")}
      </div>
      <div class="tiny dim mt8">The quoted package sets the job price and the product on the quote and work order. The customer sees Good, Better and Best with each total including GST.</div>
    </div>
    <div class="card">
      <div class="card-head"><h3>Material takeoff</h3><div class="right">${badge(`${p.lines.length} lines`, "muted")}</div></div>
      <div class="col gap6">
        ${p.lines.slice(0, 8).map((l) => `<div class="between tiny"><span class="muted">${esc(l.label)}</span><span class="flex gap6" style="align-items:center;justify-content:flex-end"><span>${numFmt(l.qty)} \xD7 ${money(l.cost)}</span>${editFigureBtn(`data-est-edit-line="${esc(l.id)}"`, l.label)}</span></div>`).join("")}
      </div>
      ${p.lines.length > 8 ? `<div class="tiny dim mt8">+ ${p.lines.length - 8} more lines in the in-depth view</div>` : ""}
      <div class="btn-row mt12">
        <button class="btn xs ghost" type="button" data-est-mode="deep">${icon("settings")}Adjust takeoff</button>
        <button class="btn xs ghost" type="button" data-est-jobber>${icon("file")}Jobber estimate</button>
      </div>
    </div>
    ${p.trade === "roofing" && p.finishCost ? `<div class="card">
      <div class="card-head"><h3>Finish cost estimate</h3><div class="right">${badge(`#${p.finishRank} \xB7 ${Number(p.finishScore || 0).toFixed(1)}/10`, "viking")}</div></div>
      <div class="between small"><span class="muted">Typical installed (${numFmt(p.finishCost.squares)} squares)</span><b>${money0(p.finishCost.typical)}</b></div>
      <div class="between tiny mt6"><span class="muted">Planning range</span><span>${money0(p.finishCost.low)} \u2013 ${money0(p.finishCost.high)}</span></div>
      <div class="between tiny mt4"><span class="muted">Covering material allowance (+${p.finishCost.wastePct}% waste)</span><span class="flex gap6" style="align-items:center">${money0(p.finishCost.material)}${editFigureBtn('data-est-edit-figure="materials"', "finish material prices")}</span></div>
      <div class="between tiny mt4"><span class="muted">Labour &amp; installation allowance</span><span>${money0(p.finishCost.labour)}</span></div>
      <div class="tiny dim mt8">${esc(p.finishName)} at ${money(p.finishCost.perSquare)} per square typical, Alberta 2026 planning band before GST. Confirm with itemized local quotes.</div>
    </div>` : ""}
    ${financeCardHtml(p.estimate)}
    <div class="card">
      <div class="card-head"><h3>Share this quote</h3><div class="right">${badge("Read-only link", "tiger")}</div></div>
      <div class="small muted">Send the customer a link that opens the quote on its own \u2014 scope, price, GST and the monthly options \u2014 without a sign-in. Or put the same quote in a PDF they can keep.</div>
      <div class="btn-row mt12"><button class="btn sm primary" type="button" data-est-share>${icon("send")}Copy quote link</button><button class="btn sm ghost" type="button" data-quote-view>${icon("file")}View PDF</button><button class="btn sm ghost" type="button" data-quote-pdf>${icon("file")}Save PDF</button><button class="btn sm ghost" type="button" data-quote-email>${icon("mail")}Email quote</button></div>
      ${b.savedId ? (() => {
        const saved = (get().roofing?.estimates || []).find((e2) => e2.id === b.savedId);
        const link = quoteSignLink(saved || { id: b.savedId });
        return `<div class="flex gap12 mt14" style="align-items:center">${qrSvg(link, { px: 116, label: "Scan to sign this quote" })}<div class="tiny dim">Scan it with a phone camera: the quote opens on its own with the customer's name and signing box, no sign-in. Print it on the quote and the customer can sign before you leave the driveway.</div></div>`;
      })() : ""}
      <div class="tiny dim mt8">${b.savedId ? `Link points at ${esc(b.savedId)}.` : "Save the estimate first, then the link is ready."}</div>
    </div>
    `;
  };
  var photoStrip = (b) => b.photos.length ? `<div class="grid g4 mt10">${b.photos.map((ph, i) => `<div class="card pad-sm" style="padding:6px">
      <img src="${ph.data}" alt="${esc(ph.name)}" style="width:100%;height:82px;object-fit:cover;border-radius:8px" loading="lazy" decoding="async">
      <button class="btn xs ghost block mt6" type="button" data-est-del-photo="${i}">Remove</button>
    </div>`).join("")}</div>` : `<div class="tiny dim mt8">No photos yet. Attach roof, wall, panel or mechanical photos \u2014 they travel with the work order.</div>`;
  var savedList = (s2) => {
    const list2 = s2.roofing.estimates || [];
    if (!list2.length) return `<div class="card">${emptyState("No saved estimates yet", "Price a job above, then save a draft or send the finished estimate to the customer portal. A signed estimate becomes a work order in one click.", { icon: "file" })}</div>`;
    return `<div class="tbl-wrap"><table class="tbl compact est-saved"><thead><tr><th>Ref</th><th>Customer</th><th>Trade</th><th>Address</th><th class="r">Estimate</th><th>Status</th><th class="r">Actions</th></tr></thead><tbody>
    ${list2.slice(0, 20).map((e) => `<tr>
      <td class="mono tiny" data-label="Ref">${esc(e.id)}</td>
      <td data-label="Customer"><div style="font-weight:580">${esc(e.customer || "\u2014")}</div><div class="tiny dim">${esc(e.at ? e.at.slice(0, 10) : "")}</div></td>
      <td data-label="Trade">${badge(TRADES[e.trade]?.short || e.trade, "muted")}</td>
      <td class="small" data-label="Address">${esc(e.address || "")}${e.city ? `, ${esc(e.city)}` : ""}</td>
      <td class="r num" data-label="Estimate">${money0(e.estimate)}</td>
      <td data-label="Status">${e.woId && !e.sentAt ? badge(`Draft quote \xB7 ${e.woId}`, "warn") : e.woId ? badge(`Quote sent \xB7 ${e.woId}`, "ok") : e.signedAt ? badge("Signed by customer", "ok") : e.sentAt ? badge("Awaiting customer", "warn") : badge("Draft", "muted")}${e.quoteId ? `<div class="tiny dim">${esc(e.quoteId)}</div>` : ""}</td>
      <td class="r est-saved-actions" data-label="Actions"><div class="flex gap6" style="justify-content:flex-end">
        <button class="btn xs ghost" type="button" data-est-load="${esc(e.id)}">Edit</button>
        ${e.woId && workOrderById(e.woId) ? `<a class="btn xs ghost" href="#/job/${esc(e.woId)}">Open job</a>` : e.signedAt ? `<button class="btn xs primary" type="button" data-est-wo="${esc(e.id)}">${icon("hammer")}Work order</button>` : `<span class="tiny dim">${e.sentAt ? "Customer signs in portal" : "Send to customer"}</span>`}
        <button class="btn xs ghost" type="button" data-est-delete="${esc(e.id)}">Delete</button>
      </div></td>
    </tr>`).join("")}
  </tbody></table></div>`;
  };
  /* A quote the customer has signed carries a line in the portal: who accepted
     it, when, and the acceptance record filed on the signature. */
  var quoteAcceptanceLine = (q, est) => {
    const at = q.acceptedAt || q.signedAt || est?.signedAt || "";
    if (!at) return "";
    const by = q.signedBy || est?.signedBy || "the customer";
    const docId = `ACCEPT-${q.id}`;
    const filed = (get().roofing.documents || []).some((d) => d && d.id === docId);
    const qd = est ? quoteDocFromRecord(est, q) : null;
    const locked = q.subtotal != null ? round2(Number(q.subtotal) || 0) : qd ? qd.subtotal : round2(Number(q.estimate) || 0);
    return `<div class="note ok mt12">${icon("check")} <b>Accepted by ${esc(by)} on ${esc(fmtDateTime(at))}.</b> The price is locked at ${money(locked)} before GST.${filed ? ` <button class="btn xs ghost" type="button" data-action="doc-peek" data-id="${esc(docId)}">${icon("file")}Acceptance record</button>` : ""}</div>`;
  };
  function quotePortal(embedded = false) {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return {
        title: "Quote portal",
        eyebrow: "Tiger Striped \xB7 Sales",
        html: `<div class="page-head"><div><h1>Quote portal</h1><div class="lede">Quotes are sent by the sales desk and the office.</div></div></div>
        <div class="card"><div class="empty"><b>Sales and admins only</b>Sign in as a sales associate or administrator to open the quote portal.</div></div>`
      };
    }
    const estimates2 = s2.roofing.estimates || [];
    const quotes2 = (s2.roofing.quotes || []).slice().sort((a, b) => new Date(b.sentAt || b.createdAt || 0) - new Date(a.sentAt || a.createdAt || 0));
    const pending = estimates2.filter((e) => e && !e.quoteId).slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const quoteEstimate = (q) => estimates2.find((e) => e.id === q.estimateId) || null;
    const accepted = quotes2.filter((q) => q.status === "accepted" || quoteEstimate(q)?.signedAt);
    const sent = quotes2.filter((q) => q.sentAt);
    const started = quotes2.filter((q) => q.workOrderId);
    const value = sent.reduce((n4, q) => n4 + (Number(q.estimate) || 0), 0);
    const tone = (q) => q.status === "accepted" || quoteEstimate(q)?.signedAt ? ["Accepted", "ok"] : !q.sentAt ? ["Draft \u2014 not sent to the customer yet", "muted"] : q.workOrderId ? ["In customer portal \xB7 work order started", "warn"] : ["Sent to customer portal", "viking"];
    const quoteActions = `<div class="actions">
          ${rowsMoreButton("roofingQuotes")}${rowsMoreButton("roofingEstimates")}
          <a class="btn primary" href="#/estimator">${icon("bolt")}New estimate</a>
          <a class="btn ghost" href="#/work-orders">${icon("hammer")}Work orders</a>
        </div>`;
    const headHtml = embedded ? `<div class="between wrap mb18" style="gap:10px">
        <div>
          <div class="flex gap8 mb6">${badge("Sales desk", "tiger")}${badge("Customer quotes", "viking")}</div>
          <div style="font-weight:700;font-size:22px">Quotes sent to customers</div>
          <div class="small muted mt4">The numbered quote, the homeowner's view and the draft work order are one record — open any of them here.</div>
        </div>
        ${quoteActions}
      </div>` : `<div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Sales desk", "tiger")}${badge("Customer quotes", "viking")}</div>
          <h1>Quote portal</h1>
          <div class="lede">Build the estimate in the estimate portal, then turn it into a numbered quote. That quote lands here and in the homeowner's customer quote portal with the full trade scope, the price and the photos, and starts a draft work order.</div>
        </div>
        ${quoteActions}
      </div>`;
    return {
      title: "Quote portal",
      eyebrow: "Tiger Striped \xB7 Sales",
      html: `
      ${headHtml}

      <div class="grid g4 mb18">
        ${stat({ k: "Quotes sent", v: String(sent.length), s: quotes2.length > sent.length ? `${quotes2.length - sent.length} draft${quotes2.length - sent.length === 1 ? "" : "s"} waiting` : "in the customer portal" })}
        ${stat({ k: "Accepted", v: String(accepted.length), s: "customer said yes" })}
        ${stat({ k: "Work orders", v: String(started.length), s: "started from a quote" })}
        ${stat({ k: "Quoted value", v: money(value), s: "before GST" })}
      </div>

      <div class="note mb18">${icon("shield")} <b>One record, two views.</b> The sales desk and admin work from this portal; the homeowner sees the same quote in their customer portal. Sending a quote does not charge the customer \u2014 it puts the scope and price in their portal and starts a draft work order. The job goes to auction only after the customer accepts.</div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("file")}Quotes sent to customers</h3><div class="right">${badge(`${quotes2.length} quote${quotes2.length === 1 ? "" : "s"}`, quotes2.length ? "ok" : "muted")}</div></div>
        ${phoneDeck(quotes2.map((q) => {
        const [label, badgeTone] = tone(q);
        return {
          attrs: `data-quote-view="${esc(q.id)}"`,
          tags: `${badge(esc(q.tradeLabel || TRADES[q.trade]?.label || "Roofing"), "viking")}${badge(label, badgeTone)}`,
          title: esc(q.address),
          sub: `${esc(q.customer || "Customer")}${q.city ? ` \xB7 ${esc(q.city)}` : ""} \xB7 ${esc(q.id)}`,
          value: money(q.estimate),
          lines: [["Quote", esc(q.id)], ["Customer", esc(q.customer || "Customer")]],
          valueKey: "before GST",
          metaKey: "Sent",
          meta: esc(fmtDate(q.sentAt || q.createdAt)),
          cta: "Read the quote"
        };
      }), "Swipe for the next quote")}

        ${quotes2.length ? `<div class="col gap12">${quotes2.map((q) => {
        const est = quoteEstimate(q);
        const [label, badgeTone] = tone(q);
        const scope = Array.isArray(q.scope) ? q.scope : [];
        const qd = est ? quoteDocFromRecord(est, q) : q;
        const quoteSub = q.subtotal != null ? round2(Number(q.subtotal) || 0) : qd.subtotal != null ? round2(Number(qd.subtotal) - (Number(qd.gst) || 0)) : round2(Number(q.estimate) || 0);
        const quoteTot = q.total != null ? round2(Number(q.total) || 0) : withGstTotals(quoteSub).total;
        return `<div class="card" style="background:rgba(255,255,255,.018)">
            <div class="between wrap" style="gap:10px;align-items:flex-start">
              <div>
                <div class="flex gap8 wrap" style="align-items:center">${badge(esc(q.tradeLabel || TRADES[q.trade]?.label || "Roofing"), "viking")}${badge(label, badgeTone)}<span class="tiny dim">${esc(q.id)} \xB7 ${esc(fmtDateTime(q.sentAt || q.createdAt))}</span></div>
                <div style="font-weight:700;font-size:19.7px;margin-top:8px">${esc(q.customer || "Customer")}</div>
                <div class="small muted">${esc(q.address)}${q.city ? `, ${esc(q.city)}` : ""} \xB7 ${esc(q.customerEmail || q.sentTo || "email not recorded")}</div>
              </div>
              <div class="right"><div class="num" style="font-size:24px;font-weight:740">${money(quoteSub)}</div><div class="tiny dim">+ GST \xB7 ${money(quoteTot)} total</div></div>
            </div>
            <div class="flex wrap gap10 mt12">
              ${badge(`${numFmt(q.areaSqft)} sq ft`, "muted")}
              ${badge(`${numFmt(qd.units)} ${esc(qd.unitsLabel || "units")}`, "muted")}
              ${qd.product ? badge(esc(qd.product), "muted") : ""}
              ${q.colour ? badge(esc(q.colour), "muted") : ""}
              ${scope.length ? badge(`Full ${scope.length}-step scope`, "ok") : ""}
            </div>
            ${quoteAcceptanceLine(q, est)}
            <div class="btn-row mt14">
              ${q.workOrderId ? `<a class="btn primary sm" href="#/job/${esc(q.workOrderId)}">${icon("hammer")}Open work order ${esc(q.workOrderId)}</a>` : ""}
              ${est ? `<button class="btn ghost sm" type="button" data-quote-open-estimate="${esc(est.id)}">${icon("file")}Open estimate ${esc(est.id)}</button>` : ""}
              ${q.workOrderId ? `<a class="btn ghost sm" href="#/work-orders">${icon("inbox")}All work orders</a>` : ""}
              <button class="btn ghost sm" type="button" data-quote-view="${esc(q.id)}">${icon("file")}View PDF</button>
              <button class="btn ghost sm" type="button" data-quote-pdf="${esc(q.id)}">${icon("file")}Save PDF</button>
              <button class="btn ghost sm" type="button" data-quote-email="${esc(q.id)}">${icon("mail")}Email PDF</button>
            </div>
          </div>`;
      }).join("")}</div>` : `<div class="empty"><b>No quote sent yet</b>Price a job in the estimate portal and press <b>Turn into quote &amp; send</b>. The numbered quote appears here and in the customer's quote portal in the same action.</div><a class="btn primary mt14" href="#/estimator">${icon("bolt")}Open the estimate portal</a>`}
      </div>

      <div class="card">
        <div class="card-head"><h3>${icon("clock")}Estimates waiting to be quoted</h3><div class="right">${badge(`${pending.length} waiting`, pending.length ? "warn" : "muted")}</div></div>
        <div class="small muted">Saved estimates that have not been turned into a customer quote yet. Open one in the estimate portal, then press <b>Turn into quote &amp; send</b>.</div>
        ${pending.length ? `<div class="list mt12">${pending.map((e) => `<div class="list-item">
          <div class="ico">${icon("bolt")}</div>
          <div class="main"><div class="t">${esc(e.customer || "Customer")} \xB7 ${esc(e.address)}</div><div class="s">${esc(e.id)} \xB7 ${esc(TRADES[e.trade]?.label || e.trade || "Roofing")} \xB7 ${money(e.estimate)} \xB7 saved ${esc(fmtDate(e.at))}</div></div>
          <div class="right"><a class="btn xs primary" href="#/estimator">${icon("send")}Quote it</a></div>
        </div>`).join("")}</div>` : `<div class="tiny dim mt10">Every saved estimate has been sent to a customer quote portal.</div>`}
      </div>`
    };
  }
  function estimatorPortal(active = "estimate") {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) return workOrders();
    const tab = ["estimate", "requests", "quotes", "work"].includes(active) ? active : "estimate";
    const requestCount = (s2.roofing.quoteRequests || []).filter((q) => (q.status || "New") === "New").length;
    const quoteCount = (s2.roofing.quotes || []).length;
    const body = tab === "requests" ? quotes() : tab === "quotes" ? quotePortal(true) : tab === "work" ? workOrders() : estimates();
    const tabs2 = [
      { id: "estimate", label: "Estimate", href: "#/estimator", icon: "bolt" },
      { id: "requests", label: `Quote requests${requestCount ? ` \xB7 ${requestCount} new` : ""}`, href: "#/quotes", icon: "inbox" },
      { id: "quotes", label: `Quotes${quoteCount ? ` \xB7 ${quoteCount}` : ""}`, href: "#/quote-portal", icon: "file" },
      { id: "work", label: "Work orders", href: "#/work-orders", icon: "hammer" }
    ];
    return {
      title: "Estimator & work orders",
      eyebrow: "Tiger Striped \xB7 Sales",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("One portal", "tiger")}${badge("Estimate \u2192 quote \u2192 work order", "viking")}</div>
          <h1>Estimator &amp; work orders</h1>
          <div class="lede">Measure and price the job, send the quote, then open and launch the work order without leaving this page. Quote requests land in the Requests tab and open straight into the estimator with the customer's own words on the form.</div>
        </div>
      </div>
      <nav class="tabs portal-tabs mb18" aria-label="Estimator sections">
        ${tabs2.map((t) => `<a class="${tab === t.id ? "active" : ""}" href="${t.href}">${icon(t.icon)}<span>${esc(t.label)}</span></a>`).join("")}
      </nav>
      <div class="portal-pane">${body.html}</div>`
    };
  }
  var withGstTotals = (subtotal) => {
    const sub = round2(subtotal);
    const gst = round2(sub * 0.05);
    return { subtotal: sub, gst, total: round2(sub + gst) };
  };
  var quoteDocLines = (p) => [
    ...(p.lines || []).map((l) => ({ label: l.label, qty: l.qty, unit: l.unit })),
    ...(p.customLines || []).map((l) => ({ label: l.label, qty: l.qty, unit: l.unit }))
  ];
  var quoteSavingsFor = (est) => {
    const s2 = get();
    const wo = est && est.woId && workOrderById(est.woId) || null;
    const inv = wo ? (s2.invoices || []).find((i) => i.woId === wo.id) || null : null;
    const quoted = round2(Number(est?.estimate) || 0);
    const job2 = wo || {
      estimate: quoted,
      auction: { customerSaving: Number(est?.auctionSaving) || 0, priceBefore: Number(est?.priceBeforeAuction) || 0 }
    };
    const drops = priceDropsFor(job2, inv, quoted);
    const fees = inv ? { procurement: round2(Number(inv.procurement) || 0), officeFee: round2(Number(inv.officeFee) || 0) } : { procurement: null, officeFee: null };
    return {
      price: round2(Math.max(0, quoted - drops.rates - drops.profit)),
      ...fees,
      feesTotal: fees.procurement == null ? null : round2(fees.procurement + fees.officeFee),
      quotedPrice: quoted,
      priceBeforeAuction: round2(Number(est?.priceBeforeAuction) || Number(wo?.auction?.priceBefore) || 0),
      priceDrops: drops.rows,
      totalSaved: drops.total
    };
  };
  var quoteFeePair = (p, sv) => ({
    procurement: sv.procurement != null ? sv.procurement : quoteFeesFor(p.materialsTotal).procurement,
    officeFee: sv.officeFee != null ? sv.officeFee : quoteFeesFor(p.materialsTotal).office,
    fees: sv.feesTotal != null ? sv.feesTotal : quoteFeesFor(p.materialsTotal).fees
  });
  var quoteDocFromBuilder = (b, p) => {
    const s2 = get();
    const saved = b.savedId ? (s2.roofing.estimates || []).find((e) => e.id === b.savedId) : null;
    const quoteId = b.quoteId || saved?.quoteId || b.savedId || "DRAFT";
    const sv = saved ? quoteSavingsFor(saved) : { price: p.estimate, quotedPrice: p.estimate, priceBeforeAuction: 0, priceDrops: [], totalSaved: 0 };
    const savedJob = saved?.woId ? workOrderById(saved.woId) : null;
    /* Only an invoiced job uses the invoice snapshot; a quote uses the same live price,
       fee pair and projected savings the customer quote page shows. */
    const book = saved && savedJob && invoiceFor(savedJob) ? customerPriceBook(savedJob, saved) : null;
    const feePair = quoteFeePair({ materialsTotal: Number(saved?.materialsTotal) || p.materialsTotal }, sv);
    const doc = {
      quoteId,
      quoteDate: saved?.sentAt || b.sentAt || "",
      customer: b.customer || "",
      email: b.customerEmail || "",
      address: b.address || "",
      city: b.city || "",
      tradeLabel: p.tr?.label || b.trade || "",
      product: b.product || "",
      finishName: p.trade === "roofing" ? (p.finishName || roofFinishOfJob(b).label) : "",
      colour: p.colour || b.colour || "",
      area: p.area,
      areaUnit: p.trade === "welding" ? "inches of weld" : "sq ft",
      units: p.units,
      unitsLabel: p.unitsLabel,
      lines: quoteDocLines(p),
      /* The install sequence for this trade and the product quoted, so the quote PDF
         and the work order PDF tell the customer and the crew the same story. */
      scope: tradeScopeSteps(p.trade, { ...b, trade: p.trade, product: b.product || p.tr?.products?.[0] || "" }),
      roofPlan: quoteRoofPlan(b, p, savedJob),
      sitePhotos: (b.sitePhotos?.street || b.sitePhotos?.top) ? b.sitePhotos : (savedJob?.sitePhotos?.street || savedJob?.sitePhotos?.top ? savedJob.sitePhotos : saved?.sitePhotos || {}),
      ...sv,
      price: book ? book.price : sv.price,
      /* The quote carries the same two fees the invoice will, and GST is charged on
         the price plus both fees because they are all taxable. */
      procurement: book ? book.procurement : feePair.procurement,
      officeFee: book ? book.officeFee : feePair.officeFee,
      ...withGstTotals(book ? book.subtotal : sv.price + feePair.fees),
      notes: b.notes || "",
      workOrderId: saved?.woId || "",
      signUrl: saved ? quoteSignLink(saved) : ""
    };
    doc.packageTier = p.packageTier || "better";
    doc.packages = withPackageTotals(scalePackages(p.packages || [], doc.price, doc.packageTier), doc.procurement, doc.officeFee);
    return doc;
  };
  var quoteDocFromRecord = (est, q = null) => {
    const b = {
      ...blankBuilder(),
      ...est,
      photos: [],
      lineEdits: est.lineEdits || {},
      lineChoice: est.lineChoice || {},
      customLines: est.customLines || []
    };
    const p = priceEstimate(b);
    const sv = quoteSavingsFor(est);
    const wo = est.woId ? workOrderById(est.woId) : null;
    const book = wo && invoiceFor(wo) ? customerPriceBook(wo, est) : null;
    const feePair = quoteFeePair({ materialsTotal: Number(est.materialsTotal) || 0 }, sv);
    const held = wo && wo.counts && wo.matQty ? wo : null;
    const heldLines = held ? { ...p, lines: p.lines.map((l) => ({ ...l, qty: Number(held.matQty[l.id] ?? l.qty) })) } : p;
    const doc = {
      quoteId: q?.id || est.quoteId || est.id,
      quoteDate: q?.sentAt || est.sentAt || est.quotedAt || est.createdAt || est.at || "",
      customer: est.customer || "",
      email: est.customerEmail || q?.customerEmail || "",
      address: est.address || "",
      city: est.city || "",
      tradeLabel: p.tr?.label || est.trade || "",
      product: est.product || "",
      finishName: p.trade === "roofing" ? (p.finishName || roofFinishOfJob(est).label) : "",
      colour: p.colour || est.colour || "",
      area: p.area,
      areaUnit: p.trade === "welding" ? "inches of weld" : "sq ft",
      units: held ? Number(held.bundles) || p.units : p.units,
      unitsLabel: p.unitsLabel,
      lines: quoteDocLines(heldLines),
      scope: tradeScopeSteps(p.trade, { ...b, trade: p.trade, product: est.product || p.tr?.products?.[0] || "" }),
      roofPlan: quoteRoofPlan(wo || b, p, wo),
      sitePhotos: (wo?.sitePhotos?.street || wo?.sitePhotos?.top) ? wo.sitePhotos : (est.sitePhotos || {}),
      ...sv,
      price: book ? book.price : sv.price,
      procurement: book ? book.procurement : feePair.procurement,
      officeFee: book ? book.officeFee : feePair.officeFee,
      ...withGstTotals(book ? book.subtotal : sv.price + feePair.fees),
      notes: est.notes || "",
      workOrderId: est.woId || q?.workOrderId || "",
      signUrl: quoteSignLink(est)
    };
    doc.packageTier = ["good", "better", "best"].includes(est.packageTier) ? est.packageTier : "better";
    doc.packages = quotePackagesForEstimate(est, doc.price, doc.procurement, doc.officeFee);
    return doc;
  };
  var quoteEmailBody = (doc) => [
    `Hello ${doc.customer || "there"},`,
    "",
    `Your ${String(doc.tradeLabel || "work").toLowerCase()} quote ${doc.quoteId} for ${doc.address}${doc.city ? `, ${doc.city}` : ""} is attached as a PDF.`,
    "",
    `Job price: ${money(doc.price)}`,
    `Materials procurement fee: ${money(doc.procurement || 0)}`,
    `Office administration fee: ${money(doc.officeFee || 0)}`,
    `GST: ${money(doc.gst)}`,
    `Total including GST: ${money(doc.total)}`,
    ...(Array.isArray(doc.packages) && doc.packages.length ? ["", "Good, Better or Best packages:", ...doc.packages.map((pk) => `${pk.label}${pk.current ? " (this quote)" : ""} \u2014 ${pk.productLabel} \u2014 ${money(pk.total)} including GST`)] : []),
    "",
    doc.workOrderId ? `Work order ${doc.workOrderId} has been opened for this quote.` : "",
    "The quote is valid for 30 days. Reply to this email with any questions.",
    "",
    "Tiger Striped"
  ].filter((x) => x !== "").join("\n");
  var viewQuotePdf = async (doc) => {
    const filename = quotePdfName(doc);
    openWorkOrderPdf(buildQuotePdf(doc), filename);
    toast("Quote PDF opened", `${filename} is in a new tab \u2014 read it, change anything on the form, then send.`, "ok");
  };
  var sendQuotePdf = async (doc, { email = false } = {}) => {
    const blob = buildQuotePdf(doc);
    const filename = quotePdfName(doc);
    saveQuotePdfFile(blob, filename);
    if (!email) {
      toast("Quote PDF saved", `${filename} is in your downloads.`, "ok");
      return;
    }
    const attachments = quotePdfAttachment(doc);
    const s2 = get();
    const mail = {
      id: uid("MAIL"),
      key: `${doc.quoteId || "quote"}|pdf|${Date.now()}`,
      quoteId: doc.quoteId || "",
      woId: doc.workOrderId || "",
      step: "quote",
      stepLabel: "Quote PDF",
      to: doc.email,
      customer: doc.customer || "Customer",
      subject: `Your Tiger Striped quote ${doc.quoteId || ""}`.trim(),
      body: quoteEmailBody(doc),
      at: (/* @__PURE__ */ new Date()).toISOString(),
      by: currentPersona().name || "Estimate portal",
      simulated: true,
      attachmentName: attachments ? attachments[0].filename : ""
    };
    s2.roofing.emails = [mail, ...s2.roofing.emails || []];
    save();
    const out = await deliverRecordedEmail(mail, attachments);
    if (out?.ok) {
      toast("Quote PDF emailed", `${filename} \xB7 sent to ${doc.email}`, "ok");
      return;
    }
    const link = mailtoHref(doc.email, mail.subject, mail.body);
    if (link) window.location.href = link;
    toast("Quote PDF saved", `Email is not connected, so attach ${filename} to the message that just opened${doc.email ? ` for ${doc.email}` : ""}.`, "warn");
  };
  var estCameraKey = (b) => `est:${b.cameraKey || ""}`;
  var estCameraSync = (b) => {
    if (!b.cameraKey) b.cameraKey = `EST-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    MP.wastePct = b.wastePct === "" || b.wastePct == null ? 5 : clamp(num2(b.wastePct, 5), 0, 40);
    const key = estCameraKey(b);
    if (MP.woId === key) return;
    mpClearAll();
    MP.woId = key;
    MP.mode = "corners";
    MP.product = b.product || "";
    MP.pitch = Math.max(2, Math.min(12, Math.round((Number(b.pitch) || 6) * 10) / 10));
    MP.type = b.roofType || "gable";
    MP.liveOk = false;
    const saved = (b.photos || []).slice().reverse().find((ph) => ph && ph.data);
    if (saved) {
      MP.data = saved.data;
      mpLoadImage();
    }
  };
  var estCameraHtml = (b) => {
    const loaded = Boolean(MP.data);
    const ai = MP.ai && MP.ai.at;
    return `<div class="card mt18" id="est-ai-measure" style="border-color:rgba(255,138,31,.3)">
      <div class="card-head"><h3>${icon("camera")}AI measure from a photo</h3><div class="right">${badge("Inside this estimate", "tiger")}</div></div>
      <div class="small muted mb10">Up on the roof? Press <b>On the roof: snap and measure</b> and take one picture. AI uses the shingle rows and roof edges to size the roof, adds 8–10% overage and fills the square footage, pitch, roof type, quote and work order straight away. A straight-down photo also works: trace it, then set the scale.</div>
      <div class="btn-row mb12" style="align-items:center;gap:8px;flex-wrap:wrap">
        <label class="btn sm primary">${icon("camera")}On the roof: snap and measure<input type="file" accept="image/*" capture="environment" data-mp-roof-snap hidden></label>
        <label class="btn sm ghost">${icon("camera")}${loaded ? "Use a different photo" : "Choose a top view"}<input type="file" accept="image/*" capture="environment" data-mp-photo hidden></label>
        <button type="button" class="btn sm primary" data-mp-ai ${loaded ? "" : "disabled"}>${icon("spark")}AI measure</button>
        <button type="button" class="btn sm ghost" data-mp-mode>${icon("target")}Set the scale</button>
        <button type="button" class="btn sm ghost" data-mp-undo>${icon("minus")}Undo</button>
        <button type="button" class="btn sm ghost" data-mp-clear>${icon("broom")}Clear</button>
      </div>
      <div class="mp-canvas-wrap"><canvas id="mp-canvas" aria-label="Tap the roof corners on this photo"></canvas></div>
      <div class="tiny dim mt8" id="mp-mode-note">Press <b>AI measure</b> and the roof reader follows the edge, or tap the corners by hand. The last tap does not need to join the first.</div>
      <div class="tiny dim mt6" id="mp-ai-note">${ai ? `${icon("spark")}Last AI read: ${Math.round((MP.ai.confidence || 0) * 100)}% sure${MP.ai.notes ? ` \xB7 ${esc(MP.ai.notes)}` : ""}.` : `AI measure works with no key. <button type="button" class="linkish" data-mp-ai-help>How it works</button>. Hand tracing always works too.`}</div>
      <div id="mp-stats" class="mt12"><div class="small muted">Tap at least three corners, then set the scale with two taps and a real length.</div></div>
      <div class="form-grid mt12">
        ${field({ label: "The length those two taps cover", id: "mp-feet", type: "number", value: MP.feet, min: "1", step: "0.1", placeholder: "e.g. 42", hint: "Feet across the front of the house, the garage door width, anything on the photo you can measure on the ground." })}
        ${field({ label: "Pitch", id: "mp-pitch", type: "select", options: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ value: String(n), label: `${n}/12`, selected: Number(MP.pitch) === n })) })}
      </div>
      <button type="button" class="btn primary block mt10" id="mp-apply" data-est-mp-apply>${icon("check")}Use this measurement in the estimate</button>
      <div class="tiny dim mt8">Nothing changes on this estimate until you press Use this measurement. The photo is saved with the estimate and travels with the quote.</div>
    </div>`;
  };

  /* The satellite view and the measured blueprint that sit in the roof takeoff,
     the same two pictures the quote and the work order carry. */
  var roofTakeoffPics = (b, p) => {
    const top = typeof sitePhotoData === "function" ? sitePhotoData(b.sitePhotos || {}, "top") : "";
    let bp = "";
    try {
      if (typeof quoteRoofPlan === "function" && typeof roofDrawImages === "function") {
        const plan = quoteRoofPlan(b, p);
        if (plan && Array.isArray(plan.ring) && plan.ring.length >= 3) {
          const imgs = roofDrawImages(plan);
          bp = imgs && imgs.plan && imgs.plan.data ? imgs.plan.data : "";
        }
      }
    } catch (err) {
      bp = "";
    }
    return { top, bp };
  };
  var roofTakeoffHtml = (b, p) => {
    const pics = roofTakeoffPics(b, p);
    const r = p.roof || {};
    const facts = [
      { label: "Measured roof area", value: `${numFmt(p.area)} sq ft`, edit: 'data-est-edit-figure="area"' },
      { label: "Pitch", value: `${numFmt(num2(b.pitch, 6))}/12`, edit: 'data-est-edit-figure="pitch"' },
      { label: "Roof type", value: String(b.roofType || r.type || "gable"), edit: 'data-est-edit-figure="roofType"' },
      { label: "Waste allowance", value: `${p.wastePct}%`, edit: 'data-est-edit-figure="waste"' },
      { label: "Squares with waste", value: numFmt(p.squares), edit: 'data-est-edit-figure="waste"' },
      { label: "Order quantity", value: `${numFmt(p.units)} ${esc(p.unitsLabel)}`, edit: 'data-est-edit-figure="units"' },
      { label: "Eave + rake runs", value: `${numFmt((Number(r.eavesLF) || 0) + (Number(r.rakesLF) || 0))} LF`, edit: 'data-est-edit-figure="runs"' }
    ];
    return `<div class="card roof-takeoff mt18" data-roof-takeoff>
      <div class="card-head"><h3>${icon("roof")}Roof takeoff from the satellite</h3><div class="right flex gap8"><span class="tiny dim">${pics.top ? "Satellite view and blueprint" : "No satellite picture yet"}</span><button class="btn xs ghost" type="button" data-est-print-order>${icon("bill")}Print order list</button></div></div>
      <div class="roof-takeoff-grid">
        <div class="roof-takeoff-pics">
          ${pics.top ? `<figure><img src="${pics.top}" alt="Satellite view of the roof at ${esc(b.address || "the property")}" loading="lazy" decoding="async"><figcaption>Satellite view</figcaption></figure>` : `<div class="roof-takeoff-empty tiny dim">Take a picture with the roof camera above and press <b>Use this photo</b>. The top view and blueprint appear here after you press <b>Blueprint is good</b>.</div>`}
          ${pics.bp ? `<figure><img src="${pics.bp}" alt="Roof blueprint from the satellite with dimensions" loading="lazy" decoding="async"><figcaption>Roof blueprint \xB7 every side dimensioned</figcaption></figure>` : ""}
        </div>
        <div class="roof-takeoff-facts">
          ${facts.map((f) => `<div class="between tiny gap6" style="align-items:center;flex-wrap:wrap"><span class="muted">${esc(f.label)}</span><span class="flex gap6" style="align-items:center;justify-content:flex-end;flex-wrap:wrap;max-width:100%"><b>${f.value}</b>${editFigureBtn(f.edit, f.label)}</span></div>`).join("")}
          <div class="tiny dim mt6">Quantities and the order list come from the roof picture you approved with <b>Blueprint is good</b>, plus the waste setting. Press <b>Edit</b> on any fact to change it; the takeoff, materials and price recalculate immediately.</div>
        </div>
      </div>
    </div>`;
  };
  /* The printable material order list: the satellite picture and roof numbers on top,
     then every line to order with the waste already in the quantity, the unit price
     and the line total. */
  var orderListHtml = (b, p) => {
    const pics = roofTakeoffPics(b, p);
    const today2 = (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Edmonton" });
    const lines = (p.lines || []).filter((l) => Number(l.qty) > 0);
    const extra = (p.customLines || []).filter((l) => Number(l.qty) > 0);
    const rowOf = (l) => `<tr><td><b>${esc(l.label || "Item")}</b><div class="ep-muted" style="margin-top:1px">${esc(l.basis || "")}${l.carrier || l.supplier ? `${l.basis ? " \xB7 " : ""}${esc(l.supplier || l.carrier)}` : ""}${l.edited ? " \xB7 edited by hand" : ""}</div></td><td class="num">${numFmt(l.qty)}</td><td>${esc(l.unit || "")}</td><td class="num">${money(l.cost)}</td><td class="num">${money(round2(Number(l.qty) * Number(l.cost)))}</td></tr>`;
    const matSub = round2(lines.reduce((n4, l) => n4 + Number(l.qty) * Number(l.cost), 0) + extra.reduce((n4, l) => n4 + Number(l.qty) * Number(l.cost), 0));
    const gst = round2(matSub * 0.05);
    const r = p.roof || {};
    return `
    <div class="ep-brand"><b>TIGER STRIPED</b><span>Material order list</span></div>
    <div class="ep-head">
      <div>
        <div class="ep-kicker">Materials to order</div>
        <h1>Order list</h1>
        <div class="ep-customer">${esc(b.customer || "Customer")}</div>
        <div class="ep-muted">${esc(b.address || "Property address")}${b.city ? `, ${esc(b.city)}, AB` : ""}</div>
      </div>
      <div class="ep-head-right">
        <div class="ep-kicker">Reference</div>
        <div class="ep-ref">${esc(b.savedId || "DRAFT")}</div>
        <div class="ep-muted">${esc(today2)}</div>
        <div class="ep-muted">${esc(p.tr?.label || b.trade || "Roofing")}${p.finishName ? ` \xB7 ${esc(p.finishName)}` : ""}</div>
      </div>
    </div>
    <div class="ep-rule"></div>
    <section class="ep-section">
      <h2>Roof takeoff from the satellite</h2>
      ${pics.top || pics.bp ? `<div class="ep-pics">${pics.top ? `<figure><img src="${pics.top}" alt="Satellite view of the roof at ${esc(b.address || "the property")}" loading="lazy" decoding="async"><figcaption>Satellite view</figcaption></figure>` : ""}${pics.bp ? `<figure><img src="${pics.bp}" alt="Roof blueprint with dimensions" loading="lazy" decoding="async"><figcaption>Roof blueprint \xB7 every side dimensioned</figcaption></figure>` : ""}</div>` : `<div class="ep-note">No satellite picture on this estimate yet. Type the property address in the estimate portal, then print this list again.</div>`}
      <div class="ep-kpis">
        <div><span>Measured roof area</span><b>${numFmt(p.area)} sq ft</b></div>
        <div><span>Pitch</span><b>${numFmt(num2(b.pitch, 6))}/12</b></div>
        <div><span>Roof type</span><b>${esc(String(b.roofType || r.type || "gable"))}</b></div>
        <div><span>Waste allowance</span><b>${p.wastePct}%</b></div>
        <div><span>Squares with waste</span><b>${numFmt(p.squares)}</b></div>
        <div><span>Order quantity</span><b>${numFmt(p.units)} ${esc(p.unitsLabel)}</b></div>
      </div>
      <div class="ep-note">Product: ${esc(b.product || "")}${p.colour || b.colour ? ` \xB7 ${esc(p.colour || b.colour)}` : ""}${r.eavesLF != null ? ` \xB7 eaves ${numFmt(r.eavesLF)} LF \xB7 rakes ${numFmt(r.rakesLF || 0)} LF \xB7 ridge ${numFmt(r.ridgeLF || 0)} LF${r.hipLF ? ` \xB7 hips ${numFmt(r.hipLF)} LF` : ""}${r.valleyLF ? ` \xB7 valleys ${numFmt(r.valleyLF)} LF` : ""}` : ""}</div>
    </section>
    <section class="ep-section">
      <h2>Materials to order</h2>
      <table class="ep-table ep-order-table">
        <thead><tr><th>Item</th><th class="num">Order qty</th><th>Unit</th><th class="num">Unit price</th><th class="num">Line total</th></tr></thead>
        <tbody>
          ${lines.map(rowOf).join("")}
          ${extra.map(rowOf).join("")}
        </tbody>
        <tfoot>
          <tr><td colspan="4">Subtotal before GST</td><td class="num">${money(matSub)}</td></tr>
          <tr><td colspan="4">GST (5%)</td><td class="num">${money(gst)}</td></tr>
          <tr class="ep-total"><td colspan="4">Total including GST</td><td class="num">${money(round2(matSub + gst))}</td></tr>
        </tfoot>
      </table>
      <div class="ep-note">Order quantities include the ${p.wastePct}% materials waste setting. Prices are the saved supplier or list prices per unit before buying \u2014 confirm the delivery against this list before the crew starts.</div>
    </section>
    <div class="ep-rule ep-footer-rule"></div>
    <div class="ep-footer">
      <div><b>Tiger Striped</b> \xB7 Alberta${companyGstNo() ? ` \xB7 GST no. ${esc(companyGstNo())}` : ""}</div>
      <div>${esc(b.customer || "Customer")} \xB7 ${esc(b.address || "Property address")}${b.city ? `, ${esc(b.city)}` : ""}</div>
    </div>`;
  };
  function estimates() {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return {
        title: "Estimate portal",
        eyebrow: "Sales and admin",
        html: `<div class="page-head"><div><h1>Estimate portal</h1><div class="lede">Estimating belongs to the sales desk and the office.</div></div></div>
        <div class="card"><div class="empty"><b>Sales and admins only</b>Contractors see the job and posted labour price in the auction feed, never the customer estimate or sold price.</div>
        <div class="btn-row mt14"><a class="btn primary" href="#/roofing">Back to the portal</a></div></div>`
      };
    }
    const b = B;
    const p = priceEstimate(b);
    const tr = TRADES[b.trade];
    const products = tr.products || [];
    if (b.trade === "roofing" && typeof roofFinishOfJob === "function") {
      const fin = roofFinishOfJob(b);
      b.finish = fin.id;
      if (!roofFinishBrandList(fin.id).some((x) => x.value === b.product)) b.product = roofFinishDefaultBrand(fin.id);
    } else if (!products.includes(b.product)) {
      b.product = products[0];
    }
    const productChoices = productOptions(b.trade, b.finish);
    const colours = colourOptions(b.trade, b.product);
    if (!colours.options.some((o) => o.value === b.colour)) b.colour = colours.defaultColour;
    b.packageCustom = Boolean(normalizePackagePlan(b.packagePlan));
    const equipmentChoices = equipmentOptions(b.trade);
    const saved = s2.roofing.estimates || [];
    const deep = b.mode === "deep";
    const camera = b.trade === "roofing";
    if (camera) {
      setTimeout(() => {
        mpPaint();
        mpStats();
      }, 0);
    }
    if (["roofing", "siding", "solar"].includes(b.trade) && typeof satcamProvide === "function") {
      const topPhoto = B.sitePhotos?.top ? (typeof B.sitePhotos.top === "string" ? { data: B.sitePhotos.top } : B.sitePhotos.top) : null;
      satcamProvide("est", {
        address: B.address || "",
        city: B.city || "",
        postal: B.postal || "",
        saved: topPhoto,
        roofLookup: B.roofLookup || null,
        onAccept: acceptEstimateTopView,
        onBlueprint: applyEstimateBlueprint
      });
    }
    return {
      title: "Estimate portal",
      eyebrow: "Tiger Striped \xB7 Sales",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Sales desk", "tiger")}${badge("All 16 trades", "viking")}</div>
          <h1>Estimate portal</h1>
          <div class="lede">Price a job in seconds with the quick form, or open the in-depth view for run-by-run measurements, a material takeoff you can edit and site photos. When the number is right, turn it into a work order in one click.</div>
        </div>
        <div class="actions">
          <button class="btn ghost" type="button" data-est-new>${icon("plus")}New estimate</button>
          <button class="btn ghost" type="button" data-est-duplicate>${icon("file")}Duplicate last</button>
          <button class="btn ghost" type="button" data-est-print>${icon("bill")}Print estimate</button>
          <a class="btn ghost" href="#/quote-portal">${icon("file")}Quotes</a>
          <a class="btn ghost" href="#/manual-estimate">${icon("settings")}Manual estimate</a>
          <a class="btn ghost" href="#/work-orders">${icon("hammer")}Work orders</a>
        </div>
      </div>

      ${b.requestId ? `<div class="note mb18">${icon("inbox")} <b>From quote request ${esc(b.requestId)}.</b> Measure the property and price the job here \u2014 the customer's own words are in the estimator notes. Sending the estimate emails them the full job cost; the draft work order opens last, ready for the auction.</div>` : ""}

      <div class="card mb18">
        <div class="between wrap" style="gap:10px">
          <div class="flex gap6">
            <button class="btn ${b.mode === "quick" ? "primary" : "ghost"} sm" type="button" data-est-mode="quick">${icon("bolt")}Quick estimate</button>
            <button class="btn ${deep ? "primary" : "ghost"} sm" type="button" data-est-mode="deep">${icon("settings")}In-depth estimate</button>
          </div>
          <div class="tiny dim">${saved.length} saved estimate${saved.length === 1 ? "" : "s"} \xB7 pricing follows ${esc(b.city)} rates</div>
        </div>
      </div>

      <div class="grid g-2-1">
        <div class="card" data-est-portal>
          <div class="card-head"><h3>${deep ? "In-depth estimate" : "Quick estimate"}</h3><div class="right">${badge(tr.label, "viking")}</div></div>
          <div class="form-grid">
            ${selectField("Trade", "trade", b.trade, TRADE_IDS.map((t) => ({ value: t, label: TRADES[t].label })), "Every trade: roofing, siding, stone, solar, HVAC, electrical, plumbing, steamfitting, carpentry, drywall, welding")}
            ${textField("Customer or builder", "customer", b.customer, { placeholder: "Who is the estimate for?" })}
            ${textField("Customer email", "customerEmail", b.customerEmail, { type: "email", placeholder: "name@example.com", hint: "Used when you send the estimate" })}
            ${textField("Property address", "address", b.address, { placeholder: "e.g. 305 Winston Churchill Blvd", wide: true })}
            <div class="addr-coords" data-coords-for="est"><span class="tiny dim">Coordinates appear here as the address is typed</span></div>
            <div id="est-address-guard" style="grid-column:1/-1">${(() => {
        const saved2 = savedAddress(s2, b.customer, b.customerEmail);
        return addressGuardHtml({
          saved: saved2,
          typed: b.address,
          who: b.customer || "this customer",
          button: saved2 ? `<button class="btn xs primary" type="button" data-est-use-address="${esc(saved2)}">Use the saved address</button>` : ""
        });
      })()}</div>
            <div class="field"><span>City or town</span><input data-est-field="city" value="${esc(b.city)}" placeholder="Start typing \u2014 any Alberta city or town" list="alberta-cities-est"><datalist id="alberta-cities-est">${ALBERTA_CITY_NAMES.map((c) => `<option value="${esc(c)}"></option>`).join("")}</datalist><div class="tiny dim">Rates and the auction start price follow the city or town.</div><div data-city-flag="est">${tr.id === "roofing" ? cityRateFlagHtml(b.city) : tradeCityFlagHtml(b.city)}</div></div>
            ${textField("Postal code", "postal", b.postal, { placeholder: "T3L 1A1", hint: "Sharpens the address search" })}
            <div class="field" style="grid-column:1/-1">
              <span>Pictures on this sheet</span>
              ${sitePhotoSlotsHtml(B.sitePhotos || {}, "", "est")}
              <em class="tiny dim">The street front prints at the top of the quote and shows on the auction; the top view of the house prints under it and goes on the work order and the auction portal.</em>
            </div>
            ${["roofing", "siding", "solar"].includes(b.trade) ? `<div class="field" style="grid-column:1/-1">${satcamHtml("est")}</div>` : ""}
            ${b.trade === "roofing" ? pickerField("Roof finish (17)", "finish", b.finish, roofFinishOptions(), "Pick one of 17 finishes. The brand dropdown below shows the brands for that finish.") : ""}
            ${pickerField(b.trade === "roofing" ? "Shingle / roofing brand" : tr.productLabel, "product", b.product, productChoices, b.trade === "roofing" ? "Search brands for the chosen roof finish \u2014 brands stay grouped with that finish." : "Search Alberta-stocked brands and models \u2014 similar products stay grouped together.")}
            ${selectField("Material colour", "colour", b.colour, colours.options, `Colours offered by ${colours.maker}`)}
            ${textField(tr.measuredLabel, "areaSqft", b.areaSqft, { type: "number", min: tr.id === "roofing" ? 50 : measureMinimum(tr.id), step: tr.id === "windows" || tr.id === "welding" ? 1 : 10, hint: tr.measuredHint })}
            ${b.trade === "roofing" ? roofPanelsHtml(b.roofPanels, { scope: "est", runs: b.roofRuns, trade: b.trade }) : measureHtml(b.trade, b.measure, { scope: "est" })}
            ${b.trade === "roofing" ? selectField("Roof type", "roofType", b.roofType, [
        { value: "gable", label: "Gable \u2014 two slopes, no hips" },
        { value: "hip", label: "Hip \u2014 slopes on all four sides" },
        { value: "complex", label: "Cut-up \u2014 dormers, valleys, additions" }
      ]) : ""}
            ${b.trade === "roofing" ? (() => {
        const pitchOptions = Array.from({ length: 11 }, (_, i) => ({ value: i + 2, label: `${i + 2}/12` }));
        const measuredPitch = Number(b.pitch);
        /* A measured pitch from the City 3D roof model can sit between the whole numbers. */
        if (Number.isFinite(measuredPitch) && measuredPitch >= 2 && measuredPitch <= 12 && Math.abs(measuredPitch - Math.round(measuredPitch)) > 0.001) {
          pitchOptions.push({ value: Math.round(measuredPitch * 10) / 10, label: `${Math.round(measuredPitch * 10) / 10}/12 measured` });
          pitchOptions.sort((x, y) => Number(x.value) - Number(y.value));
        }
        return selectField("Roof pitch", "pitch", b.pitch, pitchOptions, "Steeper roofs need more material and carry a pitch premium");
      })() : ""}
            ${b.trade === "roofing" ? (() => {
        const wPct = b.wastePct === "" || b.wastePct == null ? 5 : clamp(num2(b.wastePct, 5), 0, 40);
        return `<div class="field" style="grid-column:1/-1" data-waste-settings>
          <span>Materials waste setting</span>
          <div class="flex gap6 wrap" style="align-items:center">
            <input data-est-field="wastePct" type="number" min="0" max="40" step="1" value="${esc(String(wPct))}" style="width:92px" aria-label="Materials waste allowance percent">
            <span class="small muted">% waste added to the order</span>
            ${[5, 10, 15, 20].map((n) => `<button type="button" class="btn xs ${Math.round(wPct) === n ? "primary" : "ghost"}" data-est-waste="${n}">${n}%</button>`).join("")}
          </div>
          <div class="tiny dim" style="margin-top:5px">Cuts, hips, valleys and openings. The squares, bundles, every material line and the printed order list follow this number.</div>
        </div>`;
      })() : ""}
            ${b.trade === "siding" ? selectField("Siding style", "style", b.style, [
        { value: "lap", label: "Lap \xB7 straight runs" },
        { value: "board", label: "Board & batten" },
        { value: "shake", label: "Shake panel" }
      ]) : ""}
            ${deep ? textField("Job title", "title", b.title, { placeholder: `${tr.label} \u2014 customer name` }) : ""}
          </div>

          <div class="between mt18 mb8"><h4>Site photos</h4><span class="tiny dim">${b.photos.length}/${MAX_PHOTOS} \xB7 saved with this estimate${b.sentAt ? ` \xB7 sent to ${esc(b.sentTo || b.customerEmail || "the customer")}` : ""}</span></div>
          <div class="btn-row mb8">
            <label class="btn sm ghost photo-pick">${icon("camera")}Take photo<input type="file" accept="image/*" capture="environment" data-est-photos hidden></label>
            <label class="btn sm ghost photo-pick">${icon("plus")}Add photos<input type="file" accept="image/*" multiple data-est-photos hidden></label>
          </div>
          ${photoStrip(b)}

          ${deep ? `
          ${b.trade === "roofing" ? roofTakeoffHtml(b, p) : ""}
          <div class="between mt18 mb8"><h4>Material takeoff</h4><span class="right flex gap8 wrap"><span class="tiny dim">${p.lines.length} lines \xB7 every dollar and figure has an Edit button</span><button class="btn xs ghost" type="button" data-est-print-order>${icon("bill")}Print order list</button></span></div>
          <div class="tiny dim mb8">Each line offers only the materials that do the same job. Type qty or cost beside it, or press <b>Edit</b> to change the name, unit, quantity, unit cost or line total, and optionally save that price for the material everywhere.</div>
          <div class="tbl-wrap">
            <table class="tbl compact est-mats"><thead><tr><th>Line</th><th>Unit</th><th class="r">Qty</th><th class="r">Cost</th><th class="r">Total</th><th class="r">Edit</th></tr></thead><tbody>
              ${p.lines.map((l) => {
        const choices = materialOptionsFor(b.trade, l.id);
        const swap = choices.length > 1;
        return `<tr>
                <td>${swap ? searchPicker({ id: `est-mat-${l.id}`, key: `mat:${l.id}`, value: b.lineChoice?.[l.id] || l.id, options: choices, className: "spick-inline", ariaLabel: `Material for ${l.label}`, browse: true }) : `<div style="font-weight:560">${esc(l.label)}</div>`}<div class="tiny dim">${esc(l.edited ? "edited by hand" : l.carrier ? `${l.carrier} \xB7 ${l.supplier ? "saved price" : "list price"}` : l.basis || "calculated")}</div></td>
                <td class="small">${esc(l.unit)}</td>
                <td class="r"><input data-est-line="${esc(l.id)}" data-prop="qty" type="number" min="0" step="1" value="${l.qty}" style="width:88px;text-align:right"></td>
                <td class="r"><input data-est-line="${esc(l.id)}" data-prop="cost" type="number" min="0" step="0.01" value="${l.cost}" style="width:96px;text-align:right"></td>
                <td class="r num" data-est-total="${esc(l.id)}">${money0(l.qty * l.cost)}</td>
                <td class="r">${editFigureBtn(`data-est-edit-line="${esc(l.id)}"`, l.label)}</td>
              </tr>`;
      }).join("")}
            </tbody></table>
          </div>
          <div class="est-extra mt12">
            <input id="est-extra-label" placeholder="Extra line name">
            <input id="est-extra-unit" placeholder="Unit" value="each">
            <input id="est-extra-qty" type="number" placeholder="Qty" min="0" step="1" value="1">
            <input id="est-extra-cost" type="number" placeholder="Cost" min="0" step="0.01" value="0">
          </div>
          <button class="btn xs ghost mt8" type="button" data-est-add-line>${icon("plus")}Add extra line</button>
          ${p.customLines.length ? `<div class="col gap6 mt10">${p.customLines.map((l, i) => `<div class="between small"><span>${esc(l.label)} \xB7 ${numFmt(l.qty)} ${esc(l.unit)}</span><span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end">${money0(num2(l.qty) * num2(l.cost))}${editFigureBtn(`data-est-edit-custom="${i}"`, l.label || `extra line ${i + 1}`)}<button class="btn xs ghost" type="button" data-est-del-line="${i}" aria-label="Remove ${esc(l.label || "extra line")}">\xD7</button></span></div>`).join("")}</div>` : ""}

          <div class="between mt18 mb8"><h4>Equipment for this job</h4><span class="tiny dim">${(b.equipment || []).length} selected \xB7 grouped by what it does</span></div>
          <div class="tiny dim mb8">Search every machine, lift, nailer and safety kit for this trade. Type a word and pick it from the group.</div>
          ${searchPicker({ id: "est-equipment", key: "equipment", value: "", options: equipmentChoices, placeholder: "Choose equipment \u2014 nailer, scaffold, lift\u2026", ariaLabel: "Add equipment to this estimate", resetOnSelect: true, browse: true })}
          ${(b.equipment || []).length ? `<div class="spick-chips">${b.equipment.map((name, i) => `<span class="spick-chip">${esc(name)}<button type="button" data-est-equip-remove="${i}" aria-label="Remove ${esc(name)}">\xD7</button></span>`).join("")}</div>` : ""}

          <div class="mt18">
            <div class="field"><span>Estimator notes</span><textarea data-est-field="notes" rows="3" placeholder="Slope, access, decking condition, anything the crew must know">${esc(b.notes)}</textarea></div>
          </div>` : ""}

          <div class="btn-row mt18">
            <button class="btn ghost" type="button" data-est-save>${icon("file")}Save draft</button>
            <button class="btn ghost" type="button" data-quote-view>${icon("file")}View quote PDF</button>
            <button class="btn ghost" type="button" data-est-print-order>${icon("bill")}Print order list</button>
            <button class="btn viking" type="button" data-est-send>${icon("send")}Turn into quote &amp; send</button>
            <button class="btn ghost" type="button" data-est-to-wo>${icon("hammer")}Turn into work order</button>
            <button class="btn ghost" type="button" data-est-mode="${deep ? "quick" : "deep"}">${deep ? "Back to quick" : "Add measurements & photos"}</button>
          </div>
          <div class="tiny dim mt8">In this order: the estimate becomes a numbered customer quote and is emailed with its photos, full trade scope and the full job cost including GST; then a draft work order is opened with the same measurement, takeoff and price, and the office posts it to the auction from there.</div>
        </div>

        <div class="col gap16" data-est-summary>${summaryHtml(b, p)}</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Saved estimates</h3><div class="right">${badge(`${saved.length} total`, "muted")}</div></div>
        ${savedList(s2)}
      </div>
    `
    };
  }
  var paint = () => {
    const host = document.querySelector("[data-est-summary]");
    if (!host) return;
    host.innerHTML = summaryHtml(B, priceEstimate(B));
  };
  var paintKeepSummaryInput = (selector, rawValue, caret) => {
    const host = document.querySelector("[data-est-summary]");
    if (!host) return;
    host.innerHTML = summaryHtml(B, priceEstimate(B));
    const next = host.querySelector(selector);
    if (!next) return;
    if (rawValue != null) next.value = rawValue;
    try { next.focus({ preventScroll: true }); } catch (err) { next.focus(); }
    if (caret != null) {
      try { next.setSelectionRange(caret, caret); } catch (err) {}
    }
  };
  var rerender = () => {
    remember2();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  /* The top view belongs to the estimate, and to every record already made from it:
     the saved estimate, its quote PDF and any work order (including a live auction)
     follow the same picture the moment it is accepted. */
  var syncSitePhotoChange = (kind, value) => {
    const previous = B.sitePhotos?.[kind];
    const prevData = typeof previous === "string" ? previous : String(previous?.data || "");
    const nextData = typeof value === "string" ? value : String(value?.data || "");
    B.sitePhotos = { ...(B.sitePhotos || {}), [kind]: value };
    remember2();
    const s2 = get();
    const est = B.savedId ? (s2.roofing.estimates || []).find((e) => e.id === B.savedId) : null;
    if (est) est.sitePhotos = { ...(est.sitePhotos || {}), [kind]: value };
    const linked = (s2.roofing.workOrders || []).filter((w) => w && (
      (B.savedId && w.estimateId === B.savedId) ||
      (est?.woId && w.id === est.woId) ||
      (est?.quoteId && w.quoteId === est.quoteId)
    ));
    let auctionLive = false;
    linked.forEach((w) => {
      const current = typeof w.sitePhotos?.[kind] === "string" ? w.sitePhotos[kind] : String(w.sitePhotos?.[kind]?.data || "");
      /* Removing a photo on the estimate must not wipe a different picture the crew put on the job. */
      if (!nextData && current && current !== prevData) return;
      w.sitePhotos = { ...(w.sitePhotos || {}), [kind]: value };
      if (w.auction && w.auction.status === "open") auctionLive = true;
    });
    save();
    return { linked, auctionLive, saved: Boolean(est) };
  };
  /* Pushes the current measured roof (outline, pitch, area, squares) and the material
     takeoff onto every work order made from this estimate. The work order material
     list, bundles, PDF and purchase orders follow the blueprint the moment the
     dimensions or square footage change. */
  var syncWorkOrderTakeoff = () => {
    if (!["roofing", "siding", "solar"].includes(B.trade)) return [];
    const p = priceEstimate(B);
    const s2 = get();
    const est = B.savedId ? (s2.roofing.estimates || []).find((e) => e.id === B.savedId) : null;
    const linked = (s2.roofing.workOrders || []).filter((w) => w && (
      (B.savedId && w.estimateId === B.savedId) ||
      (est?.woId && w.id === est.woId) ||
      (est?.quoteId && w.quoteId === est.quoteId)
    ));
    if (!linked.length) return [];
    const outline = outlineFromLookup(B.roofLookup) || B.roofOutline || null;
    const matQty = Object.fromEntries(p.lines.map((l) => [l.id, l.qty]));
    const matCost = Object.fromEntries(p.lines.map((l) => [l.id, l.cost]));
    linked.forEach((w) => {
      w.trade = B.trade;
      w.product = B.product || w.product;
      if (B.trade === "roofing") {
        const fin = roofFinishOfJob(B);
        w.finish = fin.id;
        w.finishName = fin.label;
      }
      w.style = B.style || w.style || "lap";
      w.pitch = num2(B.pitch, 6);
      w.roofType = B.roofType || w.roofType || "gable";
      if (outline) w.roofOutline = JSON.parse(JSON.stringify(outline));
      w.areaSqft = p.area || num2(B.areaSqft, 0);
      w.squares = p.squares;
      w.bundles = p.units;
      w.wastePct = p.wastePct;
      w.matQty = { ...matQty };
      w.matCost = { ...matCost };
      w.lineChoice = { ...(B.lineChoice || {}) };
      w.matChoice = { ...(B.lineChoice || {}) };
      w.materialsTotal = round2(p.materialsTotal);
      w.roof = p.roof || w.roof || null;
      w.runs = p.runs || w.runs || {};
      w.rate = p.rate;
      w.packageTier = p.packageTier;
      w.packageCustom = Boolean(normalizePackagePlan(B.packagePlan));
      w.packagePlan = normalizePackagePlan(B.packagePlan);
      w.quoteTyped = Boolean(p.priceOverridden);
      w.estimate = p.estimate;
      /* Unlock the counts so the takeoff rebuilds from the new roof, then lock again. */
      delete w.counts;
      if (typeof applyTakeoff === "function") { try { applyTakeoff(w); } catch (err) {} }
      if (typeof lockJobCounts === "function") { try { lockJobCounts(w); } catch (err) {} }
      if (w.estimateId || w.quoteAcceptedAt) w.estimate = p.estimate;
    });
    save();
    return linked;
  };
  /* A new roof outline from the roof camera (for example the AI drawn outline) fills
     the estimate: measured area, pitch, roof type and the outline the quote and work
     order drawings use. */
  var applyEstimateBlueprint = (bp, meta = {}) => {
    /* tb870: this runs only when the person presses "Blueprint are
       good". The blueprint comes from the picture they took and used. */
    if (!bp || !Array.isArray(bp.ring) || bp.ring.length < 3) return false;
    if (!["roofing", "siding", "solar"].includes(B.trade)) return false;
    const option = {
      id: "satcam-blueprint",
      ring: bp.ring.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })),
      lat: Number(bp.lat),
      lon: Number(bp.lon),
      estimated: bp.estimated === true,
      footprintSqFt: bp.footprintSqFt,
      planSqFt: bp.planSqFt,
      roofSqFt: bp.roofSqFt,
      squares: bp.squares,
      pitch: bp.pitch,
      roofType: bp.roofType,
      overhangFt: bp.overhangFt,
      ridgeLF: bp.ridgeLF,
      hipLF: bp.hipLF,
      valleyLF: bp.valleyLF,
      eavesLF: bp.eavesLF,
      rakesLF: bp.rakesLF,
      typeLabel: bp.typeLabel || "Roof from the overhead picture",
      addressLabel: bp.addressLabel || B.address || "",
      trade: B.trade
    };
    B.garage = null;
    B.roofOutline = outlineFromLookup({ options: [option], chosenId: option.id, pitch: bp.pitch, trade: B.trade });
    B.satellite = { ...(B.satellite || {}), roofSqFt: bp.roofSqFt, footprintSqFt: bp.footprintSqFt, pitch: bp.pitch, typeLabel: option.typeLabel, at: (/* @__PURE__ */ new Date()).toISOString() };
    if (B.trade === "roofing") {
      B.roofPanels = [panelFromLookup(option)];
      const runs = {};
      [["ridgeLF", bp.ridgeLF], ["hipLF", bp.hipLF], ["valleyLF", bp.valleyLF], ["eavesLF", bp.eavesLF], ["rakesLF", bp.rakesLF]].forEach(([key, value]) => {
        const n = Number(value) || 0;
        if (n > 0) runs[key] = Math.round(n);
      });
      B.roofRuns = Object.keys(runs).length ? runs : autoRuns(B.roofPanels);
    }
    if (Number(bp.roofSqFt) > 0) B.areaSqft = Math.round(Number(bp.roofSqFt));
    if (Number(bp.pitch) >= 2 && Number(bp.pitch) <= 12) B.pitch = Math.round(Number(bp.pitch) * 10) / 10;
    if (bp.roofType === "hip" || bp.roofType === "gable") B.roofType = bp.roofType;
    if (B.trade === "roofing") {
      B.rateOverride = roofSatelliteStartRate(B.city, roofFinishOfJob(B).id);
      B.quotePrice = "";
    }
    /* The good mark travels with the top view photo onto the quote and work order. */
    if (B.sitePhotos && B.sitePhotos.top && typeof B.sitePhotos.top === "object") {
      const top = { ...B.sitePhotos.top, blueprint: bp, good: true, goodAt: (/* @__PURE__ */ new Date()).toISOString() };
      try {
        syncSitePhotoChange("top", top);
      } catch (err) {
        B.sitePhotos = { ...(B.sitePhotos || {}), top };
      }
    }
    const p2 = priceEstimate(B);
    let linkedWo = [];
    try { linkedWo = syncWorkOrderTakeoff(); } catch (err) {}
    try { remember2(); } catch (err) {}
    try {
      /* Rebuild the form, takeoff, materials and price from the approved blueprint. */
      rerender();
    } catch (err) {}
    toast("Blueprint is good", `Measurements and materials updated \xB7 ${numFmt(Math.round(p2.area || B.areaSqft))} sq ft \xB7 ${numFmt(p2.squares)} squares \xB7 ${numFmt(p2.units)} bundles${linkedWo.length ? ` \xB7 materials updated on ${linkedWo.map((w) => w.id).join(", ")}` : ""}`, "ok");
    return true;
  };
  var acceptEstimateTopView = (data, meta = {}) => {
    /* tb870: Use this photo only saves the top view. Measurements and materials
       change when Blueprint is good is pressed. */
    const top = { ...(meta || {}), data, at: meta.at || (/* @__PURE__ */ new Date()).toISOString(), good: Boolean(meta && meta.good) };
    const out = syncSitePhotoChange("top", top);
    rerender();
    const where = out.linked.length
      ? `It is on ${out.linked.length} work order${out.linked.length === 1 ? "" : "s"}${out.auctionLive ? " and the live auction portal" : ""}.`
      : "It will travel with the quote and work order when you save or send this estimate.";
    toast("Top view saved", `The roof camera picture is now the top view of the house on the estimate${out.saved ? " and quote" : ""}. ${where} Check the blueprint, then press Blueprint is good to update the measurements and materials.`, "ok");
  };
  var estimateRecord = (b, p) => ({
    id: nextStampId("EST", (get().roofing?.estimates || []).map((e) => e && e.id)),
    at: (/* @__PURE__ */ new Date()).toISOString(),
    mode: b.mode,
    trade: b.trade,
    customer: b.customer.trim(),
    customerEmail: String(b.customerEmail || "").trim(),
    address: b.address.trim(),
    city: b.city,
    title: b.title.trim() || `${TRADES[b.trade].label} \u2014 ${b.customer.trim() || "Customer"}`,
    product: b.product,
    packageTier: p.packageTier || "better",
    packageCustom: Boolean(normalizePackagePlan(b.packagePlan)),
    packagePlan: normalizePackagePlan(b.packagePlan),
    finish: b.trade === "roofing" ? roofFinishOfJob(b).id : "",
    finishName: b.trade === "roofing" ? roofFinishOfJob(b).label : "",
    colour: b.colour || defaultColour(b.trade, b.product),
    areaSqft: num2(b.areaSqft, 2e3),
    pitch: num2(b.pitch, 6),
    roofType: b.roofType,
    style: b.style,
    notes: b.notes,
    photos: (b.photos || []).map((ph) => ({ name: ph.name, data: ph.data })),
    roofSnaps: Array.isArray(b.roofSnaps) ? b.roofSnaps.slice(-8) : [],
    lineEdits: b.lineEdits,
    lineChoice: b.lineChoice || {},
    customLines: b.customLines || [],
    equipment: b.equipment || [],
    roofPanels: b.roofPanels || [],
    roofRuns: b.roofRuns || {},
    sitePhotos: b.sitePhotos || {},
    roofLookup: b.roofLookup || null,
    roofOutline: b.roofOutline || null,
    measure: b.measure || blankMeasure(),
    satellite: b.satellite || null,
    rate: p.rate,
    rateOverride: Number(b.rateOverride) > 0 ? round2(num2(b.rateOverride, 0)) : "",
    units: p.units,
    unitsLabel: p.unitsLabel,
    squares: p.squares,
    wastePct: p.wastePct,
    estimate: p.estimate,
    quotePrice: p.priceOverridden ? p.estimate : "",
    labourOverride: b.labourOverride === "" || b.labourOverride == null ? "" : round2(num2(b.labourOverride, 0)),
    salesRep: currentPersona()?.name || "",
    createdBy: currentPersona()?.name || "Estimate portal",
    materialsTotal: round2(p.materialsTotal + customTotal(p.customLines)),
    status: "estimate",
    woId: "",
    requestId: b.requestId || "",
    sentAt: b.sentAt || "",
    sentTo: b.sentTo || "",
    studio3d: b.studio3d || null
  });
  var saveEstimate = () => {
    const b = B;
    if (!b.customer.trim()) {
      toast("Customer required", "Add the customer or builder name before saving.", "warn");
      return null;
    }
    if (!b.address.trim()) {
      toast("Address required", "Every estimate needs the property address.", "warn");
      return null;
    }
    const p = priceEstimate(b);
    if (!(p.estimate > 0)) {
      toast("Nothing to price", "Enter the measured area and product first.", "warn");
      return null;
    }
    const s2 = get();
    const cust = (s2.customers || []).find((c) => String(c.email || "").toLowerCase() === String(b.customerEmail || "").toLowerCase() && String(b.customerEmail || "").trim()) || (s2.customers || []).find((c) => String(c.name || "").toLowerCase() === String(b.customer || "").toLowerCase());
    if (cust && !String(cust.address || "").trim()) cust.address = b.address.trim();
    s2.roofing.estimates = s2.roofing.estimates || [];
    const existing = b.savedId ? s2.roofing.estimates.find((e) => e.id === b.savedId) : null;
    const rec2 = estimateRecord(b, p);
    if (existing) {
      /* The sale belongs to whoever wrote it, not to whoever last opened the file, and
         a signed price cannot move under the customer's signature. */
      const keepRep = existing.salesRep || existing.createdBy || "";
      const keepCreated = existing.createdBy || "";
      if (existing.signedAt && Math.abs((Number(existing.estimate) || 0) - (Number(rec2.estimate) || 0)) > 0.005) {
        if (get().role !== "admin") {
          toast("Quote already signed", `${existing.signedBy || "The customer"} accepted ${existing.quoteId || existing.id} at ${money(existing.estimate)}. Send a revised quote or raise a change order instead.`, "warn");
          return null;
        }
        Object.assign(existing, { signedAt: "", signedBy: "", signature: "", signedEmail: "" });
        addAudit({ action: "Signed quote reopened", subject: existing.id, outcome: `Price changed from ${money(existing.estimate)} to ${money(rec2.estimate)}; the customer signs again` });
      }
      Object.assign(existing, rec2, {
        id: existing.id,
        studio3d: rec2.studio3d || existing.studio3d || null,
        woId: existing.woId,
        signedAt: existing.signedAt || "",
        signedBy: existing.signedBy || "",
        signature: existing.signature || "",
        signedEmail: existing.signedEmail || "",
        status: existing.woId ? "work_order" : existing.signedAt ? "signed" : existing.sentAt || b.sentAt ? "sent" : "estimate"
      });
      existing.salesRep = keepRep || existing.salesRep;
      existing.createdBy = keepCreated || existing.createdBy;
      /* One number everywhere: the numbered quote the office sent and the draft job it
         opened follow the estimate the customer is looking at. */
      const linkedQuote = (s2.roofing.quotes || []).find((q) => q.estimateId === existing.id);
      if (linkedQuote) {
        const fees2 = quoteFeesFor(Number(existing.materialsTotal) || 0);
        const sub2 = round2((Number(existing.estimate) || 0) + fees2.fees);
        Object.assign(linkedQuote, { estimate: existing.estimate, procurement: fees2.procurement, officeFee: fees2.office, subtotal: sub2, gst: round2(sub2 * 0.05), total: round2(sub2 + round2(sub2 * 0.05)), units: existing.units, areaSqft: existing.areaSqft });
      }
      const draftJob = existing.woId ? (s2.roofing.workOrders || []).find((w) => w.id === existing.woId) : null;
      if (draftJob && draftJob.status === "draft" && !draftJob.quoteAcceptedAt) {
        draftJob.estimate = existing.estimate;
        draftJob.areaSqft = existing.areaSqft;
        draftJob.units = existing.units;
        draftJob.rate = existing.rate;
        draftJob.product = existing.product;
        draftJob.finish = existing.finish;
        draftJob.finishName = existing.finishName;
        draftJob.packageTier = existing.packageTier;
        draftJob.packageCustom = existing.packageCustom;
        draftJob.packagePlan = existing.packagePlan;
        draftJob.sitePhotos = { ...(draftJob.sitePhotos || {}), ...(existing.sitePhotos || {}) };
        draftJob.measurePhotos = (existing.photos || []).map((ph) => ph.name);
        draftJob.estimatePhotos = (existing.photos || []).slice();
      }
      b.savedId = existing.id;
      try { syncWorkOrderTakeoff(); } catch (err) {}
      addAudit({ action: "Estimate updated", subject: existing.id, outcome: `${b.customer} \xB7 ${money(p.estimate)} \xB7 ${TRADES[b.trade].label}` });
      save();
      toast("Estimate updated", `${existing.id} \xB7 ${money(p.estimate)} \xB7 ${numFmt(p.units)} ${p.unitsLabel}`, "ok");
      return existing;
    }
    s2.roofing.estimates.unshift(rec2);
    b.savedId = rec2.id;
    addAudit({ action: "Estimate created", subject: rec2.id, outcome: `${b.customer} \xB7 ${money(p.estimate)} \xB7 ${TRADES[b.trade].label}` });
    save();
    toast("Estimate saved", `${rec2.id} \xB7 ${money(p.estimate)} \xB7 ${numFmt(p.units)} ${p.unitsLabel}`, "ok");
    return rec2;
  };
  var pad4 = (n4) => String(n4).padStart(4, "0");
  var issuedQuoteNos = /* @__PURE__ */ new Set();
  var nextQuoteNo = (list2 = []) => {
    const s2 = get();
    s2.roofing = s2.roofing || {};
    const stored = Array.isArray(s2.roofing.quotes) ? s2.roofing.quotes : [];
    const numbers = [...list2 || [], ...stored].map((q) => Number(String(q?.id || "").replace(/[^0-9]/g, ""))).filter((n5) => Number.isFinite(n5) && n5 > 0);
    const seq = Number(s2.roofing.quoteSeq) || 0;
    let n4 = Math.max(seq, ...numbers.length ? numbers : [0]) + 1;
    const taken = (value) => {
      const id = `Q-${pad4(value)}`;
      return issuedQuoteNos.has(id) || stored.some((q) => String(q?.id) === id) || (list2 || []).some((q) => String(q?.id) === id);
    };
    while (taken(n4)) n4 += 1;
    s2.roofing.quoteSeq = n4;
    issuedQuoteNos.add(`Q-${pad4(n4)}`);
    return `Q-${pad4(n4)}`;
  };
  /* The office keeps one quote per estimate. When another phone turned the
     same estimate into a quote first, the office refuses this phone's quote and
     answers with the quote it kept. This phone drops its own quote, takes the
     office's quote, puts the estimate's quote number back to the one the office
     kept, drops a draft work order it started for its own quote, and says so. */
  var applyQuoteLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    s2.roofing.quotes = Array.isArray(s2.roofing.quotes) ? s2.roofing.quotes : [];
    const quotes = s2.roofing.quotes;
    const jobs = Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    const estimates = Array.isArray(s2.roofing.estimates) ? s2.roofing.estimates : [];
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = quotes.findIndex((q) => q && String(q.id) === id);
      const mine = at >= 0 ? quotes[at] : null;
      if (at >= 0) quotes.splice(at, 1);
      const keep = one && one.quote && one.quote.id ? one.quote : null;
      /* A draft work order this phone started for its own refused quote goes
         with the quote: it points at a quote the office does not hold. */
      const mineJobId = mine && mine.workOrderId ? String(mine.workOrderId) : "";
      let droppedJob = "";
      if (mineJobId) {
        const jobAt = jobs.findIndex((w) => w && String(w.id) === mineJobId && w.status === "draft" && String(w.quoteId || "") === id);
        if (jobAt >= 0) {
          jobs.splice(jobAt, 1);
          droppedJob = mineJobId;
          if (typeof rowRemoved === "function") rowRemoved("workOrders", mineJobId);
        }
      }
      if (keep) {
        const keepId = String(keep.id);
        const at2 = quotes.findIndex((q) => q && String(q.id) === keepId);
        if (at2 >= 0) quotes[at2] = { ...keep };
        else quotes.unshift({ ...keep });
        /* The estimate points at the quote the office kept, not the refused one. */
        const est = estimates.find((e) => e && String(e.id) === String(keep.estimateId || (mine && mine.estimateId) || ""));
        if (est) {
          est.quoteId = keep.id;
          est.quotedAt = keep.sentAt || keep.createdAt || est.quotedAt || "";
          est.sentAt = keep.sentAt || est.sentAt || "";
          est.sentTo = keep.sentTo || keep.customerEmail || est.sentTo || "";
          if (!est.signedAt) est.status = "quoted";
          if (String(est.woId || "") === droppedJob) est.woId = keep.workOrderId ? String(keep.workOrderId) : "";
        }
      } else if (mine) {
        const est = estimates.find((e) => e && String(e.quoteId || "") === id);
        if (est) {
          est.quoteId = "";
          est.quotedAt = "";
          if (String(est.woId || "") === droppedJob) est.woId = "";
        }
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Quote sent on another phone", `Another phone turned ${drops.length === 1 ? "this estimate" : `${drops.length} of these estimates`} into a quote first. The office kept one quote, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one job per estimate, per quote request and per sale room.
     When another phone started the same job first, the office refuses this
     phone's job and answers with the job it kept. This phone drops its own job
     (or, when the refused job was a change to a job the office already had,
     puts the office's copy of that job back), takes the job the office kept,
     points the estimate, quote and request at it, and says so, so every phone
     and the office show one job. */
  var applyJobLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    s2.roofing.workOrders = Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    const jobs = s2.roofing.workOrders;
    const estimates = Array.isArray(s2.roofing.estimates) ? s2.roofing.estimates : [];
    const quotes = Array.isArray(s2.roofing.quotes) ? s2.roofing.quotes : [];
    const requests = Array.isArray(s2.roofing.quoteRequests) ? s2.roofing.quoteRequests : [];
    const findJob = (id) => jobs.findIndex((w) => w && String(w.id) === id);
    let shown = "";
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findJob(id);
      if (one && one.oldJob && one.oldJob.id) {
        if (at >= 0) jobs[at] = { ...one.oldJob };
        else jobs.unshift({ ...one.oldJob });
      } else if (at >= 0) {
        jobs.splice(at, 1);
      }
      if (typeof rowRemoved === "function") rowRemoved("workOrders", id);
      const keep = one && one.job && one.job.id ? one.job : null;
      const keepId = keep ? String(keep.id) : "";
      if (keep) {
        const at2 = findJob(keepId);
        if (at2 >= 0) jobs[at2] = { ...keep };
        else jobs.unshift({ ...keep });
      }
      /* The estimate, quote, request and sale room this phone pointed at its own
         job point at the job the office kept instead. */
      const estId = keep && keep.estimateId ? String(keep.estimateId) : "";
      estimates.forEach((e) => {
        if (!e) return;
        if (String(e.woId || "") === id || (estId && String(e.id) === estId)) e.woId = keepId;
      });
      quotes.forEach((q) => {
        if (!q) return;
        if (String(q.workOrderId || "") === id) q.workOrderId = keepId;
        else if (estId && String(q.estimateId || "") === estId) q.workOrderId = keepId;
      });
      requests.forEach((r) => {
        if (!r) return;
        if (String(r.woId || "") === id) r.woId = keepId;
        else if (keep && keep.requestId && String(r.id || "") === String(keep.requestId)) r.woId = keepId;
      });
      if (s2.saleRoom && String(s2.saleRoom.woId || "") === id) s2.saleRoom.woId = keepId;
      if (typeof location !== "undefined" && location.hash === "#/job/" + id) shown = keepId ? "#/job/" + keepId : "#/work-orders";
    });
    save();
    /* The office's sums are read again, so this phone counts the job once and
       shows the job the office kept. */
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (shown) {
      location.hash = shown;
    } else if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Work order started on another phone", `Another phone started ${drops.length === 1 ? "this work order" : `${drops.length} of these work orders`} first. The office kept one job, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one estimate per quote request. When another phone priced
     the same request first, the office refuses this phone's estimate and answers
     with the estimate it kept. This phone drops its own estimate (or, when the
     refused estimate was a change to an estimate the office already had, puts
     the office's copy back), drops any quote and draft job it made for its own
     refused estimate, takes the estimate the office kept, points the quote
     request at it, and says so, so every phone and the office show one estimate. */
  var applyEstimateLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    s2.roofing.estimates = Array.isArray(s2.roofing.estimates) ? s2.roofing.estimates : [];
    const estimates = s2.roofing.estimates;
    const quotes = Array.isArray(s2.roofing.quotes) ? s2.roofing.quotes : [];
    const jobs = Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    const requests = Array.isArray(s2.roofing.quoteRequests) ? s2.roofing.quoteRequests : [];
    const findEstimate = (id) => estimates.findIndex((e) => e && String(e.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      /* A refused change to an estimate the office already had leaves the
         office's own copy under the same number. A refused new estimate is
         dropped, and the estimate the office kept takes its place. */
      const mineNew = !(one && one.oldEstimate && one.oldEstimate.id);
      const keep = one && one.estimate && one.estimate.id ? one.estimate : null;
      const keepId = keep ? String(keep.id) : "";
      const onPageHere = typeof location !== "undefined" && location.hash === "#/estimator";
      const loadIntoBuilder = (rec2) => {
        const wantId = rec2 ? String(rec2.id || "") : (mineNew ? keepId : id);
        if (!B || String(B.savedId || "") !== id) return;
        if (rec2 && onPageHere) {
          B = { ...blankBuilder(), ...rec2,           photos: rec2.photos || [], roofSnaps: rec2.roofSnaps || [], lineEdits: rec2.lineEdits || {}, lineChoice: rec2.lineChoice || {}, customLines: rec2.customLines || [], equipment: rec2.equipment || [], savedId: wantId, mode: rec2.mode || B.mode || "deep" };
          if (B.trade === "roofing") { const fin = roofFinishOfJob(B); B.finish = fin.id; if (!roofFinishBrandList(fin.id).some((x) => x.value === B.product)) B.product = roofFinishDefaultBrand(fin.id); }
          if (typeof remember2 === "function") remember2();
        } else {
          B.savedId = wantId;
        }
      };
      const at = findEstimate(id);
      if (!mineNew) {
        if (at >= 0) estimates[at] = { ...one.oldEstimate };
        else estimates.unshift({ ...one.oldEstimate });
        if (typeof rowRemoved === "function") rowRemoved("roofingEstimates", id);
        loadIntoBuilder(one.oldEstimate);
        return;
      }
      if (at >= 0) estimates.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("roofingEstimates", id);
      /* A quote and a draft job this phone made for its own refused estimate go
         with the estimate: they point at an estimate the office does not hold. */
      for (let i = quotes.length - 1; i >= 0; i -= 1) {
        const q = quotes[i];
        if (q && String(q.estimateId || "") === id) {
          const qid = String(q.id || "");
          quotes.splice(i, 1);
          if (qid && typeof rowRemoved === "function") rowRemoved("roofingQuotes", qid);
        }
      }
      for (let i = jobs.length - 1; i >= 0; i -= 1) {
        const w = jobs[i];
        if (w && String(w.estimateId || "") === id && w.status === "draft" && !w.quoteAcceptedAt) {
          const wid = String(w.id || "");
          jobs.splice(i, 1);
          if (wid && typeof rowRemoved === "function") rowRemoved("workOrders", wid);
        }
      }
      if (keep) {
        const at2 = findEstimate(keepId);
        if (at2 >= 0) estimates[at2] = { ...keep };
        else estimates.unshift({ ...keep });
      }
      /* The quote request this phone pointed at its own estimate points at the
         estimate the office kept instead. */
      requests.forEach((r) => {
        if (!r) return;
        if (String(r.estimateId || "") === id) {
          r.estimateId = keepId;
          r.quoteNo = keep && keep.quoteId ? String(keep.quoteId) : "";
          r.woId = keep && keep.woId ? String(keep.woId) : "";
        }
      });
      /* The builder this phone saved from now holds the estimate the office
         kept, not the refused one. */
      loadIntoBuilder(keep);
    });
    save();
    /* The office's sums are read again, so this phone counts the estimate once
       and shows the estimate the office kept. */
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Estimate saved on another phone", `Another phone priced ${drops.length === 1 ? "this estimate" : `${drops.length} of these estimates`} first. The office kept one estimate, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var sendEstimate = () => {
    const guardPrice = priceEstimate(B);
    const guardLab = labourFor(guardPrice);
    const guardCustom = customTotal(guardPrice.customLines);
    const guardGross = round2(guardPrice.estimate - guardPrice.materialsTotal - guardCustom - guardLab);
    const guardMargin = guardPrice.estimate > 0 ? guardGross / guardPrice.estimate * 100 : 0;
    if (guardMargin < 10 && get().role !== "admin") {
      toast("Admin approval required", `This quote is at a ${guardMargin.toFixed(0)}% margin, below the 10% floor. An administrator must review and send it.`, "bad");
      return null;
    }
    const email = String(B.customerEmail || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast("Customer email required", "Add the email address the quote should go to.", "warn");
      document.querySelector('[data-est-field="customerEmail"]')?.focus();
      return null;
    }
    const rec2 = saveEstimate();
    if (!rec2) return null;
    const p = priceEstimate(B);
    const s2 = get();
    s2.roofing.quotes = s2.roofing.quotes || [];
    const at = (/* @__PURE__ */ new Date()).toISOString();
    let quote2 = s2.roofing.quotes.find((q) => q.estimateId === rec2.id);
    if (!quote2) {
      quote2 = { id: nextQuoteNo(s2.roofing.quotes), estimateId: rec2.id, createdAt: at };
      s2.roofing.quotes.unshift(quote2);
    }
    const quoteFees = quoteFeesFor(p.materialsTotal);
    const quoteSubtotal = round2(p.estimate + quoteFees.fees);
    const quoteGst = round2(quoteSubtotal * 0.05);
    Object.assign(quote2, {
      customer: rec2.customer,
      customerEmail: email,
      address: rec2.address,
      city: rec2.city,
      trade: rec2.trade,
      tradeLabel: p.tr.label,
      product: rec2.product,
      packageTier: packageTierKey(rec2.packageTier || p.packageTier),
      finish: rec2.trade === "roofing" ? roofFinishOfJob(rec2).id : "",
      finishName: rec2.trade === "roofing" ? roofFinishOfJob(rec2).label : "",
      colour: colourFor(rec2.trade, rec2.product, rec2.colour),
      style: rec2.style || "lap",
      areaSqft: rec2.areaSqft,
      units: p.units,
      unitsLabel: p.unitsLabel,
      estimate: p.estimate,
      procurement: quoteFees.procurement,
      officeFee: quoteFees.office,
      subtotal: quoteSubtotal,
      gst: quoteGst,
      total: round2(quoteSubtotal + quoteGst),
      notes: rec2.notes || "",
      sentAt: at,
      sentTo: email,
      status: quote2.status === "accepted" ? "accepted" : "sent"
    });
    rec2.quoteId = quote2.id;
    rec2.quotedAt = at;
    const w = createWorkOrder(rec2, { allowUnsigned: true });
    if (w) quote2.workOrderId = w.id;
    /* The email, the attached PDF and the stored quote all read the one finished
       document, so the customer is never shown two different totals. */
    const quoteDoc = quoteDocFromRecord(rec2, quote2);
    quote2.procurement = quoteDoc.procurement;
    quote2.officeFee = quoteDoc.officeFee;
    quote2.subtotal = round2(quoteDoc.price + quoteDoc.procurement + quoteDoc.officeFee);
    quote2.gst = quoteDoc.gst;
    quote2.total = quoteDoc.total;
    if (rec2.requestId) {
      const req = (s2.roofing.quoteRequests || []).find((x) => x.id === rec2.requestId);
      if (req) {
        req.status = "Contacted";
        req.estimateId = rec2.id;
        req.quoteNo = quote2.id;
        if (w) req.woId = w.id;
      }
    }
    const photos = (rec2.photos || []).map((ph) => ({ name: ph.name, data: ph.data }));
    const body = [
      `Hello ${rec2.customer || "there"},`,
      "",
      `Your ${p.tr.label.toLowerCase()} quote ${quote2.id} for ${rec2.address}, ${rec2.city} is ready.`,
      "",
      `Scope: ${numFmt(p.area)} ${p.tr.measuredLabel.toLowerCase()} \xB7 ${numFmt(p.units)} ${p.unitsLabel}`,
      `Price: ${money(quoteDoc.price)}`,
      `Materials procurement fee: ${money(quoteDoc.procurement)}`,
      `Office administration fee: ${money(quoteDoc.officeFee)}`,
      `GST: ${money(quoteDoc.gst)}`,
      `Full job cost to you: ${money(quoteDoc.total)} including GST`,
      "The full quote, with the scope and the price, is attached as a PDF.",
      w ? `Work order: ${w.id} has been started and is waiting in the work order portal.` : "",
      "",
      "Included in the price:",
      ...p.lines.slice(0, 10).map((l) => `\u2022 ${l.label} \u2014 ${numFmt(l.qty)} ${l.unit}`),
      ...(p.customLines || []).map((l) => `\u2022 ${l.label} \u2014 ${numFmt(l.qty)} ${l.unit}`),
      "",
      photos.length ? `${photos.length} site photo${photos.length === 1 ? "" : "s"} attached \u2014 open them with this email in your portal.` : "Your site photos are saved with this quote.",
      "Accept the quote in your customer portal or call the office with any questions.",
      "",
      "Tiger Striped",
      `${rec2.address}, ${rec2.city}, AB`
    ].filter((x) => x !== "").join("\n");
    const mail = {
      id: uid("MAIL"),
      key: `${rec2.id}|quote`,
      estimateId: rec2.id,
      quoteId: quote2.id,
      woId: w?.id || "",
      step: "quote",
      stepLabel: "Quote sent",
      to: email,
      customer: rec2.customer,
      subject: `Your Tiger Striped quote \u2014 ${rec2.title}`,
      body,
      at,
      by: "Estimate portal",
      simulated: true,
      photos
    };
    const attachments = quotePdfAttachment(quoteDocFromRecord(rec2, quote2));
    if (attachments) mail.attachmentName = attachments[0].filename;
    s2.roofing.emails = [mail, ...s2.roofing.emails || []];
    deliverRecordedEmail(mail, attachments);
    const saved = (s2.roofing.estimates || []).find((x) => x.id === rec2.id);
    if (saved) {
      saved.customerEmail = email;
      saved.sentAt = at;
      saved.sentTo = email;
      saved.quoteId = quote2.id;
      saved.quotedAt = at;
      saved.status = saved.signedAt ? "signed" : "quoted";
    }
    B.customerEmail = email;
    B.sentAt = at;
    B.sentTo = email;
    B.savedId = rec2.id;
    addAudit({ action: "Estimate turned into a customer quote", subject: quote2.id, outcome: `${rec2.id} \xB7 ${email} \xB7 ${money(p.estimate)} \xB7 ${w ? `work order ${w.id}` : "no work order"}` });
    save();
    remember2();
    toast("Quote sent & work order started", `${quote2.id} emailed to ${email}${w ? ` \xB7 draft ${w.id} is in the work order portal` : ""}.`, "ok");
    window.location.hash = "#/quote-portal";
    return mail;
  };
  var outlineFromLookup = (lookup) => {
    const chosen = (lookup?.options || []).find((o) => String(o.id) === String(lookup?.chosenId)) || lookup?.options?.[0];
    if (!chosen?.ring) return null;
    return {
      ring: chosen.ring.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })),
      lat: Number(chosen.lat),
      lon: Number(chosen.lon),
      estimated: chosen.estimated === true,
      footprintSqFt: chosen.footprintSqFt,
      planSqFt: chosen.planSqFt,
      roofSqFt: chosen.roofSqFt,
      squares: chosen.squares,
      pitch: chosen.pitch,
      pitchBasis: chosen.pitchBasis || "",
      pitchSource: chosen.pitchSource || "",
      roofType: chosen.roofType,
      overhangFt: chosen.overhangFt,
      source: chosen.source || "",
      roofEdge: chosen.roofEdge === true,
      ridgeLF: chosen.ridgeLF,
      hipLF: chosen.hipLF,
      valleyLF: chosen.valleyLF,
      eavesLF: chosen.eavesLF,
      rakesLF: chosen.rakesLF,
      typeLabel: chosen.typeLabel,
      addressLabel: chosen.addressLabel || "",
      /* A siding or solar measurement prices walls and array area, so its own
         figures travel with the outline instead of being dropped on the way. */
      perimeterFt: chosen.perimeterFt,
      wallSqFt: chosen.wallSqFt,
      wallHeightFt: chosen.wallHeightFt,
      solarShare: chosen.solarShare,
      trade: chosen.trade || lookup?.trade,
      measuredAt: (/* @__PURE__ */ new Date()).toISOString(),
      garage: lookup?.garage || chosen.garage || null
    };
  };
  var quoteRoofPlan = (b, p, wo = null) => {
    if ((p.trade || b.trade) !== "roofing") return null;
    /* The blueprint saved with the satellite top view is a real measured outline too,
       so a quote built from the roof camera alone still carries the drawings. */
    const topBp = (b.sitePhotos?.top && typeof b.sitePhotos.top === "object" ? b.sitePhotos.top.blueprint : null)
      || (wo?.sitePhotos?.top && typeof wo.sitePhotos.top === "object" ? wo.sitePhotos.top.blueprint : null);
    const outline = wo?.roofOutline || b.roofOutline || (topBp && Array.isArray(topBp.ring) && topBp.ring.length >= 3 ? topBp : null) || outlineFromLookup(b.roofLookup) || null;
    const area = Number(p.area || b.areaSqft || wo?.areaSqft || outline?.roofSqFt || 0);
    if (!area) return null;
    const measuredAt = outline?.measuredAt || "";
    let measuredText = "";
    if (measuredAt) {
      const d = new Date(measuredAt);
      if (Number.isFinite(d.getTime())) {
        measuredText = `Measured ${d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Edmonton" })}`;
      }
    }
    return {
      ring: Array.isArray(outline?.ring) ? outline.ring.map((pt) => ({ lat: Number(pt.lat), lon: Number(pt.lon) })) : [],
      roofSqFt: Math.round(area),
      footprintSqFt: Number(outline?.footprintSqFt || 0),
      squares: Math.round(area / 100 * 10) / 10,
      pitch: Number(wo?.pitch || b.pitch || outline?.pitch || 6),
      typeLabel: outline?.typeLabel || "",
      addressLabel: outline?.addressLabel || String(b.address || "").trim() || String(wo?.address || "").trim(),
      measuredText,
      estimated: outline?.estimated === true,
      /* Hips and ridge in lineal feet come off the measured outline first, then the quote's
         own takeoff, so the plan, the scope lines and the material order agree. */
      roofType: outline?.roofType || wo?.roofType || b.roofType || "gable",
      overhangFt: Number.isFinite(Number(outline?.overhangFt)) ? Number(outline.overhangFt) : 1.5,
      planSqFt: Number(outline?.planSqFt || 0),
      garage: outline?.garage && Array.isArray(outline.garage.ring) && outline.garage.ring.length >= 3 ? outline.garage : null,
      ridgeLF: garageRunOf(outline?.garage, "ridgeLF") + Number(outline?.ridgeLF || p.roof?.ridgeLF || wo?.roof?.ridgeLF || wo?.runs?.ridgeLF || 0),
      hipLF: garageRunOf(outline?.garage, "hipLF") + Number(outline?.hipLF || p.roof?.hipLF || wo?.roof?.hipLF || wo?.runs?.hipLF || 0),
      eavesLF: garageRunOf(outline?.garage, "eavesLF") + Number(outline?.eavesLF || p.roof?.eavesLF || wo?.roof?.eavesLF || wo?.runs?.eavesLF || 0),
      rakesLF: garageRunOf(outline?.garage, "rakesLF") + Number(outline?.rakesLF || p.roof?.rakesLF || wo?.roof?.rakesLF || wo?.runs?.rakesLF || 0),
      valleyLF: garageRunOf(outline?.garage, "valleyLF") + Number(outline?.valleyLF || p.roof?.valleyLF || wo?.roof?.valleyLF || wo?.runs?.valleyLF || 0)
    };
  };
  /* The customer 3D Studio receives a finished model and plan on the quote, so the
     customer can turn the house and open the roof pictures without an editor. */
  var studio3dPlanFor = (est, p, wo = null) => {
    const base = quoteRoofPlan(est, p, wo);
    if (base && Array.isArray(base.ring) && base.ring.length >= 3) return base;
    const area = Math.max(400, Math.round(Number(p?.area || est?.areaSqft || base?.roofSqFt || 1500)));
    const pitch = Math.max(2, Math.min(24, Math.round((Number(est?.pitch || base?.pitch || 6)) * 10) / 10));
    const footprint = area / Math.hypot(1, pitch / 12);
    const width = Math.sqrt(footprint * 1.55);
    const depth = footprint / Math.max(1, width);
    const lat = 53.5461;
    const lon = -113.4938;
    const dLat = depth / 2 / 110574;
    const dLon = width / 2 / (111320 * Math.cos(lat * Math.PI / 180));
    const roofType = String(base?.roofType || est?.roofType || "gable").toLowerCase() === "gable" ? "gable" : "hip";
    return {
      ...(base || {}),
      ring: [
        { lat: lat + dLat, lon: lon - dLon },
        { lat: lat + dLat, lon: lon + dLon },
        { lat: lat - dLat, lon: lon + dLon },
        { lat: lat - dLat, lon: lon - dLon }
      ],
      estimated: true,
      roofSqFt: area,
      footprintSqFt: Math.round(footprint),
      planSqFt: Math.round(footprint),
      squares: Math.round(area / 100 * 10) / 10,
      pitch,
      roofType,
      overhangFt: Number.isFinite(Number(base?.overhangFt)) ? Number(base.overhangFt) : 1.5,
      typeLabel: base?.typeLabel || `${roofType === "gable" ? "Gable" : "Hip"} roof · from the quoted area`,
      addressLabel: base?.addressLabel || est?.address || "",
      garage: null
    };
  };
  var studio3dDesignFor = (est, p, wo = null) => {
    if (typeof r3DefaultDesign !== "function" || typeof r3NormDesign !== "function" || typeof r3CellKey !== "function") return null;
    const base = r3DefaultDesign("hip-ranch");
    const area = Math.max(400, Number(p?.area || est?.areaSqft || 1500));
    const pitch = Math.max(2, Math.min(16, Number(est?.pitch || wo?.pitch || 6)));
    const footprint = area / Math.hypot(1, pitch / 12);
    const cols = Math.max(3, Math.min(12, Math.round(Math.sqrt(footprint * 1.55) / 4)));
    const rows = Math.max(2, Math.min(8, Math.round(Math.sqrt(footprint / 1.55) / 4)));
    const cell = Math.max(2, Math.min(4.5, Math.sqrt(footprint / (cols * rows))));
    const c0 = Math.floor((R3_GRID_COLS - cols) / 2);
    const r0 = Math.floor((R3_GRID_ROWS - rows) / 2);
    const cells = [];
    for (let c = c0; c < c0 + cols; c += 1) {
      for (let r = r0; r < r0 + rows; r += 1) cells.push(r3CellKey(c, r));
    }
    const form = String(est?.roofType || wo?.roofType || "gable").toLowerCase() === "gable" ? "gable" : "hip";
    const finishId = String(est?.finish || p?.finish || "charcoal");
    const material = R3_MATERIALS.some((m) => m.id === finishId) ? finishId : "charcoal";
    return r3NormDesign({
      ...base,
      id: `R3D-${String(est?.id || "home").replace(/[^a-z0-9]/gi, "")}-${Date.now().toString(36)}`,
      name: `${est?.address || "Your home"} · 3D`,
      preset: "custom",
      cells,
      cell,
      form,
      twoPitch: false,
      pitch,
      overhang: 1.5,
      material,
      mood: "day"
    });
  };
  var studio3dPackageFor = (est, p = null, wo = null) => {
    const price = p || priceEstimate({ ...blankBuilder(), ...est, photos: Array.isArray(est.photos) ? est.photos : [], lineEdits: est.lineEdits || {}, lineChoice: est.lineChoice || {}, customLines: est.customLines || [] });
    const role = get().role;
    const who = currentPersona()?.name || (role === "admin" ? "Administrator" : "Sales associate");
    return {
      sentAt: (/* @__PURE__ */ new Date()).toISOString(),
      sentBy: who,
      sentByRole: role,
      sentTo: String(est.customerEmail || "").trim(),
      quoteId: est.quoteId || est.id,
      product: est.product || "",
      finishName: price?.finishName || est.finishName || "",
      packageTier: price?.packageTier || est.packageTier || "better",
      areaSqft: Number(price?.area || est.areaSqft) || 0,
      pitch: Number(est.pitch || wo?.pitch) || 6,
      roofType: est.roofType || wo?.roofType || "gable",
      plan: studio3dPlanFor(est, price, wo),
      design: studio3dDesignFor(est, price, wo)
    };
  };
  var sendStudio3dForEstimate = (rec, p = null) => {
    if (!rec) return null;
    if (!["sales", "admin"].includes(get().role)) {
      toast("Office only", "Only a sales associate or administrator can send a 3D model to a customer.", "warn");
      return null;
    }
    const email = String(rec.customerEmail || "").trim();
    if (!email) {
      toast("Customer email required", "Add the customer's email so the 3D Studio lands in their portal.", "warn");
      return null;
    }
    const wo = rec.woId ? workOrderById(rec.woId) : null;
    const pkg = studio3dPackageFor(rec, p, wo);
    rec.studio3d = pkg;
    addAlert({ tone: "viking", title: "Your 3D Studio is ready", body: `${pkg.sentBy} at Tiger Striped sent a 3D model of ${rec.address}${rec.city ? `, ${rec.city}` : ""} for quote ${rec.quoteId || rec.id}. Turn the house, look at the roof and open the pictures in your 3D Studio.`, icon: "roof", link: "#/customer-3d", roles: ["customer"], customerEmail: email, kind: "studio-3d" });
    addAudit({ action: "3D Studio sent", subject: rec.quoteId || rec.id, outcome: `${rec.customer || "Customer"} · ${rec.address || ""} · ${pkg.sentBy}` });
    save();
    return pkg;
  };
  var createWorkOrder = (rec2, { allowUnsigned = false } = {}) => {
    if (!rec2) return null;
    if (rec2.woId) {
      const existing = workOrderById(rec2.woId);
      if (existing) return existing;
    }
    if (!rec2.signedAt && !allowUnsigned) return null;
    const b = {
      ...blankBuilder(),
      ...rec2,
      customer: rec2.customer,
      address: rec2.address,
      lineEdits: rec2.lineEdits || {},
      colour: rec2.colour,
      lineChoice: rec2.lineChoice || {},
      customLines: rec2.customLines || [],
      equipment: rec2.equipment || [],
      photos: rec2.photos || []
    };
    const p = priceEstimate(b);
    const t = TRADES[rec2.trade];
    const typedLabour = b.labourOverride === "" || b.labourOverride == null ? NaN : Number(b.labourOverride);
    const perUnit = Number.isFinite(typedLabour) && typedLabour >= 0 ? round2(typedLabour / Math.max(1, p.units)) : labourPerUnit(p);
    const id = nextWoId();
    const s2 = get();
    const custom = customTotal(rec2.customLines || []);
    const w = {
      id,
      estimateId: rec2.id,
      quoteId: rec2.quoteId || "",
      quoteNo: rec2.quoteId || "",
      quoteStartedAt: rec2.quotedAt || "",
      quoteAcceptedAt: rec2.signedAt || "",
      quoteAcceptedBy: rec2.signedBy || "",
      trade: rec2.trade,
      title: rec2.title,
      address: rec2.address,
      city: rec2.city,
      postal: "\u2014",
      customer: rec2.customer,
      customerEmail: rec2.customerEmail || "",
      customerId: rec2.customerId || "",
      product: rec2.product,
      packageTier: rec2.packageTier || p.packageTier || "better",
      packageCustom: Boolean(normalizePackagePlan(rec2.packagePlan)),
      packagePlan: normalizePackagePlan(rec2.packagePlan),
      finish: rec2.trade === "roofing" ? roofFinishOfJob(rec2).id : "",
      finishName: rec2.trade === "roofing" ? roofFinishOfJob(rec2).label : "",
      colour: colourFor(rec2.trade, rec2.product, rec2.colour),
      style: rec2.style || "lap",
      bundles: p.units,
      sitePhotos: rec2.sitePhotos || { street: null, top: null },
      pitch: num2(rec2.pitch, 6),
      measurePhotos: (rec2.photos || []).map((ph) => ph.name),
      estimatePhotos: (rec2.photos || []).slice(),
      estimate: p.estimate,
      materialsTotal: round2(Number(rec2.materialsTotal) || Number(p.materialsTotal) || 0),
      /* The office typed this price on the estimate, so the job inherits it as their
         figure: later repricing paths must treat it as the quote, not the takeoff. */
      quoteTyped: Boolean(Number(rec2.quotePrice) > 0 && Math.abs(Number(rec2.quotePrice) - Number(p.calculated)) > 5e-3),
      rate: p.rate,
      matQty: p.matQty,
      matCost: Object.fromEntries(p.lines.map((l) => [l.id, l.cost])),
      lineChoice: rec2.lineChoice || {},
      /* The brand or line picked on the quote is what the work order, its PDF and
         the purchase orders have to name, not the catalogue default. */
      matChoice: rec2.lineChoice || {},
      customLines: rec2.customLines || [],
      equipment: rec2.equipment || [],
      roofPanels: rec2.roofPanels || [],
      roofOutline: outlineFromLookup(rec2.roofLookup) || rec2.roofOutline || null,
      roofLookup: rec2.roofLookup || null,
      satellite: rec2.satellite || null,
      measure: rec2.measure || blankMeasure(),
      roof: p.roof || null,
      runs: p.runs || {},
      areaSqft: p.area || num2(rec2.areaSqft, 0),
      roofType: rec2.roofType,
      squares: p.squares,
      wastePct: p.wastePct,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      createdBy: rec2.createdBy || rec2.salesRep || "Estimate portal",
      salesRep: rec2.salesRep || rec2.createdBy || "",
      soldBy: rec2.salesRep || rec2.createdBy || "",
      estimateSignedAt: rec2.signedAt,
      estimateSignedBy: rec2.signedBy || "",
      estimateSignature: rec2.signature || "",
      status: "draft",
      installed: {},
      crewSize: 0,
      notes: [rec2.notes, rec2.trade === "roofing" ? `Finish: ${roofFinishOfJob(rec2).label}` : "", `Colour: ${colourFor(rec2.trade, rec2.product, rec2.colour)}`, custom ? `Extra lines: ${(rec2.customLines || []).map((l) => `${l.label} \xD7 ${l.qty} @ ${money(l.cost)}`).join("; ")}` : "", (rec2.equipment || []).length ? `Equipment: ${rec2.equipment.join(", ")}` : ""].filter(Boolean).join(" \xB7 ") || `Draft work order started from quote ${rec2.quoteId || rec2.id}.`,
      auction: {
        status: "draft",
        pricingUnit: "bundle",
        listedPerBundle: auctionStartPrice(perUnit, rec2.trade),
        reservePerBundle: auctionReservePrice(perUnit, rec2.trade, id),
        bidFee: s2.roofing.bidFee,
        hold: null,
        postedAt: null,
        endsAt: null,
        bids: [],
        winnerId: null,
        awardedAt: null
      }
    };
    lockJobCounts(w);
    s2.roofing.workOrders.unshift(w);
    const saved = (s2.roofing.estimates || []).find((e) => e.id === rec2.id);
    if (saved) {
      saved.woId = id;
      saved.status = saved.signedAt ? "signed" : "quoted";
    }
    const quote2 = (s2.roofing.quotes || []).find((q) => q.estimateId === rec2.id);
    if (quote2) {
      quote2.workOrderId = id;
      if (quote2.status !== "accepted") quote2.status = "started";
    }
    addAudit({ action: "Quote turned into a draft work order", subject: id, outcome: `${rec2.quoteId || rec2.id} \xB7 ${rec2.customer} \xB7 ${t.label} \xB7 ${money(p.estimate)}` });
    save();
    toast("Draft work order started", `${id} from ${rec2.quoteId || rec2.id} \xB7 ${money(p.estimate)} \u2014 post it to the auction from Work orders.`, "ok");
    return w;
  };
  var compressPhoto2 = (file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1e3;
        const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.width || max) * scale));
        canvas.height = Math.max(1, Math.round((img.height || max) * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let data = canvas.toDataURL("image/jpeg", 0.62);
        if (data.length > MAX_PHOTO_BYTES * 1.4) data = canvas.toDataURL("image/jpeg", 0.45);
        resolve({ name: file.name || "site photo", data });
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result || "");
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
  var onPage = () => Boolean(document.querySelector("[data-est-portal]"));
  var applySatelliteMeasure = (measurement, result, trade, opts = {}) => {
    const id = trade || B.trade;
    /* A new house was measured, so a garage from the last one goes with it. */
    B.garage = null;
    B.roofLookup = { place: result?.place, chosenId: measurement.id, options: result?.options || B.roofLookup?.options || [], pitch: measurement.pitch, trade: id, wallHeightFt: measurement.wallHeightFt };
    B.satellite = {
      perimeterFt: measurement.perimeterFt,
      wallSqFt: measurement.wallSqFt,
      wallHeightFt: measurement.wallHeightFt,
      roofSqFt: measurement.roofSqFt,
      footprintSqFt: measurement.footprintSqFt,
      pitch: measurement.pitch,
      pitchBasis: measurement.pitchBasis || "",
      pitchSource: measurement.pitchSource || "",
      overhangFt: measurement.overhangFt,
      typeLabel: measurement.typeLabel,
      at: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (id === "roofing") {
      B.roofPanels = [panelFromLookup(measurement)];
      B.pitch = measurement.pitch;
      B.roofRuns = autoRuns(B.roofPanels);
      B.areaSqft = Math.max(50, Math.round(panelsTotal(B.roofPanels)));
      if (!opts.keepRate) {
        B.rateOverride = roofSatelliteStartRate(B.city, roofFinishOfJob(B).id);
        B.quotePrice = "";
      }
      return;
    }
    B.pitch = measurement.pitch;
    B.areaSqft = areaFromMeasurement(measurement, id, B.wallHeightFt, B.solarShare);
  };
  var satelliteToast = (measurement, trade) => {
    if (trade === "siding") {
      return { title: "Siding measured from the satellite", sub: `${measurement.typeLabel} picked \xB7 ${numFmt(measurement.wallSqFt)} sq ft of wall \xB7 ${numFmt(measurement.perimeterFt)} ft around the building at ${measurement.wallHeightFt} ft high` };
    }
    if (trade === "solar") {
      const share2 = Number(B.solarShare) || 0.5;
      const array = Math.round((Number(measurement.roofSqFt) || 0) * share2);
      const shareText = share2 >= 0.999 ? "the whole roof" : share2 >= 0.45 ? "half the roof, one plane" : "a quarter of the roof, one hip plane";
      return { title: "Solar roof measured from the satellite", sub: `${measurement.typeLabel} picked \xB7 ${numFmt(measurement.roofSqFt)} sq ft of roof at ${measurement.pitch}/12 \xB7 ${shareText} = ${numFmt(array)} sq ft for the array, clear of vents, chimneys and shade` };
    }
    const pitchNote = measurement.pitchSource === "calgary-3d" ? " (measured from the City 3D roof model)" : "";
    return { title: "Roof measured from the satellite", sub: `${measurement.typeLabel} picked \xB7 ${numFmt(measurement.footprintSqFt)} sq ft footprint \xB7 ${numFmt(measurement.roofSqFt)} sq ft roof at ${measurement.pitch}/12${pitchNote}` };
  };
  var openRequestEstimate = (q) => {
    const trade = QUOTE_TRADE_IDS[q.trade] || "roofing";
    const product = trade === "roofing" ? defaultPackageProduct("roofing", "charcoal") : defaultPackageProduct(trade, "");
    const measured = SATELLITE_TRADES.includes(trade) && q.roofMeasure ? q.roofMeasure : null;
    const area = Number(q.areaSqft) || 0;
    B = {
      ...blankBuilder(),
      mode: "deep",
      trade,
      customer: q.name || "Customer",
      customerEmail: q.email || "",
      address: q.address || estimateCustomerAddress(q.name, q.email)?.address || "",
      city: CITY_LIST.includes(q.city) ? q.city : CITY_LIST.includes(estimateCustomerAddress(q.name, q.email)?.city) ? estimateCustomerAddress(q.name, q.email).city : "Calgary",
      postal: estimateCustomerAddress(q.name, q.email)?.postal || "",
      title: `${TRADES[trade]?.label || "Work"} \u2014 ${q.name || "Customer"}`,
      product,
      colour: defaultColour(trade, product),
      areaSqft: area >= 100 ? Math.min(area, 9e3) : 0,
      notes: q.description || "",
      requestId: q.id
    };
    if (measured) {
      B.wallHeightFt = Number(measured.wallHeightFt) || B.wallHeightFt;
      B.solarShare = Number(measured.solarShare) || B.solarShare || 0.5;
      B.satellite = measured;
      B.roofLookup = measured.lookup || null;
      B.pitch = Number(measured.pitch) || B.pitch;
      if (trade === "roofing") {
        B.roofPanels = measured.panels || [];
        B.roofRuns = measured.runs || autoRuns(B.roofPanels);
        B.areaSqft = Math.max(50, Math.round(panelsTotal(B.roofPanels)));
      } else {
        B.areaSqft = Math.max(50, Math.round(Number(measured.areaSqft) || 0));
      }
    }
    remember2();
    if (location.hash === "#/estimator") window.dispatchEvent(new HashChangeEvent("hashchange"));
    else window.location.hash = "#/estimator";
  };
  document.addEventListener("click", async (e) => {
    const openQuoteEstimate = e.target.closest("[data-quote-open-estimate]");
    if (openQuoteEstimate) {
      const rec2 = (get().roofing.estimates || []).find((x) => x.id === openQuoteEstimate.getAttribute("data-quote-open-estimate"));
      if (!rec2) return toast("Estimate not found", "That estimate is no longer on file.", "warn");
      B = { ...blankBuilder(), ...rec2,           photos: rec2.photos || [], roofSnaps: rec2.roofSnaps || [], lineEdits: rec2.lineEdits || {}, lineChoice: rec2.lineChoice || {}, customLines: rec2.customLines || [], equipment: rec2.equipment || [], savedId: rec2.id, mode: "deep" };
      if (B.trade === "roofing") { const fin = roofFinishOfJob(B); B.finish = fin.id; if (!roofFinishBrandList(fin.id).some((x) => x.value === B.product)) B.product = roofFinishDefaultBrand(fin.id); }
      remember2();
      if (location.hash === "#/estimator") window.dispatchEvent(new HashChangeEvent("hashchange"));
      else window.location.hash = "#/estimator";
      return;
    }
    const fromEstimate = e.target.closest("[data-wo-from-estimate]");
    if (fromEstimate) {
      const rec2 = (get().roofing.estimates || []).find((x) => x.id === fromEstimate.getAttribute("data-wo-from-estimate"));
      if (!rec2) return toast("Estimate not found", "That estimate is no longer on file.", "warn");
      if (!rec2.signedAt) return toast("Customer signature required", "The customer has not signed that estimate yet.", "warn");
      const w = createWorkOrder(rec2);
      if (w) window.location.hash = "#/job/" + w.id;
      return;
    }
    /* The customer can choose Good, Better or Best on the quote page. The choice
       updates the price and product on the quote, work order and unpaid invoice. */
    const quotePkgBtn = e.target.closest("[data-quote-package]");
    if (quotePkgBtn) {
      const id = quotePkgBtn.getAttribute("data-quote-id") || "";
      const tier = packageTierKey(quotePkgBtn.getAttribute("data-quote-package") || "");
      const s2 = get();
      const est2 = ["customer", "sales", "admin"].includes(s2.role)
        ? (s2.roofing?.estimates || []).find((x) => x && (String(x.id) === id || String(x.quoteId || "") === id))
        : null;
      if (est2) {
        if (est2.signedAt) return toast("Quote already accepted", "The package on an accepted quote cannot be changed. Contact the office for a change order.", "warn");
        const wo = (s2.roofing?.workOrders || []).find((w) => w && ((est2.woId && w.id === est2.woId) || (w.estimateId && w.estimateId === est2.id) || (est2.quoteId && w.quoteId === est2.quoteId))) || null;
        if (wo?.contract?.signedAt) return toast("Contract already signed", "The package on a signed contract cannot be changed. Contact the office for a change order.", "warn");
        const sv2 = quoteSavingsFor(est2);
        const fromLink2 = Number(est2.billPrice) > 0 && Number(est2.total) > 0;
        const pair2 = quoteFeePair({ materialsTotal: Number(est2.materialsTotal) || 0 }, sv2);
        const fees2 = fromLink2 ? round2(Number(est2.feesTotal) || 0) : round2(pair2.fees);
        const billBase2 = fromLink2 ? round2(Number(est2.billPrice)) : round2(sv2.price + fees2);
        const jobP2 = round2(Number(sv2.price) || Number(est2.estimate) || 0);
        const procF2 = est2.procurement != null ? round2(Number(est2.procurement) || 0) : round2(pair2.procurement);
        const offF2 = est2.officeFee != null ? round2(Number(est2.officeFee) || 0) : round2(Math.max(0, billBase2 - jobP2 - procF2));
        const pkgs2 = quotePackagesForEstimate(est2, jobP2, procF2, offF2);
        const chosen = pkgs2.find((pk) => pk.key === tier);
        if (!chosen) return toast("No packages to pick", "The office must finish the quote before a package can be chosen.", "warn");
        if (packageTierKey(est2.packageTier) === tier) return toast(`${chosen.label} package already picked`, `${chosen.productLabel} · ${money(chosen.total)} including GST.`, "info");
        const prevEst = { packageTier: est2.packageTier, estimate: est2.estimate, product: est2.product, quotePrice: est2.quotePrice };
        est2.packageTier = tier;
        est2.estimate = round2(Number(chosen.price) || 0);
        if (chosen.productLabel) est2.product = chosen.productLabel;
        if (Number(est2.quotePrice) > 0) est2.quotePrice = est2.estimate;
        const prevW = wo ? { packageTier: wo.packageTier, estimate: wo.estimate, product: wo.product } : null;
        if (wo) {
          wo.packageTier = tier;
          wo.estimate = est2.estimate;
          if (chosen.productLabel) wo.product = chosen.productLabel;
        }
        const inv = (s2.invoices || []).find((i) => i && wo && i.woId === wo.id && i.status !== "paid" && !i.paidAt) || null;
        const prevInv = inv ? { amount: inv.amount, gst: inv.gst, total: inv.total, procurement: inv.procurement, officeFee: inv.officeFee } : null;
        if (inv) {
          inv.amount = chosen.subtotal;
          inv.gst = chosen.gst;
          inv.total = chosen.total;
          inv.procurement = chosen.procurement;
          inv.officeFee = chosen.officeFee;
        }
        const quoteRec = (s2.roofing?.quotes || []).find((q) => q && q.estimateId === est2.id);
        const prevQ = quoteRec ? { estimate: quoteRec.estimate, packageTier: quoteRec.packageTier, product: quoteRec.product, subtotal: quoteRec.subtotal, gst: quoteRec.gst, total: quoteRec.total, procurement: quoteRec.procurement, officeFee: quoteRec.officeFee } : null;
        if (quoteRec) {
          quoteRec.estimate = est2.estimate;
          quoteRec.packageTier = tier;
          if (chosen.productLabel) quoteRec.product = chosen.productLabel;
          quoteRec.subtotal = chosen.subtotal;
          quoteRec.gst = chosen.gst;
          quoteRec.total = chosen.total;
          quoteRec.procurement = chosen.procurement;
          quoteRec.officeFee = chosen.officeFee;
        }
        addAudit({ action: s2.role === "customer" ? "Customer picked package" : "Package picked for customer", subject: wo?.id || est2.id, outcome: `${chosen.label} package · ${chosen.productLabel} · ${money(chosen.total)} incl GST` });
        if (!save()) {
          Object.assign(est2, prevEst);
          if (wo && prevW) Object.assign(wo, prevW);
          if (inv && prevInv) Object.assign(inv, prevInv);
          if (quoteRec && prevQ) Object.assign(quoteRec, prevQ);
          return toast("Browser storage is full", "Remove a saved file and try again.", "warn");
        }
        toast(`${chosen.label} package picked`, `${chosen.productLabel} · ${money(chosen.total)} including GST.`, "ok");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
      }
      const snap = shareCode.unpack(new URLSearchParams(location.search).get("q"));
      if (!snap || snap.v !== 1 || (String(snap.id || "") !== id && String(snap.quoteId || "") !== id)) {
        return toast("Quote link out of date", "Ask the Tiger Striped office to send the current quote.", "warn");
      }
      if (snap.signedAt || ((s2.quoteLinkSignatures || {})[snap.id] || {}).at) {
        return toast("Quote already accepted", "The package on an accepted quote cannot be changed. Contact the office for a change order.", "warn");
      }
      const jobP3 = round2(Number(snap.estimate) || 0);
      const procF3 = round2(Number(snap.procurement) || 0);
      const offF3 = round2(Number(snap.officeFee) || 0);
      const pkgs3 = quotePackagesForEstimate(snap, jobP3, procF3, offF3);
      const chosen3 = pkgs3.find((pk) => pk.key === tier);
      if (!chosen3) return;
      if (packageTierKey(snap.packageTier) === tier) return toast(`${chosen3.label} package already picked`, `${chosen3.productLabel} · ${money(chosen3.total)} including GST.`, "info");
      const nextSnap = {
        ...snap,
        packageTier: tier,
        product: chosen3.productLabel || chosen3.product || snap.product || "",
        estimate: round2(Number(chosen3.price) || 0),
        price: round2(Number(chosen3.price) || 0),
        procurement: procF3,
        officeFee: offF3,
        feesTotal: round2(procF3 + offF3),
        billPrice: chosen3.subtotal,
        gst: chosen3.gst,
        total: chosen3.total
      };
      const url = new URL(location.href);
      url.searchParams.set("q", shareCode.pack(nextSnap));
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      void recordLinkPackagePick(id, tier);
      toast(`${chosen3.label} package picked`, `${chosen3.productLabel} · ${money(chosen3.total)} including GST.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    /* The customer can accept the quote from the link the QR opens. The signature is
       written to the same record the customer portal uses, so the office, the work
       order and the audit trail all agree. */
    const acceptBtn = e.target.closest("[data-quote-accept]");
    if (acceptBtn) {
      const id = acceptBtn.getAttribute("data-quote-accept") || "";
      const s2 = get();
      const est2 = (s2.roofing?.estimates || []).find((x) => String(x.id) === id || String(x.quoteId || "") === id);
      const name = String(document.getElementById("qv-name")?.value || "").trim();
      const agree = Boolean(document.getElementById("qv-agree")?.checked);
      if (!agree) return toast("Agreement required", "Tick the box to accept the quote and its price.", "warn");
      if (name.length < 3) return toast("Enter your full legal name", "Type the name of the person accepting the quote.", "warn");
      /* Opened on a phone with no company file: keep the signature against the quote
         on that phone and let the customer email it to the office in one tap. */
      if (!est2) {
        const s3 = get();
        s3.quoteLinkSignatures = s3.quoteLinkSignatures || {};
        const at = (/* @__PURE__ */ new Date()).toISOString();
        s3.quoteLinkSignatures[id] = { name, at };
        save();
        toast("Quote signed", "Sending your acceptance to the office\u2026", "info");
        const sent = await recordLinkAcceptance(id, name);
        s3.quoteLinkSignatures[id] = { name, at, sent: Boolean(sent), sentAt: sent ? (/* @__PURE__ */ new Date()).toISOString() : "" };
        save();
        toast(sent ? "Quote accepted" : "Quote signed", sent ? "The office has your acceptance on file." : "Your acceptance is saved on this phone \u2014 email it to the office with the button on this page.", "ok");
        window.location.hash = `#/quote-view/${encodeURIComponent(id)}`;
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
      }
      if (est2.signedAt) return toast("Already accepted", `${est2.quoteId || est2.id} was accepted on ${fmtDate(est2.signedAt)}.`, "info");
      const signedAt = (/* @__PURE__ */ new Date()).toISOString();
      est2.signedAt = signedAt;
      est2.signedBy = name;
      est2.signature = name;
      est2.status = "signed";
      est2.signedVia = "quote link";
      const quote2 = (s2.roofing.quotes || []).find((q) => q.estimateId === est2.id);
      if (quote2) {
        quote2.status = "accepted";
        quote2.acceptedAt = signedAt;
        quote2.signedAt = signedAt;
        quote2.signedBy = name;
      }
      const wo = (s2.roofing.workOrders || []).find((w) => w.id === est2.woId);
      if (wo) {
        wo.quoteAcceptedAt = signedAt;
        wo.quoteAcceptedBy = name;
      }
      addAudit({ action: "Quote accepted from the quote link", subject: est2.quoteId || est2.id, outcome: `${name} \xB7 ${money(est2.estimate)} \xB7 ${est2.address}, ${est2.city}${est2.woId ? ` \xB7 work order ${est2.woId}` : ""}` });
      addAlert({ tone: "ok", title: "Quote accepted", body: `${name} accepted ${est2.quoteId || est2.id} for ${money(est2.estimate)} at ${est2.address}.`, icon: "file", link: `#/job/${est2.woId || ""}` });
      save();
      toast("Quote accepted", `${est2.quoteId || est2.id} \xB7 ${name} \xB7 the office has it on the record.`, "ok");
      window.location.hash = `#/quote-view/${encodeURIComponent(est2.id)}`;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      return;
    }
    const pdfBtn = e.target.closest("[data-quote-pdf],[data-quote-email],[data-quote-view]");
    if (pdfBtn) {
      const email = pdfBtn.hasAttribute("data-quote-email");
      const view2 = pdfBtn.hasAttribute("data-quote-view");
      const ref = (pdfBtn.getAttribute("data-quote-pdf") || pdfBtn.getAttribute("data-quote-email") || pdfBtn.getAttribute("data-quote-view") || "").trim();
      const s2 = get();
      let doc = null;
      if (ref) {
        const q = (s2.roofing.quotes || []).find((x) => x.id === ref);
        const est = q ? (s2.roofing.estimates || []).find((x) => x.id === q.estimateId) : (s2.roofing.estimates || []).find((x) => x.id === ref);
        const record = est || q;
        if (!record) return toast("Quote not found", "That quote is no longer on file.", "warn");
        doc = quoteDocFromRecord(record, q);
      } else {
        if (!B.customer.trim()) return toast("Customer required", "Add the customer or builder name before making the PDF.", "warn");
        doc = quoteDocFromBuilder(B, priceEstimate(B));
      }
      if (email && !doc.email) return toast("Customer email required", "Add the email address the quote should go to.", "warn");
      if (view2) return viewQuotePdf(doc);
      sendQuotePdf(doc, { email });
      return;
    }
    const requestBtn = e.target.closest("[data-qr-estimate]");
    if (requestBtn) {
      const requestId = requestBtn.getAttribute("data-qr-estimate");
      const q = (get().roofing.quoteRequests || []).find((x) => x.id === requestId);
      if (!q) return toast("Request not found", "That quote request is no longer on file.", "warn");
      openRequestEstimate(q);
      return;
    }
    if (!onPage()) return;
    const refreshBtn = e.target.closest("[data-est-ai-refresh]");
    if (refreshBtn) {
      applyEstimateMathEdit("AI math refreshed", "recalculated from current figures");
      return;
    }
    const editBtn = e.target.closest("[data-est-edit-figure],[data-est-edit-line],[data-est-edit-custom],[data-est-edit-package]");
    if (editBtn) {
      if (editBtn.hasAttribute("data-est-edit-line")) openFigureEditor("line", editBtn.getAttribute("data-est-edit-line"));
      else if (editBtn.hasAttribute("data-est-edit-custom")) openFigureEditor("custom", editBtn.getAttribute("data-est-edit-custom"));
      else if (editBtn.hasAttribute("data-est-edit-package")) openFigureEditor("quotePrice", editBtn.getAttribute("data-est-edit-package"));
      else openFigureEditor(editBtn.getAttribute("data-est-edit-figure"));
      return;
    }
    const el = e.target.closest("[data-est-mode],[data-est-new],[data-est-duplicate],[data-est-print],[data-est-print-order],[data-est-waste],[data-est-save],[data-est-to-wo],[data-est-add-line],[data-est-del-line],[data-est-equip-remove],[data-est-del-photo],[data-est-load],[data-est-wo],[data-est-delete],[data-est-jobber],[data-est-send],[data-est-share],[data-rp-add],[data-rp-remove],[data-rp-apply],[data-est-mp-apply],[data-est-quote-reset],[data-est-package],[data-est-package-toggle],[data-est-photo-remove],[data-sat-pick]");
    if (!el) return;
    if (el.hasAttribute("data-est-mp-apply")) {
      /* tb871: measurements and materials change only from the roof camera picture
         and the Blueprint is good button. */
      toast("Use the roof camera", "Take the top view picture with the roof camera, press Use this photo, then press Blueprint is good. Only that press updates the measurements and materials.", "warn");
      return;
    }
    if (el.hasAttribute("data-est-quote-reset")) {
      B.quotePrice = "";
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-package-toggle")) {
      if (B.packageCustom) {
        B.packageCustom = false;
        B.packagePlan = null;
      } else {
        const defaultPlan = quotePackagePlan(B.trade, B.finish);
        B.packageCustom = true;
        B.packagePlan = Object.fromEntries(defaultPlan.map((pk) => [pk.key, pk.product]));
        const current = defaultPlan.find((pk) => pk.key === B.packageTier) || defaultPlan[1];
        if (current && current.product) {
          B.product = current.product;
          B.colour = defaultColour(B.trade, B.product);
          B.lineEdits = {};
          B.lineChoice = {};
        }
      }
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-package")) {
      const key = el.getAttribute("data-est-package") || "better";
      const chosen = quotePackagePlan(B.trade, B.finish, B.packagePlan).find((x) => x.key === key);
      if (!chosen) return;
      B.packageTier = key;
      if (chosen.product) {
        B.product = chosen.product;
        B.colour = defaultColour(B.trade, B.product);
        B.lineEdits = {};
        B.lineChoice = {};
      }
      B.quotePrice = "";
      remember2();
      rerender();
      toast(`${chosen.label} package selected`, `${chosen.productLabel} is now the quoted product and price.`, "ok");
      return;
    }
    if (el.hasAttribute("data-tm-add")) {
      B.measure = B.measure || blankMeasure();
      B.measure.rows = [...B.measure.rows || [], newMeasureRow(B.trade)];
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-tm-oadd")) {
      B.measure = B.measure || blankMeasure();
      B.measure.openings = [...B.measure.openings || [], newOpeningRow()];
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-tm-remove")) {
      const id = el.getAttribute("data-tm-remove");
      B.measure = B.measure || blankMeasure();
      B.measure.rows = (B.measure.rows || []).filter((r) => r.id !== id);
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-tm-oremove")) {
      const id = el.getAttribute("data-tm-oremove");
      B.measure = B.measure || blankMeasure();
      B.measure.openings = (B.measure.openings || []).filter((o) => o.id !== id);
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-tm-apply")) {
      const value = measureValue(B.trade, B.measure || blankMeasure());
      if (!(value > 0)) return toast("Measure the job first", "Enter at least one measurement row.", "warn");
      B.areaSqft = Math.max(B.trade === "roofing" ? 50 : measureMinimum(B.trade), Math.round(value));
      remember2();
      rerender();
      toast("Measurement applied", `${numFmt(value)} ${measureUnit(B.trade)}`, "ok");
      return;
    }
    if (el.hasAttribute("data-sat-pick") && el.getAttribute("data-sat-scope") === "est") {
      const id = el.getAttribute("data-sat-pick");
      const option = (B.roofLookup?.options || []).find((o) => String(o.id) === id);
      if (!option) return toast("Building not found", "Measure again to refresh the buildings on this block.", "warn");
      applySatelliteMeasure(option, { place: B.roofLookup?.place, chosenId: option.id, options: B.roofLookup?.options || [] }, B.trade);
      remember2();
      rerender();
      const said = satelliteToast(option, B.trade);
      toast(said.title.replace(" from the satellite", " switched"), said.sub, "ok");
      return;
    }
    if (el.hasAttribute("data-rp-add")) {
      B.roofPanels = [...B.roofPanels || [], newRoofPanel(B.trade)];
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-rp-remove")) {
      const id = el.getAttribute("data-rp-remove");
      B.roofPanels = (B.roofPanels || []).filter((p) => p.id !== id);
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-rp-apply")) {
      const total = panelsTotal(B.roofPanels);
      if (!(total > 0)) return toast("Add a section first", "Enter at least one section in feet.", "warn");
      const roof = B.trade === "roofing";
      B.areaSqft = Math.max(50, Math.round(total));
      if (roof) {
        B.pitch = panelsPitch(B.roofPanels);
        B.roofRuns = readRoofRuns("est", B.roofPanels);
      }
      remember2();
      rerender();
      toast("Panel total applied", `${numFmt(total)} sq ft${roof ? ` \xB7 ${numFmt(total / 100)} squares` : ""}`, "ok");
      return;
    }
    if (el.hasAttribute("data-est-mode")) {
      B.mode = el.getAttribute("data-est-mode");
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-new")) {
      B = blankBuilder();
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-use-address")) {
      const rec = estimateCustomerAddress(B.customer, B.customerEmail);
      const saved = el.getAttribute("data-est-use-address") || rec?.address || "";
      B.address = saved;
      if (rec?.city) B.city = rec.city;
      if (rec?.postal) B.postal = rec.postal;
      ["address", "city", "postal"].forEach((f) => {
        const input = document.querySelector(`[data-est-field="${f}"]`);
        if (input) input.value = B[f] || "";
      });
      remember2();
      toast("Saved address used", `${saved} is now on this estimate.`, "ok");
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-send-3d")) {
      if (!["sales", "admin"].includes(get().role)) return toast("Office only", "Only a sales associate or administrator can send a 3D model to a customer.", "warn");
      if (!String(B.customerEmail || "").trim()) return toast("Customer email required", "Add the customer's email so the 3D Studio lands in their portal.", "warn");
      const rec = saveEstimate();
      if (!rec) return;
      const p = priceEstimate(B);
      const pkg = sendStudio3dForEstimate(rec, p);
      if (!pkg) { remember2(); rerender(); return; }
      B.studio3d = pkg;
      remember2();
      rerender();
      toast("3D sent to customer", `${rec.customer} can open it now in their 3D Studio \u2014 turn the house and see every side and the roof pictures.`, "ok");
      return;
    }
    if (el.hasAttribute("data-est-share")) {
      if (!B.savedId) return toast("Save the estimate first", "Then the share link has a quote to open.", "warn");
      const saved = (get().roofing?.estimates || []).find((e2) => e2.id === B.savedId);
      const snap = shareSnapshot(saved || { ...B, id: B.savedId });
      const link = `${location.origin}${location.pathname}?q=${shareCode.pack(snap)}#/quote-view/${encodeURIComponent(B.savedId)}`;
      const done = () => toast("Quote link copied", "Paste it into a text or email \u2014 the customer sees the quote without signing in.", "ok");
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(done).catch(() => toast("Copy failed", link, "warn"));
      else toast("Quote link", link, "info");
      return;
    }
    if (el.hasAttribute("data-est-waste")) {
      B.wastePct = clamp(num2(el.getAttribute("data-est-waste"), 5), 0, 40);
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-print-order")) {
      if (!B.address.trim()) return toast("Address required", "Every order list needs the property address.", "warn");
      const p = priceEstimate(B);
      const old = document.getElementById("estimate-print-sheet");
      if (old) old.remove();
      document.body.classList.remove("printing-estimate");
      const sheet = document.createElement("div");
      sheet.id = "estimate-print-sheet";
      sheet.className = "estimate-print-sheet order-list-sheet";
      sheet.innerHTML = orderListHtml(B, p);
      document.body.appendChild(sheet);
      document.body.classList.add("printing-estimate");
      const cleanup = () => {
        document.getElementById("estimate-print-sheet")?.remove();
        document.body.classList.remove("printing-estimate");
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      setTimeout(() => window.print(), 80);
      return;
    }
    if (el.hasAttribute("data-est-print")) {
      if (!B.customer.trim()) return toast("Customer required", "Add the customer or builder name before printing.", "warn");
      if (!B.address.trim()) return toast("Address required", "Every estimate needs the property address.", "warn");
      const p = priceEstimate(B);
      const old = document.getElementById("estimate-print-sheet");
      if (old) old.remove();
      document.body.classList.remove("printing-estimate");
      const sheet = document.createElement("div");
      sheet.id = "estimate-print-sheet";
      sheet.className = "estimate-print-sheet";
      sheet.innerHTML = estimatePrintHtml(B, p);
      document.body.appendChild(sheet);
      document.body.classList.add("printing-estimate");
      const cleanup = () => {
        document.getElementById("estimate-print-sheet")?.remove();
        document.body.classList.remove("printing-estimate");
      };
      window.addEventListener("afterprint", cleanup, { once: true });
      setTimeout(() => window.print(), 80);
      return;
    }
    if (el.hasAttribute("data-est-jobber")) {
      const p = priceEstimate(B);
      openJobber({
        kind: "estimate",
        title: B.title,
        customer: B.customer,
        address: B.address,
        city: B.city,
        tradeLabel: p.tr?.label || p.trade,
        areaSqft: p.area,
        pitch: B.pitch,
        squares: p.squares,
        units: p.units,
        unitLabel: p.unitsLabel,
        estimate: p.estimate,
        lines: p.lines
      });
      return;
    }
    if (el.hasAttribute("data-est-save")) {
      const rec2 = saveEstimate();
      if (rec2) rerender();
      return;
    }
    if (el.hasAttribute("data-est-send")) {
      sendEstimate();
      return;
    }
    if (el.hasAttribute("data-est-photo-remove")) {
      const kind = el.getAttribute("data-est-photo-remove");
      syncSitePhotoChange(kind, null);
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-to-wo")) {
      const rec2 = saveEstimate();
      if (!rec2) return;
      if (!rec2.signedAt) return toast("Customer signature required", "Send the estimate to the customer portal and wait for them to sign before creating a work order.", "warn");
      const w = createWorkOrder(rec2);
      if (w) {
        B = blankBuilder();
        remember2();
        window.location.hash = "#/job/" + w.id;
      }
      return;
    }
    if (el.hasAttribute("data-est-add-line")) {
      const label = String(document.getElementById("est-extra-label")?.value || "").trim();
      if (!label) {
        toast("Name the line", "Type what the extra material or charge is for.", "warn");
        return;
      }
      B.customLines = B.customLines || [];
      B.customLines.push({
        label,
        unit: String(document.getElementById("est-extra-unit")?.value || "each").trim() || "each",
        qty: num2(document.getElementById("est-extra-qty")?.value, 1),
        cost: num2(document.getElementById("est-extra-cost")?.value, 0)
      });
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-duplicate")) {
      const last = (get().roofing.estimates || []).slice().sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))[0];
      if (!last) return toast("Nothing to duplicate", "Save an estimate first, then copy it.", "info");
      B = {
        ...blankBuilder(),
        ...last,
        customer: last.customer || "",
        customerEmail: last.customerEmail || "",
        address: last.address || "",
        photos: (last.photos || []).slice(),
        roofSnaps: (last.roofSnaps || []).slice(),
        lineEdits: { ...last.lineEdits || {} },
        lineChoice: { ...last.lineChoice || {} },
        customLines: (last.customLines || []).map((x) => ({ ...x })),
        equipment: (last.equipment || []).slice(),
        roofPanels: (last.roofPanels || []).slice(),
        cameraKey: "",
        roofRuns: { ...last.roofRuns || {} },
        savedId: "",
        sentAt: "",
        sentTo: "",
        quoteId: "",
        quotedAt: "",
        signedAt: "",
        woId: "",
        mode: last.mode || "deep"
      };
      remember2();
      toast("Estimate copied", `${last.customer || last.id} \xB7 change the customer and address, then send.`, "ok");
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-del-line")) {
      const i = Number(el.getAttribute("data-est-del-line"));
      const removed = (B.customLines || [])[i];
      B.customLines = (B.customLines || []).filter((_, x) => x !== i);
      remember2();
      rerender();
      if (removed) toastUndo(`Removed ${removed.label}`, () => {
        B.customLines = B.customLines || [];
        B.customLines.splice(i, 0, removed);
        remember2();
        rerender();
      }, "The line is off the estimate until you undo.");
      return;
    }
    if (el.hasAttribute("data-est-equip-remove")) {
      const i = Number(el.getAttribute("data-est-equip-remove"));
      const removed = (B.equipment || [])[i];
      B.equipment = (B.equipment || []).filter((_, x) => x !== i);
      remember2();
      rerender();
      if (removed) toastUndo(`Removed ${removed}`, () => {
        B.equipment = B.equipment || [];
        B.equipment.splice(i, 0, removed);
        remember2();
        rerender();
      });
      return;
    }
    if (el.hasAttribute("data-est-del-photo")) {
      const i = Number(el.getAttribute("data-est-del-photo"));
      const removed = (B.photos || [])[i];
      B.photos = (B.photos || []).filter((_, x) => x !== i);
      remember2();
      rerender();
      if (removed) toastUndo("Photo removed", () => {
        B.photos = B.photos || [];
        B.photos.splice(i, 0, removed);
        remember2();
        rerender();
      });
      return;
    }
    if (el.hasAttribute("data-est-load")) {
      const rec2 = (get().roofing.estimates || []).find((x) => x.id === el.getAttribute("data-est-load"));
      if (!rec2) return;
      B = { ...blankBuilder(), ...rec2,           photos: rec2.photos || [], roofSnaps: rec2.roofSnaps || [], lineEdits: rec2.lineEdits || {}, lineChoice: rec2.lineChoice || {}, customLines: rec2.customLines || [], equipment: rec2.equipment || [], savedId: rec2.id, mode: "deep" };
      if (B.trade === "roofing") { const fin = roofFinishOfJob(B); B.finish = fin.id; if (!roofFinishBrandList(fin.id).some((x) => x.value === B.product)) B.product = roofFinishDefaultBrand(fin.id); }
      remember2();
      rerender();
      return;
    }
    if (el.hasAttribute("data-est-wo")) {
      const rec2 = (get().roofing.estimates || []).find((x) => x.id === el.getAttribute("data-est-wo"));
      if (!rec2) return;
      if (!rec2.signedAt) return toast("Customer signature required", "That estimate has not been signed by the customer yet.", "warn");
      const w = createWorkOrder(rec2);
      if (w) window.location.hash = "#/job/" + w.id;
      return;
    }
    if (el.hasAttribute("data-est-delete")) {
      const id = el.getAttribute("data-est-delete");
      const s2 = get();
      const index19 = (s2.roofing.estimates || []).findIndex((x) => x.id === id);
      const removed = index19 >= 0 ? s2.roofing.estimates[index19] : null;
      s2.roofing.estimates = (s2.roofing.estimates || []).filter((x) => x.id !== id);
      addAudit({ action: "Estimate deleted", subject: id, outcome: "Removed from the estimate portal" });
      save();
      if (B.savedId === id) B.savedId = "";
      remember2();
      if (removed) toastUndo(`${id} removed`, () => {
        const state2 = get();
        state2.roofing.estimates = state2.roofing.estimates || [];
        state2.roofing.estimates.splice(index19, 0, removed);
        addAudit({ action: "Estimate deletion undone", subject: id, outcome: "Restored from the undo window" });
        save();
        rerender();
      }, "Any work order already made from it stays.");
      rerender();
    }
  });
  var shareCode = {
    pack: (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    unpack: (str) => {
      if (!str) return null;
      try {
        const raw2 = atob(String(str).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(str).length / 4) * 4, "="));
        const obj = JSON.parse(decodeURIComponent(escape(raw2)));
        return obj && typeof obj === "object" ? obj : null;
      } catch {
        return null;
      }
    }
  };
  var shareSnapshot = (est) => {
    /* A phone opening the link has no company file to price from, so the money travels
       in the link: the same price, fees and GST total the emailed PDF shows. */
    const sv = quoteSavingsFor(est);
    const pair = quoteFeePair({ materialsTotal: Number(est.materialsTotal) || 0 }, sv);
    const fees = round2(pair.fees);
    const billPrice = round2((Number(sv.price) || 0) + fees);
    const billed = withGstTotals(billPrice);
    return {
      v: 1,
      id: est.id,
      quoteId: est.quoteId || "",
      customer: est.customer || "",
      address: est.address || "",
      city: est.city || "",
      trade: est.trade || "roofing",
      product: est.product || "",
      finish: est.finish || (est.trade === "roofing" && typeof roofFinishOfJob === "function" ? roofFinishOfJob(est).id : "charcoal"),
      packageTier: est.packageTier || "better",
      packagePlan: normalizePackagePlan(est.packagePlan),
      packageCustom: Boolean(normalizePackagePlan(est.packagePlan)),
      colour: est.colour || "",
      estimate: Number(est.estimate) || 0,
      price: round2(Number(sv.price) || 0),
      procurement: round2(pair.procurement),
      officeFee: round2(pair.officeFee),
      feesTotal: fees,
      billPrice,
      gst: billed.gst,
      total: billed.total,
      notes: est.notes || "",
      scope: Array.isArray(est.scope) ? est.scope : [],
      signedAt: est.signedAt || ""
    };
  };
  /* The link behind the QR code: it carries the quote itself, so a phone camera
     opens the quote and the signing box without a sign-in or an app install. */
  var quoteSignLink = (est) => {
    const id = String(est?.id || "");
    if (!id) return "";
    return `${location.origin}${location.pathname}?q=${shareCode.pack(shareSnapshot(est))}#/quote-view/${encodeURIComponent(id)}`;
  };
  /* A signature taken from a shared link is sent to the office straight away, so
     the acceptance is on the file before the customer puts the phone down. The
     phone still keeps its own copy, so the page reads as accepted even when the
     network is out and the email button is the fallback. */
  var recordLinkAcceptance = async (id, name) => {
    try {
      const q = new URLSearchParams(location.search).get("q") || "";
      if (!q) return false;
      const res = await fetch("/api/quote-accept", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, name, q })
      });
      if (!res.ok) return false;
      const out = await res.json();
      return Boolean(out && out.ok);
    } catch (err) {
      return false;
    }
  };
  var recordLinkPackagePick = async (id, tier) => {
    try {
      const q = new URLSearchParams(location.search).get("q") || "";
      if (!q) return false;
      const res = await fetch("/api/quote-pick", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, tier, q })
      });
      if (!res.ok) return false;
      const out = await res.json();
      return Boolean(out && out.ok);
    } catch (err) {
      return false;
    }
  };
  function sharedQuote(id) {
    const s2 = get();
    let est = (s2.roofing?.estimates || []).find((e) => e.id === id || e.quoteId === id);
    if (!est) {
      const sent = shareCode.unpack(new URLSearchParams(location.search).get("q"));
      if (sent && sent.v === 1 && (sent.id === id || sent.quoteId === id)) est = sent;
    }
    if (!est) {
      return {
        title: "Quote",
        eyebrow: "Tiger Striped \xB7 Customer quote",
        html: `<div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Quote link", "tiger")}${badge("Out of date", "muted")}</div>
          <h1>This quote link is out of date</h1>
          <div class="lede">Ask the Tiger Striped office to send the current quote for your property. A fresh link opens the measured price, the product and the signing box without a sign-in or an app install.</div>
        </div>
        <div class="actions">
          <a class="btn primary" href="#/quote">${icon("send")}Request a quote</a>
          <a class="btn ghost" href="#/welcome">${icon("home")}Back to the welcome page</a>
        </div>
      </div>`
      };
    }
    const sv = quoteSavingsFor(est);
    const fromLink = Number(est.billPrice) > 0 && Number(est.total) > 0;
    const pair = quoteFeePair({ materialsTotal: Number(est.materialsTotal) || 0 }, sv);
    const fees = fromLink ? round2(Number(est.feesTotal) || 0) : round2(pair.fees);
    const billPrice = fromLink ? round2(Number(est.billPrice)) : round2(sv.price + fees);
    const total = fromLink ? round2(Number(est.total)) : withGstTotals(billPrice).total;
    const jobPrice = round2(Number(sv.price) || Number(est.estimate) || 0);
    const procFee = est.procurement != null ? round2(Number(est.procurement) || 0) : round2(pair.procurement);
    const officeFee2 = est.officeFee != null ? round2(Number(est.officeFee) || 0) : round2(Math.max(0, billPrice - jobPrice - procFee));
    const quotePackages = quotePackagesForEstimate(est, jobPrice, procFee, officeFee2);
    const selectedPackage = quotePackages.find((x) => x.current) || quotePackages[1] || null;
    const gstAmount = round2(total - billPrice);
    const trade = TRADES[est.trade] || TRADES.roofing;
    const scope = Array.isArray(est.scope) ? est.scope : [];
    /* A phone that opened the link holds no company file, so the signature it takes
       is kept against the quote id on that phone and sent to the office by email. */
    const linkSig = (s2.quoteLinkSignatures || {})[est.id] || null;
    const accepted = Boolean(est.signedAt || linkSig);
    const canPickQuote = !accepted;
    const signedBy = est.signedBy || linkSig?.name || "";
    const signedWhen = est.signedAt || linkSig?.at || "";
    const officeMail = String(s2.roofing?.email || s2.profile?.email || "").trim();
    const signLink = quoteSignLink(est);
    const signQr = signLink ? qrSvg(signLink, { px: 124, label: "Scan to open this quote" }) : "";

    const needsSending = Boolean(linkSig && !est.signedAt && !linkSig.sent);
    const acceptMailto = officeMail && needsSending
      ? `mailto:${officeMail}?subject=${encodeURIComponent(`Quote ${est.quoteId || est.id} accepted`)}&body=${encodeURIComponent(`I accept quote ${est.quoteId || est.id} for ${money(total)} at ${est.address || ""}${est.city ? `, ${est.city}` : ""}.` + String.fromCharCode(10,10) + `Signed by ${signedBy} on ${fmtDateTime(signedWhen)}.`)}`
      : "";
    return {
      title: `Quote ${est.quoteId || est.id}`,
      eyebrow: "Tiger Striped \xB7 Customer quote",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Your quote", "tiger")}${accepted ? badge("Accepted", "ok") : badge("Ready to review", "viking")}</div>
          <h1>${esc(est.customer || "Your property")}</h1>
          <div class="lede">${esc(est.address || "Property address")}${est.city ? `, ${esc(est.city)}` : ""} \xB7 ${esc(trade.label)} \xB7 quote ${esc(est.quoteId || est.id)}</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/quote">${icon("send")}Ask a question</a></div>
      </div>
      ${(() => {
        const topView = sitePhotoData(est.sitePhotos || {}, "top");
        const streetView = sitePhotoData(est.sitePhotos || {}, "street");
        const topMeta = est.sitePhotos && typeof est.sitePhotos.top === "object" ? est.sitePhotos.top : null;
        const rawBp = topMeta?.blueprint || est.roofOutline || null;
        const blueprint = rawBp && Array.isArray(rawBp.ring) && rawBp.ring.length >= 3 ? rawBp : null;
        const bpHtml = blueprint && typeof roofPlanPreviewHtml === "function" ? roofPlanPreviewHtml({ ...blueprint, scope: "quote" }) : "";
        /* The customer sees the satellite view and the dimensioned roof blueprint. */
        let drawBp = "";
        if (blueprint && typeof roofDrawImages === "function") {
          try {
            const draw = roofDrawImages({
              ...blueprint,
              pitch: Number(est.pitch || rawBp.pitch || 6),
              roofType: rawBp.roofType || est.roofType || "gable",
              overhangFt: Number.isFinite(Number(rawBp.overhangFt)) ? Number(rawBp.overhangFt) : 1.5,
              roofSqFt: Number(rawBp.roofSqFt || est.areaSqft || 0),
              addressLabel: rawBp.addressLabel || est.address || ""
            });
            drawBp = draw && draw.plan ? draw.plan.data || "" : "";
          } catch (err) {
            drawBp = "";
          }
        }
        if (!topView && !streetView && !bpHtml && !drawBp) return "";
        return `<div class="card mb18 quote-sheet-photos">
          <div class="card-head"><h3>${topView || drawBp ? "The roof of the house" : bpHtml ? "Roof blueprint" : "Street front"}</h3><div class="right">${badge(topView ? "Roof camera" : drawBp ? "Blueprint" : bpHtml ? "Blueprint" : "Site photo", "muted")}</div></div>
          <div class="quote-photo-grid">
            ${streetView ? `<figure><img src="${streetView}" alt="Street front of ${esc(est.address || "the property")}" loading="lazy" decoding="async"><figcaption>Street front</figcaption></figure>` : ""}
            ${topView ? `<figure><img src="${topView}" alt="Top view of the house at ${esc(est.address || "the property")}" loading="lazy" decoding="async"><figcaption>Overhead satellite view of the house</figcaption></figure>` : ""}
            ${drawBp ? `<figure><img src="${drawBp}" alt="Roof blueprint with dimensions for ${esc(est.address || "the property")}" loading="lazy" decoding="async"><figcaption>Roof blueprint \xB7 every side dimensioned in ft-in \xB7 ${esc(Number(est.pitch || rawBp.pitch || 6))}/12 pitch</figcaption></figure>` : ""}
          </div>
          ${bpHtml}
        </div>`;
      })()}
      <div class="card mb18" id="quote-packages" data-quote-packages>
        <div class="card-head"><h3>Good \xB7 Better \xB7 Best</h3><div class="right">${badge(`This quote: ${selectedPackage ? selectedPackage.label : "Better"}`, "viking")}</div></div>
        <div class="small muted">Three packages for the same scope. Tap the shingle package you want; your choice sets the price and product on this quote.</div>
        <div class="grid g3 mt12">
          ${quotePackages.map((pk) => `<button type="button" class="card pad-sm" data-quote-package="${esc(pk.key)}" data-quote-id="${esc(est.id)}" aria-pressed="${pk.current ? "true" : "false"}" ${accepted ? "disabled" : ""} style="width:100%;text-align:left;cursor:${accepted ? "default" : "pointer"};color:inherit;font:inherit;border:1px solid ${pk.current ? "var(--tiger)" : "var(--line)"};background:${pk.current ? "rgba(255,138,31,.12)" : "transparent"}">
            <div class="flex between gap6" style="align-items:center"><b style="font-size:17px">${esc(pk.label)}</b>${pk.current ? badge("This quote", "ok") : badge(pk.tag, "muted")}</div>
            <div class="num mt6" style="font-weight:750;font-size:24px">${money(pk.total)}</div>
            <div class="tiny dim">Total including GST</div>
            <div class="tiny mt8" style="font-weight:600">${esc(pk.productLabel)}</div>
            <div class="tiny dim mt4">${esc(pk.blurb)}</div>
            ${!accepted ? `<div class="tiny mt8" style="font-weight:650;color:${pk.current ? "var(--ok)" : "var(--tiger)"}">${pk.current ? `${icon("check")}Selected` : `Choose ${esc(pk.label)}`}</div>` : ""}
          </button>`).join("")}
        </div>
        <div class="tiny dim mt10">Every package uses the same fees and GST. ${accepted ? `This quote is ${esc(selectedPackage ? selectedPackage.label : "Better")} at ${money(total)} including GST.` : "Tap Good, Better or Best to choose. You can change it until you accept and sign."}</div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${scope.length ? "What is included" : "Your notes on this quote"}</h3>${scope.length ? `<div class="right">${badge(`${scope.length} steps`, "muted")}</div>` : ""}</div>
          ${scope.length ? `<div class="col gap10">${scope.map((step2, i) => `<div class="between" style="gap:12px;align-items:flex-start"><span class="tiny dim" style="min-width:20px">${i + 1}</span><div><div style="font-weight:600">${esc(step2.t || step2.title || step2[1] || "")}</div><div class="tiny muted">${esc(step2.d || step2.detail || step2[2] || "")}</div></div></div>`).join("")}</div>` : ""}
          ${est.notes ? `<div class="note mt14">${esc(est.notes)}</div>` : ""}
        </div>
        <div class="col gap16">
          <div class="card" style="border-color:rgba(255,138,31,.3)">
            <div class="card-head"><h3>Your price</h3><div class="right">${accepted ? badge("Accepted", "ok") : badge("Valid 30 days", "warn")}</div></div>
            <div class="num" style="font-size:36.6px;font-weight:750;letter-spacing:-.02em">${money(total)}</div>
            <div class="tiny dim">Total including GST</div>
            <div class="col gap6 mt10" data-quote-prices>
              <div class="between tiny"><span class="muted">Quote price (job price)</span><span>${money(jobPrice)}</span></div>
              ${procFee > 5e-3 ? `<div class="between tiny"><span class="muted">Materials procurement fee</span><span>${money(procFee)}</span></div>` : ""}
              ${officeFee2 > 5e-3 ? `<div class="between tiny"><span class="muted">Office administration fee</span><span>${money(officeFee2)}</span></div>` : ""}
              <div class="between tiny" style="border-top:1px solid var(--line);padding-top:6px"><span class="muted">Subtotal before GST</span><span>${money(billPrice)}</span></div>
              <div class="between tiny"><span class="muted">GST (5%)</span><span>${money(gstAmount)}</span></div>
            </div>
            ${sv.totalSaved > 0 ? `<div class="note ok mt10"><b>Total saved: ${money(sv.totalSaved)}</b><div class="tiny dim mt6">${sv.priceDrops.map((d) => `${esc(d.label)} ${money(d.amount)}`).join(" \xB7 ")}</div></div>` : ""}
            <div class="tiny dim mt8">${esc(est.product || "")}${est.colour ? ` \xB7 ${esc(est.colour)}` : ""}${selectedPackage ? ` \xB7 ${esc(selectedPackage.label)} package` : ""}</div>
            <div class="note mt14">${icon("shield")} One number for materials, labour, disposal and GST. Nothing is added after the work starts unless you approve a written change.</div>
          </div>
          ${financeCardHtml(billPrice)}
          <div class="card">
            <div class="card-head"><h3>${accepted ? "Signed" : "Accept and sign"}</h3><div class="right">${accepted ? badge("Accepted", "ok") : badge("Waiting on you", "warn")}</div></div>
            ${accepted ? `<div class="receipt">${kv("Signed by", esc(signedBy))}${kv("Signed on", signedWhen ? fmtDateTime(signedWhen) : "\u2014")}${kv("Quote", esc(est.quoteId || est.id))}</div>
            ${needsSending ? `<div class="note warn mt10">${icon("send")} <b>One last step:</b> this signature is saved on this phone. Send it to the office so it is on your file${officeMail ? "" : " \u2014 or show them this screen"}.</div>${acceptMailto ? `<a class="btn primary block mt10" href="${esc(acceptMailto)}">${icon("mail")}Email my acceptance</a>` : ""}` : `<div class="tiny dim mt10">The office has the signed copy. Nothing else is needed from you \u2014 they will confirm the crew and the start date.</div>`}`
          : `<div class="field"><span>Your full legal name</span><input id="qv-name" type="text" placeholder="First and last name" autocomplete="name"></div>
            <label class="checkline mt10"><input type="checkbox" id="qv-agree"> <span>I accept this quote, the scope above and the price of ${money(total)} including GST.</span></label>
            <button class="btn primary block mt10" data-quote-accept="${esc(est.id)}">${icon("check")}Accept and sign this quote</button>
            <div class="tiny dim mt8">Your name and the time are recorded with the quote${est.woId ? ` and work order ${esc(est.woId)}` : ""}.</div>`}
            ${signQr ? `<div class="flex gap12 mt14" style="align-items:center">${signQr}<div class="tiny dim">Scan this code with a phone camera to reopen this quote and the signing box. The office can print it on the paper copy.<div class="mt6"><a href="${esc(signLink)}">Open the quote link</a></div></div></div>` : ""}
          </div>
        </div>
      </div>`
    };
  }
  document.addEventListener("input", (e) => {
    if (!onPage()) return;
    const tmRoot = e.target.closest('[data-trade-measure][data-tm-scope="est"]');
    if (tmRoot) {
      B.measure = B.measure || blankMeasure();
      const tmRow = e.target.closest("[data-tm-row]");
      if (tmRow && e.target.matches("[data-tm-field]")) {
        const item = (B.measure.rows || []).find((r) => r.id === tmRow.getAttribute("data-tm-row"));
        if (!item) return;
        item[e.target.getAttribute("data-tm-field")] = e.target.value;
        remember2();
        refreshMeasureTotals("est", B.trade, B.measure);
        return;
      }
      const tmOpening = e.target.closest("[data-tm-opening]");
      if (tmOpening && e.target.matches("[data-tm-ofield]")) {
        const item = (B.measure.openings || []).find((o) => o.id === tmOpening.getAttribute("data-tm-opening"));
        if (!item) return;
        item[e.target.getAttribute("data-tm-ofield")] = e.target.value;
        remember2();
        refreshMeasureTotals("est", B.trade, B.measure);
        return;
      }
    }
    const rp = e.target.closest("[data-rp-panel]");
    if (rp && e.target.matches("[data-rp-field]")) {
      const id = rp.getAttribute("data-rp-panel");
      const field3 = e.target.getAttribute("data-rp-field");
      const panel = (B.roofPanels || []).find((p) => p.id === id);
      if (!panel) return;
      panel[field3] = e.target.value;
      remember2();
      refreshRoofPanelTotals("est", B.roofPanels);
      return;
    }
    if (e.target.matches("[data-rp-run]")) {
      B.roofRuns = { ...B.roofRuns || {}, [e.target.getAttribute("data-rp-run")]: e.target.value };
      remember2();
      return;
    }
    if (e.target.matches("[data-est-quote-price]")) {
      const raw2 = String(e.target.value || "").trim();
      B.quotePrice = raw2 === "" ? "" : Math.max(0, num2(raw2, 0));
      remember2();
      paintKeepSummaryInput("[data-est-quote-price]", String(e.target.value || ""), e.target.selectionStart);
      return;
    }
    if (e.target.matches("[data-est-rate]")) {
      const raw3 = String(e.target.value || "").trim();
      B.rateOverride = raw3 === "" ? "" : Math.max(0, num2(raw3, 0));
      B.quotePrice = "";
      remember2();
      paintKeepSummaryInput("[data-est-rate]", String(e.target.value || ""), e.target.selectionStart);
      return;
    }
    const line2 = e.target.closest("[data-est-line]");
    if (line2) {
      const id = line2.getAttribute("data-est-line");
      const prop = line2.getAttribute("data-prop");
      B.lineEdits = B.lineEdits || {};
      B.lineEdits[id] = { ...B.lineEdits[id] || {}, [prop]: num2(line2.value) };
      remember2();
      const fresh = priceEstimate(B).lines.find((l) => l.id === id);
      const cell = document.querySelector(`[data-est-total="${id}"]`);
      if (fresh && cell) cell.textContent = money0(fresh.qty * fresh.cost);
      paint();
      return;
    }
    const el = e.target.closest("[data-est-field]");
    if (!el) return;
    const field2 = el.getAttribute("data-est-field");
    if (!field2 || el.tagName === "SELECT") return;
    B[field2] = field2 === "areaSqft" || field2 === "pitch" ? num2(el.value, field2 === "areaSqft" ? 2e3 : 6) : field2 === "wastePct" ? (String(el.value).trim() === "" ? 5 : clamp(num2(el.value, 5), 0, 40)) : el.value;
    if (field2 === "city" && B.trade === "roofing") {
      B.rateOverride = B.satellite ? roofSatelliteStartRate(B.city, roofFinishOfJob(B).id) : "";
      B.quotePrice = "";
    }
    remember2();
    if (["address", "customer", "customerEmail"].includes(field2)) {
      let pulled = false;
      if (["customer", "customerEmail"].includes(field2)) {
        const rec = estimateCustomerAddress(B.customer, B.customerEmail);
        if (rec) {
          if (rec.address && !String(B.address || "").trim()) {
            B.address = rec.address;
            const ai = document.querySelector('[data-est-field="address"]');
            if (ai) ai.value = rec.address;
            pulled = true;
          }
          if (rec.city && (!String(B.city || "").trim() || B.city === "Calgary")) {
            B.city = rec.city;
            const ci = document.querySelector('[data-est-field="city"]');
            if (ci) ci.value = rec.city;
          }
          if (rec.postal && !String(B.postal || "").trim()) {
            B.postal = rec.postal;
            const pi = document.querySelector('[data-est-field="postal"]');
            if (pi) pi.value = rec.postal;
          }
        }
      }
      const host = document.getElementById("est-address-guard");
      if (host) {
        const saved = savedAddress(get(), B.customer, B.customerEmail);
        host.innerHTML = addressGuardHtml({
          saved,
          typed: B.address,
          who: B.customer || "this customer",
          button: saved ? `<button class="btn xs primary" type="button" data-est-use-address="${esc(saved)}">Use the saved address</button>` : ""
        });
      }
      if (pulled) {
        remember2();
      }
    }
    paint();
  });
  document.addEventListener("change", async (e) => {
    if (!onPage()) return;
    if (e.target.matches("[data-est-quote-price]")) {
      remember2();
      rerender();
      return;
    }
    if (e.target.matches("[data-est-rate]")) {
      remember2();
      rerender();
      return;
    }
    const estPkgBrand = e.target.closest("[data-est-pkg-brand]");
    if (estPkgBrand && onPage()) {
      const tierKey = packageTierKey(estPkgBrand.getAttribute("data-est-pkg-brand"));
      const value = estPkgBrand.value;
      const defaultPlan = quotePackagePlan(B.trade, B.finish);
      const seeded = normalizePackagePlan(B.packagePlan) || Object.fromEntries(defaultPlan.map((pk) => [pk.key, pk.product]));
      B.packageCustom = true;
      B.packagePlan = { ...seeded, [tierKey]: value };
      if (B.packageTier === tierKey) {
        B.product = value;
        B.colour = defaultColour(B.trade, value);
        B.lineEdits = {};
        B.lineChoice = {};
      }
      remember2();
      rerender();
      return;
    }
    if (e.target.matches('[data-est-field="wastePct"]')) {
      B.wastePct = String(e.target.value || "").trim() === "" ? 5 : clamp(num2(e.target.value, 5), 0, 40);
      remember2();
      rerender();
      return;
    }
    if (e.target.matches('input[data-est-field], textarea[data-est-field]')) {
      remember2();
      rerender();
      return;
    }
    if (e.target.matches("[data-trade-measure] select[data-tm-field]")) {
      const tmRow = e.target.closest("[data-tm-row]");
      const item = tmRow ? (B.measure?.rows || []).find((r) => r.id === tmRow.getAttribute("data-tm-row")) : null;
      if (item) {
        item[e.target.getAttribute("data-tm-field")] = e.target.value;
        remember2();
        refreshMeasureTotals("est", B.trade, B.measure || blankMeasure());
      }
      return;
    }
    const rp = e.target.closest("[data-rp-panel]");
    if (rp && e.target.matches("select[data-rp-field]")) {
      const id = rp.getAttribute("data-rp-panel");
      const field3 = e.target.getAttribute("data-rp-field");
      const panel = (B.roofPanels || []).find((p) => p.id === id);
      if (panel) {
        panel[field3] = e.target.value;
        remember2();
        rerender();
      }
      return;
    }
    const sitePic = e.target.closest("[data-est-photo]");
    if (sitePic && sitePic.files && sitePic.files.length) {
      const kind = sitePic.getAttribute("data-est-photo") || "street";
      const data = await compressPhotoLarge(sitePic.files[0]);
      sitePic.value = "";
      if (!data) return toast("Photo not saved", "That picture could not be read. Try a JPEG or a PNG.", "warn");
      syncSitePhotoChange(kind, { data, at: (/* @__PURE__ */ new Date()).toISOString(), source: "Uploaded photo" });
      rerender();
      toast("Photo saved", kind === "street" ? "The street front prints at the top of this quote and shows on the auction." : "The top view of the house prints under the street front and goes on the work order and auction portal.", "ok");
      return;
    }
    const photos = e.target.closest("[data-est-photos]");
    if (photos && photos.files && photos.files.length) {
      const files = Array.from(photos.files);
      const current = B.photos || [];
      const room = Math.max(0, MAX_PHOTOS - current.length);
      const added = [];
      for (const file of files.slice(0, room)) {
        const shot = await compressPhoto2(file);
        if (shot && !current.some((p) => p.data === shot.data) && !added.some((p) => p.data === shot.data)) added.push(shot);
      }
      photos.value = "";
      B.photos = [...current, ...added];
      remember2();
      if (added.length) toast("Photos saved", `${added.length} photo${added.length === 1 ? "" : "s"} attached to this estimate.`, "ok");
      else if (files.length && !room) toast("Photo limit reached", `An estimate can carry ${MAX_PHOTOS} photos. Remove one before adding another.`, "warn");
      rerender();
      return;
    }
    const picker = e.target.closest("[data-spick]");
    if (picker) {
      const key = picker.getAttribute("data-spick-key") || "";
      const value = e.target.value;
      if (key.startsWith("mat:")) {
        const id = key.slice(4);
        B.lineChoice = B.lineChoice || {};
        if (value === id) delete B.lineChoice[id];
        else B.lineChoice[id] = value;
        if (B.lineEdits?.[id]) {
          const { cost, ...rest } = B.lineEdits[id];
          if (Object.keys(rest).length) B.lineEdits[id] = rest;
          else delete B.lineEdits[id];
        }
        remember2();
        rerender();
        return;
      }
      if (key === "equipment") {
        if (value && !(B.equipment || []).includes(value)) {
          B.equipment = [...B.equipment || [], value];
          remember2();
          rerender();
        }
        return;
      }
      if (key === "finish" && B.trade === "roofing") {
        const fin = roofFinishInfo(value);
        B.finish = fin.id;
        B.packageTier = "better";
        B.packageCustom = false;
        B.packagePlan = null;
        B.rateOverride = "";
        B.product = defaultPackageProduct("roofing", fin.id);
        B.lineEdits = {};
        B.lineChoice = {};
        B.colour = defaultColour("roofing", B.product);
        remember2();
        rerender();
        return;
      }
      if (key === "product") {
        B.product = value;
        B.lineEdits = {};
        B.lineChoice = {};
        if (B.trade === "roofing" && typeof roofFinishForProduct === "function") {
          const fin = roofFinishForProduct(value);
          if (roofFinishBrandList(fin.id).some((b) => b.value === value)) B.finish = fin.id;
        }
        B.packageTier = quotePackageTierForProduct(B.trade, B.finish, value);
        if (B.packageCustom && B.packagePlan) {
          B.packagePlan = { ...(normalizePackagePlan(B.packagePlan) || {}), [B.packageTier]: value };
        }
        B.colour = defaultColour(B.trade, value);
        remember2();
        rerender();
        return;
      }
    }
    const el = e.target.closest("[data-est-field]");
    if (!el || el.tagName !== "SELECT") return;
    const field2 = el.getAttribute("data-est-field");
    B[field2] = field2 === "pitch" ? num2(el.value, 6) : el.value;
    if (field2 === "wallHeightFt" && B.trade === "siding" && Number(B.satellite?.perimeterFt) > 0) {
      B.areaSqft = areaFromMeasurement(B.satellite, "siding", B.wallHeightFt);
      remember2();
      rerender();
      toast("Wall area follows the new height", `${numFmt(B.satellite.perimeterFt)} ft around \xD7 ${Number(B.wallHeightFt) || 18} ft = ${numFmt(B.areaSqft)} sq ft of wall`, "ok");
      return;
    }
    if (field2 === "solarShare" && B.trade === "solar" && Number(B.satellite?.roofSqFt) > 0) {
      B.areaSqft = areaFromMeasurement(B.satellite, "solar", B.wallHeightFt, B.solarShare);
      remember2();
      rerender();
      toast("Array area follows the roof share", `${numFmt(B.satellite.roofSqFt)} sq ft of roof \xD7 ${Math.round((Number(B.solarShare) || 0.5) * 100)}% = ${numFmt(B.areaSqft)} sq ft for the array`, "ok");
      return;
    }
    if (field2 === "trade") {
      B.product = TRADES[B.trade].products[0] || "";
      B.packageTier = "better";
      B.packageCustom = false;
      B.packagePlan = null;
      B.rateOverride = "";
      if (B.trade === "roofing") {
        B.finish = "charcoal";
        B.product = defaultPackageProduct("roofing", B.finish);
      } else {
        B.product = defaultPackageProduct(B.trade, "");
      }
      B.lineEdits = {};
      B.lineChoice = {};
      B.customLines = [];
      B.equipment = [];
      B.roofPanels = [];
      B.roofRuns = {};
      B.roofLookup = null;
      B.measure = blankMeasure();
      B.colour = defaultColour(B.trade, B.product);
      const hadTyped = B.quotePrice !== "" && B.quotePrice != null;
      B.quotePrice = "";
      if (hadTyped) toast("Quote price back on the takeoff", `New trade: ${TRADES[B.trade].label}. Type a price when this quote is ready.`, "info");
    }
    if (field2 === "product") {
      B.lineEdits = {};
      B.packageTier = quotePackageTierForProduct(B.trade, B.finish, B.product);
      if (B.packageCustom && B.packagePlan) B.packagePlan = { ...(normalizePackagePlan(B.packagePlan) || {}), [B.packageTier]: B.product };
      B.colour = defaultColour(B.trade, B.product);
    }
    if (field2 === "colour") B.colour = el.value;
    remember2();
    rerender();
  });

  /* The measure card's garage button reports back here with the garage it found. */
  /* Dragging a corner of the outline re-measures the roof from the new shape. */
  document.addEventListener("roof-ring-changed", (event) => {
    const { scope, ring } = event.detail || {};
    if (scope !== "est" || !Array.isArray(ring) || ring.length < 3) return;
    const cur = (B.roofLookup?.options || []).find((o) => String(o.id) === String(B.roofLookup?.chosenId)) || (B.roofLookup?.options || [])[0];
    if (!cur) return;
    const changed = optionFromRing(cur, ring);
    B.roofLookup = { ...(B.roofLookup || {}), options: [changed], chosenId: changed.id };
    applySatelliteMeasure(changed, { place: B.roofLookup?.place, chosenId: changed.id, options: [changed] }, B.trade, { keepRate: true });
    remember2();
    rerender();
    toast("Outline reshaped", `${numFmt(changed.roofSqFt)} sq ft of roof \xB7 ${numFmt(changed.squares)} squares \xB7 the takeoff and price follow`, "ok");
  });
  /* Correcting the pitch on the measure card re-prices the estimate straight away. */
  document.addEventListener("click", (e) => {
    const btn = e.target.closest('[data-sat-pitch][data-sat-scope="est"]');
    if (!btn) return;
    const nextPitch = Number(btn.getAttribute("data-sat-pitch"));
    const cur = (B.roofLookup?.options || []).find((o) => String(o.id) === String(B.roofLookup?.chosenId)) || (B.roofLookup?.options || [])[0];
    if (!cur || !nextPitch) return;
    const changed = pitchChangedOption(cur, nextPitch);
    B.roofLookup = { ...(B.roofLookup || {}), options: [changed], chosenId: changed.id };
    applySatelliteMeasure(changed, { place: B.roofLookup?.place, chosenId: changed.id, options: [changed] }, B.trade, { keepRate: true });
    remember2();
    rerender();
    const said = satelliteToast(changed, B.trade);
    toast("Pitch set", `${nextPitch}/12 \xB7 ${said.sub}`, "ok");
  });
  /* An estimated outline can be dropped straight onto the roof that was clicked. */
  document.addEventListener("roof-estimate-place", (event) => {
    const { scope, lat, lon } = event.detail || {};
    if (scope !== "est" || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lon))) return;
    void (async () => {
      const opt = await estimatedMeasureAt({ lat: Number(lat), lon: Number(lon) }, B.pitch || 6, B.wallHeightFt || 18);
      B.roofLookup = { ...(B.roofLookup || {}), options: [opt], chosenId: opt.id };
      applySatelliteMeasure(opt, { place: B.roofLookup?.place, chosenId: opt.id, options: [opt] }, B.trade);
      remember2();
      rerender();
      toast("Estimate moved", `The outline now sits on the roof you clicked \xB7 ${numFmt(opt.roofSqFt)} sq ft. Type the real area over the measured one once you know it.`, "ok");
    })();
  });
  /* Dragging a corner of the garage outline re-measures the garage and the estimate. */
  document.addEventListener("roof-garage-ring-changed", (event) => {
    const { scope, ring } = event.detail || {};
    if (scope !== "est" || !Array.isArray(ring) || ring.length < 3 || !B.garage) return;
    const before = garageRoofSqFt(B.garage);
    const measured = measuredFromBuilding(
      { id: B.garage.id || "garage", typeLabel: B.garage.typeLabel || "Detached garage", kind: "garage", tags: { building: "garage" }, ring: ring.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) })) },
      Number(B.pitch) || 6,
      Number(B.wallHeightFt) || 18
    );
    const garage = structureOf(measured);
    const after = garageRoofSqFt(garage);
    if (!after) return;
    B.garage = garage;
    B.roofLookup = { ...(B.roofLookup || {}), garage };
    B.areaSqft = Math.max(50, Math.round(Number(B.areaSqft || 0) - before + after));
    remember2();
    rerender();
    toast("Garage reshaped", `${numFmt(after)} sq ft of garage roof \xB7 estimate now ${numFmt(B.areaSqft)} sq ft`, "ok");
  });
  document.addEventListener("roof-garage-found", (event) => {
    const detail = event.detail || {};
    if (detail.scope !== "est" || !document.querySelector('[data-est-field="address"]')) return;
    const garage = structureOf(detail.garage);
    if (!garageRoofSqFt(garage)) return;
    const base = Math.max(0, Number(B.areaSqft || 0) - garageRoofSqFt(B.garage));
    B.garage = garage;
    B.roofLookup = { ...(B.roofLookup || {}), garage };
    B.areaSqft = Math.max(50, Math.round(base + garageRoofSqFt(garage)));
    remember2();
    rerender();
    toast("Detached garage added", `${garage.typeLabel} \xB7 ${numFmt(garage.roofSqFt)} sq ft of garage roof \xB7 estimate now ${numFmt(B.areaSqft)} sq ft`, "ok");
  });
  document.addEventListener("roof-garage-removed", (event) => {
    if ((event.detail || {}).scope !== "est" || !B.garage) return;
    B.areaSqft = Math.max(50, Math.round(Number(B.areaSqft || 0) - garageRoofSqFt(B.garage)));
    B.garage = null;
    B.roofLookup = { ...(B.roofLookup || {}), garage: null };
    remember2();
    rerender();
    toast("Garage removed", "The estimate is back to the house on its own.", "info");
  });
