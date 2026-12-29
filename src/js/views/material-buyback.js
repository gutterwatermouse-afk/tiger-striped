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
  draft: {}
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
};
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
  mbbReadForm();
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
var mbbStatusPill = (status) => {
  const map = { submitted: "Awaiting drop-off", dropped_off: "Dropped off · payout pending", paid: "Paid via Stripe", rejected: "Rejected" };
  const cls = status === "paid" ? "ok" : status === "submitted" ? "warn" : status === "rejected" ? "bad" : "";
  return `<span class="pill ${cls}">${esc(map[status] || status || "")}</span>`;
};
var mbbTracker = (r) => {
  if (!r || r.status === "rejected") return "";
  const step2 = r.status === "dropped_off" || r.status === "paid";
  const step3 = r.status === "paid";
  return `<div class="mbb-steps" aria-label="Return progress"><span class="on">Request</span><span class="${step2 ? "on" : ""}">Drop-off</span><span class="${step3 ? "on" : ""}">Paid</span></div>`;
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
  if (!lines.length) return "";
  const claimed = mbbClaimedBy(w.id);
  const activeCat = mbbState.category || "all";
  const tabs = [{ id: "all", label: "All materials" }].concat(MBB_CATS);
  return `<div class="card mb18" id="mbb-return-builder">
    <div class="card-head"><h3>${icon("truck")}Sell leftover roofing materials back</h3><div class="right btn-row"><span class="pill tiger">${ratePct}% of new cost</span><button class="btn xs ghost" type="button" data-action="mbb-refresh">${icon("transfer")}Refresh</button></div></div>
    <div class="small muted">Pick the job the material came from. Every roofing material is selectable. Tap Return on each item you will bring, choose its brand and colour, set the quantity and send the return. Tiger Striped pays ${ratePct}% of the new material cost plus 5% GST by Stripe after you drive it to a Tiger Striped yard and the office checks the drop-off. Accepted material is added to Tiger Striped stock and filed under the work order.</div>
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
      <div class="grid g3 mt14">
        <label class="field" for="mbb-location-${wid}"><span>Step 3 · Drop-off yard (you drive it there)</span>
          <select id="mbb-location-${wid}" data-mbb-location>
            ${locations.map((loc) => `<option value="${esc(loc.id)}">${esc(loc.name)} · ${esc(loc.address)}</option>`).join("")}
          </select>
        </label>
        <label class="field" for="mbb-signature-${wid}"><span>Sign the terms (type your full name)</span>
          <input id="mbb-signature-${wid}" data-mbb-signature type="text" placeholder="Your name" autocomplete="name">
        </label>
        <div class="field"><span>Your confirmations</span>
          <div class="small" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-self-${wid}" data-mbb-selfdrive style="flex:none;width:auto;margin:2px 0 0"><label for="mbb-self-${wid}" style="flex:1;min-width:0;cursor:pointer">I will load and drive the material to the yard myself.</label></div>
          <div class="small mt8" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mbb-terms-${wid}" data-mbb-terms style="flex:none;width:auto;margin:2px 0 0"><label for="mbb-terms-${wid}" style="flex:1;min-width:0;cursor:pointer">I read and accept the Material Buy Back terms and conditions.</label></div>
        </div>
      </div>
      <div class="btn-row mt12">
        <button class="btn primary" type="submit">${icon("check")}Send return &amp; get paid</button>
        <button class="btn ghost" type="button" data-action="mbb-goto" data-id="mbb-my-requests">${icon("bill")}Track my returns</button>
        <a class="btn ghost" href="#/books">${icon("bill")}Open my books</a>
      </div>
    </form>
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
    <div class="small muted mt10">${partner.stripeReady ? `When the office confirms your drop-off, Stripe sends your payout (${ratePct}% of new cost plus 5% GST) to the payout account on file.` : "No Stripe payout account is on file yet. Ask the office to add one before drop-off, or the payout stays pending until it is added."}</div>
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
    ${requests.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Request</th><th>Work order</th><th>Materials</th><th class="r">Buy-back</th><th class="r">GST</th><th class="r">Payout</th><th>Status</th><th>Drop-off</th></tr></thead><tbody>
      ${requests.map((r) => `<tr><td><b>${esc(r.id)}</b><div class="tiny dim">${esc(String(r.createdAt || "").slice(0, 10))}</div></td><td>${esc(r.woId)}</td><td class="small">${mbbLinesSummary(r)}</td><td class="r num">${money(r.buybackValue)}</td><td class="r num">${money(r.gst)}</td><td class="r num"><b>${money(r.totalPayout)}</b></td><td>${mbbStatusPill(r.status)}${mbbTracker(r)}${r.payout?.status === "paid" && r.payout?.transferId ? `<div class="tiny dim">Stripe ${esc(r.payout.transferId)}</div>` : ""}${r.payout?.error ? `<div class="tiny dim">${esc(r.payout.error)}</div>` : ""}</td><td class="small">${esc(r.locationName || "")}<div class="tiny dim">${esc(r.locationAddress || "")}</div></td></tr>`).join("")}
    </tbody></table></div>` : `<div class="small muted">No buy-back requests yet. Use a work order form above to send the first one.</div>`}
  </div>
  <div class="card mb18" id="mbb-my-filings">
    <div class="card-head"><h3>${icon("file")}My filed buy-backs</h3><div class="right small dim">${filings.length} filed</div></div>
    ${filings.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Filing</th><th>Request</th><th>Work order</th><th>Filed</th><th class="r">Payout</th></tr></thead><tbody>${filings.map((f) => `<tr><td>${esc(f.id)}<div class="tiny dim">${esc(f.path || "")}</div></td><td>${esc(f.requestId)}</td><td>${esc(f.woId)}</td><td>${esc(String(f.filedAt || "").slice(0, 10))}</td><td class="r num">${money(f.totalPayout)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted">A filing is created when the office confirms your drop-off.</div>`}
  </div>`;
};
var mbbRequestCard = (r, office) => `<div class="card mb12">
  <div class="card-head"><h3>${esc(r.id)} · ${esc(r.woId)}</h3><div class="right">${mbbStatusPill(r.status)}</div></div>
  <div class="small muted">${esc(r.partnerCompany || "")}${r.partnerEmail ? ` · ${esc(r.partnerEmail)}` : ""} · ${esc(r.woAddress || "")}</div>
  <div class="small mt8">${mbbLinesSummary(r)}</div>
  <div class="small mt8">New cost ${money(r.totalNewCost)} · Buy-back ${money(r.buybackValue)} + GST ${money(r.gst)} = <b>${money(r.totalPayout)}</b> · Drop-off ${esc(r.locationName || "")} (${esc(r.locationAddress || "")})</div>
  ${mbbTracker(r)}
  <div class="tiny dim mt6">Terms ${esc(r.terms?.version || "")} signed by ${esc(r.terms?.signature || "")} · self-drive confirmed ${r.selfDrive ? "yes" : "no"}${r.filingId ? ` · filing ${esc(r.filingId)}` : ""}${r.accounting?.officeEntryId ? ` · Tiger books ${esc(r.accounting.officeEntryId)}` : ""}${r.accounting?.partnerEntryId ? ` · partner book ${esc(r.accounting.partnerEntryId)}` : ""}</div>
  ${r.payout?.error ? `<div class="note warn mt8">Stripe: ${esc(r.payout.error)}</div>` : ""}
  ${r.payout?.status === "paid" ? `<div class="note ok mt8">Paid by Stripe ${money(r.payout.amount)} · transfer ${esc(r.payout.transferId || "")} · ${esc(String(r.payout.paidAt || "").slice(0, 16).replace("T", " "))}</div>` : ""}
  ${office && r.status === "submitted" ? `<div class="btn-row mt10"><button class="btn sm primary" type="button" data-action="mbb-dropoff" data-id="${esc(r.id)}">${icon("check")}Confirm drop-off and pay via Stripe</button></div>` : ""}
  ${office && r.status === "dropped_off" ? `<div class="btn-row mt10"><button class="btn sm primary" type="button" data-action="mbb-payout" data-id="${esc(r.id)}">${icon("wallet")}Retry Stripe payout</button></div>` : ""}
</div>`;
var mbbOfficeView = () => {
  const data = mbbState.data || {};
  const summary = data.summary || {};
  const requests = data.requests || [];
  const stock = data.stock || { rows: [] };
  const movements = data.movements || [];
  const filings = data.filings || [];
  const pending = requests.filter((r) => r.status === "submitted" || r.status === "dropped_off");
  const mats = Array.isArray(mbbState.catalog?.materials) ? mbbState.catalog.materials : [];
  const stockByMat = {};
  (stock.rows || []).forEach((s) => {
    const key = String(s.materialId || "");
    stockByMat[key] = Math.round(((stockByMat[key] || 0) + (Number(s.qtyOnHand) || 0)) * 10) / 10;
  });
  return `<div class="card mb18">
    <div class="card-head"><h3>${icon("truck")}Material Buy Back desk</h3><div class="right btn-row"><span class="pill tiger">50% of new cost</span><button class="btn xs ghost" type="button" data-action="mbb-download">${icon("download")}Download stock ledger CSV</button><button class="btn xs ghost" type="button" data-action="mbb-refresh">${icon("transfer")}Refresh</button></div></div>
    <div class="small muted">Partners sell leftover roofing material from their own work orders at 50% of the new cost plus GST. Confirm the drop-off at the yard to add the stock, file the request and send the Stripe payout. Tiger Striped books post the stock to 1300 Materials in progress and the GST to 1200.</div>
    ${mbbState.notice ? `<div class="note ok mt10">${esc(mbbState.notice)}</div>` : ""}
    ${mbbState.formError ? `<div class="note warn mt10">${esc(mbbState.formError)}</div>` : ""}
    <div class="grid g4 mt12">
      ${stat({ k: "Requests", v: String(summary.requests || 0), s: `${summary.pendingCount || 0} waiting drop-off or payout`, tone: "accent" })}
      ${stat({ k: "Paid via Stripe", v: money(Number(summary.paidTotal) || 0), s: `${summary.paidCount || 0} settled`, tone: "ok" })}
      ${stat({ k: "Stock value · buy-back", v: money(Number(summary.stockValueBuyback) || 0), s: `${summary.stockLines || 0} material lines on hand` })}
      ${stat({ k: "Stock value · new cost", v: money(Number(summary.stockValueNew) || 0), s: `${money(Number(summary.buybackValue) || 0)} bought back` })}
    </div>
  </div>
  <div class="card mb18" id="mbb-price-list">
    <div class="card-head"><h3>${icon("star")}All roofing materials · Tiger pays 50%</h3><div class="right small dim">${mats.length} materials</div></div>
    <div class="small muted mb10">Every roofing material is selectable in the partner return builder. This is what Tiger Striped pays back: 50% of new cost plus 5% GST. Stock on hand updates when you confirm a drop-off.</div>
    <div class="mbb-rate-grid">
      ${mats.map((m) => `<div class="mbb-rate-card">
        <div class="between gap8" style="align-items:flex-start"><b>${esc(m.label)}</b><span class="pill tiger">${money(Number(m.cost) * 0.5)} back</span></div>
        <div class="tiny dim">${esc(m.unit)} · ${esc(mbbCategoryLabel(mbbMatCategory(m)))}</div>
        <div class="between tiny mt6"><span class="dim">New ${money(Number(m.cost))}</span><span>On hand <b class="num">${numFmt(stockByMat[m.id] || 0)}</b></span></div>
      </div>`).join("")}
    </div>
  </div>
  <div class="card mb18" id="mbb-pending">
    <div class="card-head"><h3>${icon("check")}Drop-offs and payouts</h3><div class="right small dim">${pending.length} open</div></div>
    ${pending.length ? pending.map((r) => mbbRequestCard(r, true)).join("") : `<div class="small muted">No drop-offs are waiting. New partner requests appear here.</div>`}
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
      ${requests.map((r) => `<tr><td><b>${esc(r.id)}</b><div class="tiny dim">${esc(String(r.createdAt || "").slice(0, 10))}</div>${r.status === "submitted" ? `<button class="btn xs primary mt6" type="button" data-action="mbb-dropoff" data-id="${esc(r.id)}">Confirm drop-off</button>` : ""}${r.status === "dropped_off" ? `<button class="btn xs primary mt6" type="button" data-action="mbb-payout" data-id="${esc(r.id)}">Retry Stripe</button>` : ""}</td><td>${esc(r.partnerCompany || "")}</td><td>${esc(r.woId)}</td><td class="small">${mbbLinesSummary(r)}</td><td class="r num">${money(r.buybackValue)}<div class="tiny dim">GST ${money(r.gst)}</div></td><td class="r num"><b>${money(r.totalPayout)}</b></td><td>${mbbStatusPill(r.status)}${mbbTracker(r)}${r.payout?.transferId ? `<div class="tiny dim">Stripe ${esc(r.payout.transferId)}</div>` : ""}${r.payout?.error ? `<div class="tiny dim">${esc(r.payout.error)}</div>` : ""}</td><td class="tiny">${r.accounting?.officeEntryId ? `Tiger ${esc(r.accounting.officeEntryId)}` : "—"}${r.accounting?.partnerEntryId ? `<br>Partner ${esc(r.accounting.partnerEntryId)}` : ""}${r.filingId ? `<br>${esc(r.filingId)}` : ""}</td></tr>`).join("")}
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
  return {
    title: "Material Buy Back",
    eyebrow: "Partner materials",
    html: `<div class="mbb-hero">
      <img src="photos/material-buyback-white-tiger.jpg?v=tb779" alt="A white tiger walking through the Tiger Striped yard with a bundle of roof shingles in its mouth" width="1392" height="752">
      <div class="mbb-hero-copy">
        <span class="pill tiger">50% buy-back · every roofing material</span>
        <h2>Return it. We pay half.</h2>
        <div class="small">All 17 roofing materials are selectable. Tiger Striped pays 50% of the new cost plus GST when the yard checks your drop-off.</div>
      </div>
    </div>
    <div class="page-head">
      <div>
        <h1>Material Buy Back</h1>
        <div class="lede">Sell leftover roofing materials from a finished work order back to Tiger Striped at 50% of the new material cost. Pick every material, brand, colour and quantity, sign the terms and drive it to a Tiger Striped yard. Stripe pays after drop-off and the stock ledger records what Tiger Striped holds.</div>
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
var handlersMaterialBuyBack = {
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
    const fail = (message, toastTitle) => {
      mbbState.formError = message;
      toast(toastTitle, message, "warn");
      mbbReadForm();
      mbbPaint();
    };
    if (!lines.length) {
      fail("Tick at least one leftover material and type its quantity above zero.", "Nothing picked yet");
      return;
    }
    if (signature.length < 2) {
      fail("Type your name to sign the Material Buy Back terms and conditions.", "Signature needed");
      return;
    }
    if (!termsEl?.checked) {
      fail("Tick the box to accept the Material Buy Back terms and conditions.", "Accept the terms");
      return;
    }
    if (!selfEl?.checked) {
      fail("Confirm that you will load and drive the material to the yard yourself.", "Self-drive confirmation needed");
      return;
    }
    if (!locationId) {
      fail("Pick the Tiger Striped yard where you will drop off the material.", "Pick a yard");
      return;
    }
    const res = await mbbRequest("/api/buyback/requests", {
      method: "POST",
      body: { woId, lines, locationId, signature, termsAccepted: true, selfDrive: true, termsVersion: mbbState.catalog?.terms?.version || "" }
    });
    if (!res.ok) {
      mbbState.formError = res.data?.error || "The buy-back request was not saved. Check the materials and try again.";
      toast("Request not saved", mbbState.formError, "warn");
      mbbReadForm();
      mbbPaint();
      return;
    }
    const req = res.data?.request || {};
    mbbState.draft[woId] = {};
    mbbState.notice = `Request ${req.id || ""} saved. Drive the material to ${req.locationName || "the Tiger Striped yard"} and show this request number. Payout after the office confirms drop-off: ${money(Number(req.totalPayout) || 0)} (${money(Number(req.buybackValue) || 0)} + GST ${money(Number(req.gst) || 0)}).`;
    toast("Buy-back request saved", `${req.id || ""} · ${money(Number(req.totalPayout) || 0)} after drop-off`, "ok");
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
  "mbb-download": () => {
    mbbDownloadCsv();
  }
};
