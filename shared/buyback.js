// Material Buy Back: partners sell leftover roofing materials from a finished
// work order back to Tiger Striped at 50% of the new material cost. The partner
// attaches condition photos, lists materials/brands/colours and confirms the
// load fits the truck box and is legal. Tiger Striped accepts or declines.
// Only an accepted request goes on: the partner pays the same-city $105 ($100 +
// $5 GST) delivery fee before the driver takes the material, the office confirms
// drop-off, and Stripe pays the partner 50% of the accepted material value plus
// GST. Stock ledger, filing register, partner books and office accounting all
// record the same transaction.

export const MBB_RATE = 0.5;
export const MBB_GST_RATE = 0.05;
export const MBB_TERMS_VERSION = 'MBB-2026-12-31-v2';

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const cents = (value) => Math.round((Number(value) || 0) * 100);

/* Approximate shipping weights (lb per unit). Used only to check the load is
   inside the truck payload the partner enters; the receiver weighs the material
   at the yard. */
export const MBB_MATERIALS = [
  { id: 'shingle', label: 'Architectural shingle bundles', unit: 'bundle', cost: 42.5, weightLb: 68, category: 'cover', brands: ['IKO', 'CertainTeed', 'Malarkey', 'GAF', 'BP', 'Owens Corning'] },
  { id: 'starter', label: 'Starter strip', unit: 'bundle (105 LF)', cost: 44, weightLb: 62, category: 'cover', brands: ['IKO', 'CertainTeed', 'GAF', 'Owens Corning'] },
  { id: 'ridgeCap', label: 'Hip & ridge cap', unit: 'bundle (25 LF)', cost: 48, weightLb: 42, category: 'cover', brands: ['IKO', 'CertainTeed', 'GAF', 'Owens Corning'] },
  { id: 'underlayment', label: 'Synthetic underlayment', unit: 'roll (10 squares)', cost: 118, weightLb: 24, category: 'weather', brands: ['Titanium', 'Grace', 'Generic'] },
  { id: 'iceWater', label: 'Ice & water shield', unit: 'roll (200 sq ft)', cost: 125, weightLb: 58, category: 'weather', brands: ['Grace', 'IKO', 'Generic'] },
  { id: 'drip', label: 'Drip edge', unit: '10 ft piece', cost: 18.5, weightLb: 6, category: 'metal', brands: ['CertainTeed', 'IKO', 'Metal'] },
  { id: 'valleyMetal', label: 'Valley metal (W-valley)', unit: '10 ft length', cost: 39, weightLb: 11, category: 'metal', brands: ['IKO', 'CertainTeed', 'Metal'] },
  { id: 'stepFlashing', label: 'Step flashing / wall flashing', unit: '10 ft length', cost: 26, weightLb: 5, category: 'metal', brands: ['IKO', 'CertainTeed', 'Metal'] },
  { id: 'ridgeVent', label: 'Ridge vent', unit: '4 ft section', cost: 27, weightLb: 7, category: 'vents', brands: ['CertainTeed', 'Generic'] },
  { id: 'nails', label: 'Roofing nails', unit: 'box (7,200)', cost: 89, weightLb: 58, category: 'fasteners', brands: ['IKO', 'Generic'] },
  { id: 'capNails', label: 'Cap nails (underlayment)', unit: 'box (3,100)', cost: 32, weightLb: 24, category: 'fasteners', brands: ['Titanium', 'Generic'] },
  { id: 'pipeBoots', label: 'Pipe boots', unit: 'each', cost: 22, weightLb: 2, category: 'vents', brands: ['Lead', 'Generic'] },
  { id: 'staticVent', label: 'Static roof vent', unit: 'each', cost: 34, weightLb: 8, category: 'vents', brands: ['Generic', 'Metal'] },
  { id: 'gooseneckVent', label: 'Gooseneck roof vent', unit: 'each', cost: 68, weightLb: 12, category: 'vents', brands: ['Generic', 'Metal'] },
  { id: 'plumbingFlashing3', label: '3 in plumbing flashing', unit: 'each', cost: 18, weightLb: 1.5, category: 'vents', brands: ['Generic', 'Lead'] },
  { id: 'plumbingFlashing4', label: '4 in plumbing flashing', unit: 'each', cost: 22, weightLb: 2, category: 'vents', brands: ['Generic', 'Lead'] },
  { id: 'sealant', label: 'Roofing sealant', unit: 'tube', cost: 14, weightLb: 2, category: 'fasteners', brands: ['IKO', 'Generic'] },
];

export const MBB_BRANDS = ['IKO', 'CertainTeed', 'Malarkey', 'GAF', 'BP', 'Owens Corning', 'Titanium', 'Grace', 'Metal', 'Lead', 'Generic'];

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
  { id: 'calgary-yard', name: 'Tiger Striped Calgary yard', address: 'Bay 4, 4720 14 Street NE, Calgary, AB', city: 'Calgary', hours: 'Mon–Sat, 7:00 am – 5:00 pm' },
  { id: 'edmonton-yard', name: 'Tiger Striped Edmonton yard', address: '11520 184 Street NW, Edmonton, AB', city: 'Edmonton', hours: 'Mon–Sat, 7:00 am – 5:00 pm' },
  { id: 'red-deer-yard', name: 'Tiger Striped Red Deer yard', address: '7719 50 Avenue, Red Deer, AB', city: 'Red Deer', hours: 'Mon–Fri, 7:30 am – 4:30 pm' },
];

/* Same-city flat Tool Delivery option: buyer and seller must be in the same
   city. Flat rate $100 + 5% GST ($5) = $105. The partner pays it only if Tiger
   Striped accepts the material and the driver makes the delivery. Tiger Striped
   keeps $20 and the driver gets $80 only then. If declined, no fee, no driver
   and no payout. */
export const MBB_DELIVERY_FLAT = { base: 100, gstRate: 0.05, gst: 5, total: 105, tigerStripedKeeps: 20, driverGets: 80 };
const deliveryCity = (value) => String(value || '').trim().toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
export function buybackSameCity(a, b) {
  const x = deliveryCity(a);
  const y = deliveryCity(b);
  return Boolean(x && y && x === y);
}

/* Pickup truck load rules the partner confirms, with sources. Kept short and
   practical: Alberta Vehicle Equipment Regulation ss. 16, 65 and 66, the federal
   safety standard for GVWR/GAWR labels, Alberta commercial vehicle rules, and
   NSC Standard 10 for heavier commercial pickups. */
export const MBB_TRUCK_LAW = {
  title: 'Pickup truck load rules (Alberta)',
  updated: '2026-12-31',
  summary: 'The load must fit inside the truck box, stay within the truck GVWR, axle and tire ratings, and be tied down so it cannot shift, slide, blow or fall off. Loads sticking out 1.5 m or more past the rear need a 300 mm red/orange flag by day or a red lamp at night. The vehicle plus load cannot be wider than 2.6 m without a permit.',
  checks: [
    'Fit: the material fits inside the truck box and the tailgate closes.',
    'Weight: cargo plus passengers stays within the payload, GVWR, GAWR and tire ratings on the door label.',
    'Secured: straps, tie-downs or containment stop the load from shifting, sliding, blowing or falling off (Vehicle Equipment Regulation s. 65).',
    'Width: truck plus load is 2.6 m wide or less (Vehicle Equipment Regulation s. 66).',
    'Overhang: if the load sticks out 1.5 m or more beyond the rear, a red or orange flag at least 300 mm square is attached by day, or a red lamp at night (Vehicle Equipment Regulation s. 16).',
    'Heavier commercial pickups: a truck registered or operating over 4,500 kg follows NSC Standard 10 securement rules.',
  ],
  sources: [
    { label: 'Alberta Vehicle Equipment Regulation (s. 16, 65, 66)', url: 'https://kings-printer.alberta.ca/documents/Regs/2009_122.pdf' },
    { label: 'Alberta Commercial Vehicle Safety Regulation (s. 17)', url: 'https://kings-printer.alberta.ca/documents/Regs/2009_121.pdf' },
    { label: 'Canada Motor Vehicle Safety Regulations s. 6 (GVWR/GAWR label)', url: 'https://laws-lois.justice.gc.ca/eng/regulations/C.R.C.,_c._1038/section-6.html' },
    { label: 'Alberta Commercial Vehicle Dimension and Weight Regulation', url: 'https://kings-printer.alberta.ca/documents/Regs/2002_315.pdf' },
    { label: 'CCMTA NSC Standard 10 cargo securement', url: 'https://www.ccmta.ca/web/default/files/PDF/NSC_Standard_10-_June_2013.pdf' },
  ],
};

/* Written terms and conditions for the Material Buy Back program. */
export const MBB_TERMS = {
  version: MBB_TERMS_VERSION,
  title: 'Tiger Striped Material Buy Back — Terms and Conditions',
  updated: '2026-12-31',
  intro: 'These terms apply every time a partner sells leftover roofing material from a Tiger Striped work order back to Tiger Striped. By ticking the box and signing in the Material Buy Back portal, the partner accepts these terms for that buy-back request.',
  sections: [
    { title: '1. What can be sold back', body: 'Only unused roofing material supplied for a Tiger Striped work order and listed on that work order can be sold back under this program. The material must be clean, dry, unopened and in reusable condition. Shingle bundles must be full and unbroken. Rolls of underlayment and ice and water shield must be full rolls with no tears, dirt or water damage. Metal, vents, boots, nails and sealant must be unopened, undamaged and in their original packaging. Tiger Striped may refuse any item that does not meet these conditions.' },
    { title: '2. Condition photos, notes and load check', body: 'The partner must attach condition photos of the material and may add notes. The partner must also confirm the load fits inside the truck box, is within the truck payload, GVWR, axle and tire ratings, is tied down so it cannot shift or fall off, and follows Alberta pickup load rules including the 2.6 m width limit and the 300 mm red or orange flag or red lamp when the load projects 1.5 m or more beyond the rear. Tiger Striped may decline a request that is not safe or legal to carry.' },
    { title: '3. Price', body: 'Tiger Striped pays 50% of the new material cost shown on the work order for each accepted item. The new material cost is the price per unit on the work order, not a retail or replacement price. Where the work order does not carry a cost for a material, the standard catalogue cost applies. GST at 5% is added to the buy-back price and shown on the payout. The buy-back price is only for accepted quantities and accepted condition. Tiger Striped may accept fewer units than requested or decline the request.' },
    { title: '4. Colour, brand and quantity', body: 'The partner must record the correct brand, colour and quantity of each item in the portal before drop-off. The colour must be a manufacturer colour offered for the brand selected. The quantity claimed cannot be more than the quantity ordered on the work order, less any quantity already sold back for that work order. Tiger Striped checks the brand, colour and count at the yard. The final accepted quantity is the count accepted by the Tiger Striped receiver and the office review.' },
    { title: '5. Office accepts or declines; delivery fee paid by partner only if accepted', body: 'Tiger Striped reviews the request and photos and either accepts or declines the material. The partner pays nothing if Tiger Striped declines. If Tiger Striped accepts and the partner chose the same-city Tool Delivery Driver option, the partner pays Tiger Striped the flat delivery fee of $100 plus GST at 5% ($5) = $105 before the driver takes the material. Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts the material and the driver makes the delivery. If Tiger Striped declines the request, there is no fee, no driver and no payout. Tool Delivery is available only when the work order city and the selected yard city are the same. The partner must not ask Tiger Striped to pay this fee. For self-drive, there is no delivery fee and the partner must load, transport and drive the material to the selected Tiger Striped yard. For self-drive, Tiger Striped does not collect material from job sites and does not pay for fuel or time. The partner must bring the buy-back request number and show it at the yard. Drop-off is by appointment walk-in during the yard hours shown in the portal.' },
    { title: '6. Driver takes the material only when the load fits and is legal', body: 'A Tool Delivery driver takes the material only if it fits safely inside the truck box and the load is legal under the load check. The driver may refuse a load that is over width, over payload, unsecured, needs a warning flag that is not attached, or cannot be carried safely. The partner must fix the load or arrange another delivery at the partner’s cost.' },
    { title: '7. Inspection and acceptance at the yard', body: 'A Tiger Striped receiver inspects every item at the yard before the drop-off is confirmed. Items that are wet, dirty, opened, damaged, the wrong brand or the wrong colour are not accepted and remain the partner’s property. The partner must take refused items away. Tiger Striped’s count and condition decision at the yard is final.' },
    { title: '8. Payment after drop-off', body: 'No buy-back payment is due until the drop-off is confirmed by Tiger Striped. After the receiver confirms the accepted items, Tiger Striped pays 50% of the accepted material value plus GST by Stripe transfer to the partner’s Stripe payout account on file. The partner must keep a valid Stripe payout account on file with Tiger Striped; if Stripe cannot complete the transfer, the payout stays pending and Tiger Striped will retry it. The partner is responsible for the accuracy of their Stripe account details.' },
    { title: '9. Invoices and receipts', body: 'The partner may send Tiger Striped an invoice for finished work and for accepted material buy backs through the partner page. The partner may also send receipts for payments received. Tiger Striped files the PDF, emails it to the administrators at gutterwatermouse@gmail.com and shows it in the on-site owner notifications.' },
    { title: '10. Ownership', body: 'Ownership of accepted material passes to Tiger Striped when the receiver confirms the drop-off and Tiger Striped records the material in its stock ledger. Until then the material remains the partner’s property and at the partner’s risk. Once accepted, the partner cannot ask for the material back.' },
    { title: '11. Records and books', body: 'Tiger Striped records each accepted buy-back in its stock ledger by material, brand, colour, quantity and unit, and files the request under the work order number. Tiger Striped posts the purchase in its own accounting records. The payout is also posted to the partner’s Tiger Striped partner book when the partner’s plan includes partner books. The partner is responsible for recording the sale in their own tax records and for remitting any GST they collect.' },
    { title: '12. Honest claims', body: 'The partner must not claim material that was not left over from the work order, was not supplied by Tiger Striped, or was taken from another site. False quantities, brands or colours are a breach of these terms. Tiger Striped may correct or reverse the buy-back, recover the overpayment and hold further buy-back requests from that partner until the matter is settled.' },
    { title: '13. No other payment or set-off', body: 'A buy-back payout is separate from job pay and partner earnings. Tiger Striped may set off any amount owed by the partner against a buy-back payout only where the partner agrees in writing or the law allows it. The accepted delivery fee is a separate charge the partner pays Tiger Striped. Nothing in these terms makes Tiger Striped the partner’s employer, agent or insurer.' },
    { title: '14. Changes and law', body: 'Tiger Striped may update these terms for future requests. The version accepted by the partner at submission is kept with the request. These terms are governed by the laws of Alberta and the laws of Canada that apply in Alberta.' },
  ],
};

const materialById = (id) => MBB_MATERIALS.find((m) => m.id === id) || null;
const brandOfProduct = (product) => {
  const text = String(product || '').trim();
  const hit = MBB_BRANDS.find((b) => text.toLowerCase().startsWith(b.toLowerCase()));
  return hit || 'IKO';
};

export function buybackCatalog() {
  return {
    rate: MBB_RATE,
    ratePct: 50,
    gstRate: MBB_GST_RATE,
    terms: MBB_TERMS,
    locations: MBB_LOCATIONS,
    deliveryFlat: MBB_DELIVERY_FLAT,
    truckLaw: MBB_TRUCK_LAW,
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
  return { version: 2, seq: 0, requests: [], stock: [], movements: [], filings: [], documents: [], docSeq: 0 };
}

export function buybackOf(doc) {
  return doc && doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
}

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

export function weightFor(materialId) {
  const material = materialById(materialId);
  return material ? Number(material.weightLb) || 0 : 0;
}

/* Build one buy-back request from the partner's portal submission. Every line
   is checked against the real catalogue, the work order and earlier requests.
   Photos, notes and the truck box / legal load check are required before the
   request is sent for office review. */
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
  const deliveryMethod = String(body.deliveryMethod || '').trim() === 'tool_delivery' ? 'tool_delivery' : 'self_drive';
  if (deliveryMethod === 'tool_delivery') {
    if (!buybackSameCity(wo.city, location.city)) {
      return { ok: false, status: 400, code: 'delivery_city_mismatch', error: `Tool Delivery Driver is available only when the work order city (${String(wo.city || 'not set')}) matches the yard city (${location.city || 'not set'}). Pick a yard in the job city or drive the material yourself.` };
    }
  } else if (body.selfDrive !== true) {
    return { ok: false, status: 400, code: 'self_drive_required', error: 'Confirm that you will drive the material to the Tiger Striped yard yourself, or choose the same-city Tool Delivery Driver option.' };
  }
  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (!rawLines.length) return { ok: false, status: 400, code: 'lines_required', error: 'Pick at least one leftover material and its quantity.' };
  if (rawLines.length > 40) return { ok: false, status: 400, code: 'too_many_lines', error: 'A buy-back request can have at most 40 material lines.' };
  const rawPhotos = Array.isArray(body.photos) ? body.photos : [];
  const photos = rawPhotos
    .map((p) => {
      if (typeof p === 'string') return p.trim();
      return p && typeof p === 'object' ? String(p.url || p.dataUrl || p.src || '').trim() : '';
    })
    .filter((p) => /^(\/api\/photo\/p-[a-f0-9]{24}\.(png|jpg|webp|gif)|data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)$/i.test(p))
    .slice(0, 8);
  if (!photos.length) return { ok: false, status: 400, code: 'photos_required', error: 'Attach at least one condition photo of the material.' };
  const notes = String(body.notes || '').trim().slice(0, 1000);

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
  let estimatedWeightLb = 0;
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
    estimatedWeightLb += (Number(material.weightLb) || 0) * qty;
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
  estimatedWeightLb = Math.round(estimatedWeightLb);
  const rawLoad = body.load && typeof body.load === 'object' ? body.load : {};
  if (rawLoad.fitsBox !== true) return { ok: false, status: 400, code: 'box_fit_required', error: 'Confirm the material fits inside the truck box with the tailgate closed.' };
  const boxLengthFt = Number(rawLoad.boxLengthFt);
  const loadLengthFt = Number(rawLoad.loadLengthFt);
  if (!Number.isFinite(boxLengthFt) || boxLengthFt <= 0 || boxLengthFt > 12) return { ok: false, status: 400, code: 'box_length_required', error: 'Type your truck box length in feet (between 1 and 12).' };
  if (!Number.isFinite(loadLengthFt) || loadLengthFt <= 0 || loadLengthFt > 24) return { ok: false, status: 400, code: 'load_length_required', error: 'Type the longest material length in feet (between 1 and 24).' };
  if (loadLengthFt > boxLengthFt) return { ok: false, status: 400, code: 'load_longer_than_box', error: `The longest material (${loadLengthFt} ft) is longer than the truck box (${boxLengthFt} ft). It does not fit in the box.` };
  const widthM = Number(rawLoad.widthM);
  if (!Number.isFinite(widthM) || widthM <= 0) return { ok: false, status: 400, code: 'width_required', error: 'Type the truck plus load width in metres.' };
  if (widthM > 2.6) return { ok: false, status: 400, code: 'over_width', error: 'The truck plus load cannot be wider than 2.6 m without a permit under Alberta Vehicle Equipment Regulation s. 66.' };
  const overhangM = Number(rawLoad.overhangM);
  const overhang = Number.isFinite(overhangM) && overhangM > 0 ? overhangM : 0;
  if (overhang > 4) return { ok: false, status: 400, code: 'overhang_too_long', error: 'Type how far the load sticks out past the rear, up to 4 m.' };
  if (overhang >= 1.5 && rawLoad.flagAttached !== true) return { ok: false, status: 400, code: 'overhang_flag_required', error: 'A load that sticks out 1.5 m or more past the rear needs a red or orange flag at least 300 mm square by day, or a red lamp at night. Attach it and confirm.' };
  const capacityLb = Number(rawLoad.capacityLb);
  if (!Number.isFinite(capacityLb) || capacityLb <= 0) return { ok: false, status: 400, code: 'capacity_required', error: 'Type your truck payload capacity in pounds from the door label.' };
  if (capacityLb < estimatedWeightLb) return { ok: false, status: 400, code: 'over_payload', error: `This load is about ${estimatedWeightLb} lb but your truck payload is ${Math.round(capacityLb)} lb. It is not legal to carry it in one load.` };
  if (rawLoad.legalWeight !== true) return { ok: false, status: 400, code: 'legal_weight_required', error: 'Confirm the load is within the truck GVWR, axle ratings and tire ratings.' };
  if (rawLoad.secured !== true) return { ok: false, status: 400, code: 'secured_required', error: 'Confirm the load is tied down so it cannot shift, slide, blow or fall off.' };
  const load = {
    fitsBox: true,
    boxLengthFt: round2(boxLengthFt),
    loadLengthFt: round2(loadLengthFt),
    widthM: round2(widthM),
    overhangM: round2(overhang),
    flagAttached: rawLoad.flagAttached === true,
    estimatedWeightLb,
    capacityLb: Math.round(capacityLb),
    legalWeight: true,
    secured: true,
    notes: String(rawLoad.notes || '').trim().slice(0, 300),
  };

  const buybackValue = round2(totalBuybackCents / 100);
  const gst = round2((totalBuybackCents * MBB_GST_RATE) / 100);
  const payout = round2((totalBuybackCents + cents(gst)) / 100);
  const nextSeq = (Number(buyback.seq) || 0) + 1;
  const id = `MBB-${String(nextSeq).padStart(4, '0')}`;
  const at = now.toISOString();
  const feeDue = deliveryMethod === 'tool_delivery';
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
    photos,
    notes,
    load,
    locationId: location.id,
    locationName: location.name,
    locationAddress: location.address,
    locationCity: location.city,
    deliveryMethod,
    delivery: deliveryMethod === 'tool_delivery'
      ? { method: 'tool_delivery', label: 'Tool Delivery Driver', sameCity: true, payer: 'partner', feeDueOnAcceptance: true, pickupCity: String(wo.city || ''), dropoffCity: location.city, flat: MBB_DELIVERY_FLAT.base, gstRate: MBB_DELIVERY_FLAT.gstRate, gst: MBB_DELIVERY_FLAT.gst, total: MBB_DELIVERY_FLAT.total, tigerStripedKeeps: MBB_DELIVERY_FLAT.tigerStripedKeeps, driverGets: MBB_DELIVERY_FLAT.driverGets, requestId: '' }
      : { method: 'self_drive', label: 'Partner drives to yard', sameCity: false, payer: 'partner', feeDueOnAcceptance: false, flat: 0, gstRate: 0, gst: 0, total: 0, tigerStripedKeeps: 0, driverGets: 0, requestId: '' },
    deliveryFee: feeDue
      ? { status: 'due_on_acceptance', payer: 'partner', base: MBB_DELIVERY_FLAT.base, gst: MBB_DELIVERY_FLAT.gst, total: MBB_DELIVERY_FLAT.total, tigerStripedKeeps: MBB_DELIVERY_FLAT.tigerStripedKeeps, driverGets: MBB_DELIVERY_FLAT.driverGets, paidAt: '', method: '', ref: '', sessionId: '' }
      : { status: 'not_applicable', payer: 'partner', base: 0, gst: 0, total: 0, tigerStripedKeeps: 0, driverGets: 0, paidAt: '', method: '', ref: '', sessionId: '' },
    selfDrive: deliveryMethod === 'self_drive',
    terms: { version: MBB_TERMS_VERSION, title: MBB_TERMS.title, acceptedAt: at, signature, acceptedBy: String(who?.email || '').toLowerCase() },
    review: { decision: 'pending', note: '', by: '', at: '' },
    payout: { status: 'unpaid', provider: 'stripe', amount: payout, transferId: '', paidAt: '', error: '', attempts: 0 },
    accounting: { partnerEntryId: '', partnerSettlementEntryId: '', officeEntryId: '', officeSettlementEntryId: '', partnerBook: false },
    filingId: '',
    stockFiled: false,
    droppedOffAt: '',
    receivedBy: '',
  };
  return { ok: true, request, seq: nextSeq };
}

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
    photos: request.photos || [],
    notes: request.notes || '',
    load: request.load || null,
    locationId: request.locationId,
    locationName: request.locationName,
    locationAddress: request.locationAddress,
    locationCity: request.locationCity || '',
    deliveryMethod: request.deliveryMethod || (request.selfDrive === false ? 'tool_delivery' : 'self_drive'),
    delivery: request.delivery || null,
    deliveryFee: request.deliveryFee || null,
    selfDrive: request.selfDrive,
    terms: request.terms,
    review: request.review || null,
    payout: request.payout,
    accounting: request.accounting,
    filingId: request.filingId,
    stockFiled: request.stockFiled,
    droppedOffAt: request.droppedOffAt,
    receivedBy: request.receivedBy,
  };
}
