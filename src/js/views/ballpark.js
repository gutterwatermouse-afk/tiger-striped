  // files/js/views/ballpark.js
  var SIZES = [
    { id: "small", label: "Small bungalow", squares: 14, note: "1,400 sq ft" },
    { id: "average", label: "Average house", squares: 20, note: "2,000 sq ft" },
    { id: "large", label: "Large two-storey", squares: 28, note: "2,800 sq ft" },
    { id: "big", label: "Large or complex roof", squares: 36, note: "3,600 sq ft" }
  ];
  var MATERIALS2 = [
    { id: "asphalt", label: "Architectural asphalt shingle", opt: "Asphalt shingle · Class 4", mult: 1 },
    { id: "metal", label: "Standing-seam metal", opt: "Metal · standing seam", mult: 1.75 },
    { id: "cedar", label: "Cedar shake", opt: "Cedar shake · natural", mult: 2.1 }
  ];
  var round100 = (n4) => Math.round(n4 / 100) * 100;
  var bpPhoto = "";
  var bpName = "";
  var bpPhone = "";
  var bpEmail = "";
  var bpSent = null;
  /* Keep the four choices outside the page markup so a re-render (for example
     after a validation message) cannot quietly put the form back on Calgary /
     average / 6/12 / asphalt and save a different range than the one on screen. */
  var bpPick = { city: "Calgary", size: "average", pitch: 6, material: "asphalt" };
  var fields = () => {
    const read = (id) => document.getElementById(id)?.value;
    const rawCity = read("bp-city");
    const city = ALBERTA_ROOF_PRICES.some((c) => c.city === rawCity) ? rawCity : (ALBERTA_ROOF_PRICES.some((c) => c.city === bpPick.city) ? bpPick.city : "Calgary");
    const rawSize = read("bp-size");
    const size = SIZES.some((z) => z.id === rawSize) ? rawSize : bpPick.size;
    const rawPitch = Number(read("bp-pitch"));
    const pitch = ALBERTA_PITCHES.includes(rawPitch) ? rawPitch : bpPick.pitch;
    const rawMaterial = read("bp-material");
    const material = MATERIALS2.some((m) => m.id === rawMaterial) ? rawMaterial : bpPick.material;
    bpPick = { city, size, pitch, material };
    return { ...bpPick };
  };
  var ballparkFor = ({ city, size, pitch, material }) => {
    const row2 = cityPriceRow(city);
    const sq = (SIZES.find((x) => x.id === size) || SIZES[1]).squares;
    const mat = MATERIALS2.find((x) => x.id === material) || MATERIALS2[0];
    const scale = sq / TYPICAL_ROOF_SQUARES * (pitchMultiplier(pitch) / pitchMultiplier(6)) * mat.mult;
    const low = round100(row2.low * scale);
    const high = round100(row2.high * scale);
    return { row: row2, squares: sq, material: mat, low, high, mid: round100((low + high) / 2) };
  };
  var resultHtml = (b) => `
  <div class="num" style="font-size:40px;font-weight:750;letter-spacing:-.02em">${money(b.low)} \u2013 ${money(b.high)}</div>
  <div class="small muted mt6">for ${b.squares} squares in ${esc(b.row.city)} \xB7 ${b.material.label.toLowerCase()} \xB7 ${b.row.note.toLowerCase()}</div>
  <div class="note mt14">${icon("shield")} This is a ballpark from the Alberta price book, not a quote. Materials, tear-off layers, deck repair and access are checked on the free walk-through. The price you sign is the price you pay \u2014 nothing is added after the work starts unless you approve a written change.</div>
  <div class="tiny dim mt10">Typical ${esc(b.row.city)} range for a 20-square roof at 6/12: ${money(b.row.low)} \u2013 ${money(b.row.high)}. GST is not included above.</div>`;
  function ballparkPage() {
    const s2 = get();
    const pick = fields();
    const city = pick.city;
    const b = ballparkFor(pick);
    return {
      title: "Instant ballpark",
      eyebrow: "Tiger Striped \xB7 Alberta",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Thirty seconds", "tiger")}${badge("No visit needed", "viking")}</div>
          <h1>Snap the roof, see the ballpark</h1>
          <div class="lede">One photo, two taps, a real number to plan around. If the range suits you, book the free walk-through and we measure it properly.</div>
        </div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${icon("camera")}Your roof</h3><div class="right">${badge("Photo optional", "muted")}</div></div>
          <div class="flex gap12 wrap" style="align-items:center">
            <label class="btn ghost" style="cursor:pointer">
              ${icon("camera")}Take or choose a photo
              <input id="bp-photo" type="file" accept="image/*" capture="environment" style="display:none">
            </label>
            <span class="tiny dim">A photo helps the estimator see the pitch, the valleys and the condition.</span>
          </div>
          <div id="bp-photo-preview" class="mt12">${bpPhoto ? `<img src="${bpPhoto}" alt="Your roof" style="max-width:220px;border-radius:10px" loading="lazy" decoding="async">` : ""}</div>
          <div class="grid g2 mt18" style="gap:12px">
            <label class="tiny dim">Town
              <select class="input mt4" id="bp-city">${ALBERTA_ROOF_PRICES.map((c) => `<option value="${esc(c.city)}" ${c.city === city ? "selected" : ""}>${esc(c.city)}</option>`).join("")}</select>
            </label>
            <label class="tiny dim">House
              <select class="input mt4" id="bp-size">${SIZES.map((z) => `<option value="${esc(z.id)}" ${z.id === pick.size ? "selected" : ""}>${esc(z.label)} \xB7 ${z.note}</option>`).join("")}</select>
            </label>
            <label class="tiny dim">Roof pitch
              <select class="input mt4" id="bp-pitch">${ALBERTA_PITCHES.map((p) => `<option value="${p}" ${p === pick.pitch ? "selected" : ""}>${p}/12${p === 4 ? " \xB7 walkable" : p === 12 ? " \xB7 steep" : ""}</option>`).join("")}</select>
            </label>
            <label class="tiny dim">Material
              <select class="input mt4" id="bp-material">${MATERIALS2.map((m) => `<option value="${esc(m.id)}" ${m.id === pick.material ? "selected" : ""}>${esc(m.opt)}</option>`).join("")}</select>
            </label>
          </div>
        </div>
        <div class="col gap16">
          <div class="card" style="border-color:rgba(255,138,31,.3)">
            <div class="card-head"><h3>Your ballpark</h3><div class="right">${badge("Updates live", "ok")}</div></div>
            <div id="bp-out">${resultHtml(b)}</div>
          </div>
          ${bpSent ? `<div class="card tint-viking" id="bp-sent">
            <div class="card-head"><h3>${icon("check")}Request sent</h3>${badge(bpSent.id || "Sent", "ok")}</div>
            <div class="small">The office has your ballpark and photo for ${esc(bpSent.name || bpName || "your roof")}. A sales associate will call ${esc(bpSent.phone || bpPhone || "the number you gave")} to book the free walk-through.</div>
            ${bpSent.guest ? `<div class="note mt12">${icon("user")} <b>Keep this request.</b> Create an account and the name, phone and town you entered come with you \u2014 nothing is retyped.<a class="btn viking block mt10" href="#/customer">Create an account</a></div>` : ""}
            <div class="btn-row mt12">
              <a class="btn ghost sm" href="#/booking">${icon("calendar")}Pick a visit day</a>
              <a class="btn ghost sm" href="#/quote">${icon("send")}Full quote request</a>
              <button class="btn ghost sm" type="button" data-action="bp-reset">${icon("plus")}Send another</button>
            </div>
          </div>` : `<div class="card">
            <div class="card-head"><h3>${icon("send")}Send it to the office</h3></div>
            <div class="small muted mb12">We will call with a firm number and a date. No charge, no obligation.</div>
            <div class="col gap8">
              <input class="input" id="bp-name" placeholder="Your name" aria-label="Your name" autocomplete="name" value="${esc(bpName)}">
              <input class="input" id="bp-phone" placeholder="Phone" aria-label="Phone number" inputmode="tel" autocomplete="tel" value="${esc(bpPhone)}">
              <input class="input" id="bp-email" type="email" placeholder="Email (optional)" aria-label="Email address (optional)" autocomplete="email" value="${esc(bpEmail)}">
              <button class="btn primary block" data-action="bp-send">${icon("check")}Book the free walk-through</button>
            </div>
            <div class="tiny dim mt10">Your photo and range are filed with the request, so the estimator arrives already knowing the roof.</div>
          </div>`}
        </div>
      </div>
      ${s2.role === "admin" || s2.role === "sales" ? `<div class="tiny dim mt18">Office note: this page is public. Requests land in the quote inbox with the photo and the range the customer saw.</div>` : ""}`
    };
  }
  var redraw = () => {
    const out = document.getElementById("bp-out");
    if (!out) return;
    out.innerHTML = resultHtml(ballparkFor(fields()));
  };
  if (typeof document !== "undefined") {
    document.addEventListener("change", async (e) => {
      if (!document.getElementById("bp-out")) return;
      if (e.target && e.target.id === "bp-photo") {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        bpPhoto = await compressPhoto(file);
        const box = document.getElementById("bp-photo-preview");
        if (box) box.innerHTML = bpPhoto ? `<img src="${bpPhoto}" alt="Your roof" style="max-width:220px;border-radius:10px" loading="lazy" decoding="async">` : "";
        toast(bpPhoto ? "Photo added" : "That photo could not be read", bpPhoto ? "It will go with your request so the estimator sees the roof." : "You can still get a ballpark without it.", bpPhoto ? "ok" : "warn");
        return;
      }
      if (e.target && ["bp-city", "bp-size", "bp-pitch", "bp-material"].includes(e.target.id)) {
        fields();
        redraw();
      }
    });
  }
  var handlers23 = {
    "bp-send": () => {
      const s2 = get();
      if (bpSent) {
        render();
        return toast("Request already sent", `${bpSent.id || "Your request"} is already in the office quote inbox.`, "info");
      }
      const name = String(document.getElementById("bp-name")?.value || "").trim();
      const phone = String(document.getElementById("bp-phone")?.value || "").trim();
      const email = String(document.getElementById("bp-email")?.value || "").trim();
      bpName = name;
      bpPhone = phone;
      bpEmail = email;
      if (name.length < 2) return toast("Your name, please", "So the estimator knows who to ask for.", "warn");
      if (phone.replace(/[^0-9]/g, "").length < 7) return toast("A phone number, please", "That is how we book the walk-through.", "warn");
      if (email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return toast("Check the email", "Enter a valid email address, or leave it empty.", "warn");
      const f = fields();
      const b = ballparkFor(f);
      s2.roofing.quoteRequests = s2.roofing.quoteRequests || [];
      const existing = s2.roofing.quoteRequests.find((r) => r && r.source === "Ballpark" && String(r.status || "New") === "New" && String(r.phone || "") === phone && String(r.email || "").toLowerCase() === email.toLowerCase());
      if (existing) {
        bpSent = existing;
        render();
        return toast("Request already on file", `${existing.id} is already in the office quote inbox.`, "info");
      }
      const guestQuote = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
      const emailKey = email.toLowerCase();
      const account = emailKey ? (s2.customers || []).find((c) => String(c.email || "").trim().toLowerCase() === emailKey) : null;
      const group = `QR-G${String(Date.now()).slice(-5)}`;
      const q = {
        id: `QR-${nextNumber("quoteRequest", { floor: 1e3, taken: (n4) => s2.roofing.quoteRequests.some((r) => String(r.id) === `QR-${n4}`) })}`,
        group,
        trades: ["Roofing"],
        name,
        phone,
        email,
        address: "Ask on the walk-through",
        city: f.city,
        trade: "roofing",
        description: `Instant ballpark${bpPhoto ? " from a photo" : ""}: ${money(b.low)} \u2013 ${money(b.high)} for ${b.squares} squares, ${b.material.label.toLowerCase()}, ${f.pitch}/12 pitch. Book the free walk-through.`,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        status: "New",
        source: "Ballpark",
        guest: guestQuote,
        customerId: account?.id || null,
        photo: bpPhoto || "",
        ballpark: { low: b.low, high: b.high, squares: b.squares, pitch: f.pitch, material: b.material.id, city: f.city, at: (/* @__PURE__ */ new Date()).toISOString() }
      };
      s2.roofing.quoteRequests.unshift(q);
      bpSent = q;
      save();
      render();
      toast("Request sent", `${name} \xB7 ${money(b.low)} \u2013 ${money(b.high)}. It is in the quote inbox${bpPhoto ? " with your photo" : " with the range you saw"}.`, "ok");
    },
    "bp-reset": () => {
      bpSent = null;
      bpPhoto = "";
      bpName = "";
      bpPhone = "";
      bpEmail = "";
      render();
    }
  };

