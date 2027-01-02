  // files/js/reno-tiger.js
  /* Reno: the photographed tiger in the suit — the mascot the app has always
     used. He comes as four pictures (standing, waving, thinking, swinging the
     hammer) plus one per role and one per trade, so a pose is chosen by picking
     a picture rather than by bending an arm. */

  /* Named apart from the RENO_TRADES page list in reno.js: both share one
     bundle scope, and a shared name hid Reno's trade picture on every page. */
  var RENO_TRADE_ART = {
    roofing: { label: "Roofing", move: "hammer", cheer: "shingles up, nails down" },
    siding: { label: "Siding", move: "carry", cheer: "one panel at a time, dead level" },
    stone: { label: "Stone", move: "trowel", cheer: "mortar on, stone set" },
    solar: { label: "Solar", move: "carry", cheer: "sun in, volts out" },
    hvac: { label: "HVAC", move: "twist", cheer: "gauges on, charge checked" },
    electrical: { label: "Electrical", move: "twist", cheer: "breaker off, gloves on" },
    plumbing: { label: "Plumbing", move: "swing", cheer: "big wrench, no leaks" },
    steam: { label: "Steamfitting", move: "swing", cheer: "heavy pipe, tight joint" },
    carpentry: { label: "Carpentry", move: "hammer", cheer: "measure twice, swing once" },
    drywall: { label: "Drywall", move: "trowel", cheer: "mud, tape, feather it out" },
    welding: { label: "Welding", move: "twist", cheer: "hood down, bead running" },
    windows: { label: "Windows", move: "carry", cheer: "square, level, sealed" },
    eavestrough: { label: "Eavestrough", move: "swing", cheer: "water goes where Reno says" },
    painting: { label: "Painting", move: "trowel", cheer: "cut in, then roll it out" },
    insulation: { label: "Insulation", move: "carry", cheer: "batt in, drafts out" },
    concrete: { label: "Concrete", move: "trowel", cheer: "finish it before it sets" }
  };

  /* What Reno says when he pops up for a bit of news. */

  /* Which picture a given move wears. */
  var RENO_BOY_POSE = {
    pop: "wave",
    jump: "wave",
    wave: "wave",
    point: "wave",
    hammer: "swing",
    swing: "swing",
    trowel: "swing",
    twist: "swing",
    carry: "swing",
    think: "think",
    run: "stand",
    walk: "stand",
  };
  var RENO_BOY_ROLE = { admin: "reno-role-admin", sales: "reno-role-sales", contractor: "reno-role-contractor" };

  function renoBoy(pose, role) {
    let file = "reno-boy";
    if (pose === "role") file = RENO_BOY_ROLE[role] || "reno-boy";
    const look = RENO_BOY_POSE[pose];
    if (look === "wave") file = "reno-boy-wave";
    else if (look === "think") file = "reno-boy-think";
    else if (look === "swing") file = "reno-swing";
    return `<img class="reno-boy-img" src="./icons/${file}.webp?v=reno2" alt="" decoding="async" loading="lazy">`;
  }

  function renoTigerStyle() {
    return `
  .reno-head{display:flex;align-items:center;gap:14px}
  .reno-name{display:flex;align-items:center;gap:8px}
  .reno-face{display:inline-flex;align-items:center;justify-content:center;width:56px;height:56px;flex:none;border-radius:16px;background:linear-gradient(160deg,#3a2b1c,#20180f);border:1px solid rgba(245,158,11,.35);box-shadow:0 6px 18px rgba(0,0,0,.35);overflow:hidden}
  .reno-face svg{width:46px;height:46px;display:block}
  .reno-face.lg{width:76px;height:76px;border-radius:20px}
  .reno-face.lg svg{width:64px;height:64px}
  .reno-face.sm{width:34px;height:34px;border-radius:11px}
  .reno-face.sm svg{width:28px;height:28px}
  .reno-face.xs{width:26px;height:26px;border-radius:9px;border-color:transparent;background:transparent;box-shadow:none}
  .reno-face.xs svg{width:24px;height:24px}
  .reno-face .reno-face-bob{animation:reno-face-bob 2.6s ease-in-out infinite}
  @keyframes reno-face-bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-2px) rotate(2deg)}}
  .brand-tiger{width:42px;height:42px;flex:none;border-radius:12px;background:linear-gradient(160deg,#3a2b1c,#20180f);border:1px solid rgba(245,158,11,.35);box-shadow:0 6px 18px rgba(0,0,0,.35);display:inline-flex;align-items:center;justify-content:center;overflow:hidden}
  .brand-tiger svg{width:36px;height:36px;display:block}
  .brand-top .brand-tiger{width:56px;height:56px;border-radius:15px}
  .brand-top .brand-tiger svg{width:48px;height:48px}
  @keyframes reno-wink{0%,86%,100%{transform:scaleY(0)}89%,91%{transform:scaleY(1)}93%{transform:scaleY(0)}}
  body.reduce-motion .rt-lid{animation:none}
  @media (prefers-reduced-motion: reduce){.rt-lid{animation:none}}
  .reno-top{padding:2px}
  .reno-top:hover .reno-face{transform:scale(1.08) rotate(-4deg)}
  .reno-top .reno-face{transition:transform .18s ease}
  .brand[data-action]{cursor:pointer}
  .brand[data-action]:hover .reno-face,.brand[data-action]:hover .brand-logo,.brand[data-action]:hover .brand-mark{transform:rotate(-5deg) scale(1.05)}

  /* ---- the character ---- */
  .reno-tiger-layer{position:fixed;inset:0;z-index:9998;pointer-events:none;overflow:hidden;--reno-floor:0px}
  .reno-boy-img{height:132px;width:auto;display:block;filter:drop-shadow(0 10px 14px rgba(0,0,0,.42))}
  .reno-tiger-runner{position:absolute;left:-240px;bottom:var(--reno-floor);width:auto;transform-origin:50% 100%;animation:reno-g-run 4.2s linear forwards}
  .reno-tiger-runner.reno-pop{left:50%;bottom:calc(var(--reno-floor) + 4%);transform:translateX(-50%);animation:reno-g-pop 4.6s ease-out forwards}
  .reno-tiger-cheer{position:absolute;top:-6px;left:60px;white-space:nowrap;font:700 13px/1.2 system-ui,sans-serif;color:#1b1206;background:#fbbf24;border-radius:999px;padding:5px 11px;transform:rotate(-6deg);box-shadow:0 6px 14px rgba(0,0,0,.3);animation:reno-cheer-pop .5s ease-out both}
  .reno-pop .reno-tiger-cheer{left:auto;right:-6px;top:-14px}






  /* ---- where he stands: run across and pop up ---- */
  @keyframes reno-g-run{
    0%{left:-160px;bottom:var(--reno-floor);transform:rotate(3deg)}
    50%{left:52%;bottom:var(--reno-floor);transform:rotate(1deg)}
    100%{left:104%;bottom:var(--reno-floor);transform:rotate(3deg)}
  }
  @keyframes reno-g-pop{0%{opacity:0;transform:translateX(calc(-50% - 90px)) translateY(30px)}9%{opacity:1;transform:translateX(-50%) translateY(0)}92%{opacity:1;transform:translateX(-50%) translateY(0)}100%{opacity:0;transform:translateX(calc(-50% + 30px)) translateY(-14px)}}
  @keyframes reno-cheer-pop{from{opacity:0;transform:rotate(-6deg) scale(.7)}to{opacity:1;transform:rotate(-6deg) scale(1)}}
  @keyframes reno-g-fade{0%{opacity:0}15%{opacity:1}80%{opacity:1}100%{opacity:0}}

  /* ---- trade cameo: Reno in that trade's clothes, working his tool ---- */
  .reno-trade-layer .reno-tiger-runner.reno-pop{left:auto;right:18px;bottom:calc(22px + var(--reno-floor));transform:none;width:auto;animation:reno-g-trade 5.6s cubic-bezier(.22,.8,.3,1) forwards}
  .reno-trade-stage{position:relative;display:grid;justify-items:center;padding:0 8px 12px}
  .reno-trade-layer .reno-boy-img{height:min(34vh,236px);width:auto;display:block;filter:drop-shadow(0 18px 26px rgba(0,0,0,.55))}
  .reno-trade-glow{position:absolute;left:50%;bottom:6px;width:min(44vh,300px);height:min(44vh,300px);transform:translate(-50%,18%);border-radius:50%;pointer-events:none;background:radial-gradient(circle, var(--reno-trade, rgba(226,149,63,.5)), rgba(226,149,63,0) 68%);animation:reno-trade-glow 2.6s ease-in-out infinite}
  @keyframes reno-trade-glow{0%,100%{opacity:.45;transform:translate(-50%,18%) scale(.94)}50%{opacity:.85;transform:translate(-50%,18%) scale(1.04)}}
  .reno-trade-figure{transform-origin:50% 96%}
  .reno-m-hammer .reno-trade-figure{animation:reno-m-hammer 1.05s cubic-bezier(.4,0,.35,1) infinite}
  @keyframes reno-m-hammer{0%,100%{transform:rotate(-4deg)}22%{transform:rotate(7deg) translateY(-4px)}34%{transform:rotate(-2deg)}}
  .reno-m-swing .reno-trade-figure{animation:reno-m-swing 1.25s ease-in-out infinite}
  @keyframes reno-m-swing{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg) translateY(-5px)}}
  .reno-m-trowel .reno-trade-figure{animation:reno-m-trowel 1.4s ease-in-out infinite}
  @keyframes reno-m-trowel{0%,100%{transform:rotate(-3deg) skewX(-1.5deg)}50%{transform:rotate(3deg) skewX(1.5deg) translateY(-3px)}}
  .reno-m-twist .reno-trade-figure{animation:reno-m-twist .8s ease-in-out infinite}
  @keyframes reno-m-twist{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
  .reno-m-carry .reno-trade-figure{animation:reno-m-carry 1.2s ease-in-out infinite}
  @keyframes reno-m-carry{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-7px) rotate(1deg)}}
  /* The flying bits: dust, sparks, chips, water, steam, glints or paint, one
     kind per trade, thrown from the working end of the tool. */
  .reno-trade-bits{position:absolute;inset:-12% -18% 0 -18%;pointer-events:none}
  .reno-bit{position:absolute;left:var(--x);bottom:var(--y);width:var(--s);height:var(--s);border-radius:999px;opacity:0;animation-duration:var(--t);animation-delay:var(--d);animation-iteration-count:infinite;animation-timing-function:linear;animation-name:reno-bit-fly}
  @keyframes reno-bit-fly{
    0%{opacity:0;transform:translate(0,0) scale(.6)}
    14%{opacity:1}
    70%{opacity:.85}
    100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(1.2)}
  }
  .reno-bit-dust{background:radial-gradient(circle,#d9cab5,#a08f78);filter:blur(.7px);animation-name:reno-bit-drift}
  @keyframes reno-bit-drift{
    0%{opacity:0;transform:translate(0,0) scale(.45)}
    22%{opacity:.6}
    60%{opacity:.45}
    100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(2.1)}
  }
  .reno-bit-spark{background:var(--c,#ffe0a3);box-shadow:0 0 7px 1px rgba(255,186,86,.9);animation-name:reno-bit-spark;animation-duration:calc(var(--t) * .8)}
  @keyframes reno-bit-spark{
    0%{opacity:0;transform:translate(0,0) scale(1)}
    10%{opacity:1}
    55%{opacity:.95;transform:translate(calc(var(--dx) * .62),calc(var(--dy) * .2 - 22px)) scale(.9)}
    100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) - 6px)) scale(.5)}
  }
  .reno-bit-chip{background:var(--c,#c99a5f);border-radius:2px;animation-name:reno-bit-chip}
  @keyframes reno-bit-chip{
    0%{opacity:0;transform:translate(0,0) rotate(0deg)}
    12%{opacity:1}
    100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(240deg)}
  }
  .reno-bit-drop{background:var(--c,#7fc7ff);border-radius:60% 60% 60% 18%;animation-name:reno-bit-chip;box-shadow:0 0 5px rgba(120,190,255,.55)}
  .reno-bit-steam{background:radial-gradient(circle,rgba(255,255,255,.8),rgba(255,255,255,0));filter:blur(2.2px);animation-name:reno-bit-drift}
  .reno-bit-glint{background:#fff;box-shadow:0 0 8px 1px rgba(190,225,255,.95);animation-name:reno-bit-spark}

  .reno-trade-layer .reno-tiger-cheer{left:auto;right:0;top:auto;bottom:calc(100% - 14px);display:block;max-width:206px;white-space:normal;text-align:right;font-size:12.5px;line-height:1.25;transform:rotate(-3deg);animation:reno-cheer-pop .45s cubic-bezier(.2,.8,.3,1) both}
  .reno-trade-layer .reno-tiger-cheer b{display:block;font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;opacity:.72;margin-bottom:1px}
  .reno-trade-layer .reno-tiger-cheer i{display:block;font-style:normal;margin-top:3px;font-size:11px;opacity:.78;font-weight:600}
  @keyframes reno-g-trade{
    0%{opacity:0;transform:translateX(90px) scale(.9)}
    9%{opacity:1;transform:translateX(0) scale(1.02)}
    15%{transform:translateX(0) scale(1)}
    90%{opacity:1;transform:translateX(0) scale(1)}
    100%{opacity:0;transform:translateX(16px) scale(.97)}
  }
  @media (max-width:760px){
    .reno-trade-layer .reno-boy-img{height:min(30vh,190px)}
    .reno-trade-layer .reno-tiger-runner.reno-pop{right:12px}
    .reno-trade-layer .reno-tiger-cheer{max-width:150px;font-size:11.5px}
    .reno-bit:nth-child(n + 11){display:none}
  }
  body.reduce-motion .reno-trade-figure,
  body.reduce-motion .reno-trade-glow,
  body.reduce-motion .reno-bit,
  body.reduce-motion .reno-trade-layer .reno-tiger-cheer{animation:none}
  body.reduce-motion .reno-trade-bits{display:none}
  @media (prefers-reduced-motion: reduce){
    .reno-trade-figure,.reno-trade-glow,.reno-bit{animation:none}
    .reno-trade-bits{display:none}
  }

  /* ---- the thinking card ---- */
  .reno-think-layer{display:grid;place-items:end end;padding:0 18px calc(104px + env(safe-area-inset-bottom, 0px)) 18px}
  .reno-think-card{display:flex;align-items:flex-end;gap:10px;max-width:min(430px, 92vw);background:linear-gradient(180deg, rgba(38,27,16,.97), rgba(13,11,9,.98));border:1.5px solid rgba(226,149,63,.55);border-radius:16px;padding:10px 16px 10px 10px;box-shadow:0 26px 56px -26px #000, 0 0 0 1px rgba(226,149,63,.2);animation:reno-think-in .3s ease-out both}
  .reno-think-card .reno-boy-img{height:64px}
  .reno-think-bubble{font:600 13.5px/1.4 system-ui,sans-serif;color:#f7f0e4;padding-bottom:6px}
  .reno-think-bubble b{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#ffb765;margin-bottom:3px;font-weight:800}
  .reno-dots em{display:inline-block;width:4px;height:4px;border-radius:50%;background:#ffb765;margin-left:4px;vertical-align:middle;animation:reno-dot 1s ease-in-out infinite}
  .reno-dots em:nth-child(2){animation-delay:.16s}
  .reno-dots em:nth-child(3){animation-delay:.32s}
  @keyframes reno-dot{0%,60%,100%{opacity:.25;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
  @keyframes reno-think-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}

  @media (max-width:760px){
    .reno-tiger-layer{--reno-floor:calc(62px + env(safe-area-inset-bottom, 0px))}
    .reno-boy-img{height:114px}
  }
  @media (prefers-reduced-motion: reduce){
    .reno-face .reno-face-bob{animation:none}
    .reno-tiger-runner,.reno-tiger-runner.reno-pop{animation:reno-g-fade 2.6s ease-out forwards;left:50%;right:auto;bottom:10%;transform:translateX(-50%)}
  }
  body.reduce-motion .reno-tiger-runner,body.reduce-motion .reno-tiger-runner.reno-pop{animation:reno-g-fade 2.6s ease-out forwards;left:50%;right:auto;bottom:10%;transform:translateX(-50%)}
  body.reduce-motion .reno-face-bob{animation:none}
  `;
  }

  function ensureRenoTigerStyle() {
    if (typeof document === "undefined") return;
    const old = document.getElementById("reno-tiger-style");
    if (old) old.remove();
    const style = document.createElement("style");
    style.id = "reno-tiger-style";
    style.textContent = renoTigerStyle();
    document.head.appendChild(style);
  }

  /* Goofy tiger head, ready to drop into a card or a link. */
  function renoTigerFace(extraClass) {
    ensureRenoTigerStyle();
    return `<span class="reno-face ${extraClass || ""}" aria-hidden="true"><svg viewBox="0 0 120 120" class="reno-face-bob">
      <g>
        <circle cx="34" cy="34" r="15" fill="#f59e0b"/><circle cx="34" cy="34" r="7" fill="#fca5a5"/>
        <circle cx="86" cy="34" r="15" fill="#f59e0b"/><circle cx="86" cy="34" r="7" fill="#fca5a5"/>
        <circle cx="60" cy="66" r="40" fill="#f59e0b"/>
        <path d="M60 28c-6 0-10 5-10 11s4 9 10 9 10-3 10-9-4-11-10-11Z" fill="#1f1a14" opacity=".9"/>
        <path d="M26 52c6-2 11 0 14 5-5 4-11 4-16 1Z" fill="#1f1a14" opacity=".85"/>
        <path d="M94 52c-6-2-11 0-14 5 5 4 11 4 16 1Z" fill="#1f1a14" opacity=".85"/>
        <ellipse cx="60" cy="82" rx="27" ry="20" fill="#fff7ed"/>
        <ellipse cx="45" cy="62" rx="9" ry="10" fill="#fff"/><ellipse cx="75" cy="62" rx="9" ry="10" fill="#fff"/>
        <circle cx="46" cy="63" r="4.6" fill="#1c1917"/><circle cx="74" cy="63" r="4.6" fill="#1c1917"/>
        <circle cx="47.4" cy="61.4" r="1.5" fill="#fff"/><circle cx="75.4" cy="61.4" r="1.5" fill="#fff"/>
        <path d="M40 52c3-3 8-3 11 0" stroke="#1c1917" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M69 49c3-4 9-4 12-1" stroke="#1c1917" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M55 72h10l-5 6Z" fill="#fb7185"/>
        <path d="M50 82c3 6 17 6 20 0" stroke="#1c1917" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M57 88c2 5 4 5 6 0" fill="#fb7185"/>
        <g stroke="#1c1917" stroke-width="1.6" stroke-linecap="round" opacity=".7">
          <path d="M58 90l-16 4"/><path d="M58 93l-15 8"/><path d="M62 90l16 4"/><path d="M62 93l15 8"/>
        </g>
      </g>
    </svg></span>`;
  }

  /* The sidebar mark: the same face, with a wink every few seconds. */

  /* Which pose a given kind of entrance uses. */
  var RENO_POSE_FOR = {
    pop: "jump",
    jump: "jump",
    wave: "wave",
    point: "point",
    hammer: "hammer",
    think: "think",
    run: "run",
    walk: "walk"
  };

  var renoTigerTimer = null;
  var renoLayerRole = "";
  function renoTigerShow(move, { pop = false, seconds = 0, cheer = "", role = "" } = {}) {
    if (typeof document === "undefined" || !document.body) return null;
    ensureRenoTigerStyle();
    const pose = RENO_POSE_FOR[move] || (move && RENO_POSE_FOR.walk) || "walk";
    const s2 = typeof get === "function" ? get() : null;
    const who = role || (s2 && s2.role) || "";
    renoLayerRole = who;
    const old = document.getElementById("reno-tiger-layer");
    if (old) old.remove();
    const layer = document.createElement("div");
    layer.id = "reno-tiger-layer";
    layer.className = "reno-tiger-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<div class="reno-tiger-runner${pop ? " reno-pop" : ""}">
      <div class="reno-tiger-mascot">${renoBoy(pose)}</div>
      ${cheer ? `<span class="reno-tiger-cheer">${cheer}</span>` : ""}
    </div>`;
    document.body.appendChild(layer);
    if (renoTigerTimer) clearTimeout(renoTigerTimer);
    const ms = (seconds || (pop ? 4.6 : 4.2)) * 1000;
    renoTigerTimer = setTimeout(() => {
      const el = document.getElementById("reno-tiger-layer");
      if (el) el.remove();
    }, ms);
    return pose;
  }

  /* Reno runs across the screen while a check runs. */
  function renoTigerRun(seconds) {
    return renoTigerShow("run", { seconds: Number(seconds) || 4.2 });
  }

  /* A trade click: the photographed outfit, swinging its tool. */
  /* A colour for the pool of light behind him, one per trade. */
  var RENO_TRADE_TINT = {
    roofing: "#e2953f", siding: "#7dd3fc", stone: "#d6c3a1", solar: "#fbbf24",
    hvac: "#60a5fa", electrical: "#facc15", plumbing: "#38bdf8", steam: "#f87171",
    carpentry: "#f59e0b", drywall: "#e7e5e4", welding: "#fb923c", windows: "#a5b4fc",
    eavestrough: "#94a3b8", painting: "#ff9f40", insulation: "#f472b6", concrete: "#cbd5e1",
  };

  /* Which bits fly for each trade, and in what colour. */
  var RENO_TRADE_BITS = {
    roofing: [["chip", "#b8742f"], ["dust", ""]],
    siding: [["chip", "#9fb4c7"], ["dust", ""]],
    stone: [["dust", ""], ["chip", "#cdb79a"]],
    solar: [["glint", ""], ["spark", "#ffd8a0"]],
    hvac: [["steam", ""], ["drop", "#bfe3ff"]],
    electrical: [["spark", "#ffe6b0"], ["spark", "#bfe0ff"]],
    plumbing: [["drop", "#8fd0ff"], ["drop", "#cfeaff"]],
    steam: [["steam", ""], ["spark", "#ffbe7a"]],
    carpentry: [["chip", "#d8b076"], ["dust", ""]],
    drywall: [["dust", ""], ["dust", "#f2ece2"]],
    welding: [["spark", "#ffd27a"], ["spark", "#ff9a3c"]],
    windows: [["glint", ""], ["glint", "#dff1ff"]],
    eavestrough: [["chip", "#c8cfd6"], ["spark", "#ffe2a8"]],
    painting: [["chip", "#ff9a4d"], ["drop", "#f4f0e6"], ["chip", "#8ec5ff"]],
    insulation: [["dust", ""], ["chip", "#f7b6cd"]],
    concrete: [["dust", ""], ["dust", "#cfcac2"]],
  };

  function renoBits(id) {
    const kinds = RENO_TRADE_BITS[id] || [["dust", ""]];
    let out = "";
    for (let i = 0; i < 18; i += 1) {
      const [kind, tint] = kinds[i % kinds.length];
      const x = (32 + Math.random() * 52).toFixed(1);
      const y = (26 + Math.random() * 46).toFixed(1);
      const dx = Math.round(Math.random() * 96 - 48);
      const dy = Math.round(-(18 + Math.random() * 78));
      const t = (0.8 + Math.random() * 1.1).toFixed(2);
      const d = (-Math.random() * 2.2).toFixed(2);
      const size = (2.6 + Math.random() * 4.4).toFixed(1);
      out += `<i class="reno-bit reno-bit-${kind}" style="--x:${x}%;--y:${y}%;--dx:${dx}px;--dy:${dy}px;--t:${t}s;--d:${d}s;--s:${size}px${tint ? `;--c:${tint}` : ""}"></i>`;
    }
    return out;
  }

  function renoTrade(id) {
    const t = RENO_TRADE_ART[id];
    if (!t || typeof document === "undefined" || !document.body) return null;
    ensureRenoTigerStyle();
    const old = document.getElementById("reno-tiger-layer");
    if (old) old.remove();
    const tint = RENO_TRADE_TINT[id] || "#e2953f";
    const layer = document.createElement("div");
    layer.id = "reno-tiger-layer";
    layer.className = "reno-tiger-layer reno-trade-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<div class="reno-tiger-runner reno-pop reno-m-${t.move}">
      <div class="reno-trade-stage">
        <span class="reno-trade-glow" style="--reno-trade:${tint}99"></span>
        <div class="reno-trade-bits" aria-hidden="true">${renoBits(id)}</div>
        <div class="reno-trade-figure">
          <img class="reno-boy-img" src="./icons/reno-trade-${id}.webp?v=trades1" alt="" width="480" height="760" decoding="async" loading="lazy">
        </div>
        <span class="reno-tiger-cheer"><b>${t.label}</b>${t.cheer}</span>
      </div>
    </div>`;
    document.body.appendChild(layer);
    if (renoTigerTimer) clearTimeout(renoTigerTimer);
    renoTigerTimer = setTimeout(() => {
      const el = document.getElementById("reno-tiger-layer");
      if (el) el.remove();
    }, 5600);
    return id;
  }


  /* Reno hops into view. */
  function renoPop(move) {
    return renoTigerShow(move || "pop", { pop: true, seconds: 4.6, role: renoLayerRole });
  }

  /* A payment landed: a victory hop, twice at most a minute. */
  var renoLastDance = 0;
  function renoPayDance(label) {
    if (typeof document === "undefined" || document.visibilityState === "hidden") return null;
    if (Date.now() - renoLastDance < 4000) return null;
    renoLastDance = Date.now();
    const cheer = label ? `${label} \u2014 hop!` : "Paid! Hop!";
    return renoTigerShow("pop", { pop: true, seconds: 4.6, cheer });
  }

  /* Reno stands in the corner with a finger on his chin until the answer lands. */
  var renoThinkTimer = null;
  function renoThink(text) {
    if (typeof document === "undefined" || !document.body) return;
    ensureRenoTigerStyle();
    const old = document.getElementById("reno-think-layer");
    if (old) old.remove();
    const layer = document.createElement("div");
    layer.id = "reno-think-layer";
    layer.className = "reno-tiger-layer reno-think-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = `<div class="reno-think-card">
      <div class="reno-tiger-mascot">${renoBoy("think")}</div>
      <div class="reno-think-bubble"><b>Reno</b><span>${text || "Let me think about that"}<i class="reno-dots"><em></em><em></em><em></em></i></span></div>
    </div>`;
    document.body.appendChild(layer);
    if (renoThinkTimer) clearTimeout(renoThinkTimer);
    renoThinkTimer = setTimeout(renoThinkDone, 9000);
  }
  function renoThinkDone() {
    if (renoThinkTimer) { clearTimeout(renoThinkTimer); renoThinkTimer = null; }
    const el = document.getElementById("reno-think-layer");
    if (el) el.remove();
  }

  /* A sign-in: Reno hops in waving and says hello by name. */
  function renoWave(role, name) {
    const where = { admin: "office", sales: "sales", contractor: "partner", customer: "homeowner" }[role] || "team";
    const first = String(name || "").trim().split(" ")[0];
    return renoTigerShow("wave", { pop: true, seconds: 5, role, cheer: first ? `Welcome back, ${first} \u2014 ${where}` : `Welcome back \u2014 ${where}` });
  }

  /* A job was signed off: out comes the hammer. */
  function renoHammerSwing(cheer) {
    return renoTigerShow("hammer", { pop: true, seconds: 5.2, cheer: cheer || "Job done \u2014 hammer down!" });
  }

  /* Reno points at something, for the guided tours. Stays put until told to go. */
  var renoPointTimer = null;
  function renoPointDone() {
    if (renoPointTimer) { clearTimeout(renoPointTimer); renoPointTimer = null; }
    const el = document.getElementById("reno-point-layer");
    if (el) el.remove();
  }

  /* Every sign-in path stamps auth.lastLogin, so watching that one value catches
     admins, sales, partners and homeowners without hooking each form. */
  var renoLoginSeen = null;
  function renoWatchSignIn(s2) {
    if (!s2 || !s2.auth) return null;
    const stamp = s2.auth.lastLogin || "";
    if (renoLoginSeen === null) { renoLoginSeen = stamp; return null; }
    if (!stamp || stamp === renoLoginSeen) return null;
    renoLoginSeen = stamp;
    if (typeof renoDailySoon === "function") renoDailySoon();
    return renoWave(s2.role, (s2.profile && s2.profile.name) || "");
  }

  /* Warm the sixteen trade pictures in the background. */
  function renoWarmTrades() {
    if (typeof window === "undefined" || !window.Image) return;
    setTimeout(() => {
      Object.keys(RENO_TRADE_ART).forEach((id) => {
        const img = new Image();
        img.decoding = "async";
        img.src = `./icons/reno-trade-${id}.webp?v=trades1`;
      });
    }, 2500);
  }
  if (typeof window !== "undefined") {
    renoWarmTrades();
  }
