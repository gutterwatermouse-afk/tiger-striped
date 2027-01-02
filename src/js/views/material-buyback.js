/* Material Buy Back portal.
   Partners sell unused roofing material left over from their own work order
   back to Tiger Striped at 50% of the new material cost. Every roofing
   material is selectable: pick each item and quantity, choose its brand and
   colour, accept the written terms and drive the material to a Tiger Striped
   yard. The office confirms the drop-off; Stripe pays the partner; the stock
   ledger, filing register, partner books and Tiger Striped accounting record
   the deal. */

var MBB_CATS = [
  { id: "cover", label: "Shingles & covering" },
  { id: "weather", label: "Underlayment & weather" },
  { id: "metal", label: "Metal & flashing" },
  { id: "vents", label: "Vents & boots" },
  { id: "fasteners", label: "Fasteners & sealant" }
];
var mbbBlankState = (key) => ({
  key: key || "",
  loading: false,
  loaded: false,
  error: "",
  notice: "",
  formError: "",
  catalog: null,
  data: null,
  woId: "",
  category: "all",
  draft: {},
  extra: {},
  photos: {},
  delivery: {}
});
var mbbState = mbbBlankState("");

var mbbKey = () => {
  const s2 = get();
  return `${s2.auth?.email || ""}|${s2.role || ""}|${typeof myContractor === "function" ? (myContractor()?.id || "") : (s2.staffContractorId || "")}`;
};
var mbbReset = () => {
  mbbState = mbbBlankState(mbbKey());
};
var mbbRequest = async (path, opts = {}) => {
  const headers = {};
  if (opts.body) headers["content-type"] = "application/json";
  const res = await fetch(path, {
    method: opts.method || "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
};
var mbbMatCategory = (mat) => String(mat?.category || "cover");
var mbbCategoryLabel = (cid) => {
  const hit = MBB_CATS.find((c) => c.id === cid);
  return hit ? hit.label : "Roofing material";
};
var mbbPaint = () => {
  const root = document.getElementById("mbb-root");
  if (root) {
    root.innerHTML = mbbRootHtml();
    if (typeof mbbPreview === "function") mbbPreview();
  }
};
var mbbLoad = async (force) => {
  const key = mbbKey();
  if (mbbState.key !== key) mbbReset();
  if (mbbState.loading) return;
  if (!force && mbbState.loaded) return;
  mbbState.loading = true;
  mbbState.error = "";
  if (!force) mbbPaint();
  try {
    const [cat, list] = await Promise.all([
      mbbRequest("/api/buyback/catalog"),
      mbbRequest("/api/buyback/requests")
    ]);
    if (!cat.ok || !list.ok) {
      mbbState.error = list.data?.error || cat.data?.error || "Material Buy Back could not be opened.";
      mbbState.loaded = false;
    } else {
      mbbState.catalog = cat.data || {};
      mbbState.data = list.data || {};
      mbbState.loaded = true;
      if (mbbState.data.office) mbbSyncOwnerAlerts(mbbState.data.documents || []);
      if (!mbbState.data.office) {
        (mbbState.data.requests || []).filter((r) => r && r.status === "ready" && r.deliveryMethod === "tool_delivery" && r.deliveryFee?.status === "paid").forEach((r) => { try { mbbEnsureDriverJob(r); } catch {} });
      }
    }
  } catch (err) {
    mbbState.error = "Could not reach the server. Check your connection and try again.";
    mbbState.loaded = false;
  } finally {
    mbbState.loading = false;
    mbbPaint();
  }
};
var mbbIsOffice = () => ["admin", "sales"].includes(get().role);
var mbbCid = () => {
  const s2 = get();
  const mine = typeof myContractor === "function" ? myContractor() : null;
  return String(mine?.id || s2.staffContractorId || s2.auth?.refId || "");
};
var mbbMyWorkOrders = () => {
  const fromServer = mbbState.data?.workOrders;
  if (Array.isArray(fromServer)) return fromServer;
  const cid = mbbCid();
  const list = get()?.roofing?.workOrders || [];
  return list.filter((w) => w && cid && (String(w?.auction?.winnerId || "") === cid || String(w.contractorId || "") === cid || String(w.partnerId || "") === cid));
};
var mbbOrders = () => (mbbMyWorkOrders() || []).filter(Boolean);
var mbbCurrentWo = () => {
  const orders = mbbOrders();
  if (!orders.length) return null;
  const found = orders.find((w) => String(w.id) === String(mbbState.woId || ""));
  if (found) return found;
  mbbState.woId = String(orders[0].id || "");
  return orders[0];
};
var mbbSafeId = (value) => String(value || "").replace(/[^A-Za-z0-9_-]/g, "-");
var mbbBrandFor = (w, mat) => {
  const allowed = mat.brands || ["Generic"];
  const product = String(w?.product || "").trim().toLowerCase();
  const fromJob = allowed.find((b) => product.startsWith(String(b).toLowerCase()));
  if (fromJob) return fromJob;
  if (allowed.includes("IKO")) return "IKO";
  return allowed[0] || "Generic";
};
var mbbColoursFor = (brand) => (mbbState.catalog?.colours || {})[brand] || (mbbState.catalog?.colours || {}).Generic || ["Standard"];
var mbbColourFor = (w, brand) => {
  const list = mbbColoursFor(brand);
  const jobColour = String(w?.colour || "").trim();
  if (jobColour && list.includes(jobColour)) return jobColour;
  return list[0] || "Standard";
};
var mbbLinesFor = (w) => {
  const mats = Array.isArray(mbbState.catalog?.materials) ? mbbState.catalog.materials : [];
  return mats.map((mat) => {
    const allowed = mat.brands && mat.brands.length ? mat.brands : ["Generic"];
    const chosenBrand = allowed.includes(mbbBrandFor(w, mat)) ? mbbBrandFor(w, mat) : allowed[0];
    const workCost = Number(w?.matCost?.[mat.id]);
    const cost = Number.isFinite(workCost) && workCost > 0 ? workCost : (Number(mat.cost) || 0);
    return {
      id: mat.id,
      label: mat.label,
      unit: mat.unit,
      category: mbbMatCategory(mat),
      ordered: Number(w?.matQty?.[mat.id]) || 0,
      cost: Math.round(cost * 100) / 100,
      brands: allowed,
      brand: chosenBrand,
      colour: mbbColourFor(w, chosenBrand),
      colours: mbbColoursFor(chosenBrand)
    };
  });
};
var mbbClaimedBy = (woId) => {
  const out = {};
  const list = Array.isArray(mbbState.data?.requests) ? mbbState.data.requests : [];
  list.forEach((r) => {
    if (!r || String(r.woId || "") !== String(woId) || r.status === "rejected") return;
    (r.lines || []).forEach((l) => {
      const key = String(l.materialId || "");
      out[key] = Math.round(((out[key] || 0) + (Number(l.qty) || 0)) * 10) / 10;
    });
  });
  return out;
};
var mbbDraftFor = (w, l) => {
  const saved = (mbbState.draft[String(w.id)] || {})[l.id] || {};
  const brand = l.brands.includes(saved.brand) ? saved.brand : l.brand;
  const colours = mbbColoursFor(brand);
  const colour = saved.colour && colours.includes(saved.colour) ? saved.colour : (colours.includes(l.colour) ? l.colour : (colours[0] || "Standard"));
  return {
    picked: Boolean(saved.picked),
    qty: saved.qty === undefined || saved.qty === null ? "" : String(saved.qty),
    brand,
    colour
  };
};
var mbbReadForm = () => {
  const form = document.querySelector('form[data-action="mbb-submit"]');
  if (!form) return;
  const woId = String(form.dataset.wo || mbbState.woId || "");
  if (!woId) return;
  const draft = {};
  form.querySelectorAll("[data-mbb-pick]").forEach((box) => {
    const id = String(box.dataset.mbbPick || "");
    if (!id) return;
    draft[id] = {
      picked: Boolean(box.checked),
      qty: form.querySelector(`[data-mbb-qty="${id}"]`)?.value || "",
      brand: form.querySelector(`[data-mbb-brand="${id}"]`)?.value || "",
      colour: form.querySelector(`[data-mbb-colour="${id}"]`)?.value || ""
    };
  });
  mbbState.draft[woId] = draft;
  const check = (sel) => Boolean(form.querySelector(sel)?.checked);
  const val = (sel) => String(form.querySelector(sel)?.value || "");
  mbbState.extra[woId] = {
    notes: val("[data-mbb-notes]"),
    signature: val("[data-mbb-signature]"),
    boxLengthFt: val("[data-mbb-box-length]"),
    loadLengthFt: val("[data-mbb-load-length]"),
    widthM: val("[data-mbb-width-m]"),
    overhangM: val("[data-mbb-overhang-m]"),
    capacityLb: val("[data-mbb-capacity]"),
    weightLb: val("[data-mbb-weight]"),
    loadNotes: val("[data-mbb-load-notes]"),
    fitsBox: check("[data-mbb-fits]"),
    flagAttached: check("[data-mbb-flag]"),
    legalWeight: check("[data-mbb-legal]"),
    secured: check("[data-mbb-secured]"),
    selfDrive: check("[data-mbb-selfdrive]"),
    terms: check("[data-mbb-terms]")
  };
  mbbState.delivery[woId] = {
    method: form.querySelector("[data-mbb-delivery]")?.value === "tool_delivery" ? "tool_delivery" : "self_drive",
    locationId: form.querySelector("[data-mbb-location]")?.value || ""
  };
};
var mbbLocationOf = (id) => (mbbState.catalog?.locations || []).find((l) => l && l.id === String(id || "")) || null;
var mbbYardCity = (loc) => String(loc?.city || "").trim() || (loc ? String(loc.name || "").replace(/^Tiger Striped\s+/i, "").replace(/\s+yard$/i, "") : "");
var mbbToolDeliveryEligible = (w, loc) => Boolean(w && loc && typeof tdFlatSameCity === "function" && tdFlatSameCity(w.city, mbbYardCity(loc)));
var mbbOfflineNote = () => typeof TD_FLAT_OFFLINE_TEXT === "string" ? TD_FLAT_OFFLINE_TEXT : "The driver saves the route snapshot and map tiles on the device so pickup and drop-off still open with no service. The route snapshot stays for up to 8 routes and the tile cache holds up to 320 tiles. The saved map is removed when the device is reset.";
var mbbSetWorkOrder = (woId) => {
  const id = String(woId || "");
  if (!id || id === String(mbbState.woId || "")) return;
  mbbReadForm();
  mbbState.woId = id;
  mbbPaint();
};
var mbbSetCategory = (cat) => {
  const next = cat === "all" || MBB_CATS.some((c) => c.id === cat) ? cat : "all";
  mbbState.category = next;
  const grid = document.getElementById("mbb-catalog");
  if (grid) grid.dataset.cat = next;
  document.querySelectorAll('[data-action="mbb-cat"]').forEach((btn) => {
    const on = String(btn.dataset.id || "") === next;
    btn.classList.toggle("primary", on);
    btn.classList.toggle("ghost", !on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
};
var mbbPreview = () => {
  const form = document.querySelector('form[data-action="mbb-submit"]');
  if (!form) return;
  let count = 0;
  let units = 0;
  let newCents = 0;
  let buyCents = 0;
  let weightLb = 0;
  const weightMap = {};
  (mbbState.catalog?.materials || []).forEach((m) => { weightMap[String(m.id)] = Number(m.weightLb) || 0; });
  form.querySelectorAll("[data-mbb-pick]").forEach((box) => {
    const matId = String(box.dataset.mbbPick || "");
    const picked = Boolean(box.checked);
    const card = box.closest(".mbb-card");
    if (card) card.classList.toggle("is-picked", picked);
    const qtyEl = form.querySelector(`[data-mbb-qty="${matId}"]`);
    const qty = Math.max(0, Number(qtyEl?.value || 0) || 0);
    const costCents = Math.round((Number(qtyEl?.dataset.mbbCost || 0) || 0) * 100);
    let lineBuyCents = 0;
    if (picked && qty > 0) {
      const lineNewCents = Math.round(costCents * qty);
      lineBuyCents = Math.round(lineNewCents * 0.5);
      newCents += lineNewCents;
      buyCents += lineBuyCents;
      count += 1;
      units = Math.round((units + qty) * 10) / 10;
      weightLb += (weightMap[matId] || 0) * qty;
    }
    const lineEl = form.querySelector(`[data-mbb-line="${matId}"]`);
    if (lineEl) lineEl.textContent = picked && qty > 0 ? `${money(lineBuyCents / 100)} back` : `${money(costCents / 200)} each`;
  });
  const gst = Math.round((buyCents * 0.05) / 100 * 100) / 100;
  const gstCents = Math.round(gst * 100);
  const totalCents = buyCents + gstCents;
  const set = (sel, text) => {
    const el = form.querySelector(sel);
    if (el) el.textContent = text;
  };
  set("[data-mbb-slip-count]", count ? `${count} material${count === 1 ? "" : "s"} picked · ${numFmt(units)} unit${units === 1 ? "" : "s"}` : "No materials picked yet");
  set("[data-mbb-slip-new]", money(newCents / 100));
  set("[data-mbb-slip-buy]", money(buyCents / 100));
  set("[data-mbb-slip-gst]", money(gstCents / 100));
  set("[data-mbb-slip-total]", money(totalCents / 100));
  const est = Math.round(weightLb);
  set("[data-mbb-est-weight]", `${numFmt(est)} lb`);
  const weightEl = form.querySelector("[data-mbb-weight]");
  if (weightEl && !String(weightEl.value || "").trim() && est > 0) weightEl.value = String(est);
  mbbReadForm();
};
var mbbStatusPill = (status) => {
  const map = {
    submitted: "Waiting for Tiger Striped review",
    accepted: "Accepted · $105 delivery fee due",
    ready: "Accepted · ready for delivery",
    dropped_off: "Dropped off · payout pending",
    paid: "Paid via Stripe",
    rejected: "Declined by Tiger Striped"
  };
  const cls = status === "paid" || status === "ready" ? "ok" : status === "submitted" || status === "accepted" ? "warn" : status === "rejected" ? "bad" : "";
  return `<span class="pill ${cls}">${esc(map[status] || status || "")}</span>`;
};
var mbbTracker = (r) => {
  if (!r || r.status === "rejected") return "";
  const ok = r.status !== "submitted";
  const delivery = ["ready", "dropped_off", "paid"].includes(r.status);
  const paid = r.status === "paid";
  return `<div class="mbb-steps" aria-label="Return progress"><span class="on">Request</span><span class="${ok ? "on" : ""}">Review</span><span class="${delivery ? "on" : ""}">Delivery</span><span class="${paid ? "on" : ""}">Paid</span></div>`;
};
var mbbSyncOwnerAlerts = (docs) => {
  if (typeof get !== "function" || typeof addAlert !== "function" || typeof save !== "function") return;
  const alerts = (get().alerts || []).slice();
  (docs || []).forEach((doc) => {
    if (!doc || !doc.id) return;
    const already = alerts.some((a) => a && String(a.body || "").includes(String(doc.id)));
    if (already) return;
    const title = doc.kind === "receipt" ? "Partner receipt received" : "Partner invoice received";
    addAlert({
      tone: "viking",
      title,
      body: `${doc.partnerCompany || "Partner"} sent ${doc.kind || "document"} ${doc.number || doc.id} for ${money(Number(doc.total) || 0)} · ${doc.filename || "PDF"} · ${doc.id}`,
      icon: "bill",
      link: "#/material-buyback",
      roles: ["admin"],
      kind: "mbb-document"
    });
    alerts.push({ body: String(doc.id) });
  });
};
var mbbPhotoStrip = (photos, requestId) => {
  const list = Array.isArray(photos) ? photos : [];
  if (!list.length) return `<div class="tiny dim">No condition photos attached.</div>`;
  return `<div class="mbb-photo-strip">${list.map((src, i) => `<div class="mbb-photo-thumb"><a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="Material condition photo ${i + 1}" loading="lazy"></a>${requestId ? `<button class="btn xs ghost mbb-photo-del" type="button" data-action="mbb-photo-remove" data-id="${esc(requestId)}" data-idx="${i}" aria-label="Remove photo ${i + 1}">×</button>` : ""}</div>`).join("")}</div>`;
};
var mbbLoadSummary = (r) => {
  const l = r && r.load;
  if (!l) return "";
  return `Load check: fits in a ${esc(l.boxLengthFt)} ft box (longest piece ${esc(l.loadLengthFt)} ft) · width ${esc(l.widthM)} m · overhang ${esc(l.overhangM)} m${l.flagAttached ? " · flag attached" : ""} · about ${numFmt(l.estimatedWeightLb)} lb of ${numFmt(l.capacityLb)} lb payload · secured${l.legalWeight ? " · within GVWR/axles" : ""}`;
};
var mbbFeeLabel = (r) => {
  const f = r && r.deliveryFee;
  if (!r || r.deliveryMethod !== "tool_delivery") return "Self-drive · no delivery fee";
  if (!f || f.status === "due_on_acceptance") return "Partner pays $100 + GST $5 = $105 only if Tiger Striped accepts";
  if (f.status === "paid") return `Partner paid $105 delivery fee · ${esc(f.method || "card")}${f.ref ? ` · ${esc(f.ref)}` : ""} · Tiger Striped keeps $20 · driver gets $80 only when the driver makes the delivery`;
  return "No delivery fee";
};
var mbbPersonalFees = (r) => {
  const f = r && r.deliveryFee;
  if (!f || f.status !== "paid") return "";
  return `<button class="btn xs ghost" type="button" data-action="mbb-fee-receipt" data-id="${esc(r.id)}">${icon("file")}Receipt · $105 fee</button>`;
};
var mbbBrandChanged = (matId, brand, select) => {
  const form = select && select.closest ? select.closest("form") : null;
  if (!form) return;
  const colour = form.querySelector(`[data-mbb-colour="${matId}"]`);
  if (!colour) return;
  const list = mbbColoursFor(brand);
  const prev = colour.value;
  colour.innerHTML = list.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
  colour.value = list.includes(prev) ? prev : (list[0] || "Standard");
};
var mbbLinesSummary = (req) => (req.lines || []).map((l) => `${numFmt(l.qty)} ${esc(l.unit)} ${esc(l.label)} · ${esc(l.brand)} · ${esc(l.colour)}`).join("<br>");
var mbbTermsCard = () => {
  const terms = mbbState.catalog?.terms || {};
  const sections = Array.isArray(terms.sections) ? terms.sections : [];
  return `<div class="card mb18" id="mbb-terms-card">
    <div class="card-head"><h3>${icon("file")}${esc(terms.title || "Material Buy Back terms and conditions")}</h3><div class="right small dim">Version ${esc(terms.version || "")} · updated ${esc(terms.updated || "")}</div></div>
    <div class="small muted mb10">${esc(terms.intro || "")}</div>
    <details>
      <summary><b>Read the full terms and conditions (${sections.length} sections)</b></summary>
      <div class="mt10" style="display:grid;gap:10px">
        ${sections.map((s) => `<div><div class="small"><b>${esc(s.title)}</b></div><div class="small muted">${esc(s.body)}</div></div>`).join("")}
      </div>
    </details>
    <div class="tiny dim mt10">These terms were written for Tiger Striped with AI research help from construction buy-back and take-back policies. Version ${esc(terms.version || "")} is saved with every request you sign.</div>
  </div>`;
};
var mbbPartnerForm = () => {
  const w = mbbCurrentWo();
  if (!w) return "";
  const orders = mbbOrders();
  const lines = mbbLinesFor(w);
  const wid = mbbSafeId(w.id);
  const locations = mbbState.catalog?.locations || [];
  const ratePct = Number(mbbState.catalog?.ratePct) || 50;
  const savedDelivery = mbbState.delivery[String(w.id)] || {};
  const chosenLoc = mbbLocationOf(savedDelivery.locationId) || locations[0] || null;
  const tdEligible = mbbToolDeliveryEligible(w, chosenLoc);
  const deliveryMethod = savedDelivery.method === "tool_delivery" && tdEligible ? "tool_delivery" : "self_drive";
  if (!lines.length) return "";
  const claimed = mbbClaimedBy(w.id);
  const activeCat = mbbState.category || "all";
  const tabs = [{ id: "all", label: "All materials" }].concat(MBB_CATS);
  const ex = mbbState.extra[String(w.id)] || {};
  const myPhotos = mbbState.photos[String(w.id)] || [];
  const firstMat = lines.find((l) => l.ordered > 0) || lines[0];
  const quickBrand = firstMat.brands.includes(mbbBrandFor(w, firstMat)) ? mbbBrandFor(w, firstMat) : (firstMat.brands[0] || "Generic");
  const quickColours = mbbColoursFor(quickBrand);
  const quickColour = quickColours.includes(mbbColourFor(w, quickBrand)) ? mbbColourFor(w, quickBrand) : (quickColours[0] || "Standard");
  const truckLaw = mbbState.catalog?.truckLaw || {};
  return `<div class="card mb18" id="mbb-return-builder">
    <div class="card-head"><h3>${icon("truck")}Sell leftover roofing materials back</h3><div class="right btn-row mbb-quick-row"><span class="pill tiger">${ratePct}% of accepted value</span><button class="btn xs ${tdEligible ? "primary" : "ghost"}" type="button" data-action="mbb-delivery-pick" data-id="tool_delivery" data-mbb-quick="1">${icon("truck")}Use Tool Delivery Driver</button><button class="btn xs ${deliveryMethod === "self_drive" ? "primary" : "ghost"}" type="button" data-action="mbb-delivery-pick" data-id="self_drive" data-mbb-quick="1">${icon("truck")}I drive it myself</button><button class="btn xs ghost" type="button" data-action="mbb-refresh">${icon("transfer")}Refresh</button></div></div>
    <div class="small muted">Pick the job the material came from. Use the quick dropdown bar or tap Return on an item, add your condition photos, notes and truck load check, then send the request. Tiger Striped accepts or declines the materials. If Tiger Striped accepts, you get ${ratePct}% of the accepted material value plus 5% GST by Stripe after drop-off. If you chose Tool Delivery Driver and Tiger Striped accepts, you pay the flat $100 + GST $5 = $105 delivery fee before the driver takes the material. If Tiger Striped declines, you pay $0.</div>
    ${orders.length > 1 ? `<label class="field mt12" for="mbb-wo-pick"><span>Step 1 · Which job did the material come from?</span><select id="mbb-wo-pick" data-mbb-wo>${orders.map((o) => `<option value="${esc(o.id)}"${String(o.id) === String(w.id) ? " selected" : ""}>${esc(o.id)} · ${esc(o.address || "")}${o.city ? `, ${esc(o.city)}` : ""}</option>`).join("")}</select></label>` : `<div class="note mt12 tiny">Work order <b>${esc(w.id)}</b> · ${esc(w.address || "")}${w.city ? `, ${esc(w.city)}` : ""}</div>`}
    <form data-action="mbb-submit" data-wo="${esc(w.id)}" id="mbb-form-${wid}">
      <div class="between wrap mt14" style="gap:10px;align-items:flex-end">
        <div><b>Step 2 · Pick your materials</b><div class="tiny dim">All ${lines.length} roofing materials are here. Tap Return to add one, then set brand, colour and quantity. Extra material not on this job can still be returned at the same ${ratePct}% rate.</div></div>
        <div class="btn-row wrap mbb-cats" role="group" aria-label="Filter materials">
          ${tabs.map((c) => `<button type="button" class="btn xs ${activeCat === c.id ? "primary" : "ghost"}" data-action="mbb-cat" data-id="${esc(c.id)}" aria-pressed="${activeCat === c.id ? "true" : "false"}">${esc(c.label)}</button>`).join("")}
        </div>
      </div>
      <div class="mbb-slip mt10" id="mbb-slip" aria-live="polite">
        <div>
          <b>Return slip</b>
          <div class="tiny dim" data-mbb-slip-count>No materials picked yet</div>
        </div>
        <div class="mbb-slip-nums">
          <div><span class="tiny dim">New cost</span><b class="num" data-mbb-slip-new>$0.00</b></div>
          <div><span class="tiny dim">Buy-back ${ratePct}%</span><b class="num" data-mbb-slip-buy>$0.00</b></div>
          <div><span class="tiny dim">GST 5%</span><b class="num" data-mbb-slip-gst>$0.00</b></div>
          <div class="mbb-slip-total"><span class="tiny dim">You get paid</span><b class="num" data-mbb-slip-total>$0.00</b></div>
        </div>
      </div>
      <div class="card mt12 mbb-quickbar" data-mbb-quickbar="1">
        <b class="small">Quick pick · roofing material, brand and colour</b>
        <div class="grid g4 mt8">
          <label class="field mb0"><span>Roofing material</span>
            <select data-mbb-quick-mat aria-label="Quick pick roofing material">
              ${lines.map((l) => `<option value="${esc(l.id)}"${l.id === firstMat.id ? " selected" : ""}>${esc(l.label)} · ${esc(l.unit)}</option>`).join("")}
            </select>
          </label>
          <label class="field mb0"><span>Brand</span>
            <select data-mbb-quick-brand aria-label="Quick pick brand">
              ${firstMat.brands.map((b) => `<option value="${esc(b)}"${b === quickBrand ? " selected" : ""}>${esc(b)}</option>`).join("")}
            </select>
          </label>
          <label class="field mb0"><span>Colour</span>
            <select data-mbb-quick-colour aria-label="Quick pick colour">
              ${quickColours.map((c) => `<option value="${esc(c)}"${c === quickColour ? " selected" : ""}>${esc(c)}</option>`).join("")}
            </select>
          </label>
          <label class="field mb0"><span>Quantity</span>
            <input type="number" data-mbb-quick-qty min="0.5" step="0.5" value="1" aria-label="Quick pick quantity">
          </label>
        </div>
        <div class="btn-row mt8"><button class="btn sm primary" type="button" data-action="mbb-quick-add">${icon("check")}Add this material</button><span class="tiny dim">Fills the material card below with this brand, colour and quantity.</span></div>
      </div>
      <div class="mbb-catalog mt10" id="mbb-catalog" data-cat="${esc(activeCat)}">
        ${lines.map((l) => {
          const d = mbbDraftFor(w, l);
          const cat = mbbMatCategory(l);
          const onOrder = l.ordered > 0;
          const remaining = onOrder ? Math.max(0, Math.round((l.ordered - (claimed[l.id] || 0)) * 10) / 10) : null;
          const colours = mbbColoursFor(d.brand);
          const buyEach = l.cost * 0.5;
          return `<div class="mbb-card${d.picked ? " is-picked" : ""}" data-cat="${esc(cat)}">
            <div class="between gap8" style="align-items:flex-start">
              <div><b>${esc(l.label)}</b><div class="tiny dim">${esc(l.unit)} · ${esc(mbbCategoryLabel(cat))}</div></div>
              <span class="pill">${money(l.cost)} new</span>
            </div>
            <div class="mbb-pay"><span class="tiny dim">Tiger pays ${ratePct}%</span><b class="num">${money(buyEach)}</b><span class="tiny dim">per ${esc(l.unit)}</span></div>
            <div class="mbb-line tiny" data-mbb-line="${esc(l.id)}">${money(buyEach)} each</div>
            <div class="mbb-card-ctrls">
              <label class="mbb-return-btn" for="mbb-pick-${wid}-${esc(l.id)}"><input type="checkbox" id="mbb-pick-${wid}-${esc(l.id)}" data-mbb-pick="${esc(l.id)}"${d.picked ? " checked" : ""}><span>Return</span></label>
              <div class="mbb-qty-wrap">
                <button type="button" class="btn xs ghost mbb-step" data-action="mbb-step" data-id="${esc(l.id)}" data-delta="-1" aria-label="Less ${esc(l.label)}">−</button>
                <input type="number" data-mbb-qty="${esc(l.id)}" data-mbb-cost="${esc(l.cost)}" min="0"${remaining !== null ? ` max="${remaining}"` : ""} step="0.5" value="${esc(d.qty)}" placeholder="0" aria-label="Quantity of ${esc(l.label)}">
                <button type="button" class="btn xs ghost mbb-step" data-action="mbb-step" data-id="${esc(l.id)}" data-delta="1" aria-label="More ${esc(l.label)}">+</button>
              </div>
            </div>
            <div class="grid g2 mbb-pick-selects">
              <label class="field mb0" for="mbb-brand-${wid}-${esc(l.id)}"><span>Brand</span>
                <select id="mbb-brand-${wid}-${esc(l.id)}" data-mbb-brand="${esc(l.id)}" aria-label="Brand for ${esc(l.label)}">${l.brands.map((b) => `<option value="${esc(b)}"${b === d.brand ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>
              </label>
              <label class="field mb0" for="mbb-colour-${wid}-${esc(l.id)}"><span>Colour</span>
                <select id="mbb-colour-${wid}-${esc(l.id)}" data-mbb-colour="${esc(l.id)}" aria-label="Colour for ${esc(l.label)}">${colours.map((c) => `<option value="${esc(c)}"${c === d.colour ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>
              </label>
            </div>
            <div class="tiny dim">${remaining !== null ? `On ${esc(w.id)} order · ${numFmt(remaining)} × ${esc(l.unit)} left to return` : "Not on this work order · return extra material at the same price"}</div>
          </div>`;
        }).join("")}
      </div>
      <div class="card mt14" data-mbb-photo-box="1">
        <b>Step 3 · Condition photos, notes and truck load check</b>
        <div class="tiny dim mt4">Attach clear photos of the material so Tiger Striped can see its condition before accepting or declining. Then write any notes and confirm the load fits inside the truck box and is legal to carry.</div>
        <label class="field mt10" for="mbb-photos-${wid}"><span>Condition photos (1 to 6 photos)</span>
          <input id="mbb-photos-${wid}" type="file" accept="image/*" multiple data-mbb-photos>
        </label>
        <div class="mt8" data-mbb-photo-list="1">${mbbPhotoStrip(myPhotos, w.id)}</div>
        <label class="field mt10" for="mbb-notes-${wid}"><span>Notes for Tiger Striped</span>
          <textarea id="mbb-notes-${wid}" data-mbb-notes rows="2" placeholder="Condition, how the material was stored, pickup details, anything the office should know">${esc(ex.notes || "")}</textarea>
        </label>
      </div>
      <div class="card mt14" data-mbb-load-box="1" id="mbb-load-${wid}">
        <b>${icon("truck")} Truck box fit and legal load check</b>
        <div class="tiny dim mt4">${esc(truckLaw.summary || "The load must fit inside the truck box, stay within the truck GVWR, axle and tire ratings, and be tied down. Loads sticking out 1.5 m or more past the rear need a 300 mm red/orange flag by day or a red lamp at night. Truck plus load cannot be wider than 2.6 m without a permit.")}</div>
        <div class="grid g4 mt10">
          <label class="field mb0"><span>Truck box length (ft)</span><input type="number" data-mbb-box-length min="1" max="12" step="0.1" value="${esc(ex.boxLengthFt || "")}" placeholder="e.g. 6.5"></label>
          <label class="field mb0"><span>Longest material (ft)</span><input type="number" data-mbb-load-length min="1" max="24" step="0.1" value="${esc(ex.loadLengthFt || "")}" placeholder="e.g. 4"></label>
          <label class="field mb0"><span>Truck + load width (m)</span><input type="number" data-mbb-width-m min="1" max="2.6" step="0.1" value="${esc(ex.widthM || "2")}" placeholder="max 2.6"></label>
          <label class="field mb0"><span>Overhang past rear (m)</span><input type="number" data-mbb-overhang-m min="0" max="4" step="0.1" value="${esc(ex.overhangM || "0")}" placeholder="0 if none"></label>
        </div>
        <div class="grid g2 mt10">
          <div class="field mb0"><span>Estimated weight of selected materials</span><b class="num" data-mbb-est-weight>0 lb</b><div class="tiny dim">Adds up the approximate weight of each picked material.</div></div>
          <label class="field mb0"><span>Truck payload capacity (lb) from the door label</span><input type="number" data-mbb-capacity min="1" step="1" value="${esc(ex.capacityLb || "")}" placeholder="e.g. 1580"><input type="hidden" data-mbb-weight value="${esc(ex.weightLb || "")}"></label>
        </div>
        <div class="mt10" style="display:grid;gap:8px">
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-fits-${wid}" data-mbb-fits style="flex:none;width:auto;margin:2px 0 0"${ex.fitsBox ? " checked" : ""}><label for="mbb-fits-${wid}" style="flex:1;min-width:0;cursor:pointer">The material fits inside my truck box with the tailgate closed.</label></div>
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-legal-${wid}" data-mbb-legal style="flex:none;width:auto;margin:2px 0 0"${ex.legalWeight ? " checked" : ""}><label for="mbb-legal-${wid}" style="flex:1;min-width:0;cursor:pointer">The load is within my truck GVWR, axle ratings and tire ratings (not over payload).</label></div>
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-secured-${wid}" data-mbb-secured style="flex:none;width:auto;margin:2px 0 0"${ex.secured ? " checked" : ""}><label for="mbb-secured-${wid}" style="flex:1;min-width:0;cursor:pointer">The load is tied down so it cannot shift, slide, blow or fall off.</label></div>
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-flag-${wid}" data-mbb-flag style="flex:none;width:auto;margin:2px 0 0"${ex.flagAttached ? " checked" : ""}><label for="mbb-flag-${wid}" style="flex:1;min-width:0;cursor:pointer">If the load sticks out 1.5 m or more past the rear, I attached a red or orange flag at least 300 mm square (or a red lamp at night).</label></div>
        </div>
        <details class="mt10"><summary class="small"><b>Pickup load laws checked for Alberta</b></summary>
          <ul class="mbb-payout-list small mt8">${(truckLaw.checks || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
          <div class="tiny dim">Sources: ${(truckLaw.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(" · ")}</div>
        </details>
      </div>
      <div class="card mt14" data-mbb-delivery-box="1" data-same-city="${tdEligible ? "1" : "0"}" data-picked="${deliveryMethod}">
        <b class="mbb-delivery-title">${icon("truck")} Step 4 · How does the material get to the yard?</b>
        <div class="tiny dim mt4 mbb-delivery-city">Job city: ${esc(w.city || "not set")} · Yard city: ${esc(mbbYardCity(chosenLoc) || "not set")}. Tool Delivery Driver is available only when the buyer (yard) and seller (job) are in the same city.</div>
        <input type="hidden" id="mbb-delivery-${wid}" data-mbb-delivery value="${deliveryMethod}">
        <div class="mbb-delivery-picks mt8">
          <button type="button" class="mbb-delivery-pick ts-zzz${deliveryMethod === "self_drive" ? " on" : ""}" data-action="mbb-delivery-pick" data-id="self_drive" aria-pressed="${deliveryMethod === "self_drive" ? "true" : "false"}"><b>I drive it to the yard myself</b><span class="tiny dim mbb-pick-desc">No delivery fee. Bring the accepted material and your request number to the yard.</span><span class="tiny mbb-pick-price"><b>$0 delivery</b></span></button>
          <button type="button" class="mbb-delivery-pick ts-zzz${deliveryMethod === "tool_delivery" ? " on" : ""}" data-action="mbb-delivery-pick" data-id="tool_delivery" data-td-eligible="${tdEligible ? "1" : "0"}" aria-pressed="${deliveryMethod === "tool_delivery" ? "true" : "false"}"><b>Use Tool Delivery Driver</b><span class="tiny dim mbb-pick-desc">Same city only · flat $100 + GST $5 = $105</span><span class="tiny dim mbb-pick-desc">You pay the $105 only if Tiger Striped accepts the materials and the driver makes the delivery. Tiger Striped keeps $20 and the driver gets $80 only when that delivery happens. If declined, there is no fee, no driver and no payout. ${tdEligible ? "Available for this job and yard." : "Not available: job city and yard city do not match."}</span><span class="tiny mbb-pick-price"><b>${tdEligible ? "$105 only if accepted and delivered" : "Same city only"}</b></span></button>
        </div>
        <div class="tiny mt6" data-mbb-delivery-note="1">${deliveryMethod === "tool_delivery" ? "Tool Delivery Driver picked. You pay the flat $100 + GST $5 = $105 only if Tiger Striped accepts the materials and the driver makes the delivery. Tiger Striped keeps $20 and the driver gets $80 only when that delivery happens. If Tiger Striped declines, there is no fee, no driver and no payout." : "Self-drive picked. No delivery fee. Drive accepted material to the yard and show your request number."}</div>
        <div class="note mt8" data-mbb-driver-payout="1">${icon("truck")} <b>Delivery fee explained.</b>
          <ul class="mbb-payout-list">
            <li>The partner pays the flat $100 + GST $5 = $105 delivery fee only if Tiger Striped accepts and the driver makes the delivery. If declined, no fee, no driver and no payout.</li>
            <li>Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts and the driver makes the delivery.</li>
            <li>The driver takes the materials only if they fit the truck box and the load is legal and secured. The driver is paid when the run is complete: all four signatures on file and no damage note.</li>
            <li>Buy-back payout: 50% of the accepted material value plus 5% GST by Stripe after drop-off.</li>
          </ul>
        </div>
        <div class="tiny dim mt6" data-mbb-flat-offline="1">${esc(mbbOfflineNote())}</div>
      </div>
      <div class="grid g3 mt14">
        <label class="field" for="mbb-location-${wid}"><span>Step 5 · Drop-off yard</span>
          <select id="mbb-location-${wid}" data-mbb-location>
            ${locations.map((loc) => `<option value="${esc(loc.id)}"${chosenLoc && loc.id === chosenLoc.id ? " selected" : ""}>${esc(loc.name)} · ${esc(loc.address)}</option>`).join("")}
          </select>
        </label>
        <label class="field" for="mbb-signature-${wid}"><span>Sign the terms (type your full name)</span>
          <input id="mbb-signature-${wid}" data-mbb-signature type="text" placeholder="Your name" autocomplete="name" value="${esc(ex.signature || "")}">
        </label>
        <div class="field"><span>Your confirmations</span>
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-self-${wid}" data-mbb-selfdrive style="flex:none;width:auto;margin:2px 0 0"${ex.selfDrive ? " checked" : ""}><label for="mbb-self-${wid}" style="flex:1;min-width:0;cursor:pointer">I will load and drive the material to the yard myself (needed for self-drive only).</label></div>
          <div class="small mt8" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-terms-${wid}" data-mbb-terms style="flex:none;width:auto;margin:2px 0 0"${ex.terms ? " checked" : ""}><label for="mbb-terms-${wid}" style="flex:1;min-width:0;cursor:pointer">I read and accept the Material Buy Back terms and conditions.</label></div>
        </div>
      </div>
      <div class="note mt10">${icon("check")} <b>No fee is due now.</b> Tiger Striped reviews your photos, materials and load check, then accepts or declines. If accepted and you chose Tool Delivery Driver, you pay the $105 delivery fee on this page before the driver takes the materials. If declined, there is no fee, no driver and no payout.</div>
      <div class="btn-row mt12">
        <button class="btn primary" type="submit">${icon("check")}Send for Tiger Striped review</button>
        <button class="btn ghost" type="button" data-action="mbb-goto" data-id="mbb-my-requests">${icon("bill")}Track my returns</button>
        <button class="btn ghost" type="button" data-action="mbb-goto" data-id="mbb-docs">${icon("file")}Invoices &amp; receipts</button>
        <a class="btn ghost" href="#/books">${icon("bill")}Open my books</a>
      </div>
    </form>
  </div>`;
};
var mbbPartnerName = () => mbbState.data?.partner?.company || mbbState.data?.partner?.name || "Partner";
var mbbToday = () => typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
var mbbBlobBase64 = async (blob) => {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(binary);
};
var mbbTriggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
var mbbSendDoc = async (payload, blob, filename) => {
  mbbState.notice = "";
  mbbState.formError = "";
  const pdfBase64 = await mbbBlobBase64(blob);
  const res = await mbbRequest("/api/buyback/documents", { method: "POST", body: { ...payload, filename, pdfBase64 } });
  if (!res.ok) {
    mbbState.formError = res.data?.error || "The PDF could not be sent to Tiger Striped.";
    toast("Document not sent", mbbState.formError, "warn");
    return false;
  }
  const doc = res.data?.document || {};
  const sent = res.data?.email?.sent || 0;
  mbbState.notice = `${doc.kind === "receipt" ? "Receipt" : "Invoice"} ${doc.number || doc.id || ""} PDF sent to Tiger Striped owner (${sent} email${sent === 1 ? "" : "s"} sent) and added to owner notifications on site.`;
  toast("PDF sent to Tiger Striped", mbbState.notice, "ok");
  await mbbLoad(true);
  return true;
};
var mbbWorkTotal = (w) => {
  let v = 0;
  try {
    if (typeof contractValueFor === "function") v = Number(contractValueFor(w)) || 0;
  } catch {}
  if (!(v > 0)) v = Number(w?.contractorAmount || w?.contractValue || w?.auction?.winningBid || w?.auction?.winAmount || w?.estimate || 0) || 0;
  return Math.round(v * 100) / 100;
};
var mbbWorkIsFinished = (w) => Boolean(w && (["complete", "completed"].includes(String(w.status || "").toLowerCase()) || w.completedAt || w.contractorPaidAt));
var mbbInvoiceDocForWork = (w) => {
  const total = mbbWorkTotal(w);
  const holdback = Math.round(total * 0.1 * 100) / 100;
  const cash = Math.round((total - holdback) * 100) / 100;
  const paid = Boolean(w.contractorPaidAt);
  return {
    id: `PINV-${String(w.id || "WO").replace(/[^A-Za-z0-9_-]/g, "-")}`,
    issued: mbbToday(),
    company: mbbPartnerName(),
    partnerId: mbbState.data?.partner?.id || "",
    email: mbbState.data?.partner?.email || get()?.auth?.email || "",
    workOrderId: w.id || "",
    jobAddress: w.address || "",
    jobCity: w.city || "",
    trade: w.trade || "roofing",
    amount: total,
    holdback,
    cash,
    paid,
    paidAt: w.contractorPaidAt || "",
    paidAmount: paid ? Math.round(Number(w.contractorPaidAmount || cash || total) * 100) / 100 : 0,
    payoutId: w.contractorPayoutId || w.payoutId || "",
    status: paid ? "Paid" : "Awaiting payment from Tiger Striped",
    note: `Finished work on work order ${w.id || ""}${w.address ? ` · ${w.address}` : ""}`
  };
};
var mbbReceiptDocForWork = (w) => {
  const paid = Math.round(Number(w.contractorPaidAmount || mbbWorkTotal(w) || 0) * 100) / 100;
  return {
    id: `PREC-${String(w.id || "WO").replace(/[^A-Za-z0-9_-]/g, "-")}`,
    issued: mbbToday(),
    company: mbbPartnerName(),
    partnerId: mbbState.data?.partner?.id || "",
    email: mbbState.data?.partner?.email || get()?.auth?.email || "",
    workOrderId: w.id || "",
    categoryLabel: "Finished work receipt",
    lines: [{ label: `Contract labour · ${w.id || ""}${w.address ? ` · ${w.address}` : ""}`, amount: paid }],
    subtotal: paid,
    gst: 0,
    total: paid,
    paidAt: w.contractorPaidAt || mbbToday(),
    method: "Direct deposit",
    paymentRef: w.contractorPayoutId || w.payoutId || "",
    note: `Payment received for finished work on work order ${w.id || ""}`
  };
};
var mbbBuybackDocFor = (r, kind) => {
  const isReceipt = kind === "receipt";
  const buybackLines = (r.lines || []).map((l) => ({ label: `${numFmt(l.qty)} ${l.unit} ${l.label} (${l.brand}, ${l.colour})`, qty: "", unit: "", amount: Number(l.buyback) || 0 }));
  const paid = r.payout?.status === "paid" || r.status === "paid";
  return {
    id: `${isReceipt ? "PREC" : "PINV"}-${String(r.id || "MBB").replace(/[^A-Za-z0-9_-]/g, "-")}`,
    issued: mbbToday(),
    company: mbbPartnerName(),
    partnerId: mbbState.data?.partner?.id || "",
    email: mbbState.data?.partner?.email || get()?.auth?.email || "",
    workOrderId: r.woId || "",
    requestId: r.id || "",
    categoryLabel: "Material Buy Back",
    lines: buybackLines,
    subtotal: Number(r.buybackValue) || 0,
    gst: Number(r.gst) || 0,
    total: Number(r.totalPayout) || 0,
    paidAt: r.payout?.paidAt || r.droppedOffAt || mbbToday(),
    method: "Stripe transfer",
    paymentRef: r.payout?.transferId || "",
    status: paid ? "Paid via Stripe" : "Accepted by Tiger Striped · awaiting payout after drop-off",
    note: r.notes || `Material Buy Back ${r.id || ""} · work order ${r.woId || ""}`
  };
};
var mbbFeeDocFor = (r) => ({
  id: `PREC-FEE-${String(r.id || "MBB").replace(/[^A-Za-z0-9_-]/g, "-")}`,
  issued: mbbToday(),
  company: mbbPartnerName(),
  partnerId: mbbState.data?.partner?.id || "",
  email: mbbState.data?.partner?.email || get()?.auth?.email || "",
  workOrderId: r.woId || "",
  requestId: r.id || "",
  categoryLabel: "Delivery fee receipt",
  lines: [{ label: "Tool Delivery flat $100 + GST $5 = $105 · Tiger Striped keeps $20 · driver gets $80 only when the driver makes the delivery", amount: 100 }],
  subtotal: 100,
  gst: 5,
  total: 105,
  paidAt: r.deliveryFee?.paidAt || mbbToday(),
  method: r.deliveryFee?.method || "Stripe card",
  paymentRef: r.deliveryFee?.ref || "",
  note: `Partner paid the $105 Material Buy Back delivery fee for ${r.id || ""} after Tiger Striped accepted the materials.`
});
var mbbDocsCard = () => {
  const docs = mbbState.data?.documents || [];
  const requests = mbbState.data?.requests || [];
  const finished = mbbOrders().filter(mbbWorkIsFinished);
  const bought = requests.filter((r) => ["accepted", "ready", "dropped_off", "paid"].includes(r.status));
  return `<div class="card mb18" id="mbb-docs">
    <div class="card-head"><h3>${icon("bill")}Invoices &amp; receipts to Tiger Striped</h3><div class="right small dim">PDF · emailed to gutterwatermouse@gmail.com and shown to the owner on site</div></div>
    <div class="small muted">Send a PDF invoice to Tiger Striped for finished work, or for material buy back that Tiger Striped bought. Send a receipt when you receive a payment. Every PDF goes to the administrators at gutterwatermouse@gmail.com and creates an owner notification on the site.</div>
    ${mbbState.notice ? `<div class="note ok mt10">${esc(mbbState.notice)}</div>` : ""}
    ${mbbState.formError ? `<div class="note warn mt10">${esc(mbbState.formError)}</div>` : ""}
    <div class="mt10"><b class="small">Finished work · invoice Tiger Striped</b>
      ${finished.length ? `<div class="mbb-doc-list mt6">${finished.map((w) => {
        const total = mbbWorkTotal(w);
        const paid = Boolean(w.contractorPaidAt);
        return `<div class="between wrap gap8 mbb-doc-row"><div><b>${esc(w.id)}</b> · ${esc(w.address || "")}${w.city ? `, ${esc(w.city)}` : ""}<div class="tiny dim">Finished work · contract value ${money(total)}${paid ? ` · paid ${money(Number(w.contractorPaidAmount) || total)}` : " · awaiting payment"}</div></div><div class="btn-row wrap"><button class="btn xs primary" type="button" data-action="mbb-work-invoice" data-id="${esc(w.id)}"${total > 0 ? "" : " disabled"}>${icon("bill")}Invoice finished work</button>${paid ? `<button class="btn xs ghost" type="button" data-action="mbb-work-receipt" data-id="${esc(w.id)}">${icon("file")}Receipt</button>` : ""}</div></div>`;
      }).join("")}</div>` : `<div class="tiny dim mt4">No finished work orders yet. When a job is finished, invoice it here.</div>`}
    </div>
    <div class="mt12"><b class="small">Material Buy Back · invoice or receipt</b>
      ${bought.length ? `<div class="mbb-doc-list mt6">${bought.map((r) => {
        const paid = r.payout?.status === "paid" || r.status === "paid";
        const feePaid = r.deliveryFee?.status === "paid";
        return `<div class="between wrap gap8 mbb-doc-row"><div><b>${esc(r.id)}</b> · work order ${esc(r.woId)}<div class="tiny dim">${esc(r.status === "accepted" ? "Accepted · fee due" : r.status === "ready" ? "Accepted · ready for delivery" : r.status === "dropped_off" ? "Dropped off · payout pending" : "Paid via Stripe")} · buy-back ${money(r.buybackValue)} + GST ${money(r.gst)} = ${money(r.totalPayout)}</div></div><div class="btn-row wrap"><button class="btn xs primary" type="button" data-action="mbb-buyback-invoice" data-id="${esc(r.id)}">${icon("bill")}Invoice buyback</button>${paid ? `<button class="btn xs ghost" type="button" data-action="mbb-buyback-receipt" data-id="${esc(r.id)}">${icon("file")}Receipt payout</button>` : ""}${feePaid ? mbbPersonalFees(r) : ""}</div></div>`;
      }).join("")}</div>` : `<div class="tiny dim mt4">No accepted buy backs yet. Once Tiger Striped accepts the materials, you can invoice the buy back here.</div>`}
    </div>
    ${docs.length ? `<div class="mt12"><b class="small">PDFs sent to Tiger Striped</b><div class="tbl-wrap mt6"><table class="tbl compact"><thead><tr><th>Document</th><th>Type</th><th>For</th><th class="r">Total</th><th>Sent</th><th>Email</th><th>PDF</th></tr></thead><tbody>${docs.map((d) => `<tr><td><b>${esc(d.kind === "receipt" ? "Receipt" : "Invoice")} ${esc(d.number || "")}</b><div class="tiny dim">${esc(d.id)}</div></td><td>${esc(d.category === "work" ? "Finished work" : d.category === "delivery_fee" ? "Delivery fee receipt" : "Material Buy Back")}</td><td>${esc(d.requestId || d.woId || "")}</td><td class="r num">${money(d.total)}</td><td>${esc(String(d.at || "").slice(0, 10))}</td><td class="tiny">${d.email?.sent ? `${d.email.sent} sent` : (d.email?.failed ? `${d.email.failed} failed` : "stored")}</td><td><button class="btn xs ghost" type="button" data-action="mbb-doc-pdf" data-id="${esc(d.id)}">${icon("download")}PDF</button></td></tr>`).join("")}</tbody></table></div></div>` : ""}
  </div>`;
};
var mbbPartnerView = () => {
  const data = mbbState.data || {};
  const partner = data.partner || {};
  const summary = data.summary || {};
  const requests = data.requests || [];
  const filings = data.filings || [];
  const orders = mbbOrders();
  const ratePct = Number(mbbState.catalog?.ratePct) || 50;
  const paidTotal = Number(summary.paidTotal) || 0;
  const pendingTotal = Number(summary.pendingTotal) || 0;
  const qtyReturned = Number(summary.qtyReturned) || 0;
  return `<div class="card mb18 mbb-wallet">
    <div class="card-head"><h3>${icon("wallet")}Your buy-back wallet</h3><div class="right btn-row"><span class="pill ${partner.stripeReady ? "ok" : "warn"}">${partner.stripeReady ? "Stripe payout account on file" : "Stripe payout account needed"}</span><button class="btn xs ghost" type="button" data-action="mbb-refresh">${icon("transfer")}Refresh</button></div></div>
    <div class="grid g4">
      ${stat({ k: "Paid to you", v: money(paidTotal), s: `${summary.paidCount || 0} Stripe payout${(summary.paidCount || 0) === 1 ? "" : "s"} settled`, tone: "ok" })}
      ${stat({ k: "Waiting to pay", v: money(pendingTotal), s: `${summary.pendingCount || 0} dropped off · payout retry`, tone: pendingTotal ? "accent" : "" })}
      ${stat({ k: "Open returns", v: String(summary.openCount || 0), s: `${summary.requests || 0} request${(summary.requests || 0) === 1 ? "" : "s"} in all`, tone: "accent" })}
      ${stat({ k: "Material returned", v: numFmt(qtyReturned), s: `${money(Number(summary.buybackValue) || 0)} buy-back value` })}
    </div>
    <div class="small muted mt10">${partner.stripeReady ? `Tiger Striped accepts or declines your request. If accepted, pay the $105 delivery fee on this page when you chose Tool Delivery Driver, then the office confirms drop-off and Stripe sends your payout (${ratePct}% of accepted material value plus 5% GST) to the payout account on file.` : "No Stripe payout account is on file yet. Ask the office to add one before drop-off, or the payout stays pending until it is added."}${Number(summary.feeDueCount) > 0 ? ` <b>${summary.feeDueCount} accepted request${summary.feeDueCount === 1 ? "" : "s"} waiting for the $105 delivery fee.</b>` : ""}</div>
    ${mbbState.notice ? `<div class="note ok mt10">${esc(mbbState.notice)}</div>` : ""}
    ${mbbState.formError ? `<div class="note warn mt10">${esc(mbbState.formError)}</div>` : ""}
    <div class="btn-row mt12">
      ${orders.length ? `<button class="btn primary sm" type="button" data-action="mbb-goto" data-id="mbb-return-builder">${icon("truck")}Pick materials to return</button>` : ""}
      <button class="btn ghost sm" type="button" data-action="mbb-goto" data-id="mbb-my-requests">${icon("bill")}Track my returns</button>
    </div>
  </div>
  ${orders.length ? mbbPartnerForm() : `<div class="card mb18"><div class="card-head"><h3>${icon("archive")}No work orders to sell from yet</h3></div><div class="small muted">Leftover material can be sold back from a work order your company won. When a job is complete, open this screen again.</div></div>`}
  ${mbbTermsCard()}
  <div class="card mb18" id="mbb-my-requests">
    <div class="card-head"><h3>${icon("bill")}My buy-back requests</h3><div class="right small dim">${requests.length} request${requests.length === 1 ? "" : "s"}</div></div>
    ${requests.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Request</th><th>Materials</th><th class="r">Buy-back</th><th class="r">Payout</th><th>Status</th><th>Delivery / fee</th><th>Actions</th></tr></thead><tbody>
      ${requests.map((r) => {
        const feePaid = r.deliveryFee?.status === "paid";
        const bought = ["accepted", "ready", "dropped_off", "paid"].includes(r.status);
        const paid = r.payout?.status === "paid" || r.status === "paid";
        return `<tr><td><b>${esc(r.id)}</b><div class="tiny dim">${esc(String(r.createdAt || "").slice(0, 10))}</div></td><td class="small">${mbbLinesSummary(r)}${r.notes ? `<div class="tiny dim">Notes: ${esc(r.notes)}</div>` : ""}<div class="tiny dim">${mbbLoadSummary(r)}</div><div class="mt6">${mbbPhotoStrip(r.photos || [])}</div></td><td class="r num">${money(r.buybackValue)}<div class="tiny dim">GST ${money(r.gst)}</div></td><td class="r num"><b>${money(r.totalPayout)}</b></td><td>${mbbStatusPill(r.status)}${mbbTracker(r)}${r.review?.note ? `<div class="tiny dim">${esc(r.review.note)}</div>` : ""}${r.payout?.status === "paid" && r.payout?.transferId ? `<div class="tiny dim">Stripe ${esc(r.payout.transferId)}</div>` : ""}${r.payout?.error ? `<div class="tiny dim">${esc(r.payout.error)}</div>` : ""}</td><td class="small">${r.deliveryMethod === "tool_delivery" ? `Tool Delivery Driver<div class="tiny dim">${esc(mbbFeeLabel(r))}</div>` : `Drive to yard<div class="tiny dim">${esc(r.locationName || "")}</div>`}<div class="tiny dim">${esc(r.locationAddress || "")}</div></td><td class="small"><div class="btn-row wrap">${r.status === "accepted" && r.deliveryMethod === "tool_delivery" && !feePaid ? `<button class="btn xs primary" type="button" data-action="mbb-pay-fee" data-id="${esc(r.id)}">${icon("wallet")}Pay $105 delivery fee</button>` : ""}${bought ? `<button class="btn xs ${r.status === "accepted" ? "ghost" : "primary"}" type="button" data-action="mbb-buyback-invoice" data-id="${esc(r.id)}">${icon("bill")}Invoice buyback</button>` : ""}${paid ? `<button class="btn xs ghost" type="button" data-action="mbb-buyback-receipt" data-id="${esc(r.id)}">${icon("file")}Receipt</button>` : ""}${feePaid ? mbbPersonalFees(r) : ""}</div>${r.status === "accepted" ? `<div class="tiny dim mt4">Tiger Striped accepted the materials. Pay the $105 delivery fee to release them to the driver.</div>` : ""}${r.status === "ready" && r.deliveryMethod === "tool_delivery" ? `<div class="tiny dim mt4">Fee paid. The driver can take the materials to ${esc(r.locationName || "the yard")}.</div>` : ""}</td></tr>`;
      }).join("")}
    </tbody></table></div>` : `<div class="small muted">No buy-back requests yet. Use a work order form above to send the first one.</div>`}
  </div>
  ${mbbDocsCard()}
  <div class="card mb18" id="mbb-my-filings">
    <div class="card-head"><h3>${icon("file")}My filed buy-backs</h3><div class="right small dim">${filings.length} filed</div></div>
    ${filings.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Filing</th><th>Request</th><th>Work order</th><th>Filed</th><th class="r">Payout</th></tr></thead><tbody>${filings.map((f) => `<tr><td>${esc(f.id)}<div class="tiny dim">${esc(f.path || "")}</div></td><td>${esc(f.requestId)}</td><td>${esc(f.woId)}</td><td>${esc(String(f.filedAt || "").slice(0, 10))}</td><td class="r num">${money(f.totalPayout)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted">A filing is created when the office confirms your drop-off.</div>`}
  </div>`;
};
var mbbRequestCard = (r, office) => {
  const feePaid = r.deliveryFee?.status === "paid";
  const canReview = office && r.status === "submitted";
  const showAcceptQty = (office && r.status === "submitted") || (office && r.status === "accepted");
  const lineRows = (r.lines || []).map((l) => {
    const base = `<div>${numFmt(l.qty)} ${esc(l.unit)} ${esc(l.label)} · ${esc(l.brand)} · ${esc(l.colour)} <b>${money(l.buyback)}</b></div>`;
    if (!showAcceptQty) return base;
    return `<div class="mbb-accept-line"><span>${esc(l.label)} · ${esc(l.brand)} · ${esc(l.colour)} · requested ${numFmt(l.qty)} ${esc(l.unit)} · ${money(l.buyback)}</span><label class="tiny">Accept qty <input type="number" data-mbb-accept-req="${esc(r.id)}" data-mbb-accept-mat="${esc(l.materialId)}" min="0" max="${esc(l.qty)}" step="0.5" value="${esc(l.qty)}"></label></div>`;
  }).join("");
  return `<div class="card mb12" data-mbb-request-card="${esc(r.id)}">
  <div class="card-head"><h3>${esc(r.id)} · ${esc(r.woId)}</h3><div class="right">${mbbStatusPill(r.status)}</div></div>
  <div class="small muted">${esc(r.partnerCompany || "")}${r.partnerEmail ? ` · ${esc(r.partnerEmail)}` : ""} · ${esc(r.woAddress || "")}</div>
  <div class="small mt8">${lineRows}</div>
  <div class="small mt8">New cost ${money(r.totalNewCost)} · Buy-back 50% ${money(r.buybackValue)} + GST ${money(r.gst)} = <b>${money(r.totalPayout)}</b></div>
  ${r.notes ? `<div class="note mt8">${icon("file")} <b>Partner notes:</b> ${esc(r.notes)}</div>` : ""}
  <div class="mt8"><b class="small">Condition photos (${(r.photos || []).length})</b>${mbbPhotoStrip(r.photos || [])}</div>
  <div class="tiny dim mt6">${mbbLoadSummary(r)}</div>
  <div class="small mt8"><b>Delivery:</b> ${r.deliveryMethod === "tool_delivery" ? `Tool Delivery Driver · same city · flat $100 + GST $5 = $105 paid by partner only if accepted and delivered · Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts and the driver makes the delivery · if declined, no fee, no driver and no payout` : `Partner drives to ${esc(r.locationName || "")} (${esc(r.locationAddress || "")})`}</div>
  <div class="small ${feePaid ? "" : "mt4"}"><b>Fee:</b> ${mbbFeeLabel(r)}</div>
  ${mbbTracker(r)}
  <div class="tiny dim mt6">Terms ${esc(r.terms?.version || "")} signed by ${esc(r.terms?.signature || "")}${r.review?.decision && r.review.decision !== "pending" ? ` · reviewed ${esc(r.review.decision)} by ${esc(r.review.by || "")}` : ""}${r.review?.note ? ` · ${esc(r.review.note)}` : ""}${r.filingId ? ` · filing ${esc(r.filingId)}` : ""}${r.accounting?.feeEntryId ? ` · fee book ${esc(r.accounting.feeEntryId)}` : ""}${r.accounting?.officeEntryId ? ` · Tiger books ${esc(r.accounting.officeEntryId)}` : ""}${r.accounting?.partnerEntryId ? ` · partner book ${esc(r.accounting.partnerEntryId)}` : ""}</div>
  ${r.payout?.error ? `<div class="note warn mt8">Stripe: ${esc(r.payout.error)}</div>` : ""}
  ${r.payout?.status === "paid" ? `<div class="note ok mt8">Paid by Stripe ${money(r.payout.amount)} · transfer ${esc(r.payout.transferId || "")} · ${esc(String(r.payout.paidAt || "").slice(0, 16).replace("T", " "))}</div>` : ""}
  ${canReview ? `<div class="btn-row wrap mt10"><button class="btn sm primary" type="button" data-action="mbb-review" data-id="${esc(r.id)}" data-decision="accept">${icon("check")}Accept materials</button><button class="btn sm ghost" type="button" data-action="mbb-review" data-id="${esc(r.id)}" data-decision="decline">${icon("alert")}Decline materials</button></div><div class="tiny dim mt4">Accepting uses the accept quantities above and makes the $105 delivery fee due to the partner only if Tool Delivery Driver was chosen. Declining means the partner pays $0.</div>` : ""}
  ${office && r.status === "accepted" && r.deliveryMethod === "tool_delivery" && !feePaid ? `<div class="note warn mt8">${icon("wallet")} The partner must pay the $105 delivery fee on their page before the driver takes the materials. If the partner pays cash or e-transfer at the yard, record it here.</div><div class="btn-row wrap mt8"><button class="btn sm primary" type="button" data-action="mbb-fee-record" data-id="${esc(r.id)}">${icon("check")}Mark $105 delivery fee paid (cash/e-transfer)</button></div>` : ""}
  ${office && r.status === "ready" ? `<div class="btn-row wrap mt10"><button class="btn sm primary" type="button" data-action="mbb-dropoff" data-id="${esc(r.id)}">${icon("check")}Confirm drop-off and pay 50% + GST via Stripe</button></div>` : ""}
  ${office && r.status === "dropped_off" ? `<div class="btn-row wrap mt10"><button class="btn sm primary" type="button" data-action="mbb-payout" data-id="${esc(r.id)}">${icon("wallet")}Retry Stripe payout</button></div>` : ""}
</div>`;
};
var mbbOfficeDocsCard = () => {
  const docs = mbbState.data?.documents || [];
  return `<div class="card mb18" id="mbb-owner-docs">
    <div class="card-head"><h3>${icon("bill")}Owner notifications · partner invoices &amp; receipts</h3><div class="right"><span class="pill ${docs.length ? "tiger" : ""}">${docs.length} PDF${docs.length === 1 ? "" : "s"}</span></div></div>
    <div class="small muted">Every invoice and receipt sent from a partner page lands here for the owner and administrators. The PDF is emailed to gutterwatermouse@gmail.com and an owner notification is added to the office inbox.</div>
    ${docs.length ? `<div class="tbl-wrap mt10"><table class="tbl compact" id="mbb-doc-table"><thead><tr><th>Document</th><th>Kind</th><th>For</th><th>Partner</th><th class="r">Total</th><th>Received</th><th>Email to owner</th><th>PDF</th></tr></thead><tbody>${docs.map((d) => `<tr><td><b>${esc(d.number || d.id)}</b><div class="tiny dim">${esc(d.id)} · ${esc(d.filename || "")}</div></td><td>${esc(d.kind === "receipt" ? "Receipt" : "Invoice")}<div class="tiny dim">${esc(d.category === "work" ? "Finished work" : d.category === "delivery_fee" ? "Delivery fee receipt" : "Material Buy Back")}</div></td><td>${esc(d.requestId || d.woId || "")}</td><td>${esc(d.partnerCompany || "")}<div class="tiny dim">${esc(d.partnerEmail || "")}</div></td><td class="r num">${money(d.total)}<div class="tiny dim">GST ${money(d.gst)}</div></td><td>${esc(String(d.at || "").slice(0, 10))}</td><td class="tiny">${d.email?.sent ? `${d.email.sent} sent${d.email.failed ? ` · ${d.email.failed} failed` : ""}` : (d.email?.failed ? `${d.email.failed} failed` : "recorded")}<div class="tiny dim">${(d.email?.recipients || []).map((x) => `${esc(x.to)} ${x.ok ? "sent" : "failed"}`).join(" · ")}</div></td><td><button class="btn xs primary" type="button" data-action="mbb-doc-pdf" data-id="${esc(d.id)}">${icon("download")}PDF</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted mt10">No partner invoices or receipts yet. When a partner sends one, it appears here and creates an owner notification.</div>`}
  </div>`;
};
var mbbOfficeView = () => {
  const data = mbbState.data || {};
  const summary = data.summary || {};
  const requests = data.requests || [];
  const stock = data.stock || { rows: [] };
  const movements = data.movements || [];
  const filings = data.filings || [];
  const pending = requests.filter((r) => ["submitted", "accepted", "ready", "dropped_off"].includes(r.status));
  const mats = Array.isArray(mbbState.catalog?.materials) ? mbbState.catalog.materials : [];
  const stockByMat = {};
  (stock.rows || []).forEach((s) => {
    const key = String(s.materialId || "");
    stockByMat[key] = Math.round(((stockByMat[key] || 0) + (Number(s.qtyOnHand) || 0)) * 10) / 10;
  });
  return `<div class="card mb18">
    <div class="card-head"><h3>${icon("truck")}Material Buy Back desk</h3><div class="right btn-row"><span class="pill tiger">50% of new cost</span><button class="btn xs ghost" type="button" data-action="mbb-download">${icon("download")}Download stock ledger CSV</button><button class="btn xs ghost" type="button" data-action="mbb-refresh">${icon("transfer")}Refresh</button></div></div>
    <div class="small muted">Partners send condition photos, materials, notes and a truck load check. Review each request: accept the materials (use the accept quantities) or decline. If accepted and Tool Delivery Driver was chosen, the partner pays the $105 delivery fee first. Confirm the drop-off only after the fee is paid or the partner drives in, then add the stock, file the request and send the Stripe payout of 50% of the accepted value plus GST. Tiger Striped books post the stock to 1300 Materials in progress and the GST to 1200.</div>
    ${mbbState.notice ? `<div class="note ok mt10">${esc(mbbState.notice)}</div>` : ""}
    ${mbbState.formError ? `<div class="note warn mt10">${esc(mbbState.formError)}</div>` : ""}
    <div class="grid g4 mt12">
      ${stat({ k: "Waiting review", v: String(summary.reviewCount || 0), s: `${summary.feeDueCount || 0} accepted · fee due`, tone: summary.reviewCount ? "accent" : "" })}
      ${stat({ k: "Paid via Stripe", v: money(Number(summary.paidTotal) || 0), s: `${summary.paidCount || 0} settled`, tone: "ok" })}
      ${stat({ k: "Stock value · buy-back", v: money(Number(summary.stockValueBuyback) || 0), s: `${summary.stockLines || 0} material lines on hand` })}
      ${stat({ k: "Stock value · new cost", v: money(Number(summary.stockValueNew) || 0), s: `${money(Number(summary.buybackValue) || 0)} bought back` })}
    </div>
  </div>
  ${mbbOfficeDocsCard()}
  <div class="card mb18" id="mbb-price-list">
    <div class="card-head"><h3>${icon("star")}All roofing materials · Tiger pays 50%</h3><div class="right small dim">${mats.length} materials</div></div>
    <div class="small muted mb10">Every roofing material is selectable in the partner return builder with a quick dropdown bar for material, brand and colour. This is what Tiger Striped pays back on accepted material: 50% of new cost plus 5% GST. Stock on hand updates when you confirm a drop-off.</div>
    <div class="mbb-rate-grid">
      ${mats.map((m) => `<div class="mbb-rate-card">
        <div class="between gap8" style="align-items:flex-start"><b>${esc(m.label)}</b><span class="pill tiger">${money(Number(m.cost) * 0.5)} back</span></div>
        <div class="tiny dim">${esc(m.unit)} · ${esc(mbbCategoryLabel(mbbMatCategory(m)))}</div>
        <div class="between tiny mt6"><span class="dim">New ${money(Number(m.cost))}</span><span>On hand <b class="num">${numFmt(stockByMat[m.id] || 0)}</b></span></div>
      </div>`).join("")}
    </div>
  </div>
  <div class="card mb18" id="mbb-pending">
    <div class="card-head"><h3>${icon("check")}Review, delivery fees, drop-offs and payouts</h3><div class="right small dim">${pending.length} open</div></div>
    ${pending.length ? pending.map((r) => mbbRequestCard(r, true)).join("") : `<div class="small muted">No requests are waiting. New partner requests appear here with photos, notes and load checks.</div>`}
  </div>
  <div class="card mb18" id="mbb-stock-ledger">
    <div class="card-head"><h3>${icon("archive")}Tiger Striped stock ledger</h3><div class="right small dim">${stock.lines || 0} lines · ${numFmt(stock.qtyTotal || 0)} units</div></div>
    ${(stock.rows || []).length ? `<div class="tbl-wrap"><table class="tbl compact" id="mbb-stock-table"><thead><tr><th>Material</th><th>Brand</th><th>Colour</th><th>Unit</th><th class="r">On hand</th><th class="r">New cost</th><th class="r">Buy-back cost</th><th class="r">Value at new</th><th class="r">Value at buy-back</th></tr></thead><tbody>
      ${(stock.rows || []).map((s) => `<tr><td>${esc(s.label)}</td><td><b>${esc(s.brand)}</b></td><td>${esc(s.colour)}</td><td class="small">${esc(s.unit)}</td><td class="r num"><b>${numFmt(s.qtyOnHand)}</b></td><td class="r num">${money(s.newCost)}</td><td class="r num">${money(s.buybackUnitCost)}</td><td class="r num">${money(s.valueNew)}</td><td class="r num">${money(s.valueBuyback)}</td></tr>`).join("")}
    </tbody>
    <tfoot><tr><th colspan="4">Total on hand</th><th class="r num">${numFmt(stock.qtyTotal || 0)}</th><th></th><th></th><th class="r num">${money(stock.valueNew)}</th><th class="r num">${money(stock.valueBuyback)}</th></tr></tfoot></table></div>` : `<div class="small muted">No stock yet. Confirm a partner drop-off to add material to the ledger.</div>`}
  </div>
  <div class="card mb18" id="mbb-all-requests">
    <div class="card-head"><h3>${icon("bill")}Buy-back register</h3><div class="right small dim">${requests.length} request${requests.length === 1 ? "" : "s"}</div></div>
    ${requests.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Request</th><th>Partner</th><th>Work order</th><th>Materials</th><th class="r">Buy-back</th><th class="r">Payout</th><th>Status</th><th>Books</th></tr></thead><tbody>
      ${requests.map((r) => {
        const feePaid = r.deliveryFee?.status === "paid";
        return `<tr><td><b>${esc(r.id)}</b><div class="tiny dim">${esc(String(r.createdAt || "").slice(0, 10))}</div><div class="btn-row wrap mt6">${r.status === "submitted" ? `<button class="btn xs primary" type="button" data-action="mbb-review" data-id="${esc(r.id)}" data-decision="accept">Accept</button><button class="btn xs ghost" type="button" data-action="mbb-review" data-id="${esc(r.id)}" data-decision="decline">Decline</button>` : ""}${r.status === "accepted" && r.deliveryMethod === "tool_delivery" && !feePaid ? `<button class="btn xs primary" type="button" data-action="mbb-fee-record" data-id="${esc(r.id)}">Mark $105 fee paid</button>` : ""}${r.status === "ready" ? `<button class="btn xs primary" type="button" data-action="mbb-dropoff" data-id="${esc(r.id)}">Confirm drop-off</button>` : ""}${r.status === "dropped_off" ? `<button class="btn xs primary" type="button" data-action="mbb-payout" data-id="${esc(r.id)}">Retry Stripe</button>` : ""}</div></td><td>${esc(r.partnerCompany || "")}</td><td>${esc(r.woId)}</td><td class="small">${mbbLinesSummary(r)}<div class="tiny dim">${esc(mbbFeeLabel(r))}</div></td><td class="r num">${money(r.buybackValue)}<div class="tiny dim">GST ${money(r.gst)}</div></td><td class="r num"><b>${money(r.totalPayout)}</b></td><td>${mbbStatusPill(r.status)}${mbbTracker(r)}${r.payout?.transferId ? `<div class="tiny dim">Stripe ${esc(r.payout.transferId)}</div>` : ""}${r.payout?.error ? `<div class="tiny dim">${esc(r.payout.error)}</div>` : ""}</td><td class="tiny">${r.accounting?.officeEntryId ? `Tiger ${esc(r.accounting.officeEntryId)}` : "—"}${r.accounting?.partnerEntryId ? `<br>Partner ${esc(r.accounting.partnerEntryId)}` : ""}${r.filingId ? `<br>${esc(r.filingId)}` : ""}</td></tr>`;
      }).join("")}
    </tbody></table></div>` : `<div class="small muted">No buy-back requests yet.</div>`}
  </div>
  <div class="card mb18" id="mbb-movements">
    <div class="card-head"><h3>${icon("transfer")}Stock movements</h3><div class="right small dim">${movements.length} recent</div></div>
    ${movements.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Movement</th><th>Date</th><th>In / out</th><th>Material</th><th>Brand</th><th>Colour</th><th class="r">Qty</th><th class="r">On hand after</th><th>Request</th><th>Work order</th><th>Partner</th></tr></thead><tbody>
      ${movements.map((m) => `<tr><td>${esc(m.id)}</td><td>${esc(String(m.at || "").slice(0, 10))}</td><td>${m.type === "in" ? "In · buy-back" : esc(m.type || "")}</td><td>${esc(m.label)} <span class="tiny dim">${esc(m.unit)}</span></td><td>${esc(m.brand)}</td><td>${esc(m.colour)}</td><td class="r num">${numFmt(m.qty)}</td><td class="r num">${numFmt(m.qtyAfter)}</td><td>${esc(m.requestId)}</td><td>${esc(m.woId)}</td><td>${esc(m.partnerCompany || "")}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="small muted">No stock movements yet.</div>`}
  </div>
  <div class="card mb18" id="mbb-filings">
    <div class="card-head"><h3>${icon("file")}Filing register</h3><div class="right small dim">${filings.length} filed</div></div>
    ${filings.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Filing</th><th>Folder path</th><th>Request</th><th>Work order</th><th>Partner</th><th class="r">Buy-back</th><th class="r">GST</th><th class="r">Payout</th><th>Filed</th><th>Filed by</th></tr></thead><tbody>
      ${filings.map((f) => `<tr><td><b>${esc(f.id)}</b></td><td>${esc(f.path || "")}</td><td>${esc(f.requestId)}</td><td>${esc(f.woId)}</td><td>${esc(f.partnerCompany || "")}</td><td class="r num">${money(f.buybackValue)}</td><td class="r num">${money(f.gst)}</td><td class="r num">${money(f.totalPayout)}</td><td>${esc(String(f.filedAt || "").slice(0, 10))}</td><td class="small">${esc(f.filedBy || "")}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="small muted">No filings yet. A filing is created when a drop-off is confirmed.</div>`}
  </div>
  ${mbbTermsCard()}`;
};
var mbbRootHtml = () => {
  const st = mbbState;
  if (st.loading && !st.loaded) return `<div class="card"><div class="card-head"><h3>${icon("truck")}Opening Material Buy Back…</h3></div><div class="small muted">This takes a moment.</div></div>`;
  if (st.error) return `<div class="card"><div class="card-head"><h3>${icon("alert")}Material Buy Back is locked</h3></div><div class="note warn mb10">${esc(st.error)}</div><div class="btn-row"><button class="btn ghost sm" type="button" data-action="mbb-refresh">${icon("transfer")}Try again</button></div></div>`;
  if (!st.loaded) return `<div class="card"><div class="card-head"><h3>${icon("truck")}Material Buy Back</h3></div><div class="small muted">Loading…</div></div>`;
  return mbbIsOffice() ? mbbOfficeView() : mbbPartnerView();
};
function materialBuyBack() {
  const key = mbbKey();
  if (mbbState.key !== key) mbbReset();
  if (!mbbState.loaded && !mbbState.loading) setTimeout(() => mbbLoad(false), 0);
  if (mbbState.loaded) setTimeout(() => { if (typeof mbbPreview === "function") mbbPreview(); }, 0);
  setTimeout(() => { if (typeof mbbCheckFeeReturn === "function") mbbCheckFeeReturn(); }, 80);
  return {
    title: "Material Buy Back",
    eyebrow: "Partner materials",
    html: `<div class="mbb-hero">
      <img src="photos/material-buyback-white-tiger.jpg?v=tb779" alt="A white tiger walking through the Tiger Striped yard with a bundle of roof shingles in its mouth" width="1392" height="752" loading="lazy" decoding="async">
      <div class="mbb-hero-copy">
        <span class="pill tiger">50% buy-back · every roofing material</span>
        <h2>Return it. We pay half.</h2>
        <div class="small">Attach condition photos, pick materials, brand and colour with quick dropdowns, confirm the truck load check, then Tiger Striped accepts or declines. Accepted material pays 50% plus GST; the partner pays the $105 delivery fee only if accepted.</div>
      </div>
    </div>
    <div class="page-head">
      <div>
        <h1>Material Buy Back</h1>
        <div class="lede">Sell leftover roofing materials from a finished work order back to Tiger Striped at 50% of the new material cost. Attach condition photos, pick each material, brand and colour quickly, add notes and pass the truck box and legal load check. Tiger Striped accepts or declines. If accepted, the partner pays the $105 delivery fee when Tool Delivery Driver is chosen, then Stripe pays 50% of the accepted value plus GST after drop-off. Send invoices and receipts as PDFs to the owner too.</div>
      </div>
    </div>
    <div id="mbb-root">${mbbRootHtml()}</div>`
  };
}
var mbbDownloadCsv = () => {
  const data = mbbState.data || {};
  if (!data.office) {
    toast("Office only", "The stock ledger CSV is for the Tiger Striped office.", "warn");
    return;
  }
  const cell = (v) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+@]/.test(s) || /^-(?![\\d.,])/.test(s)) s = `'${s}`;
    return /[",\\r\\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const line = (cells) => cells.map(cell).join(",");
  const fixed = (v) => (Number(v) || 0).toFixed(2);
  const lines = [];
  const todayStr = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
  const stock = data.stock || { rows: [] };
  lines.push(line(["Tiger Striped Material Buy Back stock ledger", todayStr]));
  lines.push("");
  lines.push("Stock on hand");
  lines.push(line(["Material", "Brand", "Colour", "Unit", "Qty on hand", "New cost", "Buy-back unit cost", "Value at new", "Value at buy-back"]));
  (stock.rows || []).forEach((s) => lines.push(line([s.label, s.brand, s.colour, s.unit, String(s.qtyOnHand), fixed(s.newCost), fixed(s.buybackUnitCost), fixed(s.valueNew), fixed(s.valueBuyback)])));
  lines.push(line(["Total", "", "", "", "", "", "", fixed(stock.valueNew), fixed(stock.valueBuyback)]));
  lines.push("");
  lines.push("Stock movements");
  lines.push(line(["Movement", "Date", "Type", "Material", "Brand", "Colour", "Unit", "Qty", "On hand after", "New cost", "Buy-back unit cost", "Line buy-back", "Request", "Work order", "Partner"]));
  (data.movements || []).forEach((m) => lines.push(line([m.id, String(m.at || "").slice(0, 10), m.type, m.label, m.brand, m.colour, m.unit, String(m.qty), String(m.qtyAfter), fixed(m.newCost), fixed(m.buybackUnitCost), fixed(m.lineBuyback), m.requestId, m.woId, m.partnerCompany])));
  lines.push("");
  lines.push("Buy-back register");
  lines.push(line(["Request", "Date", "Partner", "Work order", "Materials", "Buy-back", "GST", "Payout", "Status", "Stripe transfer", "Filing", "Tiger books", "Partner book", "Yard"]));
  (data.requests || []).forEach((r) => lines.push(line([
    r.id, String(r.createdAt || "").slice(0, 10), r.partnerCompany, r.woId,
    (r.lines || []).map((l) => `${l.qty} ${l.unit} ${l.label} (${l.brand}, ${l.colour})`).join("; "),
    fixed(r.buybackValue), fixed(r.gst), fixed(r.totalPayout), r.status, r.payout?.transferId || "", r.filingId || "",
    r.accounting?.officeEntryId || "", r.accounting?.partnerEntryId || "", r.locationName || ""
  ])));
  lines.push("");
  lines.push("Filing register");
  lines.push(line(["Filing", "Folder path", "Request", "Work order", "Partner", "Buy-back", "GST", "Payout", "Filed at", "Filed by"]));
  (data.filings || []).forEach((f) => lines.push(line([f.id, f.path, f.requestId, f.woId, f.partnerCompany, fixed(f.buybackValue), fixed(f.gst), fixed(f.totalPayout), String(f.filedAt || "").slice(0, 10), f.filedBy])));
  download(`tiger-striped-material-buyback-stock-${todayStr}.csv`, `\uFEFF${lines.join("\r\n")}\r\n`, "text/csv");
  toast("Download ready", "Stock ledger, movements, buy-back register and filings.", "ok");
};
var mbbEnsureDriverJob = (r) => {
  if (!r || r.deliveryMethod !== "tool_delivery" || r.deliveryFee?.status !== "paid" || typeof tdFlatCreateRequest !== "function") return "";
  const st = typeof get === "function" ? get() : null;
  const existing = ((st && st.toolDelivery && st.toolDelivery.requests) || []).find((x) => x && x.source === "Material Buy Back" && String(x.sourceRef || "") === String(r.id || ""));
  if (existing) return existing.id || "";
  const sellerCity = String(r.woAddress || "").split(",").pop().trim();
  const tdReq = tdFlatCreateRequest({
    source: "Material Buy Back", sourceLabel: "Material Buy Back", sourceRef: r.id || "",
    party: mbbPartnerName(), requestedByName: r.terms?.signature || mbbPartnerName(),
    email: mbbState.data?.partner?.email || (st && st.auth && st.auth.email) || "", phone: mbbState.data?.partner?.phone || "",
    sellerCity: sellerCity || r.locationCity || "", buyerCity: r.locationCity || sellerCity || "",
    pickupAddress: r.woAddress || "", dropoffAddress: r.locationAddress || "",
    tools: `Roofing material buy-back ${r.id || ""} (${r.woId || ""})`, toolCount: 1,
    notes: `Partner paid flat $105 ($100 + $5 GST) after Tiger Striped accepted; Tiger Striped keeps $20; driver gets $80 only when the driver makes the delivery. Load check: fits ${r.load?.boxLengthFt || "?"} ft truck box, about ${r.load?.estimatedWeightLb || "?"} lb, secured.`
  });
  if (!tdReq) return "";
  if (typeof save === "function") save();
  return tdReq.id || "";
};
var handlersMaterialBuyBack = {
  "mbb-delivery-pick": (id, el) => {
    const form = document.querySelector('form[data-action="mbb-submit"]');
    if (!form) return;
    const pick = String(id || "") === "tool_delivery" ? "tool_delivery" : "self_drive";
    const wo = mbbCurrentWo();
    const locationId = String(form.querySelector("[data-mbb-location]")?.value || "").trim();
    const loc = mbbLocationOf(locationId) || (mbbState.catalog?.locations || [])[0] || null;
    if (pick === "tool_delivery" && !mbbToolDeliveryEligible(wo, loc)) {
      toast("Same city only", `Tool Delivery Driver is available only when the work order city (${wo?.city || "not set"}) matches the yard city (${mbbYardCity(loc) || "not set"}). Pick a yard in the job city or drive the material yourself.`, "warn");
      return;
    }
    const input = form.querySelector("[data-mbb-delivery]");
    if (input) input.value = pick;
    document.querySelectorAll('[data-action="mbb-delivery-pick"]').forEach((btn) => {
      const on = String(btn.dataset.id || "") === pick;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (btn.classList.contains("btn")) {
        btn.classList.toggle("primary", on);
        btn.classList.toggle("ghost", !on);
      }
    });
    const box = form.querySelector("[data-mbb-delivery-box]");
    if (box) box.dataset.picked = pick;
    const note = form.querySelector("[data-mbb-delivery-note]");
    if (note) note.textContent = pick === "tool_delivery" ? "Tool Delivery Driver picked. You pay the flat $100 + GST $5 = $105 only if Tiger Striped accepts the materials and the driver makes the delivery. Tiger Striped keeps $20 and the driver gets $80 only when that delivery happens. If Tiger Striped declines, there is no fee, no driver and no payout." : "Self-drive picked. No delivery fee. Drive the accepted material to the yard and show your request number.";
    if (el && el.dataset && el.dataset.mbbQuick === "1" && box) box.scrollIntoView({ behavior: "smooth", block: "center" });
    mbbReadForm();
  },
  "mbb-refresh": async () => {
    mbbState.notice = "";
    mbbState.formError = "";
    await mbbLoad(true);
  },
  "mbb-cat": (id) => {
    mbbReadForm();
    mbbSetCategory(String(id || "all"));
  },
  "mbb-goto": (id) => {
    const target = String(id || "");
    setTimeout(() => {
      const el = document.getElementById(target);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  },
  "mbb-step": (id, el) => {
    const matId = String(id || "");
    const delta = Number(el?.dataset?.delta || 0);
    const form = el && el.closest ? el.closest("form") : null;
    const qtyEl = form ? form.querySelector(`[data-mbb-qty="${matId}"]`) : null;
    if (!form || !qtyEl) return;
    const next = Math.max(0, Math.round(((Number(qtyEl.value) || 0) + delta) * 10) / 10);
    const max = qtyEl.getAttribute("max");
    qtyEl.value = max !== null && max !== "" && Number.isFinite(Number(max)) ? String(Math.min(Number(max), next)) : String(next);
    const box = form.querySelector(`[data-mbb-pick="${matId}"]`);
    if (box && Number(qtyEl.value) > 0) box.checked = true;
    if (typeof mbbPreview === "function") mbbPreview();
  },
  "mbb-submit": async (id, el) => {
    const form = el && el.querySelector ? el : null;
    if (!form) return;
    const woId = String(form.dataset.wo || "").trim();
    mbbState.notice = "";
    mbbState.formError = "";
    const lines = [];
    form.querySelectorAll("[data-mbb-pick]:checked").forEach((box) => {
      const matId = String(box.dataset.mbbPick || "");
      const brandEl = form.querySelector(`[data-mbb-brand="${matId}"]`);
      const colourEl = form.querySelector(`[data-mbb-colour="${matId}"]`);
      const qtyEl = form.querySelector(`[data-mbb-qty="${matId}"]`);
      const qty = Number(qtyEl?.value || 0);
      if (qty > 0) lines.push({ materialId: matId, brand: brandEl?.value || "", colour: colourEl?.value || "", qty });
    });
    const termsEl = form.querySelector("[data-mbb-terms]");
    const selfEl = form.querySelector("[data-mbb-selfdrive]");
    const signature = String(form.querySelector("[data-mbb-signature]")?.value || "").trim();
    const locationId = String(form.querySelector("[data-mbb-location]")?.value || "").trim();
    const deliveryMethod = String(form.querySelector("[data-mbb-delivery]")?.value || "self_drive") === "tool_delivery" ? "tool_delivery" : "self_drive";
    const loc = mbbLocationOf(locationId);
    const wo = mbbOrders().find((x) => String(x.id) === woId) || mbbCurrentWo();
    const tdEligible = deliveryMethod === "tool_delivery" && mbbToolDeliveryEligible(wo, loc);
    const notes = String(form.querySelector("[data-mbb-notes]")?.value || "").trim();
    const photos = (mbbState.photos[woId] || []).slice(0, 6);
    const weightMap = {};
    (mbbState.catalog?.materials || []).forEach((m) => { weightMap[String(m.id)] = Number(m.weightLb) || 0; });
    const estimatedWeightLb = Math.round(lines.reduce((n, l) => n + (weightMap[l.materialId] || 0) * (Number(l.qty) || 0), 0));
    const numVal = (sel) => Number(String(form.querySelector(sel)?.value || "").trim());
    const load = {
      fitsBox: Boolean(form.querySelector("[data-mbb-fits]")?.checked),
      boxLengthFt: numVal("[data-mbb-box-length]"),
      loadLengthFt: numVal("[data-mbb-load-length]"),
      widthM: numVal("[data-mbb-width-m]"),
      overhangM: numVal("[data-mbb-overhang-m]") || 0,
      flagAttached: Boolean(form.querySelector("[data-mbb-flag]")?.checked),
      estimatedWeightLb,
      capacityLb: numVal("[data-mbb-capacity]"),
      legalWeight: Boolean(form.querySelector("[data-mbb-legal]")?.checked),
      secured: Boolean(form.querySelector("[data-mbb-secured]")?.checked)
    };
    const fail = (message, toastTitle) => {
      mbbState.formError = message;
      toast(toastTitle, message, "warn");
      mbbReadForm();
      mbbPaint();
    };
    if (!lines.length) { fail("Tick at least one leftover material and type its quantity above zero.", "Nothing picked yet"); return; }
    if (!photos.length) { fail("Attach at least one condition photo of the material so Tiger Striped can see its condition.", "Photos needed"); return; }
    if (signature.length < 2) { fail("Type your name to sign the Material Buy Back terms and conditions.", "Signature needed"); return; }
    if (!termsEl?.checked) { fail("Tick the box to accept the Material Buy Back terms and conditions.", "Accept the terms"); return; }
    if (!locationId) { fail("Pick the Tiger Striped yard where the material will go.", "Pick a yard"); return; }
    if (deliveryMethod === "tool_delivery" && !tdEligible) {
      fail(`Tool Delivery Driver is available only when the work order city (${wo?.city || "not set"}) matches the yard city (${mbbYardCity(loc) || "not set"}). Pick a yard in the job city or drive the material yourself.`, "Same city only");
      return;
    }
    if (deliveryMethod === "self_drive" && !selfEl?.checked) {
      fail("Confirm that you will load and drive the material to the yard yourself, or pick the same-city Tool Delivery Driver option.", "Self-drive confirmation needed");
      return;
    }
    if (!load.fitsBox) { fail("Confirm the material fits inside the truck box with the tailgate closed.", "Box fit needed"); return; }
    if (!(load.boxLengthFt > 0 && load.boxLengthFt <= 12)) { fail("Type your truck box length in feet (between 1 and 12).", "Truck box length needed"); return; }
    if (!(load.loadLengthFt > 0 && load.loadLengthFt <= 24)) { fail("Type the longest material length in feet (between 1 and 24).", "Material length needed"); return; }
    if (load.loadLengthFt > load.boxLengthFt) { fail(`The longest material (${load.loadLengthFt} ft) is longer than the truck box (${load.boxLengthFt} ft). It does not fit in the box.`, "Does not fit the truck box"); return; }
    if (!(load.widthM > 0)) { fail("Type the truck plus load width in metres.", "Width needed"); return; }
    if (load.widthM > 2.6) { fail("The truck plus load cannot be wider than 2.6 m without a permit under Alberta Vehicle Equipment Regulation s. 66.", "Too wide"); return; }
    if (load.overhangM > 4) { fail("Type how far the load sticks out past the rear, up to 4 m.", "Overhang check"); return; }
    if (load.overhangM >= 1.5 && !load.flagAttached) { fail("A load that sticks out 1.5 m or more past the rear needs a red or orange flag at least 300 mm square by day, or a red lamp at night. Attach it and confirm.", "Overhang flag needed"); return; }
    if (!(load.capacityLb > 0)) { fail("Type your truck payload capacity in pounds from the door label.", "Payload capacity needed"); return; }
    if (load.capacityLb < estimatedWeightLb) { fail(`This load is about ${estimatedWeightLb} lb but your truck payload is ${Math.round(load.capacityLb)} lb. It is not legal to carry it in one load.`, "Over payload"); return; }
    if (!load.legalWeight) { fail("Confirm the load is within the truck GVWR, axle ratings and tire ratings.", "Legal weight confirmation needed"); return; }
    if (!load.secured) { fail("Confirm the load is tied down so it cannot shift, slide, blow or fall off.", "Secured load confirmation needed"); return; }
    const res = await mbbRequest("/api/buyback/requests", {
      method: "POST",
      body: { woId, lines, photos, notes, load, locationId, signature, termsAccepted: true, selfDrive: deliveryMethod === "self_drive", deliveryMethod, termsVersion: mbbState.catalog?.terms?.version || "" }
    });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The buy-back request was not saved. Check the materials, photos and load check and try again.";
      toast("Request not saved", mbbState.formError, "warn");
      mbbReadForm();
      mbbPaint();
      return;
    }
    const req = res.data?.request || {};
    mbbState.draft[woId] = {};
    mbbState.extra[woId] = {};
    mbbState.photos[woId] = [];
    if (deliveryMethod === "tool_delivery") {
      mbbState.notice = `Request ${req.id || ""} sent for Tiger Striped review with ${photos.length} condition photo${photos.length === 1 ? "" : "s"}. No fee is due yet. If Tiger Striped accepts, you pay the flat $100 + GST $5 = $105 delivery fee on this page before the driver takes the materials. Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts and the driver makes the delivery. If declined, there is no fee, no driver and no payout. Payout if accepted: 50% of the accepted value plus GST = about ${money(Number(req.totalPayout) || 0)} after drop-off.`;
      toast("Buy-back sent for review", `${req.id || ""} · no fee until Tiger Striped accepts`, "ok");
    } else {
      mbbState.notice = `Request ${req.id || ""} sent for Tiger Striped review with ${photos.length} condition photo${photos.length === 1 ? "" : "s"}. No delivery fee for self-drive. If Tiger Striped accepts, drive the accepted material to ${req.locationName || "the Tiger Striped yard"} and show this request number. Payout after drop-off: 50% of accepted value plus GST = about ${money(Number(req.totalPayout) || 0)}.`;
      toast("Buy-back sent for review", `${req.id || ""} · Tiger Striped accepts or declines next`, "ok");
    }
    await mbbLoad(true);
  },
  "mbb-dropoff": async (id) => {
    const reqId = String(id || "").trim();
    if (!reqId) return;
    mbbState.notice = "";
    mbbState.formError = "";
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/dropoff`, { method: "POST", body: {} });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The drop-off was not saved.";
      toast("Drop-off not confirmed", mbbState.formError, "warn");
      return;
    }
    const req = res.data?.request || {};
    if (res.data?.already) {
      mbbState.notice = `${reqId} was already confirmed.`;
      toast("Already confirmed", mbbState.notice, "ok");
    } else if (res.data?.stripePaid) {
      mbbState.notice = `${reqId} confirmed. Stock added, filing ${req.filingId || ""} saved, books posted and Stripe paid ${money(Number(req.totalPayout) || 0)} to ${req.partnerCompany || "the partner"}.`;
      toast("Drop-off confirmed and paid", mbbState.notice, "ok");
    } else {
      mbbState.formError = `${reqId} confirmed and stock added, but Stripe did not pay yet: ${res.data?.stripeError || "payout pending"}. Retry the Stripe payout from the register.`;
      mbbState.notice = `${reqId} confirmed. Stock added, filing saved and books posted. Payout ${money(Number(req.totalPayout) || 0)} is pending.`;
      toast("Stock added · payout pending", mbbState.formError, "warn");
    }
    await mbbLoad(true);
  },
  "mbb-payout": async (id) => {
    const reqId = String(id || "").trim();
    if (!reqId) return;
    mbbState.notice = "";
    mbbState.formError = "";
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/payout`, { method: "POST", body: {} });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "Stripe could not send the payout.";
      toast("Payout failed", mbbState.formError, "warn");
      return;
    }
    const req = res.data?.request || {};
    mbbState.notice = `${reqId} paid by Stripe ${money(Number(req.totalPayout) || 0)}${req.payout?.transferId ? ` · transfer ${req.payout.transferId}` : ""}. Cash settlement posted to both books.`;
    toast("Stripe payout sent", mbbState.notice, "ok");
    await mbbLoad(true);
  },
  "mbb-quick-add": (id, el) => {
    const form = el && el.closest ? el.closest('form[data-action="mbb-submit"]') : document.querySelector('form[data-action="mbb-submit"]');
    if (!form) return;
    const matId = String(form.querySelector("[data-mbb-quick-mat]")?.value || "");
    const brand = String(form.querySelector("[data-mbb-quick-brand]")?.value || "");
    const colour = String(form.querySelector("[data-mbb-quick-colour]")?.value || "");
    const qty = Math.max(0, Number(form.querySelector("[data-mbb-quick-qty]")?.value || 0));
    const box = form.querySelector(`[data-mbb-pick="${matId}"]`);
    if (!box) return;
    const brandEl = form.querySelector(`[data-mbb-brand="${matId}"]`);
    if (brandEl && Array.from(brandEl.options).some((o) => o.value === brand)) brandEl.value = brand;
    mbbBrandChanged(matId, brandEl ? brandEl.value : brand, brandEl);
    const colourEl = form.querySelector(`[data-mbb-colour="${matId}"]`);
    if (colourEl && Array.from(colourEl.options).some((o) => o.value === colour)) colourEl.value = colour;
    const qtyEl = form.querySelector(`[data-mbb-qty="${matId}"]`);
    if (qtyEl) qtyEl.value = String(qty > 0 ? qty : 1);
    box.checked = true;
    mbbPreview();
    toast("Material added", `${brandEl ? brandEl.value : brand} · ${colourEl ? colourEl.value : colour} · quantity ${qtyEl ? qtyEl.value : 1} added to your return.`, "ok");
  },
  "mbb-photo-remove": (id, el) => {
    const woId = String(id || "");
    const idx = Number(el?.dataset?.idx);
    if (!woId || !Number.isInteger(idx)) return;
    mbbReadForm();
    const list = (mbbState.photos[woId] || []).slice();
    list.splice(idx, 1);
    mbbState.photos[woId] = list;
    const input = document.querySelector("[data-mbb-photos]");
    if (input) input.value = "";
    mbbPaint();
  },
  "mbb-review": async (id, el) => {
    const reqId = String(id || "").trim();
    if (!reqId) return;
    const decision = String(el?.dataset?.decision || "accept") === "decline" ? "decline" : "accept";
    mbbState.notice = "";
    mbbState.formError = "";
    const accepted = {};
    if (decision === "accept") {
      const card = el && el.closest ? el.closest("[data-mbb-request-card]") : document.querySelector(`[data-mbb-request-card="${reqId}"]`);
      if (card) card.querySelectorAll("[data-mbb-accept-mat]").forEach((inp) => {
        if (String(inp.dataset.mbbAcceptReq || "") === reqId) accepted[String(inp.dataset.mbbAcceptMat || "")] = Number(inp.value || 0);
      });
    }
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/review`, { method: "POST", body: { decision, accepted: decision === "accept" ? accepted : undefined } });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The review was not saved.";
      toast("Review not saved", mbbState.formError, "warn");
      return;
    }
    const r = res.data?.request || {};
    if (decision === "decline") {
      mbbState.notice = `${reqId} declined. There is no fee, no driver and no payout.`;
      toast("Materials declined", mbbState.notice, "ok");
    } else if (r.status === "accepted") {
      mbbState.notice = `${reqId} accepted: ${money(Number(r.buybackValue) || 0)} + GST ${money(Number(r.gst) || 0)} = ${money(Number(r.totalPayout) || 0)} payout. The partner must now pay the $105 delivery fee before the driver takes the materials.`;
      toast("Materials accepted · $105 fee due", mbbState.notice, "ok");
    } else {
      mbbState.notice = `${reqId} accepted: ${money(Number(r.buybackValue) || 0)} + GST ${money(Number(r.gst) || 0)} = ${money(Number(r.totalPayout) || 0)} payout. Ready for drop-off; no delivery fee for self-drive.`;
      toast("Materials accepted", mbbState.notice, "ok");
    }
    await mbbLoad(true);
  },
  "mbb-pay-fee": async (id) => {
    const reqId = String(id || "").trim();
    if (!reqId) return;
    mbbState.notice = "";
    mbbState.formError = "";
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/fee`, { method: "POST", body: {} });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The $105 delivery fee could not be started.";
      toast("Fee payment not started", mbbState.formError, "warn");
      await mbbLoad(true);
      return;
    }
    if (res.data?.url) {
      toast("Opening secure Stripe checkout", `${reqId} · $100 + GST $5 = $105 delivery fee`, "ok");
      window.location.href = res.data.url;
      return;
    }
    const paidReq = res.data?.request || {};
    const jobId = mbbEnsureDriverJob(paidReq);
    mbbState.notice = res.data?.already ? `${reqId} delivery fee was already paid.${jobId ? ` Tool Delivery job ${jobId}.` : ""}` : `${reqId} delivery fee paid. Tiger Striped keeps $20 and the driver gets $80 only when the driver makes the delivery.${jobId ? ` Tool Delivery job ${jobId}.` : ""}`;
    toast("Delivery fee paid", mbbState.notice, "ok");
    await mbbLoad(true);
  },
  "mbb-fee-record": async (id) => {
    const reqId = String(id || "").trim();
    if (!reqId) return;
    mbbState.notice = "";
    mbbState.formError = "";
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/fee`, { method: "POST", body: { officeRecord: true, method: "cash or e-transfer" } });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The delivery fee payment could not be recorded.";
      toast("Fee not recorded", mbbState.formError, "warn");
      return;
    }
    const jobId = mbbEnsureDriverJob(res.data?.request || {});
    mbbState.notice = `${reqId} delivery fee $105 recorded as paid by the partner. Tiger Striped keeps $20 and the driver gets $80 only when the driver makes the delivery.${jobId ? ` Tool Delivery job ${jobId}.` : ""} Ready for delivery.`;
    toast("$105 fee recorded", mbbState.notice, "ok");
    await mbbLoad(true);
  },
  "mbb-work-invoice": async (id) => {
    const w = mbbOrders().find((x) => String(x.id) === String(id || "")) || null;
    if (!w) return toast("Work order not found", "That work order is not on your list.", "warn");
    if (!(mbbWorkTotal(w) > 0)) return toast("No contract value", "That work order has no contract value to invoice.", "warn");
    if (typeof buildPartnerInvoicePdf !== "function") return toast("PDF not ready", "The invoice PDF tool is not loaded.", "warn");
    const doc = mbbInvoiceDocForWork(w);
    const blob = buildPartnerInvoicePdf(doc);
    const filename = partnerInvoicePdfName(doc);
    await mbbSendDoc({ kind: "invoice", category: "work", woId: w.id || "", number: doc.id, amount: doc.amount, gst: 0, total: doc.amount, note: doc.note }, blob, filename);
  },
  "mbb-work-receipt": async (id) => {
    const w = mbbOrders().find((x) => String(x.id) === String(id || "")) || null;
    if (!w) return toast("Work order not found", "That work order is not on your list.", "warn");
    if (!w.contractorPaidAt) return toast("Not paid yet", "A receipt can be sent after Tiger Striped pays the finished work.", "warn");
    if (typeof buildBuybackReceiptPdf !== "function") return toast("PDF not ready", "The receipt PDF tool is not loaded.", "warn");
    const doc = mbbReceiptDocForWork(w);
    const blob = buildBuybackReceiptPdf(doc);
    const filename = buybackReceiptPdfName(doc);
    await mbbSendDoc({ kind: "receipt", category: "work", woId: w.id || "", number: doc.id, amount: doc.total, gst: 0, total: doc.total, note: doc.note }, blob, filename);
  },
  "mbb-buyback-invoice": async (id) => {
    const r = (mbbState.data?.requests || []).find((x) => String(x.id) === String(id || "")) || null;
    if (!r) return toast("Request not found", "That buy-back request is not on your list.", "warn");
    if (!["accepted", "ready", "dropped_off", "paid"].includes(r.status)) return toast("Not accepted yet", "Tiger Striped must accept the material before you can invoice the buy back.", "warn");
    if (typeof buildBuybackInvoicePdf !== "function") return toast("PDF not ready", "The invoice PDF tool is not loaded.", "warn");
    const doc = mbbBuybackDocFor(r, "invoice");
    const blob = buildBuybackInvoicePdf(doc);
    const filename = buybackInvoicePdfName(doc);
    await mbbSendDoc({ kind: "invoice", category: "buyback", requestId: r.id, woId: r.woId || "", number: doc.id, amount: r.buybackValue, gst: r.gst, total: r.totalPayout, note: doc.note }, blob, filename);
  },
  "mbb-buyback-receipt": async (id) => {
    const r = (mbbState.data?.requests || []).find((x) => String(x.id) === String(id || "")) || null;
    if (!r) return toast("Request not found", "That buy-back request is not on your list.", "warn");
    if (!(r.payout?.status === "paid" || r.status === "paid")) return toast("Payout not sent yet", "A receipt can be sent after Stripe pays the buy-back payout.", "warn");
    if (typeof buildBuybackReceiptPdf !== "function") return toast("PDF not ready", "The receipt PDF tool is not loaded.", "warn");
    const doc = mbbBuybackDocFor(r, "receipt");
    const blob = buildBuybackReceiptPdf(doc);
    const filename = buybackReceiptPdfName(doc);
    await mbbSendDoc({ kind: "receipt", category: "buyback", requestId: r.id, woId: r.woId || "", number: doc.id, amount: r.buybackValue, gst: r.gst, total: r.totalPayout, note: doc.note }, blob, filename);
  },
  "mbb-fee-receipt": async (id) => {
    const r = (mbbState.data?.requests || []).find((x) => String(x.id) === String(id || "")) || null;
    if (!r) return toast("Request not found", "That buy-back request is not on your list.", "warn");
    if (r.deliveryFee?.status !== "paid") return toast("Fee not paid", "The $105 delivery fee has not been paid on this request.", "warn");
    if (typeof buildBuybackReceiptPdf !== "function") return toast("PDF not ready", "The receipt PDF tool is not loaded.", "warn");
    const doc = mbbFeeDocFor(r);
    const blob = buildBuybackReceiptPdf(doc);
    const filename = buybackReceiptPdfName(doc);
    await mbbSendDoc({ kind: "receipt", category: "delivery_fee", requestId: r.id, woId: r.woId || "", number: doc.id, amount: 100, gst: 5, total: 105, note: doc.note }, blob, filename);
  },
  "mbb-doc-pdf": async (id) => {
    const docId = String(id || "").trim();
    if (!docId) return;
    const res = await mbbRequest(`/api/buyback/documents/${encodeURIComponent(docId)}/pdf`);
    if (!res.ok || !res.data?.pdfBase64) return toast("PDF not found", res.data?.error || "That PDF could not be opened.", "warn");
    const binary = atob(res.data.pdfBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    mbbTriggerDownload(new Blob([bytes], { type: "application/pdf" }), res.data.filename || `${docId}.pdf`);
  },
  "mbb-download": () => {
    mbbDownloadCsv();
  }
};
var mbbCheckFeeReturn = async () => {
  const hash = String(location.hash || "");
  const query = hash.includes("?") ? hash.slice(hash.indexOf("?") + 1) : String(location.search || "").replace(/^\?/, "");
  const params = new URLSearchParams(query);
  if (params.get("mbbfee") !== "paid") return;
  const reqId = params.get("request") || "";
  const sessionId = params.get("session_id") || "";
  if (!reqId || !sessionId || mbbState.feeVerifying) return;
  mbbState.feeVerifying = true;
  try {
    const res = await mbbRequest(`/api/buyback/requests/${encodeURIComponent(reqId)}/fee-verify`, { method: "POST", body: { sessionId } });
    if (res.ok) {
      const r = res.data?.request || {};
      const jobId = mbbEnsureDriverJob(r);
      mbbState.notice = `${reqId} delivery fee $105 paid by card. ${r.deliveryFee?.status === "paid" ? `Tiger Striped keeps $20 and the driver gets $80 only when the driver makes the delivery.${jobId ? ` Tool Delivery job ${jobId}.` : ""} The driver can now take the materials.` : ""}`;
      toast("Delivery fee paid", mbbState.notice, "ok");
      if (typeof history !== "undefined" && history.replaceState) history.replaceState(null, "", "#/material-buyback");
    } else {
      mbbState.formError = res.data?.error || "The $105 delivery fee payment was not confirmed.";
      toast("Fee not confirmed", mbbState.formError, "warn");
    }
  } catch (err) {
    mbbState.formError = "Could not confirm the $105 delivery fee. Refresh and try again.";
  } finally {
    mbbState.feeVerifying = false;
    await mbbLoad(true);
  }
};
document.addEventListener("change", (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const form = t.closest('form[data-action="mbb-submit"]');
  if (!form) return;
  if (t.matches("[data-mbb-wo]")) { mbbSetWorkOrder(t.value); return; }
  if (t.matches("[data-mbb-photos]")) {
    const woId = String(form.dataset.wo || "");
    const files = Array.from(t.files || []).slice(0, 6);
    if (!woId || !files.length) return;
    const readOne = (file) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
    mbbReadForm();
    Promise.all(files.map(readOne)).then((urls) => {
      const valid = urls.filter((u) => /^data:image\//i.test(u));
      mbbState.photos[woId] = valid.slice(0, 6);
      t.value = "";
      mbbReadForm();
      mbbPaint();
      if (valid.length) toast("Photos attached", `${valid.length} condition photo${valid.length === 1 ? "" : "s"} ready to send with your request.`, "ok");
    });
    return;
  }
  if (t.matches("[data-mbb-quick-mat],[data-mbb-quick-brand]")) {
    const matSel = form.querySelector("[data-mbb-quick-mat]");
    const brandSel = form.querySelector("[data-mbb-quick-brand]");
    const colourSel = form.querySelector("[data-mbb-quick-colour]");
    if (!matSel || !brandSel || !colourSel) return;
    if (t.matches("[data-mbb-quick-mat]")) {
      const mat = (mbbState.catalog?.materials || []).find((m) => String(m.id) === String(matSel.value));
      const brands = (mat?.brands && mat.brands.length ? mat.brands : ["Generic"]).slice();
      const prevBrand = brandSel.value;
      brandSel.innerHTML = brands.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
      brandSel.value = brands.includes(prevBrand) ? prevBrand : (brands[0] || "Generic");
    }
    const colours = mbbColoursFor(brandSel.value);
    const prev = colourSel.value;
    colourSel.innerHTML = colours.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    colourSel.value = colours.includes(prev) ? prev : (colours[0] || "Standard");
    return;
  }
  if (t.matches("[data-mbb-brand]")) {
    mbbBrandChanged(String(t.dataset.mbbBrand || ""), t.value, t);
    mbbPreview();
    return;
  }
  if (t.matches("[data-mbb-pick],[data-mbb-qty]")) {
    mbbPreview();
    return;
  }
  if (t.matches("[data-mbb-delivery],[data-mbb-location]")) {
    mbbReadForm();
    mbbPaint();
  }
});
