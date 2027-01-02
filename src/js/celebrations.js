  // files/js/celebrations.js
  /* A ten-second cut screen for the two moments the floor stops for: a partner
     winning an auction, and a sale closing when the customer signs. The cuts are
     deliberately different films, not one film with another title: the auction is
     a low, amber camera push on a tiger pinning the money bag; the sale settles
     into cream daylight with the signed contract. Either plays over any screen,
     for the office, sales associates and partners. Each cut plays for five
     seconds, the same length as its film. */
  var CUT_SECONDS = 5;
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

  /* tb911: Tiger Market auction win popup. A 4K roofing scene with a nail gun
     that fires a flight of steel nails into plywood while the nail heads and
     letters hammer out SOLD TO THE WINNER. The popup lets taps pass through, so
     it never holds up the screen underneath; Skip closes it at once. */
  var MARKET_WIN_GUN = `<svg class="mwp-gun" viewBox="0 0 340 200" aria-hidden="true">
    <defs>
      <linearGradient id="mwgSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset=".28" stop-color="#cdd5dc"/><stop offset=".55" stop-color="#7b868f"/><stop offset=".78" stop-color="#dbe2e8"/><stop offset="1" stop-color="#4a535b"/></linearGradient>
      <linearGradient id="mwgOrange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb44d"/><stop offset=".3" stop-color="#e9771b"/><stop offset=".72" stop-color="#b84a0a"/><stop offset="1" stop-color="#6b2704"/></linearGradient>
      <linearGradient id="mwgGrip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b535a"/><stop offset=".45" stop-color="#20252a"/><stop offset="1" stop-color="#0d1013"/></linearGradient>
      <linearGradient id="mwgCoil" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d8891"/><stop offset=".3" stop-color="#e3e9ee"/><stop offset=".55" stop-color="#88939c"/><stop offset=".8" stop-color="#cfd7dd"/><stop offset="1" stop-color="#454e56"/></linearGradient>
      <filter id="mwgShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#000" flood-opacity=".65"/></filter>
    </defs>
    <g filter="url(#mwgShadow)">
      <path d="M168 104 L246 156 Q262 166 274 152 L286 138 Q294 126 280 114 L212 70 Z" fill="url(#mwgGrip)" stroke="#0b0e11" stroke-width="3"/>
      <path d="M190 103 L254 146" stroke="rgba(255,255,255,.18)" stroke-width="3" stroke-linecap="round"/>
      <path d="M213 86 L282 127" stroke="#080a0c" stroke-width="6" stroke-linecap="round" opacity=".35"/>
      <path d="M206 79 L256 111" stroke="#7d878f" stroke-width="2" opacity=".5"/>
      <path d="M58 66 Q62 48 85 46 L198 46 Q218 48 228 64 L238 86 Q240 98 226 104 L132 112 Q104 114 86 102 L60 88 Q52 78 58 66 Z" fill="url(#mwgOrange)" stroke="#2c1405" stroke-width="3"/>
      <path d="M72 55 L192 53 Q207 54 216 65" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3" stroke-linecap="round"/>
      <path d="M88 95 Q124 106 208 96" fill="none" stroke="rgba(0,0,0,.32)" stroke-width="5" stroke-linecap="round"/>
      <rect x="136" y="60" width="54" height="11" rx="5" fill="#1a1d20" opacity=".8"/>
      <rect x="142" y="62" width="30" height="3" rx="1.5" fill="#ffbe6e" opacity=".8"/>
      <circle cx="198" cy="108" r="44" fill="#1d2226" stroke="#0a0c0e" stroke-width="4"/>
      <circle cx="198" cy="108" r="35" fill="url(#mwgCoil)" stroke="#2d343a" stroke-width="3"/>
      <circle cx="198" cy="108" r="27" fill="none" stroke="rgba(40,46,52,.6)" stroke-width="4" stroke-dasharray="4 5"/>
      <circle cx="198" cy="108" r="17" fill="url(#mwgSteel)" stroke="#30373d" stroke-width="2"/>
      <circle cx="198" cy="108" r="6" fill="#14181b"/>
      <rect x="24" y="66" width="56" height="28" rx="8" fill="url(#mwgSteel)" stroke="#1e2429" stroke-width="3"/>
      <rect x="8" y="70" width="26" height="20" rx="5" fill="url(#mwgSteel)" stroke="#1a1f24" stroke-width="3"/>
      <path d="M22 73 L18 87" stroke="#f5f8fa" stroke-width="2" opacity=".5"/>
      <rect x="78" y="70" width="8" height="20" rx="2" fill="#14181b"/>
      <circle cx="98" cy="84" r="8" fill="#20262b" stroke="#5d6871" stroke-width="2"/>
      <path d="M108 96 Q124 108 140 100" fill="none" stroke="#1b2025" stroke-width="5" stroke-linecap="round"/>
      <circle cx="168" cy="88" r="4" fill="#d6dde3"/>
      <path d="M56 52 L78 37" stroke="#3a4249" stroke-width="5" stroke-linecap="round"/>
      <path d="M64 49 L82 37" stroke="#c9d1d8" stroke-width="2" stroke-linecap="round"/>
    </g>
  </svg>`;
  var marketWinTimer = 0, marketWinCurrent = "";
  var marketWinClose = () => {
    if (marketWinTimer) { clearTimeout(marketWinTimer); marketWinTimer = 0; }
    const node = document.getElementById("market-win-cut");
    if (node) node.remove();
    document.removeEventListener("keydown", marketWinKey);
    marketWinCurrent = "";
  };
  var marketWinKey = (event) => { if (event.key === "Escape") marketWinClose(); };
  var openMarketWinCut = (detail = {}) => {
    if (typeof document === "undefined" || !document.body) return false;
    const key = [detail.listingId || "", detail.winner || "", detail.amount || ""].join("|");
    if (document.getElementById("market-win-cut")) {
      if (marketWinCurrent === key) return true;
      marketWinClose();
    }
    marketWinCurrent = key;
    const words = "SOLD TO THE WINNER".split(" ");
    let idx = 0;
    const titleHtml = words.map((word) => `<span class="mwp-word">${[...word].map((ch) => `<span class="mwp-letter" style="--i:${idx++}">${ch}</span>`).join("")}</span>`).join(" ");
    const nails = [];
    for (let i = 0; i < 30; i++) {
      const x = 7 + ((i * 23 + 11) % 82);
      const y = 17 + ((i * 17 + 7) % 44);
      const d = (0.50 + i * 0.082).toFixed(2);
      const r = ((i * 37) % 140) - 70;
      const len = 10 + (i % 4) * 3;
      nails.push(`<i class="mwp-nail" style="--x:${x}%;--y:${y}%;--d:${d}s;--r:${r}deg;--len:${len}px"></i>`);
    }
    const winner = String(detail.winner || "").trim();
    const amount = String(detail.amount || "").trim();
    const title = String(detail.title || "").trim();
    const subBits = [winner ? `<b>${esc(winner)}</b>` : "", amount ? esc(amount) : "", title ? esc(title) : ""].filter(Boolean);
    const host = document.createElement("div");
    host.id = "market-win-cut";
    host.className = "mwp";
    host.setAttribute("role", "dialog");
    host.setAttribute("aria-modal", "false");
    host.setAttribute("aria-label", "Sold to the winner");
    host.innerHTML = `
      <div class="mwp-stage">
        <img class="mwp-bg" src="./photos/market-win-roofing-4k.webp?v=tb911" alt="A roofing nail gun firing steel nails into a sheet of plywood"  loading="lazy" decoding="async"/>
        <div class="mwp-shade" aria-hidden="true"></div>
        <div class="mwp-beam" aria-hidden="true"></div>
        <div class="mwp-copy">
          <div class="mwp-kicker">Tiger Market · auction closed</div>
          <div class="mwp-title" aria-label="SOLD TO THE WINNER">${titleHtml}</div>
          ${subBits.length ? `<div class="mwp-sub">${subBits.join(" · ")}</div>` : ""}
        </div>
        <div class="mwp-nails" aria-hidden="true">${nails.join("")}</div>
        <div class="mwp-gun-wrap" aria-hidden="true"><i class="mwp-muzzle"></i>${MARKET_WIN_GUN}</div>
        <button class="mwp-skip" type="button" aria-label="Close the winner popup">Skip</button>
      </div>`;
    document.body.appendChild(host);
    host.querySelector(".mwp-skip").addEventListener("click", marketWinClose);
    document.addEventListener("keydown", marketWinKey);
    marketWinTimer = setTimeout(marketWinClose, 9200);
    return true;
  };
  document.addEventListener("tsf:market-win", (event) => {
    openMarketWinCut(event.detail || {});
  });
