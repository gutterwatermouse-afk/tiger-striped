  /* XP Spin Wheel: a 20-slice prize wheel open on every portal. A screen pops
     up over any page. Each signed-in account gets 2 free spins in a rolling
     24 hours; after that a spin costs 250 XP. All wins and spends are written
     to the company record, so every portal sees the same numbers live.

     The math (the house keeps the edge):
       18 XP slices total 995 XP -> average 49.75 XP per spin.
       1 Super XP slice = 100 Super XP, 1 super token slice = 850 Super XP.
       Super XP is sold at 850 Super XP for 1,000 XP, so the two special slices
       are worth (950 / 850) * 1,000 = 1,117.65 XP over 850 Super XP ... spread
       over 20 slices that is 55.88 XP per spin.
       Expected prize value per spin = 49.75 + 55.88 = 105.63 XP.
       A paid spin costs 250 XP. House margin = 144.37 XP per paid spin (57.7%).
       Odds: each slice is 1 in 20 (5%). Super XP: 1 in 20. Token: 1 in 20. */
  var XPW_SLICES = [
    { id: "xp-5a", type: "xp", xp: 5, label: "5 XP", color: "#e63946" },
    { id: "xp-10a", type: "xp", xp: 10, label: "10 XP", color: "#ff7b00" },
    { id: "xp-25a", type: "xp", xp: 25, label: "25 XP", color: "#f7b801" },
    { id: "xp-50a", type: "xp", xp: 50, label: "50 XP", color: "#a8d020" },
    { id: "super", type: "super", xp: 0, superXp: 100, label: "SUPER XP", color: "#8338ec" },
    { id: "xp-15a", type: "xp", xp: 15, label: "15 XP", color: "#2ec4b6" },
    { id: "xp-30a", type: "xp", xp: 30, label: "30 XP", color: "#00a8e8" },
    { id: "xp-75a", type: "xp", xp: 75, label: "75 XP", color: "#4361ee" },
    { id: "xp-5b", type: "xp", xp: 5, label: "5 XP", color: "#ff4d8d" },
    { id: "xp-100a", type: "xp", xp: 100, label: "100 XP", color: "#b5179e" },
    { id: "xp-20a", type: "xp", xp: 20, label: "20 XP", color: "#ff6b35" },
    { id: "xp-150a", type: "xp", xp: 150, label: "150 XP", color: "#7209b7" },
    { id: "xp-10b", type: "xp", xp: 10, label: "10 XP", color: "#ffd000" },
    { id: "xp-40a", type: "xp", xp: 40, label: "40 XP", color: "#52b788" },
    { id: "xp-60a", type: "xp", xp: 60, label: "60 XP", color: "#00b4d8" },
    { id: "xp-200a", type: "xp", xp: 200, label: "200 XP", color: "#3a86ff" },
    { id: "xp-25b", type: "xp", xp: 25, label: "25 XP", color: "#ff9e00" },
    { id: "xp-50b", type: "xp", xp: 50, label: "50 XP", color: "#f72585" },
    { id: "xp-125a", type: "xp", xp: 125, label: "125 XP", color: "#9ef01a" },
    { id: "token", type: "token", xp: 0, superXp: 850, tokens: 1, label: "TOKEN", color: "#ffd700" }
  ];
  var XPW_FREE_SPINS = 2;
  var XPW_COST_XP = 250;
  var XPW_WINDOW_MS = 24 * 60 * 60 * 1000;
  var xpwBusy = false;
  var xpwRot = 0;
  var xpwSpinTimer = 0;
  var xpwHistAll = false;
  var XPW_AUDIT_ACTION = "XP wheel spin";

  var xpwSpins = () => {
    const list2 = get().roofing?.xpWheel?.spins;
    return Array.isArray(list2) ? list2.filter(Boolean) : [];
  };
  var xpwAccount = () => {
    const s2 = get();
    const role = String(s2.role || "");
    const email = String(s2.auth?.email || s2.staffSession || s2.customerSession || "").trim().toLowerCase();
    if (["sales", "contractor", "worker"].includes(role)) {
      const sp = typeof xpSpender === "function" ? xpSpender(s2) : null;
      if (sp) {
        const partner = sp.partner || null;
        const name = sp.kind === "sales"
          ? String(partner?.name || s2.auth?.name || "Sales associate")
          : sp.kind === "crew"
            ? `${String(sp.crew || "Crew").trim()} \xB7 ${String(partner?.company || partner?.name || "Partner")}`
            : String(partner?.company || partner?.name || "Partner");
        const walletKey = `${sp.kind}:${sp.partnerId}${sp.kind === "crew" ? `:${String(sp.crew || "").trim().toLowerCase()}` : ""}`;
        return {
          role, kind: sp.kind, partnerId: sp.partnerId, crew: sp.crew || "", key: walletKey,
          spinKey: email ? `${role}:${email}` : walletKey, email, name, wheelOnly: false
        };
      }
      if (role !== "worker") return null;
    }
    if (role === "admin") {
      const key = `admin:${email || "owner"}`;
      return { role, kind: "admin", partnerId: "", crew: "", key, spinKey: key, email, name: String(s2.profile?.name || s2.ownerName || "Owner"), wheelOnly: true };
    }
    if (role === "customer") {
      const mail = String(s2.customerSession || s2.auth?.email || email || "").trim().toLowerCase();
      if (!mail) return null;
      const c = (s2.customers || []).find((x) => x && String(x.email || "").trim().toLowerCase() === mail);
      const key = `customer:${mail}`;
      return { role, kind: "customer", partnerId: "", crew: "", key, spinKey: key, email: mail, name: String(c?.name || s2.profile?.name || "Customer"), wheelOnly: true };
    }
    if (role === "worker") {
      if (!email) return null;
      const key = `worker:${email}`;
      return { role, kind: "worker", partnerId: "", crew: "", key, spinKey: key, email, name: String(s2.profile?.name || "Crew member"), wheelOnly: true };
    }
    return null;
  };
  var xpwSum = (rows, key) => rows.reduce((sum, row) => sum + Math.max(0, Number(row?.[key]) || 0), 0);
  var xpwMine = (acc) => xpwSpins().filter((row) => String(row.accountKey || "") === acc.spinKey || (!row.accountKey && acc.email && String(row.email || "").trim().toLowerCase() === acc.email));
  var xpwFreeUsed = (acc) => xpwMine(acc).filter((row) => String(row.paid || "") === "free" && Date.now() - Date.parse(row.at || 0) < XPW_WINDOW_MS && Date.now() - Date.parse(row.at || 0) >= 0).length;
  var xpwFreeLeft = (acc) => Math.max(0, XPW_FREE_SPINS - xpwFreeUsed(acc));
  var xpwNextFreeAt = (acc) => {
    const times = xpwMine(acc)
      .filter((row) => String(row.paid || "") === "free")
      .map((row) => Date.parse(row.at || 0))
      .filter((t) => Number.isFinite(t) && Date.now() - t < XPW_WINDOW_MS && Date.now() - t >= 0)
      .sort((a, b) => a - b);
    return times.length >= XPW_FREE_SPINS ? times[0] + XPW_WINDOW_MS : 0;
  };
  var xpwAvailable = (acc) => {
    if (!acc) return 0;
    if (!acc.wheelOnly) {
      const st = xpRewardState(acc.kind, acc.partnerId, acc.crew, xpOwnerEarned(acc.kind, acc.partnerId, acc.crew));
      return st.available;
    }
    const rows = xpwSpins().filter((row) => String(row.walletKey || row.accountKey || "") === acc.key);
    return Math.max(0, xpwSum(rows, "xp") - xpwSum(rows, "costXp"));
  };
  var xpwSuperRecord = (acc) => {
    if (!acc) return null;
    if (acc.kind === "partner") return typeof contractorById === "function" ? contractorById(acc.partnerId) : null;
    if (acc.kind === "sales") return (get().roofing?.salesStaff || []).find((a) => a && String(a.id) === String(acc.partnerId)) || null;
    const mk = acc.role === "customer" ? "customer" : acc.role === "admin" ? "admin" : "worker";
    const meta = typeof superWalletMetaForKind === "function" ? superWalletMetaForKind(mk) : null;
    return meta && typeof superWalletEnsure === "function" ? superWalletEnsure(meta) : null;
  };
  var xpwAwardSuper = (acc, superXp, tokens, label, spinId) => {
    const rec = xpwSuperRecord(acc);
    if (!rec) return false;
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const xp = Math.max(0, Math.floor(Number(superXp) || 0));
    rec.superXp = Math.max(0, Math.floor(Number(rec.superXp) || 0)) + xp;
    const row = {
      id: uid("SXP"), at, type: "wheel", tokens: Math.max(0, Number(tokens) || 0), superXp: xp,
      amount: 0, paidWith: "wheel", wheelSpinId: spinId, label: String(label || "XP Spin Wheel win"), by: acc.name
    };
    rec.superXpHistory = [row, ...(Array.isArray(rec.superXpHistory) ? rec.superXpHistory : [])].slice(0, 200);
    return true;
  };
  var xpwAddEarn = (acc, xp, spinId) => {
    if (acc.wheelOnly || !(xp > 0)) return "";
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!Array.isArray(s2.roofing.xpEarn)) s2.roofing.xpEarn = [];
    const row = {
      id: `XPE-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      kind: acc.kind, partnerId: acc.partnerId, crew: acc.crew, crewKey: acc.kind === "crew" ? xpCrewKey(acc.crew) : "",
      area: "wheel", action: "spin", refId: spinId, name: "XP Spin Wheel win", amount: 0, xp,
      at: (/* @__PURE__ */ new Date()).toISOString(), spinId
    };
    s2.roofing.xpEarn.unshift(row);
    return row.id;
  };
  var xpwRandomIndex = () => {
    const n = XPW_SLICES.length;
    try {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % n;
    } catch {
      return Math.floor(Math.random() * n);
    }
  };
  var xpwTimeLeft = (ms) => {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h} h ${m} min` : `${m} min`;
  };
  var xpwPrizeLine = (sl) => {
    if (sl.type === "token") return "Bullseye! 1 super token (+850 Super XP)";
    if (sl.type === "super") return "Super XP! +100 Super XP";
    return `+${numFmt(sl.xp)} XP`;
  };
  /* The prize as a spin row holds it, without the exclamation mark the result line uses. */
  var xpwPrizeText = (spin) => {
    const id = String(spin && spin.type || "");
    if (id === "token") return "1 super token (+850 Super XP)";
    if (id === "super") return "+100 Super XP";
    return `+${numFmt(Number(spin && spin.xp) || 0)} XP`;
  };
  var xpwIsWalletSpin = (spin) => ["partner", "sales", "crew"].includes(String(spin && spin.kind || ""));
  /* Audit the wheel records: every spin row against the prize slices, the XP earn
     and spend rows it should have written, the Super XP wallet row and the audit
     trail line. Returns the counts for the screens and the problems per spin. */
  var xpwAudit = (onlyAccountKey) => {
    const s2 = get();
    const allSpins = xpwSpins();
    const mineKey = String(onlyAccountKey || "");
    /* The wheel panel checks only the signed-in account's own spins. The Audit
       trail card checks every spin on record for the office. */
    const spins = mineKey ? allSpins.filter((row) => String(row.accountKey || "") === mineKey) : allSpins;
    const earn = Array.isArray(s2.roofing?.xpEarn) ? s2.roofing.xpEarn : [];
    const spend = Array.isArray(s2.roofing?.xpSpend) ? s2.roofing.xpSpend : [];
    const auditRows = Array.isArray(s2.audit) ? s2.audit : [];
    const issues = {};
    const problems = [];
    const add = (spin, text) => {
      const id = String(spin && spin.id || "(no id)");
      if (!issues[id]) issues[id] = [];
      if (!issues[id].includes(text)) issues[id].push(text);
    };
    const auditFor = (spin) => {
      const id = String(spin && spin.id || "");
      if (spin.auditRef) {
        const byRef = auditRows.find((a) => a && String(a.ref || "") === String(spin.auditRef));
        if (byRef) return byRef;
      }
      const exact = id ? auditRows.find((a) => a && a.action === XPW_AUDIT_ACTION && String(a.outcome || "").includes(id)) : null;
      if (exact) return exact;
      /* Lines from the first wheel build did not carry the spin id: match the prize text, the account and the clock. */
      const when = Date.parse(spin && spin.at || 0);
      return auditRows.find((a) => a && a.action === XPW_AUDIT_ACTION
        && !/XPW-[A-Z0-9]+/.test(String(a.outcome || ""))
        && String(a.subject || "") === String(spin.name || spin.email || spin.role || "")
        && String(a.outcome || "").includes(xpwPrizeText(spin))
        && (!Number.isFinite(when) || Math.abs(Date.parse(a.at || 0) - when) < 2 * 60 * 1000)) || null;
    };
    const superRowFor = (spin) => {
      const kind = String(spin.kind || "");
      const pid = String(spin.partnerId || "");
      let rec = null;
      if (kind === "partner") rec = typeof contractorById === "function" ? contractorById(pid) : null;
      else if (kind === "sales") rec = (s2.roofing?.salesStaff || []).find((a) => a && String(a.id) === pid) || null;
      else {
        /* Wheel-only wallets live in roofing.superWallets. Read them straight from
           the state so any viewer (owner, sales, crew) gets the same audit result. */
        const mk = spin.role === "customer" ? "customer" : spin.role === "admin" ? "admin" : "worker";
        const mail = String(spin.email || "").trim().toLowerCase();
        const name = String(spin.name || "").trim().toLowerCase();
        const keys = [mail, `${mk}:${name}`, mk === "admin" ? "owner" : ""].filter(Boolean);
        const wallets = Array.isArray(s2.roofing?.superWallets) ? s2.roofing.superWallets : [];
        rec = wallets.find((w) => w && String(w.kind || "") === mk && (keys.includes(String(w.key || "").toLowerCase()) || (mail && String(w.email || "").toLowerCase() === mail))) || null;
      }
      const hist = rec && Array.isArray(rec.superXpHistory) ? rec.superXpHistory : [];
      return hist.find((row) => row && String(row.wheelSpinId || "") === String(spin.id || "")) || null;
    };
    spins.forEach((spin) => {
      const sl = XPW_SLICES.find((x) => x.id === spin.sliceId);
      if (!sl) add(spin, "Unknown prize slice");
      else if (String(spin.type) !== sl.type || String(spin.label) !== sl.label || Number(spin.xp || 0) !== Number(sl.xp || 0) || Number(spin.superXp || 0) !== Number(sl.superXp || 0) || Number(spin.tokens || 0) !== Number(sl.tokens || 0)) add(spin, "Prize does not match the slice");
      if (!["free", "xp"].includes(String(spin.paid))) add(spin, "Spin type is not free or extra");
      const wantCost = spin.paid === "xp" ? XPW_COST_XP : 0;
      if (Number(spin.costXp || 0) !== wantCost) add(spin, "XP paid does not match the spin type");
      const wallet = xpwIsWalletSpin(spin);
      if (wallet && Number(spin.xp || 0) > 0) {
        const win = earn.find((row) => row && row.area === "wheel" && String(row.spinId || "") === String(spin.id || ""));
        if (!win) add(spin, "XP win is missing from the XP earn list");
        else if (Number(win.xp || 0) !== Number(spin.xp || 0) || String(win.kind || "") !== String(spin.kind || "") || String(win.partnerId || "") !== String(spin.partnerId || "")) add(spin, "XP earn row does not match the spin");
      }
      if (wallet && spin.paid === "xp") {
        const row = spend.find((r) => r && r.area === "wheel" && String(r.spinId || "") === String(spin.id || ""));
        if (!row) add(spin, "Paid spin is missing from the XP spend list");
        else if (Number(row.cost || 0) !== XPW_COST_XP || String(row.kind || "") !== String(spin.kind || "") || String(row.partnerId || "") !== String(spin.partnerId || "")) add(spin, "XP spend row does not match the spin");
        if (spin.spendId && row && String(row.id || "") !== String(spin.spendId)) add(spin, "XP spend row id does not match the spin");
      }
      if (!wallet && spin.paid === "xp" && spin.spendId) add(spin, "Wheel-only account should not write an XP spend row");
      if (Number(spin.superXp || 0) > 0 || Number(spin.tokens || 0) > 0) {
        const sRow = superRowFor(spin);
        if (!sRow) add(spin, "Super XP prize is missing from the Super XP wallet");
        else if (Number(sRow.superXp || 0) !== Number(spin.superXp || 0) || Number(sRow.tokens || 0) !== Number(spin.tokens || 0)) add(spin, "Super XP wallet row does not match the spin");
      }
      const aRow = auditFor(spin);
      if (!aRow) add(spin, "No audit trail line for this spin");
      else if (spin.auditRef && String(aRow.ref || "") !== String(spin.auditRef)) add(spin, "Audit trail line reference does not match the spin");
    });
    /* Rows that point at a spin no longer on record. An account's own view
       only carries its own rows, so this office-wide check runs for the office. */
    if (!mineKey) {
      const ids = new Set(spins.map((sp) => String(sp.id || "")));
      const spinIdIn = (text) => { const m = String(text || "").match(/XPW-[A-Z0-9]+/); return m ? m[0] : ""; };
      earn.forEach((row) => {
        if (row && row.area === "wheel" && row.action === "spin" && row.spinId && !ids.has(String(row.spinId))) problems.push(`XP earn row ${row.id || ""} points to a spin that is not on record`);
      });
      spend.forEach((row) => {
        if (row && row.area === "wheel" && row.rewardId === "wheel-spin" && row.spinId && !ids.has(String(row.spinId))) problems.push(`XP spend row ${row.id || ""} points to a spin that is not on record`);
      });
      auditRows.forEach((a) => {
        if (!a || a.action !== XPW_AUDIT_ACTION) return;
        const id = spinIdIn(a.outcome);
        if (id && !ids.has(id)) problems.push(`Audit line ${a.ref || ""} points to a spin that is not on record`);
      });
    }
    Object.keys(issues).forEach((id) => issues[id].forEach((text) => problems.push(`${id}: ${text}`)));
    return {
      total: spins.length,
      free: spins.filter((sp) => sp.paid === "free").length,
      paid: spins.filter((sp) => sp.paid === "xp").length,
      xp: xpwSum(spins, "xp"),
      superXp: xpwSum(spins, "superXp"),
      tokens: xpwSum(spins, "tokens"),
      costXp: xpwSum(spins, "costXp"),
      ok: problems.length === 0,
      problems,
      issues
    };
  };
  var xpwLight = (hex, amt) => {
    const h = String(hex || "#888").replace("#", "");
    const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n4 = parseInt(v.slice(0, 6) || "888888", 16);
    const r = Math.min(255, Math.round(((n4 >> 16) & 255) + 255 * amt));
    const g = Math.min(255, Math.round(((n4 >> 8) & 255) + 255 * amt));
    const b = Math.min(255, Math.round((n4 & 255) + 255 * amt));
    return `rgb(${r},${g},${b})`;
  };
  var xpwDark = (hex, amt) => {
    const h = String(hex || "#888").replace("#", "");
    const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n4 = parseInt(v.slice(0, 6) || "888888", 16);
    const r = Math.max(0, Math.round(((n4 >> 16) & 255) * (1 - amt)));
    const g = Math.max(0, Math.round(((n4 >> 8) & 255) * (1 - amt)));
    const b = Math.max(0, Math.round((n4 & 255) * (1 - amt)));
    return `rgb(${r},${g},${b})`;
  };
  var xpwStar = (ctx, x, y, r, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.36;
      const a = -Math.PI / 2 + i * Math.PI / 4;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  var xpwDraw = (canvas) => {
    if (!canvas || !canvas.getContext) return;
    const size = 760;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cx = size / 2;
    const cy = size / 2;
    const R = size / 2 - 8;
    const n = XPW_SLICES.length;
    const step = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, size, size);
    /* Outer rim: gold ring with a dark edge. */
    const rim = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R);
    rim.addColorStop(0, "#ffe9a8");
    rim.addColorStop(0.45, "#d99a2b");
    rim.addColorStop(1, "#5c3208");
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = rim;
    ctx.fill();
    /* Inner disc. */
    ctx.beginPath();
    ctx.arc(cx, cy, R - 18, 0, Math.PI * 2);
    ctx.fillStyle = "#140f0a";
    ctx.fill();
    const radius = R - 22;
    XPW_SLICES.forEach((sl, i) => {
      const start = -Math.PI / 2 - step / 2 + i * step;
      const end = start + step;
      const mid = start + step / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.16, cx, cy, radius);
      grad.addColorStop(0, xpwLight(sl.color, 0.62));
      grad.addColorStop(0.5, sl.color);
      grad.addColorStop(1, xpwDark(sl.color, 0.34));
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(255,248,220,.78)";
      ctx.stroke();
      /* Sparkles inside each slice, positioned from the slice and star number. */
      for (let k = 0; k < 5; k += 1) {
        const frac = 0.26 + ((i * 7 + k * 19) % 55) / 100;
        const ang = start + ((k + 0.7) / 5.4) * step;
        const sx = cx + Math.cos(ang) * radius * frac;
        const sy = cy + Math.sin(ang) * radius * frac;
        const sr = 4 + ((i + k * 3) % 5) * 1.8;
        xpwStar(ctx, sx, sy, sr, 0.36 + ((i + k) % 4) * 0.12);
      }
      /* Label runs along the slice from the inside to the rim. */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid);
      const flip = Math.cos(mid) < 0;
      if (flip) {
        ctx.rotate(Math.PI);
        ctx.textAlign = "left";
      } else {
        ctx.textAlign = "right";
      }
      ctx.textBaseline = "middle";
      const bold = sl.type === "xp" ? 34 : 30;
      ctx.font = `900 ${bold}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
      const x = flip ? -(radius - 44) : radius - 44;
      ctx.lineJoin = "round";
      ctx.lineWidth = 7;
      ctx.strokeStyle = "rgba(8,6,4,.62)";
      ctx.strokeText(sl.label, x, 0);
      ctx.fillStyle = sl.type === "token" ? "#fff8d6" : "#ffffff";
      ctx.fillText(sl.label, x, 0);
      ctx.restore();
    });
    /* Bullseye rings around the token slice. */
    const tokenIdx = XPW_SLICES.findIndex((sl) => sl.type === "token");
    if (tokenIdx >= 0) {
      const mid = -Math.PI / 2 + tokenIdx * step;
      const bx = cx + Math.cos(mid) * radius * 0.72;
      const by = cy + Math.sin(mid) * radius * 0.72;
      ctx.strokeStyle = "rgba(255,255,255,.92)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(bx, by, 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,215,0,.95)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(bx, by, 38, 0, Math.PI * 2);
      ctx.stroke();
    }
    /* Center cap. */
    const hub = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius * 0.25);
    hub.addColorStop(0, "#fff3c4");
    hub.addColorStop(0.5, "#e0a33a");
    hub.addColorStop(1, "#4a2604");
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = hub;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(30,18,4,.72)";
    ctx.stroke();
  };
  var xpwNailSvg = () => {
    return `<svg viewBox="0 0 56 120" width="44" height="94" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="xpw-nail-head" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3f6fa"/><stop offset="0.5" stop-color="#9aa4b2"/><stop offset="1" stop-color="#465060"/></linearGradient>
        <linearGradient id="xpw-nail-shaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a6474"/><stop offset="0.45" stop-color="#eef2f7"/><stop offset="1" stop-color="#39414f"/></linearGradient>
      </defs>
      <rect x="21" y="16" width="14" height="66" fill="url(#xpw-nail-shaft)"/>
      <path d="M19 26 h18 M19 36 h18 M19 46 h18 M19 56 h18 M19 66 h18" stroke="#2b3240" stroke-width="3" opacity=".85"/>
      <polygon points="20,82 36,82 28,116" fill="url(#xpw-nail-shaft)"/>
      <ellipse cx="28" cy="14" rx="24" ry="11" fill="url(#xpw-nail-head)" stroke="#2b3240" stroke-width="2"/>
      <ellipse cx="28" cy="12" rx="16" ry="6" fill="rgba(255,255,255,.5)"/>
    </svg>`;
  };
  var xpwLayerHtml = () => `
    <div class="xpw-layer" id="xp-wheel-layer" hidden data-slices="${XPW_SLICES.length}">
      <div class="xpw-backdrop" data-action="xp-wheel-close"></div>
      <section class="xpw-panel" role="dialog" aria-modal="true" aria-label="XP Spin Wheel">
        <div class="xpw-head">
          <div>
            <div class="eyebrow">XP Spin Wheel</div>
            <h2 class="xpw-title">${icon("star")} Spin the roofing wheel</h2>
          </div>
          <button class="icon-btn xpw-close" type="button" data-action="xp-wheel-close" aria-label="Close XP Spin Wheel">${icon("x")}</button>
        </div>
        <div class="xpw-stats">
          <div class="xpw-stat">
            <div class="xpw-stat-label">All-time XP won</div>
            <div class="xpw-stat-num" id="xpw-my-won">0 XP</div>
            <div class="tiny dim" id="xpw-my-extra">0 Super XP &middot; 0 tokens</div>
          </div>
          <div class="xpw-stat xpw-stat-given">
            <div class="xpw-stat-label">XP given out</div>
            <div class="xpw-stat-num" id="xpw-given">0 XP</div>
            <div class="tiny dim" id="xpw-given-extra">0 Super XP &middot; 0 tokens</div>
          </div>
        </div>
        <div class="xpw-stage">
          <div class="xpw-pointer" id="xpw-pointer">${xpwNailSvg()}</div>
          <div class="xpw-wheel">
            <div class="xpw-rotor" id="xpw-rotor">
              <canvas id="xpw-canvas" aria-label="XP Spin Wheel with 20 prize slices"></canvas>
            </div>
            <div class="xpw-hub" aria-hidden="true"><span>XP</span></div>
            <div class="xpw-sparkle" aria-hidden="true"></div>
          </div>
        </div>
        <div class="xpw-result" id="xpw-result" role="status">Tap Spin to play. Two free spins every 24 hours.</div>
        <div class="xpw-controls">
          <button class="btn primary xpw-spin-btn" id="xpw-spin-btn" type="button" data-action="xp-wheel-spin">${icon("star")}<span id="xpw-spin-label">Spin free</span></button>
          <div class="xpw-free" id="xpw-free-left">Checking spins&hellip;</div>
        </div>
        <div class="xpw-history" id="xpw-history">
          <div class="xpw-hist-head"><b>${icon("clock")} Spin history</b><span class="xpw-hist-count" id="xpw-hist-count"></span></div>
          <div class="xpw-hist-audit" id="xpw-hist-audit"></div>
          <div class="xpw-hist-list" id="xpw-hist-list"></div>
          <button class="btn xs subtle xpw-hist-more" id="xpw-hist-more" type="button" data-action="xp-wheel-history-all" hidden></button>
        </div>
        <div class="xpw-odds">
          <b>20 slices.</b> 18 XP prizes from 5 XP to 200 XP, 1 Super XP slice (100 Super XP) and 1 super token bullseye slice (1 token = 850 Super XP). Every slice is 1 in 20. Free spins: 2 every 24 hours. Extra spin: ${numFmt(XPW_COST_XP)} XP. The prize value averages about 106 XP a spin, so the house keeps the rest of each paid spin.
        </div>
      </section>
    </div>`;
  var xpwRender = (acc) => {
    const layer = document.getElementById("xp-wheel-layer");
    if (!layer) return;
    const me = acc || xpwAccount();
    const spins = xpwSpins();
    if (!me) {
      const won = document.getElementById("xpw-my-won");
      if (won) won.textContent = "Sign in";
      return;
    }
    const mine = xpwMine(me);
    const myXp = xpwSum(mine, "xp");
    const mySuper = xpwSum(mine, "superXp");
    const myTokens = xpwSum(mine, "tokens");
    const allXp = xpwSum(spins, "xp");
    const allSuper = xpwSum(spins, "superXp");
    const allTokens = xpwSum(spins, "tokens");
    const myWon = document.getElementById("xpw-my-won");
    if (myWon) myWon.textContent = `${numFmt(myXp)} XP`;
    const myExtra = document.getElementById("xpw-my-extra");
    if (myExtra) myExtra.textContent = `${numFmt(mySuper)} Super XP \xB7 ${numFmt(myTokens)} token${myTokens === 1 ? "" : "s"}`;
    const given = document.getElementById("xpw-given");
    if (given) given.textContent = `${numFmt(allXp)} XP`;
    const givenExtra = document.getElementById("xpw-given-extra");
    if (givenExtra) givenExtra.textContent = `${numFmt(allSuper)} Super XP \xB7 ${numFmt(allTokens)} token${allTokens === 1 ? "" : "s"}`;
    layer.dataset.myWon = String(myXp);
    layer.dataset.given = String(allXp);
    layer.dataset.mySuperXp = String(mySuper);
    layer.dataset.myTokens = String(myTokens);
    layer.dataset.givenSuperXp = String(allSuper);
    layer.dataset.givenTokens = String(allTokens);
    const freeLeft = xpwFreeLeft(me);
    const avail = xpwAvailable(me);
    layer.dataset.freeLeft = String(freeLeft);
    layer.dataset.availableXp = String(avail);
    const label = document.getElementById("xpw-spin-label");
    const btn = document.getElementById("xpw-spin-btn");
    const freeEl = document.getElementById("xpw-free-left");
    if (label) label.textContent = freeLeft > 0 ? `Spin free (${freeLeft} left)` : `Spin for ${numFmt(XPW_COST_XP)} XP`;
    if (btn) btn.disabled = Boolean(xpwBusy) || (freeLeft <= 0 && avail < XPW_COST_XP);
    if (freeEl) {
      if (xpwBusy) freeEl.textContent = "The wheel is turning\u2026";
      else if (freeLeft > 0) freeEl.textContent = `${freeLeft} free spin${freeLeft === 1 ? "" : "s"} left in your 24 hours \xB7 ${numFmt(avail)} XP available for extra spins`;
      else {
        const nextAt = xpwNextFreeAt(me);
        const nextTxt = nextAt ? `Next free spin in ${xpwTimeLeft(nextAt - Date.now())}` : "Free spins reset 24 hours after each spin";
        freeEl.textContent = avail >= XPW_COST_XP
          ? `${nextTxt} \xB7 an extra spin costs ${numFmt(XPW_COST_XP)} XP (you have ${numFmt(avail)} XP)`
          : `${nextTxt} \xB7 an extra spin costs ${numFmt(XPW_COST_XP)} XP and you have ${numFmt(avail)} XP`;
      }
    }
    /* Spin history for this account, with the audit check on every row. */
    const audit = xpwAudit(me.spinKey);
    const histAudit = document.getElementById("xpw-hist-audit");
    if (histAudit) {
      histAudit.dataset.state = audit.total ? (audit.ok ? "ok" : "warn") : (mine.length ? "warn" : "empty");
      histAudit.dataset.spins = String(audit.total);
      histAudit.textContent = audit.total
        ? (audit.ok
          ? `Audit checked ${audit.total} spin${audit.total === 1 ? "" : "s"} for this account. Every prize, XP row, Super XP wallet row and audit line matches.`
          : `Audit checked ${audit.total} spin${audit.total === 1 ? "" : "s"} for this account. ${audit.problems.length} thing${audit.problems.length === 1 ? "" : "s"} need${audit.problems.length === 1 ? "s" : ""} a look.`)
        : (mine.length ? `This account has ${mine.length} spin${mine.length === 1 ? "" : "s"} that need${mine.length === 1 ? "s" : ""} the office audit.` : "No spins on record yet. The first spin is checked and listed here.");
    }
    const histCount = document.getElementById("xpw-hist-count");
    if (histCount) histCount.textContent = mine.length ? `${mine.length} spin${mine.length === 1 ? "" : "s"}` : "";
    const histList = document.getElementById("xpw-hist-list");
    if (histList) {
      const shownMine = xpwHistAll ? mine : mine.slice(0, 5);
      histList.innerHTML = shownMine.length ? shownMine.map((spin) => {
        const spinIssues = audit.issues[String(spin.id || "")] || [];
        const paidTag = spin.paid === "xp" ? `Extra spin \xB7 ${numFmt(Number(spin.costXp) || XPW_COST_XP)} XP paid` : "Free spin";
        return `<div class="xpw-hist-row${spinIssues.length ? " xpw-hist-bad" : ""}" data-spin="${esc(String(spin.id || ""))}" data-state="${spinIssues.length ? "check" : "ok"}">
          <div class="xpw-hist-top"><span class="xpw-hist-prize">${esc(xpwPrizeText(spin))}</span><span class="xpw-hist-tag">${esc(paidTag)}</span></div>
          <div class="xpw-hist-meta"><span>${esc(fmtDateTime(spin.at))}</span> \xB7 <code>${esc(String(spin.id || ""))}</code></div>
          <div class="xpw-hist-check">${spinIssues.length ? esc(spinIssues.join(" \xB7 ")) : "Records match"}</div>
        </div>`;
      }).join("") : `<div class="xpw-hist-empty">No spins yet for this account.</div>`;
    }
    const histMore = document.getElementById("xpw-hist-more");
    if (histMore) {
      histMore.hidden = mine.length <= 5;
      histMore.textContent = xpwHistAll ? "Show newest 5" : `Show all ${mine.length} spins`;
    }
  };
  var xpwOpen = () => {
    const acc = xpwAccount();
    if (!acc) return toast("Sign in to spin", "The XP Spin Wheel opens with a partner, sales, crew, owner or customer account.", "warn");
    let layer = document.getElementById("xp-wheel-layer");
    if (!layer) {
      document.body.insertAdjacentHTML("beforeend", xpwLayerHtml());
      layer = document.getElementById("xp-wheel-layer");
      xpwDraw(document.getElementById("xpw-canvas"));
    }
    layer.hidden = false;
    document.body.classList.add("xpw-open");
    xpwHistAll = false;
    xpwRender(acc);
    return true;
  };
  var xpwClose = () => {
    const layer = document.getElementById("xp-wheel-layer");
    if (layer) layer.hidden = true;
    document.body.classList.remove("xpw-open");
  };
  var xpwScore = () => {
    const layer = document.getElementById("xp-wheel-layer");
    if (!layer || layer.hidden) return;
    xpwRender();
  };
  var xpwSpin = () => {
    if (xpwBusy) return;
    const acc = xpwAccount();
    if (!acc) return toast("Sign in to spin", "The XP Spin Wheel opens with an account.", "warn");
    const freeLeft = xpwFreeLeft(acc);
    const paid = freeLeft <= 0;
    const avail = xpwAvailable(acc);
    if (paid && avail < XPW_COST_XP) {
      toast("No spins left", `Both free spins in your 24 hours are used. An extra spin costs ${numFmt(XPW_COST_XP)} XP and you have ${numFmt(avail)} XP.`, "warn");
      xpwRender(acc);
      return;
    }
    xpwBusy = true;
    const idx = xpwRandomIndex();
    const sl = XPW_SLICES[idx];
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const spinId = `XPW-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const cost = paid ? XPW_COST_XP : 0;
    let spendId = "";
    if (paid && !acc.wheelOnly) {
      const spend = xpSpendCreate({
        kind: acc.kind, partnerId: acc.partnerId, crew: acc.crew, area: "wheel", itemId: "wheel-spin",
        name: "XP Spin Wheel spin", cost, meta: { spinId }
      });
      spendId = spend.id;
    }
    const earnId = xpwAddEarn(acc, sl.xp || 0, spinId);
    const superAwarded = sl.superXp > 0 ? xpwAwardSuper(acc, sl.superXp, sl.tokens || 0, `XP Spin Wheel win \xB7 ${sl.label}`, spinId) : false;
    const s2 = get();
    s2.roofing = s2.roofing || {};
    if (!s2.roofing.xpWheel || typeof s2.roofing.xpWheel !== "object") s2.roofing.xpWheel = { spins: [] };
    if (!Array.isArray(s2.roofing.xpWheel.spins)) s2.roofing.xpWheel.spins = [];
    const spin = {
      id: spinId, at, accountKey: acc.spinKey, walletKey: acc.key, role: acc.role, kind: acc.kind,
      partnerId: acc.partnerId || "", crew: acc.crew || "", email: acc.email || "", name: acc.name || "",
      sliceId: sl.id, label: sl.label, type: sl.type, xp: sl.xp || 0, superXp: sl.superXp || 0, tokens: sl.tokens || 0,
      paid: paid ? "xp" : "free", costXp: cost, spendId, earnId, superAwarded, auditRef: ""
    };
    s2.roofing.xpWheel.spins.unshift(spin);
    s2.roofing.xpWheel.spins = s2.roofing.xpWheel.spins.slice(0, 500);
    const auditRef = addAudit({
      action: XPW_AUDIT_ACTION,
      subject: acc.name || acc.email || acc.role,
      outcome: `${paid ? "Extra spin" : "Free spin"} \xB7 ${xpwPrizeLine(sl)}${paid ? ` \xB7 ${numFmt(cost)} XP paid` : ""} \xB7 Spin ${spinId}`
    });
    spin.auditRef = auditRef || "";
    save();
    /* Start the turn: land the chosen slice under the roofing nail at the top. */
    const rotor = document.getElementById("xpw-rotor");
    const resultEl = document.getElementById("xpw-result");
    if (resultEl) {
      resultEl.textContent = "The wheel is turning\u2026";
      resultEl.dataset.state = "spinning";
      resultEl.dataset.lastWin = "";
    }
    xpwRender(acc);
    const step = 360 / XPW_SLICES.length;
    const target = ((360 - idx * step) % 360 + 360) % 360;
    const current = ((xpwRot % 360) + 360) % 360;
    const delta = ((target - current) % 360 + 360) % 360;
    const jitter = (Math.random() * 8) - 4;
    xpwRot += 360 * 7 + delta + jitter;
    if (rotor) {
      rotor.style.transition = "transform 4.6s cubic-bezier(.12,.72,.16,1)";
      rotor.style.transform = `rotate(${xpwRot}deg)`;
    }
    clearTimeout(xpwSpinTimer);
    xpwSpinTimer = setTimeout(() => {
      xpwBusy = false;
      const fresh = document.getElementById("xpw-result");
      if (fresh) {
        fresh.textContent = `${xpwPrizeLine(sl)} \xB7 ${paid ? `${numFmt(cost)} XP paid` : "free spin"}`;
        fresh.dataset.state = "won";
        fresh.dataset.lastWin = sl.id;
        fresh.dataset.lastXp = String(sl.xp || 0);
        fresh.dataset.lastSuperXp = String(sl.superXp || 0);
        fresh.dataset.lastTokens = String(sl.tokens || 0);
        fresh.classList.remove("xpw-result-pop");
        void fresh.offsetWidth;
        fresh.classList.add("xpw-result-pop");
      }
      xpwRender();
      if (typeof render === "function") render();
    }, 4750);
  };
  window.addEventListener("tsf:state-applied", () => xpwScore());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const layer = document.getElementById("xp-wheel-layer");
    if (layer && !layer.hidden) xpwClose();
  });
  var handlersXpWheel = {
    "xp-wheel-open": () => { xpwOpen(); },
    "xp-wheel-close": () => { xpwClose(); },
    "xp-wheel-spin": () => { xpwSpin(); },
    "xp-wheel-history-all": () => { xpwHistAll = !xpwHistAll; xpwRender(); }
  };
