// files/js/views/tigers-pawn.js
/* TIGERS PAW-N — pawn loans, outright purchases, shop sales and layaway for every
   signed-in account. Sellers send 1 video and 5 pictures. The office accepts or
   declines, sets the offer, and a contract goes to the seller to accept, e-sign
   and mail by Canada Post with proof. Tiger Striped fronts the Canada Post fee
   and is repaid first with a 50% fronting fee. Pawn loans run 30 days with a 30%
   loan fee. All figures are in Canadian dollars. */
var TP_LOAN_FEE_PCT = 0.3;
var TP_DELIVERY_FRONT_PCT = 0.5;
var TP_LOAN_TERM_DAYS = 30;
var TP_MAIL_DAYS = 7;
var TP_LAYAWAY_DOWN_PCT = 0.2;
var TP_LAYAWAY_DAYS = 30;
var TP_CATEGORIES = ["Jewellery", "Watches", "Electronics", "Tools", "Instruments", "Collectibles", "Vehicles", "Other"];
var TP_CONDITIONS = ["New", "Like new", "Good", "Fair", "For parts"];
var TP_PROVINCES = ["AB", "BC", "SK", "MB", "ON", "QC", "NB", "NS", "PE", "NL", "YT", "NT", "NU"];
var TP_TERMS_VERSION = "TIGERS PAW-N Terms v1 · December 2026";

var tpPremium = (s2 = get(), email = "") => typeof premiumIsActive === "function" && premiumIsActive(s2, email);
var tpLoanFeePctFor = (premium = false) => premium ? (typeof PREM_PAWN_LOAN_FEE_PCT === "number" ? PREM_PAWN_LOAN_FEE_PCT : 0.2) : TP_LOAN_FEE_PCT;
var tpLayawayDownPctFor = (premium = false) => premium ? (typeof PREM_PAWN_LAYAWAY_DOWN_PCT === "number" ? PREM_PAWN_LAYAWAY_DOWN_PCT : 0.1) : TP_LAYAWAY_DOWN_PCT;
var tpPctText = (pct) => `${Math.round((Number(pct) || 0) * 100)}%`;
var tpPer100Text = (pct) => `$${Math.round((Number(pct) || 0) * 100)} per $100`;
var tpLoanFeeWith = (principal, pct) => round2(Math.max(0, Number(principal) || 0) * (Number(pct) || 0));
var tpLoanFeeFor = (principal, s2 = get()) => tpLoanFeeWith(principal, tpLoanFeePctFor(tpPremium(s2)));
var tpRedemptionFor = (principal, s2 = get()) => round2((Number(principal) || 0) + tpLoanFeeFor(principal, s2));
var tpContractLoanFeePct = (c) => {
  const stored = Number(c && c.loanFeePct);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const amount = Number(c && c.offerAmount) || 0;
  const fee = Number(c && c.loanFee) || 0;
  return amount > 0 && fee > 0 ? fee / amount : TP_LOAN_FEE_PCT;
};
var tpLoanFee = (principal) => round2(Math.max(0, Number(principal) || 0) * TP_LOAN_FEE_PCT);
var tpDeliveryFrontFee = (fee) => round2(Math.max(0, Number(fee) || 0) * TP_DELIVERY_FRONT_PCT);
var tpDeliveryTotal = (fee) => round2(Math.max(0, Number(fee) || 0) + tpDeliveryFrontFee(fee));
var tpCashToSeller = (amount, deliveryFee) => round2((Number(amount) || 0) - tpDeliveryTotal(deliveryFee));
var tpTdSameCity = (sub, city) => {
  const sellerCity = city || sub?.city || sub?.signature?.city || "";
  return typeof tdFlatSameCity === "function" ? tdFlatSameCity(sellerCity, typeof TD_FLAT_RECEIVING_CITY === "string" ? TD_FLAT_RECEIVING_CITY : "Calgary") : String(sellerCity || "").trim().toLowerCase() === "calgary";
};
var tpRedemptionTotal = (principal) => round2((Number(principal) || 0) + tpLoanFee(principal));
var tpSimpleAprPctFor = (pct) => Math.round(((Number(pct) || 0) * 365 / TP_LOAN_TERM_DAYS) * 100);
var tpSimpleAprPct = tpSimpleAprPctFor(TP_LOAN_FEE_PCT);
var tpMoney = (value) => money(round2(Number(value) || 0));
var tpSameEmail = (a, b) => Boolean(String(a || "").trim()) && String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
var tpRoleLabel = (role) => ({ sales: "Sales associate", contractor: "Partner", worker: "Crew", admin: "Office", customer: "Customer" })[role] || "Account";
var tpMe = (s2) => {
  const who = typeof currentPersona === "function" ? currentPersona() : {};
  const email = String(s2.auth?.email || s2.remote?.email || s2.staffSession || s2.profile?.email || who.email || "").toLowerCase();
  return { email, name: String(who.name || s2.profile?.name || s2.auth?.name || "Account").trim() || "Account", role: s2.role };
};
var tpMaskId = (value) => {
  const text = String(value || "").replace(/\s+/g, "");
  return text.length <= 4 ? text : `••••${text.slice(-4)}`;
};
var tpIsoDate = (value) => {
  const d = value instanceof Date ? value : new Date(value || Date.now());
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};
var tpDateText = (value) => {
  const d = value instanceof Date ? value : new Date(value || "");
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
};

var tpSeedShop = () => {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  return [
    { id: "TP-SHOP-101", title: "Diamond Solitaire Ring", category: "Jewellery", condition: "Good", price: 680, photo: "./photos/store-ring.jpg", note: "White gold band with a brilliant-cut centre stone. Cleaned, tested and ready to wear.", status: "available", at: now },
    { id: "TP-SHOP-102", title: "Rose Gold Automatic Watch", category: "Watches", condition: "Like new", price: 420, photo: "./photos/store-watch-rose-gold.jpg", note: "Automatic movement, fluted bezel and a rose-gold-tone bracelet. Runs strong and keeps good time.", status: "available", at: now },
    { id: "TP-SHOP-103", title: "Tiger Striped Tool Bag", category: "Tools", condition: "Good", price: 95, photo: "./photos/store-tool-bag.jpg", note: "Heavy canvas tool bag with copper tiger stripes and reinforced straps. Every zipper works.", status: "available", at: now },
    { id: "TP-SHOP-104", title: "Black & Gold Dress Watch", category: "Watches", condition: "Good", price: 260, photo: "./photos/store-watch-black-gold.jpg", note: "Slim dress watch with a black dial and gold-tone case. New battery and strap.", status: "available", at: now }
  ];
};
var tpStore = (s2) => {
  if (!s2.pawns || typeof s2.pawns !== "object" || Array.isArray(s2.pawns)) s2.pawns = {};
  const p = s2.pawns;
  if (!Array.isArray(p.submissions)) p.submissions = [];
  if (!Array.isArray(p.layaways)) p.layaways = [];
  if (!Array.isArray(p.shop)) p.shop = [];
  if (!p.seq || typeof p.seq !== "object") p.seq = {};
  if (!Number.isFinite(Number(p.seq.submission))) p.seq.submission = 1000 + p.submissions.length;
  if (!Number.isFinite(Number(p.seq.contract))) p.seq.contract = 1000 + p.submissions.filter((x) => x && x.contract).length;
  if (!Number.isFinite(Number(p.seq.layaway))) p.seq.layaway = 1000 + p.layaways.length;
  if (!Number.isFinite(Number(p.seq.shop))) p.seq.shop = 100 + p.shop.length;
  if (p.seeded !== true) {
    p.shop = tpSeedShop().concat(p.shop || []);
    p.seeded = true;
  }
  return p;
};

/* ---------- Device media store for the seller video ---------- */
var TP_MEDIA_DB = "tigers-pawn-media";
var tpVideoUrlCache = {};
var tpMediaDb = () => new Promise((resolve, reject) => {
  if (typeof indexedDB === "undefined") return reject(new Error("No media store"));
  const req = indexedDB.open(TP_MEDIA_DB, 1);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains("media")) req.result.createObjectStore("media");
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error || new Error("Could not open media store"));
});
var tpMediaPut = async (key, blob) => {
  const db = await tpMediaDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction("media", "readwrite");
    tx.objectStore("media").put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not save video"));
    tx.onabort = () => reject(tx.error || new Error("Could not save video"));
  });
  try { db.close(); } catch (err) {}
};
var tpMediaGet = async (key) => {
  const db = await tpMediaDb();
  const blob = await new Promise((resolve, reject) => {
    const tx = db.transaction("media", "readonly");
    const req = tx.objectStore("media").get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("Could not read video"));
  });
  try { db.close(); } catch (err) {}
  return blob;
};
var tpPhoto = (file) => new Promise((resolve) => {
  if (!file || !String(file.type || "").startsWith("image/")) return resolve("");
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 640;
      const scale = Math.min(1, max / Math.max(img.width || max, img.height || max));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.width || max) * scale));
      canvas.height = Math.max(1, Math.round((img.height || max) * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.62));
    };
    img.onerror = () => resolve("");
    img.src = String(reader.result || "");
  };
  reader.onerror = () => resolve("");
  reader.readAsDataURL(file);
});
var tpVideoSlotHtml = (sub) => `<div class="tp-video-slot" data-tp-video="${esc(sub.id)}" data-video-name="${esc(sub.media?.videoName || "item video")}"><span class="tiny dim">${icon("camera")}Loading video…</span></div>`;
var tpHydrateVideos = () => {
  const slots = [...document.querySelectorAll("[data-tp-video]:not([data-tp-video-ready])")];
  if (!slots.length) return;
  slots.forEach((slot) => {
    if (slot.dataset.tpLoading === "1") return;
    slot.dataset.tpLoading = "1";
    const id = slot.getAttribute("data-tp-video") || "";
    const name = slot.getAttribute("data-video-name") || "item video";
    const finishMissing = () => {
      slot.dataset.tpVideoReady = "missing";
      slot.innerHTML = `<span class="tp-video-missing">${icon("camera")} Video: ${esc(name)}. This video file is only on the device that uploaded it.</span>`;
    };
    if (tpVideoUrlCache[id]) {
      slot.dataset.tpVideoReady = "1";
      slot.innerHTML = `<video controls playsinline preload="metadata" src="${tpVideoUrlCache[id]}"></video>`;
      return;
    }
    tpMediaGet(`video:${id}`).then((blob) => {
      if (!blob) return finishMissing();
      tpVideoUrlCache[id] = URL.createObjectURL(blob);
      slot.dataset.tpVideoReady = "1";
      slot.innerHTML = `<video controls playsinline preload="metadata" src="${tpVideoUrlCache[id]}"></video>`;
    }).catch(finishMissing);
  });
};

/* ---------- Status helpers ---------- */
var tpSubStatus = (sub) => {
  if (sub?.contract) return sub.contract.status;
  return sub?.adminStatus === "declined" ? "declined" : "pending";
};
var tpStatusInfo = (sub) => {
  const st = tpSubStatus(sub);
  if (st === "pending") return { st, label: "Waiting for review", tone: "warn" };
  if (st === "declined") return { st, label: sub?.contract ? "Declined by seller" : "Declined by Tiger Striped", tone: "bad" };
  if (st === "sent") return { st, label: "Offer sent · accept or decline", tone: "tiger" };
  if (st === "signed") return { st, label: "Signed · mail by Canada Post", tone: "info" };
  if (st === "in_transit") return { st, label: "In transit · proof sent", tone: "tiger" };
  if (st === "funded") return { st, label: "Loan active · 30-day term", tone: "ok" };
  if (st === "completed") return { st, label: "Purchase completed", tone: "ok" };
  if (st === "redeemed") return { st, label: "Loan repaid · redeemed", tone: "ok" };
  if (st === "defaulted") return { st, label: "Defaulted · moved to shop", tone: "bad" };
  return { st, label: "In progress", tone: "muted" };
};
var tpStatusBadge = (sub) => {
  const info = tpStatusInfo(sub);
  return badge(info.label, info.tone);
};

/* ---------- Profit picture (30% loans, 50% delivery fronting) ---------- */
var tpStats = (p) => {
  let loanPrincipal = 0, loanProfit = 0, frontProfit = 0, deliveryRecovered = 0, cashOut = 0, fundedLoans = 0, completedBuys = 0, redeemedLoans = 0, defaultedLoans = 0;
  (p.submissions || []).forEach((sub) => {
    const c = sub?.contract;
    if (!c) return;
    if (!["funded", "redeemed", "defaulted", "completed"].includes(c.status)) return;
    deliveryRecovered += Number(c.deliveryTotal) || 0;
    frontProfit += Number(c.deliveryFrontFee) || 0;
    cashOut += Number(c.cashToSeller) || 0;
    if (sub.kind === "loan") {
      fundedLoans += 1;
      loanPrincipal += Number(c.offerAmount) || 0;
      loanProfit += Number(c.loanFee) || 0;
      if (c.status === "redeemed") redeemedLoans += 1;
      if (c.status === "defaulted") defaultedLoans += 1;
    } else if (c.status === "completed") {
      completedBuys += 1;
    }
  });
  let shopSales = 0;
  (p.shop || []).forEach((item) => { if (item.status === "sold" && item.salePrice) shopSales += Number(item.salePrice) || 0; });
  return {
    loanPrincipal: round2(loanPrincipal),
    loanProfit: round2(loanProfit),
    frontProfit: round2(frontProfit),
    totalProfit: round2(loanProfit + frontProfit),
    deliveryRecovered: round2(deliveryRecovered),
    cashOut: round2(cashOut),
    fundedLoans,
    completedBuys,
    redeemedLoans,
    defaultedLoans,
    shopSales: round2(shopSales)
  };
};

/* ---------- Contract wording ---------- */
var tpContractClausesHtml = (sub) => {
  const c = sub.contract || {};
  const loan = sub.kind === "loan";
  const amount = Number(c.offerAmount) || 0;
  const fee = Number(c.deliveryFee) || 0;
  const front = Number(c.deliveryFrontFee) || 0;
  const delTotal = Number(c.deliveryTotal) || 0;
  const cash = Number(c.cashToSeller) || 0;
  const serial = sub.serial ? ` Serial number: ${esc(sub.serial)}.` : "";
  const clauses = [];
  clauses.push(["1. Parties", `This ${loan ? "Pawn Loan and Security Agreement" : "Purchase and Sale Agreement"} (the "Agreement") is between <b>Tiger Striped Inc.</b> ("Tiger Striped", the ${loan ? "Pawnbroker" : "Buyer"}) and <b>${esc(sub.sellerName || "Seller")}</b> (the "${loan ? "Borrower" : "Seller"}"), email ${esc(sub.sellerEmail || "")}. Contract number ${esc(c.id || "")}. Offer date ${esc(fmtDate(c.sentAt || c.createdAt || sub.at))}.`]);
  clauses.push(["2. The item", `The Seller pledges or sells the following item: <b>${esc(sub.title || "Item")}</b>, category ${esc(sub.category || "Other")}, condition ${esc(sub.condition || "Used")}.${serial} Description: ${esc(sub.description || "")} The Seller sent Tiger Striped 1 video and 5 pictures of the item, which form part of this Agreement.`]);
  clauses.push(["3. Ownership, ID and lawful sale", "The Seller declares that the Seller owns the item, that it is free of liens and claims, that it was not stolen or obtained unlawfully, and that the Seller may lawfully pawn or sell it. The Seller gave a government-issued photo ID and a second piece of ID. The Seller authorizes Tiger Striped to check the IDs, serial numbers and ownership records. Tiger Striped may refuse or return any item that does not match the description, is stolen, has an altered serial number, or cannot be dealt with lawfully."]);
  if (loan) {
    const feePct = tpContractLoanFeePct(c);
    clauses.push(["4. Loan, term and cost", `Tiger Striped agrees to lend the Borrower <b>${tpMoney(amount)}</b> (the "Loan Principal") for a term of <b>${TP_LOAN_TERM_DAYS} days</b> from the day Tiger Striped marks the item received and funds the loan. The loan fee is <b>${tpPctText(feePct)} of the Loan Principal (${tpPer100Text(feePct)})</b> and equals <b>${tpMoney(c.loanFee)}</b>${c.premiumMember ? " under the Tiger Premium member rate" : ""}. The total amount to redeem the item is <b>${tpMoney(c.redemptionTotal)}</b> (Loan Principal plus loan fee). The estimated simple annual rate is about ${tpSimpleAprPctFor(feePct)}% based on a ${tpPctText(feePct)} fee for a ${TP_LOAN_TERM_DAYS}-day term; the annual percentage rate and disclosures are calculated as Alberta law requires. The Borrower may repay early at any time without penalty and pays the loan fee for the full term. The Borrower must pay the total amount to redeem to get the item back.`]);
  } else {
    clauses.push(["4. Purchase price", `Tiger Striped agrees to buy the item from the Seller for <b>${tpMoney(amount)}</b> (the "Purchase Price"). Legal title passes to Tiger Striped when Tiger Striped receives and accepts the item. The Seller sells the item as described above, with the ownership promises in clause 3.`]);
  }
  if (c.deliveryMethod === "tool_delivery") {
    const f = c.flatDelivery || { base: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 };
    clauses.push(["5. Same-city Tool Delivery Driver", `The Seller and Tiger Striped are in the same city (<b>${esc(c.sellerCity || sub.city || "Calgary")}</b>). The Seller must have the item ready for pickup at the address given in this Agreement. Tiger Striped arranges an approved independent Tool Delivery Driver to pick up the item from the Seller and deliver it to Tiger Striped at ${esc(typeof TD_FLAT_RECEIVING_ADDRESS === "string" ? TD_FLAT_RECEIVING_ADDRESS : "the Tiger Striped receiving address")}. The flat delivery rate is <b>${tpMoney(f.base)}</b> plus GST at 5% of <b>${tpMoney(f.gst)}</b>, for a total of <b>${tpMoney(f.total)}</b>. Tiger Striped pays the flat total, keeps <b>${tpMoney(f.tigerStripedKeeps)}</b> and pays the driver <b>${tpMoney(f.driverGets)}</b>. No Canada Post fee or fronting fee applies${fee > 0 ? ` (the Canada Post fee of ${tpMoney(fee)} and fronting fee of ${tpMoney(front)} do not apply)` : ""}. The driver signs pickup and drop-off and the Seller signs the pickup release. The driver saves the route snapshot and map tiles on the device before the run so the pickup and drop-off still open with no service. The route snapshot stays for up to 8 routes and the map tile cache holds up to 320 tiles. The saved map is removed when the device is reset. Cash to the Seller remains <b>${tpMoney(Number(c.offerAmount) || 0)}</b> before any other lawful deduction.`]);
  } else {
    clauses.push(["5. Canada Post delivery and money Tiger Striped fronts first", `The Seller must mail the item by <b>Canada Post</b> within <b>${TP_MAIL_DAYS} days</b> after e-signing this Agreement and must send Tiger Striped the Canada Post tracking number and a picture of the Canada Post receipt or mailing proof showing the item is in the mail on the way. Tiger Striped fronts the delivery fee of <b>${tpMoney(fee)}</b> to get the item. The Seller must repay that delivery fee to Tiger Striped plus a fronting fee of <b>50% ($50 per $100)</b> of the delivery fee, which is <b>${tpMoney(front)}</b>. The total delivery repayment is <b>${tpMoney(delTotal)}</b>. Tiger Striped takes the delivery repayment first from the ${loan ? "loan proceeds" : "Purchase Price"} before any cash is released to the Seller. Cash to the Seller after the delivery repayment is <b>${tpMoney(cash)}</b>. The delivery fee and fronting fee are not refunded if the Seller does not complete the mailing or does not send the item described.`]);
  }
  clauses.push(["6. Inspection and funding", "When the item arrives, Tiger Striped inspects it and checks the serial number and ownership. If the item is not as described, damaged in transit, or cannot be dealt with lawfully, Tiger Striped may decline it and return it to the Seller at the Seller's cost. When Tiger Striped accepts the item, Tiger Striped marks it received. For a loan, the 30-day term starts that day and Tiger Striped funds the loan. For a purchase, the purchase is completed that day and Tiger Striped pays the Seller the cash to Seller amount."]);
  if (loan) {
    clauses.push(["7. Pawn security, redemption and default", `The item is pledged as security for the loan. The Borrower may redeem the item by paying <b>${tpMoney(c.redemptionTotal)}</b> on or before the due date${c.dueAt ? ` (${esc(fmtDateTime(c.dueAt))})` : ""}, or within any longer period required by law. If the Borrower does not pay by the due date, the loan is in default. Tiger Striped may then keep, advertise and sell the item as permitted by the Consumer Protection Act (Alberta) and the High-Cost Credit Regulation, after giving any notice required by law. Money from a sale goes first to the Loan Principal, the loan fee and lawful costs. Any surplus or shortfall is handled as the law requires. Tiger Striped will give the Borrower a statement of account on request.`]);
  } else {
    clauses.push(["7. Sale and resale", "The Seller sells the item outright to Tiger Striped, and Tiger Striped may resell it in TIGERS PAW-N Shop. The Seller gives no other warranty except the ownership promises in clause 3 and that the description is true and complete."]);
  }
  clauses.push(["8. Cancellation and decline", "The Seller may decline the offer before e-signing. After e-signing the Seller must complete delivery. Tiger Striped may decline the item before funding if the item does not match the offer, the ID cannot be verified, or the law does not allow the transaction. If Tiger Striped declines, Tiger Striped returns the item to the Seller at the Seller's cost. Tiger Striped may decline the submission before an offer is made."]);
  clauses.push(["9. Records and privacy", "Tiger Striped keeps records of this Agreement, the IDs, the media, the offer, the delivery proof and payments as long as Alberta law requires (at least 3 years after the agreement is repaid or after the last payment or default under the High-Cost Credit Regulation). The Seller consents to Tiger Striped collecting, using and storing this information to carry out this Agreement, verify ownership and meet the law."]);
  clauses.push(["10. Electronic signature", `The Seller agreed to do this Agreement electronically. The Seller's electronic signature has the same effect as a handwritten signature. The Seller confirms that the legal name, address, contact details and two pieces of ID entered are true, belong to the Seller, and that the Seller has read and agrees to these Terms and Conditions (${TP_TERMS_VERSION}). The Seller's drawn signature, device record, date and details are saved with this Agreement.`]);
  clauses.push(["11. Governing law and general", "This Agreement is governed by the laws of Alberta and the federal laws of Canada that apply. If any part of this Agreement is not enforceable, the rest stays in force. This Agreement, the offer, the media and the disclosures sent to the Seller are the entire agreement. All amounts are in Canadian dollars. Nothing in this Agreement limits rights the Seller has under the Consumer Protection Act (Alberta) or other laws."]);
  return `<div class="tp-clauses">${clauses.map(([h, p]) => `<div class="tp-clause"><b>${esc(h)}</b><p>${p}</p></div>`).join("")}</div>`;
};

var tpContractSummaryHtml = (sub, opts = {}) => {
  const c = sub.contract;
  if (!c) return "";
  const loan = sub.kind === "loan";
  const sig = c.signature;
  const ship = c.shipping;
  const rows = [];
  rows.push(kv("Contract", `${esc(c.id)} · ${loan ? "Pawn Loan and Security Agreement" : "Purchase and Sale Agreement"}`));
  rows.push(kv(loan ? "Loan principal" : "Purchase price", `<b>${tpMoney(c.offerAmount)}</b>`));
  if (loan) {
    const feePct = tpContractLoanFeePct(c);
    rows.push(kv("Pawn term", `${TP_LOAN_TERM_DAYS} days from funding`));
    rows.push(kv("Loan fee", `${tpMoney(c.loanFee)} · ${tpPctText(feePct)} (${tpPer100Text(feePct)})${c.premiumMember ? " · Tiger Premium rate" : ""}`));
    rows.push(kv("Total to redeem", `<b>${tpMoney(c.redemptionTotal)}</b>`));
    rows.push(kv("Estimated simple annual rate", `about ${tpSimpleAprPctFor(feePct)}% (${tpPctText(feePct)} per ${TP_LOAN_TERM_DAYS} days)`));
  }
  if (c.deliveryMethod === "tool_delivery") {
    rows.push(kv("Delivery", `Tool Delivery Driver · same city (${esc(c.sellerCity || sub.city || "Calgary")})`));
    rows.push(kv("Flat delivery rate", `$100 + GST $5 (5%) = <b>$105</b> · Tiger Striped keeps $20 · driver gets $80`));
    if (c.toolDelivery?.requestId) rows.push(kv("Tool Delivery job", esc(c.toolDelivery.requestId)));
    rows.push(kv("Cash to seller", `<b>${tpMoney(c.offerAmount)}</b>`));
  } else {
    rows.push(kv("Canada Post fee fronted", tpMoney(c.deliveryFee)));
    rows.push(kv("Fronting fee", `${tpMoney(c.deliveryFrontFee)} · 50% ($50 per $100)`));
    rows.push(kv("Delivery repaid first", `<b>${tpMoney(c.deliveryTotal)}</b> · paid to Tiger Striped first`));
    rows.push(kv("Cash to seller", `<b>${tpMoney(c.cashToSeller)}</b>`));
  }
  if (c.dueAt) rows.push(kv(loan ? "Redemption due" : "Funded", esc(fmtDateTime(c.dueAt))));
  if (c.adminBy) rows.push(kv("Offer made by", esc(c.adminBy)));
  if (c.adminNote) rows.push(kv("Message from Tiger Striped", esc(c.adminNote)));
  let extra = "";
  if (sig) {
    extra += `<div class="tp-sig-record" data-signed="1"><div class="tiny dim">Seller e-signature · signed ${esc(fmtDateTime(sig.agreedAt))}</div><img class="tp-sig-img" src="${esc(sig.drawn)}" alt="Seller e-signature"  loading="lazy" decoding="async"/><div class="small"><b>${esc(sig.name)}</b> · ${esc(sig.address)}, ${esc(sig.city)}, ${esc(sig.province)} ${esc(sig.postal)}</div><div class="tiny dim">${esc(sig.phone)} · ${esc(sig.email)} · ${esc(sig.idType)} ${esc(tpMaskId(sig.idNumber))} · ${esc(sig.id2Type)} ${esc(tpMaskId(sig.id2Number))}</div></div>`;
  }
  if (ship) {
    extra += `<div class="tp-ship-record" data-shipping="1"><div class="tiny dim">Canada Post proof of mailing</div><div class="small"><b>${esc(ship.carrier || "Canada Post")} ${esc(ship.tracking || "")}</b> · mailed ${esc(ship.mailedAt || "")} · proof sent ${esc(fmtDate(ship.submittedAt))}</div>${ship.proof ? `<button type="button" class="tp-proof-btn" data-action="tp-photo-open" data-id="${esc(sub.id)}|proof" title="Open Canada Post proof"><img src="${esc(ship.proof)}" alt="Canada Post proof of mailing"  loading="lazy" decoding="async"/></button>` : ""}</div>`;
  }
  if (c.status === "funded" && loan) {
    const due = c.dueAt ? Date.parse(c.dueAt) : 0;
    extra += `<div class="tp-due-line${due && Date.now() > due ? " overdue" : ""}">${icon("clock")} <b>${due && Date.now() > due ? "Overdue" : "Pawn term active"}:</b> ${c.dueAt ? `redeem by ${esc(fmtDateTime(c.dueAt))} for ${tpMoney(c.redemptionTotal)}` : `${TP_LOAN_TERM_DAYS} days from funding`}</div>`;
  }
  const terms = opts.full
    ? `<div class="tp-terms-open"><div class="tp-terms-title">${icon("file")} Terms and Conditions · ${esc(TP_TERMS_VERSION)}</div>${tpContractClausesHtml(sub)}</div>`
    : `<details class="tp-terms"><summary>${icon("file")} Read the full contract terms and conditions</summary><div class="tp-terms-open">${tpContractClausesHtml(sub)}</div></details>`;
  return `<div class="tp-contract" data-contract-id="${esc(c.id)}" data-contract-status="${esc(c.status)}">
    <div class="tp-contract-head"><div><b>${loan ? "Pawn loan contract" : "Purchase contract"} ${esc(c.id)}</b><div class="tiny dim">Offer sent ${esc(fmtDate(c.sentAt || c.createdAt))}${c.signedAt ? ` · e-signed ${esc(fmtDate(c.signedAt))}` : ""}</div></div>${tpStatusBadge(sub)}</div>
    <div class="receipt tp-receipt">${rows.join("")}</div>
    ${extra}
    ${terms}
  </div>`;
};

/* ---------- Page pieces ---------- */
var tpOfferPreviewHtml = (amount, deliveryFee, kind, premium = false) => {
  const a = Math.max(0, Number(amount) || 0);
  const f = Math.max(0, Number(deliveryFee) || 0);
  const front = tpDeliveryFrontFee(f);
  const del = tpDeliveryTotal(f);
  const cash = tpCashToSeller(a, f);
  const loan = kind === "loan";
  const feePct = tpLoanFeePctFor(premium);
  const feeAmt = tpLoanFeeWith(a, feePct);
  return `<div class="tp-preview-grid">
    ${kv(loan ? "Loan principal" : "Purchase price", tpMoney(a))}
    ${loan ? kv(`Loan fee · ${tpPctText(feePct)} (${tpPer100Text(feePct)})${premium ? " · Tiger Premium rate" : ""}`, tpMoney(feeAmt)) + kv("Total to redeem in 30 days", `<b>${tpMoney(round2(a + feeAmt))}</b>`) : ""}
    ${kv("Canada Post fee fronted", tpMoney(f))}
    ${kv("Fronting fee · 50% ($50 per $100)", tpMoney(front))}
    ${kv("Delivery repaid first", `<b>${tpMoney(del)}</b>`)}
    ${kv("Cash to seller", `<b>${tpMoney(cash)}</b>`)}
  </div>`;
};
var tpCalcBreakdown = (amount, fee, premium = false) => {
  const a = Math.max(0, Number(amount) || 0);
  const f = Math.max(0, Number(fee) || 0);
  const front = tpDeliveryFrontFee(f);
  const del = tpDeliveryTotal(f);
  const cash = tpCashToSeller(a, f);
  const feePct = tpLoanFeePctFor(premium);
  const feeAmt = tpLoanFeeWith(a, feePct);
  return `<div class="tp-preview-grid">
    ${kv("Example loan", tpMoney(a))}
    ${kv(`Loan fee · ${tpPctText(feePct)} (${tpPer100Text(feePct)})${premium ? " · Tiger Premium rate" : ""}`, tpMoney(feeAmt))}
    ${kv("Total to redeem in 30 days", `<b>${tpMoney(round2(a + feeAmt))}</b>`)}
    ${kv("Canada Post fee fronted", tpMoney(f))}
    ${kv("Fronting fee · 50% ($50 per $100)", tpMoney(front))}
    ${kv("Delivery repaid first", `<b>${tpMoney(del)}</b>`)}
    ${kv("Cash you receive after delivery", `<b>${tpMoney(cash)}</b>`)}
  </div>`;
};
var tpUpdateOfferPreview = () => {
  const box = document.getElementById("tp-offer-preview");
  if (!box) return;
  box.innerHTML = tpOfferPreviewHtml(val("tp-offer-amount"), val("tp-delivery-fee"), box.dataset.kind === "buy" ? "buy" : "loan", box.dataset.premium === "1");
};
var tpUpdateCalc = () => {
  const box = document.getElementById("tp-calc-out");
  if (!box) return;
  box.innerHTML = tpCalcBreakdown(val("tp-calc-amount"), val("tp-calc-delivery"), tpPremium(get()));
};
var tpBindSignature = () => {
  const canvas = document.getElementById("tp-sig-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1b120a";
  canvas.dataset.drawn = "";
  let drawing = false;
  let last = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / Math.max(1, r.width)), y: (e.clientY - r.top) * (canvas.height / Math.max(1, r.height)) };
  };
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    drawing = true;
    last = pos(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x + 0.5, last.y + 0.5);
    ctx.stroke();
    canvas.dataset.drawn = "1";
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing || !last) return;
    e.preventDefault();
    const pt = pos(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    last = pt;
    canvas.dataset.drawn = "1";
  });
  ["pointerup", "pointercancel"].forEach((ev) => canvas.addEventListener(ev, () => { drawing = false; }));
};
var tpSignatureData = () => {
  const canvas = document.getElementById("tp-sig-canvas");
  if (!canvas || canvas.dataset.drawn !== "1") return "";
  try { return canvas.toDataURL("image/png"); } catch (err) { return ""; }
};
var tpGo = (tab) => {
  const target = `#/tigers-pawn${tab ? `/${tab}` : ""}`;
  if (String(location.hash || "") === target) {
    if (typeof render === "function") render();
  } else {
    location.hash = target;
  }
};

document.addEventListener("click", (e) => {
  const clear = e.target && e.target.closest ? e.target.closest("#tp-sig-clear") : null;
  if (!clear) return;
  const canvas = document.getElementById("tp-sig-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  canvas.dataset.drawn = "";
});
document.addEventListener("input", (e) => {
  const id = e.target && e.target.id;
  if (id === "tp-offer-amount" || id === "tp-delivery-fee") tpUpdateOfferPreview();
  if (id === "tp-calc-amount" || id === "tp-calc-delivery") tpUpdateCalc();
});

var tpPhotosHtml = (sub) => {
  const photos = sub.media?.photos || [];
  if (!photos.length) return "";
  return `<div class="tp-photos">${photos.map((src, i) => `<button type="button" class="tp-photo-btn" data-action="tp-photo-open" data-id="${esc(sub.id)}|${i}" title="Open picture ${i + 1}"><img src="${esc(src)}" alt="${esc(sub.title || "Item")} picture ${i + 1}" loading="lazy"  decoding="async"/></button>`).join("")}</div>`;
};
var tpMediaBlock = (sub) => `<div class="tp-media" data-media-for="${esc(sub.id)}">
  ${tpVideoSlotHtml(sub)}
  ${tpPhotosHtml(sub)}
  <div class="tiny dim mt6">${icon("camera")} 1 video and ${(sub.media?.photos || []).length} pictures received by Tiger Striped</div>
</div>`;

var tpShopCard = (item, premium = false) => {
  const canBuy = item.status === "available";
  const layPct = tpLayawayDownPctFor(premium);
  const statusBadge = item.status === "layaway" ? badge("On layaway", "warn") : item.status === "sold" ? badge("Sold", "muted") : badge("Available", "ok");
  return `<article class="tp-shop-card" data-shop-id="${esc(item.id)}" data-shop-status="${esc(item.status)}">
    <div class="tp-shop-photo"><img src="${esc(item.photo || "./photos/store-ring.jpg")}" alt="${esc(item.title || "Item")}" loading="lazy"  decoding="async"/><span class="tp-price-tag">${tpMoney(item.price)}</span></div>
    <div class="tp-shop-body">
      <div class="tp-shop-meta">${badge(item.category || "Other", "muted")}${badge(item.condition || "Good", "muted")}${statusBadge}</div>
      <h3>${esc(item.title || "Item")}</h3>
      <p class="small muted">${esc(item.note || "")}</p>
      <div class="tp-shop-foot"><b class="tp-price">${tpMoney(item.price)}</b>${canBuy ? `<span class="tiny dim">${premium ? `Tiger Premium layaway: ${tpPctText(layPct)} down` : `Layaway from ${tpMoney(round2(item.price * layPct))} down`}</span>` : ""}</div>
      ${canBuy ? `<div class="btn-row mt10"><button type="button" class="btn primary sm" data-action="tp-buy-open" data-id="${esc(item.id)}">${icon("check")}Buy now</button><button type="button" class="btn subtle sm" data-action="tp-lay-open" data-id="${esc(item.id)}">${icon("calendar")}Layaway</button></div>` : ""}
    </div>
  </article>`;
};

var tpMineCard = (sub) => {
  const c = sub.contract;
  const info = tpStatusInfo(sub);
  let action = "";
  if (!c && sub.adminStatus === "pending") action = `<div class="note mt10">${icon("clock")} Waiting for the Tiger Striped admin desk to review your video and 5 pictures. You will see the offer and contract here.</div>`;
  else if (!c && sub.adminStatus === "declined") action = `<div class="note mt10 bad-note">${icon("x")} Tiger Striped declined this item. No contract was made and no fee is owed.</div>`;
  else if (c && c.status === "sent") action = `<div class="btn-row mt12"><button type="button" class="btn primary sm" data-action="tp-sign-open" data-id="${esc(sub.id)}">${icon("check")}Accept</button><button type="button" class="btn ghost sm" data-action="tp-sign-td-open" data-id="${esc(sub.id)}">${icon("truck")}Use Tool Delivery Driver</button><button type="button" class="btn ghost sm" data-action="tp-contract-decline" data-id="${esc(sub.id)}">${icon("x")}Decline</button></div>`;
  else if (c && c.status === "declined") action = `<div class="note mt10 bad-note">${icon("x")} You declined this offer. No contract was signed.</div>`;
  else if (c && c.status === "signed" && c.deliveryMethod === "tool_delivery") action = `<div class="tp-next-step mt10" data-tp-tool-delivery="1">${icon("truck")}<div><b>Next: same-city Tool Delivery Driver pickup.</b><div class="small muted">Tool Delivery job <b>${esc(c.toolDelivery?.requestId || "")}</b> · flat $100 + GST $5 = $105 · Tiger Striped keeps $20 · driver gets $80. Be ready at your address in ${esc(c.sellerCity || sub.city || "Calgary")}. The driver signs pickup and drop-off; you sign the pickup release. The driver saves the route and map on the device so it opens with no service.</div></div></div>`;
  else if (c && c.status === "signed") action = `<div class="tp-next-step mt10">${icon("send")}<div><b>Next: mail it by Canada Post.</b><div class="small muted">Post the item within ${TP_MAIL_DAYS} days and send your tracking number plus a photo of the Canada Post receipt as proof it is in the mail on the way.</div><button type="button" class="btn primary sm mt8" data-action="tp-ship-open" data-id="${esc(sub.id)}">${icon("send")}Add Canada Post proof</button></div></div>`;
  else if (c && c.status === "in_transit") action = `<div class="note mt10">${icon("check")} Proof of mailing sent${c.shipping?.tracking ? ` · Canada Post ${esc(c.shipping.tracking)}` : ""}. Waiting for Tiger Striped to mark the item received${sub.kind === "loan" ? " and fund the loan" : " and complete the purchase"}.</div>`;
  else if (c && c.status === "funded") {
    const overdue = c.dueAt && Date.now() > Date.parse(c.dueAt);
    action = `<div class="tp-next-step mt10${overdue ? " overdue" : ""}">${icon("clock")}<div><b>${overdue ? "Loan is overdue" : "Loan active"}</b><div class="small muted">Pay ${tpMoney(c.redemptionTotal)} by ${esc(fmtDateTime(c.dueAt))} to redeem your item and get it back. ${overdue ? "Tiger Striped may sell the item as the law allows." : `The pawn term is ${TP_LOAN_TERM_DAYS} days.`}</div><button type="button" class="btn primary sm mt8" data-action="tp-redeem-open" data-id="${esc(sub.id)}">${icon("money")}Pay &amp; redeem · ${tpMoney(c.redemptionTotal)}</button></div></div>`;
  } else if (c && c.status === "completed") action = `<div class="note mt10">${icon("check")} Purchase completed. Tiger Striped paid you ${tpMoney(c.cashToSeller)} after taking the delivery repayment of ${tpMoney(c.deliveryTotal)} first.</div>`;
  else if (c && c.status === "redeemed") action = `<div class="note mt10">${icon("check")} Loan repaid ${esc(fmtDate(c.redeemedAt))}. Tiger Striped received ${tpMoney(c.redemptionTotal)} and the item is released to you.</div>`;
  else if (c && c.status === "defaulted") action = `<div class="note mt10 bad-note">${icon("alert")} The loan was not repaid by the due date. The item was moved to TIGERS PAW-N Shop.</div>`;
  return `<article class="tp-item-card" data-submission-id="${esc(sub.id)}" data-sub-kind="${esc(sub.kind)}" data-sub-status="${esc(info.st)}">
    <div class="tp-item-head"><div><div class="tiny dim">${esc(sub.id)} · ${esc(fmtDate(sub.at))}</div><h3>${esc(sub.title || "Item")}</h3><div class="tp-item-meta">${badge(sub.kind === "loan" ? "Pawn loan" : "Sell to Tiger Striped", "tiger")}${tpStatusBadge(sub)}</div></div></div>
    ${tpMediaBlock(sub)}
    ${c ? tpContractSummaryHtml(sub) : ""}
    ${action}
  </article>`;
};

var tpAdminStatsHtml = (p) => {
  const stats = tpStats(p);
  const pending = (p.submissions || []).filter((s) => !s.contract && s.adminStatus === "pending").length;
  const inTransit = (p.submissions || []).filter((s) => s.contract?.status === "in_transit").length;
  return `<div class="tp-stats" id="tp-admin-stats" data-pending="${pending}" data-loans="${stats.fundedLoans}" data-completed-buys="${stats.completedBuys}" data-profit="${stats.totalProfit}" data-loan-profit="${stats.loanProfit}" data-front-profit="${stats.frontProfit}">
    <div class="tp-stat"><span>Waiting for review</span><b>${pending}</b></div>
    <div class="tp-stat"><span>In transit</span><b>${inTransit}</b></div>
    <div class="tp-stat"><span>Active / funded loans</span><b>${stats.fundedLoans}</b></div>
    <div class="tp-stat"><span>Loan profit · 30% standard · 20% Tiger Premium</span><b>${tpMoney(stats.loanProfit)}</b></div>
    <div class="tp-stat"><span>Delivery fronting profit · 50%</span><b>${tpMoney(stats.frontProfit)}</b></div>
    <div class="tp-stat tp-stat-gold"><span>Tiger Striped profit</span><b>${tpMoney(stats.totalProfit)}</b></div>
    <div class="tp-stat"><span>Delivery repayments recovered first</span><b>${tpMoney(stats.deliveryRecovered)}</b></div>
    <div class="tp-stat"><span>Cash released to sellers</span><b>${tpMoney(stats.cashOut)}</b></div>
  </div>`;
};

var tpAdminCard = (sub) => {
  const c = sub.contract;
  const info = tpStatusInfo(sub);
  let action = "";
  if (!c && sub.adminStatus === "pending") action = `<div class="btn-row mt12"><button type="button" class="btn primary sm" data-action="tp-review-open" data-id="${esc(sub.id)}">${icon("gavel")}Accept · make offer</button><button type="button" class="btn ghost sm" data-action="tp-decline" data-id="${esc(sub.id)}">${icon("x")}Decline</button></div>`;
  else if (!c && sub.adminStatus === "declined") action = `<div class="note mt10 bad-note">${icon("x")} Declined. The seller sees this decision.</div>`;
  else if (c && c.status === "sent") action = `<div class="note mt10">${icon("clock")} Offer and contract sent to ${esc(sub.sellerName || "the seller")}. Waiting for the seller to accept or decline and e-sign.</div>`;
  else if (c && c.status === "declined") action = `<div class="note mt10 bad-note">${icon("x")} The seller declined this offer.</div>`;
  else if (c && c.status === "signed" && c.deliveryMethod === "tool_delivery") action = `<div class="btn-row mt12"><button type="button" class="btn primary sm" data-action="tp-receive" data-id="${esc(sub.id)}">${icon("truck")}Mark received after Tool Delivery &amp; ${sub.kind === "loan" ? "fund loan" : "complete purchase"}</button><div class="tiny dim mt6">Tool Delivery job ${esc(c.toolDelivery?.requestId || "")} · flat $105 ($100 + GST $5) · Tiger Striped keeps $20 · driver gets $80.</div></div>`;
  else if (c && c.status === "signed") action = `<div class="note mt10">${icon("clock")} Contract e-signed. Waiting for the seller to mail the item by Canada Post and send proof.</div>`;
  else if (c && c.status === "in_transit") action = `<div class="btn-row mt12"><button type="button" class="btn primary sm" data-action="tp-receive" data-id="${esc(sub.id)}">${icon("check")}Mark received &amp; ${sub.kind === "loan" ? "fund loan" : "complete purchase"}</button></div>`;
  else if (c && c.status === "funded") {
    const overdue = c.dueAt && Date.now() > Date.parse(c.dueAt);
    action = `<div class="tp-next-step mt10${overdue ? " overdue" : ""}">${icon("clock")}<div><b>${overdue ? "Loan overdue" : "Loan active · 30-day term"}</b><div class="small muted">Redemption ${tpMoney(c.redemptionTotal)} due ${esc(fmtDateTime(c.dueAt))}. Loan profit ${tpMoney(c.loanFee)} · delivery fronting profit ${tpMoney(c.deliveryFrontFee)}.</div><div class="btn-row mt8"><button type="button" class="btn primary sm" data-action="tp-redeem-open" data-id="${esc(sub.id)}">${icon("money")}Record repayment</button>${overdue ? `<button type="button" class="btn ghost sm" data-action="tp-default-open" data-id="${esc(sub.id)}">${icon("archive")}Default &amp; move to shop</button>` : ""}</div></div></div>`;
  } else if (c && c.status === "completed") action = `<div class="note mt10">${icon("check")} Purchase completed. Seller cash ${tpMoney(c.cashToSeller)} after delivery repayment ${tpMoney(c.deliveryTotal)}; fronting profit ${tpMoney(c.deliveryFrontFee)}.</div>`;
  else if (c && c.status === "redeemed") action = `<div class="note mt10">${icon("check")} Loan redeemed ${esc(fmtDate(c.redeemedAt))}. Loan profit ${tpMoney(c.loanFee)} plus delivery fronting profit ${tpMoney(c.deliveryFrontFee)}.</div>`;
  else if (c && c.status === "defaulted") action = `<div class="note mt10 bad-note">${icon("alert")} Loan defaulted. Item moved to shop${c.shopItemId ? ` as ${esc(c.shopItemId)}` : ""}.</div>`;
  return `<article class="tp-item-card tp-admin-card" data-submission-id="${esc(sub.id)}" data-sub-kind="${esc(sub.kind)}" data-sub-status="${esc(info.st)}">
    <div class="tp-item-head"><div><div class="tiny dim">${esc(sub.id)} · ${esc(fmtDate(sub.at))} · ${esc(sub.sellerName || "Seller")} · ${esc(tpRoleLabel(sub.sellerRole))} · ${esc(sub.sellerEmail || "")}</div><h3>${esc(sub.title || "Item")}</h3><div class="tp-item-meta">${badge(sub.kind === "loan" ? "Pawn loan request" : "Sell outright request", "tiger")}${badge(sub.category || "Other", "muted")}${badge(sub.condition || "Used", "muted")}${tpStatusBadge(sub)}</div></div></div>
    ${tpMediaBlock(sub)}
    <div class="receipt tp-receipt"><div class="kv"><span class="k">Description</span><span class="v">${esc(sub.description || "")}</span></div>${sub.serial ? `<div class="kv"><span class="k">Serial / model</span><span class="v">${esc(sub.serial)}</span></div>` : ""}${sub.city ? `<div class="kv"><span class="k">City</span><span class="v">${esc(sub.city)}</span></div>` : ""}</div>
    ${c ? tpContractSummaryHtml(sub) : ""}
    ${action}
  </article>`;
};

var tpLegalHtml = () => `<details class="card tp-legal" id="tp-alberta-rules">
  <summary>${icon("shield")} Alberta pawn rules, licences and sources<span class="tp-legal-hint">Read before real money moves</span></summary>
  <div class="tp-legal-body">
    <div class="note mt12">${icon("alert")} <b>General information, not legal advice.</b> Public sources checked December 2026. Tiger Striped must hold the right licences and have a lawyer review the contract and disclosures before any real loan, purchase or payout. This portal is a demo workflow.</div>
    <h4 class="mt14">Licences and rules in Alberta</h4>
    <ul class="tp-legal-list">
      <li><b>Service Alberta high-cost credit business licence.</b> Alberta names pawn loans as high-cost credit when the cost is 32% or more per year. A 30% fee for a 30-day loan is about 365% per year simple, so a high-cost credit business licence is required. It applies to online and storefront operators. Businesses must give standard loan disclosures, a copy of the agreement, optional-service disclosures and statements on request, and keep records for at least 3 years after the loan is repaid or after the last payment or default.</li>
      <li><b>Municipal business licence.</b> Calgary lists <b>Pawnbroker</b> and <b>Used Merchandise / second-hand dealer</b> as separate licence categories. Calgary pawn shops must be at least 400 m from another pawnbroker, and a Calgary pawnbroker may not run a second-hand dealer business on the same premises. Edmonton has Pawnbroker and Second Hand Dealer licence categories and requires pawnbrokers to keep electronic transaction records within 24 hours for police. Other Alberta cities and towns set their own business licence rules: check before opening.</li>
      <li><b>Police and transaction records.</b> Edmonton's pawnbroker rules list date and time, employee name, amount paid or advanced, make and model, serial number, description, seller's full name, two IDs, and the seller's physical description. Calgary works with police reporting. Plan to record these fields for every item.</li>
      <li><b>ID and lawful goods.</b> Alberta pawn shops commonly ask for 2 pieces of ID, the first a government-issued photo ID. Refuse stolen goods, altered serials and items that cannot be sold lawfully. Age 18+ and extra rules can apply to firearms, vehicles, precious metals and gemstones. Check the federal Criminal Code interest rules and get legal advice on contract wording and APR disclosure.</li>
      <li><b>This portal's model.</b> Pawn term: ${TP_LOAN_TERM_DAYS} days. Loan fee: 30% ($30 per $100). Tiger Premium members pay 20% ($20 per $100) under the member rate shown in the contract. Canada Post fronting fee: 50% of the delivery fee ($50 per $100), repaid first by the seller. Layaway: 20% down, or 10% for Tiger Premium members, balance in ${TP_LAYAWAY_DAYS} days. Delivery: Canada Post only, with tracking and photo proof of mailing.</li>
    </ul>
    <h4 class="mt14">Public sources</h4>
    <ul class="tp-legal-links">
      <li><a href="https://www.alberta.ca/high-cost-credit-regulation" target="_blank" rel="noopener">Alberta.ca · High-cost credit regulation</a> — includes pawn loans, online operators and consumer protections</li>
      <li><a href="https://www.alberta.ca/high-cost-credit-business-licence" target="_blank" rel="noopener">Alberta.ca · High-cost credit business licence</a></li>
      <li><a href="https://www.calgary.ca/for-business/licences/used-merchandise.html" target="_blank" rel="noopener">City of Calgary · Used merchandise business guide</a> — Pawnbroker and Used Merchandise licences</li>
      <li><a href="https://www.calgary.ca/for-business/licences/payday-lenders.html" target="_blank" rel="noopener">City of Calgary · Pawnbroker rules</a> — 400 m separation and premises rules</li>
      <li><a href="https://www.edmonton.ca/sites/default/files/public-files/TransactionRecordingRequirements-PawnbrokersandSecond-handDealers.pdf" target="_blank" rel="noopener">City of Edmonton · Transaction recording requirements for pawnbrokers and second-hand dealers</a></li>
      <li><a href="https://www.rockymountainpawn.ca/pawn-shop-faq" target="_blank" rel="noopener">Rocky Mountain Pawn (Calgary) · 30-day terms and 2 pieces of ID</a></li>
      <li><a href="https://open.alberta.ca/dataset/c94a4b0f-cc2f-4b96-8ad4-0ea910cc6db3/resource/f9f4592a-0f9f-42ae-99c8-647061ccd949/download/sartr-high-cost-credit-consumer-2022-11-002.pdf" target="_blank" rel="noopener">Service Alberta · High-cost credit consumer tips</a></li>
    </ul>
    <div class="tiny dim mt10">Tiger Striped takes no real payment here. Contracts, e-signatures, shipping proof and layaways are saved in this demo app.</div>
  </div>
</details>`;

/* ---------- Page ---------- */
function tigersPawnPage(param) {
  const s2 = get();
  const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
  const hadSeed = s2.pawns && s2.pawns.seeded === true;
  const p = tpStore(s2);
  if (!hadSeed) save();
  const me = tpMe(s2);
  const isAdmin = s2.role === "admin";
  const isPremium = tpPremium(s2);
  const loanPct = tpLoanFeePctFor(isPremium);
  const layPct = tpLayawayDownPctFor(isPremium);
  const premiumNote = `<div class="note mb14" id="${isPremium ? "tp-premium-active" : "tp-premium-upsell"}">${icon("star")} <b>${isPremium ? "Tiger Premium rate on." : "Tiger Premium members save."}</b> ${isPremium ? `Your pawn loan fee is ${tpPctText(loanPct)} (${tpPer100Text(loanPct)}) instead of 30% and layaway is ${tpPctText(layPct)} down instead of 20%.` : `Premium members pay a ${tpPctText(tpLoanFeePctFor(true))} pawn loan fee instead of 30% and ${tpPctText(tpLayawayDownPctFor(true))} down on layaway.`} <a href="#/premium">${isPremium ? "Manage Tiger Premium" : "See Tiger Premium"}</a></div>`;
  const wanted = String(param || "").trim().toLowerCase();
  let tab = ["pawn", "buy", "sell", "shop", "mine", "admin"].includes(wanted) ? wanted : "pawn";
  if (tab === "admin" && !isAdmin) tab = "pawn";
  const tabs = [
    { key: "pawn", label: "Pawn loan", icon: "money" },
    { key: "buy", label: "Buy", icon: "check" },
    { key: "sell", label: "Sell", icon: "send" },
    { key: "shop", label: "Shop", icon: "star" },
    { key: "mine", label: "My items", icon: "inbox" }
  ];
  if (isAdmin) tabs.push({ key: "admin", label: "Admin desk", icon: "shield" });
  const tabLink = (t) => `<a class="tp-tab${t.key === tab ? " on" : ""}" href="#/tigers-pawn/${t.key}"${t.key === tab ? ' aria-current="page"' : ""}>${icon(t.icon)}${esc(t.label)}${t.key === "admin" && tpStats(p).fundedLoans ? "" : ""}</a>`;

  const hero = `<header class="tp-hero">
    <div class="tp-bulbs" aria-hidden="true"></div>
    <div class="tp-hero-copy">
      <div class="tp-kicker">${icon("star")} Tiger Striped · Alberta · Pawn · Loan · Buy · Sell · Shop</div>
      <h1 class="tp-wordmark">TIGERS <span>PAW-N</span></h1>
      <p class="tp-lede">Cash today against the things you own. <b>Sell outright</b>, <b>pawn for a 30-day loan</b>, or <b>buy and shop</b> tested items from the vault. Send 1 video and 5 pictures. The admin desk reviews them, accepts or declines, and sends a contract you can accept and e-sign. Mail the item by Canada Post with proof; Tiger Striped fronts the delivery fee.</p>
      <div class="tp-herorow">
        <span class="tp-chip">${icon("clock")} 30-day pawn term</span>
        <span class="tp-chip">${icon("money")} Loan fee ${tpPctText(loanPct)} · ${tpPer100Text(loanPct)}${isPremium ? " · Premium rate" : ""}</span>
        <span class="tp-chip">${icon("send")} Canada Post fronting 50% · $50 per $100</span>
        <span class="tp-chip">${icon("camera")} 1 video + 5 pictures</span>
      </div>
      <div class="tp-hero-actions">
        <a class="btn tp-btn-gold" href="#/tigers-pawn/buy">${icon("check")}Buy</a>
        <a class="btn tp-btn-red" href="#/tigers-pawn/sell">${icon("send")}Sell</a>
        <a class="btn tp-btn-cream" href="#/tigers-pawn/shop">${icon("star")}Shop</a>
        <a class="btn ghost" href="#/tigers-pawn/pawn">${icon("money")}Pawn loan</a>
      </div>
    </div>
    <div class="tp-hero-stage">
      <div class="tp-hero-frame">
        <img class="tp-hero-img" src="./icons/tigers-pawn-hero.jpg" alt="A tiger in a vest behind a pawn shop counter with gold, watches, a guitar and a red pawn ticket"  loading="lazy" decoding="async"/>
        <span class="tp-stage-tag">${icon("gavel")}Highest offer wins the deal</span>
      </div>
      <div class="tp-stars" aria-hidden="true">★ ★ ★ ★ ★</div>
    </div>
  </header>`;

  const band = `<div class="tp-band" aria-hidden="true"><div class="tp-band-track">${Array(2).fill(`<span>Pawn loans</span><span>✦</span><span>Buy</span><span>✦</span><span>Sell</span><span>✦</span><span>Shop</span><span>✦</span><span>Layaway</span><span>✦</span><span>30-day term</span><span>✦</span><span>Canada Post proof</span><span>✦</span>`).join("")}</div></div>`;

  const services = `    ${guest ? `<div class="note" id="pawn-guest-note">${icon("user")} <b>Browsing only.</b> Everyone can look through TIGERS PAW-N. Make a customer account to pawn, sell, buy or start a layaway. <a class="btn xs primary" href="#/customer">Create a customer account</a></div>` : ""}
    <section class="tp-services" aria-label="Buy, sell, shop and pawn loan">
    <a class="tp-service tp-service-loan" href="#/tigers-pawn/pawn"><span class="tp-service-ico">${icon("money")}</span><b>Pawn loan</b><span>Use an item you own as security for a 30-day loan. ${tpPctText(loanPct)} loan fee${isPremium ? " (Tiger Premium rate)" : ""}. Tiger Striped fronts Canada Post.</span><em>Get a loan →</em></a>
    <a class="tp-service tp-service-buy" href="#/tigers-pawn/buy"><span class="tp-service-ico">${icon("check")}</span><b>Buy</b><span>Buy a tested item from the vault at the marked price, or hold it with ${tpPctText(layPct)} down on layaway${isPremium ? " (Tiger Premium rate)" : ` (${tpPctText(tpLayawayDownPctFor(true))} for Premium members)`}.</span><em>Buy now →</em></a>
    <a class="tp-service tp-service-sell" href="#/tigers-pawn/sell"><span class="tp-service-ico">${icon("send")}</span><b>Sell</b><span>Send 1 video and 5 pictures. The admin accepts or declines and offers a cash purchase price.</span><em>Sell to us →</em></a>
    <a class="tp-service tp-service-shop" href="#/tigers-pawn/shop"><span class="tp-service-ico">${icon("star")}</span><b>Shop</b><span>Browse every item: available stock, layaway items and sold pieces from the shop.</span><em>Shop the vault →</em></a>
  </section>`;

  let body = "";
  if (tab === "pawn") {
    const hundredFee = tpLoanFeeWith(100, loanPct);
    const hundredTotal = round2(100 + hundredFee);
    body = `<section class="tp-two">
      <div class="card tp-form-card">
        <div class="tp-card-kicker">${icon("money")} Pawn loan · 30-day term</div>
        <h2>Turn an item into cash, keep the chance to get it back</h2>
        <p class="small muted">Send a short video and 5 clear pictures. The admin desk reviews the item, then accepts or declines and sets your loan offer. If you accept and e-sign, mail the item by Canada Post with proof it is on the way. Tiger Striped receives it, marks it received and funds the loan. The pawn term is <b>${TP_LOAN_TERM_DAYS} days</b>.</p>
        <ol class="tp-steps">
          <li><b>Send the item.</b> 1 video and 5 pictures go to the TIGERS PAW-N admin portal.</li>
          <li><b>Get the decision.</b> Admin presses Accept or Decline and puts a loan offer with the Canada Post delivery fee.</li>
          <li><b>Accept and e-sign.</b> Type your name, address, contact details and two IDs, tick the terms, and draw your e-signature.</li>
          <li><b>Mail with proof.</b> Post it by Canada Post and upload the tracking number and a photo of the receipt.</li>
          <li><b>Funding and 30 days.</b> Tiger Striped takes the delivery repayment first, funds the loan, and you have ${TP_LOAN_TERM_DAYS} days to repay ${tpMoney(tpRedemptionFor(100, s2))} on every $100 borrowed to redeem your item${isPremium ? " at your Tiger Premium rate" : ""}.</li>
        </ol>
        <div class="btn-row mt14"><button type="button" class="btn primary" data-action="tp-start-open" data-id="loan">${icon("money")}Start a pawn loan</button><a class="btn ghost" href="#/tigers-pawn/sell">Sell outright instead</a></div>
        <div class="tiny dim mt10">${icon("shield")} Every pawn loan needs a Service Alberta high-cost credit licence plus municipal licences. See the Alberta rules at the bottom of this page.</div>
      </div>
      <div class="card tp-calc-card">
        <div class="tp-card-kicker">${icon("star")} How the money works</div>
        <h2>Clear fees before you sign</h2>
        <div class="tp-model" id="tp-profit-model">
          <div class="tp-model-row"><span>Loan profit for Tiger Striped</span><b>${tpPctText(loanPct)} · ${tpPer100Text(loanPct)}${isPremium ? " · Premium" : ""}</b></div>
          <div class="tp-model-row"><span>Canada Post fronting profit</span><b>50% · $50 per $100</b></div>
          <div class="tp-model-row"><span>Pawn term</span><b>${TP_LOAN_TERM_DAYS} days</b></div>
          <div class="tp-model-row"><span>Delivery fee repaid first</span><b>Fee + 50%</b></div>
        </div>
        <p class="tiny dim mt10">A $100 loan has a $${Math.round(hundredFee * 100) / 100} loan fee and a $${Math.round(hundredTotal * 100) / 100} total to redeem${isPremium ? " at your Tiger Premium rate" : ""}. A $100 Canada Post delivery fee fronted by Tiger Striped has a $50 fronting fee, so the seller repays $150 first from the loan or payout.</p>
        <div class="tp-calc">
          <div class="grid g2">
            ${field({ label: "Try a loan amount (CAD)", id: "tp-calc-amount", type: "number", min: "0", step: "1", value: "300" })}
            ${field({ label: "Canada Post fee fronted (CAD)", id: "tp-calc-delivery", type: "number", min: "0", step: "1", value: "100" })}
          </div>
          <div id="tp-calc-out" class="tp-preview mt12">${tpCalcBreakdown(300, 100, isPremium)}</div>
        </div>
      </div>
    </section>
    <section class="card tp-accept-card mt14">
      <h3>${icon("shield")} What Tiger Striped can accept</h3>
      <div class="tp-accept-grid">
        <div><b>Jewellery & watches</b><span>Gold, silver, rings, chains, automatic and dress watches.</span></div>
        <div><b>Tools & equipment</b><span>Drills, saws, nailers, welders, tool kits and job-site gear.</span></div>
        <div><b>Electronics</b><span>Phones, laptops, cameras, speakers and game systems in working order.</span></div>
        <div><b>Instruments & collectibles</b><span>Guitars, amps, coins, cards and memorabilia.</span></div>
      </div>
      <div class="note mt12">${icon("alert")} Lawful goods only. Bring 2 pieces of ID, the first a government photo ID. Stolen goods, altered serials and anything illegal are refused. Serial numbers and ownership details are recorded as Alberta rules require.</div>
    </section>`;
  } else if (tab === "sell") {
    body = `<section class="tp-two">
      <div class="card tp-form-card">
        <div class="tp-card-kicker">${icon("send")} Sell outright to Tiger Striped</div>
        <h2>We buy it. You get cash after delivery.</h2>
        <p class="small muted">Sell your item outright. Send 1 video and exactly 5 pictures. The admin desk presses Accept or Decline and puts a purchase offer in the system. If you accept, fill in your details, tick the terms and draw your e-signature. Mail the item by Canada Post with tracking and a photo of the receipt. Tiger Striped fronts the delivery fee and takes that repayment first, then pays you the rest.</p>
        <ol class="tp-steps">
          <li><b>Send 1 video + 5 pictures.</b> Show all sides, labels, serial and any flaws.</li>
          <li><b>Admin review.</b> Accept or decline, plus the purchase price and Canada Post fee estimate.</li>
          <li><b>Accept and e-sign.</b> The contract is created for the purchase.</li>
          <li><b>Mail with Canada Post proof.</b> Tracking number + receipt photo.</li>
          <li><b>Get paid.</b> Cash to you = purchase price − (delivery fee + 50% fronting fee).</li>
        </ol>
        <div class="btn-row mt14"><button type="button" class="btn primary" data-action="tp-start-open" data-id="buy">${icon("send")}Start a sale</button><a class="btn ghost" href="#/tigers-pawn/pawn">Pawn it for a loan instead</a></div>
      </div>
      <div class="card tp-calc-card">
        <div class="tp-card-kicker">${icon("star")} Worked example</div>
        <h2>Sell example · $200 offer</h2>
        <div class="tp-preview-grid">
          ${kv("Purchase price", tpMoney(200))}
          ${kv("Canada Post fee fronted", tpMoney(40))}
          ${kv("Fronting fee · 50%", tpMoney(20))}
          ${kv("Delivery repaid first", `<b>${tpMoney(60)}</b>`)}
          ${kv("Cash to seller", `<b>${tpMoney(140)}</b>`)}
        </div>
        <p class="tiny dim mt10">The seller pays Tiger Striped the delivery fee plus 50% first because Tiger Striped fronted the mailing money. On $100 of delivery fee, the fronting fee is $50.</p>
      </div>
    </section>`;
  } else if (tab === "buy" || tab === "shop") {
    const items = tab === "buy" ? p.shop.filter((x) => x.status === "available") : p.shop;
    body = `<section class="tp-shop-wrap" id="tp-shop">
      <div class="tp-shop-head"><div><div class="tp-card-kicker">${icon("star")} TIGERS PAW-N Shop · ${tab === "buy" ? "Buy now" : "Shop all"}</div><h2>${tab === "buy" ? "Ready to buy from the vault" : "The whole vault"}</h2><p class="small muted">${tab === "buy" ? `Tested items ready to buy now. Pay the marked price, or put ${tpPctText(layPct)} down and hold it on layaway for 30 days${isPremium ? " at your Tiger Premium rate" : ` (${tpPctText(tpLayawayDownPctFor(true))} down for Premium members)`}.` : `Every item in the shop: available stock, items on layaway and sold pieces. Layaway is ${tpPctText(layPct)} down and the balance within 30 days${isPremium ? " at your Tiger Premium rate" : ""}.`}</p></div><div class="tp-layaway-pill">${icon("calendar")} Layaway: ${tpPctText(layPct)} down · 30 days${isPremium ? " · Premium" : ""}</div></div>
      ${items.length ? `<div class="tp-shop-grid">${items.map((item) => tpShopCard(item, isPremium)).join("")}</div>` : emptyState("Nothing in the shop yet", "Available items and forfeited pawn items show up here.", { icon: "star" })}
    </section>`;
  } else if (tab === "mine") {
    if (guest) {
      body = `<div class="card tp-mine-wrap" id="tp-guest-mine"><div class="tp-card-kicker">${icon("inbox")} My items</div><h2>Make a customer account to see your items</h2><p class="small muted">Your pawn loans, sale submissions, contracts and layaways live on your customer account.</p><div class="btn-row mt12"><a class="btn primary" href="#/customer">${icon("user")}Create a customer account</a></div></div>`;
    } else {
    const mineSubs = p.submissions.filter((s) => tpSameEmail(s.sellerEmail, me.email)).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const myLays = p.layaways.filter((l) => tpSameEmail(l.buyerEmail, me.email)).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    body = `<section class="tp-mine-wrap" id="tp-mine">
      <div class="tp-section-head"><div><div class="tp-card-kicker">${icon("inbox")} Signed in as ${esc(me.name)}</div><h2>My items, contracts and layaways</h2></div><div class="btn-row"><button type="button" class="btn primary sm" data-action="tp-start-open" data-id="loan">${icon("money")}Pawn an item</button><button type="button" class="btn subtle sm" data-action="tp-start-open" data-id="buy">${icon("send")}Sell an item</button></div></div>
      <h3 class="mt14">My submissions</h3>
      ${mineSubs.length ? `<div class="tp-list">${mineSubs.map(tpMineCard).join("")}</div>` : emptyState("No items sent yet", "Start a pawn loan or sell an item. Your submissions, offers, contracts and Canada Post steps appear here.", { icon: "inbox" })}
      <h3 class="mt18">My layaways</h3>
      ${myLays.length ? `<div class="tp-list">${myLays.map((l) => {
        const item = p.shop.find((x) => x.id === l.itemId);
        const active = l.status === "active";
        const statusBadge = l.status === "paid" ? badge("Paid · sold", "ok") : l.status === "cancelled" ? badge("Cancelled", "muted") : badge("Active · 30 days to pay", "warn");
        return `<article class="tp-item-card tp-lay-card" data-layaway-id="${esc(l.id)}" data-lay-status="${esc(l.status)}">
          <div class="tp-item-head"><div><div class="tiny dim">${esc(l.id)} · started ${esc(fmtDate(l.at))}</div><h3>${esc(l.title)}</h3><div class="tp-item-meta">${badge("Layaway", "tiger")}${statusBadge}</div></div></div>
          <div class="receipt tp-receipt">${kv("Price", tpMoney(l.price))}${kv("Down payment paid", tpMoney(l.down))}${kv("Balance", `<b>${tpMoney(l.balance)}</b>`)}${kv("Balance due", esc(fmtDate(l.dueAt)))}${item && item.status === "available" ? kv("Item", "Back in the shop") : ""}</div>
          ${active ? `<div class="tp-next-step mt10">${icon("calendar")}<div><b>Pay ${tpMoney(l.balance)} by ${esc(fmtDate(l.dueAt))}</b><div class="small muted">If the balance is not paid in ${TP_LAYAWAY_DAYS} days, the layaway cancels and the deposit is kept.</div><div class="btn-row mt8"><button type="button" class="btn primary sm" data-action="tp-lay-pay-open" data-id="${esc(l.id)}">${icon("money")}Pay balance · ${tpMoney(l.balance)}</button><button type="button" class="btn ghost sm" data-action="tp-lay-cancel" data-id="${esc(l.id)}">${icon("x")}Cancel layaway</button></div></div></div>` : ""}
        </article>`;
      }).join("")}</div>` : emptyState("No layaways yet", `Buy tab and Shop tab have a Layaway button on every available item. Put ${tpPctText(layPct)} down and pay the rest in 30 days${isPremium ? " at your Tiger Premium rate" : ""}.`, { icon: "calendar" })}
    </section>`;
    }
  } else if (tab === "admin") {
    const queue = p.submissions.slice().sort((a, b) => {
      const rank = (sub) => {
        const st = tpSubStatus(sub);
        return { pending: 0, in_transit: 1, signed: 2, sent: 3, funded: 4, declined: 5, completed: 6, redeemed: 7, defaulted: 8 }[st] ?? 9;
      };
      return rank(a) - rank(b) || String(b.at || "").localeCompare(String(a.at || ""));
    });
    body = `<section class="tp-admin-wrap" id="tp-admin-desk">
      <div class="tp-section-head"><div><div class="tp-card-kicker">${icon("shield")} Admin desk · Tiger Striped office</div><h2>Review items, make offers, fund contracts</h2><p class="small muted">Every seller video and 5 pictures arrive here. Press Accept and make an offer, or Decline. When the seller accepts, e-signs and sends Canada Post proof, mark the item received.</p></div></div>
      ${tpAdminStatsHtml(p)}
      <h3 class="mt14">Review queue</h3>
      ${queue.length ? `<div class="tp-list">${queue.map(tpAdminCard).join("")}</div>` : emptyState("No submissions yet", "When a seller sends 1 video and 5 pictures from Pawn loan or Sell, the item lands here for review.", { icon: "inbox" })}
    </section>`;
  }

  setTimeout(tpHydrateVideos, 30);
  return {
    title: "TIGERS PAW-N",
    eyebrow: "Pawn · loan · buy · sell · shop",
    html: `<div class="tp-page tp-tab-${esc(tab)}">
      ${hero}
      ${band}
      ${services}
      ${premiumNote}
      <nav class="tp-tabs" aria-label="TIGERS PAW-N sections">${tabs.map(tabLink).join("")}</nav>
      ${body}
      ${tpLegalHtml()}
    </div>`
  };
}

var tpStartOpen = (kind) => {
  const loan = kind !== "buy";
  const s2 = get();
  const premium = tpPremium(s2);
  const feePct = tpLoanFeePctFor(premium);
  openModal({
    title: loan ? "Pawn an item for a loan" : "Sell an item to Tiger Striped",
    subtitle: loan ? `${TP_LOAN_TERM_DAYS}-day pawn loan · ${tpPctText(feePct)} loan fee (${tpPer100Text(feePct)})${premium ? " · Tiger Premium rate" : ""} · Canada Post fronting 50% ($50 per $100)` : `Outright purchase · Canada Post fronting 50% ($50 per $100) · delivery repaid first`,
    submitLabel: loan ? "Send item for a loan offer" : "Send item for a purchase offer",
    action: "tp-submit",
    wide: true,
    body: `<input type="hidden" id="tp-kind" value="${loan ? "loan" : "buy"}">
      <div class="grid g2">
        ${field({ label: "What is it", id: "tp-title", placeholder: loan ? "Gold ring, 10K, 6 grams" : "Cordless drill kit with 2 batteries" })}
        ${field({ label: "Category", id: "tp-category", type: "select", options: TP_CATEGORIES })}
        ${field({ label: "Condition", id: "tp-condition", type: "select", options: TP_CONDITIONS })}
        ${field({ label: "Serial number or model", id: "tp-serial", required: false, placeholder: "If it has one" })}
        ${field({ label: "City in Alberta", id: "tp-city", required: false, placeholder: "Calgary" })}
        ${field({ label: "Describe the item", id: "tp-description", type: "textarea", rows: 4, placeholder: "What it is, how old it is, how it works, and anything a buyer should know." })}
      </div>
      <div class="grid g2 mt10">
        ${field({ label: "1 video of the item", id: "tp-video", type: "file", attrs: 'accept="video/mp4,video/webm,video/quicktime,video/*"', hint: "Show all sides and that it works. Up to 60 MB." })}
        ${field({ label: "5 pictures of the item", id: "tp-photos", type: "file", attrs: 'accept="image/*" multiple', hint: "Pick exactly 5: front, back, labels, serial and any flaws." })}
      </div>
      ${loan ? `<div class="note mt12">${icon("star")} ${premium ? `Tiger Premium rate: your loan fee is ${tpPctText(feePct)} (${tpPer100Text(feePct)}) instead of 30%.` : `Tiger Premium members pay a ${tpPctText(tpLoanFeePctFor(true))} pawn loan fee instead of 30%. <a href="#/premium">See Tiger Premium</a>`}</div>` : ""}
      <div class="note mt12">${icon("shield")} Your video and 5 pictures go straight to the Tiger Striped admin desk. An admin accepts or declines the item and sets the offer. Nothing is binding until you accept the contract and e-sign it.</div>`
  });
};

/* ---------- Handlers ---------- */
var tpSignPreselect = "";
var handlersPawn = {
  "tp-sign-td-open": (id) => { tpSignPreselect = "tool_delivery"; return handlersPawn["tp-sign-open"](id); },
  "tp-sign-delivery-pick": (id) => {
    const pick = id === "tool_delivery" ? "tool_delivery" : "canada_post";
    const input = document.getElementById("tp-sign-delivery");
    if (input) input.value = pick;
    document.querySelectorAll(".tp-delivery-pick").forEach((btn) => {
      const on = btn.dataset.id === pick;
      btn.classList.toggle("on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const note = document.getElementById("tp-sign-next-note");
    if (note) note.textContent = pick === "tool_delivery"
      ? "After you sign, have the item ready for the same-city Tool Delivery Driver pickup. Tiger Striped pays the flat $105 ($20 kept, $80 driver). No Canada Post fee or fronting fee applies."
      : "After you sign, mail the item by Canada Post and send your tracking number plus a photo of the receipt. Tiger Striped fronts the delivery fee and takes that repayment first before releasing cash or funding the loan.";
  },
  "tp-start-open": (id) => {
    tpStartOpen(id === "buy" ? "buy" : "loan");
  },
  "tp-submit": async () => {
    const s2 = get();
    const p = tpStore(s2);
    const me = tpMe(s2);
    if (!me.email) return toast("Sign in first", "Sign in to your account before sending an item.", "warn");
    const kind = val("tp-kind") === "buy" ? "buy" : "loan";
    const title = String(val("tp-title") || "").trim();
    const category = TP_CATEGORIES.includes(val("tp-category")) ? val("tp-category") : "Other";
    const condition = TP_CONDITIONS.includes(val("tp-condition")) ? val("tp-condition") : "Good";
    const serial = String(val("tp-serial") || "").trim().slice(0, 80);
    const city = String(val("tp-city") || "").trim().slice(0, 40);
    const description = String(val("tp-description") || "").trim();
    if (title.length < 3) return toast("Name the item", "A few words is enough: what it is.", "warn");
    if (description.length < 10) return toast("Describe the item", "Tell the admin what it is, its age, condition and how it works.", "warn");
    const video = document.getElementById("tp-video")?.files?.[0] || null;
    const photoFiles = Array.from(document.getElementById("tp-photos")?.files || []);
    if (!video) return toast("Add the item video", "Record 1 short video showing the item and that it works.", "warn");
    if (!String(video.type || "").startsWith("video/")) return toast("That is not a video", "Pick a video file from your phone or computer.", "warn");
    if (video.size > 60 * 1024 * 1024) return toast("Video is too large", "Keep the video under 60 MB.", "warn");
    if (photoFiles.length !== 5) return toast("Add exactly 5 pictures", `You picked ${photoFiles.length}. Add 5 pictures: front, back, labels, serial and flaws.`, "warn");
    if (photoFiles.some((f) => !String(f.type || "").startsWith("image/"))) return toast("Check the pictures", "Every picture must be an image file.", "warn");
    const photos = [];
    for (const f of photoFiles) {
      const url = await tpPhoto(f);
      if (!url) return toast("Could not read a picture", "Try a different picture file. JPG and PNG work best.", "warn");
      photos.push(url);
    }
    p.seq.submission = (Number(p.seq.submission) || 1000) + 1;
    const id = `TP-${p.seq.submission}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const sub = {
      id,
      at: now,
      sellerEmail: me.email,
      sellerName: me.name,
      sellerRole: me.role,
      kind,
      title: title.slice(0, 90),
      category,
      condition,
      serial,
      city,
      description: description.slice(0, 1200),
      media: { videoName: String(video.name || "item video").slice(0, 90), videoType: String(video.type || ""), videoSize: Number(video.size) || 0, videoStored: false, photos },
      adminStatus: "pending",
      contract: null
    };
    p.submissions.unshift(sub);
    addAudit({ action: "Pawn submission received", subject: id, outcome: `${sub.title} · ${kind === "loan" ? "pawn loan request" : "sale request"} · 1 video + 5 pictures · ${me.name}` });
    if (save() === false) {
      p.submissions = p.submissions.filter((x) => x.id !== id);
      return toast("Could not save the item", "Free a little space on this device and try again.", "warn");
    }
    try {
      await tpMediaPut(`video:${id}`, video);
      sub.media.videoStored = true;
      tpVideoUrlCache[id] = URL.createObjectURL(video);
      save();
    } catch (err) {
      sub.media.videoStored = false;
    }
    closeModal();
    toast("Item sent to the admin desk", `${sub.title} · 1 video + 5 pictures received. Watch My items for Accept or Decline.`, "ok");
    tpGo("mine");
  },
  "tp-review-open": (id) => {
    const s2 = get();
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can review items and make offers.", "warn");
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub) return toast("Item not found", "It may have been removed.", "warn");
    if (sub.contract || sub.adminStatus !== "pending") return toast("Already handled", "This item already has a decision.", "info");
    const loan = sub.kind === "loan";
    const sellerPremium = tpPremium(s2, sub.sellerEmail);
    const sellerPct = tpLoanFeePctFor(sellerPremium);
    openModal({
      title: `Review and make offer · ${sub.id}`,
      subtitle: `${sub.title} · ${sub.sellerName || sub.sellerEmail} · ${loan ? "Pawn loan request" : "Seller wants to sell outright"}`,
      submitLabel: "Accept & create contract",
      action: "tp-offer-submit",
      wide: true,
      body: `<input type="hidden" id="tp-offer-id" value="${esc(sub.id)}">
        ${tpMediaBlock(sub)}
        <div class="receipt tp-receipt mt12">
          ${kv("Request", loan ? `Pawn loan · ${TP_LOAN_TERM_DAYS}-day term · ${tpPctText(sellerPct)} loan fee${sellerPremium ? " · Tiger Premium rate" : ""}` : "Sell outright · purchase")}
          ${kv("Seller", `${esc(sub.sellerName || "Seller")} · ${esc(tpRoleLabel(sub.sellerRole))} · ${esc(sub.sellerEmail || "")}`)}
          ${kv("Item", `${esc(sub.title)} · ${esc(sub.category)} · ${esc(sub.condition)}${sub.serial ? ` · serial ${esc(sub.serial)}` : ""}`)}
          ${kv("Description", esc(sub.description || ""))}
        </div>
        <div class="grid g2 mt12">
          ${field({ label: loan ? "Loan principal (CAD)" : "Purchase price (CAD)", id: "tp-offer-amount", type: "number", min: "1", step: "0.01", placeholder: "200.00", hint: loan ? "The amount Tiger Striped will lend." : "The price Tiger Striped will pay before delivery repayment." })}
          ${field({ label: "Canada Post delivery fee Tiger Striped fronts (CAD)", id: "tp-delivery-fee", type: "number", min: "0", step: "0.01", value: "25", hint: "Seller repays this fee plus a 50% fronting fee ($50 per $100) first from the payout or loan." })}
        </div>
        <div id="tp-offer-preview" class="tp-preview mt12" data-kind="${loan ? "loan" : "buy"}" data-premium="${sellerPremium ? "1" : "0"}">${tpOfferPreviewHtml("", 25, loan ? "loan" : "buy", sellerPremium)}</div>
        ${loan ? `<div class="tiny dim mt6">${sellerPremium ? `Tiger Premium member: this loan fee is ${tpPctText(sellerPct)} (${tpPer100Text(sellerPct)}) instead of 30%.` : `This seller is not a Tiger Premium member. The loan fee is 30% ($30 per $100).`}</div>` : ""}
        ${field({ label: "Message to the seller", id: "tp-offer-note", type: "textarea", rows: 2, required: false, placeholder: "Why you accepted it, condition notes or pickup details." })}
        <div class="note mt12">${icon("shield")} Accepting creates a ${loan ? "Pawn Loan and Security Agreement" : "Purchase and Sale Agreement"} and sends Accept and Decline buttons to the seller. The seller must accept and e-sign, then mail the item by Canada Post with proof. Mark the item received to ${loan ? `fund the loan and start the ${TP_LOAN_TERM_DAYS}-day term` : "complete the purchase"}.</div>`
    });
    setTimeout(tpHydrateVideos, 40);
  },
  "tp-decline": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can decline an item.", "warn");
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub) return toast("Item not found", "It may have been removed.", "warn");
    if (sub.contract || sub.adminStatus !== "pending") return toast("Already handled", "This item already has a decision.", "info");
    sub.adminStatus = "declined";
    sub.declinedAt = (/* @__PURE__ */ new Date()).toISOString();
    sub.declinedBy = me.name;
    addAudit({ action: "Pawn submission declined", subject: sub.id, outcome: `${sub.title} · declined by ${me.name}` });
    if (save() === false) {
      sub.adminStatus = "pending";
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Item declined", `${sub.title} was declined. The seller sees the decision.`, "info");
    render();
  },
  "tp-offer-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can make offers.", "warn");
    const p = tpStore(s2);
    const id = val("tp-offer-id") || "";
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub) return toast("Item not found", "It may have been removed.", "warn");
    if (sub.contract || sub.adminStatus !== "pending") return toast("Already handled", "This item already has an offer or decision.", "info");
    const amount = round2(Number(val("tp-offer-amount")) || 0);
    const deliveryFee = round2(Number(val("tp-delivery-fee")) || 0);
    if (!(amount > 0)) return toast("Put in an offer", "Type the dollar amount for the loan or purchase.", "warn");
    if (amount > 1000000) return toast("Check that amount", "That is higher than this portal allows.", "warn");
    if (deliveryFee < 0 || deliveryFee > 5000) return toast("Check the delivery fee", "Enter the Canada Post fee between $0 and $5,000.", "warn");
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const loan = sub.kind === "loan";
    const sellerPremium = tpPremium(s2, sub.sellerEmail);
    const feePct = tpLoanFeePctFor(sellerPremium);
    const loanFee = loan ? tpLoanFeeWith(amount, feePct) : 0;
    const frontFee = tpDeliveryFrontFee(deliveryFee);
    const deliveryTotal = round2(deliveryFee + frontFee);
    const contract = {
      id: `TPC-${++p.seq.contract}`,
      createdAt: now,
      sentAt: now,
      kind: sub.kind,
      offerAmount: amount,
      deliveryFee,
      deliveryFrontFee: frontFee,
      deliveryTotal,
      loanFee,
      loanFeePct: loan ? feePct : 0,
      premiumMember: sellerPremium,
      redemptionTotal: loan ? round2(amount + loanFee) : 0,
      cashToSeller: tpCashToSeller(amount, deliveryFee),
      termDays: loan ? TP_LOAN_TERM_DAYS : 0,
      status: "sent",
      adminBy: me.name,
      adminEmail: me.email,
      adminNote: String(val("tp-offer-note") || "").trim().slice(0, 500),
      seller: { name: sub.sellerName, email: sub.sellerEmail, role: sub.sellerRole },
      item: { title: sub.title, category: sub.category, condition: sub.condition, serial: sub.serial, description: sub.description },
      signature: null,
      shipping: null,
      receivedAt: "",
      fundedAt: "",
      dueAt: "",
      signedAt: "",
      redeemedAt: "",
      completedAt: "",
      defaultedAt: ""
    };
    sub.adminStatus = "accepted";
    sub.contract = contract;
    addAudit({ action: "Pawn offer and contract created", subject: sub.id, outcome: `${sub.title} · ${loan ? "loan" : "purchase"} offer ${tpMoney(amount)} · delivery fee fronted ${tpMoney(deliveryFee)} · fronting fee ${tpMoney(frontFee)} · repaid first ${tpMoney(deliveryTotal)} · cash to seller ${tpMoney(contract.cashToSeller)} · ${me.name}` });
    if (save() === false) {
      sub.adminStatus = "pending";
      sub.contract = null;
      return toast("Could not save the offer", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Contract sent to seller", `${sub.title} · offer ${tpMoney(amount)} · Accept and Decline buttons are now on the seller's TIGERS PAW-N page.`, "ok");
    render();
  },
  "tp-contract-decline": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That offer is no longer there.", "warn");
    if (!tpSameEmail(sub.sellerEmail, me.email)) return toast("Not your contract", "Only the seller can decline this offer.", "warn");
    const c = sub.contract;
    if (c.status !== "sent") return toast("Already handled", "This contract is no longer waiting for your answer.", "info");
    c.status = "declined";
    c.declinedAt = (/* @__PURE__ */ new Date()).toISOString();
    addAudit({ action: "Pawn contract declined by seller", subject: sub.id, outcome: `${c.id} · ${sub.title} · declined by ${me.name}` });
    if (save() === false) {
      c.status = "sent";
      c.declinedAt = "";
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    toast("Offer declined", "No contract was signed and no fee is owed.", "info");
    render();
  },
  "tp-sign-open": (id) => {
    const preselect = tpSignPreselect;
    tpSignPreselect = "";
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That offer is no longer there.", "warn");
    if (!tpSameEmail(sub.sellerEmail, me.email)) return toast("Not your contract", "Only the seller can accept and sign this contract.", "warn");
    const c = sub.contract;
    if (c.status !== "sent") return toast("Already handled", "This contract is no longer waiting for your signature.", "info");
    const loan = sub.kind === "loan";
    openModal({
      title: "Accept & e-sign contract",
      subtitle: `${sub.title} · ${sub.id} · ${loan ? "Pawn Loan and Security Agreement" : "Purchase and Sale Agreement"}`,
      submitLabel: "Sign & accept contract",
      action: "tp-sign-submit",
      wide: true,
      body: `<input type="hidden" id="tp-sign-id" value="${esc(sub.id)}">
        ${tpContractSummaryHtml(sub, { full: true })}
        <div class="tp-sign-form mt14">
          <h3>${icon("user")} Your details for the contract</h3>
          <div class="grid g2">
            ${field({ label: "Full legal name", id: "tp-legal-name", value: me.name, placeholder: "First and last name" })}
            ${field({ label: "Street address", id: "tp-addr", placeholder: "123 Main Street NW" })}
            ${field({ label: "City", id: "tp-city", placeholder: "Calgary" })}
            ${field({ label: "Province", id: "tp-prov", type: "select", options: TP_PROVINCES, value: "AB" })}
            ${field({ label: "Postal code", id: "tp-postal", placeholder: "T2P 1A1" })}
            ${field({ label: "Phone", id: "tp-phone", type: "tel", placeholder: "403-555-0100" })}
            ${field({ label: "Email", id: "tp-email", type: "email", value: me.email, placeholder: "you@example.com" })}
            ${field({ label: "Government photo ID", id: "tp-id-type", type: "select", options: ["Alberta driver's licence", "Alberta ID card", "Canadian passport", "Other government photo ID"] })}
            ${field({ label: "Photo ID number", id: "tp-id-number", placeholder: "ID number" })}
            ${field({ label: "Second piece of ID", id: "tp-id2-type", type: "select", options: ["Credit card", "Debit card", "Birth certificate", "Treaty card", "Other ID with name"] })}
            ${field({ label: "Second ID number", id: "tp-id2-number", placeholder: "Second ID number" })}
          </div>
          <div class="mt12" data-tp-delivery-options="${tpTdSameCity(sub) ? "same-city" : "post-only"}">
            <b>${icon("truck")} Delivery to Tiger Striped</b>
            <input type="hidden" id="tp-sign-delivery" value="${preselect === "tool_delivery" ? "tool_delivery" : "canada_post"}">
            <div class="tp-delivery-picks mt6">
              <button type="button" class="tp-delivery-pick ts-zzz${preselect === "tool_delivery" ? "" : " on"}" data-action="tp-sign-delivery-pick" data-id="canada_post" aria-pressed="${preselect === "tool_delivery" ? "false" : "true"}"><b>Use Canada Post</b><span class="tiny dim">Tiger Striped fronts the fee and is repaid first with the 50% fronting fee.</span></button>
              <button type="button" class="tp-delivery-pick ts-zzz${preselect === "tool_delivery" ? " on" : ""}" data-action="tp-sign-delivery-pick" data-id="tool_delivery" aria-pressed="${preselect === "tool_delivery" ? "true" : "false"}"><b>Use Tool Delivery Driver · same city only · flat $100 + GST $5 = $105</b><span class="tiny dim">Tiger Striped keeps $20. The driver gets $80. The driver saves the route and map tiles on the device so pickup and drop-off still open with no service. The route snapshot stays for up to 8 routes and the tile cache holds up to 320 tiles.</span></button>
            </div>
            <div class="tiny dim mt4">Tool Delivery Driver works only when your city matches Tiger Striped's receiving city (${esc(typeof TD_FLAT_RECEIVING_CITY === "string" ? TD_FLAT_RECEIVING_CITY : "Calgary")}). Pick Canada Post or enter a matching city.</div>
          </div>
          <div class="tp-terms-box mt12">
            <b>${icon("file")} Terms and conditions</b>
            <div class="small muted mt6">By signing below you agree to the ${loan ? "Pawn Loan and Security Agreement" : "Purchase and Sale Agreement"} above, including the ${TP_LOAN_TERM_DAYS}-day pawn term (for a loan), the 30% loan fee, the Canada Post mailing rules, and the repayment of the delivery fee plus the 50% fronting fee first. You agree to use an electronic signature and confirm your details and IDs are true.</div>
            <label class="tp-check"><input type="checkbox" id="tp-terms-agree" required /><span>I have read and agree to the Terms and Conditions and the contract. I agree to sign electronically.</span></label>
            <label class="tp-check"><input type="checkbox" id="tp-truth" required /><span>I declare that I own the item, it is not stolen, and my information and IDs are true.</span></label>
          </div>
          <div class="field mt10"><span>E-signature *</span>
            <div class="tp-sig-wrap"><canvas id="tp-sig-canvas" width="640" height="170" aria-label="Draw your signature"></canvas></div>
            <div class="btn-row mt6"><button type="button" class="btn xs ghost" id="tp-sig-clear">${icon("x")}Clear signature</button><span class="tiny dim">Draw your signature above with your mouse or finger. It is saved with your contract.</span></div>
          </div>
          <div class="note mt12">${icon("shield")} <span id="tp-sign-next-note">${preselect === "tool_delivery" ? "After you sign, have the item ready for the same-city Tool Delivery Driver pickup. Tiger Striped pays the flat $105 ($20 kept, $80 driver). No Canada Post fee or fronting fee applies." : "After you sign, mail the item by Canada Post and send your tracking number plus a photo of the receipt. Tiger Striped fronts the delivery fee and takes that repayment first before releasing cash or funding the loan."}</span></div>
        </div>`
    });
    tpBindSignature();
    setTimeout(tpHydrateVideos, 40);
  },
  "tp-sign-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-sign-id") || "";
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That offer is no longer there.", "warn");
    if (!tpSameEmail(sub.sellerEmail, me.email)) return toast("Not your contract", "Only the seller can sign this contract.", "warn");
    const c = sub.contract;
    if (c.status !== "sent") return toast("Already handled", "This contract is no longer waiting for your signature.", "info");
    const name = String(val("tp-legal-name") || "").trim();
    const address = String(val("tp-addr") || "").trim();
    const city = String(val("tp-city") || "").trim();
    const province = TP_PROVINCES.includes(val("tp-prov")) ? val("tp-prov") : "AB";
    const postal = String(val("tp-postal") || "").trim().toUpperCase();
    const phone = String(val("tp-phone") || "").trim();
    const email = String(val("tp-email") || "").trim().toLowerCase();
    const idType = val("tp-id-type");
    const idNumber = String(val("tp-id-number") || "").trim();
    const id2Type = val("tp-id2-type");
    const id2Number = String(val("tp-id2-number") || "").trim();
    if (name.length < 2) return toast("Add your full legal name", "Type your first and last name as it appears on your ID.", "warn");
    if (address.length < 5) return toast("Add your street address", "Type the street address where you want notices sent.", "warn");
    if (city.length < 2) return toast("Add your city", "Type your city or town.", "warn");
    if (!/^[A-Z]\d[A-Z][ -]?\d[A-Z]\d$/.test(postal)) return toast("Check the postal code", "Use a Canadian postal code like T2P 1A1.", "warn");
    if (phone.replace(/\D/g, "").length < 7) return toast("Add your phone number", "Type a phone number the office can reach.", "warn");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Check your email", "Type an email address like you@example.com.", "warn");
    if (!idType || idNumber.length < 4) return toast("Add your government photo ID", "Choose the ID type and type the ID number.", "warn");
    if (!id2Type || id2Number.length < 4) return toast("Add your second piece of ID", "Choose a second ID type and type the ID number.", "warn");
    if (!checked("tp-terms-agree")) return toast("Agree to the terms", "Tick the box to agree to the Terms and Conditions and electronic signature.", "warn");
    if (!checked("tp-truth")) return toast("Confirm the item is yours", "Tick the box to declare that you own the item and your details are true.", "warn");
    const drawn = tpSignatureData();
    if (!drawn) return toast("Sign the contract", "Draw your signature in the box before you sign.", "warn");
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const wantDelivery = String(val("tp-sign-delivery") || "canada_post");
    if (wantDelivery === "tool_delivery" && !tpTdSameCity(sub, city)) return toast("Same city only", `Tool Delivery Driver works only when your city matches Tiger Striped's receiving city (${typeof TD_FLAT_RECEIVING_CITY === "string" ? TD_FLAT_RECEIVING_CITY : "Calgary"}). Pick Canada Post or enter a matching city.`, "warn");
    c.status = "signed";
    c.acceptedAt = now;
    c.signedAt = now;
    c.termsVersion = TP_TERMS_VERSION;
    c.signature = { name, address, city, province, postal, phone, email, idType, idNumber, id2Type, id2Number, drawn, agreedAt: now };
    if (wantDelivery === "tool_delivery") {
      const receiver = typeof TD_FLAT_RECEIVING_CITY === "string" ? TD_FLAT_RECEIVING_CITY : "Calgary";
      const dropAddr = typeof TD_FLAT_RECEIVING_ADDRESS === "string" ? TD_FLAT_RECEIVING_ADDRESS : "Bay 4, 4720 14 Street NE, Calgary, AB";
      c.deliveryMethod = "tool_delivery";
      c.sellerCity = city;
      c.flatDelivery = { base: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 };
      const tdReq = typeof tdFlatCreateRequest === "function" ? tdFlatCreateRequest({
        source: "TIGERS PAW-N", sourceLabel: "TIGERS PAW-N", sourceRef: sub.id,
        party: "Tiger Striped Inc.", requestedByName: name, email: email || me.email, phone,
        sellerCity: city, buyerCity: receiver,
        pickupAddress: address, dropoffAddress: dropAddr,
        tools: `Pawn item: ${sub.title || "Item"} (${sub.id} · ${sub.kind === "loan" ? "pawn loan" : "purchase"})`, toolCount: 1,
        notes: `Buyer pays flat $105 ($100 + $5 GST); Tiger Striped keeps $20; driver gets $80.`
      }) : null;
      if (!tdReq) {
        c.status = "sent"; c.deliveryMethod = ""; c.sellerCity = ""; c.flatDelivery = null;
        return toast("Could not create the Tool Delivery job", "Check the address and city and try again, or choose Canada Post.", "warn");
      }
      c.toolDelivery = { method: "tool_delivery", requestId: tdReq.id, city, flatRate: { base: 100, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 } };
    } else {
      c.deliveryMethod = "canada_post";
    }
    addAudit({ action: "Pawn contract e-signed", subject: sub.id, outcome: `${c.id} · ${sub.title} · ${sub.kind === "loan" ? "pawn loan" : "purchase"} · e-signed by ${name} · ${city}, ${province} · ${wantDelivery === "tool_delivery" ? `Tool Delivery Driver same city · flat $105 · Tiger Striped keeps $20 · driver gets $80 · job ${c.toolDelivery?.requestId || ""}` : "Canada Post"} · ${TP_TERMS_VERSION}` });
    if (save() === false) {
      c.status = "sent";
      c.signature = null;
      return toast("Could not save the signature", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Contract signed", wantDelivery === "tool_delivery" ? `Next: same-city Tool Delivery Driver pickup · job ${c.toolDelivery?.requestId || ""} · flat $105 ($20 Tiger Striped, $80 driver).` : "Next: mail the item by Canada Post and send your tracking number and receipt photo as proof.", "ok");
    tpGo("mine");
  },
  "tp-ship-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    if (!tpSameEmail(sub.sellerEmail, me.email)) return toast("Not your contract", "Only the seller can add shipping proof.", "warn");
    const c = sub.contract;
    if (c.status !== "signed") return toast("Not ready to mail", "Accept and e-sign the contract first. If proof is already sent, watch for the next step.", "info");
    openModal({
      title: "Canada Post proof of mailing",
      subtitle: `${sub.id} · ${sub.title} · mail within ${TP_MAIL_DAYS} days of signing`,
      submitLabel: "Send proof of mailing",
      action: "tp-ship-submit",
      wide: true,
      body: `<input type="hidden" id="tp-ship-id" value="${esc(sub.id)}">
        <div class="receipt tp-receipt">
          ${kv("Carrier", "Canada Post only")}
          ${kv("What to send", "Tracking number, mailing date and a photo of the receipt or tracking slip showing it is in the mail on the way")}
          ${kv("Delivery fee fronted by Tiger Striped", tpMoney(c.deliveryFee))}
          ${kv("Repaid first by seller", `<b>${tpMoney(c.deliveryTotal)}</b> · fee + 50% fronting fee`)}
        </div>
        <div class="grid g2 mt12">
          ${field({ label: "Canada Post tracking number", id: "tp-ship-tracking", placeholder: "16 digits or tracking code on the receipt" })}
          ${field({ label: "Mailing date", id: "tp-ship-date", type: "date", value: tpIsoDate(Date.now()) })}
        </div>
        ${field({ label: "Photo of the Canada Post receipt or tracking slip", id: "tp-ship-proof", type: "file", attrs: 'accept="image/*"', hint: "This proves the item is in the mail on the way to Tiger Striped." })}
        <div class="note mt12">${icon("send")} Once you send proof, Tiger Striped sees your tracking number and the receipt photo. When Tiger Striped marks the item received, ${sub.kind === "loan" ? `the loan is funded and the ${TP_LOAN_TERM_DAYS}-day pawn term starts` : "the purchase is completed and your cash is released after the delivery repayment"}.</div>`
    });
  },
  "tp-ship-submit": async () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-ship-id") || "";
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    if (!tpSameEmail(sub.sellerEmail, me.email)) return toast("Not your contract", "Only the seller can add shipping proof.", "warn");
    const c = sub.contract;
    if (c.status !== "signed") return toast("Not ready to mail", "This contract is not waiting for Canada Post proof.", "info");
    const tracking = String(val("tp-ship-tracking") || "").trim();
    const mailedAt = String(val("tp-ship-date") || "").trim();
    const proofFile = document.getElementById("tp-ship-proof")?.files?.[0] || null;
    if (!/^[A-Za-z0-9 -]{8,40}$/.test(tracking)) return toast("Add the Canada Post tracking number", "Type the tracking number from your Canada Post receipt.", "warn");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mailedAt)) return toast("Add the mailing date", "Choose the date you mailed the item.", "warn");
    if (!proofFile) return toast("Add the receipt photo", "Snap or upload a photo of the Canada Post receipt or tracking slip.", "warn");
    const proof = await tpPhoto(proofFile);
    if (!proof) return toast("Could not read the receipt photo", "Try a JPG or PNG picture of the receipt.", "warn");
    c.shipping = { carrier: "Canada Post", tracking: tracking.toUpperCase(), mailedAt, proof, proofName: String(proofFile.name || "receipt").slice(0, 90), submittedAt: (/* @__PURE__ */ new Date()).toISOString() };
    c.status = "in_transit";
    addAudit({ action: "Pawn shipping proof added", subject: sub.id, outcome: `${c.id} · ${sub.title} · Canada Post ${c.shipping.tracking} · mailed ${mailedAt} · receipt photo on file` });
    if (save() === false) {
      c.status = "signed";
      c.shipping = null;
      return toast("Could not save the proof", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Proof sent", "Tiger Striped sees your Canada Post tracking number and receipt photo.", "ok");
    tpGo("mine");
  },
  "tp-receive": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can mark an item received.", "warn");
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    const c = sub.contract;
    const toolDelivery = c.deliveryMethod === "tool_delivery";
    if (!(c.status === "in_transit" || (toolDelivery && c.status === "signed"))) return toast("Not in transit", "Wait for the seller's Canada Post proof or the same-city Tool Delivery Driver run before marking the item received.", "info");
    if (!toolDelivery && (!c.shipping || !c.shipping.tracking)) return toast("No Canada Post proof", "The seller must send tracking and a receipt photo first.", "warn");
    const now = Date.now();
    c.receivedAt = new Date(now).toISOString();
    c.fundedAt = c.receivedAt;
    if (sub.kind === "loan") {
      c.status = "funded";
      c.termDays = TP_LOAN_TERM_DAYS;
      c.dueAt = new Date(now + TP_LOAN_TERM_DAYS * 24 * 3600 * 1000).toISOString();
    } else {
      c.status = "completed";
      c.completedAt = c.receivedAt;
      c.dueAt = "";
    }
    addAudit({
      action: "Pawn item received",
      subject: sub.id,
      outcome: sub.kind === "loan"
        ? `${c.id} · ${sub.title} · loan ${tpMoney(c.offerAmount)} funded · ${toolDelivery ? `Tool Delivery Driver same city · flat $105 ($100 + GST $5) · Tiger Striped keeps $20 · driver gets $80 · job ${c.toolDelivery?.requestId || ""}` : `delivery repaid first ${tpMoney(c.deliveryTotal)}`} · loan fee ${tpMoney(c.loanFee)} · 30-day term due ${tpDateText(c.dueAt)} · ${me.name}`
        : `${c.id} · ${sub.title} · purchase completed · ${toolDelivery ? `Tool Delivery Driver same city · flat $105 ($100 + GST $5) · Tiger Striped keeps $20 · driver gets $80 · job ${c.toolDelivery?.requestId || ""} · seller cash ${tpMoney(c.offerAmount)}` : `seller cash ${tpMoney(c.cashToSeller)} after delivery repayment ${tpMoney(c.deliveryTotal)} · fronting profit ${tpMoney(c.deliveryFrontFee)}`} · ${me.name}`
    });
    if (save() === false) return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    toast(sub.kind === "loan" ? "Item received · loan funded" : "Item received · purchase completed", sub.kind === "loan" ? `${sub.title} · ${tpMoney(c.offerAmount)} loan · ${TP_LOAN_TERM_DAYS} days to redeem for ${tpMoney(c.redemptionTotal)} · due ${fmtDate(c.dueAt)}` : toolDelivery ? `${sub.title} · same-city Tool Delivery Driver · flat $105 ($20 Tiger Striped, $80 driver)` : `${sub.title} · seller gets ${tpMoney(c.cashToSeller)} after the ${tpMoney(c.deliveryTotal)} delivery repayment`, "ok");
    render();
  },
  "tp-redeem-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    const own = tpSameEmail(sub.sellerEmail, me.email);
    if (!own && s2.role !== "admin") return toast("Not your loan", "Only the seller or the admin desk can record a repayment.", "warn");
    const c = sub.contract;
    if (sub.kind !== "loan" || c.status !== "funded") return toast("No active loan", "Only an active pawn loan can be repaid.", "info");
    openModal({
      title: "Redeem pawn loan",
      subtitle: `${sub.id} · ${sub.title} · due ${fmtDate(c.dueAt)}`,
      submitLabel: `Record repayment · ${tpMoney(c.redemptionTotal)}`,
      action: "tp-redeem-submit",
      wide: true,
      body: `<input type="hidden" id="tp-redeem-id" value="${esc(sub.id)}">
        <div class="receipt tp-receipt">
          ${kv("Loan principal", tpMoney(c.offerAmount))}
          ${kv("Loan fee · 30% ($30 per $100)", tpMoney(c.loanFee))}
          ${kv("Total to redeem", `<b>${tpMoney(c.redemptionTotal)}</b>`)}
          ${kv("Payment", "Recorded in this demo portal. No real payment is processed.")}
        </div>
        <div class="note mt12">${icon("check")} Recording repayment marks the loan redeemed and releases the item to the seller. Tiger Striped books ${tpMoney(c.loanFee)} loan profit on this loan.</div>`
    });
  },
  "tp-redeem-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-redeem-id") || "";
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    const own = tpSameEmail(sub.sellerEmail, me.email);
    if (!own && s2.role !== "admin") return toast("Not your loan", "Only the seller or the admin desk can record a repayment.", "warn");
    const c = sub.contract;
    if (sub.kind !== "loan" || c.status !== "funded") return toast("No active loan", "Only an active pawn loan can be repaid.", "info");
    c.status = "redeemed";
    c.redeemedAt = (/* @__PURE__ */ new Date()).toISOString();
    addAudit({ action: "Pawn loan redeemed", subject: sub.id, outcome: `${c.id} · ${sub.title} · ${tpMoney(c.redemptionTotal)} paid · loan profit ${tpMoney(c.loanFee)} · delivery fronting profit ${tpMoney(c.deliveryFrontFee)} · ${me.name}` });
    if (save() === false) {
      c.status = "funded";
      c.redeemedAt = "";
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Loan redeemed", `${sub.title} · ${tpMoney(c.redemptionTotal)} recorded. The item is released to the seller.`, "ok");
    render();
  },
  "tp-default-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can default a loan.", "warn");
    const p = tpStore(s2);
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    const c = sub.contract;
    if (sub.kind !== "loan" || c.status !== "funded") return toast("No active loan", "Only an active pawn loan can be defaulted.", "info");
    const suggest = round2(Math.max(50, (Number(c.offerAmount) || 0) * 2));
    openModal({
      title: "Default loan & move item to shop",
      subtitle: `${sub.id} · ${sub.title} · due ${fmtDate(c.dueAt)}`,
      submitLabel: "Default & list in shop",
      action: "tp-default-submit",
      danger: true,
      wide: true,
      body: `<input type="hidden" id="tp-default-id" value="${esc(sub.id)}">
                  <div class="note">${icon("alert")} Default only after the ${TP_LOAN_TERM_DAYS}-day term and after giving any notice Alberta law requires. This records the default, books the ${tpPctText(tpContractLoanFeePct(c))} loan fee and moves the item into TIGERS PAW-N Shop. It is not legal advice.</div>
        <div class="mt10">${field({ label: "Shop price for the forfeited item (CAD)", id: "tp-default-price", type: "number", min: "1", step: "0.01", value: suggest.toFixed(2), hint: "The price the item will show in Shop." })}</div>
        <div class="receipt tp-receipt">${kv("Loan principal", tpMoney(c.offerAmount))}${kv(`Loan fee booked · ${tpPctText(tpContractLoanFeePct(c))}`, tpMoney(c.loanFee))}${kv("Delivery fronting profit", tpMoney(c.deliveryFrontFee))}</div>`
    });
  },
  "tp-default-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    if (s2.role !== "admin") return toast("Admin only", "Only the Tiger Striped admin desk can default a loan.", "warn");
    const p = tpStore(s2);
    const id = val("tp-default-id") || "";
    const sub = p.submissions.find((x) => x.id === id);
    if (!sub || !sub.contract) return toast("Contract not found", "That contract is no longer there.", "warn");
    const c = sub.contract;
    if (sub.kind !== "loan" || c.status !== "funded") return toast("No active loan", "Only an active pawn loan can be defaulted.", "info");
    const price = round2(Number(val("tp-default-price")) || 0);
    if (!(price > 0)) return toast("Set a shop price", "Type the price for the forfeited item.", "warn");
    c.status = "defaulted";
    c.defaultedAt = (/* @__PURE__ */ new Date()).toISOString();
    p.seq.shop = (Number(p.seq.shop) || 100) + 1;
    const shopId = `TP-SHOP-${p.seq.shop}`;
    c.shopItemId = shopId;
    p.shop.unshift({
      id: shopId,
      title: sub.title,
      category: sub.category,
      condition: sub.condition,
      price,
      photo: (sub.media?.photos || [])[0] || "./photos/store-ring.jpg",
      note: `Forfeited pawn item ${sub.id}. ${String(sub.description || "").slice(0, 260)}`,
      status: "available",
      source: sub.id,
      at: (/* @__PURE__ */ new Date()).toISOString()
    });
    addAudit({ action: "Pawn loan defaulted", subject: sub.id, outcome: `${c.id} · ${sub.title} · moved to shop as ${shopId} at ${tpMoney(price)} · loan fee booked ${tpMoney(c.loanFee)} · ${me.name}` });
    if (save() === false) return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    closeModal();
    toast("Loan defaulted", `${sub.title} moved to TIGERS PAW-N Shop as ${shopId} · ${tpMoney(price)}.`, "info");
    render();
  },
  "tp-buy-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const item = p.shop.find((x) => x.id === id);
    if (!item || item.status !== "available") return toast("Not available", "That item is already sold or on layaway.", "warn");
    openModal({
      title: `Buy ${item.title}`,
      subtitle: `TIGERS PAW-N Shop · ${item.category} · ${item.condition}`,
      submitLabel: `Confirm purchase · ${tpMoney(item.price)}`,
      action: "tp-buy-submit",
      wide: true,
      body: `<input type="hidden" id="tp-buy-id" value="${esc(item.id)}">
        <div class="tp-buy-box"><img src="${esc(item.photo || "./photos/store-ring.jpg")}" alt="${esc(item.title)}"  loading="lazy" decoding="async"/><div class="receipt tp-receipt">${kv("Item", esc(item.title))}${kv("Condition", esc(item.condition))}${kv("Price", `<b>${tpMoney(item.price)}</b>`)}${kv("Buyer", `${esc(me.name)} · ${esc(me.email)}`)}</div><p class="small muted mt10">${esc(item.note || "")}</p>
        <div class="note mt12">${icon("shield")} Demo checkout: this records the sale and marks the item sold. No real payment is taken here. You can also hold an item with ${tpPctText(tpLayawayDownPctFor(tpPremium(s2)))} down on layaway${tpPremium(s2) ? " at your Tiger Premium rate" : ""}.</div></div>`
    });
  },
  "tp-buy-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-buy-id") || "";
    const item = p.shop.find((x) => x.id === id);
    if (!item || item.status !== "available") return toast("Not available", "That item is already sold or on layaway.", "warn");
    item.status = "sold";
    item.soldAt = (/* @__PURE__ */ new Date()).toISOString();
    item.buyerEmail = me.email;
    item.buyerName = me.name;
    item.salePrice = item.price;
    item.saleType = "shop";
    addAudit({ action: "Pawn shop sale", subject: item.id, outcome: `${item.title} · sold to ${me.name} · ${tpMoney(item.price)}` });
    if (save() === false) {
      item.status = "available";
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Item bought", `${item.title} · ${tpMoney(item.price)} · marked sold to ${me.name}.`, "ok");
    render();
  },
  "tp-lay-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const item = p.shop.find((x) => x.id === id);
    if (!item || item.status !== "available") return toast("Not available", "That item is already sold or on layaway.", "warn");
    const premium = tpPremium(s2);
    const downPct = tpLayawayDownPctFor(premium);
    const down = round2(item.price * downPct);
    const balance = round2(item.price - down);
    const dueAt = new Date(Date.now() + TP_LAYAWAY_DAYS * 24 * 3600 * 1000).toISOString();
    openModal({
      title: `Layaway · ${item.title}`,
      subtitle: `${TP_LAYAWAY_DAYS} days · ${tpPctText(downPct)} down holds the item for you${premium ? " · Tiger Premium rate" : ""}`,
      submitLabel: `Start layaway · pay ${tpMoney(down)} today`,
      action: "tp-lay-submit",
      wide: true,
      body: `<input type="hidden" id="tp-lay-id" value="${esc(item.id)}">
        <div class="tp-buy-box"><img src="${esc(item.photo || "./photos/store-ring.jpg")}" alt="${esc(item.title)}"  loading="lazy" decoding="async"/><div class="receipt tp-receipt">${kv("Item", esc(item.title))}${kv("Price", `<b>${tpMoney(item.price)}</b>`)}${kv(`Down payment · ${tpPctText(downPct)} today${premium ? " · Tiger Premium rate" : ""}`, tpMoney(down))}${kv("Balance in 30 days", `<b>${tpMoney(balance)}</b>`)}${kv("Pay balance by", fmtDate(dueAt))}${kv("Buyer", `${esc(me.name)} · ${esc(me.email)}`)}</div>
        <div class="note mt12">${icon("calendar")} Layaway terms: pay ${tpMoney(down)} today to hold the item. Pay the ${tpMoney(balance)} balance within ${TP_LAYAWAY_DAYS} days. If the balance is not paid in time, the layaway cancels and the deposit is kept. Demo checkout only: no real payment is taken.${premium ? "" : ` Tiger Premium members put ${tpPctText(tpLayawayDownPctFor(true))} down instead of ${tpPctText(downPct)}.`}</div></div>`
    });
  },
  "tp-lay-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-lay-id") || "";
    const item = p.shop.find((x) => x.id === id);
    if (!item || item.status !== "available") return toast("Not available", "That item is already sold or on layaway.", "warn");
    const now = Date.now();
    const downPct = tpLayawayDownPctFor(tpPremium(s2));
    const down = round2(item.price * downPct);
    const balance = round2(item.price - down);
    p.seq.layaway = (Number(p.seq.layaway) || 1000) + 1;
    const layaway = {
      id: `TPL-${p.seq.layaway}`,
      itemId: item.id,
      title: item.title,
      price: item.price,
      down,
      balance,
      buyerEmail: me.email,
      buyerName: me.name,
      at: new Date(now).toISOString(),
      dueAt: new Date(now + TP_LAYAWAY_DAYS * 24 * 3600 * 1000).toISOString(),
      downPct,
      status: "active",
      payments: [{ kind: "deposit", amount: down, at: new Date(now).toISOString() }]
    };
    item.status = "layaway";
    item.layawayId = layaway.id;
    p.layaways.unshift(layaway);
    addAudit({ action: "Pawn layaway started", subject: layaway.id, outcome: `${item.title} · ${tpMoney(item.price)} · down ${tpMoney(down)} · balance ${tpMoney(balance)} due ${tpDateText(layaway.dueAt)} · ${me.name}` });
    if (save() === false) {
      item.status = "available";
      p.layaways = p.layaways.filter((l) => l.id !== layaway.id);
      return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    }
    closeModal();
    toast("Layaway started", `${item.title} held for ${me.name} · ${tpMoney(down)} down · ${tpMoney(balance)} due in ${TP_LAYAWAY_DAYS} days.`, "ok");
    tpGo("mine");
  },
  "tp-lay-pay-open": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const lay = p.layaways.find((x) => x.id === id);
    if (!lay) return toast("Layaway not found", "That layaway is no longer there.", "warn");
    if (!tpSameEmail(lay.buyerEmail, me.email) && s2.role !== "admin") return toast("Not your layaway", "Only the buyer or the admin desk can pay this layaway balance.", "warn");
    if (lay.status !== "active") return toast("Already closed", "This layaway is not active.", "info");
    openModal({
      title: `Pay layaway balance · ${lay.title}`,
      subtitle: `${lay.id} · due ${fmtDate(lay.dueAt)}`,
      submitLabel: `Pay balance · ${tpMoney(lay.balance)}`,
      action: "tp-lay-pay-submit",
      wide: true,
      body: `<input type="hidden" id="tp-lay-pay-id" value="${esc(lay.id)}">
        <div class="receipt tp-receipt">${kv("Item", esc(lay.title))}${kv("Price", tpMoney(lay.price))}${kv("Down payment already paid", tpMoney(lay.down))}${kv("Balance due now", `<b>${tpMoney(lay.balance)}</b>`)}${kv("Layaway ends", fmtDate(lay.dueAt))}</div>
        <div class="note mt12">${icon("check")} Paying the balance marks the item sold and closes the layaway. Demo checkout only: no real payment is taken.</div>`
    });
  },
  "tp-lay-pay-submit": () => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const id = val("tp-lay-pay-id") || "";
    const lay = p.layaways.find((x) => x.id === id);
    if (!lay) return toast("Layaway not found", "That layaway is no longer there.", "warn");
    if (!tpSameEmail(lay.buyerEmail, me.email) && s2.role !== "admin") return toast("Not your layaway", "Only the buyer or the admin desk can pay this layaway balance.", "warn");
    if (lay.status !== "active") return toast("Already closed", "This layaway is not active.", "info");
    const item = p.shop.find((x) => x.id === lay.itemId);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    lay.status = "paid";
    lay.paidAt = now;
    lay.payments = Array.isArray(lay.payments) ? lay.payments : [];
    lay.payments.push({ kind: "balance", amount: lay.balance, at: now });
    if (item) {
      item.status = "sold";
      item.soldAt = now;
      item.buyerEmail = lay.buyerEmail;
      item.buyerName = lay.buyerName;
      item.salePrice = lay.price;
      item.saleType = "layaway";
    }
    addAudit({ action: "Pawn layaway paid", subject: lay.id, outcome: `${lay.title} · balance ${tpMoney(lay.balance)} paid · total ${tpMoney(lay.price)} · ${me.name}` });
    if (save() === false) return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    closeModal();
    toast("Layaway paid", `${lay.title} · ${tpMoney(lay.price)} paid in full · item sold to ${lay.buyerName}.`, "ok");
    render();
  },
  "tp-lay-cancel": (id) => {
    const s2 = get();
    const me = tpMe(s2);
    const p = tpStore(s2);
    const lay = p.layaways.find((x) => x.id === id);
    if (!lay) return toast("Layaway not found", "That layaway is no longer there.", "warn");
    if (!tpSameEmail(lay.buyerEmail, me.email) && s2.role !== "admin") return toast("Not your layaway", "Only the buyer or the admin desk can cancel this layaway.", "warn");
    if (lay.status !== "active") return toast("Already closed", "This layaway is not active.", "info");
    lay.status = "cancelled";
    lay.cancelledAt = (/* @__PURE__ */ new Date()).toISOString();
    const item = p.shop.find((x) => x.id === lay.itemId);
    if (item && item.status === "layaway") {
      item.status = "available";
      item.layawayId = "";
    }
    addAudit({ action: "Pawn layaway cancelled", subject: lay.id, outcome: `${lay.title} · cancelled by ${me.name} · deposit ${tpMoney(lay.down)} kept · item back in shop` });
    if (save() === false) return toast("Could not save that", "Free a little space on this device and try again.", "warn");
    toast("Layaway cancelled", "The deposit is kept as a restocking fee. The item is back in Shop.", "info");
    render();
  },
  "tp-photo-open": (id) => {
    const parts = String(id || "").split("|");
    const subId = parts[0];
    const key = parts[1];
    const sub = tpStore(get()).submissions.find((x) => x.id === subId);
    if (!sub) return;
    let src = "";
    if (key === "proof") src = sub.contract?.shipping?.proof || "";
    else src = (sub.media?.photos || [])[Number(key)] || "";
    if (!src) return toast("Picture not found", "That picture is no longer on file.", "info");
    openModal({
      title: sub.title || "Picture",
      subtitle: key === "proof" ? "Canada Post proof of mailing" : `Picture ${Number(key) + 1} of ${(sub.media?.photos || []).length}`,
      hideCancel: true,
      wide: true,
      body: `<img class="tp-full-photo" src="${esc(src)}" alt="${esc(sub.title || "Item")} picture"  loading="lazy" decoding="async"/>`
    });
    setTimeout(tpHydrateVideos, 40);
  }
};
