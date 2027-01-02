  // files/js/views/advertising.js
  /* Tiger Striped advertising: the $2,500 a year (365-day) Main Partner tier. A partner
     signs in, chooses and pays for the tier, then uploads a picture, video and
     audio, writes the ad, picks a font and colours, and runs it on up to five
     pages for 365 days. */
  var tsAdPreviewHtml = (ad, kind) => {
    if (kind === "picture") return ad.image ? `<img class="ts-ad-upload-preview" src="${esc(ad.image)}" alt="Advertisement picture preview" loading="lazy" decoding="async">` : `<span class="tiny dim">No picture yet.</span>`;
    if (kind === "video") {
      const poster = tsAdMediaValid(ad.videoPoster, ["image"], 2500000);
      return ad.video ? `<video class="ts-ad-upload-video" controls preload="metadata"${poster ? ` poster="${esc(poster)}"` : ""} src="${esc(ad.video)}"></video>` : `<span class="tiny dim">No video yet.</span>`;
    }
    return ad.audio ? `<audio class="ts-ad-upload-audio" controls preload="metadata" src="${esc(ad.audio)}"></audio>` : `<span class="tiny dim">No audio yet.</span>`;
  };
  var tsAdPosterRefs = (kind) => {
    const k = kind === "video-b" ? "video-b" : "video";
    return {
      kind: k,
      prefix: k === "video-b" ? "ad-video-b-poster" : "ad-video-poster",
      videoId: `ad-${k}-data`,
      videoPreviewId: `ad-${k}-preview`,
      picId: k === "video-b" ? "ad-picture-b-data" : "ad-picture-data"
    };
  };
  var tsAdPosterPreviewHtml = (kind, poster, picture) => {
    if (poster) return `<div class="ts-ad-poster-chosen"><img class="ts-ad-upload-preview" src="${esc(poster)}" alt="Video poster preview" loading="lazy" decoding="async"><div class="between mt4 gap8 wrap"><span class="tiny">Picked frame shows before the video plays.</span><button class="btn xs ghost" type="button" data-ad-poster-clear="${esc(kind)}">${icon("x")}Clear poster</button></div></div>`;
    if (picture) return `<div class="ts-ad-poster-fallback"><img class="ts-ad-upload-preview" src="${esc(picture)}" alt="Uploaded picture used as video poster" loading="lazy" decoding="async"><span class="tiny dim">Using your uploaded picture as the poster.</span></div>`;
    return `<span class="tiny dim">No poster yet. Pick a frame from your video or upload a picture.</span>`;
  };
  var tsAdPaintPosterPreview = (kind) => {
    const r = tsAdPosterRefs(kind);
    const posterEl = document.getElementById(`${r.prefix}-data`);
    const picEl = document.getElementById(r.picId);
    const poster = tsAdMediaValid(posterEl?.value || "", ["image"], 2500000);
    const picture = tsAdMediaValid(picEl?.value || "", ["image"], 2500000);
    const host = document.getElementById(`${r.prefix}-preview`);
    if (host) host.innerHTML = tsAdPosterPreviewHtml(r.kind, poster, picture);
    const videoData = document.getElementById(r.videoId)?.value || "";
    const videoPrev = document.getElementById(r.videoPreviewId);
    if (videoPrev) videoPrev.innerHTML = tsAdPreviewHtml({ video: videoData, videoPoster: poster }, "video");
  };
  var tsAdSetPoster = (kind, data, at = 0) => {
    const r = tsAdPosterRefs(kind);
    const clean = tsAdMediaValid(data, ["image"], 2500000);
    const dataEl = document.getElementById(`${r.prefix}-data`);
    if (dataEl) dataEl.value = clean;
    const atEl = document.getElementById(`${r.prefix}-at`);
    if (atEl) atEl.value = clean ? String(Math.max(0, Math.min(TS_AD_VIDEO_MAX_SECONDS, Number(at) || 0))) : "";
    tsAdPaintPosterPreview(r.kind);
    if (document.getElementById("ts-ad-form")) tsAdCaptureForm();
  };
  var tsAdCaptureVideoFrames = (src, count = 6) => new Promise((resolve) => {
    const frames = [];
    let skipped = 0;
    let bestDark = null;
    let settled = false;
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(hard);
      try { video.removeAttribute("src"); video.load(); } catch (err) {}
      if (!frames.length && bestDark) frames.push(bestDark);
      frames.skipped = skipped;
      resolve(frames);
    };
    const hard = setTimeout(finish, 9000);
    const seek = (t) => new Promise((done) => {
      let ended = false;
      const end = () => {
        if (ended) return;
        ended = true;
        video.removeEventListener("seeked", end);
        clearTimeout(wait);
        done();
      };
      const wait = setTimeout(end, 1800);
      video.addEventListener("seeked", end, { once: true });
      try { video.currentTime = t; } catch (err) { end(); }
    });
    const grab = () => {
      try {
        const w = Number(video.videoWidth) || 0;
        const h = Number(video.videoHeight) || 0;
        if (!w || !h) return null;
        const scale = Math.min(1, 480 / w);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const data = tsAdMediaValid(canvas.toDataURL("image/jpeg", 0.78), ["image"], 2500000);
        if (!data) return null;
        let sum = 0;
        let darkPixels = 0;
        let samples = 0;
        try {
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          for (let i = 0; i < pixels.length; i += 16) {
            const luma = 0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
            sum += luma;
            if (luma < 18) darkPixels += 1;
            samples += 1;
          }
        } catch (err) {}
        const luma = samples ? sum / samples : 0;
        const dark = samples > 0 && (luma < 26 || darkPixels / samples > 0.86);
        return { data, luma: Math.round(luma), dark };
      } catch (err) {
        return null;
      }
    };
    video.onerror = finish;
    video.onloadedmetadata = async () => {
      try {
        const rawDur = Number(video.duration);
        const duration = Number.isFinite(rawDur) && rawDur > 0.05 ? Math.min(rawDur, TS_AD_VIDEO_MAX_SECONDS) : 1;
        const times = [];
        const candidates = count + 4;
        for (let i = 0; i < candidates; i += 1) {
          const t = duration > 0.2 ? Math.min(duration - 0.05, Math.max(0.01, duration * (0.06 + (i / Math.max(1, candidates - 1)) * 0.86))) : 0.01;
          const rounded = Math.round(t * 100) / 100;
          if (!times.some((x) => Math.abs(x - rounded) < 0.02)) times.push(rounded);
        }
        for (const t of times) {
          if (settled) break;
          await seek(t);
          const shot = grab();
          if (!shot) continue;
          if (shot.dark) {
            skipped += 1;
            if (!bestDark || shot.luma > bestDark.luma) bestDark = { at: t, data: shot.data, luma: shot.luma };
            continue;
          }
          if (frames.length < count) frames.push({ at: t, data: shot.data, luma: shot.luma });
        }
      } catch (err) {}
      finish();
    };
    video.src = src;
    try { video.load(); } catch (err) {}
  });
  var tsAdRenderPosterFrames = (kind) => {
    const r = tsAdPosterRefs(kind);
    const src = document.getElementById(r.videoId)?.value || "";
    tsAdCaptureVideoFrames(src, 6).then((frames) => {
      const host = document.getElementById("ad-poster-grid");
      if (!host) return;
      host.dataset.count = String(frames.length);
      host.dataset.skipped = String(frames.skipped || 0);
      const status = document.getElementById("ad-poster-status");
      const submit = document.querySelector('#modal-root .modal button[type="submit"]');
      if (!frames.length) {
        host.innerHTML = `<div class="note">${icon("alert")} This browser could not read a frame from this video. Try another video, or use your uploaded picture as the poster.</div>`;
        if (status) status.textContent = "No frames captured. The video can still use your uploaded picture as its poster.";
        if (submit) submit.disabled = true;
        return;
      }
      host.innerHTML = frames.map((f, i) => `<label class="ts-ad-poster-frame" data-brightness="${Number(f.luma) || 0}"><input type="radio" name="ad-poster-frame" value="${esc(f.data)}" data-at="${f.at}"${i === 0 ? " checked" : ""}><img src="${esc(f.data)}" alt="Video frame at ${esc(tsAdFmtDuration(f.at))}" loading="lazy" decoding="async"><span>${esc(tsAdFmtDuration(f.at))}</span></label>`).join("");
      if (status) status.textContent = `Pick one of ${frames.length} frames from your video.${frames.skipped ? ` ${frames.skipped} dark frame${frames.skipped === 1 ? "" : "s"} skipped.` : ""}`;
    });
  };
  var tsAdStripeState = { checked: false, configured: false, loading: null, at: 0 };
  var tsAdStripeNoteText = () => !tsAdStripeState.checked ? "Stripe check: checking connection…" : tsAdStripeState.configured ? "Stripe check: connected. Card payments are verified by Stripe before the tier turns on." : "Stripe check: not connected. Card payment is blocked; use e-Transfer.";
  var tsAdStripeNoteHtml = (id) => `<div class="tiny dim mt6 ts-ad-stripe-check" id="${esc(id)}" data-ad-stripe-check data-stripe-ready="${tsAdStripeState.checked ? (tsAdStripeState.configured ? "1" : "0") : ""}">${esc(tsAdStripeNoteText())}</div>`;
  var tsAdStripePaint = () => {
    if (typeof document === "undefined") return;
    document.querySelectorAll("[data-ad-stripe-check]").forEach((el) => {
      el.dataset.stripeReady = tsAdStripeState.checked ? (tsAdStripeState.configured ? "1" : "0") : "";
      el.textContent = tsAdStripeNoteText();
      el.classList.toggle("ok", tsAdStripeState.checked && tsAdStripeState.configured);
      el.classList.toggle("warn", tsAdStripeState.checked && !tsAdStripeState.configured);
    });
  };
  var tsAdStripeCheck = (force = false) => {
    if (!force && tsAdStripeState.checked && Date.now() - tsAdStripeState.at < 60000) { tsAdStripePaint(); return Promise.resolve(tsAdStripeState); }
    if (tsAdStripeState.loading && !force) return tsAdStripeState.loading;
    tsAdStripeState.loading = fetch("/api/ads/tier/status", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((out) => {
        const stripe = out && (out.stripe === true || (out.stripe && out.stripe.configured === true));
        tsAdStripeState.checked = true;
        tsAdStripeState.configured = Boolean(out && out.ok !== false && stripe);
        tsAdStripeState.at = Date.now();
        tsAdStripeState.loading = null;
        tsAdStripePaint();
        return tsAdStripeState;
      })
      .catch(() => {
        tsAdStripeState.checked = true;
        tsAdStripeState.configured = false;
        tsAdStripeState.at = Date.now();
        tsAdStripeState.loading = null;
        tsAdStripePaint();
        return tsAdStripeState;
      });
    return tsAdStripeState.loading;
  };
  var tsAdBusinessName = (c) => String(c?.company || c?.businessName || c?.name || "Your business");
  var tsAdIsAdvertiser = (s2) => Boolean(s2 && (s2.role === "contractor" || s2.role === "customer"));
  var tsAdCurrentAccount = (s2) => typeof tigerStoreAdvertiser === "function" ? tigerStoreAdvertiser(s2) : (s2?.role === "contractor" ? tigerStoreAdContractor(s2) : null);
  var tsAdAccountById = (s2, id) => typeof tigerStoreAdAccountById === "function" ? tigerStoreAdAccountById(s2, id) : ((s2?.roofing?.contractors || []).find((x) => x && String(x.id) === String(id)) || null);
  var TS_AD_VIDEO_MAX_SECONDS = 300;
  var tsAdFmtDuration = (seconds) => {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return `${min}:${String(sec).padStart(2, "0")}`;
  };
  /* Read the video length before accepting it. A file that cannot be read is
     still governed by the type and size checks; a readable file over five
     minutes is refused. */
  var tsAdCheckVideoDuration = (data) => new Promise((resolve) => {
    if (!data || typeof document === "undefined") return resolve({ ok: true, duration: 0, unknown: true });
    const probe = document.createElement("video");
    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { probe.removeAttribute("src"); probe.load(); } catch (err) {}
      resolve(result);
    };
    const timer = setTimeout(() => finish({ ok: true, duration: 0, unknown: true }), 2500);
    probe.preload = "metadata";
    probe.muted = true;
    probe.onloadedmetadata = () => {
      const duration = Number(probe.duration);
      if (Number.isFinite(duration) && duration > TS_AD_VIDEO_MAX_SECONDS + 0.5) finish({ ok: false, duration, limit: TS_AD_VIDEO_MAX_SECONDS });
      else finish({ ok: true, duration: Number.isFinite(duration) ? duration : 0 });
    };
    probe.onerror = () => finish({ ok: true, duration: 0, unknown: true });
    probe.src = data;
  });
  var tsAdOfferHtml = () => `<div class="ts-ad-offer">
    <div class="ts-ad-offer-item"><b>${money(TS_AD_TIER_PRICE)} a year</b><span class="tiny dim">Business advertising tier, 365-day term, plus 5% GST.</span></div>
    <div class="ts-ad-offer-item"><b>5 pages</b><span class="tiny dim">The Tiger Striped Store, Welcome page, Partners portal, Auction feed and Customer portal.</span></div>
    <div class="ts-ad-offer-item"><b>365 days</b><span class="tiny dim">Your ad runs for a full year from the day you pay.</span></div>
    <div class="ts-ad-offer-item"><b>Your own ad</b><span class="tiny dim">Write the words, upload a picture, video and audio, and pick the font and colours.</span></div>
  </div>`;
  var tsAdDate = (iso) => iso ? fmtDate(String(iso).slice(0, 10), true) : "";
  /* ---------- Enterprise advertising controls: readiness, placement and audit ---------- */
  var tsAdHexRgb = (hex) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 255, 255];
  };
  var tsAdLuminance = (hex) => {
    const [r, g, b] = tsAdHexRgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  var tsAdContrastRatio = (a, b) => {
    const la = tsAdLuminance(a), lb = tsAdLuminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  var tsAdPolicyChecks = (ad, tier = null) => {
    const headline = String(ad?.headline || "").trim();
    const text = String(ad?.text || "").trim();
    const cta = String(ad?.cta || "").trim();
    const pages = Array.isArray(ad?.pages) ? ad.pages : [];
    const exp = new Date(ad?.expiresAt || 0).getTime();
    const future = Number.isFinite(exp) && exp > Date.now();
    const media = [ad?.image ? "picture" : "", ad?.video ? "video" : "", ad?.audio ? "audio" : ""].filter(Boolean);
    const ratio = tsAdContrastRatio(ad?.bg, ad?.ink);
    const checks = [
      { key: "headline", ok: headline.length >= 8 && headline.length <= 80, label: "Headline is clear and within 80 characters", detail: `${headline.length} of 80 characters used` },
      { key: "text", ok: text.length >= 20 && text.length <= 600, label: "Ad text is complete", detail: `${text.length} characters · 20 minimum` },
      { key: "cta", ok: cta.length >= 3, label: "Button wording is set", detail: cta || "No button wording yet" },
      { key: "contrast", ok: ratio >= 4.5, label: "Text contrast is readable · 4.5:1 or more", detail: `${ratio.toFixed(1)}:1 between background and text` },
      { key: "media", ok: media.length > 0, label: "Picture, video or audio is attached", detail: media.length ? media.join(" · ") : "No media attached yet" },
      { key: "pages", ok: pages.length >= 1 && pages.length <= 5, label: "Ad runs on one to five pages", detail: `${pages.length} page${pages.length === 1 ? "" : "s"} selected` },
      { key: "term", ok: future, label: "365-day term is active", detail: future ? `Runs until ${esc(tsAdDate(new Date(exp).toISOString().slice(0, 10)))}` : tier && tier.active ? "Expiry needs attention" : "No active paid term" }
    ];
    const passed = checks.filter((c) => c.ok).length;
    return { checks, passed, score: checks.length ? Math.round((passed / checks.length) * 100) : 100 };
  };
  var tsAdAuditRows = (s2 = get(), business = "") => {
    const list = Array.isArray(s2?.audit) ? s2.audit : [];
    return list.filter((a) => a && /advertis/i.test(String(a.action || "")) && (!business || String(a.outcome || "").includes(business))).map((a) => ({
      ref: String(a.ref || a.id || ""),
      at: String(a.at || ""),
      actor: String(a.actor || "System"),
      role: String(a.actorRole || ""),
      action: String(a.action || "Action recorded"),
      subject: String(a.subject || ""),
      outcome: String(a.outcome || "")
    })).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  var tsAdExportAudit = (s2 = get()) => {
    const rows = tsAdAuditRows(s2);
    const header = ["Audit ref", "Date", "Actor", "Role", "Action", "Subject", "Outcome"];
    return {
      filename: `tiger-striped-advertising-audit-${todayISO()}.csv`,
      rows: [header, ...rows.map((a) => [a.ref, a.at, a.actor, a.role, a.action, a.subject, a.outcome])],
      count: rows.length
    };
  };
  var tsAdPlacementHtml = (s2, existing, isAdmin) => {
    const live = isAdmin ? null : tigerStoreLiveAds(s2).some((a) => existing && String(a.id) === String(existing.id));
    const labels = { store: "Facebook", welcome: "Instagram", partners: "Facebook", auctions: "TikTok", customer: "Amazon" };
    return `<div class="ts-ad-placements mt14" id="advertising-placements" data-count="${TS_AD_PAGES.length}">
      <div class="between wrap gap8"><b>Placement schedule</b><span class="tiny dim">${isAdmin ? "Live ads on each page right now" : "Where your ad is selected to run"}</span></div>
      <div class="ts-ad-placement-list mt8">
        ${TS_AD_PAGES.map((p) => {
          let status = "Open slot", tone = "muted";
          if (isAdmin) {
            const n = tigerStoreLiveAds(s2, p.id).length;
            status = n ? `${n} live ad${n === 1 ? "" : "s"}` : "Open slot";
            tone = n ? "ok" : "muted";
          } else {
            const selected = Boolean(existing && Array.isArray(existing.pages) && existing.pages.includes(p.id));
            status = !selected ? "Not selected" : existing.active === false ? "Paused" : live ? "Live" : "Not live";
            tone = status === "Live" ? "ok" : status === "Paused" ? "warn" : "muted";
          }
          return `<div class="ts-ad-placement" data-ad-placement="${esc(p.id)}" data-status="${esc(status)}"><div><b>${esc(p.label)}</b><span class="tiny dim">${esc(labels[p.id] || "Facebook")} layout</span></div>${badge(status, tone)}</div>`;
        }).join("")}
      </div>
    </div>`;
  };
  var tsAdGovernanceHtml = (s2 = get()) => {
    const role = s2.role;
    const isAdmin = role === "admin" || role === "sales";
    const c = tsAdIsAdvertiser(s2) ? tsAdCurrentAccount(s2) : null;
    const tier = tigerStoreAdTier(c);
    const data = tigerStoreData(s2);
    const allAds = (Array.isArray(data.ads) ? data.ads : []).filter(Boolean);
    const existing = c ? allAds.find((a) => a && String(a.contractorId) === String(c.id)) || null : null;
    if (!isAdmin && !(tsAdIsAdvertiser(s2) && c && tier.active && existing)) return "";
    const liveIds = new Set(tigerStoreLiveAds(s2).map((a) => String(a.id)));
    const ads = isAdmin ? allAds : [existing];
    const policies = ads.map((ad) => ({ ad, policy: tsAdPolicyChecks(ad, tigerStoreAdTier(tsAdAccountById(s2, ad.contractorId))) }));
    const compliance = policies.length ? Math.round(policies.reduce((sum, p) => sum + p.policy.score, 0) / policies.length) : 100;
    const liveCount = ads.filter((a) => liveIds.has(String(a.id))).length;
    const pausedCount = ads.filter((a) => a.active === false && (!a.status || a.status === "approved")).length;
    const business = existing ? String(existing.business || tsAdBusinessName(c)) : "";
    const audit = tsAdAuditRows(s2, isAdmin ? "" : business);
    const payments = Array.isArray(data.adPayments) ? data.adPayments.filter(Boolean) : [];
    const adTotal = round2(payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0));
    const partnerPolicy = !isAdmin && existing ? tsAdPolicyChecks(existing, tier) : null;
    const securitySets = ads.map((ad) => {
      const account = tsAdAccountById(s2, ad.contractorId);
      return tsAdSecurityChecks(ad, tigerStoreAdTier(account), account);
    });
    const securityChecks = !ads.length
      ? [{ key: "none", ok: true, label: "No campaigns to check yet", detail: "Checks run when a partner saves an ad or the office reviews one." }]
      : isAdmin
        ? securitySets[0].map((check, index) => {
            const passing = securitySets.filter((set) => set[index] && set[index].ok).length;
            return { key: check.key, ok: passing === securitySets.length, label: check.label, detail: `${passing} of ${securitySets.length} campaign${securitySets.length === 1 ? "" : "s"} pass this check` };
          })
        : securitySets[0];
    const controlChecks = [
      { key: "access", ok: true, label: "Partner login and paid tier required to save an ad", detail: "Signed-out guests and unpaid accounts cannot publish or change a campaign" },
      { key: "limits", ok: true, label: "Five-page limit and 365-day term are enforced", detail: "The builder caps pages at five and hides ads when the paid term ends" },
      { key: "media", ok: true, label: "Media files are checked before saving", detail: "Picture, video and audio types and size limits are validated" },
      { key: "audit", ok: audit.length > 0, label: "Campaign audit trail is recording", detail: `${audit.length} advertising audit line${audit.length === 1 ? "" : "s"} on file` },
      { key: "books", ok: true, label: "Tier payments post to the company books", detail: `${money(adTotal)} advertising cash recorded with GST` }
    ];
    const checks = partnerPolicy ? partnerPolicy.checks : controlChecks;
    const tiles = partnerPolicy
      ? `<div class="ts-gov-tile"><div class="tiny dim">Campaign version</div><b>v${Number(existing?.version) || 1}</b><span class="tiny dim">${existing.active === false ? "Paused" : liveIds.has(String(existing.id)) ? "Live now" : "Not live"}</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Pages selected</div><b>${(existing.pages || []).length} / 5</b><span class="tiny dim">of five available pages</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Term ends</div><b>${esc(existing.expiresAt ? tsAdDate(existing.expiresAt) : "—")}</b><span class="tiny dim">365-day term</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Audit lines</div><b>${audit.length}</b><span class="tiny dim">this campaign</span></div>`
      : `<div class="ts-gov-tile"><div class="tiny dim">Live ads</div><b>${liveCount}</b><span class="tiny dim">across five pages</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Paused ads</div><b>${pausedCount}</b><span class="tiny dim">turn back on from partner login</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Advertisers</div><b>${ads.length}</b><span class="tiny dim">saved campaigns</span></div>
        <div class="ts-gov-tile"><div class="tiny dim">Advertising cash</div><b>${money(adTotal)}</b><span class="tiny dim">incl. GST · in the books</span></div>`;
    const campaignsTable = isAdmin && policies.length
      ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="ts-ad-campaigns-table"><thead><tr><th>Campaign</th><th>Status</th><th>Version</th><th>Compliance</th><th>Results</th><th class="r">Pages</th><th>Updated</th></tr></thead><tbody>
          ${policies.map(({ ad, policy }) => {
            const isLive = liveIds.has(String(ad.id));
            const status = ad.status === "draft" ? "Draft" : ad.status === "in review" ? "In review" : ad.status === "rejected" ? "Rejected" : ad.active === false ? "Paused" : isLive ? "Live" : "Not live";
            const tone = status === "Live" ? "ok" : status === "In review" ? "viking" : status === "Paused" || status === "Rejected" ? "warn" : "muted";
            return `<tr data-ad-id="${esc(ad.id)}" data-ad-status="${esc(status)}" data-ad-version="${Number(ad.version) || 1}" data-ad-score="${policy.score}"><td class="small"><b>${esc(ad.business || "Partner")}</b><div class="tiny dim">${esc(ad.headline || "")}</div></td><td>${badge(status, tone)}</td><td class="small">v${Number(ad.version) || 1}</td><td class="small"><b>${policy.score}%</b><div class="tiny dim">${policy.passed} of ${policy.checks.length} checks</div></td><td class="small">${numFmt(tsAdMetrics(ad).views)} views<div class="tiny dim">${numFmt(tsAdMetrics(ad).clicks)} clicks · ${numFmt(tsAdMetrics(ad).ctaClicks)} buttons</div></td><td class="r num">${(ad.pages || []).length} / 5</td><td class="small">${esc(ad.updatedAt ? fmtDate(String(ad.updatedAt).slice(0, 10), true) : "—")}</td></tr>`;
          }).join("")}
        </tbody></table></div>`
      : "";
    const versionHistory = !isAdmin && existing
      ? (() => {
          const hist = Array.isArray(existing.history) && existing.history.length ? existing.history : [{ version: Number(existing.version) || 1, at: existing.updatedAt || existing.createdAt || "", by: existing.updatedBy || existing.advertiserEmail || "", headline: existing.headline || "", pages: existing.pages || [], status: existing.active === false ? "Paused" : "Active" }];
          const latestVersion = Number(existing.version) || 1;
          return `<div class="tbl-wrap mt12"><table class="tbl compact" id="ts-ad-version-table" data-versions="${hist.length}"><thead><tr><th>Version</th><th>Saved</th><th>By</th><th>Headline</th><th>Pages</th><th>Action</th></tr></thead><tbody>
            ${hist.slice().reverse().slice(0, 8).map((h) => { const hv = Number(h.version) || 1; const isLatest = hv === latestVersion; return `<tr data-version="${hv}"><td class="small"><b>v${hv}</b> ${badge(h.status || "Active", h.status === "Paused" || h.status === "Rejected" ? "warn" : h.status === "In review" ? "viking" : "muted")}</td><td class="small">${esc(h.at ? fmtDate(h.at) : "—")}</td><td class="small">${esc(h.by || "—")}</td><td class="small">${esc(h.headline || "")}</td><td class="small">${(h.pages || []).length} / 5</td><td>${isLatest ? badge("Current", "ok") : `<button class="btn xs ghost" type="button" data-action="advertising-ad-restore" data-version="${hv}" data-ad-id="${esc(existing.id || "")}">${icon("arrow-left")}Restore</button>`}</td></tr>`; }).join("")}
          </tbody></table></div>`;
        })()
      : "";
    return `<div class="card mt18 ts-gov" id="advertising-governance" data-live-ads="${liveCount}" data-paused-ads="${pausedCount}" data-total-ads="${ads.length}" data-compliance="${compliance}" data-audit-count="${audit.length}"${existing ? ` data-version="${Number(existing.version) || 1}" data-ad-id="${esc(existing.id)}"` : ""}>
      <div class="card-head"><h3>${icon("shield")}${isAdmin ? "Campaign governance & compliance" : "Campaign health & compliance"}</h3><div class="right flex gap8 wrap">${badge(`${compliance}% compliant`, compliance >= 85 ? "ok" : "warn")}${existing ? badge(existing.active === false ? "Paused" : liveIds.has(String(existing.id)) ? "Active" : "Not live", existing.active === false ? "warn" : liveIds.has(String(existing.id)) ? "ok" : "muted") : badge(`${liveCount} live`, "ok")}</div></div>
      <div class="small muted">${isAdmin ? "A live control view of every partner campaign: status, version, compliance, placement and the audit trail. Tier payments and ad changes are recorded in the books and audit log." : "A live check of your campaign before and after you save it. Pause the ad at any time from the builder; every change keeps a version and an audit line."}</div>
      <div class="grid g4 ts-gov-tiles mt12">${tiles}</div>
      <div class="ts-gov-checks mt12">
        ${checks.map((c) => `<div class="ts-gov-check ${c.ok ? "ok" : "warn"}" data-gov-check="${esc(c.key)}" data-ok="${c.ok ? "1" : "0"}"><span class="ts-gov-mark">${icon(c.ok ? "check" : "alert")}</span><div><b>${esc(c.label)}</b><div class="tiny dim">${esc(c.detail)}</div></div>${badge(c.ok ? "Pass" : "Watch", c.ok ? "ok" : "warn")}</div>`).join("")}
      </div>
      ${campaignsTable}
      ${versionHistory}
      ${tsAdSecurityPanelHtml(securityChecks, isAdmin ? "All saved partner campaigns are checked for unsafe files, hidden code, bad links, missing office approval, invalid inputs, tracking limits and an active paid term." : "Your campaign is checked for unsafe files, hidden code, bad links, missing office approval, invalid inputs, tracking limits and an active paid term.")}
      ${tsAdPlacementHtml(s2, existing, isAdmin)}
      <div class="between wrap gap8 mt14">
        <div><b>Advertising audit trail</b><div class="tiny dim">Newest first. Tier payments, ad saves, pauses and resumes are recorded.</div></div>
        ${isAdmin ? `<button class="btn sm ghost" type="button" data-action="advertising-export-audit" id="ad-export-audit">${icon("shield")}Export ad audit trail</button>` : ""}
      </div>
      ${audit.length ? `<div class="tbl-wrap mt10"><table class="tbl compact" id="ts-ad-audit-table" data-rows="${Math.min(audit.length, 8)}"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead><tbody>
        ${audit.slice(0, 8).map((a) => `<tr data-audit-ref="${esc(a.ref)}"><td class="small nowrap">${esc(a.at ? fmtDate(a.at) : "")}<div class="tiny dim">${esc(a.ref)}</div></td><td class="small">${esc(a.actor)}${a.role ? `<div class="tiny dim">${esc(a.role)}</div>` : ""}</td><td class="small"><b>${esc(a.action)}</b></td><td class="small">${esc(a.outcome)}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="small muted mt10" id="ts-ad-audit-empty">No advertising audit lines yet. Pay for the tier or save an ad to start the trail.</div>`}
      <div class="ts-gov-policy tiny dim mt12"><b>Who can change an ad:</b> only the signed-in partner linked to the advertiser account can save or pause its ad. Administrators see every campaign and can export the audit trail. Tier payments and GST stay in the company books.</div>
    </div>`;
  };
  /* ---------- Ads portal: guided builder, dashboard, previews, scheduling, review ---------- */
  var TS_AD_STEPS = [
    { id: "goal", label: "Goal", hint: "What should the ad do?" },
    { id: "audience", label: "Audience", hint: "Who should see it?" },
    { id: "creative", label: "Creative", hint: "Words, media and colours" },
    { id: "pages", label: "Pages", hint: "Where and when it runs" },
    { id: "review", label: "Review", hint: "Check and send" }
  ];
  var TS_AD_FORMATS = [
    { id: "feed", label: "Feed" },
    { id: "story", label: "Story" },
    { id: "short", label: "Short video" },
    { id: "search", label: "Search result" },
    { id: "banner", label: "Store banner" },
    { id: "email", label: "Email footer" }
  ];
  var TS_AD_OBJECTIVES = ["More leads", "Phone calls", "Bookings", "Store visits", "Awareness"];
  var TS_AD_AUDIENCES = ["Homeowners", "Local businesses", "Property managers", "Everyone"];
  var tsAdUi = { step: "goal", previewTab: "combined", placement: "feed" };
  var tsAdDraft = null;

  /* ---------- Real ad tracking ----------
     Every view, click, button press and video play is counted from a live card
     on a real page. Counts live on the ad row (metrics) and travel with the
     office record. Preview cards, sample ads and the admin list never count. */
  var TS_AD_TRACK_PAGES = ["store", "welcome", "partners", "auctions", "customer"];
  var tsAdCount = (v) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) && n > 0 ? Math.min(n, 1000000000) : 0;
  };
  var tsAdNormBucket = (b) => ({
    impressions: tsAdCount(b?.impressions ?? b?.views),
    clicks: tsAdCount(b?.clicks),
    ctaClicks: tsAdCount(b?.ctaClicks),
    videoPlays: tsAdCount(b?.videoPlays)
  });
  var tsAdNormMetrics = (raw) => {
    const m = raw && typeof raw === "object" ? raw : {};
    const out = {
      impressions: tsAdCount(m.impressions ?? m.views),
      clicks: tsAdCount(m.clicks),
      ctaClicks: tsAdCount(m.ctaClicks),
      videoPlays: tsAdCount(m.videoPlays),
      byPage: {},
      byVariant: { A: tsAdNormBucket(m.byVariant?.A), B: tsAdNormBucket(m.byVariant?.B) },
      daily: {},
      updatedAt: typeof m.updatedAt === "string" ? m.updatedAt.slice(0, 40) : ""
    };
    if (m.byPage && typeof m.byPage === "object" && !Array.isArray(m.byPage)) {
      Object.keys(m.byPage).forEach((page) => {
        if (TS_AD_TRACK_PAGES.includes(page)) out.byPage[page] = tsAdNormBucket(m.byPage[page]);
      });
    }
    if (m.daily && typeof m.daily === "object" && !Array.isArray(m.daily)) {
      Object.keys(m.daily).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-60).forEach((d) => {
        out.daily[d] = tsAdNormBucket(m.daily[d]);
      });
    }
    return out;
  };
  var tsAdMetrics = (ad) => {
    const m = tsAdNormMetrics(ad?.metrics);
    return {
      views: m.impressions,
      impressions: m.impressions,
      clicks: m.clicks,
      ctaClicks: m.ctaClicks,
      videoPlays: m.videoPlays,
      byPage: m.byPage,
      byVariant: m.byVariant,
      daily: m.daily,
      updatedAt: m.updatedAt
    };
  };
  var tsAdAbMetrics = (ad) => {
    const m = tsAdNormMetrics(ad?.metrics);
    const a = m.byVariant.A;
    const b = m.byVariant.B;
    const ctrA = a.impressions ? (a.clicks / a.impressions) * 100 : 0;
    const ctrB = b.impressions ? (b.clicks / b.impressions) * 100 : 0;
    return {
      a: { label: ad?.headline || "Headline A", views: a.impressions, clicks: a.clicks, ctaClicks: a.ctaClicks, videoPlays: a.videoPlays, ctr: ctrA },
      b: { label: ad?.abTest?.headlineB || "Headline B", views: b.impressions, clicks: b.clicks, ctaClicks: b.ctaClicks, videoPlays: b.videoPlays, ctr: ctrB },
      winner: ctrB > ctrA ? "B" : "A",
      hasViews: a.impressions + b.impressions > 0
    };
  };
  /* Pick one variant per visitor session so a visitor sees the same version
     while they browse. Preview and admin cards always show variant A. */
  var tsAdPickVariant = (ad) => {
    if (!ad || !ad.abTest || ad.abTest.enabled !== true) return "A";
    const hasB = Boolean(ad.abTest.headlineB || ad.abTest.imageB || ad.abTest.videoB);
    if (!hasB) return "A";
    const key = `tsf-ad-variant-${String(ad.id || "ad")}`;
    try {
      const held = sessionStorage.getItem(key);
      if (held === "A" || held === "B") return held;
      const chosen = Math.random() < 0.5 ? "B" : "A";
      sessionStorage.setItem(key, chosen);
      return chosen;
    } catch (err) {
      return "A";
    }
  };
  /* Record one event against a live ad at the server. The server holds the
     real counts and answers with the new numbers; a phone never adds a view or
     click to its own copy, so editing the local copy cannot raise the results. */
  var tsAdRecordEvent = (adId, type, { page, variant } = {}) => {
    if (!["impression", "click", "cta", "video_play"].includes(type)) return Promise.resolve(null);
    const pageId = String(page || "");
    if (!TS_AD_TRACK_PAGES.includes(pageId)) return Promise.resolve(null);
    const variantId = variant === "B" ? "B" : "A";
    if (!tigerStoreLiveAds(get()).some((a) => a && String(a.id) === String(adId))) return Promise.resolve(null);
    return fetch("/api/ads/track", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adId: String(adId), type, page: pageId, variant: variantId })
    }).then((res) => res.json().catch(() => null)).then((out) => {
      if (!out || !out.ok || !out.metrics) return null;
      const s2 = get();
      const ad = tigerStoreLiveAds(s2).find((a) => a && String(a.id) === String(adId));
      if (!ad) return null;
      const incoming = tsAdNormMetrics(out.metrics);
      const current = tsAdNormMetrics(ad.metrics);
      /* tb883: two events can answer out of order. Keep the newer counts. */
      const inAt = incoming.updatedAt ? Date.parse(incoming.updatedAt) : 0;
      const curAt = current.updatedAt ? Date.parse(current.updatedAt) : 0;
      if (Number.isFinite(inAt) && Number.isFinite(curAt) && inAt && curAt && inAt < curAt) return current;
      ad.metrics = incoming;
      save();
      return ad.metrics;
    }).catch(() => null);
  };
  var tsAdSeenViews = new Set();
  var tsAdImpressionTimers = new Map();
  var tsAdPlayedCards = new WeakSet();
  var tsAdObserver = null;
  var tsAdTrackBound = false;
  var tsAdCardInfo = (card) => {
    if (!card || !card.matches || !card.matches(".ts-ad-card[data-ad-id]")) return null;
    if (card.closest && card.closest("#advertising-preview, #advertising-placement-previews, #ad-help-examples, .ts-ad-help, #advertising-live-ads")) return null;
    const adId = String(card.dataset.adId || "");
    const page = String(card.dataset.adPage || "");
    if (!adId || !TS_AD_TRACK_PAGES.includes(page)) return null;
    if (!tigerStoreLiveAds(get()).some((a) => a && String(a.id) === adId)) return null;
    return { adId, page, variant: card.dataset.adVariant === "B" ? "B" : "A" };
  };
  var tsAdCountImpression = (card) => {
    const info = tsAdCardInfo(card);
    if (!info) return;
    const key = `${info.adId}|${info.page}|${info.variant}`;
    if (tsAdSeenViews.has(key)) return;
    tsAdSeenViews.add(key);
    tsAdRecordEvent(info.adId, "impression", info);
  };
  var tsAdBindTracking = () => {
    if (tsAdTrackBound) return;
    tsAdTrackBound = true;
    /* Button presses and other clicks on a live card. CTA presses count as a
       click and a button press; clicks on media controls do not count. */
    document.addEventListener("click", (e) => {
      const target = e.target;
      const card = target && target.closest ? target.closest(".ts-ad-card[data-ad-id]") : null;
      const info = tsAdCardInfo(card);
      if (!info) return;
      const cta = target.closest(".ts-ad-cta");
      if (cta) tsAdRecordEvent(info.adId, "cta", info);
      else if (!target.closest("video, audio")) tsAdRecordEvent(info.adId, "click", info);
    }, true);
    /* A partner video play counts once per card view. */
    document.addEventListener("play", (e) => {
      const el = e.target;
      if (!el || String(el.tagName || "").toUpperCase() !== "VIDEO") return;
      const card = el.closest ? el.closest(".ts-ad-card[data-ad-id]") : null;
      const info = tsAdCardInfo(card);
      if (!info || tsAdPlayedCards.has(card)) return;
      tsAdPlayedCards.add(card);
      tsAdRecordEvent(info.adId, "video_play", info);
    }, true);
  };
  /* Called after each screen render: watch new live cards for a real view.
     A view counts after the card is at least 35% on screen for one second. */
  var tsAdTrackAfterRender = () => {
    if (document.getElementById("ad-stripe-tier-check") || document.getElementById("ad-pay-stripe-check")) tsAdStripeCheck();
    tsAdBindTracking();
    if (tsAdObserver) tsAdObserver.disconnect();
    tsAdImpressionTimers.forEach((timer) => clearTimeout(timer));
    tsAdImpressionTimers.clear();
    if (typeof IntersectionObserver === "undefined") {
      document.querySelectorAll(".ts-ad-card[data-ad-id]").forEach((card) => tsAdCountImpression(card));
      return;
    }
    if (!tsAdObserver) {
      tsAdObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const card = entry.target;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            if (tsAdImpressionTimers.has(card)) return;
            const timer = setTimeout(() => {
              tsAdImpressionTimers.delete(card);
              tsAdCountImpression(card);
            }, 1000);
            tsAdImpressionTimers.set(card, timer);
          } else if (tsAdImpressionTimers.has(card)) {
            clearTimeout(tsAdImpressionTimers.get(card));
            tsAdImpressionTimers.delete(card);
          }
        });
      }, { threshold: [0, 0.35, 0.6] });
    }
    document.querySelectorAll(".ts-ad-card[data-ad-id]").forEach((card) => {
      if (tsAdCardInfo(card)) tsAdObserver.observe(card);
    });
  };
  var tsAdRenewalInfo = (tier, ad) => {
    const expIso = tier?.expiresAt || ad?.expiresAt || "";
    const exp = new Date(expIso || 0).getTime();
    if (!Number.isFinite(exp) || !expIso) return null;
    const days = Math.ceil((exp - Date.now()) / 864e5);
    if (days <= 0) return { days, stage: "expired", tone: "warn", title: "Advertising term ended", text: `Your 365-day term ended on ${tsAdDate(expIso)}. Pay for a new term to put your ad back on your pages.` };
    if (days <= 3) return { days, stage: "3-day", tone: "warn", title: `Final renewal reminder · ${days} day${days === 1 ? "" : "s"} left`, text: `Your ad term ends on ${tsAdDate(expIso)}. Renew now so your ad stays on your pages.` };
    if (days <= 14) return { days, stage: "14-day", tone: "warn", title: `Renewal reminder · ${days} days left`, text: `Your ad term ends on ${tsAdDate(expIso)}. You have ${days} days to renew.` };
    if (days <= 30) return { days, stage: "30-day", tone: "tiger", title: `Renewal reminder · ${days} days left`, text: `Your ad term ends on ${tsAdDate(expIso)}. Plan your renewal in the next ${days} days.` };
    return { days, stage: "", tone: "muted", title: "", text: "" };
  };
  var tsAdStatusInfo = (ad, live, tier = null) => {
    if (!ad) return { key: "new", label: "No campaign yet", tone: "muted", text: "Start the guided builder to create your first ad." };
    if (ad.status === "draft") return { key: "draft", label: "Draft", tone: "muted", text: "Saved as a draft. It is hidden from your pages until you send it for review or publish it." };
    if (ad.status === "in review") return { key: "in review", label: "In review", tone: "viking", text: "Sent to the Tiger Striped office. Your ad is hidden until it is approved." };
    if (ad.status === "rejected") return { key: "rejected", label: "Changes needed", tone: "warn", text: "The office asked for changes before this ad can go live." };
    if (ad.active === false) return { key: "paused", label: "Paused", tone: "warn", text: "Paused by you. Turn it back on when you are ready." };
    if (live) return { key: "live", label: "Live", tone: "ok", text: `Live on ${(ad.pages || []).length} page${(ad.pages || []).length === 1 ? "" : "s"}.` };
    if (tier && !tier.active) return { key: "expired", label: "Term ended", tone: "warn", text: "The 365-day paid term has ended. Choose and pay for a new term." };
    return { key: "scheduled", label: "Scheduled", tone: "tiger", text: "Booked for your chosen dates. It shows on your pages during the schedule." };
  };
  var tsAdDefaultSchedule = (ad, tier) => {
    const createdAt = isoDate(ad?.createdAt || "") || todayISO();
    const startDate = ad?.schedule?.startDate || createdAt;
    const endDate = ad?.schedule?.endDate || isoDate(tier?.expiresAt || ad?.expiresAt || "") || addDays(todayISO(), TS_AD_TIER_DAYS);
    return {
      startDate,
      endDate,
      quietStart: ad?.schedule?.quietStart || "22:00",
      quietEnd: ad?.schedule?.quietEnd || "06:00"
    };
  };
  var tsAdCalendarHtml = (schedule) => {
    const startDate = schedule?.startDate || todayISO();
    const endDate = schedule?.endDate || addDays(todayISO(), TS_AD_TIER_DAYS);
    const base = /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? new Date(`${startDate}T12:00:00`) : new Date();
    const year = base.getFullYear();
    const month = base.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const title = first.toLocaleString("en-CA", { month: "long", year: "numeric" });
    const today = todayISO();
    const cells = [];
    for (let i = 0; i < first.getDay(); i += 1) cells.push(`<span class="ts-ad-cal-blank" aria-hidden="true"></span>`);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      let state = "scheduled";
      if (endDate && iso > endDate) state = "after";
      else if (startDate && iso < startDate) state = "before";
      const isToday = iso === today;
      cells.push(`<div class="ts-ad-cal-day ${state}${isToday ? " today" : ""}" data-cal-day="${iso}" data-cal-state="${state}"><b>${d}</b>${state === "scheduled" ? "<i>Ad on</i>" : ""}${isToday ? "<span>Today</span>" : ""}</div>`);
    }
    return `<div class="ts-ad-calendar" id="ad-content-calendar" data-start="${esc(startDate)}" data-end="${esc(endDate)}" data-scheduled-days="${Math.max(0, Math.round((new Date(`${endDate || startDate}T12:00:00`) - new Date(`${startDate || today}T12:00:00`)) / 864e5) + 1)}">
      <div class="between wrap gap8"><b>${icon("calendar")}Content calendar · ${esc(title)}</b><div class="flex gap6 wrap">${badge("Ad on", "ok")}${badge("Outside dates", "muted")}</div></div>
      <div class="ts-ad-cal-head"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>
      <div class="ts-ad-cal-grid">${cells.join("")}</div>
      <div class="tiny dim mt8">${icon("clock")} Quiet hours ${esc(schedule?.quietStart || "22:00")} to ${esc(schedule?.quietEnd || "06:00")} · ad runs from ${esc(startDate)} to ${esc(endDate)}. Quiet hours show on the schedule and are saved with the campaign.</div>
    </div>`;
  };
  var tsAdSnapshot = (row) => ({
    headline: String(row?.headline || "").slice(0, 80),
    text: String(row?.text || "").slice(0, 600),
    cta: String(row?.cta || "").slice(0, 40),
    font: tsAdFont(row?.font).id,
    bg: tsAdColor(row?.bg, TS_AD_DEFAULT_COLORS.bg),
    ink: tsAdColor(row?.ink, TS_AD_DEFAULT_COLORS.ink),
    accent: tsAdColor(row?.accent, TS_AD_DEFAULT_COLORS.accent),
    pages: (Array.isArray(row?.pages) ? row.pages : []).slice(0, 5),
    goal: { objective: String(row?.goal?.objective || "More leads"), offer: String(row?.goal?.offer || "") },
    audience: { group: String(row?.audience?.group || "Homeowners"), area: String(row?.audience?.area || "") },
    schedule: {
      startDate: String(row?.schedule?.startDate || ""),
      endDate: String(row?.schedule?.endDate || ""),
      quietStart: String(row?.schedule?.quietStart || "22:00"),
      quietEnd: String(row?.schedule?.quietEnd || "06:00")
    },
    formats: (Array.isArray(row?.formats) ? row.formats : TS_AD_FORMATS.map((f) => f.id)).slice(0, 6),
    abTest: { enabled: row?.abTest?.enabled === true, headlineB: String(row?.abTest?.headlineB || "").slice(0, 80) }
  });
  var tsAdHistoryStatus = (ad, status) => {
    if (status === "draft") return "Draft";
    if (status === "in review") return "In review";
    if (status === "rejected") return "Rejected";
    if (ad && ad.active === false) return "Paused";
    return "Active";
  };
  var tsAdVal = (id) => String(document.getElementById(id)?.value ?? "");
  var tsAdChecked = (id) => Boolean(document.getElementById(id)?.checked);
  var tsAdReadForm = () => {
    const font = tsAdFont(tsAdVal("ad-font") || "Arial").id;
    const readColor = (id, fallback) => tsAdColor(tsAdVal(id), fallback);
    const pages = [...document.querySelectorAll('input[name="ad-page"]:checked')].map((el) => String(el.value || "")).filter((p, i, arr) => TS_AD_PAGES.some((x) => x.id === p) && arr.indexOf(p) === i).slice(0, TS_AD_PAGES.length);
    const formats = [...document.querySelectorAll('input[name="ad-format"]:checked')].map((el) => String(el.value || "")).filter((p, i, arr) => TS_AD_FORMATS.some((x) => x.id === p) && arr.indexOf(p) === i).slice(0, TS_AD_FORMATS.length);
    const dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
    const timeOk = (v) => /^\d{2}:\d{2}$/.test(String(v || ""));
    const startDate = dateOk(tsAdVal("ad-start-date")) ? tsAdVal("ad-start-date") : todayISO();
    let endDate = dateOk(tsAdVal("ad-end-date")) ? tsAdVal("ad-end-date") : addDays(todayISO(), TS_AD_TIER_DAYS);
    if (endDate < startDate) endDate = startDate;
    return {
      headline: tsAdVal("ad-headline").trim().slice(0, 80),
      text: tsAdVal("ad-text").trim().slice(0, 600),
      cta: tsAdVal("ad-cta").trim().slice(0, 40) || "Visit our partner page",
      font,
      bg: readColor("ad-bg", TS_AD_DEFAULT_COLORS.bg),
      ink: readColor("ad-ink", TS_AD_DEFAULT_COLORS.ink),
      accent: readColor("ad-accent", TS_AD_DEFAULT_COLORS.accent),
      image: tsAdMediaValid(tsAdVal("ad-picture-data"), ["image"], 2500000),
      imageName: tsAdVal("ad-picture-name").slice(0, 120),
      video: tsAdMediaValid(tsAdVal("ad-video-data"), ["video"], 8600000),
      videoName: tsAdVal("ad-video-name").slice(0, 120),
      videoPoster: tsAdVal("ad-video-data") ? tsAdMediaValid(tsAdVal("ad-video-poster-data"), ["image"], 2500000) : "",
      videoPosterAt: Math.max(0, Math.min(TS_AD_VIDEO_MAX_SECONDS, Number(tsAdVal("ad-video-poster-at")) || 0)),
      audio: tsAdMediaValid(tsAdVal("ad-audio-data"), ["audio"], 4200000),
      audioName: tsAdVal("ad-audio-name").slice(0, 120),
      pages,
      goal: {
        objective: TS_AD_OBJECTIVES.includes(tsAdVal("ad-goal")) ? tsAdVal("ad-goal") : "More leads",
        offer: tsAdVal("ad-offer").trim().slice(0, 160)
      },
      audience: {
        group: TS_AD_AUDIENCES.includes(tsAdVal("ad-audience")) ? tsAdVal("ad-audience") : "Homeowners",
        area: tsAdVal("ad-area").trim().slice(0, 120)
      },
      schedule: {
        startDate,
        endDate,
        quietStart: timeOk(tsAdVal("ad-quiet-start")) ? tsAdVal("ad-quiet-start") : "22:00",
        quietEnd: timeOk(tsAdVal("ad-quiet-end")) ? tsAdVal("ad-quiet-end") : "06:00"
      },
      formats: formats.length ? formats : TS_AD_FORMATS.map((f) => f.id),
      abTest: {
        enabled: tsAdChecked("ad-ab-enable"),
        headlineB: tsAdVal("ad-headline-b").trim().slice(0, 80),
        imageB: tsAdMediaValid(tsAdVal("ad-picture-b-data"), ["image"], 2500000),
        imageBName: tsAdVal("ad-picture-b-name").slice(0, 120),
        videoB: tsAdMediaValid(tsAdVal("ad-video-b-data"), ["video"], 8600000),
        videoBName: tsAdVal("ad-video-b-name").slice(0, 120),
        videoPosterB: tsAdVal("ad-video-b-data") ? tsAdMediaValid(tsAdVal("ad-video-b-poster-data"), ["image"], 2500000) : "",
        videoPosterBAt: Math.max(0, Math.min(TS_AD_VIDEO_MAX_SECONDS, Number(tsAdVal("ad-video-b-poster-at")) || 0))
      }
    };
  };
  var tsAdCaptureForm = () => {
    const form = document.getElementById("ts-ad-form");
    if (!form) return tsAdDraft;
    tsAdDraft = { contractorId: String(form.dataset.contractor || ""), ...tsAdReadForm() };
    return tsAdDraft;
  };
  var tsAdWriteAd = (s2, c, tier, f, opts) => {
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.ads)) data.ads = [];
    const existing = data.ads.find((a) => a && String(a.contractorId) === String(c.id));
    const now = new Date().toISOString();
    const expiresAt = tier.expiresAt || (existing && existing.expiresAt && new Date(existing.expiresAt).getTime() > Date.now() ? existing.expiresAt : new Date(Date.now() + TS_AD_TIER_DAYS * 864e5).toISOString());
    const version = (Number(existing?.version) || (existing ? 1 : 0)) + 1;
    const updatedBy = tigerStoreMe(s2).email || c.email || "";
    const priorHistory = Array.isArray(existing?.history) ? existing.history : [];
    const baseRow = {
      id: existing?.id || uid("AD"),
      metrics: tsAdNormMetrics(existing?.metrics),
      contractorId: c.id,
      advertiserKind: c.advertiserKind === "customer" ? "customer" : "partner",
      business: tsAdBusinessName(c),
      advertiserEmail: c.email || tigerStoreMe(s2).email,
      headline: f.headline || (opts.status === "draft" ? "Draft campaign" : f.headline),
      text: f.text,
      cta: f.cta,
      font: f.font,
      bg: f.bg,
      ink: f.ink,
      accent: f.accent,
      image: f.image,
      imageName: f.imageName,
      video: f.video,
      videoName: f.videoName,
      videoPoster: f.videoPoster || "",
      videoPosterAt: Number(f.videoPosterAt) || 0,
      audio: f.audio,
      audioName: f.audioName,
      pages: f.pages,
      goal: f.goal,
      audience: f.audience,
      schedule: f.schedule,
      formats: f.formats,
      abTest: f.abTest,
      status: opts.status,
      active: opts.active,
      submittedAt: opts.submittedAt !== undefined ? opts.submittedAt : (existing?.submittedAt || ""),
      approvedAt: opts.approvedAt !== undefined ? opts.approvedAt : (existing?.approvedAt || ""),
      approvedBy: opts.approvedBy !== undefined ? opts.approvedBy : (existing?.approvedBy || ""),
      rejectedAt: opts.rejectedAt !== undefined ? opts.rejectedAt : (existing?.rejectedAt || ""),
      rejectionReason: opts.rejectionReason !== undefined ? opts.rejectionReason : (existing?.rejectionReason || ""),
      reviewComment: opts.reviewComment !== undefined ? opts.reviewComment : (existing?.reviewComment || ""),
      version,
      updatedBy,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      expiresAt
    };
    const historyEntry = {
      version,
      at: now,
      by: updatedBy,
      headline: baseRow.headline,
      pages: (baseRow.pages || []).slice(),
      status: tsAdHistoryStatus(baseRow, opts.status),
      snapshot: tsAdSnapshot(baseRow)
    };
    const row = { ...baseRow, history: [...priorHistory, historyEntry].slice(-10) };
    let target = existing;
    if (existing) Object.assign(existing, row);
    else {
      data.ads.push(row);
      target = row;
    }
    addAudit({ action: opts.auditAction, subject: c.id, outcome: `${row.business} · "${row.headline}" · v${version} · ${row.pages.length} pages` });
    save();
    tsAdDraft = null;
    if (opts.alert && typeof addAlert === "function") addAlert(opts.alert);
    return { row: target, version };
  };
  var tsAdDownloadText = (filename, text) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { filename };
  };
  var tsAdReceiptText = (payment, c, tier) => {
    const base = Number(payment.monthly != null ? payment.monthly : Number(payment.amount) - (Number(payment.gst) || 0)) || 0;
    const gst = Number(payment.gst) || 0;
    return [
      "TIGER STRIPED ADVERTISING",
      "PAYMENT RECEIPT / TAX INVOICE",
      "",
      `Invoice: INV-${payment.id}`,
      `Date: ${String(payment.at || "").slice(0, 10)}`,
      `Business: ${c?.company || c?.businessName || c?.name || payment.business || "Business"}`,
      `Billing contact: ${c?.email || ""}`,
      "",
      "Annual plan: Business advertising",
      `Annual plan amount (365-day term): $${base.toFixed(2)}`,
      "Term ends: " + String(tier?.expiresAt || payment.expiresAt || "").slice(0, 10),
      `GST (5%): $${gst.toFixed(2)}`,
      `Total paid: $${(Number(payment.amount) || 0).toFixed(2)} ${String(payment.method || "card").toUpperCase()}`,
      `Term: ${Number(payment.periodDays) || 365} days`,
      `Renewal date: ${String(tier?.expiresAt || payment.expiresAt || "").slice(0, 10)}`,
      "",
      "Status: PAID",
      "Tiger Striped · Alberta, Canada"
    ].join("\n");
  };
  var tsAdPlacementPreviewHtml = (ad, format) => {
    const bg = tsAdColor(ad?.bg, TS_AD_DEFAULT_COLORS.bg);
    const ink = tsAdColor(ad?.ink, TS_AD_DEFAULT_COLORS.ink);
    const accent = tsAdColor(ad?.accent, TS_AD_DEFAULT_COLORS.accent);
    const contrast = tsAdContrast(accent);
    const headline = esc(ad?.headline || "Your headline");
    const text = esc(ad?.text || "Tell customers what you do and why they should pick you.");
    const cta = esc(ad?.cta || "Visit our partner page");
    const business = esc(ad?.business || "Local Partner");
    const initial = business.trim().charAt(0).toUpperCase() || "T";
    const poster = tsAdMediaValid(ad?.videoPoster, ["image"], 2500000) || tsAdMediaValid(ad?.image, ["image"], 2500000);
    const mediaFor = (auto) => ad?.video
      ? `<video src="${esc(ad.video)}"${poster ? ` poster="${esc(poster)}"` : ""} ${auto ? "autoplay muted loop" : "controls muted"} playsinline preload="metadata" aria-label="${business} advertisement video"></video>`
      : ad?.image
        ? `<img src="${esc(ad.image)}" alt="${business} advertisement picture" loading="lazy" decoding="async">`
        : `<div class="ts-ad-format-ph" style="background:${bg};color:${ink}">${esc(initial)}</div>`;
    const media = mediaFor(false);
    if (format === "story") {
      return `<div class="ts-ad-format-preview" data-placement-preview="story"><div class="ts-ad-story" style="background:${bg};color:${ink}">
        <div class="ts-ad-story-bars"><i></i><i></i><i></i></div>
        <div class="ts-ad-story-top"><span class="ts-ad-avatar" style="background:${bg};color:${ink}">${esc(initial)}</span><b>${business}</b><span class="ts-ad-sponsored">Sponsored</span></div>
        <div class="ts-ad-story-media">${mediaFor(true)}</div>
        <div class="ts-ad-story-copy"><h3 style="color:${ink}">${headline}</h3><p style="color:${ink}">${text}</p><span class="ts-ad-format-cta" style="background:${accent};color:${contrast}">${cta}</span></div>
      </div><div class="tiny dim mt6">Story · 9:16 vertical · 1080 × 1920 px</div></div>`;
    }
    if (format === "short") {
      return `<div class="ts-ad-format-preview" data-placement-preview="short"><div class="ts-ad-short" style="background:#08090b;color:#fff">
        <div class="ts-ad-short-media">${mediaFor(true)}<div class="ts-ad-short-play">▶</div></div>
        <div class="ts-ad-short-rail"><span>♥</span><span>💬</span><span>↗</span><span class="ts-ad-short-disc">${esc(initial)}</span></div>
        <div class="ts-ad-short-copy"><div class="ts-ad-short-user"><b>@${business.toLowerCase().replace(/\s+/g, "")}</b><span class="ts-ad-sponsored">Sponsored</span></div><h3 style="color:${ink}">${headline}</h3><p style="color:${ink}">${text}</p><span class="ts-ad-format-cta" style="background:${accent};color:${contrast}">${cta}</span><div class="ts-ad-short-music">♪ Original audio · ${business}</div></div>
      </div><div class="tiny dim mt6">Short video · 9:16 vertical · 1080 × 1920 px · up to 5 minutes</div></div>`;
    }
    if (format === "search") {
      return `<div class="ts-ad-format-preview" data-placement-preview="search"><div class="ts-ad-search">
        <div class="ts-ad-search-bar"><span>Q</span><span>roof repair near me</span><b>Search</b></div>
        <div class="ts-ad-search-result"><div class="tiny dim">Sponsored · ${business}</div><h3 style="color:#1a0dab">${headline}</h3><p>${text}</p><div class="ts-ad-search-links"><span>Free quote</span><span>Our services</span><span>Contact</span></div><span class="ts-ad-format-cta" style="background:${accent};color:${contrast}">${cta}</span></div>
      </div><div class="tiny dim mt6">Search result · headline 30 characters · text 90 characters</div></div>`;
    }
    if (format === "banner") {
      return `<div class="ts-ad-format-preview" data-placement-preview="banner"><div class="ts-ad-banner" style="background:${bg};color:${ink}">
        <div class="ts-ad-banner-copy"><div class="ts-ad-sponsored">Partner offer · ${business}</div><h3 style="color:${ink}">${headline}</h3><p style="color:${ink}">${text}</p><span class="ts-ad-format-cta" style="background:${accent};color:${contrast}">${cta}</span></div>
        <div class="ts-ad-banner-media">${media}</div>
      </div><div class="tiny dim mt6">Store banner · 1200 × 300 px · wide banner for the store top</div></div>`;
    }
    if (format === "email") {
      return `<div class="ts-ad-format-preview" data-placement-preview="email"><div class="ts-ad-email">
        <div class="ts-ad-email-head"><b>Tiger Striped</b><span class="tiny dim">Order update · email footer</span></div>
        <div class="ts-ad-email-lines"><span>Thanks for shopping with us.</span><span>Your receipt and tracking details are above.</span></div>
        <div class="ts-ad-email-ad" style="background:${bg};color:${ink}"><div class="ts-ad-email-media">${media}</div><div><div class="ts-ad-sponsored">Partner message · ${business}</div><h3 style="color:${ink}">${headline}</h3><p style="color:${ink}">${text}</p><span class="ts-ad-format-cta" style="background:${accent};color:${contrast}">${cta}</span></div></div>
        <div class="ts-ad-email-foot">You received this email because you placed a Tiger Striped Store order.</div>
      </div><div class="tiny dim mt6">Email footer · 600 × 200 px · shows below order updates</div></div>`;
    }
    return `<div class="ts-ad-format-preview" data-placement-preview="feed"><div class="ts-ad-format-feed">${tigerStoreAdCardHtml(ad || {}, "preview", { platform: "facebook" })}</div><div class="tiny dim mt6">Feed post · 1200 × 628 px · Facebook and Instagram feed layout</div></div>`;
  };
  var tsAdHelpHtml = (ad) => {
    const sample = {
      id: "AD-SAMPLE",
      contractorId: "C-SAMPLE",
      business: (ad && ad.business) || "Tiger Striped Partner",
      headline: "Storm-ready roofs, on time.",
      text: "Free roof look, honest local price and a crew that cleans up after the job.",
      cta: "Book a free roof look",
      font: "Arial",
      bg: "#fff4e6",
      ink: "#23150c",
      accent: "#ff6b1a",
      pages: ["store", "welcome", "partners", "auctions", "customer"],
      expiresAt: new Date(Date.now() + 365 * 864e5).toISOString(),
      active: true
    };
    return `<div class="card mt18 ts-ad-help" id="ad-help-examples" data-samples="4">
      <div class="card-head"><h3>${icon("chat")}Help and examples</h3><div class="right flex gap8 wrap">${badge("Tips", "tiger")}${badge("Size guide", "viking")}${badge("Sample ads", "muted")}</div></div>
      <div class="ts-ad-help-grid">
        <div class="ts-ad-help-box"><b>Short tips</b><ul><li>Keep the headline short: 8 to 40 characters works best.</li><li>Say what you do and where you work in the first line of the text.</li><li>Use one clear button word, such as “Book a free look”.</li><li>Pick text and background colours with strong contrast.</li><li>Use a picture or short vertical video for Story and Short video.</li><li>Partner videos play on every card and placement. Upload MP4, WebM, OGG or MOV up to 5 minutes and 6 MB. A picture you also upload is used as the video poster, or open Choose poster frame under the video to pick a frame from the video. A picked frame is used first.</li></ul></div>
        <div class="ts-ad-help-box"><b>Picture size guide</b><div class="tbl-wrap"><table class="tbl compact" id="ad-size-guide"><thead><tr><th>Placement</th><th>Size</th><th>Tip</th></tr></thead><tbody>
          <tr><td>Facebook feed</td><td>1200 × 628</td><td>Wide picture with the main subject in the middle</td></tr>
          <tr><td>Instagram feed</td><td>1080 × 1080</td><td>Square picture or 4:5 tall</td></tr>
          <tr><td>TikTok / Short video</td><td>1080 × 1920</td><td>Vertical video, up to 5 minutes</td></tr>
          <tr><td>Amazon / search</td><td>2000 × 2000</td><td>Clean square product picture on white</td></tr>
          <tr><td>Store banner</td><td>1200 × 300</td><td>Keep words away from the edges</td></tr>
          <tr><td>Email footer</td><td>600 × 200</td><td>Small, readable logo and one button</td></tr>
        </tbody></table></div></div>
      </div>
      <div class="ts-ad-help-box mt12"><b>Sample ads for each platform</b><div class="ts-ad-help-samples">${[["facebook", "Facebook feed"], ["instagram", "Instagram feed"], ["tiktok", "TikTok short video"], ["amazon", "Amazon search"]].map(([id, label]) => `<div class="ts-ad-help-sample" data-sample-platform="${id}"><div class="tiny dim"><b>${label}</b></div>${tigerStoreAdCardHtml(sample, "preview", { platform: id, compact: true })}</div>`).join("")}</div></div>
    </div>`;
  };
  var tsAdDashboardHtml = (ad, tier, live, payments, c) => {
    const status = tsAdStatusInfo(ad, live, tier);
    const metrics = tsAdMetrics(ad);
    const spend = round2((payments || []).reduce((sum, p) => sum + (Number(p && p.amount) || 0), 0));
    const exp = new Date(tier?.expiresAt || ad?.expiresAt || 0).getTime();
    const daysLeft = Number.isFinite(exp) && exp > 0 ? Math.max(0, Math.ceil((exp - Date.now()) / 864e5)) : 0;
    const reviewHtml = !ad ? "" : ad.status === "rejected"
      ? `<div class="note mt10 ts-ad-review-note" id="ad-review-comments" data-review-status="rejected"><b>Office comment · changes needed.</b> ${esc(ad.rejectionReason || ad.reviewComment || "The office asked for changes.")}${ad.rejectedAt ? ` <span class="tiny dim">(${esc(fmtDate(ad.rejectedAt))})</span>` : ""}</div>`
      : ad.status === "in review"
        ? `<div class="note mt10 ts-ad-review-note" id="ad-review-comments" data-review-status="in review"><b>Waiting for office review.</b> Submitted ${ad.submittedAt ? esc(fmtDate(ad.submittedAt)) : "now"}. You will see the office comment here.</div>`
        : ad.status === "draft"
          ? `<div class="note mt10 ts-ad-review-note" id="ad-review-comments" data-review-status="draft"><b>Draft saved.</b> Send it for office approval when it is ready. Nothing goes live until the office approves it.</div>`
          : `<div class="note mt10 ts-ad-review-note" id="ad-review-comments" data-review-status="approved"><b>${ad.status === "approved" ? "Approved by the office." : "Campaign active."}</b> ${ad.reviewComment ? esc(ad.reviewComment) : "No open office comments."}${ad.approvedAt ? ` <span class="tiny dim">(${esc(fmtDate(ad.approvedAt))})</span>` : ""}</div>`;
    return `<div class="card mt18 ts-ad-dashboard" id="ad-portal-dashboard" data-status="${esc(status.key)}" data-spend="${spend}" data-days-left="${daysLeft}" data-views="${metrics.views}" data-clicks="${metrics.clicks}" data-cta-clicks="${metrics.ctaClicks}" data-video-plays="${metrics.videoPlays}" data-tracking="live">
      <div class="card-head"><h3>${icon("chart")}Campaign dashboard</h3><div class="right flex gap8 wrap">${badge(status.label, status.tone)}${badge(ad && ad.active === false ? "Paused" : live ? "On air" : "Not live", live ? "ok" : "muted")}</div></div>
      <div class="small muted">${esc(status.text)}</div>
      <div class="grid g3 ts-ad-dash-grid mt12">
        <div class="ts-ad-dash-tile" data-dash="status"><div class="tiny dim">Campaign status</div><b>${esc(status.label)}</b><span class="tiny dim">${ad ? `Version ${Number(ad.version) || 1} · ${(ad.pages || []).length} / 5 pages` : "No ad saved yet"}</span></div>
        <div class="ts-ad-dash-tile" data-dash="spend"><div class="tiny dim">Spend</div><b>${money(spend)}</b><span class="tiny dim">incl. GST · ${payments.length} payment${payments.length === 1 ? "" : "s"}</span></div>
        <div class="ts-ad-dash-tile" data-dash="days"><div class="tiny dim">Days left</div><b>${daysLeft}</b><span class="tiny dim">${tier?.expiresAt ? `Expires ${esc(tsAdDate(tier.expiresAt))}` : "No active term"}</span></div>
        <div class="ts-ad-dash-tile" data-dash="views"><div class="tiny dim">Views</div><b>${numFmt(metrics.views)}</b><span class="tiny dim">real ad views on your pages${ad?.video ? ` · ${numFmt(metrics.videoPlays)} video play${metrics.videoPlays === 1 ? "" : "s"}` : ""}</span></div>
        <div class="ts-ad-dash-tile" data-dash="clicks"><div class="tiny dim">Clicks</div><b>${numFmt(metrics.clicks)}</b><span class="tiny dim">${metrics.views ? `${((metrics.clicks / metrics.views) * 100).toFixed(1)}% click rate` : "No clicks yet"}</span></div>
        <div class="ts-ad-dash-tile" data-dash="cta"><div class="tiny dim">Buttons pressed</div><b>${numFmt(metrics.ctaClicks)}</b><span class="tiny dim">“${esc(ad?.cta || "Visit our partner page")}”</span></div>
      </div>
      ${reviewHtml}
      ${ad?.abTest?.enabled ? (() => {
        const ab = tsAdAbMetrics(ad);
        return `<div class="ts-ad-ab-results mt12" id="ad-ab-results" data-winner="${ab.winner}">${(() => { return `<div class="between wrap gap8"><b>${icon("chart")}A/B test results</b><span class="tiny dim">Counted from live cards only</span>${badge(ab.hasViews ? `Variant ${ab.winner} leads` : "No views yet", ab.hasViews ? "ok" : "muted")}</div><div class="tbl-wrap mt8"><table class="tbl compact"><thead><tr><th>Variant</th><th>Headline</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Click rate</th><th class="r">Buttons</th></tr></thead><tbody>
          <tr data-ab-variant="a"><td><b>A</b></td><td class="small">${esc(ab.a.label)}</td><td class="r num">${numFmt(ab.a.views)}</td><td class="r num">${numFmt(ab.a.clicks)}</td><td class="r num">${ab.a.ctr.toFixed(1)}%</td><td class="r num">${numFmt(ab.a.ctaClicks)}</td></tr>
          <tr data-ab-variant="b"><td><b>B</b></td><td class="small">${esc(ab.b.label)}</td><td class="r num">${numFmt(ab.b.views)}</td><td class="r num">${numFmt(ab.b.clicks)}</td><td class="r num">${ab.b.ctr.toFixed(1)}%</td><td class="r num">${numFmt(ab.b.ctaClicks)}</td></tr>
        </tbody></table></div>`; })()}</div>`;
      })() : ""}
    </div>`;
  };
  /* ---------- Ad security checks ---------- */
  var tsAdCopyUnsafe = (text) => /<\s*\/?\s*(script|iframe|object|embed|svg|img|link|style|form|input|button|meta|video|audio|source)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon[a-z]+\s*=/i.test(String(text || ""));
  var tsAdSecurityChecks = (ad, tier = null, contractor = null) => {
    const a = ad && typeof ad === "object" ? ad : {};
    const c = contractor || tsAdAccountById(get(), a.contractorId) || null;
    const allowedPages = TS_AD_PAGES.map((x) => x.id);
    const allowedFormats = TS_AD_FORMATS.map((x) => x.id);
    const fonts = ["Arial", "Georgia", "Trebuchet MS", "Impact", "Courier New", "Verdana"];
    const mediaRows = [
      [a.image, ["image"], 2500000],
      [a.video, ["video"], 8600000],
      [a.videoPoster, ["image"], 2500000],
      [a.audio, ["audio"], 4200000],
      [a.abTest?.imageB, ["image"], 2500000],
      [a.abTest?.videoB, ["video"], 8600000],
      [a.abTest?.videoPosterB, ["image"], 2500000]
    ];
    const mediaOk = mediaRows.every(([value, kinds, max]) => !value || Boolean(tsAdMediaValid(value, kinds, max)));
    const copyOk = !tsAdCopyUnsafe([a.headline, a.text, a.cta, a.business, a.abTest?.headlineB, a.goal?.offer, a.audience?.area].join("\n"));
    const pages = Array.isArray(a.pages) ? a.pages : [];
    const pagesOk = pages.length >= 1 && pages.length <= 5 && pages.every((page, i, arr) => allowedPages.includes(page) && arr.indexOf(page) === i);
    const formats = (Array.isArray(a.formats) ? a.formats : allowedFormats).filter((f) => allowedFormats.includes(f));
    const formatsOk = formats.length >= 1 && formats.length <= allowedFormats.length;
    const colorOk = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ""));
    const fontOk = fonts.includes(String(a.font || "Arial"));
    const dateOk = (v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(String(v));
    const timeOk = (v) => !v || /^\d{2}:\d{2}$/.test(String(v));
    const scheduleOk = dateOk(a.schedule?.startDate) && dateOk(a.schedule?.endDate) && timeOk(a.schedule?.quietStart) && timeOk(a.schedule?.quietEnd);
    const inputsOk = pagesOk && formatsOk && colorOk(a.bg) && colorOk(a.ink) && colorOk(a.accent) && fontOk && scheduleOk;
    const idOk = Boolean(c) && String(a.contractorId || "") === String(c.id) && /^[A-Za-z0-9_-]{2,48}$/.test(String(a.contractorId || "")) && (!a.advertiserEmail || !c.email || String(a.advertiserEmail).toLowerCase() === String(c.email).toLowerCase());
    const officeApproved = a.status !== "approved" || (
      Boolean(a.approvedAt) && Boolean(a.approvedBy) &&
      String(a.approvedBy).toLowerCase() !== String(a.advertiserEmail || "").toLowerCase() &&
      String(a.approvedBy).toLowerCase() !== String(c?.email || "").toLowerCase()
    );
    const trackingOk = (() => {
      const m = a.metrics;
      if (!m || typeof m !== "object") return true;
      const counts = [m.impressions ?? m.views, m.clicks, m.ctaClicks, m.videoPlays];
      if (counts.some((n) => n != null && (!Number.isFinite(Number(n)) || Number(n) < 0 || Number(n) > 1000000000))) return false;
      if (m.byPage && typeof m.byPage === "object" && Object.keys(m.byPage).some((k) => !allowedPages.includes(k))) return false;
      if (m.byVariant && typeof m.byVariant === "object" && Object.keys(m.byVariant).some((k) => !["A", "B"].includes(k))) return false;
      if (m.daily && typeof m.daily === "object" && Object.keys(m.daily).length > 60) return false;
      return true;
    })();
    const exp = new Date(a.expiresAt || tier?.expiresAt || 0).getTime();
    const termOk = Boolean(tier && tier.active) && Number.isFinite(exp) && exp > Date.now();
    return [
      { key: "media", ok: mediaOk, label: "Safe picture, video and audio files", detail: mediaOk ? "Every file is a base64 image, video or audio type within its size limit" : "A file has an unsafe type or is too large" },
      { key: "copy", ok: copyOk, label: "No hidden code in the ad words", detail: copyOk ? "Headline, text, button and offer contain no HTML, scripts or event code" : "Remove HTML tags, scripts or event code from the ad words" },
      { key: "inputs", ok: inputsOk, label: "Pages, colours, font and dates are valid", detail: inputsOk ? "One to five allowed pages, safe hex colours, known font and valid dates" : "A page, colour, font or date value is not valid" },
      { key: "link", ok: idOk, label: "Button links only to this partner's own page", detail: idOk ? "The campaign is tied to the signed-in partner record" : "The campaign is not tied to a valid partner record" },
      { key: "approval", ok: officeApproved, label: "Office approval is recorded before going live", detail: officeApproved ? (a.status === "approved" ? `Approved by ${a.approvedBy || "the office"}` : "Not approved yet; hidden from live pages") : "An approved ad needs an office approver, not the partner" },
      { key: "tracking", ok: trackingOk, label: "Results only count real live pages", detail: trackingOk ? "Counts are bounded and only use the five ad pages and variants A and B" : "A results value is outside the allowed limits" },
      { key: "term", ok: termOk, label: "Paid 365-day term is active", detail: termOk ? `Term active${a.expiresAt ? ` until ${tsAdDate(a.expiresAt)}` : ""}` : "The paid advertising term is missing or has ended" }
    ];
  };
  var tsAdSecurityPanelHtml = (checks, note = "") => {
    const passed = checks.filter((c) => c.ok).length;
    return `<div class="card mt12 ts-ad-security-card" id="ad-security-checks" data-passed="${passed}" data-total="${checks.length}" data-secure="${passed === checks.length ? "1" : "0"}">
      <div class="card-head"><h3>${icon("shield")}Ad security checks</h3><div class="right flex gap8 wrap">${badge(`${passed} / ${checks.length} passed`, passed === checks.length ? "ok" : "warn")}${badge("Checked on save and approval", "viking")}</div></div>
      <div class="small muted">${esc(note || "Every save, submission and office approval is checked for unsafe files, hidden code, bad links, missing approval, invalid inputs and an active paid term.")}</div>
      <div class="ts-ad-security-list mt10">
        ${checks.map((c) => `<div class="ts-ad-security-row ${c.ok ? "ok" : "warn"}" data-security-check="${esc(c.key)}" data-ok="${c.ok ? "1" : "0"}"><span class="ts-gov-mark">${icon(c.ok ? "check" : "alert")}</span><div><b>${esc(c.label)}</b><div class="tiny dim">${esc(c.detail)}</div></div>${badge(c.ok ? "Pass" : "Fail", c.ok ? "ok" : "warn")}</div>`).join("")}
      </div>
    </div>`;
  };

  /* ---------- Ad results dashboard ---------- */
  var tsAdResultsDashboardHtml = (ad, tier, live) => {
    const m = tsAdMetrics(ad);
    const pages = TS_AD_PAGES.map((p) => {
      const b = m.byPage[p.id] || { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 };
      return { id: p.id, label: p.label, selected: Array.isArray(ad?.pages) && ad.pages.includes(p.id), ...b };
    });
    const ctr = m.views ? (m.clicks / m.views) * 100 : 0;
    const buttonRate = m.views ? (m.ctaClicks / m.views) * 100 : 0;
    const clickToButton = m.clicks ? (m.ctaClicks / m.clicks) * 100 : 0;
    const selectedPages = pages.filter((p) => p.selected);
    const best = selectedPages.slice().sort((a, b) => (b.clicks + b.ctaClicks) - (a.clicks + a.ctaClicks) || b.impressions - a.impressions)[0];
    const bestPage = best && best.impressions ? best.label : "";
    const daily = Object.keys(m.daily || {}).sort().reverse().slice(0, 14).map((date) => ({ date, ...tsAdNormBucket(m.daily[date]) }));
    const bars = (n, max) => `${max > 0 ? Math.max(2, Math.round((n / max) * 100)) : 0}%`;
    const maxPageViews = Math.max(1, ...pages.map((p) => p.impressions));
    const ab = ad?.abTest?.enabled ? tsAdAbMetrics(ad) : null;
    const updated = m.updatedAt ? fmtDate(String(m.updatedAt).slice(0, 10), true) : "";
    return `<div class="card mt18 ts-ad-results" id="ad-results-dashboard" data-views="${m.views}" data-clicks="${m.clicks}" data-cta-clicks="${m.ctaClicks}" data-video-plays="${m.videoPlays}" data-ctr="${ctr.toFixed(1)}" data-button-rate="${buttonRate.toFixed(1)}" data-best-page="${esc(bestPage)}" data-days="${daily.length}" data-selected-pages="${selectedPages.length}">
      <div class="card-head"><h3>${icon("chart")}Ad results dashboard</h3><div class="right flex gap8 wrap">${badge(`${numFmt(m.views)} view${m.views === 1 ? "" : "s"}`, "tiger")}${badge(live ? "Live results" : ad ? "Results so far" : "No campaign yet", live ? "ok" : "muted")}${ad ? `<button class="btn xs ghost" type="button" data-action="advertising-export-results" id="ad-export-results-btn">${icon("download")}Export results CSV</button>` : ""}</div></div>
      <div class="small muted">Real results from live cards only. Views, clicks, button presses and video plays update as customers use your pages.${updated ? ` Last result: ${esc(updated)}.` : ""}</div>
      <div class="ts-ad-results-tiles mt12">
        <div class="ts-ad-result-tile" data-result="views"><div class="tiny dim">Views</div><b>${numFmt(m.views)}</b><span class="tiny dim">cards seen for 1 second</span></div>
        <div class="ts-ad-result-tile" data-result="clicks"><div class="tiny dim">Clicks</div><b>${numFmt(m.clicks)}</b><span class="tiny dim">${ctr.toFixed(1)}% click rate</span></div>
        <div class="ts-ad-result-tile" data-result="cta"><div class="tiny dim">Button presses</div><b>${numFmt(m.ctaClicks)}</b><span class="tiny dim">${buttonRate.toFixed(1)}% of views · ${clickToButton.toFixed(1)}% of clicks</span></div>
        <div class="ts-ad-result-tile" data-result="video"><div class="tiny dim">Video plays</div><b>${numFmt(m.videoPlays)}</b><span class="tiny dim">${ad?.video ? "plays started on your video" : "No video uploaded"}</span></div>
      </div>
      <div class="ts-ad-results-grid mt12">
        <div class="ts-ad-results-panel" id="ad-results-pages-panel">
          <div class="between wrap gap8"><b>Results by page</b><span class="tiny dim">up to 5 pages</span></div>
          <div class="tbl-wrap mt8"><table class="tbl compact" id="ad-results-pages"><thead><tr><th>Page</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Buttons</th><th>Share of views</th></tr></thead><tbody>
            ${pages.map((p) => `<tr data-result-page="${esc(p.id)}" data-views="${p.impressions}" data-clicks="${p.clicks}" data-cta-clicks="${p.ctaClicks}"${p.selected ? "" : ' class="is-off"'}><td class="small"><b>${esc(p.label)}</b>${p.selected ? "" : `<div class="tiny dim">Not selected for this ad</div>`}</td><td class="r num">${p.selected ? numFmt(p.impressions) : "—"}</td><td class="r num">${p.selected ? numFmt(p.clicks) : "—"}</td><td class="r num">${p.selected ? numFmt(p.ctaClicks) : "—"}</td><td>${p.selected ? `<div class="ts-ad-result-bar" aria-hidden="true"><i style="width:${bars(p.impressions, maxPageViews)}"></i></div>` : "—"}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="ts-ad-results-panel" id="ad-results-funnel-panel">
          <div class="between wrap gap8"><b>Customer path</b><span class="tiny dim">views → clicks → buttons</span></div>
          <div class="ts-ad-funnel mt10">
            <div class="ts-ad-funnel-row"><span>Views</span><div class="ts-ad-funnel-bar"><i style="width:${bars(m.views, Math.max(1, m.views))}"></i></div><b>${numFmt(m.views)}</b></div>
            <div class="ts-ad-funnel-row"><span>Clicks</span><div class="ts-ad-funnel-bar"><i style="width:${bars(m.clicks, Math.max(1, m.views))}"></i></div><b>${numFmt(m.clicks)}</b></div>
            <div class="ts-ad-funnel-row"><span>Buttons</span><div class="ts-ad-funnel-bar"><i style="width:${bars(m.ctaClicks, Math.max(1, m.views))}"></i></div><b>${numFmt(m.ctaClicks)}</b></div>
          </div>
          <div class="note mt10" id="ad-results-best-page">${bestPage ? `${icon("star")} Best page: <b>${esc(bestPage)}</b> with ${numFmt(best.clicks)} click${best.clicks === 1 ? "" : "s"} and ${numFmt(best.ctaClicks)} button press${best.ctaClicks === 1 ? "" : "es"}.` : `${icon("chart")} No page views yet. Results appear after a live card is seen on a page.`}</div>
          ${ab ? `<div class="ts-ad-results-ab mt10" id="ad-results-ab-leader">${icon("chart")} <b>A/B test:</b> ${ab.hasViews ? `Variant ${ab.winner} leads with ${ab.winner === "B" ? ab.b.ctr.toFixed(1) : ab.a.ctr.toFixed(1)}% click rate.` : "No live views yet. Both variants start at zero."}</div>` : ""}
        </div>
      </div>
      <div class="ts-ad-results-panel mt12" id="ad-results-daily-panel">
        <div class="between wrap gap8"><b>Daily results</b><span class="tiny dim">${daily.length ? `Last ${daily.length} tracked day${daily.length === 1 ? "" : "s"}` : "Nothing tracked yet"}</span></div>
        ${daily.length ? `<div class="tbl-wrap mt8"><table class="tbl compact" id="ad-results-daily"><thead><tr><th>Day</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Buttons</th><th class="r">Video plays</th></tr></thead><tbody>
          ${daily.map((d) => `<tr data-result-day="${esc(d.date)}"><td class="small">${esc(fmtDate(d.date, true))}</td><td class="r num">${numFmt(d.impressions)}</td><td class="r num">${numFmt(d.clicks)}</td><td class="r num">${numFmt(d.ctaClicks)}</td><td class="r num">${numFmt(d.videoPlays)}</td></tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted mt8" id="ad-results-daily-empty">No daily results yet. Views, clicks, buttons and video plays appear here by day.</div>`}
      </div>
    </div>`;
  };
  var tsAdExportResults = (s2 = get()) => {
    const c = tsAdCurrentAccount(s2);
    if (!c) return null;
    const ad = (tigerStoreData(s2).ads || []).find((a) => a && String(a.contractorId) === String(c.id));
    if (!ad) return null;
    const m = tsAdMetrics(ad);
    const ctr = m.views ? (m.clicks / m.views) * 100 : 0;
    const buttonRate = m.views ? (m.ctaClicks / m.views) * 100 : 0;
    const rows = [
      ["Tiger Striped Advertising results"],
      ["Business", ad.business || tsAdBusinessName(c)],
      ["Headline", ad.headline || ""],
      ["Status", ad.status || ""],
      ["Exported", new Date().toISOString()],
      [],
      ["Summary", "Value"],
      ["Views", m.views],
      ["Clicks", m.clicks],
      ["Click rate %", ctr.toFixed(1)],
      ["Button presses", m.ctaClicks],
      ["Button press rate %", buttonRate.toFixed(1)],
      ["Video plays", m.videoPlays],
      [],
      ["Page", "Views", "Clicks", "Button presses", "Selected"],
      ...TS_AD_PAGES.map((p) => { const b = m.byPage[p.id] || { impressions: 0, clicks: 0, ctaClicks: 0 }; return [p.label, b.impressions, b.clicks, b.ctaClicks, (ad.pages || []).includes(p.id) ? "yes" : "no"]; }),
      [],
      ["Day", "Views", "Clicks", "Button presses", "Video plays"],
      ...Object.keys(m.daily || {}).sort().map((d) => { const b = m.daily[d]; return [d, b.impressions, b.clicks, b.ctaClicks, b.videoPlays]; })
    ];
    return { filename: `tiger-striped-ad-results-${todayISO()}.csv`, rows, count: rows.length };
  };

  /* ---------- Office-wide ad results ---------- */
  var tsAdOfficeTotals = (s2 = get()) => {
    const data = tigerStoreData(s2);
    const ads = (Array.isArray(data.ads) ? data.ads : []).filter(Boolean);
    const liveIds = new Set(tigerStoreLiveAds(s2).map((a) => String(a.id)));
    const totals = { views: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 };
    const byPage = {};
    TS_AD_PAGES.forEach((p) => { byPage[p.id] = { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 }; });
    const daily = {};
    const rows = ads.map((ad) => {
      const m = tsAdMetrics(ad);
      totals.views += m.views;
      totals.clicks += m.clicks;
      totals.ctaClicks += m.ctaClicks;
      totals.videoPlays += m.videoPlays;
      TS_AD_PAGES.forEach((p) => {
        const b = m.byPage[p.id];
        if (!b) return;
        byPage[p.id].impressions += b.impressions;
        byPage[p.id].clicks += b.clicks;
        byPage[p.id].ctaClicks += b.ctaClicks;
        byPage[p.id].videoPlays += b.videoPlays;
      });
      Object.keys(m.daily || {}).forEach((d) => {
        const b = m.daily[d];
        if (!daily[d]) daily[d] = { impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 };
        daily[d].impressions += b.impressions;
        daily[d].clicks += b.clicks;
        daily[d].ctaClicks += b.ctaClicks;
        daily[d].videoPlays += b.videoPlays;
      });
      return { ad, m, live: liveIds.has(String(ad.id)), ctr: m.views ? (m.clicks / m.views) * 100 : 0, buttonRate: m.views ? (m.ctaClicks / m.views) * 100 : 0 };
    }).sort((a, b) => b.m.views - a.m.views || b.m.clicks - a.m.clicks || String(a.ad.business || "").localeCompare(String(b.ad.business || "")));
    const ctr = totals.views ? (totals.clicks / totals.views) * 100 : 0;
    const buttonRate = totals.views ? (totals.ctaClicks / totals.views) * 100 : 0;
    return { ads, rows, totals, byPage, daily, ctr, buttonRate, liveCount: rows.filter((r) => r.live).length };
  };
  var tsAdOfficeResultsHtml = (s2 = get()) => {
    const { ads, rows, totals, byPage, daily, ctr, buttonRate, liveCount } = tsAdOfficeTotals(s2);
    const bars = (n, max) => `${max > 0 ? Math.max(2, Math.round((n / max) * 100)) : 0}%`;
    const maxPageViews = Math.max(1, ...TS_AD_PAGES.map((p) => byPage[p.id].impressions));
    const dailyRows = Object.keys(daily).sort().reverse().slice(0, 14).map((date) => ({ date, ...daily[date] }));
    return `<div class="card mt18 ts-ad-results ts-ad-office-results" id="ad-office-results" data-campaigns="${ads.length}" data-live="${liveCount}" data-views="${totals.views}" data-clicks="${totals.clicks}" data-cta-clicks="${totals.ctaClicks}" data-video-plays="${totals.videoPlays}" data-ctr="${ctr.toFixed(1)}" data-button-rate="${buttonRate.toFixed(1)}">
      <div class="card-head"><h3>${icon("chart")}Office-wide ad results</h3><div class="right flex gap8 wrap">${badge(`${ads.length} campaign${ads.length === 1 ? "" : "s"}`, "tiger")}${badge(`${liveCount} live`, "ok")}<button class="btn xs ghost" type="button" data-action="advertising-export-office-results" id="ad-export-office-results-btn">${icon("download")}Export office results CSV</button></div></div>
      <div class="small muted">All partner campaigns together. Views, clicks, button presses and video plays are counted by the server on live cards only.</div>
      <div class="ts-ad-results-tiles mt12">
        <div class="ts-ad-result-tile" data-office-result="views"><div class="tiny dim">All views</div><b>${numFmt(totals.views)}</b><span class="tiny dim">across ${ads.length} campaign${ads.length === 1 ? "" : "s"}</span></div>
        <div class="ts-ad-result-tile" data-office-result="clicks"><div class="tiny dim">All clicks</div><b>${numFmt(totals.clicks)}</b><span class="tiny dim">${ctr.toFixed(1)}% click rate</span></div>
        <div class="ts-ad-result-tile" data-office-result="cta"><div class="tiny dim">All button presses</div><b>${numFmt(totals.ctaClicks)}</b><span class="tiny dim">${buttonRate.toFixed(1)}% of views</span></div>
        <div class="ts-ad-result-tile" data-office-result="video"><div class="tiny dim">All video plays</div><b>${numFmt(totals.videoPlays)}</b><span class="tiny dim">plays started on partner videos</span></div>
      </div>
      <div class="ts-ad-results-grid mt12">
        <div class="ts-ad-results-panel" id="ad-office-results-pages-panel">
          <div class="between wrap gap8"><b>All campaigns by page</b><span class="tiny dim">five ad pages</span></div>
          <div class="tbl-wrap mt8"><table class="tbl compact stack auto-stack" id="ad-office-results-pages"><thead><tr><th>Page</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Buttons</th><th>Share of views</th></tr></thead><tbody>
            ${TS_AD_PAGES.map((p) => { const b = byPage[p.id]; return `<tr data-office-page="${esc(p.id)}" data-views="${b.impressions}" data-clicks="${b.clicks}" data-cta-clicks="${b.ctaClicks}"><td class="small" data-label="Page"><b>${esc(p.label)}</b></td><td class="r num" data-label="Views">${numFmt(b.impressions)}</td><td class="r num" data-label="Clicks">${numFmt(b.clicks)}</td><td class="r num" data-label="Buttons">${numFmt(b.ctaClicks)}</td><td data-label="Share of views"><div class="ts-ad-result-bar" aria-hidden="true"><i style="width:${bars(b.impressions, maxPageViews)}"></i></div></td></tr>`; }).join("")}
          </tbody></table></div>
        </div>
        <div class="ts-ad-results-panel" id="ad-office-results-campaigns-panel">
          <div class="between wrap gap8"><b>Campaign results</b><span class="tiny dim">sorted by views</span></div>
          <div class="tbl-wrap mt8"><table class="tbl compact stack auto-stack" id="ad-office-results-campaigns"><thead><tr><th>Campaign</th><th>Status</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Buttons</th><th class="r">CTR</th></tr></thead><tbody>
            ${rows.length ? rows.map((r) => `<tr data-office-campaign="${esc(r.ad.id)}" data-views="${r.m.views}" data-clicks="${r.m.clicks}" data-cta-clicks="${r.m.ctaClicks}"><td class="small" data-label="Campaign"><b>${esc(r.ad.business || "Partner")}</b><div class="tiny dim">${esc(r.ad.headline || "Campaign")} · ${(r.ad.pages || []).length} page${(r.ad.pages || []).length === 1 ? "" : "s"}</div></td><td data-label="Status">${badge(r.live ? "Live" : r.ad.status === "in review" ? "In review" : r.ad.status === "rejected" ? "Rejected" : r.ad.status === "draft" ? "Draft" : "Paused", r.live ? "ok" : r.ad.status === "in review" ? "viking" : r.ad.status === "rejected" ? "warn" : "muted")}</td><td class="r num" data-label="Views">${numFmt(r.m.views)}</td><td class="r num" data-label="Clicks">${numFmt(r.m.clicks)}</td><td class="r num" data-label="Buttons">${numFmt(r.m.ctaClicks)}</td><td class="r num" data-label="CTR">${r.ctr.toFixed(1)}%</td></tr>`).join("") : `<tr><td colspan="6" class="small muted" data-label="">No campaigns yet. Office-wide results appear after a partner builds an ad.</td></tr>`}
          </tbody></table></div>
        </div>
      </div>
      <div class="ts-ad-results-panel mt12" id="ad-office-results-daily-panel">
        <div class="between wrap gap8"><b>All campaigns by day</b><span class="tiny dim">${dailyRows.length ? `Last ${dailyRows.length} tracked day${dailyRows.length === 1 ? "" : "s"}` : "Nothing tracked yet"}</span></div>
        ${dailyRows.length ? `<div class="tbl-wrap mt8"><table class="tbl compact stack auto-stack" id="ad-office-results-daily"><thead><tr><th>Day</th><th class="r">Views</th><th class="r">Clicks</th><th class="r">Buttons</th><th class="r">Video plays</th></tr></thead><tbody>
          ${dailyRows.map((d) => `<tr data-office-day="${esc(d.date)}"><td class="small" data-label="Day">${esc(fmtDate(d.date, true))}</td><td class="r num" data-label="Views">${numFmt(d.impressions)}</td><td class="r num" data-label="Clicks">${numFmt(d.clicks)}</td><td class="r num" data-label="Buttons">${numFmt(d.ctaClicks)}</td><td class="r num" data-label="Video plays">${numFmt(d.videoPlays)}</td></tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted mt8" id="ad-office-results-daily-empty">No daily results yet. Views, clicks, buttons and video plays appear here by day.</div>`}
      </div>
    </div>`;
  };
  var tsAdExportOfficeResults = (s2 = get()) => {
    const { ads, rows, totals, byPage, daily, ctr, buttonRate } = tsAdOfficeTotals(s2);
    const out = [
      ["Tiger Striped Advertising office-wide results"],
      ["Exported", new Date().toISOString()],
      ["Campaigns", ads.length],
      [],
      ["Summary", "Value"],
      ["Views", totals.views],
      ["Clicks", totals.clicks],
      ["Click rate %", ctr.toFixed(1)],
      ["Button presses", totals.ctaClicks],
      ["Button press rate %", buttonRate.toFixed(1)],
      ["Video plays", totals.videoPlays],
      [],
      ["Page", "Views", "Clicks", "Button presses", "Video plays"],
      ...TS_AD_PAGES.map((p) => { const b = byPage[p.id]; return [p.label, b.impressions, b.clicks, b.ctaClicks, b.videoPlays]; }),
      [],
      ["Campaign", "Business", "Status", "Live", "Pages", "Views", "Clicks", "Button presses", "Video plays", "Click rate %"],
      ...rows.map((r) => [r.ad.id, r.ad.business || "", r.ad.status || "", r.live ? "yes" : "no", (r.ad.pages || []).join(" "), r.m.views, r.m.clicks, r.m.ctaClicks, r.m.videoPlays, r.ctr.toFixed(1)]),
      [],
      ["Day", "Views", "Clicks", "Button presses", "Video plays"],
      ...Object.keys(daily).sort().map((d) => { const b = daily[d]; return [d, b.impressions, b.clicks, b.ctaClicks, b.videoPlays]; })
    ];
    return { filename: `tiger-striped-office-ad-results-${todayISO()}.csv`, rows: out, count: out.length };
  };

  /* ---------- Ad approval flow ---------- */
  var tsAdApprovalFlowHtml = (ad, tier, live) => {
    const submitted = Boolean(ad && ad.submittedAt && ad.status !== "draft");
    const inReview = Boolean(ad && ad.status === "in review");
    const rejected = Boolean(ad && ad.status === "rejected");
    const approved = Boolean(ad && ad.status === "approved");
    const steps = [
      { key: "submit", label: "Business submits", detail: submitted ? (ad.submittedAt ? `Submitted ${fmtDate(ad.submittedAt)}` : "Submitted") : "Build the ad, then send it for approval", state: submitted ? "done" : "current" },
      { key: "review", label: "Office review", detail: inReview ? "The Tiger Striped office is checking this version" : rejected ? "The office asked for changes" : approved ? "Reviewed and approved" : submitted ? "Waiting for the office" : "Starts after you submit", state: inReview ? "current" : rejected ? "rejected" : approved || submitted ? "done" : "waiting" },
      { key: "decision", label: "Decision", detail: rejected ? `Changes needed: ${ad.rejectionReason || "see office comment"}` : approved ? `Approved${ad.approvedAt ? ` ${fmtDate(ad.approvedAt)}` : ""}${ad.approvedBy ? ` by ${ad.approvedBy}` : ""}` : inReview ? "Approved or changes needed" : "No decision yet", state: rejected ? "rejected" : approved ? "done" : inReview ? "current" : "waiting" },
      { key: "live", label: "Live on your pages", detail: live ? `Running on ${(ad.pages || []).length} page${(ad.pages || []).length === 1 ? "" : "s"}` : approved && ad.active === false ? "Approved and paused. Turn it back on to go live." : approved ? "Approved; waiting for the schedule or paid term" : "Hidden until the office approves it", state: live ? "done" : approved ? "current" : "waiting" }
    ];
    return `<div class="card mt18 ts-ad-approval-flow" id="ad-approval-flow" data-flow-status="${esc(ad?.status || "none")}" data-flow-live="${live ? "1" : "0"}" data-flow-current="${esc(steps.find((st) => st.state === "current")?.key || steps[steps.length - 1].key)}">
      <div class="card-head"><h3>${icon("shield")}Office approval flow</h3><div class="right flex gap8 wrap">${badge(rejected ? "Changes needed" : inReview ? "In review" : live ? "Approved & live" : approved ? "Approved" : "Not submitted", rejected ? "warn" : inReview ? "viking" : live || approved ? "ok" : "muted")}</div></div>
      <div class="small muted">Every new ad and every change needs office approval before it can go live. The ad stays hidden while it waits for review.</div>
      <div class="ts-ad-approval-steps mt12">
        ${steps.map((st, i) => `<div class="ts-ad-approval-step ${st.state}" data-flow-step="${esc(st.key)}" data-flow-state="${esc(st.state)}"><span class="ts-ad-flow-num">${st.state === "done" ? icon("check") : st.state === "rejected" ? icon("alert") : i + 1}</span><div><b>${esc(st.label)}</b><div class="tiny dim">${esc(st.detail)}</div></div></div>`).join("")}
      </div>
      <div class="tiny dim mt10">${icon("lock")} Only the office can approve or reject. A business can withdraw an ad by saving a draft, pause an approved ad, or send changes back for a new approval.</div>
    </div>`;
  };

  var tsAdBillingHtml = (c, tier, payments) => {
    const list = (payments || []).slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    const gst = Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE);
    const total = TS_AD_TIER_PRICE + gst;
    const renewal = tier?.expiresAt ? tsAdDate(tier.expiresAt) : "After payment";
    return `<div class="card mt18 ts-ad-billing" id="ad-billing-panel" data-plan="${TS_AD_TIER_PRICE}" data-gst="${gst}" data-total="${total}" data-payments="${list.length}" data-renewal="${esc(String(tier?.expiresAt || "").slice(0, 10))}">
      <div class="card-head"><h3>${icon("bill")}Billing · plan, payments and receipts</h3><div class="right flex gap8 wrap">${badge(tier?.active ? "Plan active" : "No active plan", tier?.active ? "ok" : "warn")}${badge(`Expires ${esc(renewal)}`, "viking")}</div></div>
      <div class="grid g3 ts-ad-billing-plan mt10">
        <div class="ts-ad-dash-tile"><div class="tiny dim">Annual plan</div><b>${money(TS_AD_TIER_PRICE)}</b><span class="tiny dim">${c?.advertiserKind === "customer" ? "Business advertising" : "Main Partner advertising"} · per year</span></div>
        <div class="ts-ad-dash-tile"><div class="tiny dim">GST (5%)</div><b>${money(gst)}</b><span class="tiny dim">Added to the annual payment</span></div>
        <div class="ts-ad-dash-tile"><div class="tiny dim">Payment total</div><b>${money(total)}</b><span class="tiny dim">${tier?.expiresAt ? `Term runs until ${esc(tsAdDate(tier.expiresAt))}` : "Due when you choose the plan"}</span></div>
      </div>
      <div class="tiny dim mt8">${icon("bell")} Renewal reminders appear on this page 30, 14 and 3 days before the 365-day term ends.</div>
      ${list.length ? `<div class="tbl-wrap mt10"><table class="tbl compact" id="ad-billing-payments"><thead><tr><th>Invoice</th><th>Date</th><th>Plan</th><th class="r">GST</th><th class="r">Total</th><th>Method</th><th>Receipt</th></tr></thead><tbody>
        ${list.map((p) => {
          const base = Number(p.monthly != null ? p.monthly : Number(p.amount) - (Number(p.gst) || 0)) || 0;
          return `<tr data-ad-payment="${esc(p.id)}" data-ad-amount="${Number(p.amount) || 0}"><td class="small"><b>INV-${esc(p.id)}</b></td><td class="small">${esc(tsAdDate(p.at))}</td><td class="small">${money(base)} / year</td><td class="r num">${money(Number(p.gst) || 0)}</td><td class="r num"><b>${money(Number(p.amount) || 0)}</b></td><td class="small">${esc(String(p.method || "card"))}</td><td><button class="btn xs ghost" type="button" data-action="advertising-receipt" data-id="${esc(p.id)}">${icon("file")}Receipt</button></td></tr>`;
        }).join("")}
      </tbody></table></div>` : `<div class="small muted mt10" id="ad-billing-empty">No payments recorded yet. Choose and pay for the ${money(TS_AD_TIER_PRICE)} a year tier to start your 365-day term.</div>`}
    </div>`;
  };
  var tsAdApprovalsHtml = (s2) => {
    const office = s2.role === "admin" || s2.role === "sales";
    if (!office) return "";
    const data = tigerStoreData(s2);
    const list = (Array.isArray(data.ads) ? data.ads : []).filter((a) => a && a.status === "in review");
    const ranked = list.slice().sort((a, b) => Number(tsAdAdvertiserPremium(s2, b)) - Number(tsAdAdvertiserPremium(s2, a)));
    return `<div class="card mt18 ts-ad-approvals" id="ad-approvals" data-count="${list.length}" data-premium-first="${ranked.some((a) => tsAdAdvertiserPremium(s2, a)) ? "1" : "0"}">
      <div class="card-head"><h3>${icon("shield")}Campaigns waiting for office review</h3><div class="right flex gap8 wrap">${badge(`${list.length} waiting`, list.length ? "warn" : "muted")}</div></div>
      <div class="small muted">Partners can save drafts and send a campaign here for review. Approve it to put it live, or reject it with a clear reason that the partner sees on their dashboard. Tiger Premium advertisers are listed first for priority review.</div>
      ${list.length ? `<div class="ts-ad-approval-list mt10">${ranked.map((ad) => {
        const contractor = tsAdAccountById(s2, ad.contractorId);
        const tier = tigerStoreAdTier(contractor);
        const policy = tsAdPolicyChecks(ad, tier);
        const sec = tsAdSecurityChecks(ad, tier, contractor);
        const secPassed = sec.filter((c) => c.ok).length;
        const premium = tsAdAdvertiserPremium(s2, ad);
        return `<div class="ts-ad-approval-row" data-approval-ad="${esc(ad.id)}" data-approval-security="${secPassed}/${sec.length}" data-approval-compliance="${policy.score}" data-approval-premium="${premium ? "1" : "0"}">
          <div class="ts-ad-approval-main"><b>${esc(ad.business || "Partner")}</b>${premium ? ` ${badge("Tiger Premium · priority review", "viking")}` : ""}<div class="small">${esc(ad.headline || "Untitled campaign")}</div><div class="tiny dim">v${Number(ad.version) || 1} · ${(ad.pages || []).length} / 5 pages · submitted ${ad.submittedAt ? esc(fmtDate(ad.submittedAt)) : "just now"} · ${esc(ad.reviewComment || "Ready for review")}</div><div class="flex wrap gap8 mt6">${badge(`Security ${secPassed}/${sec.length}`, secPassed === sec.length ? "ok" : "warn")}${badge(`Compliance ${policy.score}%`, policy.score >= 85 ? "ok" : "warn")}${badge(`${numFmt(tsAdMetrics(ad).views)} views`, "muted")}</div></div>
          <div class="ts-ad-approval-preview">${tigerStoreAdCardHtml(ad, "preview", { platform: "facebook", compact: true })}</div>
          <div class="btn-row"><button class="btn sm primary" type="button" data-action="advertising-review-approve" data-id="${esc(ad.id)}"${secPassed === sec.length ? "" : " disabled title=\"Fix the failed security checks first\""}>${icon("check")}Approve &amp; go live</button><button class="btn sm ghost" type="button" data-action="advertising-review-reject" data-id="${esc(ad.id)}">${icon("x")}Reject with reason</button></div>
        </div>`;
      }).join("")}</div>` : `<div class="small muted mt10" id="ad-approvals-empty">No campaigns waiting for office review.</div>`}
    </div>`;
  };
  var tsAdReviewSummaryHtml = (ad, tier) => {
    const mediaNames = [ad.imageName, ad.videoName, ad.audioName].filter(Boolean);
    return `<div class="ts-ad-review-summary" id="ad-review-summary">
      <div class="ts-ad-review-box"><div class="tiny dim">Goal</div><b>${esc(ad.goal?.objective || "More leads")}</b><span>${esc(ad.goal?.offer || "No offer written yet")}</span></div>
      <div class="ts-ad-review-box"><div class="tiny dim">Audience</div><b>${esc(ad.audience?.group || "Homeowners")}</b><span>${esc(ad.audience?.area || "No area written yet")}</span></div>
      <div class="ts-ad-review-box"><div class="tiny dim">Creative</div><b>${esc(ad.headline || "No headline yet")}</b><span>${esc(ad.cta || "Visit our partner page")} · ${tsAdFont(ad.font).label}</span></div>
      <div class="ts-ad-review-box"><div class="tiny dim">Pages and dates</div><b>${(ad.pages || []).length} / 5 pages</b><span>${esc(ad.schedule?.startDate || todayISO())} to ${esc(ad.schedule?.endDate || isoDate(tier?.expiresAt || "") || addDays(todayISO(), 365))}</span></div>
      <div class="ts-ad-review-box"><div class="tiny dim">Media</div><b>${mediaNames.length ? `${mediaNames.length} file${mediaNames.length === 1 ? "" : "s"}` : "No media yet"}</b><span>${esc(mediaNames.join(" · ") || "Add a picture, video or audio in Creative")}</span></div>
      <div class="ts-ad-review-box"><div class="tiny dim">Quiet hours</div><b>${esc(ad.schedule?.quietStart || "22:00")} – ${esc(ad.schedule?.quietEnd || "06:00")}</b><span>${ad.abTest?.enabled ? `A/B test on · B: ${esc(ad.abTest.headlineB || "headline B")}` : "A/B test off"}</span></div>
    </div>`;
  };

  var tsAdPhoneBarHtml = (s2, existing, live, c, tier) => {
    if (tsAdIsAdvertiser(s2) && c && tier.active) {
      const middle = existing && existing.status === "in review"
        ? `<button class="btn subtle" type="button" disabled id="ad-phone-status">In review</button>`
        : existing && live
          ? `<button class="btn primary" type="button" data-action="advertising-ad-toggle" id="ad-phone-toggle">${icon("x")}Pause ad</button>`
          : `<button class="btn primary" type="button" data-action="advertising-step" data-id="review" id="ad-phone-review">${icon("send")}Review &amp; send</button>`;
      return `<div class="ts-ad-phone-bar" id="ad-phone-actions" data-role="partner" aria-label="Ad actions">
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="ad-results-dashboard" id="ad-phone-results">${icon("chart")}Results</button>
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="advertising-builder" id="ad-phone-build">${icon("star")}Build ad</button>
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="ad-approval-flow" id="ad-phone-approval">${icon("shield")}Approval</button>
        ${middle}
      </div>`;
    }
    if (s2.role === "admin" || s2.role === "sales") {
      const waiting = (tigerStoreData(s2).ads || []).filter((a) => a && a.status === "in review").length;
      return `<div class="ts-ad-phone-bar" id="ad-phone-actions" data-role="office" aria-label="Ad office actions">
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="ad-approvals" id="ad-phone-approvals">${icon("shield")}Approvals${waiting ? ` (${waiting})` : ""}</button>
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="ad-security-checks" id="ad-phone-security">${icon("shield")}Security</button>
        <button class="btn ghost" type="button" data-action="advertising-phone-jump" data-id="advertising-live-ads" id="ad-phone-live">${icon("eye")}Live ads</button>
      </div>`;
    }
    return "";
  };
  var advertisingPage = () => {
    const s2 = get();
    const data = tigerStoreData(s2);
    const signedOut = Boolean(s2.auth && (s2.auth.signedOut || !s2.auth.onboarded));
    const role = s2.role;
    const isCustomer = role === "customer";
    const tierLabel = isCustomer ? "Business advertising" : "Main Partner advertising";
    const c = tsAdIsAdvertiser(s2) ? tsAdCurrentAccount(s2) : null;
    const tier = tigerStoreAdTier(c);
    const tierGst = Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE);
    const tierTotal = TS_AD_TIER_PRICE + tierGst;
    const existing = c ? (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.contractorId) === String(c.id)) || null : null;
    const liveNow = Boolean(existing && tigerStoreLiveAds(s2).some((a) => String(a.id) === String(existing.id)));
    const payments = (Array.isArray(data.adPayments) ? data.adPayments : []).filter((p) => p && p.contractorId === c?.id);
    const activeAds = (Array.isArray(data.ads) ? data.ads : []).filter((a) => a && tigerStoreLiveAds(s2).some((live) => live.id === a.id));
    const advertiserPremium = Boolean(c && typeof premiumIsActive === "function" && premiumIsActive(s2, c.email || ""));
    const adPremiumNote = `<div class="note mt10" id="${advertiserPremium ? "ad-premium-active" : "ad-premium-upsell"}">${icon("star")} <b>${advertiserPremium ? "Tiger Premium advertiser benefits on." : "Tiger Premium advertisers get priority."}</b> ${advertiserPremium ? "Your campaigns go first in the office review queue, your live ad carries the Tiger Premium advertiser badge, and your ad shows first when two ads share a page." : "Tiger Premium members get first place in the office review queue, a Tiger Premium advertiser badge on the live ad, and first placement when two ads share a page."} <a href="#/premium">${advertiserPremium ? "Manage Tiger Premium" : "See Tiger Premium"}</a></div>`;
    let tierHtml = "";
    if (signedOut) {
      tierHtml = `<div class="card mt18" id="advertising-tier" data-tier-price="${TS_AD_TIER_PRICE}" data-tier-active="0">
        <div class="card-head"><h3>${icon("star")}Business advertising — ${money(TS_AD_TIER_PRICE)} a year</h3><div class="right flex gap8 wrap">${badge(`${money(TS_AD_TIER_PRICE)}/year + GST`, "tiger")}${badge("5 pages · 365 days", "viking")}</div></div>
        <div class="small muted">Business owners sign in to choose this tier and pay for it. The tier gives your business one advertisement on five Tiger Striped pages for 365 days a year.</div>
        ${tsAdOfferHtml()}
        <div class="btn-row mt12"><a class="btn primary" href="#/signin" id="ad-signin-btn">${icon("lock")}Sign in to advertise</a><a class="btn ghost" href="#/contractor-apply">${icon("plus")}Become a partner</a></div>
      </div>`;
    } else if (tsAdIsAdvertiser(s2)) {
      if (!c) {
        tierHtml = `<div class="card mt18" id="advertising-tier" data-tier-price="${TS_AD_TIER_PRICE}" data-tier-active="0">
          <div class="card-head"><h3>${icon("star")}${tierLabel}</h3>${badge(isCustomer ? "Customer login needed" : "Partner login needed", "warn")}</div>
          <div class="small muted">This login is not linked to a ${isCustomer ? "customer" : "partner"} record. Sign in with the right account or contact the Tiger Striped office to link your business.</div>
        </div>`;
      } else if (tier.active) {
        tierHtml = `<div class="card mt18" id="advertising-tier" data-tier-price="${TS_AD_TIER_PRICE}" data-tier-active="1" data-tier-paid="${tier.paid ? "1" : "0"}" data-contractor="${esc(c.id)}" data-tier-expires="${esc(tier.expiresAt || "")}">
          <div class="card-head"><h3>${icon("star")}${tierLabel} — ${money(TS_AD_TIER_PRICE)} a year</h3><div class="right flex gap8 wrap">${badge("Tier active", "ok")}${badge("5 pages · 365 days", "viking")}</div></div>
          <div class="small muted"><b>${esc(tsAdBusinessName(c))}</b> is in the ${money(TS_AD_TIER_PRICE)} a year ${tierLabel} tier. Your advertisement can run on five pages for 365 days${tier.expiresAt ? `, until ${esc(tsAdDate(tier.expiresAt))}` : ""}.</div>
          ${adPremiumNote}
          ${tier.paid ? `<div class="tiny dim mt6" id="ad-tier-paid-note">${payments.length ? `Last payment ${money(payments[payments.length - 1].amount)} on ${esc(tsAdDate(payments[payments.length - 1].at))} · ${esc(String(payments[payments.length - 1].method || "card"))}` : (isCustomer ? "Paid through your customer account" : "Paid through the partner account")}${tier.expiresAt ? ` · runs until ${esc(tsAdDate(tier.expiresAt))}` : ""}.</div>` : `<div class="tiny dim mt6" id="ad-tier-paid-note">${tierLabel} tier active on your ${isCustomer ? "customer" : "partner"} account${tier.expiresAt ? ` · runs until ${esc(tsAdDate(tier.expiresAt))}` : ""}.</div>`}
          <div class="tiny dim mt6" id="ad-tier-books" data-ad-revenue="${TS_AD_TIER_PRICE}" data-ad-gst="${tierGst}">Recorded in the books: ${money(TS_AD_TIER_PRICE)} partner advertising revenue + ${money(tierGst)} GST = ${money(tierTotal)} cash in the operating account.</div>
        </div>`;
      } else {
        const expired = c.adTier && c.adTier.expiresAt ? tsAdDate(c.adTier.expiresAt) : "";
        tierHtml = `<div class="card mt18" id="advertising-tier" data-tier-price="${TS_AD_TIER_PRICE}" data-tier-active="0" data-contractor="${esc(c.id)}">
          <div class="card-head"><h3>${icon("star")}${tierLabel} — ${money(TS_AD_TIER_PRICE)} a year</h3><div class="right flex gap8 wrap">${badge(`${money(TS_AD_TIER_PRICE)}/year + GST`, "tiger")}${badge("5 pages · 365 days", "viking")}</div></div>
          <div class="small muted">Choose this tier for <b>${esc(tsAdBusinessName(c))}</b> and pay for it here. You get one advertisement on five Tiger Striped pages for 365 days a year.</div>
          ${adPremiumNote}
          ${expired ? `<div class="note mt10" id="ad-tier-expired">Your last 365-day advertising term ended ${esc(expired)}. Choose and pay again to turn your advertisement back on.</div>` : ""}
          ${tsAdOfferHtml()}
          <div class="btn-row mt12"><button class="btn primary" type="button" data-action="advertising-tier-choose" id="ad-choose-tier-btn">${icon("card")}Choose and pay ${money(TS_AD_TIER_PRICE)} a year</button></div>
          ${tsAdStripeNoteHtml("ad-stripe-tier-check")}
          <div class="tiny dim mt6">${money(TS_AD_TIER_PRICE)} plus 5% GST = ${money(tier.total)} today for a 365-day term on ${esc(c.company || c.name || "your partner account")}. One payment covers the full year; your ad runs on 5 pages for 365 days.</div>
        </div>`;
      }
    } else {
      tierHtml = `<div class="card mt18" id="advertising-tier" data-tier-price="${TS_AD_TIER_PRICE}" data-tier-active="0">
        <div class="card-head"><h3>${icon("star")}Main Partner advertising — ${money(TS_AD_TIER_PRICE)} a year</h3><div class="right flex gap8 wrap">${badge("Partners choose and pay", "tiger")}${badge("5 pages · 365 days", "viking")}</div></div>
        <div class="small muted">Signed-in partners choose and pay for this tier on their own login. Once paid they write their own ad, upload a picture, video and audio, pick the font and colours, and run the ad on five pages for 365 days.</div>
        ${tsAdOfferHtml()}
        <div class="grid g3 mt12">
          ${kv("Live partner ads", String(activeAds.length))}
          ${kv("Advertising tier", `${money(TS_AD_TIER_PRICE)} / year · 365-day term`)}
          ${kv("Ad term", "365 days · 5 pages")}
        </div>
      </div>`;
    }
    let builderHtml = "";
    let previewHtml = "";
    let placementPreviewHtml = "";
    let dashboardHtml = "";
    let resultsHtml = (role === "admin" || role === "sales") ? tsAdOfficeResultsHtml(s2) : "";
    let approvalFlowHtml = "";
    let renewalHtml = "";
    let billingHtml = "";
    let helpHtml = "";
    if (tsAdIsAdvertiser(s2) && c && tier.active) {
      const baseAd = existing || {
        headline: "", text: "", cta: isCustomer ? "Visit our business" : "Visit our partner page", font: "Arial",
        bg: TS_AD_DEFAULT_COLORS.bg, ink: TS_AD_DEFAULT_COLORS.ink, accent: TS_AD_DEFAULT_COLORS.accent,
        image: "", imageName: "", video: "", videoName: "", videoPoster: "", videoPosterAt: 0, audio: "", audioName: "",
        pages: TS_AD_PAGES.map((p) => p.id), goal: { objective: "More leads", offer: "" }, audience: { group: "Homeowners", area: c.city ? `${c.city} and area` : "Calgary and area" },
        abTest: { enabled: false, headlineB: "", imageB: "", imageBName: "", videoB: "", videoBName: "", videoPosterB: "", videoPosterBAt: 0 }
      };
      const viewAd = tsAdDraft && tsAdDraft.contractorId === String(c.id) ? { ...baseAd, ...tsAdDraft, abTest: { ...(baseAd.abTest || {}), ...(tsAdDraft.abTest || {}) } } : baseAd;
      const schedule = tsAdDefaultSchedule(viewAd, tier);
      const stepIndex = Math.max(0, TS_AD_STEPS.findIndex((st) => st.id === tsAdUi.step));
      const currentStep = TS_AD_STEPS[stepIndex]?.id || "goal";
      const progressPct = Math.round(((stepIndex + 1) / TS_AD_STEPS.length) * 100);
      const live = Boolean(existing && tigerStoreLiveAds(s2).some((a) => String(a.id) === String(existing.id)));
      const renewal = tsAdRenewalInfo(tier, existing);
      if (renewal && renewal.stage) {
        renewalHtml = `<div class="card mt18 ts-ad-renewal ${renewal.tone}" id="ad-renewal-warning" data-days-left="${renewal.days}" data-stage="${esc(renewal.stage)}">
          <div class="card-head"><h3>${icon("bell")}${esc(renewal.title)}</h3>${badge(renewal.stage === "expired" ? "Term ended" : `${renewal.days} day${renewal.days === 1 ? "" : "s"} left`, renewal.tone === "tiger" ? "tiger" : "warn")}</div>
          <div class="small">${esc(renewal.text)}</div>
          <div class="tiny dim mt6">Reminders appear at 30, 14 and 3 days before the 365-day term ends. Your renewal date is ${esc(tsAdDate(tier.expiresAt))}.</div>
        </div>`;
      }
      dashboardHtml = tsAdDashboardHtml(existing, tier, live, payments, c);
      resultsHtml = tsAdResultsDashboardHtml(existing, tier, live);
      approvalFlowHtml = tsAdApprovalFlowHtml(existing, tier, live);
      billingHtml = tsAdBillingHtml(c, tier, payments);
      // Capture current typing before changing step or tab.
      const paused = Boolean(existing && existing.active === false && (!existing.status || existing.status === "approved"));
      const selectedPages = Array.isArray(viewAd.pages) ? viewAd.pages : [];
      const selectedFormats = Array.isArray(viewAd.formats) && viewAd.formats.length ? viewAd.formats : TS_AD_FORMATS.map((f) => f.id);
      const pageChecks = TS_AD_PAGES.map((p) => `<label class="ts-ad-page-tick" for="ad-page-${p.id}"><input type="checkbox" id="ad-page-${p.id}" name="ad-page" value="${p.id}"${selectedPages.includes(p.id) ? " checked" : ""}> <span>${esc(p.label)}</span></label>`).join("");
      const formatChecks = TS_AD_FORMATS.map((f) => `<label class="ts-ad-page-tick" for="ad-format-${f.id}"><input type="checkbox" id="ad-format-${f.id}" name="ad-format" value="${f.id}"${selectedFormats.includes(f.id) ? " checked" : ""}> <span>${esc(f.label)}</span></label>`).join("");
      const ab = viewAd.abTest || {};
      const abMediaHtml = (kind, id) => `<div class="ts-ad-upload" data-ad-upload="${id}">
        <label class="field" for="${id}"><span>${icon("camera")}${kind}</span><input type="file" id="${id}" accept="${id.includes("video") ? "video/mp4,video/webm,video/ogg,video/quicktime" : "image/png,image/jpeg,image/webp,image/gif"}"></label>
        <input type="hidden" id="${id}-data" value="${esc((id === "ad-picture-b" ? ab.imageB : ab.videoB) || "")}">
        <input type="hidden" id="${id}-name" value="${esc((id === "ad-picture-b" ? ab.imageBName : ab.videoBName) || "")}">
        <div class="ts-ad-upload-preview mt8" id="${id}-preview">${tsAdPreviewHtml({ image: id === "ad-picture-b" ? ab.imageB : "", video: id === "ad-video-b" ? ab.videoB : "", videoPoster: id === "ad-video-b" ? ab.videoPosterB : "" }, id.includes("video") ? "video" : "picture")}</div>
        ${id.includes("video") ? `<div class="ts-ad-poster-box mt6">
          <div class="tiny dim"><b>Video poster</b></div>
          <input type="hidden" id="${id}-poster-data" value="${esc((id === "ad-video-b" ? ab.videoPosterB : "") || "")}">
          <input type="hidden" id="${id}-poster-at" value="${esc(String((id === "ad-video-b" ? ab.videoPosterBAt : 0) || ""))}">
          <div class="ts-ad-poster-preview mt4" id="${id}-poster-preview">${tsAdPosterPreviewHtml("video-b", ab.videoPosterB || "", ab.imageB || "")}</div>
          <button class="btn xs mt4" type="button" data-action="advertising-poster-open" data-poster-kind="video-b" id="${id}-poster-btn">${icon("camera")}Choose poster frame</button>
        </div>` : ""}
        <button class="btn xs ghost mt6" type="button" data-ad-media-clear="${id.replace("ad-", "")}">${icon("x")}Remove</button>
      </div>`;
      const stepTabs = TS_AD_STEPS.map((st, i) => `<button class="ts-ad-step-tab${st.id === currentStep ? " active" : ""}${i < stepIndex ? " done" : ""}" type="button" data-action="advertising-step" data-id="${st.id}" aria-current="${st.id === currentStep ? "step" : "false"}"><span>${i + 1}</span><b>${esc(st.label)}</b><small>${esc(st.hint)}</small></button>`).join("");
      const navBtns = `<div class="ts-ad-form-nav">
        ${stepIndex > 0 ? `<button class="btn ghost" type="button" data-action="advertising-step-move" data-id="prev" id="ad-prev-btn">${icon("arrow-left")}Back</button>` : `<a class="btn ghost" href="#/tiger-store">${icon("card")}Open the store</a>`}
        ${stepIndex < TS_AD_STEPS.length - 1 ? `<button class="btn primary" type="button" data-action="advertising-step-move" data-id="next" id="ad-next-btn">Next: ${esc(TS_AD_STEPS[stepIndex + 1].label)}</button>` : `<button class="btn ghost" type="button" data-action="advertising-step" data-id="goal" id="ad-back-to-goal-btn">Back to goal</button>`}
      </div>`;
      builderHtml = `<div class="card mt18 ts-ad-manager ts-ad-builder" id="advertising-builder" data-ad-id="${esc(existing?.id || "")}" data-ad-contractor="${esc(c.id)}" data-step="${esc(currentStep)}" data-progress="${progressPct}">
        <div class="card-head"><h3>${icon("star")}Ads Manager · Guided builder</h3><div class="right flex gap8 wrap">${badge(`Step ${stepIndex + 1} of ${TS_AD_STEPS.length}`, "tiger")}${badge("Up to 5 pages", "tiger")}${badge("365 days", "viking")}${existing ? `<button class="btn sm ghost" type="button" data-action="advertising-ad-toggle" id="ad-toggle-btn">${icon(paused ? "check" : "x")}${paused ? "Turn ad back on" : "Pause ad"}</button>` : ""}</div></div>
        <div class="small muted">Build your ad step by step. Each step saves in this screen. Use Save draft or Send for approval on the Review step. The office must approve every new ad and every change before it goes live.</div>
        <div class="ts-ad-progress-wrap mt12"><div class="between tiny dim"><span>Progress</span><b>${progressPct}%</b></div><div class="ts-ad-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progressPct}"><i style="width:${progressPct}%"></i></div><div class="ts-ad-step-tabs">${stepTabs}</div></div>
        <form id="ts-ad-form" data-action="advertising-ad-save" data-contractor="${esc(c.id)}" class="mt12">
          <section class="ts-ad-step-panel" data-step-panel="goal"${currentStep !== "goal" ? " hidden" : ""}>
            <div class="ts-ad-step-head"><div class="tiny dim">Step 1 of 5</div><h3>Goal</h3><p class="small muted">What should this campaign do? Pick one goal and add the offer you want to show.</p></div>
            <div class="grid g2">
              ${field({ label: "Campaign goal", id: "ad-goal", type: "select", options: TS_AD_OBJECTIVES.map((g) => ({ value: g, label: g, selected: (viewAd.goal?.objective || "More leads") === g })) })}
              ${field({ label: "Offer or next step", id: "ad-offer", value: viewAd.goal?.offer || "", placeholder: "e.g. Free roof look this month", required: false, attrs: 'maxlength="160"' })}
            </div>
            <div class="note mt10">${icon("star")} Clear goals help the office review your ad and make the button wording stronger.</div>
          </section>
          <section class="ts-ad-step-panel" data-step-panel="audience"${currentStep !== "audience" ? " hidden" : ""}>
            <div class="ts-ad-step-head"><div class="tiny dim">Step 2 of 5</div><h3>Audience</h3><p class="small muted">Who should see the ad, and where do you work?</p></div>
            <div class="grid g2">
              ${field({ label: "Audience", id: "ad-audience", type: "select", options: TS_AD_AUDIENCES.map((a) => ({ value: a, label: a, selected: (viewAd.audience?.group || "Homeowners") === a })) })}
              ${field({ label: "Service area", id: "ad-area", value: viewAd.audience?.area || "", placeholder: "e.g. Calgary and surrounding area", required: false, attrs: 'maxlength="120"' })}
            </div>
            <div class="ts-ad-help-box mt10"><b>Audience tip</b><div class="small muted">Local ads work best when the service area matches the place you can reach quickly. Use the same town names customers already know.</div></div>
          </section>
          <section class="ts-ad-step-panel" data-step-panel="creative"${currentStep !== "creative" ? " hidden" : ""}>
            <div class="ts-ad-step-head"><div class="tiny dim">Step 3 of 5</div><h3>Creative</h3><p class="small muted">Write the words, upload a picture or video, and pick your colours.</p></div>
            <div class="grid g2">
              ${field({ label: "Headline", id: "ad-headline", value: viewAd.headline || "", placeholder: "e.g. Storm-ready roofs, on time.", attrs: 'maxlength="80"' })}
              ${field({ label: "Button wording", id: "ad-cta", value: viewAd.cta || "Visit our partner page", placeholder: "Visit our partner page", required: false, attrs: 'maxlength="40"' })}
            </div>
            ${field({ label: "Your ad text", id: "ad-text", type: "textarea", rows: 4, value: viewAd.text || "", placeholder: "Tell customers what you do and why they should pick you.", attrs: 'maxlength="600"' })}
            <div class="grid g4 ts-ad-style-grid">
              ${field({ label: "Font", id: "ad-font", type: "select", options: TS_AD_FONTS.map((f) => ({ value: f.id, label: f.label, selected: tsAdFont(viewAd.font).id === f.id })) })}
              ${field({ label: "Background colour", id: "ad-bg", type: "color", value: tsAdColor(viewAd.bg, TS_AD_DEFAULT_COLORS.bg), required: false })}
              ${field({ label: "Text colour", id: "ad-ink", type: "color", value: tsAdColor(viewAd.ink, TS_AD_DEFAULT_COLORS.ink), required: false })}
              ${field({ label: "Button colour", id: "ad-accent", type: "color", value: tsAdColor(viewAd.accent, TS_AD_DEFAULT_COLORS.accent), required: false })}
            </div>
            <div class="ts-ad-uploads mt12">
              <div class="ts-ad-upload" data-ad-upload="picture">
                <label class="field" for="ad-picture"><span>${icon("camera")}Picture</span><input type="file" id="ad-picture" accept="image/png,image/jpeg,image/webp,image/gif"></label>
                <div class="tiny dim">JPG, PNG, WebP or GIF. Large pictures are shrunk to fit.</div>
                <input type="hidden" id="ad-picture-data" value="${esc(viewAd.image || "")}">
                <input type="hidden" id="ad-picture-name" value="${esc(viewAd.imageName || "")}">
                <div class="ts-ad-upload-preview mt8" id="ad-picture-preview">${tsAdPreviewHtml(viewAd, "picture")}</div>
                <button class="btn xs ghost mt6" type="button" data-ad-media-clear="picture">${icon("x")}Remove picture</button>
              </div>
              <div class="ts-ad-upload" data-ad-upload="video">
                <label class="field" for="ad-video"><span>${icon("card")}Video</span><input type="file" id="ad-video" accept="video/mp4,video/webm,video/ogg,video/quicktime"></label>
                <div class="tiny dim">MP4, WebM, OGG or MOV. Up to 5 minutes and 6 MB. Plays on every card and placement.</div>
                <input type="hidden" id="ad-video-data" value="${esc(viewAd.video || "")}">
                <input type="hidden" id="ad-video-name" value="${esc(viewAd.videoName || "")}">
                <div class="ts-ad-upload-preview mt8" id="ad-video-preview">${tsAdPreviewHtml(viewAd, "video")}</div>
                <div class="ts-ad-poster-box mt6" id="ad-poster-box">
                  <div class="tiny dim"><b>Video poster</b></div>
                  <input type="hidden" id="ad-video-poster-data" value="${esc(viewAd.videoPoster || "")}">
                  <input type="hidden" id="ad-video-poster-at" value="${esc(String(viewAd.videoPosterAt || ""))}">
                  <div class="ts-ad-poster-preview mt4" id="ad-video-poster-preview">${tsAdPosterPreviewHtml("video", viewAd.videoPoster || "", viewAd.image || "")}</div>
                  <button class="btn xs mt4" type="button" data-action="advertising-poster-open" data-poster-kind="video" id="ad-video-poster-btn">${icon("camera")}Choose poster frame</button>
                  <div class="tiny dim mt4">Pick a frame from your video. If none is picked, your uploaded picture is used as the poster.</div>
                </div>
                <button class="btn xs ghost mt6" type="button" data-ad-media-clear="video">${icon("x")}Remove video</button>
              </div>
              <div class="ts-ad-upload" data-ad-upload="audio">
                <label class="field" for="ad-audio"><span>${icon("mail")}Audio</span><input type="file" id="ad-audio" accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm"></label>
                <div class="tiny dim">MP3, WAV, OGG, M4A or AAC. Up to 2.5 MB.</div>
                <input type="hidden" id="ad-audio-data" value="${esc(viewAd.audio || "")}">
                <input type="hidden" id="ad-audio-name" value="${esc(viewAd.audioName || "")}">
                <div class="ts-ad-upload-preview mt8" id="ad-audio-preview">${tsAdPreviewHtml(viewAd, "audio")}</div>
                <button class="btn xs ghost mt6" type="button" data-ad-media-clear="audio">${icon("x")}Remove audio</button>
              </div>
            </div>
            <div class="ts-ad-ab-box mt12" id="ad-ab-box">
              <label class="ts-gift-tick" for="ad-ab-enable"><input type="checkbox" id="ad-ab-enable"${ab.enabled ? " checked" : ""}> <b>Run an A/B test</b></label>
              <div class="tiny dim mt4">Test two headlines, or two pictures, or two videos. The dashboard compares views, clicks and button presses for variant A and variant B.</div>
              <div class="mt10" id="ad-ab-fields"${ab.enabled ? "" : " hidden"}>
                ${field({ label: "Headline B", id: "ad-headline-b", value: ab.headlineB || "", placeholder: "Second headline for the test", required: false, attrs: 'maxlength="80"' })}
                <div class="ts-ad-uploads mt8">${abMediaHtml("Picture B", "ad-picture-b")}${abMediaHtml("Video B", "ad-video-b")}</div>
              </div>
            </div>
          </section>
          <section class="ts-ad-step-panel" data-step-panel="pages"${currentStep !== "pages" ? " hidden" : ""}>
            <div class="ts-ad-step-head"><div class="tiny dim">Step 4 of 5</div><h3>Pages and schedule</h3><p class="small muted">Pick where the ad runs, the start and end dates, and quiet hours.</p></div>
            <div class="ts-ad-pages-box mt8">
              <div class="field"><span>Pages where your ad runs (up to 5)</span></div>
              <div class="ts-ad-pages-grid">${pageChecks}</div>
              <div class="tiny dim mt4">Choose up to five pages. Your ad runs on the Tiger Striped Store and the other pages you tick for the term.</div>
            </div>
            <div class="ts-ad-pages-box mt10">
              <div class="field"><span>Placement formats to show in previews</span></div>
              <div class="ts-ad-pages-grid">${formatChecks}</div>
              <div class="tiny dim mt4">Preview each format: feed, story, short video, search result, store banner and email footer.</div>
            </div>
            <div class="ts-ad-pages-box mt10">
              <div class="field"><span>Schedule and quiet hours</span></div>
              <div class="grid g4">
                ${field({ label: "Start date", id: "ad-start-date", type: "date", value: schedule.startDate })}
                ${field({ label: "End date", id: "ad-end-date", type: "date", value: schedule.endDate })}
                ${field({ label: "Quiet hours start", id: "ad-quiet-start", type: "time", value: schedule.quietStart })}
                ${field({ label: "Quiet hours end", id: "ad-quiet-end", type: "time", value: schedule.quietEnd })}
              </div>
              <div class="tiny dim mt4">The end date cannot be later than your 365-day term. Quiet hours are saved with the campaign for your ad schedule.</div>
            </div>
            ${tsAdCalendarHtml(schedule)}
          </section>
          <section class="ts-ad-step-panel" data-step-panel="review"${currentStep !== "review" ? " hidden" : ""}>
            <div class="ts-ad-step-head"><div class="tiny dim">Step 5 of 5</div><h3>Review</h3><p class="small muted">Check the campaign, then save a draft, send it for office review, or publish it.</p></div>
            ${tsAdReviewSummaryHtml(viewAd, tier)}
            <div class="ts-ad-review-actions">
              <button class="btn ghost" type="button" data-action="advertising-ad-save-draft" id="ad-save-draft-btn">${icon("file")}Save draft</button>
              <button class="btn ghost" type="button" data-action="advertising-ad-submit-review" id="ad-submit-review-btn">${icon("send")}Send for office review</button>
              <button class="btn primary" type="submit" id="ad-save-btn">${icon("shield")}Send for approval</button>
            </div>
            <div class="tiny dim mt8">Publish puts an approved ad live on your pages when your paid term is active. Save draft and Send for office review keep the ad hidden until the office approves it.</div>
          </section>
          ${navBtns}
        </form>
      </div>`;
      previewHtml = existing ? `<div class="card mt18 ts-ad-preview-card" id="advertising-preview" data-ad-id="${esc(existing.id)}" data-ad-pages="${esc((existing.pages || []).join(","))}" data-ad-font="${esc(existing.font)}" data-preview-tab="${esc(tsAdUi.previewTab)}">
        <div class="card-head"><h3>${icon("eye")}Platform preview</h3><div class="right flex gap8 wrap">${existing.active === false ? badge("Paused", "warn") : badge(`Live on ${(existing.pages || []).length} page${(existing.pages || []).length === 1 ? "" : "s"}`, "ok")}${badge(existing.expiresAt ? `Runs until ${esc(tsAdDate(existing.expiresAt))}` : "365-day term", "viking")}</div></div>
        <div class="small muted">Switch between platforms or see all four together. Each preview uses the same picture, video, words and button.</div>
        <div class="ts-ad-tabs" role="tablist" aria-label="Platform preview">${[["combined", "Combined"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["amazon", "Amazon"]].map(([id, label]) => `<button class="ts-ad-tab${tsAdUi.previewTab === id ? " active" : ""}" type="button" role="tab" aria-selected="${tsAdUi.previewTab === id}" data-action="ad-preview-tab" data-id="${id}">${label}</button>`).join("")}</div>
        ${tsAdUi.previewTab === "combined"
          ? `<div class="ts-ad-platforms">${[["facebook", "Facebook", "Feed post"], ["instagram", "Instagram", "Feed post"], ["tiktok", "TikTok", "For You video"], ["amazon", "Amazon", "Sponsored product"]].map(([id, label, sub]) => `<div class="ts-ad-platform" data-platform="${id}"><div class="ts-ad-platform-tag"><span class="ts-ad-platform-dot ts-ad-dot-${id}"></span><b>${label}</b><span>${sub}</span></div>${tigerStoreAdCardHtml(existing, "preview", { platform: id })}</div>`).join("")}</div>`
          : `<div class="ts-ad-platforms is-single">${(() => { const meta = [["facebook", "Facebook", "Feed post"], ["instagram", "Instagram", "Feed post"], ["tiktok", "TikTok", "For You video"], ["amazon", "Amazon", "Sponsored product"]].find((x) => x[0] === tsAdUi.previewTab) || ["facebook", "Facebook", "Feed post"]; return `<div class="ts-ad-platform" data-platform="${meta[0]}"><div class="ts-ad-platform-tag"><span class="ts-ad-platform-dot ts-ad-dot-${meta[0]}"></span><b>${meta[1]}</b><span>${meta[2]} · full size</span></div>${tigerStoreAdCardHtml(existing, "preview", { platform: meta[0] })}</div>`; })()}</div>`}
      </div>` : `<div class="card mt18" id="advertising-preview-note"><div class="small muted">No advertisement saved yet. Fill in the guided builder and press <b>Publish advertisement</b>, <b>Send for office review</b> or <b>Save draft</b> to see it here.</div></div>`;
      placementPreviewHtml = existing ? `<div class="card mt18 ts-ad-placement-previews" id="advertising-placement-previews" data-placement="${esc(tsAdUi.placement)}">
        <div class="card-head"><h3>${icon("eye")}More placements</h3><div class="right flex gap8 wrap">${badge("6 formats", "tiger")}</div></div>
        <div class="small muted">See the same campaign as it fits each placement.</div>
        <div class="ts-ad-tabs" role="tablist" aria-label="Placement previews">${TS_AD_FORMATS.map((f) => `<button class="ts-ad-tab${tsAdUi.placement === f.id ? " active" : ""}" type="button" role="tab" aria-selected="${tsAdUi.placement === f.id}" data-action="ad-placement-tab" data-id="${f.id}">${esc(f.label)}</button>`).join("")}</div>
        <div class="ts-ad-placement-stage">${(TS_AD_FORMATS.some((f) => f.id === tsAdUi.placement) ? tsAdPlacementPreviewHtml(existing, tsAdUi.placement) : tsAdPlacementPreviewHtml(existing, "feed"))}</div>
      </div>` : "";
      helpHtml = tsAdHelpHtml(viewAd);
    }
    let adminAdsHtml = "";
    if (role === "admin" || role === "sales") {
      const allPays = (tigerStoreData(get()).adPayments || []).filter((p) => p && Number(p.amount) > 0);
      const adTotal = round2(allPays.reduce((n, p) => n + (Number(p.amount) || 0), 0));
      const adBase = round2(allPays.reduce((n, p) => n + (Number(p.monthly != null ? p.monthly : Number(p.amount) - (Number(p.gst) || 0)) || 0), 0));
      const adGst = round2(allPays.reduce((n, p) => n + (Number(p.gst) || 0), 0));
      adminAdsHtml += `<div class="card mt18" id="advertising-books" data-ad-total="${adTotal}" data-ad-base="${adBase}" data-ad-gst="${adGst}">
        <div class="card-head"><h3>${icon("bill")}Advertising money in the books</h3><div class="right flex gap8 wrap">${badge(`${money(adTotal)} collected`, "ok")}<a class="btn xs primary" href="#/accounting/store" id="ad-open-books">${icon("bill")}Open store &amp; ads books</a></div></div>
        <div class="grid g3">
          <div><div class="tiny dim">Partner advertising revenue</div><b>${money(adBase)}</b></div>
          <div><div class="tiny dim">GST payable</div><b>${money(adGst)}</b></div>
          <div><div class="tiny dim">Cash in the bank</div><b>${money(adTotal)}</b></div>
        </div>
        <div class="small muted mt10">Each paid partner tier posts ${money(TS_AD_TIER_PRICE)} to partner advertising revenue, ${money(Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE))} to GST payable and ${money(TS_AD_TIER_PRICE + Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE))} to operating cash. These are the same figures on the Store &amp; ads books tab.</div>
      </div>`;
    }
    if ((role === "admin" || role === "sales") && activeAds.length) {
      adminAdsHtml += `<div class="card mt18" id="advertising-live-ads" data-ad-count="${activeAds.length}">
        <div class="card-head"><h3>${icon("eye")}Live partner advertisements</h3><div class="right">${badge(`${activeAds.length} live`, "viking")}</div></div>
        <div class="small muted">Partners build and pay for their own ads. These are live now.</div>
        <div class="mt10">${activeAds.map((a) => tigerStoreAdCardHtml(a, "admin")).join("")}</div>
      </div>`;
    }
    const approvalsHtml = tsAdApprovalsHtml(s2);
    const phoneBarHtml = tsAdPhoneBarHtml(s2, existing, liveNow, c, tier);
    const adKind = isCustomer ? "Business advertising" : "Partner advertising";
    return {
      title: "Tiger Striped Advertising",
      eyebrow: adKind,
      html: `<div class="ts-advertising${phoneBarHtml ? " has-phone-bar" : ""}">
        <div class="page-head">
          <div>
            <div class="flex wrap gap8 mb6">${badge(adKind, "tiger")}${badge(`${money(TS_AD_TIER_PRICE)} / year tier`, "viking")}${badge("5 pages · 365 days", "tiger")}</div>
            <h1>Tiger Striped Advertising</h1>
            <div class="lede">Put your business in front of Tiger Striped customers. ${isCustomer ? "Business owners" : "Partners"} in the ${money(TS_AD_TIER_PRICE)} a year tier choose and pay for the 365-day term, then build a campaign step by step, preview it on five platforms and six placements, schedule it, test two versions, and send it for office review. It runs on five pages for 365 days a year, including the marketing space on the Tiger Striped Store.</div>
          </div>
          <div class="actions"><a class="btn ghost" href="#/tiger-store">${icon("card")}Open the store</a></div>
        </div>
        ${tierHtml}
        ${renewalHtml}
        ${dashboardHtml}
        ${resultsHtml}
        ${approvalFlowHtml}
        ${builderHtml}
        ${previewHtml}
        ${placementPreviewHtml}
        ${billingHtml}
        ${helpHtml}
        ${approvalsHtml}
        ${adminAdsHtml}
        ${tsAdGovernanceHtml(s2)}
        ${phoneBarHtml}
      </div>`
    };
  };
  var tsAdTierModal = (c, isCustomer = false) => {
    const total = TS_AD_TIER_PRICE + Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE);
    const business = tsAdBusinessName(c);
    openModal({
      title: `Choose the ${money(TS_AD_TIER_PRICE)} advertising tier`,
      subtitle: isCustomer ? "Business advertising · 5 pages · 365 days" : "Main Partner advertising · 5 pages · 365 days",
      action: "advertising-tier-pay",
      submitLabel: `Pay ${money(total)} and activate`,
      body: `<div class="note">${icon("star")} <b>${esc(business)}</b> is choosing the ${money(TS_AD_TIER_PRICE)} a year ${isCustomer ? "business advertising" : "Main Partner advertising"} tier for a 365-day term. You get one advertisement on five Tiger Striped pages for 365 days.</div>
        ${isCustomer ? field({ label: "Business name", id: "ad-business-name", value: c.businessName || c.name || "", placeholder: "The business name shown on your ad", required: true, attrs: 'maxlength="80"' }) : ""}
        ${field({ label: "How to pay", id: "ad-pay-method", type: "select", options: [{ value: "card", label: isCustomer ? "Card via Stripe" : "Card via Stripe (Stripe check)" }, { value: "etransfer", label: "e-Transfer" }] })}
        <div class="mt10">
          ${kv("Annual tier", `${money(TS_AD_TIER_PRICE)} + 5% GST`)}
          ${kv("Due today", money(total))}
          ${kv("Advertising term", "365 days · up to 5 pages")}
          ${kv("Tiger Premium advertiser", typeof premiumIsActive === "function" && premiumIsActive(get(), c.email || "") ? "Priority review · Premium badge · first placement" : "Priority review, badge and first placement with Tiger Premium")}
        </div>
        ${tsAdStripeNoteHtml("ad-pay-stripe-check")}
        <div class="tiny dim mt8">Card payments open Stripe Checkout and turn the tier on only after the server checks the paid Stripe session. e-Transfer records the payment as before. The advertising space runs for 365 days on five pages.</div>`
    });
    tsAdStripeCheck(true);
  };
  var tsAdSetMedia = (kind, data, name) => {
    const dataEl = document.getElementById(`ad-${kind}-data`);
    const oldData = dataEl?.value || "";
    const posterKind = kind === "video" ? "video" : kind === "video-b" ? "video-b" : "";
    if (posterKind && oldData !== (data || "")) {
      const r = tsAdPosterRefs(posterKind);
      const pData = document.getElementById(`${r.prefix}-data`);
      if (pData) pData.value = "";
      const pAt = document.getElementById(`${r.prefix}-at`);
      if (pAt) pAt.value = "";
    }
    if (dataEl) dataEl.value = data || "";
    const nameEl = document.getElementById(`ad-${kind}-name`);
    if (nameEl) nameEl.value = name || "";
    const prev = document.getElementById(`ad-${kind}-preview`);
    if (prev) {
      const poster = posterKind ? document.getElementById(`${tsAdPosterRefs(posterKind).prefix}-data`)?.value || "" : "";
      prev.innerHTML = tsAdPreviewHtml({ image: kind === "picture" || kind === "picture-b" ? data : "", video: kind === "video" || kind === "video-b" ? data : "", videoPoster: poster, audio: kind === "audio" ? data : "" }, kind.includes("video") ? "video" : kind === "audio" ? "audio" : "picture");
    }
    if (posterKind) tsAdPaintPosterPreview(posterKind);
    if (kind === "picture") tsAdPaintPosterPreview("video");
    if (kind === "picture-b") tsAdPaintPosterPreview("video-b");
    if (document.getElementById("ts-ad-form")) tsAdCaptureForm();
  };
  var tsAdApplyTierPayment = (s2, c, opts = {}) => {
    const isCustomer = s2.role === "customer" || c.advertiserKind === "customer";
    const businessName = String(opts.businessName || tsAdBusinessName(c)).trim().slice(0, 80);
    const method = ["card", "etransfer"].includes(opts.method) ? opts.method : "card";
    const paidMs = opts.paidAt ? new Date(opts.paidAt).getTime() : Date.now();
    const paidAt = new Date(Number.isFinite(paidMs) ? paidMs : Date.now()).toISOString();
    const expMs = opts.expiresAt ? new Date(opts.expiresAt).getTime() : new Date(paidAt).getTime() + TS_AD_TIER_DAYS * 864e5;
    const expiresAt = new Date(Number.isFinite(expMs) ? expMs : new Date(paidAt).getTime() + TS_AD_TIER_DAYS * 864e5).toISOString();
    const gst = Math.round(TS_AD_TIER_PRICE * TS_AD_GST_RATE);
    const total = TS_AD_TIER_PRICE + gst;
    const payment = { id: opts.paymentId || uid("ADPAY"), at: paidAt, contractorId: c.id, business: businessName, amount: total, monthly: TS_AD_TIER_PRICE, gst, method, periodDays: TS_AD_TIER_DAYS, expiresAt };
    if (opts.stripeSessionId) {
      payment.processor = "stripe";
      payment.stripeSessionId = String(opts.stripeSessionId);
      if (opts.stripePaymentId) payment.stripePaymentId = String(opts.stripePaymentId);
    }
    c.adTier = { active: true, monthly: TS_AD_TIER_PRICE, gst, total, paidAt, expiresAt, periodDays: TS_AD_TIER_DAYS, pagesLimit: 5, method, paymentId: payment.id, ...(opts.stripeSessionId ? { processor: "stripe", stripeSessionId: String(opts.stripeSessionId) } : {}) };
    if (isCustomer) {
      c.advertiserKind = "customer";
      c.businessName = businessName;
    } else {
      const prior = c.mainPartner && typeof c.mainPartner === "object" ? c.mainPartner : {};
      c.mainPartner = {
        ...prior,
        active: true,
        trade: prior.trade || c.trade || "roofing",
        headline: prior.headline || `${businessName} · Tiger Striped partner`,
        story: prior.story || "",
        serviceArea: prior.serviceArea || `${c.city || "Alberta"} and surrounding area`,
        specialties: Array.isArray(prior.specialties) ? prior.specialties : [],
        appointedAt: prior.appointedAt || paidAt,
        appointedBy: prior.appointedBy || `${businessName} (advertising tier)`,
        updatedAt: paidAt,
        revokedAt: null
      };
    }
    const data = tigerStoreData(s2);
    if (!Array.isArray(data.adPayments)) data.adPayments = [];
    const duplicate = opts.stripeSessionId && data.adPayments.some((p) => p && String(p.stripeSessionId || "") === String(opts.stripeSessionId));
    if (!duplicate) {
      data.adPayments.push(payment);
      if (typeof creditCompanyFunds === "function") creditCompanyFunds(total, `Advertising tier · ${payment.business} · 365 days`, { kind: "ad-charge", base: TS_AD_TIER_PRICE, gst });
    }
    const ad = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.contractorId) === String(c.id));
    if (ad) ad.expiresAt = expiresAt;
    if (!isCustomer && typeof syncSubscriptionTotals === "function") syncSubscriptionTotals(s2);
          addAudit({ action: "Advertising tier paid", subject: c.id, outcome: `${payment.business} · ${money(TS_AD_TIER_PRICE)} a year + GST · 5 pages · 365 days · ${method}${opts.stripeSessionId ? " · Stripe verified" : ""}` });
    if (!opts.silent) addAlert({ tone: "viking", title: "Advertising tier active", body: `${payment.business} paid for the ${money(TS_AD_TIER_PRICE)} a year advertising tier. Ad space on 5 pages for 365 days.`, icon: "star", link: "#/advertising" });
    save();
    if (typeof reconcile === "function") reconcile();
    return payment;
  };
  var tsAdStripeReturnBusy = false;
  var tsAdSettleStripeReturn = async () => {
    if (tsAdStripeReturnBusy || typeof location === "undefined") return;
    const rawHash = String(location.hash || "");
    const qAt = rawHash.indexOf("?");
    if (qAt < 0) return;
    const route = rawHash.slice(0, qAt);
    if (route !== "#/advertising") return;
    const params = new URLSearchParams(rawHash.slice(qAt + 1));
    const outcome = params.get("adtier");
    if (!outcome) return;
    if (outcome === "cancel") {
      try { history.replaceState(null, "", "#/advertising"); } catch (err) {}
      toast("Card payment cancelled", "No tier was turned on. You can choose card or e-Transfer again.", "info");
      return;
    }
    if (outcome !== "paid") return;
    const sessionId = String(params.get("session_id") || "").trim();
    if (!sessionId) return;
    const s2 = get();
    if (!tsAdIsAdvertiser(s2)) {
      toast("Sign in to finish the Stripe check", "Sign in to the advertising account that paid, then open Advertising again.", "warn");
      return;
    }
    const c = tsAdCurrentAccount(s2);
    if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
    tsAdStripeReturnBusy = true;
    try {
      const res = await fetch("/api/ads/tier/verify", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId, contractorId: c.id })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok || !out.verified || !out.session) {
        toast("Stripe check failed", out.error || "Stripe could not confirm this card payment. The tier is still off.", "warn");
        return;
      }
      const sess = out.session;
      const data = tigerStoreData(s2);
      const existingPay = (Array.isArray(data.adPayments) ? data.adPayments : []).find((p) => p && String(p.stripeSessionId || "") === String(sess.id || ""));
      if (!existingPay) {
        tsAdApplyTierPayment(s2, c, {
          businessName: sess.businessName || (c.advertiserKind === "customer" ? c.businessName : tsAdBusinessName(c)),
          method: "card",
          paidAt: sess.paidAt,
          expiresAt: sess.expiresAt,
          paymentId: sess.paymentId,
          stripeSessionId: sess.id,
          stripePaymentId: sess.paymentIntent
        });
      }
      try { history.replaceState(null, "", "#/advertising"); } catch (err) {}
      tsAdUi.step = "goal";
      tsAdDraft = null;
      toast("Stripe payment verified", "Card payment checked with Stripe · ad space on 5 pages for 365 days.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) {
      toast("Stripe check failed", "The card payment could not be checked. Check your connection and open Advertising again.", "warn");
    } finally {
      tsAdStripeReturnBusy = false;
    }
  };
  var handlersAdvertising = {
    "advertising-poster-open": (kind, el) => {
      const k = String(kind || el?.dataset?.posterKind || "video") === "video-b" ? "video-b" : "video";
      const r = tsAdPosterRefs(k);
      const src = document.getElementById(r.videoId)?.value || "";
      if (!src) return toast("Add a video first", "Upload a video, then pick a frame as its poster.", "warn");
      openModal({
        title: "Pick a video poster",
        subtitle: "Choose the frame shown before the video plays.",
        action: "advertising-poster-apply",
        submitLabel: "Use selected frame",
        body: `<input type="hidden" id="ad-poster-kind" value="${k}"><div class="note">${icon("camera")} Frames are read from your uploaded video. Pick the one you want as the poster. Your uploaded picture is used if you do not pick a frame.</div><div class="ts-ad-poster-grid" id="ad-poster-grid" data-count="0"><div class="small muted">Reading frames from your video…</div></div><div class="tiny dim mt8" id="ad-poster-status">Reading frames…</div>`
      });
      setTimeout(() => tsAdRenderPosterFrames(k), 0);
    },
    "advertising-poster-apply": () => {
      const kind = String(val("ad-poster-kind") || "video") === "video-b" ? "video-b" : "video";
      const picked = document.querySelector('#ad-poster-grid input[name="ad-poster-frame"]:checked');
      if (!picked) return toast("Pick a frame", "Choose one frame from the video first.", "warn");
      const data = tsAdMediaValid(picked.value, ["image"], 2500000);
      if (!data) return toast("Frame not used", "Pick another frame from the video.", "warn");
      tsAdSetPoster(kind, data, Number(picked.dataset.at) || 0);
      closeModal();
      toast("Video poster set", "The picked frame shows before your video plays.", "ok");
    },
    "advertising-tier-choose": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to choose and pay for the advertising tier.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      if (tigerStoreAdTier(c).active) return toast("Tier already active", `${tsAdBusinessName(c)} already has the advertising tier.`, "info");
      tsAdTierModal(c, s2.role === "customer");
    },
    "advertising-tier-pay": async () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to choose and pay for the advertising tier.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const isCustomer = s2.role === "customer";
      const businessName = isCustomer ? String(val("ad-business-name") || "").trim().slice(0, 80) : tsAdBusinessName(c);
      if (isCustomer && businessName.length < 2) return toast("Business name needed", "Enter the business name shown on your ad.", "warn");
      const methodRaw = String(val("ad-pay-method") || "card");
      const method = ["card", "etransfer"].includes(methodRaw) ? methodRaw : "card";
      if (method === "card") {
        const submitBtn = document.querySelector('#modal-root .modal button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const stripe = await tsAdStripeCheck(true);
          if (!stripe.configured) {
            toast("Stripe check failed", "Stripe is not connected. Card payment is blocked; choose e-Transfer to pay for the tier.", "warn");
            return;
          }
          const res = await fetch("/api/ads/tier/start", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ contractorId: c.id, businessName, advertiserKind: isCustomer ? "customer" : "partner" })
          });
          const out = await res.json().catch(() => ({}));
          if (!res.ok || !out.ok || !out.url || !/^https:\/\//i.test(String(out.url))) {
            toast("Stripe check failed", out.error || "Stripe could not start the card payment. The tier is still off.", "warn");
            return;
          }
          window.location.assign(out.url);
        } catch (err) {
          toast("Stripe check failed", "The card payment could not start. The tier is still off.", "warn");
        } finally {
          if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
        }
        return;
      }
      const submitBtn = document.querySelector('#modal-root .modal button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const res = await fetch("/api/ads/tier/etransfer", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ contractorId: c.id, businessName, advertiserKind: isCustomer ? "customer" : "partner" })
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !out.ok || !out.session) {
          toast("Payment not recorded", out.error || "The e-Transfer payment could not be recorded. The tier is still off.", "warn");
          return;
        }
        const sess = out.session;
        tsAdApplyTierPayment(s2, c, { businessName: sess.businessName || businessName, method: "etransfer", paidAt: sess.paidAt, expiresAt: sess.expiresAt, paymentId: sess.paymentId });
      } catch (err) {
        toast("Payment not recorded", "The e-Transfer payment could not be recorded. Check your connection and try again.", "warn");
        return;
      } finally {
        if (submitBtn && submitBtn.isConnected) submitBtn.disabled = false;
      }
      closeModal();
      tsAdUi.step = "goal";
      tsAdDraft = null;
      toast("Advertising tier active", `${money(TS_AD_TIER_PRICE)} for the 365-day term paid · ad space on 5 pages for 365 days.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-step": (id) => {
      tsAdCaptureForm();
      if (TS_AD_STEPS.some((st) => st.id === id)) tsAdUi.step = id;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-step-move": (id) => {
      tsAdCaptureForm();
      const at = Math.max(0, TS_AD_STEPS.findIndex((st) => st.id === tsAdUi.step));
      const next = id === "next" ? Math.min(TS_AD_STEPS.length - 1, at + 1) : Math.max(0, at - 1);
      tsAdUi.step = TS_AD_STEPS[next].id;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "ad-preview-tab": (id) => {
      tsAdCaptureForm();
      if (["combined", "facebook", "instagram", "tiktok", "amazon"].includes(id)) tsAdUi.previewTab = id;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "ad-placement-tab": (id) => {
      tsAdCaptureForm();
      if (TS_AD_FORMATS.some((f) => f.id === id)) tsAdUi.placement = id;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-ad-save": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to send your advertisement for approval.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const tier = tigerStoreAdTier(c);
      if (!tier.active) return toast("Advertising tier needed", "Choose and pay for the $2,500 a year advertising tier first.", "warn");
      const f = tsAdReadForm();
      if (!f.headline || !f.text) return toast("Write your ad first", "Add a headline and ad text before sending it for approval.", "warn");
      if (!f.pages.length) return toast("Pick at least one page", "Tick one or more of the five pages where your ad should run.", "warn");
      if (tsAdCopyUnsafe([f.headline, f.text, f.cta, f.abTest?.headlineB, f.goal?.offer, f.audience?.area].join("\n"))) {
        return toast("Remove code from the ad", "Ad words cannot contain HTML tags, scripts or event code. Remove it, then send the ad for approval.", "warn");
      }
      const now = new Date().toISOString();
      const built = tsAdWriteAd(s2, c, tier, f, {
        status: "in review",
        active: false,
        submittedAt: now,
        approvedAt: "",
        approvedBy: "",
        rejectedAt: "",
        rejectionReason: "",
        reviewComment: "Waiting for the Tiger Striped office to review this campaign.",
        auditAction: "Advertising sent for approval",
        alert: { tone: "tiger", title: "Ad campaign waiting for approval", body: `${tsAdBusinessName(c)} sent "${f.headline}" for office approval.`, icon: "shield", link: "#/advertising" }
      });
      toast("Sent for approval", `Version ${built.version} is with the Tiger Striped office. It stays hidden until the office approves it.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-ad-save-draft": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to save a draft.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const tier = tigerStoreAdTier(c);
      if (!tier.active) return toast("Advertising tier needed", "Choose and pay for the $2,500 a year advertising tier first.", "warn");
      const f = tsAdReadForm();
      const built = tsAdWriteAd(s2, c, tier, f, {
        status: "draft",
        active: false,
        rejectionReason: "",
        reviewComment: "",
        auditAction: "Advertising draft saved"
      });
      toast("Draft saved", `Draft version ${built.version} is hidden from your pages. Send it for office approval when it is ready.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-ad-submit-review": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to send an ad for approval.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const tier = tigerStoreAdTier(c);
      if (!tier.active) return toast("Advertising tier needed", "Choose and pay for the $2,500 a year advertising tier first.", "warn");
      const f = tsAdReadForm();
      if (!f.headline || !f.text) return toast("Write your ad first", "Add a headline and ad text before sending it for approval.", "warn");
      if (!f.pages.length) return toast("Pick at least one page", "Tick one or more of the five pages where your ad should run.", "warn");
      if (tsAdCopyUnsafe([f.headline, f.text, f.cta, f.abTest?.headlineB, f.goal?.offer, f.audience?.area].join("\n"))) {
        return toast("Remove code from the ad", "Ad words cannot contain HTML tags, scripts or event code. Remove it, then send the ad for approval.", "warn");
      }
      const now = new Date().toISOString();
      const built = tsAdWriteAd(s2, c, tier, f, {
        status: "in review",
        active: false,
        submittedAt: now,
        approvedAt: "",
        approvedBy: "",
        rejectedAt: "",
        rejectionReason: "",
        reviewComment: "Waiting for the Tiger Striped office to review this campaign.",
        auditAction: "Advertising sent for approval",
        alert: { tone: "tiger", title: "Ad campaign waiting for approval", body: `${tsAdBusinessName(c)} sent "${f.headline}" for office approval.`, icon: "shield", link: "#/advertising" }
      });
      toast("Sent for approval", `Version ${built.version} is with the Tiger Striped office. It stays hidden until the office approves it.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-review-approve": (id) => {
      const s2 = get();
      if (!(s2.role === "admin" || s2.role === "sales")) return toast("Office only", "Only the office can approve a campaign.", "warn");
      const data = tigerStoreData(s2);
      const ad = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.id) === String(id));
      if (!ad) return toast("Campaign not found", "That campaign is no longer on file.", "warn");
      if (ad.status !== "in review") return toast("Not waiting for approval", "Only a campaign sent for office approval can be approved.", "warn");
      const contractor = tsAdAccountById(s2, ad.contractorId);
      const tier = tigerStoreAdTier(contractor);
      const checks = tsAdSecurityChecks(ad, tier, contractor);
      const failed = checks.filter((c) => !c.ok);
      if (failed.length) {
        addAudit({ action: "Advertising approval blocked", subject: ad.contractorId || ad.id, outcome: `${ad.business || "Partner"} · "${ad.headline || ""}" · ${failed[0].label}: ${failed[0].detail}` });
        save();
        return toast("Security check failed", `${failed[0].label}: ${failed[0].detail}`, "warn");
      }
      const now = new Date().toISOString();
      ad.status = "approved";
      ad.active = true;
      ad.approvedAt = now;
      ad.approvedBy = tigerStoreMe(s2).email || s2.ownerEmail || "Office";
      ad.rejectionReason = "";
      ad.rejectedAt = "";
      ad.reviewComment = "Approved by the Tiger Striped office.";
      ad.updatedAt = now;
      if (!Array.isArray(ad.history)) ad.history = [];
      const histVersion = Number(ad.version) || 1;
      const lastHist = ad.history[ad.history.length - 1];
      if (lastHist && Number(lastHist.version) === histVersion) lastHist.status = "Active";
      addAudit({ action: "Advertising approved", subject: ad.contractorId || ad.id, outcome: `${ad.business || "Partner"} · "${ad.headline || ""}" · v${histVersion} approved by ${ad.approvedBy}` });
      if (typeof addAlert === "function") addAlert({ tone: "ok", title: "Advertisement approved", body: `${ad.business || "Partner"} · "${ad.headline || ""}" is approved and live.`, icon: "check", link: "#/advertising" });
      save();
      toast("Campaign approved", `"${ad.headline || "Campaign"}" is now live on ${(ad.pages || []).length} page${(ad.pages || []).length === 1 ? "" : "s"}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-review-reject": (id) => {
      const s2 = get();
      if (!(s2.role === "admin" || s2.role === "sales")) return toast("Office only", "Only the office can reject a campaign.", "warn");
      const data = tigerStoreData(s2);
      const ad = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.id) === String(id));
      if (!ad) return toast("Campaign not found", "That campaign is no longer on file.", "warn");
      if (ad.status !== "in review") return toast("Not waiting for approval", "Only a campaign sent for office approval can be rejected.", "warn");
      openModal({
        title: "Reject advertisement with a reason",
        subtitle: `${ad.business || "Partner"} · ${ad.headline || "Campaign"}`,
        action: "advertising-review-reject-save",
        submitLabel: "Reject campaign",
        body: `<input type="hidden" id="ad-review-ad-id" value="${esc(ad.id)}"><div class="note">${icon("alert")} The partner sees this reason on their campaign dashboard and can change the ad, then send it back for approval.</div>${field({ label: "Reason for the partner", id: "ad-review-reason", type: "textarea", rows: 4, value: "", placeholder: "For example: the headline makes a claim we cannot prove.", required: true, attrs: 'maxlength="500"' })}`
      });
    },
    "advertising-review-reject-save": () => {
      const s2 = get();
      if (!(s2.role === "admin" || s2.role === "sales")) return toast("Office only", "Only the office can reject a campaign.", "warn");
      const id = String(val("ad-review-ad-id") || "");
      const reason = String(val("ad-review-reason") || "").trim().slice(0, 500);
      if (!reason) return toast("Write a reason", "Tell the partner why the campaign needs changes.", "warn");
      const data = tigerStoreData(s2);
      const ad = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.id) === String(id));
      if (!ad) return toast("Campaign not found", "That campaign is no longer on file.", "warn");
      if (ad.status !== "in review") return toast("Not waiting for approval", "Only a campaign sent for office approval can be rejected.", "warn");
      const now = new Date().toISOString();
      ad.status = "rejected";
      ad.active = false;
      ad.approvedAt = "";
      ad.approvedBy = "";
      ad.rejectedAt = now;
      ad.rejectionReason = reason;
      ad.reviewComment = reason;
      ad.updatedAt = now;
      if (!Array.isArray(ad.history)) ad.history = [];
      const lastHist = ad.history[ad.history.length - 1];
      if (lastHist && Number(lastHist.version) === (Number(ad.version) || 1)) lastHist.status = "Rejected";
      addAudit({ action: "Advertising rejected", subject: ad.contractorId || ad.id, outcome: `${ad.business || "Partner"} · "${ad.headline || ""}" · ${reason}` });
      save();
      closeModal();
      toast("Campaign rejected", "The partner will see your reason on their dashboard.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-ad-restore": (id, el) => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to restore a version.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const tier = tigerStoreAdTier(c);
      if (!tier.active) return toast("Advertising tier needed", "Choose and pay for the $2,500 a year advertising tier first.", "warn");
      const version = Number(el?.dataset?.version || 0);
      const data = tigerStoreData(s2);
      const ad = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.contractorId) === String(c.id));
      if (!ad) return toast("No advertisement saved", "There is no campaign to restore yet.", "info");
      if (ad.status === "in review") return toast("Waiting for office review", "Wait for the office decision before restoring an old version.", "warn");
      const hist = Array.isArray(ad.history) ? ad.history : [];
      const entry = hist.find((h) => Number(h.version) === version);
      const snap = entry && entry.snapshot;
      if (!snap) return toast("Version not found", "That old version has no saved snapshot to restore.", "warn");
      const now = new Date().toISOString();
      const updatedBy = tigerStoreMe(s2).email || c.email || "";
      const nextVersion = (Number(ad.version) || 1) + 1;
      const allowedPages = TS_AD_PAGES.map((p) => p.id);
      const allowedFormats = TS_AD_FORMATS.map((f) => f.id);
      const snapPages = (Array.isArray(snap.pages) ? snap.pages : []).filter((p, i, arr) => allowedPages.includes(p) && arr.indexOf(p) === i).slice(0, 5);
      const snapFormats = (Array.isArray(snap.formats) ? snap.formats : []).filter((f, i, arr) => allowedFormats.includes(f) && arr.indexOf(f) === i);
      const dateOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
      const timeOk = (v) => /^\d{2}:\d{2}$/.test(String(v || ""));
      const restored = {
        headline: String(snap.headline || ad.headline || "").slice(0, 80),
        text: String(snap.text || "").slice(0, 600),
        cta: String(snap.cta || ad.cta || "Visit our partner page").slice(0, 40),
        font: tsAdFont(snap.font).id,
        bg: tsAdColor(snap.bg, TS_AD_DEFAULT_COLORS.bg),
        ink: tsAdColor(snap.ink, TS_AD_DEFAULT_COLORS.ink),
        accent: tsAdColor(snap.accent, TS_AD_DEFAULT_COLORS.accent),
        pages: snapPages.length ? snapPages : (Array.isArray(ad.pages) ? ad.pages.filter((p) => allowedPages.includes(p)).slice(0, 5) : []),
        goal: {
          objective: TS_AD_OBJECTIVES.includes(snap.goal?.objective) ? snap.goal.objective : (ad.goal?.objective || "More leads"),
          offer: String(snap.goal?.offer ?? ad.goal?.offer ?? "").slice(0, 160)
        },
        audience: {
          group: TS_AD_AUDIENCES.includes(snap.audience?.group) ? snap.audience.group : (ad.audience?.group || "Homeowners"),
          area: String(snap.audience?.area ?? ad.audience?.area ?? "").slice(0, 120)
        },
        schedule: {
          startDate: dateOk(snap.schedule?.startDate) ? snap.schedule.startDate : (ad.schedule?.startDate || todayISO()),
          endDate: dateOk(snap.schedule?.endDate) ? snap.schedule.endDate : (ad.schedule?.endDate || addDays(todayISO(), TS_AD_TIER_DAYS)),
          quietStart: timeOk(snap.schedule?.quietStart) ? snap.schedule.quietStart : (ad.schedule?.quietStart || "22:00"),
          quietEnd: timeOk(snap.schedule?.quietEnd) ? snap.schedule.quietEnd : (ad.schedule?.quietEnd || "06:00")
        },
        formats: snapFormats.length ? snapFormats : (Array.isArray(ad.formats) ? ad.formats.filter((f) => allowedFormats.includes(f)) : allowedFormats),
        abTest: { ...(ad.abTest || {}), enabled: snap.abTest?.enabled === true, headlineB: String(snap.abTest?.headlineB || "").slice(0, 80) }
      };
      if (!restored.pages.length) restored.pages = allowedPages.slice();
      if (tsAdCopyUnsafe([restored.headline, restored.text, restored.cta, restored.abTest?.headlineB].join("\n"))) {
        return toast("Remove code from the ad", "That old version contains code. Choose another version or edit the ad words.", "warn");
      }
      const row = {
        ...restored,
        status: "in review",
        active: false,
        submittedAt: now,
        approvedAt: "",
        approvedBy: "",
        rejectedAt: "",
        rejectionReason: "",
        reviewComment: "Restored version is waiting for office approval.",
        version: nextVersion,
        updatedBy,
        updatedAt: now,
        history: [...hist, { version: nextVersion, at: now, by: updatedBy, headline: restored.headline, pages: restored.pages.slice(), status: "In review", snapshot: tsAdSnapshot(restored) }].slice(-10)
      };
      Object.assign(ad, row);
      addAudit({ action: "Advertising version restored for approval", subject: c.id, outcome: `${ad.business || "Partner"} · restored v${version} as v${nextVersion} · "${restored.headline}" · waiting for office approval` });
      save();
      tsAdDraft = null;
      toast("Version restored · sent for approval", `Version ${version} is back as version ${nextVersion}. The office must approve it before it goes live.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-ad-toggle": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to pause or resume your advertisement.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      if (!tigerStoreAdTier(c).active) return toast("Advertising tier needed", "Choose and pay for the $2,500 a year advertising tier first.", "warn");
      const data = tigerStoreData(s2);
      const existing = (Array.isArray(data.ads) ? data.ads : []).find((a) => a && String(a.contractorId) === String(c.id));
      if (!existing) return toast("No advertisement saved", "Fill in the form and press Publish advertisement first.", "info");
      if (["draft", "in review", "rejected"].includes(existing.status)) return toast("Campaign not approved yet", existing.status === "in review" ? "Wait for office approval before turning the ad on." : "Send this campaign for office review or publish it.", "warn");
      const willPause = existing.active !== false;
      const now = new Date().toISOString();
      existing.active = !willPause;
      existing.updatedAt = now;
      existing.updatedBy = tigerStoreMe(s2).email || c.email || "";
      if (!existing.status) existing.status = "approved";
      const pages = Array.isArray(existing.pages) ? existing.pages : [];
      addAudit({ action: willPause ? "Advertising ad paused" : "Advertising ad resumed", subject: c.id, outcome: `${existing.business || c.company || "Partner"} · "${existing.headline || ""}" · v${Number(existing.version) || 1} · ${pages.length} pages` });
      save();
      toast(willPause ? "Advertisement paused" : "Advertisement back on", willPause ? `Hidden from all ${pages.length} page${pages.length === 1 ? "" : "s"}. Turn it back on any time.` : `Showing again on ${pages.length} page${pages.length === 1 ? "" : "s"}.`, willPause ? "info" : "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "advertising-phone-jump": (id) => {
      const allowed = ["ad-results-dashboard", "ad-office-results", "advertising-builder", "ad-approval-flow", "ad-approvals", "advertising-governance", "ad-security-checks", "advertising-live-ads", "ad-portal-dashboard"];
      const target = String(id || "");
      if (!allowed.includes(target)) return;
      const el = document.getElementById(target);
      if (!el) return;
      if (target === "ad-approvals" && el.dataset.count === "0") {
        toast("No campaigns waiting", "There are no partner ads waiting for office approval right now.", "info");
      }
      el.scrollIntoView({ behavior: "auto", block: "start" });
      el.setAttribute("tabindex", "-1");
      try { el.focus({ preventScroll: true }); } catch (err) {}
    },
    "advertising-export-results": () => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to export your ad results.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record. Contact the Tiger Striped office.", "warn");
      const built = tsAdExportResults(s2);
      if (!built) return toast("No results yet", "Save an ad before exporting results.", "info");
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Advertising results exported", subject: c.id, outcome: `${built.filename} · ${built.count} rows` });
      save();
      toast("Results exported", `Saved ${built.filename}.`, "ok");
    },
    "advertising-export-office-results": () => {
      const s2 = get();
      if (!(s2.role === "admin" || s2.role === "sales")) return toast("Office only", "Only the office can export office-wide ad results.", "warn");
      const built = tsAdExportOfficeResults(s2);
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Advertising office results exported", subject: "Tiger Striped Advertising", outcome: `${built.count} rows · ${done.filename}` });
      save();
      toast("Office results exported", `Saved ${built.filename}.`, "ok");
    },
    "advertising-receipt": (id) => {
      const s2 = get();
      if (!tsAdIsAdvertiser(s2)) return toast("Business advertisers only", "Sign in as a customer or partner to download a receipt.", "warn");
      const c = tsAdCurrentAccount(s2);
      if (!c) return toast("Business record not found", "This login is not linked to a business record.", "warn");
      const tier = tigerStoreAdTier(c);
      const data = tigerStoreData(s2);
      const payment = (Array.isArray(data.adPayments) ? data.adPayments : []).find((p) => p && String(p.id) === String(id) && String(p.contractorId) === String(c.id));
      if (!payment) return toast("Receipt not found", "That payment is not on your advertising account.", "warn");
      const filename = `tiger-striped-ad-receipt-${payment.id}.txt`;
      tsAdDownloadText(filename, tsAdReceiptText(payment, c, tier));
      addAudit({ action: "Advertising receipt downloaded", subject: c.id, outcome: `${payment.id} · ${money(Number(payment.amount) || 0)} · ${filename}` });
      save();
      toast("Receipt downloaded", `Invoice INV-${payment.id} saved as ${filename}.`, "ok");
    },
    "advertising-export-audit": () => {
      if (get().role !== "admin") return toast("Only the office can export the ad audit trail", "Ask the administrator to export advertising records.", "warn");
      const built = tsAdExportAudit();
      const done = tigerStoreDownloadCsv(built);
      addAudit({ action: "Advertising audit exported", subject: "Tiger Striped Advertising", outcome: `${built.count} ad audit line${built.count === 1 ? "" : "s"} · ${done.filename}` });
      save();
      toast("Ad audit trail exported", `${built.count} ad audit line${built.count === 1 ? "" : "s"} saved to ${done.filename}.`, "ok");
    }
  };
  var tsAdRefreshCalendar = () => {
    const host = document.getElementById("ad-content-calendar");
    if (!host) return;
    const sched = {
      startDate: tsAdVal("ad-start-date") || todayISO(),
      endDate: tsAdVal("ad-end-date") || addDays(todayISO(), TS_AD_TIER_DAYS),
      quietStart: tsAdVal("ad-quiet-start") || "22:00",
      quietEnd: tsAdVal("ad-quiet-end") || "06:00"
    };
    const tmp = document.createElement("div");
    tmp.innerHTML = tsAdCalendarHtml(sched);
    if (tmp.firstElementChild) host.replaceWith(tmp.firstElementChild);
  };
  /* Keep the guided builder values while switching steps, preview tabs or placements. */
  document.addEventListener("input", (e) => {
    if (e.target && e.target.closest && e.target.closest("#ts-ad-form")) tsAdCaptureForm();
    if (e.target && ["ad-start-date", "ad-end-date", "ad-quiet-start", "ad-quiet-end"].includes(e.target.id)) tsAdRefreshCalendar();
  });
  document.addEventListener("change", (e) => {
    const id = e.target && e.target.id;
    if (id === "ad-ab-enable") {
      const box = document.getElementById("ad-ab-fields");
      if (box) box.hidden = !e.target.checked;
    }
    if (e.target && e.target.closest && e.target.closest("#ts-ad-form")) tsAdCaptureForm();
    if (e.target && ["ad-start-date", "ad-end-date", "ad-quiet-start", "ad-quiet-end"].includes(e.target.id)) tsAdRefreshCalendar();
  });
  /* Uploading ad pictures, video and audio fills the hidden fields and preview. */
  document.addEventListener("change", (e) => {
    const id = e.target && e.target.id;
    const specs = {
      "ad-picture": { kind: "picture", media: "image", label: "Picture" },
      "ad-picture-b": { kind: "picture-b", media: "image", label: "Picture B" },
      "ad-video": { kind: "video", media: "video", label: "Video" },
      "ad-video-b": { kind: "video-b", media: "video", label: "Video B" },
      "ad-audio": { kind: "audio", media: "audio", label: "Audio" }
    };
    const spec = specs[id];
    if (!spec) return;
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (spec.media === "image") {
      shrinkPhotoFile(file, { maxEdge: 1200, maxBytes: 42e4 }).then((data) => {
        if (!data) return toast(`${spec.label} not used`, "Pick a JPG, PNG, WebP or GIF picture.", "warn");
        tsAdSetMedia(spec.kind, data, file.name);
        toast(`${spec.label} added`, `${file.name} is ready for your ad.`, "ok");
      }).catch(() => null);
      return;
    }
    if (!String(file.type || "").startsWith(`${spec.media}/`)) {
      toast(`Pick a ${spec.media} file`, `Choose a ${spec.media} file for your advertisement.`, "warn");
      e.target.value = "";
      return;
    }
    const maxBytes = spec.media === "video" ? 6 * 1024 * 1024 : 2.5 * 1024 * 1024;
    const maxLabel = spec.media === "video" ? "6 MB" : "2.5 MB";
    const maxData = spec.media === "video" ? 8600000 : 4200000;
    if (file.size > maxBytes) {
      toast("File too big", `Keep the ${spec.media} under ${maxLabel}.`, "warn");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => toast(`${spec.label} not used`, "That file could not be read. Try another file.", "warn");
    reader.onload = () => {
      const data = String(reader.result || "");
      if (!data.startsWith(`data:${spec.media}/`) || data.length > maxData) return toast("File too big", `Keep the ${spec.media} under ${maxLabel}.`, "warn");
      if (spec.media === "video") {
        tsAdCheckVideoDuration(data).then((check) => {
          if (!check.ok) {
            e.target.value = "";
            toast("Video too long", `Keep the video 5 minutes or less. This one is ${tsAdFmtDuration(check.duration)}.`, "warn");
            return;
          }
          tsAdSetMedia(spec.kind, data, file.name);
          toast(`${spec.label} added`, `${file.name}${check.duration ? ` · ${tsAdFmtDuration(check.duration)}` : ""} is ready for your ad.`, "ok");
        });
        return;
      }
      tsAdSetMedia(spec.kind, data, file.name);
      toast(`${spec.label} added`, `${file.name} is ready for your ad.`, "ok");
    };
    reader.readAsDataURL(file);
  });
  /* Removing an uploaded file stays on the form without wiping the words typed. */
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-ad-media-clear]") : null;
    if (!btn) return;
    const kind = String(btn.getAttribute("data-ad-media-clear") || "");
    if (!["picture", "picture-b", "video", "video-b", "audio"].includes(kind)) return;
    tsAdSetMedia(kind, "", "");
    const input = document.getElementById(`ad-${kind}`);
    if (input) input.value = "";
  });
  document.addEventListener("click", (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-ad-poster-clear]") : null;
    if (!btn) return;
    const kind = String(btn.getAttribute("data-ad-poster-clear") || "");
    if (!["video", "video-b"].includes(kind)) return;
    tsAdSetPoster(kind, "", 0);
    toast("Video poster cleared", "Your uploaded picture will be used as the poster when you have one.", "info");
  });
  window.addEventListener("hashchange", () => { if (String(location.hash || "").includes("adtier=")) tsAdSettleStripeReturn(); });
  setTimeout(() => { if (String(location.hash || "").includes("adtier=")) tsAdSettleStripeReturn(); }, 400);
