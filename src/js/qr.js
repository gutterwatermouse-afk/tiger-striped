  // files/js/qr.js
  /* QR codes without a network call: one encoder, one renderer for the screen and
     one set of PDF drawing instructions, so a quote can be printed and scanned
     straight off the paper. */
  var qrMatrix = (text) => {
    try {
      const qr = qrcode(0, "M");
      qr.addData(String(text || ""));
      qr.make();
      const size = qr.getModuleCount();
      return { size, dark: (row, col) => qr.isDark(row, col) };
    } catch (err) {
      return null;
    }
  };
  /* The matrix as an inline SVG, quiet zone included, so it stays sharp on paper. */
  var qrSvg = (text, { px = 132, quiet = 4, label = "QR code" } = {}) => {
    const m = qrMatrix(text);
    if (!m) return "";
    const total = m.size + quiet * 2;
    const cells = [];
    for (let row = 0; row < m.size; row += 1) {
      for (let col = 0; col < m.size; col += 1) {
        if (m.dark(row, col)) cells.push(`M${col + quiet} ${row + quiet}h1v1h-1z`);
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" role="img" aria-label="${esc(label)}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${cells.join("")}" fill="#000000"/></svg>`;
  };
  /* A link inside the app, built from wherever the app is running, so a code printed
     today still opens the same thing after the site moves. */
  var qrLink = (path) => `${location.origin}${location.pathname}#/${String(path || "").replace(/^#?\/*/, "")}`;
  /* The body of every code card: the code, what it opens, and a print and copy button. */
  var qrBodyHtml = ({ title, blurb = "", link, foot = "" }) => `<div class="qr-card-data" data-qr-link="${esc(link)}" data-qr-title="${esc(title)}">
      <div class="qr-card">
        <div class="qr-card-mark">${qrSvg(link, { px: 176, label: title })}</div>
        <div class="qr-card-text">
          <div class="qr-card-title">${esc(title)}</div>
          <div class="small muted">${blurb}</div>
          <div class="tiny dim qr-card-link">${esc(link)}</div>
          ${foot ? `<div class="note mt10">${foot}</div>` : ""}
        </div>
      </div>
      <div class="btn-row mt14">
        <button type="button" class="btn sm primary" data-qr-full>${icon("eye")}Show on screen</button>
        <button type="button" class="btn sm ghost" data-qr-print>${icon("file")}Print this card</button>
        <button type="button" class="btn sm ghost" data-qr-copy>${icon("send")}Copy the link</button>
      </div>
    </div>`;
  /* A code big enough to scan from across a desk, held up on the screen instead of printed:
     the tablet on the counter, the phone in the truck, the monitor in the office. */
  var qrShowFull = (title, link) => {
    const old = document.getElementById("qr-fullscreen");
    if (old) old.remove();
    if (!link) return;
    const el = document.createElement("div");
    el.id = "qr-fullscreen";
    el.className = "qr-fullscreen";
    el.innerHTML = `<div class="qr-fullscreen-card">
      <div class="qr-fullscreen-title">${esc(title || "Scan this code")}</div>
      <div class="qr-fullscreen-mark">${qrSvg(link, { px: 360, label: title || "QR code" })}</div>
      <div class="qr-fullscreen-link">${esc(link)}</div>
      <div class="qr-fullscreen-hint">Point a phone camera at the code \xB7 tap anywhere to close</div>
    </div>`;
    document.body.appendChild(el);
    const onKey = (ev) => {
      if (ev.key === "Escape") close();
    };
    const close = () => {
      el.remove();
      document.removeEventListener("keydown", onKey);
    };
    el.addEventListener("click", close);
    document.addEventListener("keydown", onKey);
  };
  /* Printing is a clean sheet: the code, its title and the link, nothing else on it. */
  var qrPrintCard = (title, link) => {
    const old = document.getElementById("qr-print-sheet");
    if (old) old.remove();
    document.body.classList.remove("printing-qr");
    const sheet = document.createElement("div");
    sheet.id = "qr-print-sheet";
    sheet.className = "qr-print-sheet";
    sheet.innerHTML = `<div class="qr-print-title">${esc(title)}</div>${qrSvg(link, { px: 420, label: title })}<div class="qr-print-link">${esc(link)}</div><div class="qr-print-foot">Tiger Striped \xB7 scan with a phone camera</div>`;
    document.body.appendChild(sheet);
    document.body.classList.add("printing-qr");
    const cleanup = () => {
      document.getElementById("qr-print-sheet")?.remove();
      document.body.classList.remove("printing-qr");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };
  /* Every code on the screen on one printable sheet: two to a row, each card kept
     whole, with the name and the link written under the code. */
  var qrPrintAll = (items) => {
    const seen = /* @__PURE__ */ new Set();
    const list = (Array.isArray(items) ? items : []).filter((item) => {
      const link = String(item && item.link || "").trim();
      if (!link || seen.has(link)) return false;
      seen.add(link);
      return true;
    });
    if (!list.length) return toast("No codes to print", "There is nothing on this page yet.", "warn");
    const old = document.getElementById("qr-print-sheet");
    if (old) old.remove();
    document.body.classList.remove("printing-qr");
    const sheet = document.createElement("div");
    sheet.id = "qr-print-sheet";
    sheet.className = "qr-print-sheet qr-print-all";
    sheet.innerHTML = list.map((item) => `<div class="qr-print-cell">
        <div class="qr-print-title">${esc(item.title || "Scan this code")}</div>
        ${qrSvg(item.link, { px: 240, label: item.title || "QR code" })}
        <div class="qr-print-link">${esc(item.link)}</div>
        ${item.note ? `<div class="qr-print-foot">${esc(item.note)}</div>` : ""}
      </div>`).join("") + `<div class="qr-print-all-foot">Tiger Striped \xB7 ${list.length} code${list.length === 1 ? "" : "s"} \xB7 scan with a phone camera</div>`;
    document.body.appendChild(sheet);
    document.body.classList.add("printing-qr");
    const cleanup = () => {
      document.getElementById("qr-print-sheet")?.remove();
      document.body.classList.remove("printing-qr");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };
  document.addEventListener("click", (e) => {
    const allBtn = e.target.closest("[data-qr-print-all]");
    if (allBtn) {
      const items = [...document.querySelectorAll("[data-qr-link]")].map((el) => ({
        title: el.getAttribute("data-qr-title") || "",
        link: el.getAttribute("data-qr-link") || ""
      }));
      qrPrintAll(items);
      return;
    }
    const fullBtn = e.target.closest("[data-qr-full]");
    if (fullBtn) {
      const holder = fullBtn.closest("[data-qr-link]") || fullBtn;
      qrShowFull(holder.getAttribute("data-qr-title") || "", holder.getAttribute("data-qr-link") || "");
      return;
    }
    const printBtn = e.target.closest("[data-qr-print]");
    if (printBtn) {
      const holder = printBtn.closest("[data-qr-link]");
      if (holder) qrPrintCard(holder.getAttribute("data-qr-title") || "Scan this code", holder.getAttribute("data-qr-link") || "");
      return;
    }
    const copyBtn = e.target.closest("[data-qr-copy]");
    if (copyBtn) {
      const holder = copyBtn.closest("[data-qr-link]");
      const link = holder?.getAttribute("data-qr-link") || "";
      if (!link) return;
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(link).then(() => toast("Link copied", "Paste it into a text or an email.", "ok")).catch(() => toast("Copy failed", link, "warn"));
      else toast("Link", link, "info");
    }
  });
