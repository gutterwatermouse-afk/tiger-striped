  // files/js/purchase-orders.js
  var GST_RATE3 = 0.05;
  var clean4 = (v) => String(v == null ? "" : v).trim().toLowerCase();
  var salesOwnerFor = (w) => {
    const s2 = get();
    const roster2 = s2.roofing?.salesStaff || [];
    const byId = w?.salesId ? roster2.find((a) => a.id === w.salesId) : null;
    const names = [w?.soldBy, w?.createdBy].map(clean4).filter(Boolean);
    const byName = roster2.find((a) => names.includes(clean4(a.name)));
    const customer = (s2.customers || []).find((c) => c.id === w?.customerId);
    const byCustomer = customer?.salesId ? roster2.find((a) => a.id === customer.salesId) : null;
    const found = byId || byName || byCustomer;
    if (found) return found;
    return s2.role === "sales" ? mySalesAssociate() : roster2[0] || mySalesAssociate();
  };
  var stampOwner = (po, owner) => {
    if (!owner) return false;
    let changed = false;
    if (po.salesId !== owner.id) {
      po.salesId = owner.id;
      changed = true;
    }
    if (po.salesName !== owner.name) {
      po.salesName = owner.name;
      changed = true;
    }
    if (!po.salesEmail && owner.email) {
      po.salesEmail = owner.email;
      changed = true;
    }
    if (!po.orderedBy || /purchasing desk/i.test(po.orderedBy)) {
      po.orderedBy = owner.name;
      changed = true;
    }
    return changed;
  };
  var SUPPLIERS = {
    roofing: [
      { name: "Roofmart", city: "Calgary", phone: "(403) 555-0142", account: "TSR-1042", lines: ["shingle", "starter", "ridgeCap", "ridgeVent", "underlayment", "iceWater", "nails", "capNails", "sealant"] },
      { name: "Beacon Building Products", city: "Calgary", phone: "(403) 555-0177", account: "TSR-2210", lines: ["drip", "valleyMetal", "stepFlashing", "pipeBoots", "staticVent", "gooseneckVent", "plumbingFlashing3", "plumbingFlashing4"] }
    ],
    siding: [
      { name: "Gentek Building Products", city: "Calgary", phone: "(403) 555-0193", account: "RHN-3311", lines: ["sidingPanel", "sidingStarter", "sidingJ", "sidingCorner", "sidingCornerIn", "sidingSoffit", "sidingSoffitSolid", "sidingFascia", "sidingFtrim", "sidingTrim", "sidingSurround", "sidingCrown"] },
      { name: "Brock White", city: "Calgary", phone: "(403) 555-0128", account: "RHN-4402", lines: ["sidingWrap", "sidingNails", "sidingCaulk", "sidingDrip", "sidingBlock", "sidingBacker", "sidingAdhesive"] }
    ],
    stone: [
      { name: "Cultured Stone \u2014 Rocky Mountain Supply", city: "Airdrie", phone: "(403) 555-0165", account: "HNY-5501", lines: ["stoneVeneer", "stoneCorner"] },
      { name: "Brock White", city: "Calgary", phone: "(403) 555-0128", account: "HNY-5502", lines: ["stoneLath", "stoneLathFasteners", "stoneScratch", "stoneMortar", "stoneScreed", "stoneFlashing", "stoneMembrane", "stoneTies", "stoneCasing", "stoneJoint", "stoneSealant", "stoneCleaner", "stoneSealer"] }
    ],
    solar: [
      { name: "Cedar Creek Energy (BayWa r.e.)", city: "Calgary", phone: "(403) 555-0119", account: "SUN-6601", lines: ["solarPanel", "solarInverter", "solarOptimizer", "solarRail", "solarMidClamp", "solarEndClamp", "solarMount", "solarFlashKit", "solarDc", "solarConduit", "solarRsd", "solarDisconnect", "solarMonitoring", "solarAc", "solarJunction", "solarSealant", "solarLabels", "solarBattery"] },
      { name: "Municipal permits & engineering", city: "Alberta", phone: "\u2014", account: "SUN-PERM", lines: ["solarPermit"] }
    ],
    hvac: [
      { name: "Wolseley Mechanical", city: "Calgary", phone: "(403) 555-0141", account: "FRO-7712", lines: ["hvacFurnace", "hvacAirHandler", "hvacCoil", "hvacCondenser", "hvacHeatPump", "hvacThermostat", "hvacFilterRack", "hvacLineSet", "hvacPad", "hvacCondensate"] },
      { name: "EMCO HVAC", city: "Edmonton", phone: "(780) 555-0163", account: "FRO-7712", lines: ["hvacPlenum", "hvacTrunk", "hvacPipe", "hvacFlex", "hvacTakeoff", "hvacBoot", "hvacRegister", "hvacReturn", "hvacHangers", "hvacSealant"] },
      { name: "Noble Gas & Welding", city: "Calgary", phone: "(403) 555-0177", account: "FRO-GAS", lines: ["hvacGas", "hvacGasValve", "hvacVent", "hvacWhip"] },
      { name: "Municipal gas & electrical permits", city: "Alberta", phone: "\u2014", account: "FRO-PERM", lines: ["hvacPermit"] }
    ],
    electrical: [
      { name: "EB Horsman & Son", city: "Calgary", phone: "(403) 555-0192", account: "LIV-3380", lines: ["elecPanel", "elecBreakers", "elecAfci", "elecGfci", "elecWire14", "elecWire12", "elecWire143", "elecBoxes", "elecReceptacles", "elecSwitches", "elecDimmers", "elecPotLights"] },
      { name: "Wesco", city: "Edmonton", phone: "(780) 555-0188", account: "LIV-3380", lines: ["elecConduit", "elecBonding", "elecConnectors", "elecExterior", "elecEvCharger", "elecEvems"] },
      { name: "Guillevin International", city: "Calgary", phone: "(403) 555-0134", account: "LIV-3380", lines: ["elecLabels", "elecSmoke", "elecBathFan", "elecDryer", "elecRange"] },
      { name: "Municipal electrical permits", city: "Alberta", phone: "\u2014", account: "LIV-PERM", lines: ["elecPermit"] }
    ],
    plumbing: [
      { name: "Wolseley Plumbing", city: "Calgary", phone: "(403) 555-0141", account: "RIV-8820", lines: ["plumbHeater", "plumbHeaterElectric", "plumbTankless", "plumbHeatPump", "plumbTpr", "plumbPan", "plumbExpansion", "plumbVenting"] },
      { name: "EMCO Plumbing", city: "Edmonton", phone: "(780) 555-0163", account: "RIV-8820", lines: ["plumbPex12", "plumbPex34", "plumbFittings", "plumbStubs", "plumbStops", "plumbSupplies", "plumbTraps", "plumbValves"] },
      { name: "Bartle & Gibson", city: "Calgary", phone: "(403) 555-0173", account: "RIV-8820", lines: ["plumbAbs3", "plumbAbsFittings", "plumbPvc2", "plumbFlange", "plumbBackwater", "plumbPrv", "plumbConsumables"] },
      { name: "Municipal plumbing permits", city: "Alberta", phone: "\u2014", account: "RIV-PERM", lines: ["plumbPermit"] }
    ],
    steam: [
      { name: "Wolseley Mechanical", city: "Calgary", phone: "(403) 555-0141", account: "IRO-9910", lines: ["steamBoiler", "steamIndirect", "steamPump", "steamExpansion", "steamAir", "steamControl"] },
      { name: "EMCO Mechanical", city: "Edmonton", phone: "(780) 555-0163", account: "IRO-9910", lines: ["steamPex", "steamManifold", "steamActuator", "steamZoneValve", "steamThermostat", "steamGlycol"] },
      { name: "Crane Supply", city: "Calgary", phone: "(403) 555-0181", account: "IRO-9910", lines: ["steamVent", "steamGas", "steamLwco", "steamRelief", "steamTrap", "steamRadiator", "steamSnowSensor", "steamCondensate", "steamFill", "steamHeader", "steamInsulation", "steamConsumables", "steamHangers"] },
      { name: "ABSA & municipal permits", city: "Alberta", phone: "\u2014", account: "IRO-PERM", lines: ["steamPermit"] }
    ],
    carpentry: [
      { name: "Windsor Plywood", city: "Calgary", phone: "(403) 555-0119", account: "TIM-4400", lines: ["carpStud26", "carpStud24", "carpJoist", "carpRafter", "carpWrap", "carpFasteners"] },
      { name: "Taiga Building Products", city: "Edmonton", phone: "(780) 555-0129", account: "TIM-4400", lines: ["carpOsbWall", "carpOsbFloor", "carpZip", "carpTruss", "carpDeckJoist", "carpDeckBoard", "carpDeckPost", "carpRailing", "carpConcrete"] },
      { name: "Trus Joist dealer", city: "Calgary", phone: "(403) 555-0155", account: "TIM-4400", lines: ["carpLvl", "carpPsl", "carpGlulam", "carpClt", "carpHangers", "carpAnchors", "carpSteelStud", "carpTrack"] },
      { name: "Municipal building permits", city: "Alberta", phone: "\u2014", account: "TIM-PERM", lines: ["carpPermit", "carpDisposal"] }
    ],
    drywall: [
      { name: "Winroc / CertainTeed", city: "Calgary", phone: "(403) 555-0122", account: "WHT-6620", lines: ["dryBoard12", "dryBoardMR", "dryBoard58", "dryScrews", "dryDisposal"] },
      { name: "CGC Sheetrock depot", city: "Edmonton", phone: "(780) 555-0134", account: "WHT-6620", lines: ["dryBoardSound", "dryFireCaulk", "dryAcoustic", "dryTexture"] },
      { name: "ClarkDietrich / trim supplier", city: "Calgary", phone: "(403) 555-0168", account: "WHT-6620", lines: ["dryBead", "dryMud", "dryTape", "dryAdhesive", "drySanding"] },
      { name: "Equipment rental & disposal", city: "Alberta", phone: "\u2014", account: "WHT-RENT", lines: ["dryLift"] }
    ],
    welding: [
      { name: "Varsteel / steel service centre", city: "Calgary", phone: "(403) 555-0136", account: "COP-7731", lines: ["weldSteel", "weldPipe", "weldPaint"] },
      { name: "Lincoln Electric distributor", city: "Edmonton", phone: "(780) 555-0148", account: "COP-7731", lines: ["weldElectrode", "weldWire", "weldTigRod", "weldConsumables"] },
      { name: "Air Liquide / Linde gas", city: "Calgary", phone: "(403) 555-0157", account: "COP-7731", lines: ["weldGas", "weldTungsten"] },
      { name: "CWB & abrasives", city: "Alberta", phone: "\u2014", account: "COP-TEST", lines: ["weldCWB", "weldNDT", "weldDisc", "weldPPE", "weldMachine", "weldMobilise"] }
    ]
  };
  var materialLinesFor = (w) => {
    const trade = w.trade || "roofing";
    if (trade === "roofing") {
      const qty = w.matQty || {};
      if (Object.values(qty).some((v) => (Number(v) || 0) > 0)) {
        const cost = w.matCost || {};
        return MATERIALS.map((m) => ({ ...m, cost: cost[m.id] != null && cost[m.id] !== "" ? Math.max(0, Number(cost[m.id]) || 0) : m.cost, qty: Math.max(0, Number(qty[m.id]) || 0) }));
      }
      const tk = takeoff({ id: w.id, title: w.title, areaSqft: w.areaSqft, bundles: w.bundles, roofType: w.roofType, pitch: w.pitch, product: w.product, wastePct: w.wastePct });
      return MATERIALS.map((m) => {
        const price = typeof supplierPriceFor === "function" ? supplierPriceFor(trade, m.id) : null;
        return { ...m, cost: price == null ? m.cost : price, qty: Math.max(0, Number(tk.matQty?.[m.id]) || 0) };
      });
    }
    const items = tradeMaterials(trade);
    if (!items.length) return [];
    let qtyMap = w.matQty || {};
    const hasQty = Object.values(qtyMap).some((v) => (Number(v) || 0) > 0);
    if (!hasQty) {
      try {
        const tk = tradeEstimate({
          trade,
          areaSqft: Number(w.areaSqft) || (trade === "siding" ? 1800 : trade === "solar" ? 900 : 600),
          product: w.product,
          style: w.style || "lap",
          seed: `${w.id || ""}|${w.address || ""}`
        });
        qtyMap = Object.fromEntries((tk.materials || []).map((m) => [m.id, m.qty]));
      } catch (err) {
        qtyMap = w.matQty || {};
      }
    }
    return items.map((m) => {
      const chosen = materialById(trade, (w.lineChoice || w.matChoice || {})[m.id]) || m;
      const saved = w.matCost?.[m.id];
      const catalogPrice = typeof supplierPriceFor === "function" ? supplierPriceFor(trade, m.id) : null;
      const cost = saved == null || saved === "" ? (catalogPrice == null ? chosen.cost : catalogPrice) : Math.max(0, Number(saved) || 0);
      return {
        ...m,
        label: chosen.label,
        unit: chosen.unit,
        cost,
        qty: Math.max(0, Number(qtyMap[m.id]) || 0)
      };
    });
  };
  var supplierFor = (trade, lineId, index19) => {
    const list2 = SUPPLIERS[trade];
    if (!Array.isArray(list2) || !list2.length) return null;
    return list2.find((s2) => s2.lines.includes(lineId)) || list2[index19 % list2.length];
  };
  var poNumber = (list2) => {
    const year = todayISO().slice(0, 4);
    const seq = nextNumber("purchaseOrder", { taken: (n4) => (list2 || []).some((p) => String(p.id) === `PO-${year}-${String(n4).padStart(4, "0")}`) });
    return `PO-${year}-${String(seq).padStart(4, "0")}`;
  };
  var buildForJob = (w, existing, owner) => {
    const trade = w.trade || "roofing";
    const lines = materialLinesFor(w).filter((l) => (Number(l.qty) || 0) > 0 && (Number(l.cost) || 0) > 0);
    if (!lines.length) return [];
    const groups = /* @__PURE__ */ new Map();
    lines.forEach((l, i) => {
      const s2 = supplierFor(trade, l.id, i);
      if (!s2) return;
      const key = `${s2.name}|${s2.city}`;
      if (!groups.has(key)) groups.set(key, { supplier: s2, lines: [] });
      groups.get(key).lines.push({ id: l.id, label: l.label, unit: l.unit, qty: round2(l.qty), cost: round2(l.cost), amount: round2(l.qty * l.cost) });
    });
    if (!groups.size) return [];
    const list2 = existing.slice();
    const made = [];
    groups.forEach((g) => {
      const subtotal = round2(g.lines.reduce((n4, l) => n4 + l.amount, 0));
      const gst = round2(subtotal * GST_RATE3);
      const po = {
        id: poNumber(list2),
        woId: w.id,
        trade,
        supplier: g.supplier.name,
        supplierCity: g.supplier.city,
        phone: g.supplier.phone,
        account: g.supplier.account,
        shipTo: `${w.address || "Job site"}, ${w.city || "Calgary"}, AB`,
        orderedBy: owner?.name || "Sales associate",
        salesId: owner?.id || "",
        salesName: owner?.name || "Unassigned",
        salesEmail: owner?.email || "",
        status: "draft",
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        neededBy: addDays(todayISO(), w.auction?.winnerId ? 3 : 7),
        lines: g.lines,
        subtotal,
        gst,
        total: round2(subtotal + gst),
        note: trade === "solar" ? "Serial numbers recorded on delivery; modules inspected for micro-cracks before install." : w.counts ? "Quantities are the office count for this job; load as ordered and note any substitution on the packing slip." : "Yard to confirm quantities against the takeoff before loading."
      };
      list2.push(po);
      made.push(po);
    });
    return made;
  };
  var refreshDraftForJob = (w, list2) => {
    const pos = list2.filter((p) => p.woId === w.id);
    if (!pos.length || w.materialOrderAt) return false;
    if (pos.some((p) => p.status !== "draft")) return false;
    const trade = w.trade || "roofing";
    const lines = materialLinesFor(w).filter((l) => (Number(l.qty) || 0) > 0 && (Number(l.cost) || 0) > 0);
    if (!lines.length) return false;
    const groups = /* @__PURE__ */ new Map();
    lines.forEach((l, i) => {
      const s2 = supplierFor(trade, l.id, i);
      if (!s2) return;
      const key = `${s2.name}|${s2.city}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ id: l.id, label: l.label, unit: l.unit, qty: round2(l.qty), cost: round2(l.cost), amount: round2(l.qty * l.cost) });
    });
    if (!groups.size) return false;
    let changed = false;
    pos.forEach((po) => {
      const next = groups.get(`${po.supplier}|${po.supplierCity}`);
      if (!next || JSON.stringify(po.lines) === JSON.stringify(next)) return;
      po.lines = next;
      po.subtotal = round2(next.reduce((n4, l) => n4 + l.amount, 0));
      po.gst = round2(po.subtotal * GST_RATE3);
      po.total = round2(po.subtotal + po.gst);
      po.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      changed = true;
    });
    return changed;
  };
  var ensurePurchaseOrders = () => {
    const s2 = get();
    s2.purchaseOrders = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : [];
    const me2 = s2.role === "sales" ? mySalesAssociate() : null;
    const jobs = (s2.roofing?.workOrders || []).filter((w) => !["draft", "archived", "cancelled"].includes(String(w.status))).filter((w) => !me2 || salesOwnerFor(w).id === me2.id);
    let added = 0;
    let changed = false;
    const raised = /* @__PURE__ */ new Map();
    jobs.forEach((w) => {
      const owner = salesOwnerFor(w);
      const existing = s2.purchaseOrders.filter((p) => p.woId === w.id);
      if (existing.length) {
        existing.forEach((p) => {
          if (stampOwner(p, owner)) changed = true;
        });
        if (refreshDraftForJob(w, existing)) changed = true;
        return;
      }
      const made = buildForJob(w, s2.purchaseOrders, owner);
      if (!made.length) return;
      s2.purchaseOrders.push(...made);
      added += made.length;
      const group = raised.get(owner.id) || { owner, count: 0, jobs: /* @__PURE__ */ new Set() };
      group.count += made.length;
      group.jobs.add(w.id);
      raised.set(owner.id, group);
    });
    s2.purchaseOrders.forEach((p) => {
      if (p.salesId) return;
      const w = workOrderById(p.woId);
      if (w && stampOwner(p, salesOwnerFor(w))) changed = true;
    });
    if (raised.size) {
      raised.forEach(({ owner, count, jobs: jobIds }) => {
        addAlert({
          tone: "tiger",
          title: "Your purchase orders are ready",
          body: `${count} supplier order${count === 1 ? "" : "s"} across ${jobIds.size} job${jobIds.size === 1 ? "" : "s"} need your check and send.`,
          icon: "file",
          link: "#/purchase-orders",
          salesId: owner.id,
          salesEmail: owner.email || ""
        });
      });
    }
    if (added || changed) save();
    return added;
  };
  /* The office keeps one supplier order per job and supplier. When another
     phone raised the same order first, the office refuses this phone's order
     and answers with the order it kept. This phone drops its own order, takes
     the office's order, and says so, so every phone and the office show one
     order and count the materials once. */
  var applyPurchaseOrderLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.purchaseOrders = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : [];
    const list2 = s2.purchaseOrders;
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = list2.findIndex((p) => p && String(p.id) === id);
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("purchaseOrders", id);
      const keep = one && one.po;
      if (keep && keep.id) {
        const keepId = String(keep.id);
        const at2 = list2.findIndex((p) => p && String(p.id) === keepId);
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Purchase order raised on another phone", `Another phone raised ${drops.length === 1 ? "this supplier order" : `${drops.length} of these supplier orders`} first. The office kept one order, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var purchaseOrdersFor = (woId) => (get().purchaseOrders || []).filter((p) => p.woId === woId);
  var purchaseOrdersForSales = (salesId) => (get().purchaseOrders || []).filter((p) => p.salesId === salesId);
  var syncMaterialOrder = (woId, by) => {
    const w = workOrderById(woId);
    if (!w || w.materialOrderAt) return false;
    const pos = purchaseOrdersFor(woId);
    if (!pos.length || pos.some((p) => !["sent", "received"].includes(p.status))) return false;
    const suppliers = [...new Set(pos.map((p) => p.supplier))];
    const now = (/* @__PURE__ */ new Date()).toISOString();
    w.materialOrderAt = now;
    w.materialOrderBy = by;
    w.materialOrderSuppliers = suppliers;
    w.materialOrderPos = pos.map((p) => p.id);
    w.materialOrderValue = round2(pos.reduce((n4, p) => n4 + (Number(p.total) || 0), 0));
    markTicketStep(w, "materials", by, `PO ${w.materialOrderPos.join(", ")} \u2192 ${suppliers.join(", ")}`);
    const owner = salesOwnerFor(w);
    addAlert({
      tone: "ok",
      title: "All purchase orders sent",
      body: `${w.id} \xB7 ${suppliers.join(", ")} \xB7 ${money(w.materialOrderValue)}. The material ticket is ticked.`,
      icon: "send",
      link: `#/job/${w.id}`,
      salesId: owner.id,
      salesEmail: owner.email || ""
    });
    /* Once the material invoice exists, the exact figure leaves escrow for the
       supplier cost. The rest waits for the customer's job to be complete. */
    if (typeof releaseEscrowMaterial === "function") releaseEscrowMaterial(w, by);
    return true;
  };
  var poText = (po) => {
    const w = workOrderById(po.woId);
    const rows = po.lines.map((l) => `${String(l.qty).padStart(7)} ${l.unit.padEnd(18)} ${l.label.padEnd(40)} ${money(l.cost).padStart(10)} ${money(l.amount).padStart(12)}`);
    return [
      "TIGER STRIPED",
      "PURCHASE ORDER",
      "============================================================",
      `PO number:   ${po.id}`,
      `Raised:      ${fmtDate(po.createdAt.slice(0, 10))}    Needed by: ${fmtDate(po.neededBy)}`,
      `Supplier:    ${po.supplier} (${po.supplierCity})`,
      `Account:     ${po.account}    Phone: ${po.phone}`,
      `Ship to:     ${po.shipTo}`,
      `Work order:  ${po.woId} \u2014 ${tradeLabel({ trade: po.trade })}`,
      `Sales assoc.: ${po.salesName || "Unassigned"}`,
      `Ordered by:  ${po.orderedBy}`,
      "",
      "QTY     UNIT               DESCRIPTION                              UNIT COST       AMOUNT",
      "--------------------------------------------------------------------------------------",
      ...rows,
      "",
      `Subtotal:    ${money(po.subtotal)}`,
      `GST (5%):    ${money(po.gst)}`,
      `TOTAL:       ${money(po.total)}`,
      "",
      companyGstNo() ? `GST registration # ${companyGstNo()}` : "",
      po.note,
      "",
      `Authorised by the assigned Tiger Striped sales associate. ${w && w.counts ? "Quantities are the office count on file for this job;" : "Quantities follow the measured takeoff;"}`,
      "shortages or substitutions must be noted on the packing slip and reported the same day."
    ].join("\n");
  };
  var poTrade = "all";
  var stageOf = (po) => {
    if (po.status === "received") return { label: "Received", tone: "ok" };
    if (po.status === "sent") return { label: "Sent to supplier", tone: "viking" };
    if (po.status === "issued") return { label: "Ready to send", tone: "warn" };
    return { label: "Needs sending", tone: "warn" };
  };
  var visiblePurchaseOrders = () => {
    const s2 = get();
    const all = (s2.purchaseOrders || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (s2.role !== "sales") return all;
    const me2 = mySalesAssociate();
    return all.filter((p) => p.salesId === me2.id);
  };
  var filtered = () => {
    const list2 = visiblePurchaseOrders();
    return poTrade === "all" ? list2 : list2.filter((p) => p.trade === poTrade);
  };
  function purchaseOrders() {
    const s2 = get();
    if (s2.role !== "sales" && s2.role !== "admin") {
      return {
        title: "Purchase orders",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Purchase orders</h1><div class="lede">Purchase orders belong to the sales associate who owns the job.</div></div></div>
        <div class="card"><div class="card-head"><h3>Sales associates only</h3>${badge(currentRoleLabel(), "muted")}</div><div class="small muted">Sign in as a sales associate or administrator to raise and send supplier orders.</div></div>`
      };
    }
    ensurePurchaseOrders();
    const isSales = s2.role === "sales";
    const all = visiblePurchaseOrders();
    const unsent = all.filter((p) => !["sent", "received"].includes(p.status));
    const list2 = filtered();
    const open = all.filter((p) => p.status !== "received");
    const committedOrders = all.filter((p) => ["sent", "received"].includes(p.status));
    const committed = round2(committedOrders.reduce((n4, p) => n4 + p.total, 0));
    const gstTotal = round2(committedOrders.reduce((n4, p) => n4 + p.gst, 0));
    const missingRoster = TRADE_IDS.filter((t) => !(SUPPLIERS[t] && SUPPLIERS[t].length));
    const counts = { roofing: all.filter((p) => p.trade === "roofing").length, siding: all.filter((p) => p.trade === "siding").length, stone: all.filter((p) => p.trade === "stone").length, solar: all.filter((p) => p.trade === "solar").length, hvac: all.filter((p) => p.trade === "hvac").length, electrical: all.filter((p) => p.trade === "electrical").length, plumbing: all.filter((p) => p.trade === "plumbing").length, steam: all.filter((p) => p.trade === "steam").length, carpentry: all.filter((p) => p.trade === "carpentry").length, drywall: all.filter((p) => p.trade === "drywall").length, welding: all.filter((p) => p.trade === "welding").length, windows: all.filter((p) => p.trade === "windows").length, eavestrough: all.filter((p) => p.trade === "eavestrough").length, painting: all.filter((p) => p.trade === "painting").length, insulation: all.filter((p) => p.trade === "insulation").length, concrete: all.filter((p) => p.trade === "concrete").length };
    const bySupplier = {};
    committedOrders.forEach((p) => {
      bySupplier[p.supplier] = bySupplier[p.supplier] || { supplier: p.supplier, city: p.supplierCity, count: 0, value: 0 };
      bySupplier[p.supplier].count += 1;
      bySupplier[p.supplier].value = round2(bySupplier[p.supplier].value + p.total);
    });
    const supplierRows = Object.values(bySupplier).sort((a, b) => b.value - a.value);
    return {
      title: "Purchase orders",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge(isSales ? "Your purchasing job" : "Purchasing", "tiger")}${badge("All sixteen trades", "viking")}${isSales ? badge(`${unsent.length} to send`, unsent.length ? "warn" : "ok") : ""}</div>
          <h1>${isSales ? "My purchase orders" : "Purchase orders"}</h1>
          <div class="lede">${isSales ? "These are the supplier orders for your own jobs. Check the quantities, send each order to the yard, then record it when the delivery lands. The app raises them from the takeoff; sending them is your job." : `Every job's takeoff split by the yard that stocks it \u2014 roofing, siding, stone, solar, heating &amp; cooling, electrical, plumbing, steamfitting, carpentry, drywall, welding, windows and doors, eavestrough, painting, insulation and concrete \u2014 with the owner, quantities, unit costs, GST and the job address on the order.`}</div>
        </div>
        <div class="actions">
          ${rowsMore("purchaseOrders") ? `<button class="btn subtle" data-action="rows-more" data-id="purchaseOrders">${icon("plus")}${esc(rowsLabel("purchaseOrders"))}</button>` : ""}
          <button class="btn ghost" data-action="po-generate">${icon("plus")}${isSales ? "Raise my missing POs" : "Raise missing POs"}</button>
          <button class="btn primary" data-action="po-sheet">${icon("file")}Download order sheet</button>
        </div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: isSales ? "My purchase orders" : "Purchase orders", v: String(all.length), s: `${open.length} still open \xB7 ${unsent.length} to send` })}
        ${stat({ k: "Committed", v: money(committed), s: "sent or received \xB7 including GST" })}
        ${stat({ k: "GST recoverable", v: money(gstTotal), s: "input tax credits" })}
        ${stat({ k: "Suppliers", v: String(supplierRows.length), s: isSales ? "on your jobs" : "across sixteen trades" })}
      </div>

      <div class="tabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">
        ${[["all", `All trades \xB7 ${all.length}`], ["roofing", `Roofing \xB7 ${counts.roofing}`], ["siding", `Siding \xB7 ${counts.siding}`], ["stone", `Stone \xB7 ${counts.stone}`], ["solar", `Solar \xB7 ${counts.solar}`], ["hvac", `HVAC \xB7 ${counts.hvac}`], ["electrical", `Electrical \xB7 ${counts.electrical}`], ["plumbing", `Plumbing \xB7 ${counts.plumbing}`], ["steam", `Steamfitting \xB7 ${counts.steam}`], ["carpentry", `Carpentry \xB7 ${counts.carpentry}`], ["drywall", `Drywall \xB7 ${counts.drywall}`], ["welding", `Welding \xB7 ${counts.welding}`], ["windows", `Windows \xB7 ${counts.windows}`], ["eavestrough", `Eavestrough \xB7 ${counts.eavestrough}`], ["painting", `Painting \xB7 ${counts.painting}`], ["insulation", `Insulation \xB7 ${counts.insulation}`], ["concrete", `Concrete \xB7 ${counts.concrete}`]].map(([id, label]) => `<button class="btn sm ${poTrade === id ? "primary" : "subtle"}" data-action="po-trade" data-id="${id}">${esc(label)}</button>`).join("")}
      </div>

      ${missingRoster.length ? `<div class="note mb16">Supplier roster not set up yet for ${missingRoster.map((t) => esc(tradeLabel({ trade: t }))).join(", ")}. Purchase orders for those trades are blocked instead of being sent to the wrong supplier; their material lines sit under Other suppliers in Supplier prices.</div>` : ""}

      ${phoneDeck(list2.slice(0, 12).map((p) => {
        const stage = stageOf(p);
        return {
          href: `#/job/${esc(p.woId)}`,
          tags: `${badge(p.trade, "viking")}${badge(stage.label, stage.tone)}`,
          title: esc(p.supplier),
          sub: `${esc(p.woId)} \xB7 ${esc(p.shipTo || p.supplierCity || "Alberta")}`,
          value: money(p.total),
          lines: [["PO", esc(p.id)], ["Job", esc(p.woId)]],
          valueKey: `total \xB7 ${p.lines.length} line${p.lines.length === 1 ? "" : "s"}`,
          meta: esc(p.salesName || "Unassigned"),
          metaKey: "Sales associate",
          cta: "Open the job"
        };
      }), "Swipe for the next order")}

      <div class="card mb18">
        <div class="card-head"><h3>${poTrade === "all" ? isSales ? "My purchase orders" : "All purchase orders" : `${tradeLabel({ trade: poTrade })} purchase orders`}</h3><div class="right">${badge(`${list2.length} on file`, "muted")}</div></div>
        ${list2.length ? `<div class="tbl-wrap"><table class="tbl compact">
          <thead><tr><th>PO</th><th>Supplier</th><th>Job</th><th>Sales associate</th><th>Trade</th><th class="r">Lines</th><th class="r">Subtotal</th><th class="r">GST</th><th class="r">Total</th><th>Status</th><th></th></tr></thead>
          <tbody>${list2.slice(0, 40).map((p) => {
        const stage = stageOf(p);
        return `<tr>
            <td><b>${esc(p.id)}</b><div class="tiny dim">${fmtDate(p.createdAt.slice(0, 10))}</div></td>
            <td>${esc(p.supplier)}<div class="tiny dim">${esc(p.supplierCity)} \xB7 ${esc(p.account)}</div></td>
            <td><a href="#/job/${esc(p.woId)}">${esc(p.woId)}</a><div class="tiny dim">${esc(p.shipTo)}</div></td>
            <td>${esc(p.salesName || "Unassigned")}<div class="tiny dim">${esc(p.orderedBy || "Sales associate")}</div></td>
            <td>${badge(p.trade, "viking")}</td>
            <td class="r num">${p.lines.length}</td>
            <td class="r num">${money(p.subtotal)}</td>
            <td class="r num">${money(p.gst)}</td>
            <td class="r num"><b>${money(p.total)}</b></td>
            <td>${badge(stage.label, stage.tone)}</td>
            <td class="r"><div class="flex gap6">
              ${!["sent", "received"].includes(p.status) ? `<button class="btn xs primary" data-action="po-issue" data-id="${p.id}">${icon("send")}Send</button>` : ""}
              <button class="btn xs subtle" data-action="po-view" data-id="${p.id}">${icon("eye")}Open</button>
              <button class="btn xs ghost" data-action="po-download" data-id="${p.id}">${icon("download")}</button>
              <button class="btn xs ghost" data-action="qr-job" data-id="${esc(p.woId)}" title="Pick ticket code for this job">${icon("target")}</button>
            </div></td>
          </tr>`;
      }).join("")}</tbody>
        </table></div>` : emptyState(isSales ? "No purchase orders on your jobs yet" : "No purchase orders yet", isSales ? "They appear when one of your jobs reaches the material-order stage. Use Raise my missing POs if a job is missing one." : "Raise them from the job takeoffs and they will appear here.")}
      </div>

      <div class="grid g2">
        <div class="card">
          <div class="card-head"><h3>Commitments by supplier</h3><div class="right">${badge(money(committed), "tiger")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Supplier</th><th class="r">POs</th><th class="r">Value</th></tr></thead><tbody>
            ${supplierRows.map((r) => `<tr><td>${esc(r.supplier)}<div class="tiny dim">${esc(r.city)}</div></td><td class="r num">${r.count}</td><td class="r num">${money(r.value)}</td></tr>`).join("") || '<tr><td colspan="3">Nothing ordered yet.</td></tr>'}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>How the split works</h3></div>
          <div class="small muted">
            <p style="margin:0 0 8px">Each takeoff line is routed to the supplier who stocks it: shingles and accessories to Roofmart, sheet metal to Beacon, siding to Gentek with the wrap and fasteners from Brock White, veneer and corners from Cultured Stone with the lath and mortar from Brock White, the whole solar balance of system from Cedar Creek, the furnace, coil, condenser and heat pump from Wolseley, the sheet metal and fittings from EMCO HVAC, gas pipe and venting from Noble, the panel, cable and devices from EB Horsman, conduit and EV equipment from Wesco, the alarms and fixtures from Guillevin, and the gas and electrical permits on their own order. The remaining trades \u2014 windows and doors, eavestrough, painting, insulation and concrete \u2014 stay unassigned until their own supplier rosters are set up; no order is sent to the wrong yard.</p>
            <p style="margin:0 0 8px">Orders are raised from the measured takeoff and assigned to the sales associate who owns the job. That associate checks the quantities and sends each order to the yard.</p>
            <p style="margin:0">GST at 5% is shown separately on every order and lands in the books as an input tax credit.</p>
          </div>
        </div>
      </div>`
    };
  }
  var currentRoleLabel = () => {
    const s2 = get();
    return s2.role === "admin" ? "Administrator" : s2.role === "sales" ? "Sales associate" : s2.role === "contractor" ? "Contractor" : "Customer";
  };
  var canWorkPo = (po) => {
    const s2 = get();
    if (s2.role === "admin") return true;
    return s2.role === "sales" && po.salesId === mySalesAssociate().id;
  };
  var openPo = (id) => {
    const po = (get().purchaseOrders || []).find((p) => p.id === id);
    if (!po || !canWorkPo(po)) return toast("Not your order", "This purchase order belongs to another sales associate.", "warn");
    const stage = stageOf(po);
    const needsSend = !["sent", "received"].includes(po.status);
    openModal({
      title: `Purchase order ${po.id}`,
      subtitle: `${po.supplier} \xB7 ${po.woId}`,
      submitLabel: po.status === "received" ? "Close" : po.status === "sent" ? "Mark received" : "Send to supplier",
      action: po.status === "received" ? "modal-noop" : po.status === "sent" ? "po-receive" : "po-issue",
      body: `<div class="between"><div><div class="eyebrow">${esc(po.supplier)} \xB7 ${esc(po.supplierCity)}</div><div style="font-weight:700;font-size:22.5px">${esc(po.woId)} \xB7 ${esc(tradeLabel({ trade: po.trade }))}</div><div class="tiny dim">${esc(po.shipTo)}</div></div><div class="right">${badge(stage.label, stage.tone)}</div></div>
      <div class="grid g3 mt14">
        ${kv("Sales associate", esc(po.salesName || "Unassigned"))}
        ${kv("Account", esc(po.account))}
        ${kv("Needed by", fmtDate(po.neededBy))}
        ${kv("Phone", esc(po.phone))}
      </div>
      <div class="tbl-wrap mt14"><table class="tbl compact"><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Unit cost</th><th class="r">Amount</th></tr></thead><tbody>
        ${po.lines.map((l) => `<tr><td>${esc(l.label)}<div class="tiny dim">${esc(l.unit)}</div></td><td class="r num">${numFmt(l.qty)}</td><td class="r num">${money(l.cost)}</td><td class="r num">${money(l.amount)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="receipt mt14">
        ${kv("Subtotal", money(po.subtotal))}
        ${kv("GST (5%)", money(po.gst))}
        ${kv("Total", `<b>${money(po.total)}</b>`)}
      </div>
      <div class="note mt10">${esc(po.note)}</div>
      <div class="tiny dim mt8">${needsSend ? "Sending this order is the sales associate's job. The yard order is raised from the job takeoff; check it before it leaves." : "The order has left the office. Record the delivery when the yard confirms it."}</div>
      <input type="hidden" id="po-id" value="${esc(po.id)}">`
    });
  };
  var handlers2 = {
    "po-trade": (id) => {
      poTrade = id || "all";
    },
    "po-view": (id) => {
      openPo(id);
    },
    "po-download": (id) => {
      const po = (get().purchaseOrders || []).find((p) => p.id === id);
      if (!po || !canWorkPo(po)) return toast("Not your order", "This purchase order belongs to another sales associate.", "warn");
      download(`${po.id}-${po.supplier.replace(/[^\w]+/g, "-")}.txt`, poText(po));
      toast("Purchase order downloaded", `${po.id} \xB7 ${po.supplier}`, "ok");
    },
    "po-sheet": () => {
      const list2 = filtered();
      if (!list2.length) return toast("Nothing to download", "Raise the purchase orders first.", "warn");
      const body = [
        "TIGER STRIPED",
        "SUPPLIER ORDER SHEET",
        `Prepared ${fmtDateTime((/* @__PURE__ */ new Date()).toISOString())}`,
        poTrade === "all" ? "All trades" : tradeLabel({ trade: poTrade }),
        "",
        ...list2.map((p) => [poText(p), "", "......................................................", ""].join("\n")),
        `Orders: ${list2.length}   Subtotal: ${money(round2(list2.reduce((n4, p) => n4 + p.subtotal, 0)))}   GST: ${money(round2(list2.reduce((n4, p) => n4 + p.gst, 0)))}   Total: ${money(round2(list2.reduce((n4, p) => n4 + p.total, 0)))}`
      ].join("\n");
      download(`tiger-striped-purchase-orders-${todayISO()}.txt`, body);
      toast("Order sheet downloaded", `${list2.length} purchase order${list2.length === 1 ? "" : "s"}`, "ok");
    },
    "po-generate": () => {
      const added = ensurePurchaseOrders();
      save();
      toast(added ? "Purchase orders raised" : "Nothing missing", added ? `${added} new order${added === 1 ? "" : "s"} from your job takeoffs.` : "Every job of yours with materials already has its orders.", added ? "ok" : "info");
    },
    "po-issue": (id) => {
      const po = (get().purchaseOrders || []).find((p) => p.id === (id || val("po-id")));
      if (!po || !canWorkPo(po)) return toast("Not your order", "This purchase order belongs to another sales associate.", "warn");
      if (po.status === "received") return toast("Already received", `${po.id} is already recorded as delivered.`, "info");
      if (po.status === "sent") return toast("Already sent", `${po.id} was sent to ${po.supplier} on ${fmtDate(po.sentAt)}.`, "info");
      const by = currentPersona().name || po.salesName || "Sales associate";
      po.status = "sent";
      po.sentAt = (/* @__PURE__ */ new Date()).toISOString();
      po.sentBy = by;
      const completed = syncMaterialOrder(po.woId, by);
      if (typeof releaseEscrowMaterial === "function") releaseEscrowMaterial(workOrderById(po.woId), by);
      save();
      closeModal();
      toast("Purchase order sent", `${po.id} \xB7 ${po.supplier}${completed ? " \xB7 material ticket ticked" : ""}`, "ok");
    },
    "po-receive": (id) => {
      const po = (get().purchaseOrders || []).find((p) => p.id === (id || val("po-id")));
      if (!po || !canWorkPo(po)) return toast("Not your order", "This purchase order belongs to another sales associate.", "warn");
      if (po.status !== "sent") return toast("Send it first", "The order must be sent to the supplier before you can record the delivery.", "warn");
      po.status = "received";
      po.receivedAt = (/* @__PURE__ */ new Date()).toISOString();
      po.receivedBy = currentPersona().name || po.salesName || "Sales associate";
      save();
      closeModal();
      toast("Delivery recorded", `${po.id} \xB7 ${po.supplier} \xB7 ${money(po.total)} received`, "ok");
    }
  };

