  // files/js/workorder-pdf.js
  var PAGE_W3 = 612;
  var M3 = 54;
  var RIGHT3 = PAGE_W3 - M3;
  var BOTTOM2 = 78;
  var dateLabel = (value) => {
    const bare = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const d = value ? new Date(bare ? `${value}T12:00:00Z` : value) : /* @__PURE__ */ new Date();
    if (!Number.isFinite(d.getTime())) return "";
    return d.toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: bare ? "UTC" : "America/Edmonton" });
  };
  function workOrderPdfString(doc = {}) {
    /* Fall back to the live bid fee only when a caller does not pass the fee. */
    const liveFee = (() => {
      try {
        if (typeof get === "function" && typeof withGst === "function") return withGst(get().roofing?.bidFee);
      } catch {}
      return { base: 8.5, gst: 0.43, total: 8.93 };
    })();
    const feeText = (value, fallback) => value || `$${(Number(fallback) || 0).toFixed(2)}`;
    let ops = [];
    const pages = [];
    let y = 660;
    const write = (value, { size = 10, bold = false, x = M3, align = "left", color = PDF_BRAND.ink, yy = null, font = null } = {}) => {
      if (value == null || value === "") return;
      const fontId = font || (bold ? "F2" : "F1");
      const xx = align === "right" ? RIGHT3 - textWidth(value, size, bold, fontId) : x;
      ops.push(`BT ${color} rg /${fontId} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 13) => {
      y -= gap;
    };
    const rule = (gap = 10) => {
      ops.push(`${PDF_BRAND.line} RG 0.8 w ${M3} ${y.toFixed(1)} m ${RIGHT3} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      pages.push(ops.join("\n"));
      ops = [];
    };
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: `${doc.id || "WORK ORDER"} \xB7 WORK ORDER continued` });
      ops.push(...slim.ops);
      y = slim.bottom;
    };
    const ensure3 = (need = 24) => {
      if (y - need < BOTTOM2) newPage();
    };
    const section = (title) => {
      if (y < BOTTOM2 + 54) newPage();
      line2(3);
      ops.push(`${PDF_BRAND.copper} RG 1.2 w ${M3} ${y.toFixed(1)} m ${RIGHT3} ${y.toFixed(1)} l S`);
      line2(14);
      write(String(title).toUpperCase(), { size: 8, bold: true, color: PDF_BRAND.copperDeep });
      line2(12);
    };
    const row2 = (label, value) => {
      if (!value) return;
      ensure3(14);
      write(label, { size: 9.5, color: PDF_BRAND.muted });
      write(value, { size: 9.5, align: "right" });
      line2(12.5);
    };
    const para = (text, { size = 9, color = PDF_BRAND.ink, gap = 11.5 } = {}) => {
      wrap(text, size, RIGHT3 - M3).forEach((textLine) => {
        ensure3(gap + 2);
        write(textLine, { size, color });
        line2(gap);
      });
    };
    const bullets2 = (items) => (Array.isArray(items) ? items : []).forEach((item) => {
      const lines = wrap(item, 9, RIGHT3 - M3 - 12);
      if (y - Math.max(12, lines.length * 11.5) < BOTTOM2) newPage();
      lines.forEach((textLine, i) => {
        if (i === 0) write("-", { size: 9, color: PDF_BRAND.muted });
        write(textLine, { size: 9, x: M3 + 12, color: PDF_BRAND.ink });
        line2(11.5);
      });
    });
    /* The material order prints as a table with a Finish column, so the partner and the
       supplier see the finish (and the matching trim) beside the count. Rows can be plain
       text from an older job: those still print as bullets. */
    const materialsTable = (items) => {
      const hasFinish = items.some((it) => it && typeof it === "object" && it.finish);
      const qtyW = 112;
      const finW = 112;
      const finX = RIGHT3 - qtyW - finW - 10;
      const itemW = hasFinish ? finX - M3 - 12 : RIGHT3 - M3 - qtyW - 10;
      const head = () => {
        if (y - 34 < BOTTOM2) newPage();
        write("ITEM", { size: 7.2, bold: true, color: PDF_BRAND.muted });
        if (hasFinish) write("FINISH", { size: 7.2, bold: true, color: PDF_BRAND.muted, x: finX });
        write("ORDER QTY", { size: 7.2, bold: true, align: "right", color: PDF_BRAND.muted });
        line2(5);
        rule(9);
      };
      const rows = items.map((it) => {
        const row = typeof it === "string" ? { name: it, note: "", finish: "", qty: "" } : it;
        const nameLines = wrap(row.name || "", 9, itemW, true);
        const noteLines = row.note ? wrap(row.note, 7.6, itemW) : [];
        const finLines = hasFinish ? (row.finish ? wrap(row.finish, 7.8, finW) : ["\u2014"]) : [];
        const qtyLines = row.qty ? wrap(row.qty, 9, qtyW, true) : [];
        const nameH = nameLines.length * 11;
        const noteH = noteLines.length ? noteLines.length * 9.4 + 1 : 0;
        const contentH = Math.max(nameH + noteH, finLines.length * 9.6, qtyLines.length * 10.6, 9);
        return { row, nameLines, noteLines, finLines, qtyLines, nameH, contentH, h: contentH + 3 };
      });
      head();
      rows.forEach((r) => {
        if (y - r.h < BOTTOM2) head();
        const topY = y;
        let yy = topY;
        r.nameLines.forEach((ln) => {
          write(ln, { size: 9, bold: true, yy });
          yy -= 11;
        });
        let ny = topY - r.nameH + 1.5;
        r.noteLines.forEach((ln) => {
          write(ln, { size: 7.6, color: PDF_BRAND.muted, yy: ny });
          ny -= 9.4;
        });
        let fy = topY;
        r.finLines.forEach((ln) => {
          write(ln, { size: 7.8, color: r.row.finish ? PDF_BRAND.ink : PDF_BRAND.muted, x: finX, yy: fy });
          fy -= 9.6;
        });
        let qy = topY;
        r.qtyLines.forEach((ln) => {
          write(ln, { size: 9, bold: true, align: "right", yy: qy });
          qy -= 10.6;
        });
        const lineY = topY - r.h + 1;
        ops.push(`${PDF_BRAND.line} RG 0.6 w ${M3} ${lineY.toFixed(1)} m ${RIGHT3} ${lineY.toFixed(1)} l S`);
        y = topY - r.h;
      });
      line2(4);
    };
    /* The scan code sits in the free column beside the overhead photo when there is
       room, so it never lands alone on a last page with nothing else on it. */
    let qrPlaced = false;
    const qrCard = (x, top, width) => {
      if (!doc.jobUrl) return;
      const qrSize = 78;
      write("SCAN FOR THIS JOB", { size: 7.5, bold: true, color: PDF_BRAND.muted, x, yy: top - 8 });
      ops.push(pdfQrOps(doc.jobUrl, { x, y: top - 14 - qrSize, size: qrSize }));
      let ty = top - 14 - qrSize - 12;
      write("Point a phone camera at the code", { size: 8.6, bold: true, x, yy: ty });
      ty -= 11;
      wrap("It opens this job in the app: the progress, the crew's photos and the safety papers. No password and no price is in the code.", 8, width).forEach((line) => {
        write(line, { size: 8, x, yy: ty, color: PDF_BRAND.muted });
        ty -= 9.6;
      });
      qrPlaced = true;
    };
    const sheetPhotos = pdfSheetPhotos(doc);
    const sheetStreet = sheetPhotos.find((p) => p.name === "Im1") || null;
    const sheetTop = sheetPhotos.find((p) => p.name === "Im2") || null;
    const sheetPlan = sheetPhotos.find((p) => p.name === "Im3") || null;
    const sheet3d = sheetPhotos.find((p) => p.name === "Im4") || null;
    /* The crew's own photographs come off the job as JPEGs and go on the sheet as
       they were sent. Four at most: a printed work order still has to be a work order
       and not a photo album. */
    const crewImages = (Array.isArray(doc.crewPhotos) ? doc.crewPhotos : [])
      .map((photo, index) => {
        const image = pdfPhotoObject(photo && photo.data, `Crew${index + 1}`, (photo && photo.note) || "Crew photo");
        if (!image) return null;
        return { ...image, note: String((photo && photo.note) || ""), crew: String((photo && photo.crew) || "Crew"), at: (photo && photo.at) || "" };
      })
      .filter(Boolean)
      .slice(0, 4);
    const printedNotes = new Set(crewImages.map((p) => p.note).filter(Boolean));
    /* A note that already sits under its own picture is not repeated in the list. */
    const photoNotes = (Array.isArray(doc.photoNotes) ? doc.photoNotes.filter((p) => p && p.note) : []).filter((p) => !printedNotes.has(p.note));
    const textOp = (value, x, top, size, color = PDF_BRAND.ink) =>
      `BT ${color} rg /F1 ${size} Tf 1 0 0 1 ${Number(x).toFixed(1)} ${Number(top).toFixed(1)} Tm (${pdfText(value)}) Tj ET`;
    /* One crew picture with its note underneath, both inside its half of the page. */
    const crewPhotoBlock = (photo, { x = M3, top = 700, width = 250 } = {}) => {
      const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
      const h = Math.min(190, Math.max(110, Math.round(width * ratio)));
      const left = Number(x).toFixed(1);
      const out = [`q ${Number(width).toFixed(1)} 0 0 ${h} ${left} ${(Number(top) - h).toFixed(1)} cm /${photo.name} Do Q`];
      let foot = Number(top) - h - 11;
      const who = [photo.crew || "Crew", photo.at ? dateLabel(photo.at) : ""].filter(Boolean).join(" \xB7 ");
      out.push(textOp(who, x, foot, 7.5, PDF_BRAND.muted));
      foot -= 10;
      if (photo.note) {
        wrap(photo.note, 8.5, width).slice(0, 3).forEach((line) => {
          out.push(textOp(line, x, foot, 8.5, PDF_BRAND.ink));
          foot -= 10;
        });
      }
      return { ops: out, bottom: foot };
    };
    /* The satellite view, the dimensioned blueprint and the 3D drawing come off the job
       and head this sheet, so the partner sees the same three roof pictures as the
       customer. Under them sit the crew's own photos and the notes typed with them, so
       the partner reading the paper gets the same words the office sees in the app. */
    const photosBlock = () => {
      const roofPictures = [sheetPlan, sheet3d].filter(Boolean);
      if (!sheetStreet && !sheetTop && !roofPictures.length && !photoNotes.length && !crewImages.length) return;
      const photoWidth = RIGHT3 - M3;
      const heading = sheetStreet || sheetTop ? "The house and roof" : roofPictures.length ? "Roof drawings" : "Photos from the crew";
      section(heading);
      /* The satellite top view is the main picture on the sheet; the street front is
         printed at full width when it is there. */
      const topWidth = Math.min(320, photoWidth);
      [sheetStreet, sheetTop].filter(Boolean).forEach((photo) => {
        const isTop = photo.name === "Im2";
        const width = isTop ? topWidth : photoWidth;
        const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.75;
        if (y - (Math.round(width * ratio) + 36) < BOTTOM2) newPage();
        const topY = y;
        const block = (isTop ? pdfTopPhotoBlock : pdfStreetPhotoBlock)(photo, { x: M3, top: y, width });
        ops.push(...block.ops);
        if (isTop) {
          const sideX = M3 + width + 16;
          const sideW = RIGHT3 - sideX;
          if (sideW >= 130) qrCard(sideX, topY, sideW);
        }
        y = block.bottom - 14;
      });
      if (roofPictures.length) {
        /* The blueprint and the 3D drawing sit side by side when both are there. The
           blueprint carries every side dimension and the pitch; the 3D drawing shows
           the roof shape the same way the studio does. */
        if (roofPictures.length === 2 && photoWidth >= 400) {
          const gap = 14;
          const cellW = (photoWidth - gap) / 2;
          const ratio = Math.min(...roofPictures.map((p) => (Number(p.height) > 0 ? Number(p.height) / Number(p.width || 1) : 0.6875)));
          if (y - (Math.round(cellW * ratio) + 44) < BOTTOM2) newPage();
          let rowBottom = y;
          roofPictures.forEach((photo, i) => {
            const block = pdfSheetPhotoBlock(photo, { x: M3 + i * (cellW + gap), top: y, width: cellW });
            ops.push(...block.ops);
            rowBottom = Math.min(rowBottom, block.bottom);
          });
          y = rowBottom - 12;
        } else {
          roofPictures.forEach((photo) => {
            const width = Math.min(360, photoWidth);
            const ratio = Number(photo.height) > 0 ? Number(photo.height) / Number(photo.width || 1) : 0.6875;
            if (y - (Math.round(width * ratio) + 44) < BOTTOM2) newPage();
            const block = pdfSheetPhotoBlock(photo, { x: M3, top: y, width });
            ops.push(...block.ops);
            y = block.bottom - 14;
          });
        }
      }
      if (crewImages.length) {
        ensure3(40);
        line2(2);
        write("PHOTOS FROM THE CREW", { size: 8, bold: true, color: PDF_BRAND.copperDeep });
        line2(14);
        const gap = 12;
        const cellW = (RIGHT3 - M3 - gap) / 2;
        for (let i = 0; i < crewImages.length; i += 2) {
          const pair = crewImages.slice(i, i + 2);
          if (y - 150 < BOTTOM2) newPage();
          let rowBottom = y;
          pair.forEach((photo, col) => {
            const block = crewPhotoBlock(photo, { x: M3 + col * (cellW + gap), top: y, width: cellW });
            ops.push(...block.ops);
            rowBottom = Math.min(rowBottom, block.bottom);
          });
          y = rowBottom - 12;
        }
      }
      if (photoNotes.length) {
        ensure3(30);
        line2(4);
        write("WHAT THE CREW WROTE WITH THE PHOTOS", { size: 8, bold: true, color: PDF_BRAND.copperDeep });
        line2(13);
        photoNotes.forEach((entry, index) => {
          const who = [entry.crew || "Crew", entry.at ? dateLabel(entry.at) : ""].filter(Boolean).join(" \xB7 ");
          ensure3(32);
          write(`${index + 1}.`, { size: 9, color: PDF_BRAND.muted });
          write(who, { size: 8, align: "right", color: PDF_BRAND.muted });
          line2(12);
          wrap(entry.note, 9.5, RIGHT3 - M3 - 14).forEach((textLine) => {
            ensure3(13);
            write(textLine, { size: 9.5, x: M3 + 14 });
            line2(12.5);
          });
          line2(3);
        });
        para(crewImages.length
          ? "Any other notes the crew sent with their photos, in the order they arrived."
          : "These are the notes the crew sent with their photos. The pictures themselves stay on the job in the app.", { size: 8, color: PDF_BRAND.muted, gap: 10.5 });
      }
      y -= 6;
    };
    /* Sign-in copper letterhead: TS mark, wordmark and office details on a dark band. */
    const office = pdfOfficeDetails();
    const brand = pdfBrandHeader({ office });
    ops.push(...brand.ops);
    y = brand.bottom;
    write(doc.id || "DRAFT", { size: 23, bold: true, font: "F3" });
    write(doc.posted || doc.createdAt ? `WORK ORDER \xB7 ${dateLabel(doc.posted || doc.createdAt)}` : "WORK ORDER", { size: 9, align: "right", color: PDF_BRAND.muted });
    line2(24);
    write("THE SITE", { size: 7.5, bold: true, color: PDF_BRAND.copperDeep });
    line2(13);
    wrap(doc.address || "Address pending", 12, RIGHT3 - M3, true).forEach((row2) => {
      write(row2, { size: 12, bold: true });
      line2(14);
    });
    const place = [doc.city, doc.postal].map((v) => String(v || "").trim()).filter((v) => v && !/^[-\u2013\u2014.]+$/.test(v)).join(", ");
    if (place) {
      write(place, { size: 9.5 });
      line2(12);
    }
    const facts = [doc.trade, doc.finishName ? `Finish: ${doc.finishName}` : "", doc.product].filter(Boolean).join(" \xB7 ");
    if (facts) {
      write(facts, { size: 9.5, color: PDF_BRAND.muted });
      line2(12);
    }
    if (doc.customer) {
      write(`Customer on file: ${doc.customer}`, { size: 9, color: PDF_BRAND.muted });
      line2(12);
    }
    section("Measured quantities");
    row2("Billed quantity", doc.quantity);
    if (doc.measured) row2("Measured", doc.measured);
    if (doc.extra) row2("Takeoff", doc.extra);
    if (doc.runs) {
      line2(2);
      para(doc.runs, { size: 8.5, color: PDF_BRAND.muted });
    }
    photosBlock();
    if (doc.baf) {
      section("Your bidding range");
      row2(`Highest rate (ceiling) / ${doc.unit || "unit"}`, doc.ceiling);
      if (doc.closes) row2("Bids close", doc.closes);
      para(
        "The ceiling is the labour budget for this job. The office\u2019s lowest accepted rate is private and is not printed here: a bid under it loses the auction, so bid the lowest rate the work is actually worth to you. The lowest bid at or above that private rate wins at that price, and each partner places one sealed bid.",
        { size: 8.5, color: PDF_BRAND.muted }
      );
    }
    if (Array.isArray(doc.materials) && doc.materials.length) {
      section(`Materials Tiger Striped delivers to site (${doc.materials.length} lines)`);
      if (typeof doc.materials[0] === "object") materialsTable(doc.materials);
      else bullets2(doc.materials);
      para(
        "Counts are the full order for this job, not a sample: everything on this list is delivered to site before the crew starts. Check the delivery against it and message the office the same day if anything is short.",
        { size: 8.5, color: PDF_BRAND.muted }
      );
    } else {
      section("Materials Tiger Striped delivers to site");
      para(
        "The material order for this job is still being confirmed. Ask the office for the pack counts before you price the labour.",
        { size: 8.5, color: PDF_BRAND.muted }
      );
    }
    if (doc.workScope) {
      section("Scope of work");
      bullets2(String(doc.workScope).split(/\r?\n/).map((x) => x.trim().replace(/^[-*\u2022]\s*/, "")).filter(Boolean));
      line2(2);
    }
    section("What the crew does");
    bullets2(doc.scope);
    line2(2);
    para(
      "Tiger Striped supplies the materials and delivers them to site. You supply the crew, the labour, consumables, small tools, fall protection and safety gear. Materials delivered to site stay Tiger Striped\u2019s property until they are installed.",
      { size: 8.5, color: PDF_BRAND.muted }
    );
    section("How the bidding works");
    bullets2(doc.baf ? [
      `One sealed best-and-final bid per partner, at or under the published ceiling of ${doc.ceiling || "the ceiling"} per ${doc.unit || "unit"}. After the first sealed bid, 1 super token adds one extra sealed bid, so two sealed bids can stand from the same partner. The office\u2019s lowest accepted rate is private, and the lowest bid at or above it wins at that price.`,
      `Up to ${doc.bidders || 5} partners can bid. Every other bid stays sealed for the whole auction.`,
      "You may change your number before the window closes at no extra fee, and no bid is ever placed for you. Passing is free.",
      `Each job costs ${feeText(doc.feeBase, liveFee.base)} + ${feeText(doc.feeGst, liveFee.gst)} GST (${feeText(doc.feeTotal, liveFee.total)}) once. A revision costs nothing. One extra sealed bid costs 1 super token.`,
      `The window is ${doc.windowHours || 24} hours from posting${doc.closes ? `, closing ${doc.closes}` : ""}.`,
      "If two bids tie, a bid paid or covered by a super token wins. After that, the job goes to the higher-rated partner, then to the better on-time record, then to the earlier bid."
    ] : [
      "Name any rate at or under your own last bid, or under the posted price on your first bid, down to the office floor \u2014 there is no percentage step. The rate you post is the rate you are paid on the measured quantity above.",
      `Up to ${doc.bidders || 5} partners can bid. The lowest rate stays sealed from the other bidders for the whole auction.`,
      `Each bid costs ${feeText(doc.feeBase, liveFee.base)} + ${feeText(doc.feeGst, liveFee.gst)} GST (${feeText(doc.feeTotal, liveFee.total)}). Passing is free.`,
      "If two partners finish on the same rate, a bid paid or covered by a super token wins. After that, the job goes to the higher-rated partner, then to the better on-time record, and only then to the earlier bid.",
      "Bidding closes a random 5\u201310 hours after posting. The exact close is not shown to anyone."
    ]);
    section("Before you bid");
    para(
      "Confirm your WCB clearance, liability insurance and crew size are current. Work stops in rain, frost or high wind \u2014 that is a delay, not a change to your rate. If anything on site differs from this work order, message the office before you bid.",
      { size: 8.5, color: PDF_BRAND.muted }
    );
    if (doc.jobUrl && !qrPlaced) {
      /* No top photo to sit beside: compact block at the end, the code and its lines
         sharing one row so it fits the white space at the foot of the last page. */
      const qrSize = 54;
      if (y - (qrSize + 18) < BOTTOM2) newPage();
      line2(4);
      rule(6);
      ops.push(pdfQrOps(doc.jobUrl, { x: M3, y: y - qrSize, size: qrSize }));
      const tx = M3 + qrSize + 12;
      write("SCAN FOR THIS JOB", { size: 8, bold: true, color: PDF_BRAND.muted, x: tx, yy: y - 8 });
      write("Point a phone camera at the code", { size: 9, bold: true, x: tx, yy: y - 21 });
      write("It opens this job in the app: the progress, the crew's photos and the safety papers.", { size: 8.5, x: tx, yy: y - 33, color: PDF_BRAND.muted });
      write("No password and no price is in the code.", { size: 8.5, x: tx, yy: y - 45, color: PDF_BRAND.muted });
      y -= qrSize + 8;
    }
    flushPage();
    /* The footer and the page number sit on every page, so a work order printed for
       the crew is never a stray sheet with no job number on it. */
    const pageCount = pages.length;
    const paged = pages.map((content, pageIndex) => {
      const pageLabel = `Page ${pageIndex + 1} of ${pageCount}`;
      return [
        content,
        ...pdfBrandFoot({
          left: "Tiger Striped \xB7 Alberta \xB7 work order for bidding partners",
          left2: "No customer pricing on this document",
          right: pageLabel
        })
      ].join("\n");
    });
    return pdfBytesFromPages(paged, pdfBrandImages([...sheetPhotos, ...crewImages]), { title: `Work order ${doc.id || "draft"}` });
  }
  function buildWorkOrderPdf(doc = {}) {
    return new Blob([workOrderPdfString(doc)], { type: "application/pdf" });
  }
  function workOrderPdfBase64(doc = {}) {
    return pdfBase64(workOrderPdfString(doc));
  }
  function workOrderPdfName(doc = {}) {
    const id = String(doc.id || "work-order").replace(/[^A-Za-z0-9._-]+/g, "-");
    return `Tiger-Striped-Work-Order-${id}.pdf`;
  }
  function openWorkOrderPdf(blob, filename) {
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (win) {
      try {
        win.opener = null;
      } catch {
      }
    } else {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
    return url;
  }

