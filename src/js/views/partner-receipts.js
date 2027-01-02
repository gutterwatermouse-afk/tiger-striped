/* Snap a receipt.
   A partner or a sales associate buys something for Tiger Striped, photographs
   the slip, and the app reads it. The cost goes into the books against the job
   and the person who paid is credited back in their own account. The reading is
   done on the server first, by the AI vision service (keyed when a key is set,
   otherwise the free keyless lane), so the key never reaches the phone. If the
   server reader cannot be reached, the phone reads the slip itself with a small
   open-source OCR reader. The person always checks the figures before filing. */

var PR_CATEGORIES = ["Materials", "Fuel", "Vehicles", "Tools", "Office", "Software", "Licences", "Travel", "Insurance", "Rent & yard", "Other"];
var PR_MAX_PHOTO = 1400;

var prScans = () => {
  const s2 = get();
  if (!Array.isArray(s2.receiptScans)) s2.receiptScans = [];
  return s2.receiptScans;
};
var prMe = () => {
  const s2 = get();
  const p = currentPersona();
  if (s2.role === "contractor") {
    const c = myContractor();
    return {
      kind: "partner",
      id: c ? c.id : "C-04",
      name: c ? c.company || c.name || p.name : p.name || "Partner",
      label: "Partner account",
      wallet: c ? round2(Number(c.walletBalance) || 0) : 0
    };
  }
  if (s2.role === "sales") {
    const a = mySalesAssociate();
    return { kind: "sales", id: a.id, name: a.name || p.name || "Sales associate", label: "Sales associate account", wallet: 0 };
  }
  if (s2.role === "admin") return { kind: "admin", id: "ADMIN", name: p.name || "Office", label: "Company card", wallet: 0 };
  return { kind: "crew", id: "", name: p.name || "Crew", label: "Crew access", wallet: 0 };
};
/* What each person is still owed, and what has already been paid back. The
   receipt is filed against the person who paid, so the office always knows who
   to pay and how much. */
var prUnpaidFor = (personId) => prScans().filter((r) => String(r.personId) === String(personId) && !r.paidAt && !r.fundsCreditedAt && r.settled !== "funds");
var prOwed = (personId) => round2(prUnpaidFor(personId).reduce((n, r) => n + (Number(r.credited) || 0), 0));
var prPaidBack = (personId) => round2(prScans().filter((r) => String(r.personId) === String(personId) && r.paidAt).reduce((n, r) => n + (Number(r.credited) || 0), 0));
var prPeople = () => {
  const map = /* @__PURE__ */ new Map();
  prScans().forEach((r) => {
    const id = String(r.personId || "");
    if (!id) return;
    if (r.personKind === "admin" || r.settled === "funds" || r.fundsCreditedAt) return;
    const p = map.get(id) || { id, name: r.personName || id, kind: r.personKind || "partner", owed: 0, paid: 0, count: 0 };
    if (r.paidAt) p.paid = round2(p.paid + (Number(r.credited) || 0));
    else p.owed = round2(p.owed + (Number(r.credited) || 0));
    p.count += 1;
    map.set(id, p);
  });
  return [...map.values()].sort((a, b) => b.owed - a.owed || b.paid - a.paid);
};

/* The card each partner and each sales associate sees in their own portal. */
var receiptCreditCard = () => {
  const me = prMe();
  if (me.kind === "admin") return "";
  const mine = prScans().filter((r) => String(r.personId) === String(me.id));
  const owed = prOwed(me.id);
  const paidBack = prPaidBack(me.id);
  const recent = mine.slice(0, 5);
  const rowStatus = (r) => r.paidAt ? badge(`Paid back ${fmtDate(r.paidAt)}`, "ok") : r.fundsCreditedAt || r.settled === "funds" ? badge("In partner funds", "ok") : badge("Owed to you", "warn");
  return `<div class="card mb18">
    <div class="card-head"><h3>${icon("camera")}Receipts you paid for</h3><div class="right"><a class="btn sm primary" href="#/partner-receipts">${icon("camera")}Snap a receipt</a></div></div>
    <div class="grid g4">
      ${me.kind === "partner"
        ? stat({ k: "In partner funds", v: money(me.wallet), s: Number(me.wallet) > 0 ? "ready for seats and bid fees" : "nothing in funds", tone: Number(me.wallet) > 0 ? "accent" : "ok" })
        : stat({ k: "Owed to you", v: money(owed), s: owed > 0 ? "waiting to be paid back" : "nothing outstanding", tone: owed > 0 ? "accent" : "ok" })}
      ${stat({ k: "Paid back", v: money(paidBack), s: `${mine.filter((r) => r.paidAt).length} settled` })}
      ${stat({ k: "Receipts on file", v: String(mine.length), s: mine.length ? `latest ${fmtDate(mine[0].date)}` : "none yet" })}
      ${stat({ k: "Where it goes", v: me.kind === "partner" ? "Partner funds" : "Your commission", s: me.kind === "partner" ? "used for seats and bid fees" : "paid back with your next commission payout" })}
    </div>
    ${recent.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Date</th><th>Store</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>
      ${recent.map((r) => `<tr><td class="small nowrap">${fmtDate(r.date)}</td><td class="small">${esc(r.vendor)}<div class="tiny dim">${esc(r.category)}${r.jobId ? ` \xB7 ${esc(r.jobId)}` : ""}</div></td><td class="r num">${money(r.credited)}</td><td>${rowStatus(r)}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="small muted mt10">Bought something for Tiger Striped out of your own pocket? Photograph the receipt and the cost goes into the books with the money owed back to you.</div>`}
    <div class="tiny dim mt10">${me.kind === "partner" ? "A partner receipt is credited straight into your partner funds when it is filed. Use the funds for seats or bid fees; it is not also paid out as a separate cash reimbursement." : "A receipt is filed against your commission, so it is paid back with your next commission payout, or from the office list."}</div>
  </div>`;
};

var prDraft = () => {
  const s2 = get();
  return s2.receiptDraft && s2.receiptDraft.photo ? s2.receiptDraft : null;
};
var prSetDraft = (next) => {
  const s2 = get();
  if (next) s2.receiptDraft = next;
  else delete s2.receiptDraft;
  save();
};
var prRepaint = () => {
  try {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } catch (err) {
    location.hash = "#/partner-receipts";
  }
};
var prShrink = (file) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onerror = () => resolve("");
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => resolve("");
    img.onload = () => {
      try {
        const w = img.width || 1;
        const h = img.height || 1;
        const scale = Math.min(1, PR_MAX_PHOTO / Math.max(w, h));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let data = canvas.toDataURL("image/jpeg", 0.72);
        if (data.length * 0.75 > 320000) data = canvas.toDataURL("image/jpeg", 0.55);
        resolve(data);
      } catch (err) {
        resolve("");
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

/* The phone's fallback reader: used only when the server receipt reader cannot
   be reached. The reader is a small open-source OCR engine fetched once from a
   public CDN, running in the browser, and the picture never leaves the device
   for this step. The figures are then pulled out of the text line by line. */
var PR_OCR_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
var PR_OCR_LANG = "https://tessdata.projectnaptha.com/4.0.0_fast";
var prOcrPromise = null;
var prLoadOcr = () => {
  if (typeof window !== "undefined" && window.Tesseract) return Promise.resolve(window.Tesseract);
  if (prOcrPromise) return prOcrPromise;
  prOcrPromise = new Promise((resolve, reject) => {
    if (typeof document === "undefined" || !document.createElement) return reject(new Error("no-browser"));
    const el = document.createElement("script");
    el.src = PR_OCR_SRC;
    el.async = true;
    el.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error("no-reader")));
    el.onerror = () => reject(new Error("no-reader"));
    document.head.appendChild(el);
    setTimeout(() => reject(new Error("slow-reader")), 30000);
  });
  prOcrPromise.catch(() => { prOcrPromise = null; });
  return prOcrPromise;
};
var prOcr = async (photo) => {
  const T = await prLoadOcr();
  const out = await T.recognize(photo, "eng", { langPath: PR_OCR_LANG });
  return (out && out.data && out.data.text) || "";
};

var prMoneyOn = (line) => {
  const all = String(line || "").match(/\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2}/g);
  if (!all || !all.length) return 0;
  return round2(Number(all[all.length - 1].replace(/,/g, "")));
};

/* A real calendar date, not just the shape of one (2026-02-31 is not a date). */
var prValidDate = (value) => {
  const s = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
/* Everything a printed receipt carries, read off the text. Total lines are
   searched from the bottom up, because the total is the last figure printed. */
var prParseReceipt = (text) => {
  const raw = String(text || "").replace(/\r/g, "");
  const lines = raw.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const find = (re, not) => {
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i];
      if (!re.test(line) || (not && not.test(line))) continue;
      const v = prMoneyOn(line);
      if (v > 0) return v;
      const next = i + 1 < lines.length ? prMoneyOn(lines[i + 1]) : 0;
      if (next > 0) return next;
    }
    return 0;
  };
  const gst = find(/\b(gst|hst|pst|vat)\b/i) || find(/\btax\b/i, /(exempt|included|free)/i);
  let total = find(/\btotal\b/i, /sub\s*total|before\s*tax/i) || find(/balance\s*due|amount\s*due/i);
  let subtotal = find(/sub\s*total|before\s*tax/i);
  if (!total && (subtotal || gst)) total = round2(subtotal + gst);
  if (!subtotal && total) subtotal = round2(Math.max(0, total - gst));

  const skipVendor = /(receipt|invoice|thank|welcome|tel|phone|fax|www\.|\.com|gst|hst|date|cashier|order|served|copy)/i;
  let vendor = "";
  for (const line of lines.slice(0, 7)) {
    if (line.length < 3 || line.length > 44) continue;
    if (skipVendor.test(line)) continue;
    if (!/[a-z]{3}/i.test(line)) continue;
    if (/^\d/.test(line)) continue;
    vendor = line.replace(/[^A-Za-z0-9&'.\- ]/g, " ").replace(/\s+/g, " ").trim();
    if (vendor) break;
  }
  if (vendor && vendor === vendor.toUpperCase() && vendor.length > 3) {
    vendor = vendor.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  }

  const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const iso = (y, m, d) => {
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return "";
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  };
  let date = "";
  let m = raw.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) date = iso(m[1], m[2], m[3]);
  if (!date) {
    m = raw.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
    if (m) {
      const a = Number(m[1]);
      const b = Number(m[2]);
      const year = m[3].length === 2 ? `20${m[3]}` : m[3];
      /* Canadian receipts mostly use month/day or ISO dates. When the first
         number cannot be a month, read day/month; never accept a date the
         calendar does not have. */
      const month = a > 12 && b <= 12 ? b : a;
      const day = a > 12 && b <= 12 ? a : b;
      date = iso(year, month, day);
    }
  }
  if (!date) {
    m = raw.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})\b/i);
    if (m) date = iso(m[3], months[m[1].slice(0, 3).toLowerCase()], m[2]);
  }
  if (!date) {
    m = raw.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(20\d{2})\b/i);
    if (m) date = iso(m[3], months[m[2].slice(0, 3).toLowerCase()], m[1]);
  }

  const catWords = [
    ["Fuel", /fuel|diesel|gas\s*bar|petro|esso|shell|husky|cardlock|litre|liter/i],
    ["Tools", /drill|saw\b|blade|drill\s*bit|tool|hammer|level|measur/i],
    ["Office", /paper|toner|ink\b|stapl|envelope|printer|office\s+suppl|office\s+depot|postage|courier/i],
    ["Licences", /licen[cs]e|permit|registration\s+fee|plate\b|business\s+registry/i],
    ["Insurance", /insurance|premium\s+due|wcb\s+premium|liability\s+coverage/i],
    ["Vehicles", /tire|tyre|oil\s+change|lube\b|auto\s*parts?|dealership|car\s+wash|vehicle|windshield|brake\s+(pad|job|service)|wheel\s+alignment/i],
    ["Rent & yard", /rent\b|rental|storage\s+unit|yard\b|shop\s+space|lease\s+payment|equipment\s+rental/i],
    ["Software", /software|subscription|saas|app\s+store|cloud\s+plan|monthly\s+plan/i],
    ["Travel", /hotel|motel|inn\b|flight|airline|parking|ferry|train\s+ticket/i],
    ["Materials", /lumber|plywood|shingle|roof|siding|cement|concrete|drywall|insulation|pipe|wire|screw|nail|bundle|material|building/i]
  ];
  let category = "Materials";
  for (const [name, re] of catWords) {
    if (re.test(raw)) { category = name; break; }
  }

  const skipLine = /\b(total|sub\s*total|gst|hst|tax|change|cash|debit|credit|balance|visa|mastercard|interac|approv|auth|points|savings)\b/i;
  const items = [];
  for (const line of lines) {
    if (items.length >= 8) break;
    if (skipLine.test(line)) continue;
    if (!/[a-z]{2}/i.test(line)) continue;
    const amount = prMoneyOn(line);
    if (amount <= 0) continue;
    const label = line.replace(/\$?\s*\d{1,3}(?:,\d{3})*\.\d{2}\s*[A-Z]?\s*$/, "").replace(/\s{2,}/g, " ").trim();
    if (label.length < 2) continue;
    items.push({ label: label.slice(0, 80), amount });
  }

  return {
    vendor,
    date,
    subtotal,
    gst,
    total,
    category,
    summary: items.length ? `${items[0].label}${items.length > 1 ? ` + ${items.length - 1} more` : ""}`.slice(0, 120) : `${category} from ${vendor || "the store"}`,
    lines: items
  };
};

/* The server reader runs first, with a key or on the free keyless lane. The
   phone reads the slip only when the server reader cannot be reached. */
var prRead = async (photo) => {
  const draft = prDraft();
  if (!draft) return;
  prSetDraft({ ...draft, reading: true, readStage: "server", readError: "", readNote: "" });
  prRepaint();
  let payload = null;
  let status = 0;
  try {
    const res = await fetch("/api/receipt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image: photo })
    });
    status = res.status;
    payload = await res.json().catch(() => null);
  } catch (err) {
    payload = null;
  }
  const now = prDraft();
  if (!now) return;
  const serverUnavailable = status === 0 || status === 404 || status === 503 || status >= 500 || !payload || payload.error === "not-configured" || (!payload.ok && !payload.error);
  if (serverUnavailable) {
    await prReadOnDevice(photo);
    return;
  }
  if (!payload || !payload.ok || !payload.receipt) {
    prSetDraft({
      ...now,
      reading: false,
      readError: "could-not-read",
      readNote: (payload && payload.message) || "The slip came back unreadable. Take the picture again with the whole receipt in the frame, flat and in good light."
    });
    prRepaint();
    return;
  }
  const r = payload.receipt || {};
  const total = round2(Number(r.total) || 0);
  const gst = round2(Number(r.gst) || 0);
  const subtotal = round2(Number(r.subtotal) || Math.max(0, total - gst));
  prSetDraft({
    ...now,
    reading: false,
    readError: "",
    readNote: "",
    readBy: payload.label || payload.model || "camera",
    readByModel: String(payload.model || ""),
    readProvider: String(payload.provider || ""),
    readKeyless: Boolean(payload.keyless),
    vendor: String(r.vendor || "").slice(0, 60),
    date: prValidDate(r.date) ? String(r.date) : todayISO(),
    subtotal,
    gst,
    total: total || round2(subtotal + gst),
    category: PR_CATEGORIES.includes(r.category) ? r.category : "Materials",
    note: String(r.summary || "").slice(0, 120),
    lines: Array.isArray(r.lines) ? r.lines.slice(0, 12).map((l) => ({ label: String(l.label || l.description || "").slice(0, 80), amount: round2(Number(l.amount) || 0) })) : []
  });
  prRepaint();
};

/* The fallback that needs nothing: the slip is read here on the device. */
var prReadOnDevice = async (photo) => {
  const draft = prDraft();
  if (!draft) return;
  prSetDraft({ ...draft, reading: true, readStage: "device", readError: "", readNote: "" });
  prRepaint();
  let text = "";
  let failed = "";
  try {
    text = await prOcr(photo);
  } catch (err) {
    failed = err && err.message === "slow-reader" ? "slow" : "load";
  }
  const now = prDraft();
  if (!now) return;
  const read = failed ? { total: 0, subtotal: 0 } : prParseReceipt(text);
  if (!read.total && !read.subtotal) {
    prSetDraft({
      ...now,
      reading: false,
      readStage: "",
      readError: "could-not-read",
      readNote: failed === "load"
        ? "The on-device reader would not load. Check the signal and try again, or type the figures in below."
        : failed === "slow"
          ? "The reader took too long to start. Try again on a better signal, or type the figures in."
          : "The reader could not make out the figures. Lay the slip flat, fill the frame and take it again in good light."
    });
    prRepaint();
    return;
  }
  prSetDraft({
    ...now,
    reading: false,
    readStage: "",
    readError: "",
    readNote: "",
    readBy: "device",
      readByModel: "",
      readProvider: "device",
      readKeyless: false,
    vendor: read.vendor || now.vendor,
    date: read.date || now.date || todayISO(),
    subtotal: read.subtotal,
    gst: read.gst,
    total: read.total,
    category: read.category || "Materials",
    note: read.summary || "",
    lines: read.lines || []
  });
  prRepaint();
};

var prTakeFile = async (file) => {
  if (!file) return;
  if (!/^image\//i.test(file.type || "")) {
    toast("That is not a picture", "Photograph the paper receipt, or pick the photo you already took.", "warn");
    return;
  }
  const photo = await prShrink(file);
  if (!photo) {
    toast("The picture would not open", "Try taking it again, or pick a different photo.", "warn");
    return;
  }
  const me = prMe();
  prSetDraft({
    id: uid("PR"),
    photo,
    personKind: me.kind,
    personId: me.id,
    personName: me.name,
    at: new Date().toISOString(),
    vendor: "",
    date: todayISO(),
    subtotal: 0,
    gst: 0,
    total: 0,
    category: "Materials",
    jobId: "",
    note: "",
    lines: [],
    reading: false,
    readError: "",
    readNote: ""
  });
  prRepaint();
  await prRead(photo);
};

/* A partner receipt also goes to the partner's own book when the plan includes
   books. Solo has no partner book, so its receipts go to Tiger Striped's books
   only. The server checks the plan again and posts to doc.partnerBooks. */
var prPartnerBookOn = (partner) => {
  const plan = String(partner?.plan || "solo").trim().toLowerCase().replace(/[\s_]+/g, "-");
  return plan === "crew" || plan === "multi" || plan === "multi-crew" || plan === "multicrew";
};
var prFileInPartnerBook = async (scan) => {
  if (!scan || scan.personKind !== "partner") return { skipped: true };
  const partner = (get().roofing?.contractors || []).find((c) => c && String(c.id) === String(scan.personId)) || null;
  if (!prPartnerBookOn(partner)) return { skipped: true };
  try {
    const res = await fetch("/api/books/receipts", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receiptId: scan.id,
        vendor: scan.vendor,
        date: scan.date,
        subtotal: scan.subtotal,
        gst: scan.gst,
        total: scan.total,
        category: scan.category,
        jobId: scan.jobId
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return { ok: false, error: data.error || "The partner book did not take the receipt." };
    return { ok: true, entry: data.entry, duplicate: Boolean(data.duplicate) };
  } catch (err) {
    return { ok: false, error: "Could not reach the partner book." };
  }
};

/* Credit the person who paid, and file the cost in the books. The books post it
   against partner funds held (2150) rather than the bank, because no company
   money left the account: the person paid and the company owes them back. */
var prLog = () => {
  const draft = prDraft();
  if (!draft) return null;
  const vendor = String(val("pr-vendor") || draft.vendor || "").trim();
  const pickedDate = String(val("pr-date") || draft.date || "").slice(0, 10);
  const date = prValidDate(pickedDate) ? pickedDate : todayISO();
  const subtotal = round2(Number(val("pr-subtotal") || draft.subtotal) || 0);
  const gst = round2(Number(val("pr-gst") || draft.gst) || 0);
  const total = round2(Number(val("pr-total") || 0) || subtotal + gst);
  /* The refund and the books have to use one number. A slip whose total disagrees with
     subtotal + GST used to over-credit the person and leave money stranded in 2150. */
  if ((subtotal > 0 || gst > 0) && Math.abs(total - round2(subtotal + gst)) > 0.01) {
    toast("The total does not add up", `Subtotal ${money(subtotal)} plus GST ${money(gst)} is ${money(round2(subtotal + gst))}, not ${money(total)}. Correct the slip before filing it.`, "warn");
    return null;
  }
  const category = PR_CATEGORIES.includes(val("pr-category")) ? val("pr-category") : draft.category || "Materials";
  const jobId = String(val("pr-job") || "").trim();
  const note = String(val("pr-note") || draft.note || "").trim().slice(0, 140);
  if (!vendor) {
    toast("Who was it from?", "Type the store name on the receipt so the books can show it.", "warn");
    return null;
  }
  if (total <= 0) {
    toast("The total is missing", "Check the total on the slip and type it in.", "warn");
    return null;
  }
  if (subtotal <= 0 && gst <= 0) {
    toast("Nothing to post", "A receipt needs a subtotal or a GST amount.", "warn");
    return null;
  }
  const s2 = get();
  const me = prMe();
  const kind = draft.personKind || me.kind;
  const personId = draft.personId || me.id;
  const personName = draft.personName || me.name;
  if (!["admin", "partner", "sales"].includes(kind)) {
    toast("Crew access", "Only the office, a partner or a sales associate can file a receipt here.", "warn");
    return null;
  }
  const rosterPartner = kind === "partner" ? (s2.roofing?.contractors || []).find((x) => String(x.id) === String(personId)) || myContractor() : null;
  if (kind === "partner" && !rosterPartner) {
    toast("Partner not on the roster", "Ask the office to add this partner back before filing the receipt, so the credit goes to the right funds.", "warn");
    return null;
  }
  const id = draft.id || uid("PR");
  const scan = {
    id,
    at: new Date().toISOString(),
    date,
    vendor,
    subtotal,
    gst,
    total,
    category,
    jobId,
    note,
    photo: draft.photo,
    personKind: kind,
    personId,
    personName,
    readBy: draft.readBy || (draft.readError ? "typed" : "camera"),
    readByModel: draft.readByModel || "",
    readProvider: draft.readProvider || "",
    readKeyless: Boolean(draft.readKeyless),
    lines: draft.lines || [],
    credited: round2(total),
    status: "logged"
  };
  prScans().unshift(scan);

  /* The expense the books will post. paidBy "partner" means the company owes
     the person, so the credit side is partner funds held, never the bank. */
  s2.accounting = s2.accounting || {};
  s2.accounting.expenses = Array.isArray(s2.accounting.expenses) ? s2.accounting.expenses : [];
  s2.accounting.expenses.unshift({
    id: `PRX-${id}`,
    at: date,
    vendor,
    category,
    amount: subtotal,
    gstAmount: gst,
    note: [note, jobId].filter(Boolean).join(" \xB7 "),
    paidBy: kind === "admin" ? "company" : kind === "partner" ? "partner" : "associate",
    partnerId: kind === "admin" ? "" : personId,
    partnerName: kind === "admin" ? "Company card" : personName,
    receiptId: id
  });

  if (kind === "admin") {
    /* The company card paid, so the money really left the account. */
    scan.settled = "company";
    scan.paidAt = scan.at;
    scan.paidBy = personName;
    s2.store = s2.store || {};
    s2.store.funds = round2((Number(s2.store.funds) || 0) - total);
  } else if (kind === "partner") {
    const c = rosterPartner;
    c.walletBalance = round2((Number(c.walletBalance) || 0) + total);
    scan.settled = "funds";
    scan.fundsCreditedAt = scan.at;
    scan.status = "credited";
    c.walletTxns = [{
      id: uid("WLT"),
      at: new Date().toISOString(),
      type: "credit",
      amount: total,
      label: `Receipt ${id} \xB7 ${vendor} \xB7 paid for Tiger Striped`,
      method: "receipt",
      kind: "reimbursement",
      balance: c.walletBalance
    }, ...(Array.isArray(c.walletTxns) ? c.walletTxns : [])].slice(0, 400);
  } else if (kind === "sales") {
    try {
      logExpense(personId, {
        category,
        vendor,
        amount: total,
        gst,
        paidBy: "associate",
        date,
        notes: `Receipt ${id}${jobId ? ` \xB7 ${jobId}` : ""} \xB7 bought for Tiger Striped`,
        receipt: id
      });
    } catch (err) {
      console.warn("Sales expense was not filed", err);
    }
  }

  prSetDraft(null);
  addAudit({
    actor: personName,
    action: "Receipt logged",
    subject: `${id} \xB7 ${vendor}`,
    outcome: `${money(total)} \xB7 ${category}${jobId ? ` \xB7 ${jobId}` : ""} \xB7 credited to ${personName} \xB7 ${draft.readError ? "typed by hand" : `read by ${draft.readBy || "the camera"}`}`
  });
  addAlert({
    tone: "ok",
    title: "Receipt filed",
    body: `${vendor} \xB7 ${money(total)} \xB7 ${category}${jobId ? ` \xB7 ${jobId}` : ""} \xB7 credited to ${personName}.`,
    icon: "camera",
    link: "#/partner-receipts"
  });
  save();
  toast("Receipt filed", `${money(total)} is credited to ${personName} and posted to Tiger Striped's books.`, "ok");
  prRepaint();
  return scan;
};

function partnerReceipts() {
  const s2 = get();
  const me = prMe();
  const all = prScans();
  const mine = s2.role === "admin" ? all : all.filter((r) => String(r.personId) === String(me.id));
  const draft = prDraft();
  const month = todayISO().slice(0, 7);
  const thisMonth = mine.filter((r) => String(r.date || "").slice(0, 7) === month);
  const creditedMonth = round2(thisMonth.reduce((n, r) => n + (Number(r.credited) || 0), 0));
  const creditedAll = round2(mine.reduce((n, r) => n + (Number(r.credited) || 0), 0));
  const wos = (s2.roofing?.workOrders || []).filter((w) => w && w.id).slice(0, 60);
  const jobOptions = [{ value: "", label: "No job \u2014 shop or office supplies" }, ...wos.map((w) => ({ value: w.id, label: `${w.id} \xB7 ${w.address || w.title || "job"}` }))];
  const readState = !draft ? "" : draft.reading
    ? draft.readStage === "device"
      ? `<div class="note mb10"><b>Reading the slip on this phone\u2026</b> The server reader could not be reached, so this phone is reading the slip. The picture stays on the device for this step. The first one takes a few seconds while it loads.</div>`
      : `<div class="note mb10"><b>Reading the receipt\u2026</b> The server reader is picking out the store, the date, the GST and the total. This takes a few seconds.</div>`
    : draft.readError === "could-not-read"
      ? `<div class="note warn mb10"><b>The reader could not read that one.</b> ${esc(draft.readNote || "Take the picture again, flat and in good light, with the whole receipt in the frame.")}</div>`
      : `<div class="note ok mb10"><b>${draft.readBy === "device" ? "Read on this device." : "Read from the picture."}</b> ${esc(draft.vendor || "The store")} \xB7 ${esc(draft.date || "")} \xB7 ${money(draft.total || 0)}. Check the figures, then file it.${s2.role === "admin" && draft.readBy && draft.readBy !== "device" && draft.readBy !== "camera" && draft.readBy !== "typed" ? `<div class="tiny dim mt4" data-pr-model title="${esc(draft.readByModel || "")}">Model: ${esc(draft.readBy)}${draft.readKeyless ? " \xB7 keyless" : ""}</div>` : ""}</div>`;

  const selfPartner = me.kind === "partner"
    ? (s2.roofing?.contractors || []).find((c) => c && String(c.id) === String(me.id)) || (typeof myContractor === "function" ? myContractor() : null)
    : null;
  const ownBook = me.kind === "partner" && prPartnerBookOn(selfPartner);

  return {
    title: "Snap a receipt",
    eyebrow: "Tiger Striped",
    html: `
      <div class="page-head">
        <div><h1>Snap a receipt</h1><div class="lede">Bought something for Tiger Striped? Photograph the receipt. The receipt reader picks out the store, the date, the GST and the total, the cost goes into the books, and the money comes back to your account.</div></div>
        <div class="actions">
          ${badge(me.kind === "admin" ? "Company card" : me.label, "tiger")}
          ${me.kind === "partner" ? badge(`Funds ${money(me.wallet)}`, "viking") : ""}
        </div>
      </div>

      ${s2.role === "admin" ? (() => {
        const people = prPeople();
        const owed = round2(people.reduce((n4, p) => n4 + p.owed, 0));
        if (!people.length) return "";
        return `<div class="card mb18">
        <div class="card-head"><h3>Who to pay</h3><div class="right">${badge(owed > 0 ? `${money(owed)} owed` : "All settled", owed > 0 ? "warn" : "ok")}</div></div>
        <div class="small muted mb10">Every receipt is filed against the person who paid, so this is the list to pay. A partner receipt is already credited to their partner funds, so it does not appear here as a second cash payout; a sales associate's receipt is paid back with their commission payout (or from this list) and posted to the books.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Person</th><th>Paid as</th><th class="r">Receipts</th><th class="r">Owed</th><th class="r">Paid back</th><th></th></tr></thead><tbody>
          ${people.map((p) => `<tr>
            <td><b>${esc(p.name)}</b><div class="tiny dim">${esc(p.id)}</div></td>
            <td class="small">${p.kind === "partner" ? "Partner" : p.kind === "sales" ? "Sales associate" : "Office"}</td>
            <td class="r num">${p.count}</td>
            <td class="r num" style="color:${p.owed > 0 ? "var(--warn)" : "inherit"}">${money(p.owed)}</td>
            <td class="r num">${money(p.paid)}</td>
            <td class="r">${p.owed > 0 ? `<button class="btn xs primary" data-action="pr-pay" data-id="${esc(p.id)}">Pay ${money(p.owed)}</button>` : badge("Settled", "ok")}</td>
          </tr>`).join("")}
        </tbody></table></div>
      </div>`;
      })() : ""}

      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${draft ? "Check it, then file it" : "Take the picture"}</h3><div class="right">${badge(draft ? "Read" : "Camera", draft ? "ok" : "muted")}</div></div>
          ${!draft ? `
            <div class="pr-shoot">
              <div class="pr-shoot-frame">${icon("camera")}<b>Lay the receipt flat</b><span>The whole slip in the frame, in good light. The reader picks out the printed total, the GST line and the store name \u2014 no account or key needed.</span></div>
              <label class="btn primary block" for="pr-file">${icon("camera")}Snap the receipt</label>
              <input id="pr-file" type="file" accept="image/*" capture="environment" hidden>
              <label class="btn ghost block mt8" for="pr-file-lib">${icon("file")}Choose a photo instead</label>
              <input id="pr-file-lib" type="file" accept="image/*" hidden>
            </div>
                          <div class="tiny dim mt12">Nothing is typed if the reader can make it out. The picture goes to the server reader first. With no company key, that lane is a free public third-party provider outside Tiger Striped, so the receipt picture and details can leave Tiger Striped. With a company AI key, the server reader uses only your provider and no free public AI provider is used. If the server cannot be reached or cannot read the slip, this phone reads it with an open-source reader. You always check and correct the figures before they reach the books.</div>
          ` : `
            ${readState}
            <div class="pr-review">
              <div class="pr-photo"><img src="${esc(draft.photo)}" alt="The receipt you photographed" loading="lazy" decoding="async"></div>
              <div class="pr-fields">
                ${field({ label: "Store", id: "pr-vendor", value: draft.vendor || "", placeholder: "e.g. Roofmart" })}
                ${field({ label: "Date on the receipt", id: "pr-date", type: "date", value: draft.date || todayISO() })}
                ${field({ label: "Subtotal (before GST)", id: "pr-subtotal", type: "number", value: Number(draft.subtotal) || 0 })}
                ${field({ label: "GST", id: "pr-gst", type: "number", value: Number(draft.gst) || 0 })}
                ${field({ label: "Total paid", id: "pr-total", type: "number", value: Number(draft.total) || 0 })}
                ${field({ label: "What it was for", id: "pr-category", type: "select", options: PR_CATEGORIES.map((c) => ({ value: c, label: c, selected: c === draft.category })) })}
                ${field({ label: "Job it belongs to", id: "pr-job", type: "select", options: jobOptions.map((o) => ({ ...o, selected: o.value === draft.jobId })) })}
                ${field({ label: "Note", id: "pr-note", value: draft.note || "", placeholder: "e.g. 12 bundles of shingles" })}
              </div>
            </div>
            ${draft.lines && draft.lines.length ? `<div class="mt12"><div class="tiny dim mb6">What the camera saw on the slip</div>${draft.lines.map((l) => kv(esc(l.label || "line"), money(l.amount))).join("")}</div>` : ""}
            <div class="btn-row mt14">
              <button class="btn primary" data-action="pr-log">${icon("check")}File it and credit ${esc(me.kind === "admin" ? "the company" : me.name)}</button>
              <button class="btn ghost" data-action="pr-clear">${icon("x")}Start over</button>
            </div>
            <div class="tiny dim mt10">${me.kind === "admin" ? "The company card paid, so this comes straight out of the company account." : `${esc(me.name)} is credited ${money(Number(draft.total) || 0)} and the cost is posted to Tiger Striped's books ${me.kind === "sales" ? "against commission payable, then paid back to you" : "against partner funds held"}.${ownBook ? " The same receipt is also filed in your own partner book as a separate entry." : ""}`}</div>
          `}
        </div>

        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>Your account</h3><div class="right">${badge(me.label, "muted")}</div></div>
            ${kv("This month", money(creditedMonth))}
            ${kv("Everything credited", money(creditedAll))}
            ${kv("Receipts on file", `${mine.length}`)}
            ${me.kind === "partner" ? kv("Funds balance", money(me.wallet)) : ""}
            <div class="tiny dim mt10">${me.kind === "partner" ? "The credit lands in your partner funds and is used for seats or bid fees; it is not also paid out as a separate cash reimbursement." : me.kind === "sales" ? "The credit is filed against your commission, so it is paid back with your next commission payout, or from the office list." : "Company card receipts come out of the company account and post straight to the books."}</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Where it goes</h3><div class="right">${badge("Books", "viking")}</div></div>
            <div class="small">Every receipt becomes an expense in Tiger Striped's books the moment you file it: the cost against the job or the category, and the GST on it as an input tax credit. A partner receipt credits partner funds held; a sales associate receipt credits your commission; a company card receipt comes out of the company account.${ownBook ? " Because your plan includes partner books, the same receipt is also filed in your own company book as a separate entry: the cost goes to the expense account for its category, the GST to GST input tax credits (1200), and the total to Cash (1000)." : me.kind === "partner" ? " Your Solo plan has no partner book, so the receipt goes to Tiger Striped's books only." : ""}</div>
            ${get().role === "admin" ? `<div class="btn-row mt12"><a class="btn ghost sm" href="#/accounting">${icon("bill")}Accounting &amp; books</a></div>` : ownBook ? `<div class="btn-row mt12"><a class="btn ghost sm" href="#/books">${icon("bill")}Your Books</a></div>` : ""}
          </div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${s2.role === "admin" ? "Every receipt on file" : "Your receipts"}</h3><div class="right">${badge(`${mine.length} filed`, mine.length ? "viking" : "muted")}</div></div>
        ${mine.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Receipt</th><th>Store</th><th>For</th><th class="r">Total</th><th class="r">Credited</th><th>Read by</th><th></th></tr></thead><tbody>
          ${mine.slice(0, 40).map((r) => `<tr>
            <td class="small">${esc(r.id)}<div class="tiny dim">${fmtDate(r.date)}</div></td>
            <td class="small">${esc(r.vendor)}${r.note ? `<div class="tiny dim">${esc(r.note)}</div>` : ""}</td>
            <td class="small">${esc(r.category)}<div class="tiny dim">${esc(r.jobId || "No job")}</div></td>
            <td class="r num">${money(r.total)}</td>
            <td class="r num">${money(r.credited)}${r.paidAt ? `<div class="tiny dim">paid ${fmtDate(r.paidAt)}</div>` : r.fundsCreditedAt || r.settled === "funds" ? `<div class="tiny dim" style="color:var(--ok)">in partner funds</div>` : `<div class="tiny dim" style="color:var(--warn)">owed</div>`}</td>
            <td class="small">${esc(r.readBy === "camera" ? "Camera" : r.readBy === "device" ? "On device" : r.readBy === "typed" ? "By hand" : String(r.readBy || "Camera").slice(0, 32))}${s2.role === "admin" && r.readByModel ? `<div class="tiny dim">${esc(r.readByModel)}${r.readKeyless ? " \xB7 keyless" : ""}</div>` : ""}${s2.role === "admin" ? `<div class="tiny dim">${esc(r.personName)}</div>` : ""}</td>
            <td class="r"><button class="btn xs ghost" data-action="pr-open" data-id="${esc(r.id)}">View</button></td>
          </tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted">No receipts yet. Take the first picture on the left and it will be filed here with the credit.</div>`}
      </div>
    `
  };
}

/* Unique name: payroll.js also declares `handlers27`, which overwrote this
   table and left the receipt buttons showing "Not available here". */
var handlersPartnerReceipts = {
  "pr-log": async () => {
    const role = get().role;
    if (!["admin", "sales", "contractor"].includes(role)) return toast("Crew access", "Only the office, a partner or a sales associate can file a receipt here.", "warn");
    const scan = prLog();
    if (!scan || scan.personKind !== "partner") return;
    const filed = await prFileInPartnerBook(scan);
    if (filed.skipped) return;
    if (filed.ok) {
      toast("Also filed in your own book", `${scan.id} \xB7 ${filed.entry?.id || "journal entry"} \xB7 ${money(scan.total)} added to your Books screen.`, "ok");
    } else {
      toast("Your own book did not take the receipt", `The receipt went to Tiger Striped's books, but not your own book. ${filed.error || "Tell the office so they can check it."}`, "warn");
    }
  },
  "pr-pay": (personId) => {
    const s2 = get();
    if (s2.role !== "admin") return toast("Office only", "The office pays the receipts back.", "warn");
    const rows = prUnpaidFor(personId);
    if (!rows.length) return toast("Nothing to pay", "Every receipt for that person is already settled.", "warn");
    const total = round2(rows.reduce((n, r) => n + (Number(r.credited) || 0), 0));
    const kind = rows[0].personKind;
    const name = rows[0].personName;
    if (kind === "admin") return toast("Company card receipt", "A company card receipt is already paid from the company account and is not owed to the office.", "info");
    /* A sales associate's receipt is a real reimbursement: post it to the books
       Dr 2300 / Cr 1000 and clear the credit, instead of only marking the slip. */
    if (kind === "sales") {
      if (typeof paySalesReceipts !== "function") return toast("Sales payout unavailable", "Reload the app and try again.", "warn");
      const paid = paySalesReceipts(personId);
      if (!paid.ok) return toast("Receipts not paid", paid.error || "The books did not accept that payment.", "warn");
      toast("Receipts paid", `${money(paid.total)} to ${name} \xB7 ${paid.count} receipt${paid.count === 1 ? "" : "s"} \xB7 reimbursed with payout ${paid.payout.id}`, "ok");
      prRepaint();
      return;
    }
    /* Without the partner card there is no wallet and no cash to move, so paying would
       mark the slips settled and leave the books disagreeing with the bank. */
    if (kind === "partner" && !(s2.roofing?.contractors || []).some((x) => String(x.id) === String(personId))) {
      return toast("Partner not on the roster", "Add the partner back to the roster before their receipts can be paid.", "warn");
    }
    const at = (/* @__PURE__ */ new Date()).toISOString();
    rows.forEach((r) => {
      r.paidAt = at;
      r.paidBy = currentPersona().name || "Office";
      r.settled = kind === "partner" ? "cash" : "commission";
    });
    if (kind === "partner") {
      const c = (s2.roofing?.contractors || []).find((x) => String(x.id) === String(personId));
      if (c) {
        c.walletBalance = round2((Number(c.walletBalance) || 0) - total);
        c.walletTxns = [{
          id: uid("WLT"),
          at,
          type: "debit",
          amount: -total,
          label: `Receipts paid back \xB7 ${rows.length} receipt${rows.length === 1 ? "" : "s"}`,
          method: "reimbursement",
          kind: "reimbursement",
          balance: c.walletBalance
        }, ...(Array.isArray(c.walletTxns) ? c.walletTxns : [])].slice(0, 400);
        s2.store = s2.store || {};
        s2.store.funds = round2((Number(s2.store.funds) || 0) - total);
      }
    }
    save();
    addAudit({ actor: currentPersona().name || "Office", action: "Receipts paid back", subject: name, outcome: `${money(total)} \xB7 ${rows.length} receipt${rows.length === 1 ? "" : "s"} \xB7 ${kind === "partner" ? "paid from the account into partner funds" : "settled against commission"}` });
    toast("Receipts settled", `${money(total)} to ${name} \xB7 ${rows.length} receipt${rows.length === 1 ? "" : "s"}`, "ok");
    prRepaint();
  },
  "pr-clear": () => {
    prSetDraft(null);
    prRepaint();
  },
  "pr-reread": () => {
    const d = prDraft();
    if (d) prRead(d.photo);
  },
  "pr-open": (id) => {
    const r = prScans().find((x) => String(x.id) === String(id));
    if (!r) return toast("Receipt not found", "That receipt is no longer on file.", "warn");
    openModal({
      title: `${r.id} \xB7 ${r.vendor}`,
      subtitle: `${fmtDate(r.date)} \xB7 ${r.category}${r.jobId ? ` \xB7 ${r.jobId}` : ""}`,
      submitLabel: "Close",
      action: "pr-close",
      body: `<div class="pr-photo mb12"><img src="${esc(r.photo)}" alt="The receipt" loading="lazy" decoding="async"></div>
        ${kv("Subtotal", money(r.subtotal))}
        ${kv("GST", money(r.gst))}
        ${kv("Total paid", money(r.total))}
        ${kv("Credited to", esc(r.personName))}
        ${kv("Read by", esc(r.readBy === "camera" ? "The camera" : r.readBy === "device" ? "This device" : r.readBy === "typed" ? "Typed by hand" : r.readBy))}
        ${typeof get === "function" && get().role === "admin" && r.readByModel ? kv("AI model", `${esc(r.readByModel)}${r.readKeyless ? " \xB7 keyless" : ""}`) : ""}
        ${r.note ? `<div class="tiny dim mt8">${esc(r.note)}</div>` : ""}`
    });
  },
  "pr-close": () => closeModal()
};


/* Keep the typed figures in the draft as they are entered. The app repaints on
   timers, sync events and after every action; without this the form snapped back
   to the blank draft and erased what the person had just typed. */
var prSyncDraft = (ev) => {
  const el = ev.target;
  if (!el || !el.id) return;
  const s2 = get();
  const draft = s2.receiptDraft && s2.receiptDraft.photo ? s2.receiptDraft : null;
  if (!draft) return;
  switch (el.id) {
    case "pr-vendor": draft.vendor = String(el.value || "").slice(0, 60); break;
    case "pr-date": if (prValidDate(el.value)) draft.date = el.value; break;
    case "pr-subtotal": draft.subtotal = round2(Number(el.value) || 0); break;
    case "pr-gst": draft.gst = round2(Number(el.value) || 0); break;
    case "pr-total": draft.total = round2(Number(el.value) || 0); break;
    case "pr-category": if (PR_CATEGORIES.includes(el.value)) draft.category = el.value; break;
    case "pr-job": draft.jobId = String(el.value || "").trim(); break;
    case "pr-note": draft.note = String(el.value || "").slice(0, 140); break;
    default: return;
  }
  save();
};
/* Two file pickers: one opens the camera on a phone, one opens the photo
   library. Change events are caught once, here, rather than per render. */
if (typeof document !== "undefined" && document && typeof document.addEventListener === "function") {
  document.addEventListener("input", prSyncDraft);
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (!el || !el.id) return;
    if (el.id === "pr-file" || el.id === "pr-file-lib") {
      const file = el.files && el.files[0];
      el.value = "";
      if (file) prTakeFile(file);
      return;
    }
    if (el.id.startsWith("pr-")) prSyncDraft(ev);
  });
}
