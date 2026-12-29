// Material Buy Back: partners sell leftover roofing materials from a finished
// work order back to Tiger Striped at 50% of the new material cost. The partner
// drives the materials to a Tiger Striped yard. After the office checks the
// drop-off, Stripe pays the partner and the stock ledger, filing register,
// partner books and Tiger Striped office accounting all record the same deal.
//
// The catalogue mirrors the roofing materials in src/js/takeoff.js and the
// colours in src/js/material-colors.js, so a partner picks from the real list.

export const MBB_RATE = 0.5;
export const MBB_GST_RATE = 0.05;
export const MBB_TERMS_VERSION = 'MBB-2026-12-24-v1';

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const cents = (value) => Math.round((Number(value) || 0) * 100);

/* Roofing materials a partner can sell back. Each id matches the work-order
   material id so the portal can link every line to the job it came from. */
export const MBB_MATERIALS = [
  { id: 'shingle', label: 'Architectural shingle bundles', unit: 'bundle', cost: 42.5, category: 'cover', brands: ['IKO', 'CertainTeed', 'Malarkey', 'GAF', 'BP', 'Owens Corning'] },
  { id: 'starter', label: 'Starter strip', unit: 'bundle (105 LF)', cost: 44, category: 'cover', brands: ['IKO', 'CertainTeed', 'GAF', 'Owens Corning'] },
  { id: 'ridgeCap', label: 'Hip & ridge cap', unit: 'bundle (25 LF)', cost: 48, category: 'cover', brands: ['IKO', 'CertainTeed', 'GAF', 'Owens Corning'] },
  { id: 'underlayment', label: 'Synthetic underlayment', unit: 'roll (10 squares)', cost: 118, category: 'weather', brands: ['Titanium', 'Grace', 'Generic'] },
  { id: 'iceWater', label: 'Ice & water shield', unit: 'roll (200 sq ft)', cost: 125, category: 'weather', brands: ['Grace', 'IKO', 'Generic'] },
  { id: 'drip', label: 'Drip edge', unit: '10 ft piece', cost: 18.5, category: 'metal', brands: ['CertainTeed', 'IKO', 'Metal'] },
  { id: 'valleyMetal', label: 'Valley metal (W-valley)', unit: '10 ft length', cost: 39, category: 'metal', brands: ['IKO', 'CertainTeed', 'Metal'] },
  { id: 'stepFlashing', label: 'Step flashing / wall flashing', unit: '10 ft length', cost: 26, category: 'metal', brands: ['IKO', 'CertainTeed', 'Metal'] },
  { id: 'ridgeVent', label: 'Ridge vent', unit: '4 ft section', cost: 27, category: 'vents', brands: ['CertainTeed', 'Generic'] },
  { id: 'nails', label: 'Roofing nails', unit: 'box (7,200)', cost: 89, category: 'fasteners', brands: ['IKO', 'Generic'] },
  { id: 'capNails', label: 'Cap nails (underlayment)', unit: 'box (3,100)', cost: 32, category: 'fasteners', brands: ['Titanium', 'Generic'] },
  { id: 'pipeBoots', label: 'Pipe boots', unit: 'each', cost: 22, category: 'vents', brands: ['Lead', 'Generic'] },
  { id: 'staticVent', label: 'Static roof vent', unit: 'each', cost: 34, category: 'vents', brands: ['Generic', 'Metal'] },
  { id: 'gooseneckVent', label: 'Gooseneck roof vent', unit: 'each', cost: 68, category: 'vents', brands: ['Generic', 'Metal'] },
  { id: 'plumbingFlashing3', label: '3 in plumbing flashing', unit: 'each', cost: 18, category: 'vents', brands: ['Generic', 'Lead'] },
  { id: 'plumbingFlashing4', label: '4 in plumbing flashing', unit: 'each', cost: 22, category: 'vents', brands: ['Generic', 'Lead'] },
  { id: 'sealant', label: 'Roofing sealant', unit: 'tube', cost: 14, category: 'fasteners', brands: ['IKO', 'Generic'] },
];

export const MBB_BRANDS = ['IKO', 'CertainTeed', 'Malarkey', 'GAF', 'BP', 'Owens Corning', 'Titanium', 'Grace', 'Metal', 'Lead', 'Generic'];

/* Manufacturer colour choices by brand. The first six mirror ROOF_COLOURS in
   the app; the rest cover accessories that do not carry shingle colours. */
export const MBB_COLOURS = {
  GAF: ['Charcoal', 'Slate', 'Weathered Wood', 'Hickory', 'Barkwood', 'Oyster Gray', 'Pewter Gray', 'Golden Amber'],
  BP: ['Charcoal', 'Weatherwood', 'Hickory', 'Oyster Gray', 'Sienna', 'Black'],
  IKO: ['Charcoal Grey', 'Harvard Slate', 'Weathered Wood', 'Dove White', 'Brownstone', 'Dual Black'],
  'Owens Corning': ['Estate Gray', 'Onyx Black', 'Brownwood', 'Driftwood', 'Teak', 'Desert Tan', 'Sedona Canyon'],
  Malarkey: ['Midnight Black', 'Storm Gray', 'Weathered Wood', 'Sienna', 'Old Oak', 'Natural Wood'],
  CertainTeed: ['Charcoal', 'Slate', 'Weathered Wood', 'Hickory', 'Oyster Gray', 'Pewter Gray', 'Golden Amber'],
  Titanium: ['Black', 'Grey'],
  Grace: ['Black', 'Grey'],
  Metal: ['Charcoal', 'Black', 'Galvanized', 'White', 'Brown'],
  Lead: ['Natural lead'],
  Generic: ['Black', 'White', 'Grey', 'Standard'],
};

export const MBB_LOCATIONS = [
  { id: 'calgary-yard', name: 'Tiger Striped Calgary yard', address: 'Bay 4, 4720 14 Street NE, Calgary, AB', hours: 'Mon–Sat, 7:00 am – 5:00 pm' },
  { id: 'edmonton-yard', name: 'Tiger Striped Edmonton yard', address: '11520 184 Street NW, Edmonton, AB', hours: 'Mon–Sat, 7:00 am – 5:00 pm' },
  { id: 'red-deer-yard', name: 'Tiger Striped Red Deer yard', address: '7719 50 Avenue, Red Deer, AB', hours: 'Mon–Fri, 7:30 am – 4:30 pm' },
];

/* Written terms and conditions for the Material Buy Back program. The clauses
   follow common construction buy-back and take-back policies (RMD, Troldtekt,
   Keeley and Siteswaps): goods must be unused and reusable, the seller brings
   them in, the buyer inspects before payment, title passes on acceptance and
   the payout is held or paid through a recorded payment rail. Drafted with AI
   research help on 24 Dec 2026. */
export const MBB_TERMS = {
  version: MBB_TERMS_VERSION,
  title: 'Tiger Striped Material Buy Back — Terms and Conditions',
  updated: '2026-12-24',
  intro: 'These terms apply every time a partner sells leftover roofing material from a Tiger Striped work order back to Tiger Striped. By ticking the box and signing in the Material Buy Back portal, the partner accepts these terms for that buy-back request.',
  sections: [
    { title: '1. What can be sold back', body: 'Only unused roofing material supplied for a Tiger Striped work order and listed on that work order can be sold back under this program. The material must be clean, dry, unopened and in reusable condition. Shingle bundles must be full and unbroken. Rolls of underlayment and ice and water shield must be full rolls with no tears, dirt or water damage. Metal, vents, boots, nails and sealant must be unopened, undamaged and in their original packaging. Tiger Striped may refuse any item that does not meet these conditions.' },
    { title: '2. Price', body: 'Tiger Striped pays 50% of the new material cost shown on the work order for each accepted item. The new material cost is the price per unit on the work order, not a retail or replacement price. Where the work order does not carry a cost for a material, the standard catalogue cost applies. GST at 5% is added to the buy-back price and shown on the payout. The buy-back price is only for accepted quantities and accepted condition.' },
    { title: '3. Colour, brand and quantity', body: 'The partner must record the correct brand, colour and quantity of each item in the portal before drop-off. The colour must be a manufacturer colour offered for the brand selected. The quantity claimed cannot be more than the quantity ordered on the work order, less any quantity already sold back for that work order. Tiger Striped checks the brand, colour and count at the yard. The final accepted quantity is the count accepted by the Tiger Striped receiver.' },
    { title: '4. Partner delivers the material', body: 'The partner must load, transport and drive the material to a Tiger Striped yard listed in the portal. Tiger Striped does not collect material from job sites and does not pay for transport, fuel or time. The partner must bring the buy-back request number and show it at the yard. Drop-off is by appointment walk-in during the yard hours shown in the portal.' },
    { title: '5. Inspection and acceptance', body: 'A Tiger Striped receiver inspects every item at the yard before the drop-off is confirmed. Items that are wet, dirty, opened, damaged, the wrong brand or the wrong colour are not accepted and remain the partner’s property. The partner must take refused items away. Tiger Striped’s count and condition decision at the yard is final.' },
    { title: '6. Payment after drop-off', body: 'No payment is due until the drop-off is confirmed by Tiger Striped. After the receiver confirms the accepted items, Tiger Striped pays the buy-back price plus GST by Stripe transfer to the partner’s Stripe payout account on file. The partner must keep a valid Stripe payout account on file with Tiger Striped; if Stripe cannot complete the transfer, the payout stays pending and Tiger Striped will retry it. The partner is responsible for the accuracy of their Stripe account details.' },
    { title: '7. Ownership', body: 'Ownership of accepted material passes to Tiger Striped when the receiver confirms the drop-off and Tiger Striped records the material in its stock ledger. Until then the material remains the partner’s property and at the partner’s risk. Once accepted, the partner cannot ask for the material back.' },
    { title: '8. Records and books', body: 'Tiger Striped records each accepted buy-back in its stock ledger by material, brand, colour, quantity and unit, and files the request under the work order number. Tiger Striped posts the purchase in its own accounting records. The payout is also posted to the partner’s Tiger Striped partner book when the partner’s plan includes partner books. The partner is responsible for recording the sale in their own tax records and for remitting any GST they collect.' },
    { title: '9. Honest claims', body: 'The partner must not claim material that was not left over from the work order, was not supplied by Tiger Striped, or was taken from another site. False quantities, brands or colours are a breach of these terms. Tiger Striped may correct or reverse the buy-back, recover the overpayment and hold further buy-back requests from that partner until the matter is settled.' },
    { title: '10. No other payment or set-off', body: 'A buy-back payout is separate from job pay and partner earnings. Tiger Striped may set off any amount owed by the partner against a buy-back payout only where the partner agrees in writing or the law allows it. Nothing in these terms makes Tiger Striped the partner’s employer, agent or insurer.' },
    { title: '11. Changes and law', body: 'Tiger Striped may update these terms for future requests. The version accepted by the partner at submission is kept with the request. These terms are governed by the laws of Alberta and the laws of Canada that apply in Alberta.' },
  ],
};

const materialById = (id) => MBB_MATERIALS.find((m) => m.id === id) || null;
const brandOfProduct = (product) => {
  const text = String(product || '').trim();
  const hit = MBB_BRANDS.find((b) => text.toLowerCase().startsWith(b.toLowerCase()));
  return hit || 'IKO';
};

/* The portal can show every material and every brand/colour choice. */
export function buybackCatalog() {
  return {
    rate: MBB_RATE,
    ratePct: 50,
    gstRate: MBB_GST_RATE,
    terms: MBB_TERMS,
    locations: MBB_LOCATIONS,
    brands: MBB_BRANDS,
    colours: MBB_COLOURS,
    materials: MBB_MATERIALS.map((m) => ({ ...m, defaultBrand: brandOfProduct(m.id === 'shingle' ? 'IKO' : m.label), brands: m.brands.slice() })),
  };
}

export function brandForMaterial(materialId, requested, workOrder) {
  const material = materialById(materialId);
  if (!material) return '';
  const asked = String(requested || '').trim();
  if (asked && material.brands.includes(asked)) return asked;
  if (materialId === 'shingle' || materialId === 'starter' || materialId === 'ridgeCap') {
    const fromJob = brandOfProduct(workOrder && workOrder.product);
    if (material.brands.includes(fromJob)) return fromJob;
  }
  return material.brands[0];
}

export function colourAllowed(brand, colour) {
  const list = MBB_COLOURS[brand] || MBB_COLOURS.Generic;
  return list.includes(String(colour || '').trim());
}

export function freshBuyback() {
  return { version: 1, seq: 0, requests: [], stock: [], movements: [], filings: [] };
}

export function buybackOf(doc) {
  return doc && doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
}

/* Work order quantity ordered for a material, from the stored matQty map. */
export function orderedQty(wo, materialId) {
  const held = wo && wo.matQty && typeof wo.matQty === 'object' ? wo.matQty : {};
  const value = Number(held[materialId]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function newCostFor(wo, materialId) {
  const material = materialById(materialId);
  const held = wo && wo.matCost && typeof wo.matCost === 'object' ? wo.matCost[materialId] : null;
  const cost = Number(held);
  if (Number.isFinite(cost) && cost > 0) return round2(cost);
  return material ? round2(material.cost) : 0;
}

/* Build one buy-back request from the partner's portal submission. Every line
   is checked against the real catalogue, the work order and earlier requests. */
export function buildBuybackRequest(buyback, payload, partner, wo, who, now = new Date()) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const woId = String(body.woId || '').trim();
  if (!woId) return { ok: false, status: 400, code: 'wo_required', error: 'Pick the work order the leftover material came from.' };
  if (!wo) return { ok: false, status: 404, code: 'wo_not_found', error: `Work order ${woId} was not found.` };
  if (body.termsAccepted !== true) return { ok: false, status: 400, code: 'terms_required', error: 'Read and accept the Material Buy Back terms and conditions.' };
  const signature = String(body.signature || '').trim().slice(0, 80);
  if (signature.length < 2) return { ok: false, status: 400, code: 'signature_required', error: 'Type your name to sign the terms and conditions.' };
  const location = MBB_LOCATIONS.find((l) => l.id === String(body.locationId || '').trim());
  if (!location) return { ok: false, status: 400, code: 'location_required', error: 'Pick the Tiger Striped yard where you will drop off the material.' };
  if (body.selfDrive !== true) return { ok: false, status: 400, code: 'self_drive_required', error: 'Confirm that you will drive the material to the Tiger Striped yard yourself.' };
  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (!rawLines.length) return { ok: false, status: 400, code: 'lines_required', error: 'Pick at least one leftover material and its quantity.' };
  if (rawLines.length > 40) return { ok: false, status: 400, code: 'too_many_lines', error: 'A buy-back request can have at most 40 material lines.' };

  const earlier = (buyback.requests || []).filter((r) => r && r.woId === woId && r.status !== 'rejected');
  const claimed = new Map();
  for (const req of earlier) {
    for (const line of req.lines || []) {
      const key = String(line.materialId);
      claimed.set(key, (claimed.get(key) || 0) + (Number(line.qty) || 0));
    }
  }

  const seen = new Set();
  const lines = [];
  let totalNewCents = 0;
  let totalBuybackCents = 0;
  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i] && typeof rawLines[i] === 'object' ? rawLines[i] : {};
    const materialId = String(raw.materialId || '').trim();
    const material = materialById(materialId);
    if (!material) return { ok: false, status: 400, code: 'invalid_material', error: `Line ${i + 1}: that material is not on the roofing buy-back list.` };
    if (seen.has(materialId)) return { ok: false, status: 400, code: 'same_material', error: `Line ${i + 1}: ${material.label} is listed twice. Put each material on one line.` };
    seen.add(materialId);
    const qty = Number(raw.qty);
    if (!Number.isFinite(qty) || qty <= 0) return { ok: false, status: 400, code: 'invalid_qty', error: `Line ${i + 1}: type a quantity above zero for ${material.label}.` };
    if (Math.abs(qty - Math.round(qty * 10) / 10) > 1e-9) return { ok: false, status: 400, code: 'invalid_qty', error: `Line ${i + 1}: use no more than one decimal place for ${material.label}.` };
    const ordered = orderedQty(wo, materialId);
    if (ordered !== null && qty > ordered) return { ok: false, status: 400, code: 'qty_over_order', error: `Line ${i + 1}: ${material.label} has only ${ordered} ${material.unit} on work order ${woId}.` };
    const already = claimed.get(materialId) || 0;
    if (ordered !== null && already + qty > ordered) return { ok: false, status: 400, code: 'qty_over_order', error: `Line ${i + 1}: ${material.label} already has ${already} ${material.unit} sold back on work order ${woId}; only ${Math.max(0, ordered - already)} ${material.unit} remain.` };
    const brand = brandForMaterial(materialId, raw.brand, wo);
    if (!brand || !material.brands.includes(brand)) return { ok: false, status: 400, code: 'invalid_brand', error: `Line ${i + 1}: pick a brand offered for ${material.label}.` };
    const colour = String(raw.colour || '').trim().slice(0, 40);
    if (!colour) return { ok: false, status: 400, code: 'colour_required', error: `Line ${i + 1}: pick the colour of ${material.label}.` };
    if (!colourAllowed(brand, colour)) return { ok: false, status: 400, code: 'invalid_colour', error: `Line ${i + 1}: ${colour} is not a ${brand} colour offered for ${material.label}.` };
    const newCost = newCostFor(wo, materialId);
    const lineNewCents = Math.round(cents(newCost) * qty);
    const lineBuyCents = Math.round(lineNewCents * MBB_RATE);
    totalNewCents += lineNewCents;
    totalBuybackCents += lineBuyCents;
    lines.push({
      materialId,
      label: material.label,
      unit: material.unit,
      brand,
      colour,
      qty: Math.round(qty * 10) / 10,
      newCost,
      lineNewCost: round2(lineNewCents / 100),
      rate: MBB_RATE,
      buyback: round2(lineBuyCents / 100),
    });
  }
  if (totalBuybackCents <= 0) return { ok: false, status: 400, code: 'zero_request', error: 'The buy-back value must be above zero.' };
  const buybackValue = round2(totalBuybackCents / 100);
  const gst = round2((totalBuybackCents * MBB_GST_RATE) / 100);
  const payout = round2((totalBuybackCents + cents(gst)) / 100);
  const nextSeq = (Number(buyback.seq) || 0) + 1;
  const id = `MBB-${String(nextSeq).padStart(4, '0')}`;
  const at = now.toISOString();
  const request = {
    id,
    createdAt: at,
    createdBy: String(who?.email || '').toLowerCase(),
    partnerId: String(partner.id),
    partnerCompany: String(partner.company || partner.name || partner.id),
    partnerEmail: String(partner.email || '').toLowerCase(),
    woId,
    woAddress: [wo.address, wo.city].filter(Boolean).join(', '),
    woProduct: String(wo.product || ''),
    status: 'submitted',
    lines,
    totalNewCost: round2(totalNewCents / 100),
    buybackValue,
    gst,
    totalPayout: payout,
    rate: MBB_RATE,
    gstRate: MBB_GST_RATE,
    locationId: location.id,
    locationName: location.name,
    locationAddress: location.address,
    selfDrive: true,
    terms: { version: MBB_TERMS_VERSION, title: MBB_TERMS.title, acceptedAt: at, signature, acceptedBy: String(who?.email || '').toLowerCase() },
    payout: { status: 'unpaid', provider: 'stripe', amount: payout, transferId: '', paidAt: '', error: '', attempts: 0 },
    accounting: { partnerEntryId: '', partnerSettlementEntryId: '', officeEntryId: '', officeSettlementEntryId: '', partnerBook: false },
    filingId: '',
    stockFiled: false,
    droppedOffAt: '',
    receivedBy: '',
  };
  return { ok: true, request, seq: nextSeq };
}

/* Add a request's lines to Tiger Striped stock and the movement ledger. Returns
   the movement rows and the updated stock balance rows. */
export function stockIn(buyback, request, now = new Date()) {
  const at = now.toISOString();
  const stock = Array.isArray(buyback.stock) ? buyback.stock : [];
  const movements = [];
  for (const line of request.lines || []) {
    const key = `${line.materialId}|${line.brand}|${line.colour}`;
    let row = stock.find((s) => s && s.key === key);
    if (!row) {
      row = {
        key,
        materialId: line.materialId,
        label: line.label,
        brand: line.brand,
        colour: line.colour,
        unit: line.unit,
        qtyOnHand: 0,
        newCost: line.newCost,
        buybackUnitCost: round2(line.newCost * MBB_RATE),
        lastAt: at,
      };
      stock.push(row);
    }
    row.qtyOnHand = Math.round(((Number(row.qtyOnHand) || 0) + Number(line.qty)) * 10) / 10;
    row.newCost = line.newCost;
    row.buybackUnitCost = round2(line.newCost * MBB_RATE);
    row.lastAt = at;
    movements.push({
      id: `MVM-${String((buyback.movements || []).length + movements.length + 1).padStart(5, '0')}`,
      at,
      type: 'in',
      requestId: request.id,
      woId: request.woId,
      partnerId: request.partnerId,
      partnerCompany: request.partnerCompany,
      materialId: line.materialId,
      label: line.label,
      brand: line.brand,
      colour: line.colour,
      unit: line.unit,
      qty: line.qty,
      newCost: line.newCost,
      buybackUnitCost: round2(line.newCost * MBB_RATE),
      lineBuyback: line.buyback,
      qtyAfter: row.qtyOnHand,
    });
  }
  return { stock, movements };
}

export function stockSummary(stock) {
  const rows = (Array.isArray(stock) ? stock : []).filter((s) => s && (Number(s.qtyOnHand) || 0) > 0).map((s) => ({
    ...s,
    valueNew: round2((Number(s.qtyOnHand) || 0) * (Number(s.newCost) || 0)),
    valueBuyback: round2((Number(s.qtyOnHand) || 0) * (Number(s.buybackUnitCost) || 0)),
  }));
  return {
    rows,
    lines: rows.length,
    qtyTotal: round2(rows.reduce((n, r) => n + (Number(r.qtyOnHand) || 0), 0)),
    valueNew: round2(rows.reduce((n, r) => n + r.valueNew, 0)),
    valueBuyback: round2(rows.reduce((n, r) => n + r.valueBuyback, 0)),
  };
}

/* A buy-back filing from the office side, and the partner-facing summary. */
export function publicBuybackRequest(request) {
  if (!request) return null;
  return {
    id: request.id,
    createdAt: request.createdAt,
    partnerId: request.partnerId,
    partnerCompany: request.partnerCompany,
    partnerEmail: request.partnerEmail,
    woId: request.woId,
    woAddress: request.woAddress,
    status: request.status,
    lines: request.lines,
    totalNewCost: request.totalNewCost,
    buybackValue: request.buybackValue,
    gst: request.gst,
    totalPayout: request.totalPayout,
    locationId: request.locationId,
    locationName: request.locationName,
    locationAddress: request.locationAddress,
    selfDrive: request.selfDrive,
    terms: request.terms,
    payout: request.payout,
    accounting: request.accounting,
    filingId: request.filingId,
    stockFiled: request.stockFiled,
    droppedOffAt: request.droppedOffAt,
    receivedBy: request.receivedBy,
  };
}
