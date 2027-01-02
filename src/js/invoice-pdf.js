  // files/js/invoice-pdf.js
  var PAGE_W4 = 612;
  var M4 = 54;
  var RIGHT4 = PAGE_W4 - M4;
  var BOTTOM3 = 84;
  var moneyPdf3 = (value) => {
    const n4 = Number(value) || 0;
    return `$${n4.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  var dateLabel2 = (value) => {
    if (!value) return "";
    const bare = /^\d{4}-\d{2}-\d{2}$/.test(String(value));
    const d = new Date(bare ? `${value}T12:00:00Z` : value);
    if (!Number.isFinite(d.getTime())) return "";
    return d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: bare ? "UTC" : "America/Edmonton" });
  };
  var invoiceTopPhotoBlock = (photo, { x = M4, top = 700, width = 230 } = {}) => {
    if (!photo || !photo.bytes || !photo.bytes.length) return { ops: [], bottom: top };
    const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
    const w = Math.max(80, Number(width) || 230);
    const h = Math.min(240, Math.max(60, Math.round(w * ratio)));
    const left = Number(x).toFixed(1);
    const ops = [`q ${w} 0 0 ${h} ${left} ${(Number(top) - h).toFixed(1)} cm /${photo.name || "ImTop"} Do Q`];
    wrap(photo.caption || "Top view of the house", 7.5, w).slice(0, 2).forEach((row, i) => {
      ops.push(`BT ${PDF_BRAND.muted} rg /F1 7.5 Tf 1 0 0 1 ${left} ${(Number(top) - h - 10 - i * 9).toFixed(1)} Tm (${pdfText(row)}) Tj ET`);
    });
    return { ops, bottom: Number(top) - h - 10 - 18 };
  };
  function buildInvoicePdf(doc = {}) {
    let ops = [];
    const pages = [];
    const images = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M4, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT4 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
    };
    /* A bill with more lines than one sheet holds carries on to page 2 (and further),
       each extra sheet headed with the invoice number so the sheets stay together. */
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: `${doc.id || "INVOICE"} \xB7 continued` });
      ops.push(...slim.ops);
      y = slim.bottom;
    };
    const ensure = (need = 14) => {
      if (y - need < BOTTOM3) newPage();
    };
    const section = (title) => {
      ensure(58);
      line2(4);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      line2(15);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(14);
    };
    const pair = (label, value, { size = 10, bold = false, gap = 13.5 } = {}) => {
      ensure(gap + 2);
      write(label, { size, bold, color: bold ? PDF_BRAND.ink : PDF_BRAND.muted });
      write(value, { size, bold, align: "right" });
      line2(gap);
    };
    /* Sign-in copper letterhead: TS mark, wordmark and office details on a dark band. */
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write(doc.id || "INVOICE", { size: 23, bold: true, font: "F3" });
    write(dateLabel2(doc.issued) ? `INVOICE \xB7 ${dateLabel2(doc.issued)}` : "INVOICE", { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("BILLED TO", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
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
    section("This bill");
    pair("Invoice date", dateLabel2(doc.issued));
    if (doc.due) pair("Payment due", dateLabel2(doc.due));
    if (doc.workOrderId) pair("Work order", doc.workOrderId);
    if (doc.trade) pair("Trade", doc.trade);
    if (doc.quantity) pair("Quantity", doc.quantity);
    if (doc.product) pair("Product", doc.product);
    section("What the bill covers");
    const items = Array.isArray(doc.lines) ? doc.lines : [];
    items.forEach((item) => {
      /* Every line is printed: a long bill flows onto another sheet rather than
         dropping work off the bottom of page 1. */
      const labelLines = wrap(item.label || "Work on your property", 9, RIGHT4 - M4 - 96);
      labelLines.forEach((row, rowIndex) => {
        ensure(rowIndex ? 11.5 : 12.5);
        write(row, rowIndex ? { size: 9, color: PDF_BRAND.muted } : { size: 9 });
        if (rowIndex === 0) write(moneyPdf3(item.amount), { size: 9, align: "right" });
        line2(rowIndex ? 11.5 : 12.5);
      });
    });
    /* The money block is read as one figure, so it starts a fresh sheet when the
       lines above have left too little room for all of it. */
    if (y - 250 < BOTTOM3) newPage();
    section("Totals");
    const drops = Array.isArray(doc.priceDrops) ? doc.priceDrops : [];
    const totalSaved = Number(doc.totalSaved) || Math.round(drops.reduce((n4, d) => n4 + (Number(d.amount) || 0), 0) * 100) / 100;
    if (totalSaved > 5e-3) {
      section("What you saved");
      drops.forEach((d) => pair(d.label || "Price drop", moneyPdf3(d.amount), { gap: 12.5 }));
      pair("Total saved", moneyPdf3(totalSaved), { bold: true, gap: 15 });
      section("Totals");
    }
    pair("Subtotal", moneyPdf3(doc.subtotal));
    pair(doc.gstLabel || "GST (5%)", moneyPdf3(doc.gst));
    y -= 2;
    ops.push(`0.478 0.235 0.082 RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
    line2(15);
    pair("Total including GST", moneyPdf3(doc.total), { size: 12, bold: true, gap: 16 });
    if (Number(doc.paid) > 5e-3) {
      pair("Paid to date", `-${moneyPdf3(doc.paid)}`, { gap: 14 });
    }
    pair(Number(doc.paid) > 5e-3 ? "Balance due" : "Amount due", moneyPdf3(doc.balance), { size: 11, bold: true, gap: 16 });
    /* A job paid through escrow: the price on the signed quote (the bill plus
       the customer's savings), the saving refunded at completion and the net.
       The bill is issued before the money moves, so the same rows are shown
       then, worded as what will be paid in and refunded. */
    if (doc.escrow) {
      const escrowPaid = doc.escrow.paid !== false;
      const escrowDone = doc.escrow.released === true;
      section(escrowPaid ? "Paid into escrow" : "Escrow for this invoice");
      pair(escrowPaid ? "Quote price paid in" : "Quote price into escrow", moneyPdf3(doc.escrow.funded));
      if (Number(doc.escrow.material) > 5e-3) pair("Paid out for materials", moneyPdf3(doc.escrow.material));
      if (Number(doc.escrow.refund) > 5e-3) pair(escrowDone ? "Refunded to you for your savings" : "Savings refunded to you at completion", `-${moneyPdf3(doc.escrow.refund)}`);
      pair(escrowPaid ? "Net paid by you" : "Net price of this invoice", moneyPdf3(doc.escrow.net), { bold: true, gap: 14 });
      if (Number(doc.escrow.held) > 5e-3) pair("Still held in escrow", moneyPdf3(doc.escrow.held), { bold: true });
    }
    if (doc.depositPct) {
      section("Payment schedule");
      pair(`Payment on signing (${doc.depositPct}%)`, moneyPdf3(doc.depositTotal), { gap: 13.5 });
      pair("Final payment on completion", moneyPdf3(doc.balanceAfterDeposit), { gap: 13.5 });
      if (doc.depositPaid) {
        write("The payment on signing has been received. Thank you.", { size: 8.5, color: PDF_BRAND.muted });
        line2(11);
      }
    }
    if (doc.status === "paid") {
      line2(2);
      write("Paid in full. Thank you.", { size: 10, bold: true });
      line2(13);
    }
    const invoiceTop = pdfPhotoObject(sitePhotoData(doc.sitePhotos || {}, "top"), "ImTop", "Top view of the house");
    if (invoiceTop) {
      if (y - 205 < BOTTOM3) newPage();
      section("Top view of the house");
      const block2 = invoiceTopPhotoBlock(invoiceTop, { x: M4, top: y, width: 230 });
      ops.push(...block2.ops);
      y = block2.bottom - 8;
      images.push(invoiceTop);
    }
    if (y > BOTTOM3 + 26) {
      line2(4);
      write("HOW TO PAY", { size: 8, bold: true, color: PDF_BRAND.muted });
      line2(13);
      wrap(doc.payNote || "Pay by card in your Tiger Striped portal, or reply to the email this bill arrived with and the office will help. GST is shown separately above.", 8.5, RIGHT4 - M4).forEach((row2) => {
        ensure(11);
        write(row2, { size: 8.5, color: PDF_BRAND.muted });
        line2(11);
      });
    }
    flushPage();
    /* Every sheet carries the same footer, and a bill that runs past one page
       numbers them so the customer can see nothing is missing. */
    const footerLeft = `Tiger Striped - Alberta${(doc.gstNo || companyGstNo()) ? ` - GST no. ${doc.gstNo || companyGstNo()}` : ""}`;
    const pageCount = pages.length;
    const paged = pages.map((content, pageIndex) => {
      const footerRight = pageCount > 1 ? (pageIndex + 1 === pageCount ? `Thank you \xB7 Page ${pageIndex + 1} of ${pageCount}` : `Page ${pageIndex + 1} of ${pageCount}`) : "Thank you";
      return [
        content,
        ...pdfBrandFoot({ left: footerLeft, right: footerRight })
      ].join("\n");
    });
    return new Blob([pdfBytesFromPages(paged, pdfBrandImages(images), { title: `Invoice ${doc.id || "draft"}` })], { type: "application/pdf" });
  }
  function invoicePdfName(doc = {}) {
    const id = String(doc.id || "invoice").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Invoice-${id}.pdf`;
  }
  /* A partner's invoice to Tiger Striped: what the crew billed, the 10% holdback,
     what is due now, and what has been paid or released. */
  function buildPartnerInvoicePdf(doc = {}) {
    let ops = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M4, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT4 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const section = (title) => {
      line2(4);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      line2(15);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(14);
    };
    const pair = (label, value, { size = 10, bold = false, gap = 13.5 } = {}) => {
      write(label, { size, bold, color: bold ? PDF_BRAND.ink : PDF_BRAND.muted });
      write(value, { size, bold, align: "right" });
      line2(gap);
    };
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write(doc.id || "PARTNER INVOICE", { size: 22, bold: true, font: "F3" });
    write(dateLabel2(doc.issued) ? `PARTNER INVOICE - ${dateLabel2(doc.issued)}` : "PARTNER INVOICE", { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("FROM", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
    line2(13);
    write(doc.company || "Partner", { size: 12, bold: true });
    line2(14);
    if (doc.partnerId) {
      write(`Partner ${doc.partnerId}`, { size: 9.5, color: PDF_BRAND.muted });
      line2(12);
    }
    if (doc.contact) {
      write(doc.contact, { size: 9.5, color: PDF_BRAND.muted });
      line2(12);
    }
    if (doc.email) {
      write(doc.email, { size: 9.5, color: PDF_BRAND.muted });
      line2(12);
    }
    section("Billed to");
    write("Tiger Striped", { size: 12, bold: true });
    line2(14);
    write("Alberta, Canada", { size: 9.5, color: PDF_BRAND.muted });
    line2(14);
    section("This invoice");
    pair("Invoice date", dateLabel2(doc.issued));
    if (doc.workOrderId) pair("Work order", doc.workOrderId);
    const place = [doc.jobAddress, doc.jobCity].filter(Boolean).join(", ");
    if (place) pair("Job address", place);
    if (doc.trade) pair("Trade", doc.trade);
    if (doc.quantity) pair("Quantity", doc.quantity);
    if (doc.product) pair("Product", doc.product);
    section("Invoice total");
    pair("Contract labour", moneyPdf3(doc.amount));
    if (Number(doc.holdback) > 5e-3) pair("Less holdback retained (10%, 30 days)", `-${moneyPdf3(doc.holdback)}`);
    line2(2);
    ops.push(`0.478 0.235 0.082 RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
    line2(15);
    pair("Due now", moneyPdf3(doc.cash), { size: 12, bold: true, gap: 16 });
    section("Payment status");
    if (doc.paid) {
      pair("Status", "Paid");
      pair("Paid on", dateLabel2(doc.paidAt));
      pair("Paid by direct deposit", moneyPdf3(doc.paidAmount));
      if (doc.paidBy) pair("Recorded by", doc.paidBy);
      if (doc.payoutId) pair("Payout", doc.payoutId);
    } else {
      pair("Status", "Awaiting payment from Tiger Striped");
    }
    if (Number(doc.holdback) > 5e-3) {
      if (doc.holdbackReleased) {
        pair("Holdback paid", doc.holdbackReleasedAt ? dateLabel2(doc.holdbackReleasedAt) : "Paid");
      } else if (doc.paid) {
        pair("Holdback held", doc.holdbackReleaseOn ? `Releases ${dateLabel2(doc.holdbackReleaseOn)}` : "Releases 30 days after payment");
      } else {
        pair("Holdback", "Retained for 30 days after payment");
      }
    }
    if (doc.note) {
      section("Partner note");
      wrap(doc.note, 9, RIGHT4 - M4).forEach((row) => {
        write(row, { size: 9, color: PDF_BRAND.muted });
        line2(11.5);
      });
    }
    line2(6);
    rule(12);
    wrap("This partner invoice was filed in Tiger Striped Partner invoices. The 10% holdback is released 30 days after the crew payment is made.", 8.5, RIGHT4 - M4).forEach((row) => {
      write(row, { size: 8.5, color: PDF_BRAND.muted });
      line2(11);
    });
    ops.push(...pdfBrandFoot({ left: "Tiger Striped - Alberta", right: "Partner invoice" }));
    return new Blob([pdfBytesFromPages([ops.join("\n")], pdfBrandImages(), { title: `Partner invoice ${doc.id || "draft"}` })], { type: "application/pdf" });
  }
  function partnerInvoicePdfName(doc = {}) {
    const id = String(doc.id || "partner-invoice").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Partner-Invoice-${id}.pdf`;
  }
  /* Partner invoice or receipt for Material Buy Back and other partner bills.
     One clean sheet: from the partner, billed to Tiger Striped, line items,
     GST and total, plus payment status for receipts. */
  function buildBuybackDocPdf(doc = {}, kind = "invoice") {
    const isReceipt = kind === "receipt";
    let ops = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M4, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT4 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => { y -= gap; };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const section = (title) => {
      line2(4);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      line2(15);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(14);
    };
    const pair = (label, value, { size = 10, bold = false, gap = 13.5 } = {}) => {
      write(label, { size, bold, color: bold ? PDF_BRAND.ink : PDF_BRAND.muted });
      write(value, { size, bold, align: "right" });
      line2(gap);
    };
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write(doc.id || (isReceipt ? "PARTNER RECEIPT" : "PARTNER INVOICE"), { size: 22, bold: true, font: "F3" });
    write(dateLabel2(doc.issued) ? `${isReceipt ? "RECEIPT" : "INVOICE"} - ${dateLabel2(doc.issued)}` : (isReceipt ? "RECEIPT" : "INVOICE"), { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("FROM", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
    line2(13);
    write(doc.company || "Partner", { size: 12, bold: true });
    line2(14);
    if (doc.partnerId) { write(`Partner ${doc.partnerId}`, { size: 9.5, color: PDF_BRAND.muted }); line2(12); }
    if (doc.contact) { write(doc.contact, { size: 9.5, color: PDF_BRAND.muted }); line2(12); }
    if (doc.email) { write(doc.email, { size: 9.5, color: PDF_BRAND.muted }); line2(12); }
    section("Billed to");
    write("Tiger Striped", { size: 12, bold: true });
    line2(14);
    write("Alberta, Canada", { size: 9.5, color: PDF_BRAND.muted });
    line2(14);
    section(isReceipt ? "This receipt" : "This invoice");
    pair(isReceipt ? "Receipt date" : "Invoice date", dateLabel2(doc.issued));
    if (doc.categoryLabel) pair("Type", doc.categoryLabel);
    if (doc.workOrderId) pair("Work order", doc.workOrderId);
    if (doc.requestId) pair("Buy-back request", doc.requestId);
    if (doc.reference) pair("Reference", doc.reference);
    const items = Array.isArray(doc.lines) ? doc.lines : [];
    if (items.length) {
      section("Items");
      ops.push(`${PDF_BRAND.copper} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      line2(13);
      items.forEach((item) => {
        const label = String(item.label || "Partner work");
        const right = item.qty ? `${item.qty}${item.unit ? ` ${item.unit}` : ""}` : "";
        write(label, { size: 9 });
        if (right) write(right, { size: 8, align: "right", color: PDF_BRAND.muted, yy: y - 10 });
        write(moneyPdf3(item.amount), { size: 9, align: "right" });
        line2(right ? 22 : 13);
      });
    }
    section("Totals");
    pair("Subtotal", moneyPdf3(doc.subtotal != null ? doc.subtotal : doc.amount));
    pair("GST (5%)", moneyPdf3(doc.gst));
    y -= 2;
    ops.push(`0.478 0.235 0.082 RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
    line2(15);
    pair(isReceipt ? "Amount received" : "Total including GST", moneyPdf3(doc.total != null ? doc.total : (Number(doc.subtotal || doc.amount) || 0) + (Number(doc.gst) || 0)), { size: 12, bold: true, gap: 16 });
    if (isReceipt) {
      if (doc.paidAt) pair("Paid on", dateLabel2(doc.paidAt));
      if (doc.method) pair("Payment method", doc.method);
      if (doc.paymentRef) pair("Payment reference", doc.paymentRef);
    } else {
      pair("Payment status", doc.status || "Awaiting payment from Tiger Striped");
    }
    if (doc.note) {
      section("Partner note");
      wrap(doc.note, 9, RIGHT4 - M4).forEach((row) => {
        write(row, { size: 9, color: PDF_BRAND.muted });
        line2(11.5);
      });
    }
    line2(6);
    rule(12);
    wrap(doc.footerNote || (isReceipt ? "This receipt confirms the payment shown above. GST is shown separately. Issued by the partner to Tiger Striped." : "This partner invoice was sent to Tiger Striped. GST is shown separately. Issued by the partner to Tiger Striped."), 8.5, RIGHT4 - M4).forEach((row) => {
      write(row, { size: 8.5, color: PDF_BRAND.muted });
      line2(11);
    });
    ops.push(...pdfBrandFoot({ left: "Tiger Striped - Alberta", right: isReceipt ? "Partner receipt" : "Partner invoice" }));
    return new Blob([pdfBytesFromPages([ops.join("\n")], pdfBrandImages(), { title: `${isReceipt ? "Partner receipt" : "Partner invoice"} ${doc.id || "draft"}` })], { type: "application/pdf" });
  }
  function buildBuybackInvoicePdf(doc = {}) {
    return buildBuybackDocPdf(doc, "invoice");
  }
  function buildBuybackReceiptPdf(doc = {}) {
    return buildBuybackDocPdf(doc, "receipt");
  }
  function buybackInvoicePdfName(doc = {}) {
    const id = String(doc.id || "partner-invoice").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Partner-Invoice-${id}.pdf`;
  }
  function buybackReceiptPdfName(doc = {}) {
    const id = String(doc.id || "partner-receipt").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Partner-Receipt-${id}.pdf`;
  }
  function buildReceiptPdf(doc = {}) {
    let ops = [];
    const pages = [];
    const images = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M4, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT4 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
    };
    /* A receipt with more lines than one sheet holds carries on to page 2 (and
       further), each extra sheet headed with the receipt number so the sheets
       stay together. */
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: `${doc.id || "RECEIPT"} \xB7 continued` });
      ops.push(...slim.ops);
      y = slim.bottom;
    };
    const ensure = (need = 14) => {
      if (y - need < BOTTOM3) newPage();
    };
    const section = (title) => {
      ensure(58);
      line2(4);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      line2(15);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(14);
    };
    const pair = (label, value, { size = 10, bold = false, gap = 13.5 } = {}) => {
      ensure(gap + 2);
      write(label, { size, bold, color: bold ? PDF_BRAND.ink : PDF_BRAND.muted });
      write(value, { size, bold, align: "right" });
      line2(gap);
    };
    /* Sign-in copper letterhead: TS mark, wordmark and office details on a dark band. */
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    const receiptTitle = String(doc.id || "RECEIPT");
    const receiptTitleSize = receiptTitle.length > 34 ? 15 : receiptTitle.length > 26 ? 18 : 23;
    write(receiptTitle, { size: receiptTitleSize, bold: true, font: "F3" });
    write(dateLabel2(doc.paidAt) ? `RECEIPT \xB7 ${dateLabel2(doc.paidAt)}` : "RECEIPT", { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("RECEIVED FROM", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
    line2(13);
    write(doc.customer || "Customer", { size: 12, bold: true });
    line2(14);
    const place = [doc.address, doc.city].filter(Boolean).join(", ");
    if (place) {
      write(place, { size: 9.5 });
      line2(12);
    }
    section("This payment");
    if (doc.invoiceId) pair("Applied to invoice", doc.invoiceId);
    if (doc.workOrderId) pair("Work order", doc.workOrderId);
    pair("Method", doc.method || "card");
    pair("Part", doc.partLabel || "Payment received");
    if (doc.quantity) pair("Quantity", doc.quantity);
    if (doc.product) pair("Product", doc.product);
    section("What the bill covers");
    const items = Array.isArray(doc.lines) ? doc.lines : [];
    items.forEach((item) => {
      /* Every line is printed: a long receipt flows onto another sheet rather
         than dropping work off the bottom of page 1. */
      const labelLines = wrap(item.label || "Work on your property", 9, RIGHT4 - M4 - 96);
      labelLines.forEach((row, rowIndex) => {
        ensure(rowIndex ? 11.5 : 12.5);
        write(row, rowIndex ? { size: 9, color: PDF_BRAND.muted } : { size: 9 });
        if (rowIndex === 0) write(moneyPdf3(item.amount), { size: 9, align: "right" });
        line2(rowIndex ? 11.5 : 12.5);
      });
    });
    const drops = Array.isArray(doc.priceDrops) ? doc.priceDrops : [];
    const totalSaved = Number(doc.totalSaved) || Math.round(drops.reduce((n4, d) => n4 + (Number(d.amount) || 0), 0) * 100) / 100;
    if (totalSaved > 5e-3) {
      /* The savings block reads as one figure, so it starts a fresh sheet when
         the lines above have left too little room for all of it. */
      if (y - (drops.length * 12.5 + 55) < BOTTOM3) newPage();
      section("What you saved");
      drops.forEach((d) => pair(d.label || "Price drop", moneyPdf3(d.amount), { gap: 12.5 }));
      pair("Total saved", moneyPdf3(totalSaved), { bold: true, gap: 15 });
    }
    /* The money block is read as one figure, so it starts a fresh sheet when the
       lines above have left too little room for all of it. */
    /* The escrow movement block shows the customer exactly what came out of
       escrow for materials and what came out when the job was completed. */
    if (doc.escrow) {
      if (y - 165 < BOTTOM3) newPage();
      section("Escrow activity");
      pair("Paid in by you", moneyPdf3(doc.escrow.funded));
      if (Number(doc.escrow.topUp) > 5e-3) pair("of which change order top-ups", moneyPdf3(doc.escrow.topUp));
      pair("Paid out for materials", moneyPdf3(doc.escrow.material));
      pair("Paid out on job completion", moneyPdf3(doc.escrow.completion));
      if (Number(doc.escrow.refund) > 5e-3) pair("Refunded to you for your savings", `-${moneyPdf3(doc.escrow.refund)}`);
      pair("Left in escrow", moneyPdf3(doc.escrow.left), { bold: true });
    }
    if (y - 200 < BOTTOM3) newPage();
    section("Totals");
    pair("Invoice subtotal", moneyPdf3(doc.subtotal));
    pair("GST (5%)", moneyPdf3(doc.gst));
    pair("Invoice total including GST", moneyPdf3(doc.total), { bold: true, gap: 15 });
    line2(2);
    ops.push(`0.478 0.235 0.082 RG 1.2 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
    line2(15);
    pair("Amount received", moneyPdf3(doc.paidNow), { size: 12, bold: true, gap: 16 });
    if (Number(doc.refund) > 5e-3) {
      pair("Refunded to you for your savings", `-${moneyPdf3(doc.refund)}`);
      pair("Net paid by you", moneyPdf3(doc.netPaid), { bold: true, gap: 14 });
    }
    pair("Paid to date", moneyPdf3(doc.paidToDate));
    if (Number(doc.balance) > 5e-3) pair("Balance remaining", moneyPdf3(doc.balance), { size: 11, bold: true, gap: 16 });
    else line2(12);
    line2(4);
    const partLabel = String(doc.partLabel || "");
    const topUpReceipt = /top-up/i.test(partLabel);
    const escrowFundedReceipt = /escrow funded/i.test(partLabel) || topUpReceipt;
    write(escrowFundedReceipt ? (topUpReceipt ? "Change order top-up paid into escrow. Thank you. It is released when the changed work is accepted." : "Paid into escrow. Thank you. The balance stays held until the work is accepted.") : Number(doc.balance) <= 5e-3 ? "Paid in full. Thank you." : "Thank you. The balance is due when the work is finished.", { size: 10, bold: true });
    line2(14);
    wrap(doc.note || "GST is shown separately above. This receipt matches the invoice on file and is issued by Tiger Striped.", 8.5, RIGHT4 - M4).forEach((row2) => {
      ensure(11);
      write(row2, { size: 8.5, color: PDF_BRAND.muted });
      line2(11);
    });
    const receiptTop = pdfPhotoObject(sitePhotoData(doc.sitePhotos || {}, "top"), "ImTop", "Top view of the house");
    if (receiptTop) {
      if (y - 205 < BOTTOM3) newPage();
      section("Top view of the house");
      const topBlock = invoiceTopPhotoBlock(receiptTop, { x: M4, top: y, width: 230 });
      ops.push(...topBlock.ops);
      y = topBlock.bottom - 8;
      images.push(receiptTop);
    }
    flushPage();
    /* Every sheet carries the same footer, and a receipt that runs past one page
       numbers them so the customer can see nothing is missing. */
    const footerLeft = `Tiger Striped - Alberta${(doc.gstNo || companyGstNo()) ? ` - GST no. ${doc.gstNo || companyGstNo()}` : ""}`;
    const pageCount = pages.length;
    const paged = pages.map((content, pageIndex) => {
      const footerRight = pageCount > 1 ? (pageIndex + 1 === pageCount ? `Thank you \xB7 Page ${pageIndex + 1} of ${pageCount}` : `Page ${pageIndex + 1} of ${pageCount}`) : "Thank you";
      return [
        content,
        ...pdfBrandFoot({ left: footerLeft, right: footerRight })
      ].join("\n");
    });
    return new Blob([pdfBytesFromPages(paged, pdfBrandImages(images), { title: `Receipt ${doc.id || "draft"}` })], { type: "application/pdf" });
  }
  /* The customer's escrow statement: every movement into and out of escrow,
     including change-order top-ups, in date order with a running balance. */
  function buildEscrowStatementPdf(data = {}) {
    const customer = data.customer || { name: "Customer" };
    const rows = Array.isArray(data.rows) ? data.rows : [];
    const summary = data.summary || {};
    const pages = [];
    let ops = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M4, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT4 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M4} ${y.toFixed(1)} m ${RIGHT4} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
    };
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: "Escrow statement \xB7 continued" });
      ops.push(...slim.ops);
      y = slim.bottom;
    };
    const ensure = (need = 14) => {
      if (y - need < BOTTOM3) newPage();
    };
    const shortDate = (value) => {
      const s = String(value || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      return new Date(`${s}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    };
    const cols = [[62, "left"], [58, "left"], [206, "left"], [58, "right"], [58, "right"], [62, "right"]];
    const atX = (i) => M4 + cols.slice(0, i).reduce((sum8, c) => sum8 + c[0], 0);
    const rowCells = (cells, { bold = false, size = 8.5, color = PDF_BRAND.ink } = {}) => {
      ensure(16);
      cells.forEach((cell, i) => {
        const col = cols[i];
        if (!col) return;
        const text = String(cell == null ? "" : cell);
        if (!text) return;
        const room = col[0] - 6;
        let out = text;
        if (textWidth(out, size, bold) > room) {
          while (out.length > 3 && textWidth(out, size, bold) > room - 8) out = out.slice(0, -1);
          out = `${out}..`;
        }
        const x = col[1] === "right" ? atX(i) + col[0] - textWidth(out, size, bold) : atX(i);
        write(out, { size, bold, x, color });
      });
      line2(size + 4.5);
    };
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write("Escrow statement", { size: 24, bold: true, font: "F3" });
    write(`As at ${shortDate(data.asOf || todayISO())}`, { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(16);
    if (data.period && data.period.label) {
      write(`Statement period: ${data.period.label}`, { size: 8.5, align: "right", color: PDF_BRAND.muted });
      line2(14);
    }
    write(customer.name || "Customer", { size: 11, bold: true });
    line2(14);
    if (customer.email) {
      write(customer.email, { size: 9, color: PDF_BRAND.muted });
      line2(12);
    }
    if (customer.address) {
      write(customer.address, { size: 9, color: PDF_BRAND.muted });
      line2(12);
    }
    line2(8);
    rule(12);
    rowCells(["DATE", "JOB", "MOVEMENT", "MONEY IN", "MONEY OUT", "BALANCE"], { bold: true, size: 7.5, color: PDF_BRAND.muted });
    rule(8);
    if (Math.abs(Number(summary.opening) || 0) > 5e-3) {
      rowCells(["", "", "Balance brought forward", "", "", moneyPdf3(summary.opening)], { color: PDF_BRAND.muted });
    }
    if (!rows.length) {
      rowCells(["", "", "No escrow movements yet", "", "", ""], { color: PDF_BRAND.muted });
    }
    rows.forEach((r) => {
      rowCells([
        shortDate(r.date),
        r.ref || "",
        r.desc || "Escrow movement",
        Number(r.inAmount) > 5e-3 ? moneyPdf3(r.inAmount) : "",
        Number(r.outAmount) > 5e-3 ? moneyPdf3(r.outAmount) : "",
        moneyPdf3(r.balance)
      ]);
    });
    rule(10);
    const periodActive = Boolean(data.period && (data.period.from || data.period.to));
    if (Number(summary.bill) > 5e-3) {
      rowCells(["", "", "Bill for the job", "", "", moneyPdf3(summary.bill)]);
      rowCells(["", "", "Your savings added on top", "", "", moneyPdf3(summary.savings)], { color: PDF_BRAND.muted });
      rowCells(["", "", "Price for this job into escrow", "", "", moneyPdf3(summary.quote)], { bold: true });
    }
    rowCells(["", "", periodActive ? "Paid in during this period" : "Paid in by you", moneyPdf3(summary.paidIn), "", ""], { bold: true });
    if (Number(summary.topUpPaid) > 5e-3) {
      rowCells(["", "", "of which change order top-ups", moneyPdf3(summary.topUpPaid), "", ""], { color: PDF_BRAND.muted });
    }
    rowCells(["", "", "Paid out for materials", "", moneyPdf3(summary.material), ""], { bold: true });
    rowCells(["", "", "Paid out on job completion", "", moneyPdf3(summary.completion), ""], { bold: true });
    if (Number(summary.refund) > 5e-3) {
      rowCells(["", "", "Refunded to you at completion", "", "", moneyPdf3(summary.refund)], { bold: true });
    }
    rowCells(["", "", "Still held", "", "", moneyPdf3(summary.held)], { bold: true, size: 9.5 });
    if (periodActive) {
      rowCells(["", "", "Balance at end of period", "", "", moneyPdf3(summary.closing)], { bold: true, size: 9.5 });
    }
    if (Number(summary.topUpDue) > 5e-3) {
      rowCells(["", "", "Change order top-up due", "", "", moneyPdf3(summary.topUpDue)], { color: PDF_BRAND.copperDeep, size: 9 });
    }
    line2(10);
    ensure(70);
    rule(14);
    wrap(data.note || "The exact material invoice is paid out for materials as the work runs. The balance is paid out when the job is complete and the final receipt is filed. Change order top-ups stay held until the job is complete.", 8.5, RIGHT4 - M4).forEach((rowText) => {
      write(rowText, { size: 8.5, color: PDF_BRAND.muted });
      line2(11);
    });
    write("Questions about this statement? Reply to the office and it will be looked at the same day.", { size: 8, color: PDF_BRAND.muted });
    line2(11);
    flushPage();
    const footerLeft = `Tiger Striped - Alberta${(data.gstNo || companyGstNo()) ? ` - GST no. ${data.gstNo || companyGstNo()}` : ""}`;
    const pageCount = pages.length;
    const paged = pages.map((content, pageIndex) => [
      content,
      ...pdfBrandFoot({ left: footerLeft, right: `Page ${pageIndex + 1} of ${pageCount}` })
    ].join("\n"));
    return new Blob([pdfBytesFromPages(paged, pdfBrandImages(), { title: `Escrow statement ${(data.customer && data.customer.name) || "customer"}` })], { type: "application/pdf" });
  }
  function escrowStatementPdfName(data = {}) {
    const who = String((data.customer && data.customer.name) || "customer").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "customer";
    const day = String(data.asOf || "").slice(0, 10) || "statement";
    return `Tiger-Striped-Escrow-Statement-${who}-${day}.pdf`;
  }
  function saveEscrowStatementPdf(data = {}) {
    const blob = new Blob([buildEscrowStatementPdf(data)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = escrowStatementPdfName(data);
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
    return a.download;
  }
  function receiptPdfName(doc = {}) {
    const id = String(doc.id || "receipt").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Receipt-${id}.pdf`;
  }
  /* A monthly subscription bill, issued when the seat plan is due and kept on
     file after payment. It uses the same invoice sheet as every other bill. */
  function buildSubscriptionInvoicePdf(doc = {}) {
    const round = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const amount = round(doc.amount);
    const gst = round(doc.gst);
    const total = doc.total != null ? round(doc.total) : round(amount + gst);
    const paidStatus = /^paid$/i.test(String(doc.status || ""));
    const period = doc.periodLabel || doc.period || "Monthly subscription";
    const plan = doc.plan || doc.lineLabel || `${doc.role || "Tiger Striped"} plan`;
    const lines = Array.isArray(doc.lines) && doc.lines.length
      ? doc.lines
      : [{ label: `${period} \xB7 ${plan}`, amount: paidStatus || !/free|trial|waived/i.test(String(doc.status || "")) ? amount : 0 }];
    const paid = paidStatus ? total : 0;
    return buildInvoicePdf({
      id: doc.id || "SUB-INVOICE",
      issued: doc.issued || doc.paidAt || (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10)),
      due: doc.due || doc.issued || (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10)),
      customer: doc.company || doc.customer || doc.person || "Tiger Striped customer",
      email: doc.email || "",
      workOrderId: doc.invoiceRef || "",
      trade: "",
      lines,
      subtotal: paidStatus ? amount : (Number(doc.total) === 0 ? 0 : amount),
      gst: Number(doc.total) === 0 ? 0 : gst,
      total,
      paid,
      balance: Math.max(0, round(total - paid)),
      status: paidStatus ? "paid" : "due",
      payNote: doc.payNote || "Pay from partner funds or by card in the Tiger Striped portal, or send Interac e-Transfer to office@tigerstriped.ca with the invoice number as the memo. GST is shown separately above."
    });
  }
  function subscriptionInvoicePdfName(doc = {}) {
    const id = String(doc.id || "subscription-invoice").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Subscription-Invoice-${id}.pdf`;
  }
  /* A receipt for one paid subscription period. The body is the standard
     Tiger Striped receipt sheet, so it matches customer receipts. */
  function buildSubscriptionReceiptPdf(doc = {}) {
    const round = (v) => Math.round((Number(v) || 0) * 100) / 100;
    const gross = round(doc.total != null ? doc.total : doc.amount);
    const gst = round(doc.gst);
    const amount = round(doc.amount != null && doc.total != null ? doc.amount : gross - gst);
    const paid = doc.paid != null ? round(doc.paid) : gross;
    const period = doc.periodLabel || doc.period || "Monthly subscription";
    const plan = doc.plan || doc.lineLabel || `${doc.role || "Tiger Striped"} plan`;
    const lines = Array.isArray(doc.lines) && doc.lines.length
      ? doc.lines
      : [{ label: `${period} \xB7 ${plan}`, amount }];
    return buildReceiptPdf({
      id: doc.id || "SUB-RECEIPT",
      paidAt: doc.paidAt || doc.at || (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10)),
      customer: doc.company || doc.customer || doc.person || "Tiger Striped customer",
      address: doc.email || "",
      invoiceId: doc.invoiceId || "",
      method: doc.method || "Partner funds",
      partLabel: doc.partLabel || "Subscription payment",
      lines,
      subtotal: amount,
      gst,
      total: gross,
      paidNow: paid,
      paidToDate: paid,
      balance: 0,
      note: doc.note || "Paid in full. Thank you. GST is shown separately above. This receipt matches the subscription invoice on file and is issued by Tiger Striped."
    });
  }
  function subscriptionReceiptPdfName(doc = {}) {
    const id = String(doc.id || "subscription-receipt").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Subscription-Receipt-${id}.pdf`;
  }

