  // files/js/celebrations.js
  /* A ten-second cut screen for the two moments the floor stops for: a partner
     winning an auction, and a sale closing when the customer signs. The cuts are
     deliberately different films, not one film with another title: the auction is
     a low, amber camera push on a tiger pinning the money bag; the sale settles
     into cream daylight with the signed contract. Either plays over any screen,
     for the office, sales associates and partners. tb872: the winning tiger
     pictures stay on screen for another 5 seconds on top of the original 5. */
  var CUT_SECONDS = 10;
  var CUT_ROLES = ["admin", "sales", "contractor", "customer"];
  var CUT_SCENES = {
    auction: {
      kicker: "Auction closed \xB7 Tiger Striped",
      title: "Auction winner!",
      art: "./photos/cut-auction.webp?v=tb409",
      mp4: "./photos/cut-auction.mp4?v=tb409",
      webm: "./photos/cut-auction.webm?v=tb409",
      alt: "A tiger pinning the money bag on the auction room floor",
      code: "TSF CUT 001 \xB7 AUCTION",
      fallback: "The winning bid takes the job."
    },
    sale: {
      kicker: "Contract signed \xB7 Tiger Striped",
      title: "Sale closed!",
      art: "./photos/cut-sale.webp?v=tb409",
      mp4: "./photos/cut-sale.mp4?v=tb409",
      webm: "./photos/cut-sale.webm?v=tb409",
      alt: "A tiger beside the signed contract and the money bag",
      code: "TSF CUT 002 \xB7 SALE",
      fallback: "The contract is signed and filed."
    }
  };
  var cutTimer = 0;
  var cutGapTimer = 0;
  var cutQueue = [];
  var cutCurrentKey = "";
  var cutKey = (event) => {
    if (event.key === "Escape") cutClose();
  };
  /* Two moments can land together. A second cut waits in line instead of being
     dropped, so the partner win and the sales associate's sale both get their
     ten seconds. Skip clears the line; letting a film finish plays the next. */
  var cutClose = ({ playNext = false } = {}) => {
    if (cutTimer) {
      clearTimeout(cutTimer);
      cutTimer = 0;
    }
    if (cutGapTimer) {
      clearTimeout(cutGapTimer);
      cutGapTimer = 0;
    }
    const node = document.getElementById("celebration-cut");
    if (!node) {
      if (!playNext) cutQueue = [];
      return;
    }
    node.remove();
    document.body.classList.remove("cut-open");
    document.removeEventListener("keydown", cutKey);
    cutCurrentKey = "";
    if (!playNext) {
      cutQueue = [];
      return;
    }
    const next = cutQueue.shift();
    if (!next) return;
    /* Leave a short breath between films so the next one starts as its own cut,
       not as a frame swap inside the first. */
    cutGapTimer = setTimeout(() => {
      cutGapTimer = 0;
      openCelebration(next.kind, next.detail, true);
    }, 150);
  };
  var cutSparks = (kind) => {
    const count = kind === "auction" ? 16 : 12;
    const rows = [];
    for (let i = 0; i < count; i++) {
      const left = Math.round((i * 37 + 11) % 96) + 2;
      const delay = Math.round((i * 0.17 + (i % 3) * 0.21) * 100) / 100;
      const size = Math.round((kind === "auction" ? 3 : 5) + (i % 4) * 1.5);
      const drift = Math.round((i % 2 === 0 ? 1 : -1) * (8 + (i % 5) * 6));
      rows.push(`<span style="left:${left}%;--delay:${delay}s;--size:${size}px;--drift:${drift}px"></span>`);
    }
    return `<div class="cut-sparks ${kind === "auction" ? "cut-embers" : "cut-papers"}" aria-hidden="true">${rows.join("")}</div>`;
  };
  var openCelebration = (kind, detail = {}, fromQueue = false) => {
    const s2 = typeof get === "function" ? get() : null;
    if (!s2 || !s2.auth || s2.auth.signedOut) return false;
    if (!CUT_ROLES.includes(s2.role)) return false;
    const scene = CUT_SCENES[kind];
    if (!scene) return false;
    if (!fromQueue && document.getElementById("celebration-cut")) {
      const key = [kind, detail.company, detail.customer, detail.soldBy, detail.job, detail.total].join("|");
      if (key === cutCurrentKey || cutQueue.some((x) => x.key === key)) return true;
      if (cutQueue.length >= 4) return false;
      cutQueue.push({ kind, detail: { ...detail }, key });
      return true;
    }
    if (cutGapTimer) {
      clearTimeout(cutGapTimer);
      cutGapTimer = 0;
    }
    if (cutTimer) {
      clearTimeout(cutTimer);
      cutTimer = 0;
    }
    cutCurrentKey = [kind, detail.company, detail.customer, detail.soldBy, detail.job, detail.total].join("|");
    const bits = kind === "auction"
      ? [detail.company ? `Winner: ${detail.company}` : "", detail.job, detail.address]
      : [
          detail.customer ? `${detail.customer} signed` : "",
          detail.soldBy ? `Sold by ${detail.soldBy}` : "",
          detail.job,
          detail.total
        ];
    const sub = bits.map((x) => String(x || "").trim()).filter(Boolean).join(" \xB7 ") || scene.fallback;
    const host = document.createElement("div");
    host.id = "celebration-cut";
    host.className = `cut cut-${kind}`;
    host.setAttribute("role", "dialog");
    host.setAttribute("aria-modal", "true");
    host.setAttribute("aria-label", scene.title);
    host.innerHTML = `
    <div class="cut-stage">
      <video class="cut-film" autoplay muted loop playsinline preload="auto" poster="${esc(scene.art)}" aria-label="${esc(scene.alt)}">
        <source src="${esc(scene.webm)}" type="video/webm">
        <source src="${esc(scene.mp4)}" type="video/mp4">
      </video>
      <div class="cut-grade" aria-hidden="true"></div>
      <div class="cut-vignette" aria-hidden="true"></div>
      <div class="cut-grain" aria-hidden="true"></div>
      <div class="cut-flash" aria-hidden="true"></div>
      <div class="cut-bars" aria-hidden="true"></div>
      ${cutSparks(kind)}
      ${kind === "auction" ? `<div class="cut-focus" aria-hidden="true"><i></i><i></i><i></i><i></i></div>` : `<svg class="cut-sign" viewBox="0 0 300 60" aria-hidden="true"><path d="M10 44 C 40 10, 58 50, 86 30 S 128 12, 152 34 S 196 52, 224 22 S 264 18, 292 30"></path></svg>`}
      <div class="cut-credit">${esc(scene.code)}</div>
      <div class="cut-title">
        <div class="cut-kicker">${esc(scene.kicker)}</div>
        <h2>${esc(scene.title)}</h2>
        <div class="cut-sub">${esc(sub)}</div>
      </div>
      <button class="cut-skip" type="button" aria-label="Skip the celebration">Skip</button>
      <div class="cut-progress" aria-hidden="true"></div>
    </div>`;
    document.body.appendChild(host);
    document.body.classList.add("cut-open");
    host.querySelector(".cut-skip").addEventListener("click", cutClose);
    document.addEventListener("keydown", cutKey);
    cutTimer = setTimeout(() => cutClose({ playNext: true }), CUT_SECONDS * 1e3);
    return true;
  };
  /* Anything in the app can start a cut with a plain event, so a new trigger only
     has to say which moment happened. */
  document.addEventListener("tsf:cut", (event) => {
    openCelebration(event.detail?.kind, event.detail || {});
  });
