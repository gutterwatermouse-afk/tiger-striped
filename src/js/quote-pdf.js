  // files/js/quote-pdf.js
  var PAGE_W = 612;
  var M = 54;
  var RIGHT = PAGE_W - M;
  var SPECIAL = {
    "\u2014": "-",
    "\u2013": "-",
    "\xB7": "-",
    "\u2022": "-",
    "\u2019": "'",
    "\u2018": "'",
    "\u201C": '"',
    "\u201D": '"',
    "\u2026": "...",
    "\xD7": "x",
    "\u2192": "->",
    "\u2265": ">=",
    "\u2264": "<=",
    "\xBD": "1/2",
    "\xBC": "1/4"
  };
  var clean2 = (value) => String(value ?? "").replace(/[—–·•’‘“”…×→≥≤½¼]/g, (c) => SPECIAL[c] || "").replace(/[^\x20-\x7E]/g, "");
  var pdfText = (value) => clean2(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  /* Real advance widths from the bundled PDF fonts, so right-aligned amounts and wrapped
     lines land where the printed glyphs really end. Falls back to the old estimate if a
     font table is not loaded (for example in a partial test page). */
  var textWidth = (value, size, bold = false, font = null) => {
    const str = clean2(value);
    const face = typeof PDF_FONTS !== "undefined" ? PDF_FONTS[font || (bold ? "F2" : "F1")] : null;
    if (!face || !Array.isArray(face.widths)) return str.length * size * (bold ? 0.56 : 0.5);
    let units = 0;
    for (let i = 0; i < str.length; i += 1) {
      const code = str.charCodeAt(i);
      if (code >= 32 && code <= 126) units += face.widths[code - 32] || 0;
    }
    return units * size / 1000;
  };
  var wrap = (value, size, maxWidth, bold = false) => {
    const words = clean2(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line2 = "";
    for (const word of words) {
      const next = line2 ? `${line2} ${word}` : word;
      if (line2 && textWidth(next, size, bold) > maxWidth) {
        lines.push(line2);
        line2 = word;
      } else {
        line2 = next;
      }
    }
    if (line2) lines.push(line2);
    return lines;
  };
  /* Photos the office took on the job, plus the Mapillary fallback: Im1 is the front of the
     house, Im2 the roof from above. Both are JPEGs, so the sheet never re-encodes a pixel. */
  var pdfPhotoObject = (dataUrl, name, caption) => {
    const parsed = photoJpegBytes(dataUrl);
    if (!parsed) return null;
    return { ...parsed, name, caption };
  };
  var pdfSheetPhotos = (doc = {}) => {
    const site = doc.sitePhotos || {};
    const list = [];
    const street = pdfPhotoObject(sitePhotoData(site, "street"), "Im1", "Street front");
    if (street) list.push(street);
    const top = pdfPhotoObject(sitePhotoData(site, "top"), "Im2", "Overhead satellite view of the house");
    if (top) list.push(top);
    /* The roof blueprint with dimensions and the 3D roof drawing come from the same
       measured outline the takeoff used, so every quote and work order carries the
       same three pictures of the roof: satellite view, blueprint and 3D drawing. */
    const planDoc = doc.roofPlan && Array.isArray(doc.roofPlan.ring) && doc.roofPlan.ring.length >= 3
      ? doc.roofPlan
      : (typeof roofDrawPlanFromSite === "function" ? roofDrawPlanFromSite(site) : null);
    if (planDoc && typeof roofDrawImages === "function") {
      try {
        const draw = roofDrawImages(planDoc);
        const pitch = Number(planDoc.pitch) || 6;
        const bp = draw && draw.plan ? pdfPhotoObject(draw.plan.data, "Im3", `Roof blueprint \u00B7 ${pitch}/12 pitch \u00B7 every side dimensioned in feet and inches`) : null;
        if (bp) list.push(bp);
        const three = draw && draw.roof3d ? pdfPhotoObject(draw.roof3d.data, "Im4", `3D roof drawing \u00B7 ${pitch}/12 pitch \u00B7 drawn from the measured outline`) : null;
        if (three) list.push(three);
      } catch (err) {
        console.warn("The roof drawings could not be painted for this sheet", err);
      }
    }
    return list;
  };
  /* One picture at a chosen width with its caption under it, used for the satellite
     view, the blueprint and the 3D drawing alike. */
  var pdfSheetPhotoBlock = (photo, { x = 54, top = 700, width = 250 } = {}) => {
    if (!photo || !photo.bytes || !photo.bytes.length) return { ops: [], bottom: top };
    const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
    const w = Math.max(70, Number(width) || 250);
    const h = Math.min(380, Math.max(60, Math.round(w * ratio)));
    const left = Number(x).toFixed(1);
    const bottom = Number(top) - h;
    const ops = [`q ${w} 0 0 ${h} ${left} ${bottom.toFixed(1)} cm /${photo.name || "Im2"} Do Q`];
    const caps = wrap(photo.caption || "Roof picture", 7.5, w).slice(0, 2);
    caps.forEach((row, i) => {
      ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${left} ${(bottom - 10 - i * 9).toFixed(1)} Tm (${pdfText(row)}) Tj ET`);
    });
    return { ops, bottom: bottom - 10 - caps.length * 9 };
  };
  var pdfTopPhotoBlock = (photo, { x = 54, top = 700, width = 250 } = {}) => {
    if (!photo || !photo.bytes) return { ops: [], bottom: top };
    const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
    const h = Math.min(280, Math.max(70, Math.round(width * ratio)));
    const left = Number(x).toFixed(1);
    const ops = [`q ${width} 0 0 ${h} ${left} ${(Number(top) - h).toFixed(1)} cm /Im2 Do Q`];
    wrap(photo.caption || "Top view", 7.5, width).slice(0, 1).forEach((row) => {
      ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${left} ${(Number(top) - h - 10).toFixed(1)} Tm (${pdfText(row)}) Tj ET`);
    });
    return { ops, bottom: Number(top) - h - 10 };
  };
  /* The QR code is drawn as filled squares, not pasted as a picture, so it stays
     sharp at any print size and adds almost nothing to the file. */
  var pdfQrOps = (text, { x = 54, y = 78, size = 84 } = {}) => {
    const m = qrMatrix(text);
    if (!m) return "";
    const quiet = 2;
    const total = m.size + quiet * 2;
    const cell = size / total;
    let ops = `q 1 1 1 rg ${Number(x).toFixed(1)} ${Number(y).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)} re f Q\n`;
    ops += "0 0 0 rg\n";
    for (let row = 0; row < m.size; row += 1) {
      for (let col = 0; col < m.size; col += 1) {
        if (!m.dark(row, col)) continue;
        const px = Number(x) + (col + quiet) * cell;
        const py = Number(y) + (total - row - quiet - 1) * cell;
        ops += `${px.toFixed(2)} ${py.toFixed(2)} ${cell.toFixed(2)} ${cell.toFixed(2)} re f\n`;
      }
    }
    ops += "1 1 1 rg\n";
    return ops;
  };
  var pdfFontBytes = (font) => {
    if (font._bytes) return font._bytes;
    const raw = atob(font.data);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    font._bytes = bytes;
    return bytes;
  };
  /* A JPEG goes into the sheet as it comes off the wire: /DCTDecode means the PDF reader
     decodes it itself, so nothing here has to re-encode a picture. The TrueType fonts are
     embedded in the file, so text stays sharp and the same on every phone, laptop and
     printer instead of being swapped for a viewer's own substitute. */
  var pdfBytesFromPages = (pages, images = [], meta = {}) => {
    const list2 = (Array.isArray(pages) && pages.length ? pages : [""]).map(String);
    const enc = new TextEncoder();
    const chunks = [];
    const offsets = {};
    let size = 0;
    const put = (data) => {
      const bytes = typeof data === "string" ? enc.encode(data) : data;
      chunks.push(bytes);
      size += bytes.length;
    };
    const openObj = (id) => {
      offsets[id] = size;
      put(`${id} 0 obj\n`);
    };
    const closeObj = () => put("\nendobj\n");
    const fontKeys = ["F1", "F2", "F3", "F4"];
    const fontTable = typeof PDF_FONTS !== "undefined" ? PDF_FONTS : {};
    const pageBase = 16;
    const imageId = (i) => pageBase + list2.length * 2 + i;
    const xobjects = images.map((img, i) => `/${img.name || `Im${i + 1}`} ${imageId(i)} 0 R`).join(" ");
    put("%PDF-1.7\n");
    put(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    openObj(1);
    put("<< /Type /Catalog /Pages 2 0 R /Lang (en-CA) /ViewerPreferences << /DisplayDocTitle true >> >>");
    closeObj();
    const infoTitle = clean2(meta.title || "Tiger Striped") || "Tiger Striped";
    const infoFields = [
      `/Title (${pdfText(infoTitle)})`,
      meta.subject ? `/Subject (${pdfText(meta.subject)})` : "",
      `/Author (${pdfText(meta.author || "Tiger Striped")})`,
      "/Creator (Tiger Striped)",
      "/Producer (Tiger Striped PDF)"
    ].filter(Boolean);
    openObj(3);
    put(`<< ${infoFields.join(" ")} >>`);
    closeObj();
    fontKeys.forEach((key, index) => {
      const font = fontTable[key];
      const fontId = 4 + index;
      if (!font || !font.data) {
        openObj(fontId);
        put("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
        closeObj();
        return;
      }
      const descId = 8 + index * 2;
      const fileId = descId + 1;
      const bytes = pdfFontBytes(font);
      openObj(fontId);
      put(`<< /Type /Font /Subtype /TrueType /BaseFont /${font.name} /FirstChar 32 /LastChar 126 /Widths [${font.widths.join(" ")}] /Encoding /WinAnsiEncoding /FontDescriptor ${descId} 0 R >>`);
      closeObj();
      const stemV = font.flags & 262144 ? 120 : 80;
      openObj(descId);
      put(`<< /Type /FontDescriptor /FontName /${font.name} /Flags ${font.flags || 32} /FontBBox [${font.bbox.join(" ")}] /ItalicAngle ${font.italicAngle || 0} /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.capHeight} /StemV ${stemV} /FontFile2 ${fileId} 0 R >>`);
      closeObj();
      openObj(fileId);
      put(`<< /Length ${bytes.length} /Length1 ${bytes.length} >>\nstream\n`);
      put(bytes);
      put("\nendstream");
      closeObj();
    });
    const kids = [];
    list2.forEach((content, i) => {
      const pageId = pageBase + i * 2;
      const contentId = pageId + 1;
      kids.push(`${pageId} 0 R`);
      const resources = `<< /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >>${images.length ? ` /XObject << ${xobjects} >>` : ""} >>`;
      openObj(pageId);
      put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${resources} /Contents ${contentId} 0 R >>`);
      closeObj();
      const body = enc.encode(content);
      openObj(contentId);
      put(`<< /Length ${body.length} >>\nstream\n`);
      put(body);
      put("\nendstream");
      closeObj();
    });
    openObj(2);
    put(`<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${list2.length} >>`);
    closeObj();
    images.forEach((img, i) => {
      openObj(imageId(i));
      put(`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Interpolate true /Length ${img.bytes.length} >>\nstream\n`);
      put(img.bytes);
      put("\nendstream");
      closeObj();
    });
    const count = imageId(images.length);
    const xref = size;
    let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let id = 1; id < count; id += 1) table += `${String(offsets[id] || 0).padStart(10, "0")} 00000 n \n`;
    put(table);
    put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(size);
    let at = 0;
    chunks.forEach((chunk) => {
      out.set(chunk, at);
      at += chunk.length;
    });
    return out;
  };
  var pdfBase64 = (bytes) => {
    let out = "";
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(out);
  };
  /* The street photo sits beside the measured plan, with the date and distance under it. */
  var pdfStreetPhotoBlock = (photo, { x = 300, top = 700, width = 196 } = {}) => {
    if (!photo || !photo.bytes || !photo.bytes.length) return { ops: [], bottom: top };
    const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
    const w = Math.max(80, Number(width) || 196);
    const h = Math.min(280, Math.max(60, Math.round(w * ratio)));
    const left = Number(x).toFixed(1);
    const ops = [`q ${w} 0 0 ${h} ${left} ${(Number(top) - h).toFixed(1)} cm /Im1 Do Q`];
    const caps = wrap(photo.caption || "Street view", 7.5, w).slice(0, 2);
    caps.forEach((row, i) => {
      ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${left} ${(Number(top) - h - 10 - i * 9).toFixed(1)} Tm (${pdfText(row)}) Tj ET`);
    });
    return { ops, bottom: Number(top) - h - 10 - caps.length * 9 };
  };
  // The measured roof is drawn by roof-plan.js, so the quote and the work order
  // carry the same professional sheet built from the outline the takeoff used.
  var moneyPdf = (value) => {
    const n4 = Number(value) || 0;
    return `$${n4.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  var todayLabel = () => (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Edmonton" });
  var pdfDateLabel = (value) => {
    if (!value) return todayLabel();
    const bare = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
    const d = new Date(bare ? `${String(value)}T12:00:00Z` : value);
    if (!Number.isFinite(d.getTime())) return todayLabel();
    return d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: bare ? "UTC" : "America/Edmonton" });
  };
  /* The office block on the letterhead, so a customer or a crew can reach the company
     without leaving the page. A masked phone number falls back to the office line. */
  var pdfOfficeDetails = () => {
    const s2 = typeof get === "function" ? get() || {} : {};
    const profile = s2.profile || {};
    const roof = s2.roofing || {};
    const rawPhone = String(roof.phone || profile.phone || "").trim();
    const phone = rawPhone && !/[\u2022\u25cf]/.test(rawPhone) && rawPhone.replace(/\D/g, "").length >= 7 ? rawPhone : "1-587-914-6423";
    const email = String(profile.contactEmail || roof.contactEmail || "office@tigerstriped.ca").trim() || "office@tigerstriped.ca";
    const gst = companyGstNo();
    return [
      String(profile.address || "").trim(),
      phone,
      email,
      gst ? `GST no. ${gst}` : ""
    ].filter(Boolean);
  };
  /* Copper brand palette taken from the sign-in screens: dark espresso band,
     copper shine and cream lettering. Body text stays deep espresso on white so
     every page prints sharp and keeps strong contrast. */
  var PDF_BRAND = {
    band: "0.086 0.047 0.024",
    copper: "0.882 0.541 0.247",
    copperDeep: "0.478 0.235 0.082",
    cream: "1 0.949 0.886",
    gold: "1 0.816 0.612",
    ink: "0.165 0.086 0.043",
    muted: "0.333 0.212 0.137",
    line: "0.824 0.733 0.627",
    warm: "0.984 0.957 0.922"
  };
  var pdfBrandMark = () => {
    if (typeof PDF_BRAND_MARK_DATA === "undefined") return null;
    const parsed = photoJpegBytes(PDF_BRAND_MARK_DATA);
    if (!parsed) return null;
    return { ...parsed, name: "ImBrand", caption: "" };
  };
  var pdfBrandImages = (images = []) => {
    const mark = pdfBrandMark();
    return mark ? [mark, ...images] : images;
  };
  /* The TS monogram by itself, centered at the top of a page. */
  var pdfBrandTopMark = ({ height = 26, top = 782 } = {}) => {
    const mark = pdfBrandMark();
    if (!mark) return [];
    const h = Number(height) || 26;
    const w = Math.round(h * (mark.width / mark.height));
    const x = (612 - w) / 2;
    const y = Number(top) - h;
    return [`q ${w} 0 0 ${h} ${x.toFixed(1)} ${y.toFixed(1)} cm /ImBrand Do Q`];
  };
  /* First-page letterhead: the TS monogram centered at the top middle of the
     page, with the wordmark below it and office details at the right. */
  var pdfBrandHeader = ({ office = [] } = {}) => {
    const ops = [];
    const bandBottom = 700;
    const h = 92;
    ops.push(`q ${PDF_BRAND.band} rg 0 ${bandBottom} 612 ${h} re f Q`);
    ops.push(`q ${PDF_BRAND.copper} rg 0 ${bandBottom} 612 3 re f Q`);
    ops.push(`q ${PDF_BRAND.copperDeep} rg 0 ${bandBottom - 2} 612 2 re f Q`);
    const mark = pdfBrandMark();
    if (mark) {
      const markH = 40;
      const markW = Math.round(markH * (mark.width / mark.height));
      const mx = (612 - markW) / 2;
      const my = 792 - 6 - markH;
      ops.push(`q ${markW} 0 0 ${markH} ${mx.toFixed(1)} ${my.toFixed(1)} cm /ImBrand Do Q`);
    }
    const word = "TIGER STRIPED";
    ops.push(`BT ${PDF_BRAND.cream} rg /F2 11 Tf 1 0 0 1 ${((612 - textWidth(word, 11, true)) / 2).toFixed(1)} 730 Tm (${pdfText(word)}) Tj ET`);
    const tag = "ALBERTA \xB7 SIXTEEN TRADES";
    ops.push(`BT ${PDF_BRAND.gold} rg /F1 6.4 Tf 1 0 0 1 ${((612 - textWidth(tag, 6.4)) / 2).toFixed(1)} 719 Tm (${pdfText(tag)}) Tj ET`);
    ops.push(`${PDF_BRAND.copper} RG 0.9 w 246 711 m 366 711 l S`);
    const lines = (office || []).filter(Boolean);
    lines.slice(0, 4).forEach((line, i) => {
      const yy = 777 - i * 10.5;
      const xx = RIGHT - textWidth(line, 7.2);
      ops.push(`BT ${PDF_BRAND.cream} rg /F1 7.2 Tf 1 0 0 1 ${xx.toFixed(1)} ${yy.toFixed(1)} Tm (${pdfText(line)}) Tj ET`);
    });
    return { ops, bottom: bandBottom - 28 };
  };
  /* Slim running header for pages after the first: the TS monogram stays in the
     top middle, with the wordmark on the left and the document name on the right. */
  var pdfBrandSlim = ({ right = "" } = {}) => {
    const ops = [];
    const bandBottom = 748;
    const h = 44;
    ops.push(`q ${PDF_BRAND.band} rg 0 ${bandBottom} 612 ${h} re f Q`);
    ops.push(`q ${PDF_BRAND.copper} rg 0 ${bandBottom} 612 2 re f Q`);
    const mark = pdfBrandMark();
    if (mark) {
      const markH = 28;
      const markW = Math.round(markH * (mark.width / mark.height));
      const mx = (612 - markW) / 2;
      const my = bandBottom + (h - markH) / 2;
      ops.push(`q ${markW} 0 0 ${markH} ${mx.toFixed(1)} ${my.toFixed(1)} cm /ImBrand Do Q`);
      ops.push(`BT ${PDF_BRAND.cream} rg /F2 8 Tf 1 0 0 1 54 ${bandBottom + 18} Tm (${pdfText("TIGER STRIPED")}) Tj ET`);
    }
    if (right) {
      const xx = RIGHT - textWidth(right, 8, true);
      ops.push(`BT ${PDF_BRAND.gold} rg /F2 8 Tf 1 0 0 1 ${xx.toFixed(1)} ${bandBottom + 18} Tm (${pdfText(right)}) Tj ET`);
    }
    return { ops, bottom: bandBottom - 10 };
  };
  /* Footer in the same copper family: warm rule, espresso small print, copper
     page label. */
  var pdfBrandFoot = ({ left = "", right = "", left2 = "" } = {}) => {
    const ops = [`${PDF_BRAND.line} RG 0.8 w ${M} 62 m ${RIGHT} 62 l S`];
    ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${M} 50 Tm (${pdfText(left)}) Tj ET`);
    if (left2) ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${M} 39 Tm (${pdfText(left2)}) Tj ET`);
    ops.push(`BT ${PDF_BRAND.copperDeep} rg /F2 7.5 Tf 1 0 0 1 ${(RIGHT - textWidth(right, 7.5, true)).toFixed(1)} 50 Tm (${pdfText(right)}) Tj ET`);
    return ops;
  };
  function buildQuotePdfString(doc = {}) {
    let ops = [];
    const pages = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 16) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M} ${y.toFixed(1)} m ${RIGHT} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
    };
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: `${doc.quoteId || "QUOTE"} \xB7 continued` });
      ops.push(...slim.ops);
      y = slim.bottom;
    };
    const ensure3 = (need = 24) => {
      if (y - need < 78) newPage();
    };
    const section = (title) => {
      ensure3(52);
      line2(4);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M} ${y.toFixed(1)} m ${RIGHT} ${y.toFixed(1)} l S`);
      line2(13);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(12);
    };
    /* Sign-in copper letterhead: TS mark, wordmark and office details on a dark band. */
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write(doc.quoteId || "DRAFT", { size: 23, bold: true, font: "F3" });
    write(`QUOTE \xB7 ${pdfDateLabel(doc.quoteDate || doc.sentAt || doc.issued || doc.createdAt)}`, { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("PREPARED FOR", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
    line2(13);
    write(doc.customer || "Customer", { size: 12, bold: true });
    line2(14);
    const place = [doc.address, doc.city].filter(Boolean).join(", ");
    if (place) {
      write(place, { size: 9.5 });
      line2(12);
    }
    if (doc.email) {
      write(doc.email, { size: 9.5, color: PDF_BRAND.muted });
      line2(12);
    }
    line2(4);
    const facts = [
      doc.tradeLabel ? `Trade: ${doc.tradeLabel}` : "",
      doc.finishName ? `Roof finish: ${doc.finishName}` : "",
      doc.product ? `Product: ${doc.product}` : "",
      doc.colour ? `Colour: ${doc.colour}` : "",
      doc.area ? `Measured: ${Number(doc.area).toLocaleString("en-CA")} ${doc.areaUnit || "sq ft"}` : "",
      doc.units ? `Quantity: ${Number(doc.units).toLocaleString("en-CA")} ${doc.unitsLabel || "units"}` : ""
    ].filter(Boolean);
    facts.forEach((fact) => {
      ensure3(13);
      write(fact, { size: 9.5 });
      line2(11.5);
    });
    const sheetPhotos = pdfSheetPhotos(doc);
    /* All roof pictures print at the full width of the page, one after another: the
       satellite view first, then the dimensioned blueprint and the 3D drawing. */
    if (sheetPhotos.length) {
      const houseFirst = sheetPhotos.some((p) => p.name === "Im1" || p.name === "Im2");
      section(houseFirst ? "THE HOUSE AND ROOF" : "ROOF DRAWINGS");
      const photoWidth = RIGHT - M;
      sheetPhotos.forEach((photo) => {
        const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
        const h = Math.min(380, Math.max(60, Math.round(photoWidth * ratio)));
        if (y - (h + 28) < 78) newPage();
        const block2 = pdfSheetPhotoBlock(photo, { x: M, top: y, width: photoWidth });
        ops.push(...block2.ops);
        y = block2.bottom - 14;
      });
      y -= 4;
    }
    section("SCOPE");
    const lines = Array.isArray(doc.lines) ? doc.lines.slice(0, 14) : [];
    lines.forEach((item) => {
      const label = item.label || item.t || "Work item";
      const qty = Number(item.qty) || 0;
      const amount = `${qty.toLocaleString("en-CA", { maximumFractionDigits: 2 })} ${item.unit || ""}`.trim();
      /* A long line wraps under itself so it never runs into the quantity on the right. */
      wrap(label, 9, RIGHT - M - 110).forEach((row2, index19) => {
        ensure3(13);
        write(row2, { size: 9 });
        if (index19 === 0) write(amount, { size: 9, align: "right", color: PDF_BRAND.muted });
        line2(12.5);
      });
    });
    if (Array.isArray(doc.lines) && doc.lines.length > 14) {
      write(`+ ${doc.lines.length - 14} more lines included in this quote`, { size: 8.5, color: PDF_BRAND.muted });
      line2(12);
    }
    const steps = Array.isArray(doc.scope) ? doc.scope : [];
    if (steps.length) {
      /* Keep the section heading with its first step instead of stranding it at
         the foot of the scope table page. */
      if (y - 165 < 78) newPage();
      section(doc.scopeTitle || "WHAT HAPPENS ON SITE");
      steps.forEach((step2, index19) => {
        const title = typeof step2 === "string" ? step2 : String(step2?.t || "");
        if (!title) return;
        const detail2 = typeof step2 === "string" ? "" : String(step2?.d || "");
        const titleRows = wrap(`${index19 + 1}. ${title}`, 9.5, RIGHT - M, true);
        const detailRows = detail2 ? wrap(detail2, 8.5, RIGHT - M - 12) : [];
        /* Keep a step heading with its detail so a single line never splits onto
           the next page without the heading above it. */
        ensure3(Math.min(240, titleRows.length * 13 + detailRows.length * 11.5 + 2));
        /* A long step title wraps under itself instead of running off the page. */
        titleRows.forEach((row2, rowIndex) => {
          ensure3(13);
          write(row2, { size: 9.5, bold: true, x: rowIndex ? M + 12 : M });
          line2(13);
        });
        if (detailRows.length) {
          detailRows.forEach((row2) => {
            ensure3(12);
            write(row2, { size: 8.5, x: M + 12, color: PDF_BRAND.muted });
            line2(11.5);
          });
        }
        line2(2);
      });
    }
    /* The money block is kept together: it is read as one figure, so it starts on a fresh
       page when the plan above has left too little room for all of it. */
    if (y - 300 < 78) newPage();
    section("PRICE");
    ensure3(15);
    const jobPrice = Number(doc.price) || 0;
    const procurement = Number(doc.procurement) || 0;
    const officeFee = Number(doc.officeFee) || 0;
    const subtotal = doc.subtotal != null ? Number(doc.subtotal) : round2(jobPrice + procurement + officeFee);
    const gst = doc.gst != null ? Number(doc.gst) : round2(subtotal * 0.05);
    const total = doc.total != null ? Number(doc.total) : round2(subtotal + gst);
    const drops = Array.isArray(doc.priceDrops) ? doc.priceDrops : [];
    const dropFor = (key) => drops.find((d) => d.key === key) || null;
    const auctionDrop = dropFor("auction");
    const quoted = doc.quotedPrice != null ? Number(doc.quotedPrice) : round2(jobPrice + (dropFor("rates")?.amount || 0) + (dropFor("profit")?.amount || 0));
    const beforeAuction = Number(doc.priceBeforeAuction) || 0;
    const totalSaved = drops.reduce((n4, d) => n4 + (Number(d.amount) || 0), 0);
    if (auctionDrop && beforeAuction > quoted + 5e-3) {
      write("Price before the auction", { size: 10 });
      write(moneyPdf(beforeAuction), { size: 10, align: "right" });
      line2(13);
      write("Auction saving passed to you", { size: 10 });
      write(`-${moneyPdf(auctionDrop.amount)}`, { size: 10, align: "right" });
      line2(13);
    }
    write(auctionDrop && beforeAuction > quoted + 5e-3 ? "Quoted price" : "Job price as quoted", { size: 10 });
    write(moneyPdf(quoted), { size: 10, align: "right" });
    line2(13);
    ["rates", "profit"].forEach((key) => {
      const drop = dropFor(key);
      if (!drop) return;
      write(drop.label, { size: 10 });
      write(`-${moneyPdf(drop.amount)}`, { size: 10, align: "right" });
      line2(13);
    });
    write("Job price", { size: 10, bold: true });
    write(moneyPdf(jobPrice), { size: 10, bold: true, align: "right" });
    line2(13);
    if (totalSaved > 5e-3) {
      write("Total saved", { size: 10, bold: true });
      write(moneyPdf(totalSaved), { size: 10, bold: true, align: "right" });
      line2(15);
    }
    if (procurement > 5e-3) {
      write("Materials procurement fee", { size: 10 });
      write(moneyPdf(procurement), { size: 10, align: "right" });
      line2(13);
    }
    if (officeFee > 5e-3) {
      write("Office administration fee", { size: 10 });
      write(moneyPdf(officeFee), { size: 10, align: "right" });
      line2(13);
    }
    write("Subtotal before GST", { size: 10 });
    write(moneyPdf(subtotal), { size: 10, align: "right" });
    line2(13);
    write("GST (5%)", { size: 10 });
    write(moneyPdf(gst), { size: 10, align: "right" });
    line2(15);
    ops.push(`${PDF_BRAND.copperDeep} RG 1.2 w ${M} ${y.toFixed(1)} m ${RIGHT} ${y.toFixed(1)} l S`);
    line2(16);
    write("Total including GST", { size: 12, bold: true });
    write(moneyPdf(total), { size: 12, bold: true, align: "right" });
    line2(18);
    wrap("Prices are in Canadian dollars and valid for 30 days. Materials, labour and disposal for the scope above are included. The procurement fee and the office fee are taxable and GST is charged on the full subtotal.", 8, RIGHT - M).forEach((row2) => {
      ensure3(11);
      write(row2, { size: 8, color: PDF_BRAND.muted });
      line2(11);
    });
    const packageList = Array.isArray(doc.packages) ? doc.packages.slice(0, 3) : [];
    if (packageList.length) {
      const selectedPk = packageList.find((pk) => pk.current) || packageList.find((pk) => pk.key === "better") || packageList[0];
      if (y - 120 < 78) newPage();
      section("GOOD \xB7 BETTER \xB7 BEST");
      if (selectedPk) {
        ensure3(13);
        write(`This quote is the ${String(selectedPk.label || "Better")} package. All three use the same scope, fees and GST.`, { size: 8.5, color: PDF_BRAND.muted });
        line2(14);
      }
      packageList.forEach((pk) => {
        ensure3(34);
        const title = `${String(pk.label || "Option").toUpperCase()}${pk.current ? "  \xB7  THIS QUOTE" : `  \xB7  ${String(pk.tag || "").toUpperCase()}`}`;
        write(title, { size: 10, bold: true });
        write(moneyPdf(Number(pk.total) || 0), { size: 11, bold: true, align: "right" });
        line2(12.5);
        write("Total including GST", { size: 7.5, color: PDF_BRAND.muted });
        line2(10);
        wrap(`${String(pk.productLabel || pk.product || "Standard materials")}${pk.blurb ? ` \u2014 ${pk.blurb}` : ""}`, 8, RIGHT - M).forEach((row2) => {
          ensure3(10);
          write(row2, { size: 8, color: PDF_BRAND.muted });
          line2(10);
        });
        line2(3);
      });
      const pkgNote = wrap("All prices include the same fees and 5% GST. The selected package is the price on this quote.", 8, RIGHT - M);
      ensure3(pkgNote.length * 11 + 2);
      pkgNote.forEach((row2) => {
        write(row2, { size: 8, color: PDF_BRAND.muted });
        line2(11);
      });
    }
    if (doc.notes) {
      line2(4);
      write("NOTES", { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(13);
      wrap(doc.notes, 9, RIGHT - M).slice(0, 4).forEach((row2) => {
        write(row2, { size: 9 });
        line2(12);
      });
    }
    if (doc.workOrderId) {
      line2(6);
      write(`Work order ${doc.workOrderId} has been opened for this quote.`, { size: 8.5, color: PDF_BRAND.muted });
      line2(11);
    }
    /* Scan to sign. The code carries the quote link, so the customer points a phone
       camera at the paper and lands on the quote with the signing box open. */
    if (doc.signUrl) {
      ensure3(112);
      line2(6);
      rule(16);
      write("REVIEW AND SIGN", { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(14);
      const qrSize = 84;
      ops.push(pdfQrOps(doc.signUrl, { x: M, y: y - qrSize, size: qrSize }));
      const textX = M + qrSize + 14;
      write("Scan this code with a phone camera", { size: 9.5, bold: true, x: textX, yy: y - 16 });
      write("It opens this quote on its own, where you can accept it and sign.", { size: 8.5, x: textX, yy: y - 29, color: PDF_BRAND.muted });
      wrap(doc.signUrl, 7.5, RIGHT - textX).slice(0, 3).forEach((row2, index19) => write(row2, { size: 7.5, x: textX, yy: y - 43 - index19 * 9, color: PDF_BRAND.muted }));
      y -= qrSize + 20;
    }
    y = Math.max(y, 78);
    flushPage();
    /* Every page carries the same footer and a page number, so a quote that runs to
       two pages prints as one document instead of loose sheets. */
    const footerLeft = `Tiger Striped \xB7 Alberta${companyGstNo() ? ` \xB7 GST no. ${companyGstNo()}` : ""}`;
    const pageCount = pages.length;
    const paged = pages.map((content, pageIndex) => {
      const footerRight = pageIndex + 1 === pageCount ? `Thank you \xB7 Page ${pageIndex + 1} of ${pageCount}` : `Page ${pageIndex + 1} of ${pageCount}`;
      return [
        content,
        ...pdfBrandFoot({ left: footerLeft, right: footerRight })
      ].join("\n");
    });
    return pdfBytesFromPages(paged, pdfBrandImages(sheetPhotos), { title: `Quote ${doc.quoteId || "draft"}` });
  }
  function buildQuotePdf(doc = {}) {
    return new Blob([buildQuotePdfString(doc)], { type: "application/pdf" });
  }
  function quotePdfAttachment(doc = {}) {
    try {
      return [{ filename: quotePdfName(doc), content: pdfBase64(buildQuotePdfString(doc)) }];
    } catch (err) {
      console.warn("The quote PDF could not be built for this email", err);
      return null;
    }
  }
  function quotePdfName(doc = {}) {
    const id = String(doc.quoteId || "draft").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Quote-${id}.pdf`;
  }
  function saveQuotePdfFile(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
  }

