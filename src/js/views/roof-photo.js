  // files/js/views/roof-photo.js
  /* Measuring a roof from a photograph. The office picks the overhead shot (or takes one),
     taps the roof edge in order, then taps the two ends of something it knows the length
     of. From those the app works out square feet, squares and bundles, and writes them on
     the job the same way the map outline does. The map outline and the eave, rake and
     ridge runs are left alone unless the office says otherwise. */
  var MP = { woId: "", data: "", W: 0, H: 0, pts: [], scale: [], feet: "", pitch: 6, type: "gable", mode: "corners", img: null, liveOk: false, product: "", wastePct: 5, ai: null, auto: null, measureMode: "top", snapBusy: false };
  var mpAiBusy = false;

  var mpClearAll = () => {
    MP.data = "";
    MP.W = 0;
    MP.H = 0;
    MP.pts = [];
    MP.scale = [];
    MP.feet = "";
    MP.img = null;
    MP.ai = null;
    MP.auto = null;
    MP.measureMode = "top";
  };
  /* Reopening the tool on the same job brings back the photo and the corners it was saved
     with, so a measurement can be checked or corrected without starting again. */
  var mpInit = (w) => {
    if (MP.woId === w.id) return;
    mpClearAll();
    MP.woId = w.id;
    MP.mode = "corners";
    MP.liveOk = false;
    MP.product = w.product || "";
    MP.wastePct = Number.isFinite(Number(w.wastePct)) ? Number(w.wastePct) : 5;
    const saved = w.photoMeasure;
    MP.pitch = Number(saved?.pitch || w.pitch || 6);
    MP.type = saved?.type || w.roofType || "gable";
    if (!saved?.data) return;
    MP.data = saved.data;
    MP.pts = Array.isArray(saved.corners) ? saved.corners.map((p) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })) : [];
    MP.scale = Array.isArray(saved.scale?.pts) ? saved.scale.pts.map((p) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })) : [];
    MP.feet = saved.scale?.feet != null ? String(saved.scale.feet) : "";
    MP.ai = saved.ai && typeof saved.ai === "object" ? saved.ai : null;
    mpLoadImage();
  };
  var mpLoadImage = () => {
    if (!MP.data) return Promise.resolve(false);
    return new Promise((resolve) => {
      const img = new Image();
      img.onerror = () => resolve(false);
      img.onload = () => {
        MP.img = img;
        MP.W = img.naturalWidth || 0;
        MP.H = img.naturalHeight || 0;
        mpPaint();
        mpStats();
        resolve(true);
      };
      img.src = MP.data;
    });
  };
  /* A 1,400 px copy is sharp enough to trace on and small enough to keep on the job. */
  var mpReadPhoto = (file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve("");
      img.onload = () => {
        try {
          const scale = Math.min(1, 1400 / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
          canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
          const ctx = canvas.getContext("2d");
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let data = canvas.toDataURL("image/jpeg", 0.78);
          if (data.length > 260000) data = canvas.toDataURL("image/jpeg", 0.6);
          resolve(data);
        } catch (err) {
          resolve("");
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
  var mpDistance = (a, b) => Math.hypot((a.x - b.x) * MP.W, (a.y - b.y) * MP.H);
  var mpPxPerFt = () => {
    /* The on-roof AI read gives the real feet across the whole picture width, so the
       outline is measured with no ruler taps. Hand-set scale still wins if the person taps it. */
    const feet = Number(MP.feet);
    if (feet > 0 && MP.scale.length >= 2) {
      const px = mpDistance(MP.scale[0], MP.scale[1]);
      if (px > 0) return px / feet;
    }
    const autoFt = Number(MP.auto && MP.auto.ftPerWidth);
    if (autoFt > 0 && MP.W > 0) return MP.W / autoFt;
    return 0;
  };
  /* Shoelace on the traced outline, then the pitch factor for the slope: a 6/12 roof has
     12% more surface than the footprint it covers. */
  var mpGeom = () => {
    if (MP.pts.length < 3) return { ok: false };
    const pxPerFt = mpPxPerFt();
    let footprint = 0;
    if (pxPerFt) {
      let sum = 0;
      for (let i = 0; i < MP.pts.length; i += 1) {
        const p = MP.pts[i];
        const q = MP.pts[(i + 1) % MP.pts.length];
        sum += p.x * MP.W * (q.y * MP.H) - q.x * MP.W * (p.y * MP.H);
      }
      const areaPx = Math.abs(sum) / 2;
      footprint = areaPx / (pxPerFt * pxPerFt);
    } else if (MP.auto && Number(MP.auto.footprintSqFt) > 0) {
      /* No width ruler from AI: use its flat square footage directly. */
      footprint = Number(MP.auto.footprintSqFt);
    }
    /* On the roof, AI also gives its own flat square footage. When the traced outline and
       that number disagree by more than a fifth, trust AI's number: it saw the whole roof. */
    const aiFoot = MP.measureMode === "onroof" ? Number(MP.auto && MP.auto.footprintSqFt) || 0 : 0;
    if (aiFoot > 0 && (!(footprint > 0) || Math.abs(footprint - aiFoot) / aiFoot > 0.2)) footprint = aiFoot;
    if (!(footprint > 0)) return { ok: false };
    const pitch = Math.max(2, Math.min(12, Math.round(Number(MP.pitch) || 6)));
    const factor = 1 / Math.cos(Math.atan(pitch / 12));
    const roof = footprint * factor;
    const perBundle = typeof coverageSqFt === "function" ? coverageSqFt(MP.product) : 33.3;
    const rawWaste = Number(MP.wastePct ?? 5);
    const wastePct = MP.measureMode === "onroof" ? Math.max(8, Math.min(10, Number.isFinite(rawWaste) ? rawWaste : 10)) : Math.max(0, Math.min(40, rawWaste));
    const waste = wastePct / 100;
    return {
      ok: true,
      footprint,
      roof,
      squares: roof / 100,
      bundles: Math.max(3, Math.ceil(roof * (1 + waste) / perBundle)),
      wastePct,
      factor,
      pxPerFt
    };
  };
  var mpPaint = () => {
    const cv = document.getElementById("mp-canvas");
    if (!cv) return;
    const box = cv.parentElement.getBoundingClientRect();
    const width = Math.max(240, Math.round(box.width));
    const ratio = MP.W && MP.H ? MP.H / MP.W : 0.66;
    const height = Math.round(width * ratio);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(height * dpr);
    cv.style.height = `${height}px`;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (MP.img && MP.img.complete && MP.img.naturalWidth) {
      ctx.drawImage(MP.img, 0, 0, width, height);
    } else {
      ctx.fillStyle = "#101014";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#9aa0a6";
      ctx.font = "14px system-ui, sans-serif";
      ctx.fillText("Choose a photo of the roof", 16, 30);
      ctx.fillText("A straight-down shot from a drone or a ladder is the easiest to trace.", 16, 52);
    }
    const pts = MP.pts.map((p) => [p.x * width, p.y * height]);
    if (pts.length) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      pts.slice(1).forEach((p) => ctx.lineTo(p[0], p[1]));
      if (pts.length > 2) ctx.closePath();
      ctx.strokeStyle = "#ff8a1f";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (pts.length > 2) {
        ctx.fillStyle = "rgba(255,138,31,0.2)";
        ctx.fill();
      }
      pts.forEach((p, i) => {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 5, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = "#ff8a1f";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#111";
        ctx.font = "600 10px system-ui, sans-serif";
        ctx.fillText(String(i + 1), p[0] + 8, p[1] - 7);
      });
    }
    if (MP.scale.length) {
      const a = [MP.scale[0].x * width, MP.scale[0].y * height];
      const b = MP.scale[1] ? [MP.scale[1].x * width, MP.scale[1].y * height] : a;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.strokeStyle = "#33c46a";
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      [a, b].forEach((p) => {
        ctx.beginPath();
        ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
        ctx.fillStyle = "#33c46a";
        ctx.fill();
      });
    }
  };
  var mpStats = () => {
    const el = document.getElementById("mp-stats");
    if (!el) return;
    const g = mpGeom();
    const btn = document.getElementById("mp-apply");
    if (!g.ok) {
      const need = [];
      if (MP.pts.length < 3) need.push(`tap at least three corners (${MP.pts.length} so far)`);
      if (MP.scale.length < 2 || !(Number(MP.feet) > 0)) need.push("set the scale with two taps and a real length");
      el.innerHTML = `<div class="small muted">To measure: ${need.join(", then ")}.</div>`;
      if (btn) btn.disabled = true;
      return;
    }
    el.innerHTML = `<div class="receipt">
        <div class="kv"><span class="k">Footprint on the ground</span><span class="v num">${numFmt(g.footprint)} sq ft</span></div>
        <div class="kv"><span class="k">Roof surface at ${Math.max(2, Math.min(12, Math.round(Number(MP.pitch) || 6)))}/12</span><span class="v num">${numFmt(g.roof)} sq ft</span></div>
        <div class="kv"><span class="k">Squares</span><span class="v num">${numFmt(g.squares)}</span></div>
        <div class="kv"><span class="k">Bundles with ${numFmt(g.wastePct)}% waste</span><span class="v num">${numFmt(g.bundles)}</span></div>
      </div>
      <div class="tiny dim mt8">Scale: ${g.pxPerFt.toFixed(1)} pixels to the foot. The slope adds ${Math.round((g.factor - 1) * 100)}% over the footprint.</div>`;
    if (btn) btn.disabled = false;
  };
  /* The AI read: the photograph goes up to the roof reader, the outline comes back as
     points. It cannot know the scale \u2014 a picture has no ruler \u2014 so the person still
     taps one known length and the app does the arithmetic. The outline is a starting
     point they can undo or correct tap by tap. */
  var mpAdmin = () => {
    try { return typeof get === "function" && get() && get().role === "admin"; } catch (err) { return false; }
  };
  /* Administrators see the model that actually read the photo. */
  var mpModelTag = (ai) => {
    if (!mpAdmin() || !ai || !(ai.label || ai.model)) return "";
    return ` \xB7 Model: ${esc(ai.label || ai.model)}${ai.keyless ? " \xB7 keyless" : ""}`;
  };
  var mpAiHelp = () => {
    if (typeof openModal !== "function") return;
    openModal({
      title: "How AI measuring works",
      subtitle: "Free without a key. Hand tracing always works too.",
      body: `<div class="small muted">With no company AI key, the roof reader uses free public third-party vision models, so the AI measure button works without a key. The roof photo and notes can leave Tiger Striped and go to that provider. You can add a company key from Google AI Studio, OpenRouter or Z.ai. With a company AI key, the roof reader uses only your provider and no free public AI provider is used.</div>
        <ol class="small muted mt10" style="margin-left:18px;display:grid;gap:8px;line-height:1.5">
          <li>With no key, press <b>AI measure</b>. A free vision model follows the roof edge and guesses the pitch.</li>
          <li>Administrators see the exact model that answered under the photo.</li>
          <li>To add a priority key, open this site's settings, then <b>Secrets</b>, and add <b>GOOGLE_API_KEY</b> (or <b>OPENROUTER_API_KEY</b> or <b>ZAI_API_KEY</b>).</li>
          <li>Deploy once. The key stays on the server and is never sent to a phone.</li>
        </ol>
        <div class="note mt12">${icon("lock")} The server does not keep a copy of the photo; the photo and corners you apply stay on the job on this device. If the reader is busy, trace the corners by hand and the measurement is the same.</div>`,
      action: "",
      hideCancel: true
    });
  };
  var mpAiMeasure = async (btn) => {
    if (!MP.data) return toast("Choose a photo first", "Pick the shot of the roof, then let the reader find the edge.", "warn");
    if (mpAiBusy) return;
    mpAiBusy = true;
    const label = btn ? btn.innerHTML : "";
    const note = document.getElementById("mp-ai-note");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `${icon("spark")}Reading the roof\u2026`;
    }
    if (note) note.innerHTML = `<span class="muted">Sending the photo to the roof reader\u2026</span>`;
    try {
      const res = await fetch("/api/measure-roof", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: MP.data, width: MP.W, height: MP.H, mode: MP.measureMode === "onroof" ? "onroof" : "top" })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 503) {
        if (note) note.innerHTML = `${icon("lock")}${esc(data.message || "Add an AI key in the site secrets and the AI button switches on. Hand tracing works meanwhile.")}`;
        toast("AI measuring is not switched on", "Add an AI key in the site secrets. Hand tracing works until then.", "warn");
        mpAiHelp();
        return;
      }
      if (!res.ok || !data.ok) throw new Error(data.message || data.error || "The roof reader did not answer.");
      const corners = Array.isArray(data.corners) ? data.corners : [];
      if (corners.length < 3) throw new Error("No roof edge came back. A straight-down shot works best.");
      MP.pts = corners.map((p) => ({ x: Math.min(1, Math.max(0, Number(p[0]) || 0)), y: Math.min(1, Math.max(0, Number(p[1]) || 0)) }));
      MP.pitch = Math.max(2, Math.min(12, Math.round(Number(data.pitch) || MP.pitch || 6)));
      if (["gable", "hip", "flat", "shed", "mansard", "mixed"].includes(String(data.type || "").toLowerCase())) MP.type = String(data.type).toLowerCase();
      const onRoof = MP.measureMode === "onroof";
      if (onRoof) {
        const ftW = Number(data.ftPerWidth) > 0 ? Number(data.ftPerWidth) : 0;
        const foot = Number(data.footprintSqFt) > 0 ? Number(data.footprintSqFt) : 0;
        MP.auto = { ftPerWidth: ftW, footprintSqFt: foot, lengthFt: Number(data.lengthFt) || 0, widthFt: Number(data.widthFt) || 0, overagePct: Math.max(8, Math.min(10, Number(data.overagePct) || 10)) };
        MP.wastePct = MP.auto.overagePct;
      } else {
        MP.auto = null;
      }
      MP.ai = {
        confidence: Number(data.confidence) || 0,
        notes: String(data.notes || ""),
        planes: Number(data.planes) || 0,
        model: String(data.model || ""),
        label: String(data.label || data.model || ""),
        provider: String(data.provider || ""),
        keyless: Boolean(data.keyless),
        at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const pill = document.getElementById("mp-pitch");
      if (pill && "value" in pill) pill.value = String(MP.pitch);
      mpPaint();
      mpStats();
      if (onRoof) {
        const g2 = mpGeom();
        const size = g2.ok ? `${numFmt(Math.round(g2.roof))} sq ft roof \xB7 ${numFmt(Math.round(g2.bundles))} bundles \xB7 ${numFmt(g2.wastePct)}% overage` : "size not found";
        const dims = MP.auto && (MP.auto.lengthFt || MP.auto.widthFt) ? ` \xB7 about ${MP.auto.lengthFt || "?"} ft \xD7 ${MP.auto.widthFt || "?"} ft` : "";
        if (note) note.innerHTML = `${icon("spark")}On-roof AI read: ${size}${dims}${MP.ai.notes ? ` \xB7 ${esc(MP.ai.notes)}` : ""}${MP.ai.confidence ? ` \xB7 ${Math.round(MP.ai.confidence * 100)}% sure` : ""}${mpModelTag(MP.ai)}.`;
        toast("Roof measured from the roof", g2.ok ? `${numFmt(Math.round(g2.roof))} sq ft \xB7 ${numFmt(g2.bundles)} bundles \xB7 ${numFmt(g2.wastePct)}% overage${MP.auto && MP.auto.ftPerWidth ? ` \xB7 AI ruler ${MP.auto.ftPerWidth} ft wide` : ""}` : "AI read the picture but could not size the roof. Take another picture from further back.", g2.ok ? "ok" : "warn");
        if (g2.ok) {
          /* At the snap: fill the estimate or job straight away. */
          setTimeout(() => {
            try {
              const estApply = document.querySelector("[data-est-mp-apply]");
              if (estApply) { estApply.click(); return; }
              if (MP.woId) mpApply(MP.woId);
            } catch (err) {}
          }, 60);
        }
        return;
      }
      if (note) {
        note.innerHTML = `${icon("spark")}The reader followed ${MP.pts.length} corners and guessed ${MP.pitch}/12${MP.ai.notes ? ` \xB7 ${esc(MP.ai.notes)}` : ""}${MP.ai.confidence ? ` \xB7 ${Math.round(MP.ai.confidence * 100)}% sure` : ""}${mpModelTag(MP.ai)}. Check them by eye, fix any tap, then set the scale.`;
      }
      toast("Roof read", `${MP.pts.length} corners \xB7 ${MP.pitch}/12 \xB7 now tap the length you know.`, "ok");
    } catch (err) {
      if (note) note.innerHTML = `<span class="muted">${icon("alert")}${esc(err.message || "The roof reader did not finish. Trace the corners by hand and it measures exactly the same.")}</span>`;
      toast("AI measure did not finish", "Trace the corners by hand \u2014 the measurement is the same. Try a straighter shot next time.", "warn");
    } finally {
      mpAiBusy = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = label;
      }
    }
  };
  var mpApply = (woId) => {
    /* tb871: a job changes only from the roof camera in the work order builder and
       its Blueprint and 3D drawings are good button. */
    toast("Use the roof camera", "Measurements and materials change only from a roof picture you take by hand in the work order builder. Take the top view picture, press Use this photo, then press Blueprint and 3D drawings are good.", "warn");
    return;
  };
  var mpApplyOld = (woId) => {
    const s2 = get();
    const w = workOrderById(String(woId || MP.woId));
    if (!w) return toast("Job not found", "Open the job again and measure it there.", "warn");
    MP.wastePct = Number.isFinite(Number(w.wastePct)) ? Number(w.wastePct) : 5;
    const g = mpGeom();
    if (!g.ok) return toast("Not measured yet", "Trace the roof edge and set the scale first.", "warn");
    const live = w.status !== "draft" && (w.auction?.bids || []).length > 0;
    if (live && !MP.liveOk) return toast("Confirm the reprice", "This job has bids on it. Tick the box to say the auction rates should follow the new measurement.", "warn");
    const before = Math.round(Number(w.areaSqft) || 0);
    const pitch = Math.max(2, Math.min(12, Math.round(Number(MP.pitch) || 6)));
    const area = Math.round(g.roof);
    if (MP.measureMode === "onroof") w.wastePct = Math.max(8, Math.min(10, Number(MP.wastePct) || 10));
    if (w.wastePct == null) w.wastePct = MP.measureMode === "onroof" ? 10 : 5;
    w.photoMeasure = {
      mode: MP.measureMode,
      auto: MP.auto,
      data: MP.data,
      corners: MP.pts.map((p) => ({ x: Number(p.x.toFixed(5)), y: Number(p.y.toFixed(5)) })),
      scale: { pts: MP.scale.map((p) => ({ x: Number(p.x.toFixed(5)), y: Number(p.y.toFixed(5)) })), feet: Number(MP.feet) },
      pitch,
      type: MP.type,
      ai: MP.ai,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      by: currentPersona().name || ""
    };
    w.roofOutline = {
      ...(w.roofOutline || {}),
      footprintSqFt: Math.round(g.footprint),
      planSqFt: Math.round(g.footprint),
      roofSqFt: area,
      squares: round2(area / 100),
      pitch,
      roofType: MP.type,
      typeLabel: `Measured from a photo \xB7 ${MP.type}`,
      measuredAt: (/* @__PURE__ */ new Date()).toISOString(),
      source: "photo"
    };
    w.areaSqft = area;
    w.pitch = pitch;
    w.roofType = MP.type;
    w.details = roofDetails(area, Math.round(g.footprint));
    /* The old takeoff caches its own roof on the job; drop it so the fresh area is the one
       the quantities are built from. */
    delete w.roof;
    applyTakeoff(w);
    addAudit({ action: MP.ai ? "Roof measured from a photo with AI corners" : "Roof measured from a photo", subject: w.id, outcome: `${numFmt(area)} sq ft \xB7 ${numFmt(w.bundles)} bundles \xB7 ${numFmt(w.squares)} squares \xB7 ${pitch}/12${MP.ai ? ` \xB7 AI ${Math.round((MP.ai.confidence || 0) * 100)}% sure` : ""}${before ? ` \xB7 was ${numFmt(before)} sq ft` : ""}` });
    addAlert({ tone: "viking", title: "Roof measured from a photo", body: `${w.address}: ${numFmt(area)} sq ft, ${numFmt(w.bundles)} bundles${before ? ` (was ${numFmt(before)} sq ft)` : ""}.`, icon: "roof", link: `#/job/${w.id}` });
    save();
    toast("Measurement saved", `${w.id} \xB7 ${numFmt(area)} sq ft \xB7 ${numFmt(w.bundles)} bundles \xB7 ${numFmt(w.squares)} squares`, "ok");
    window.location.hash = `#/job/${w.id}`;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  document.addEventListener("change", async (e) => {
    const input = e.target.closest("[data-mp-photo]");
    if (!input || !input.files?.length) return;
    const data = await mpReadPhoto(input.files[0]);
    input.value = "";
    if (!data) return toast("Photo not read", "That picture could not be opened. Try a JPEG or a PNG.", "warn");
    MP.data = data;
    MP.pts = [];
    MP.scale = [];
    MP.auto = null;
    if (MP.measureMode !== "onroof") MP.measureMode = "top";
    mpLoadImage();
    setTimeout(() => {
      mpPaint();
      mpStats();
    }, 60);
    const aiBtn = document.querySelector("[data-mp-ai]");
    if (aiBtn) aiBtn.disabled = false;
    toast("Photo loaded", "Press AI measure, or tap the corners of the roof edge yourself.", "ok");
  });
  /* On-roof snap: one picture from up on the roof, then AI reads the edge and sizes it. */
  document.addEventListener("change", async (e) => {
    const input = e.target.closest("[data-mp-roof-snap]");
    if (!input || !input.files?.length) return;
    const file = input.files[0];
    input.value = "";
    if (MP.snapBusy) return;
    MP.snapBusy = true;
    const data = await mpReadPhoto(file);
    if (!data) {
      MP.snapBusy = false;
      return toast("Photo not read", "That picture could not be opened. Try a JPEG or a PNG.", "warn");
    }
    MP.measureMode = "onroof";
    MP.data = data;
    MP.pts = [];
    MP.scale = [];
    MP.feet = "";
    MP.auto = null;
    mpLoadImage();
    await new Promise((r) => setTimeout(r, 90));
    try {
      await mpAiMeasure(null);
    } finally {
      MP.snapBusy = false;
    }
  });
  document.addEventListener("click", (e) => {
    const cv = e.target.closest("#mp-canvas");
    if (cv) {
      if (!MP.data) return toast("Choose a photo first", "Pick the overhead shot from the phone, or take one.", "warn");
      const rect = cv.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      if (MP.mode === "scale") {
        MP.scale = MP.scale.length >= 2 ? [{ x, y }] : [...MP.scale, { x, y }];
      } else {
        MP.pts.push({ x, y });
      }
      mpPaint();
      mpStats();
      return;
    }
    const aiHelp = e.target.closest("[data-mp-ai-help]");
    if (aiHelp) {
      e.preventDefault();
      mpAiHelp();
      return;
    }
    const ai = e.target.closest("[data-mp-ai]");
    if (ai) {
      mpAiMeasure(ai);
      return;
    }
    const undo = e.target.closest("[data-mp-undo]");
    if (undo) {
      if (MP.mode === "scale") MP.scale = MP.scale.slice(0, 1);
      else MP.pts = MP.pts.slice(0, -1);
      mpPaint();
      mpStats();
      return;
    }
    const clear = e.target.closest("[data-mp-clear]");
    if (clear) {
      MP.pts = [];
      MP.scale = [];
      MP.ai = null;
      mpPaint();
      mpStats();
      return;
    }
    const mode = e.target.closest("[data-mp-mode]");
    if (mode) {
      MP.mode = MP.mode === "scale" ? "corners" : "scale";
      if (MP.mode === "scale") MP.scale = [];
      document.querySelectorAll("[data-mp-mode]").forEach((b) => b.classList.toggle("primary", MP.mode === "scale"));
      const smash = document.getElementById("mp-mode-note");
      if (smash) smash.textContent = MP.mode === "scale" ? "Tap the two ends of a length you know, then type that length in feet." : "Tap the corners of the roof edge in order, going around.";
      mpPaint();
      mpStats();
      return;
    }
    const apply = e.target.closest("[data-mp-apply]");
    if (apply) {
      mpApply(apply.getAttribute("data-mp-apply"));
      return;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "mp-feet") {
      MP.feet = String(e.target.value || "").replace(/[^0-9.]/g, "");
      mpStats();
      return;
    }
    if (e.target.id === "mp-pitch") {
      MP.pitch = Number(e.target.value) || 6;
      mpStats();
      return;
    }
    if (e.target.id === "mp-live-ok") MP.liveOk = Boolean(e.target.checked);
  });
  function roofPhotoMeasure(param) {
    const w = workOrderById(String(param || "").split("/").pop());
    /* tb871: the photo measure page no longer changes a job. Measurements and
       materials change only from the roof camera picture in the work order
       builder and the Blueprint and 3D drawings are good button. */
    if (w) {
      return {
        title: "Roof camera",
        eyebrow: "Photo measure",
        html: `
      <div class="crumbs"><a href="#/job/${esc(w.id)}">${esc(w.id)}</a> / Roof camera</div>
      <div class="page-head">
        <div>
          <h1>Take the roof picture in the work order builder</h1>
          <div class="lede">${esc(w.address)}, ${esc(w.city || "Calgary")}. Measurements and materials change only from a roof picture you take by hand: type the address, see the top view, center and zoom by hand, take the picture, press Use this photo, then press Blueprint and 3D drawings are good.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/job/${esc(w.id)}">${icon("x")}Back to the job</a><a class="btn primary" href="#/work-orders">${icon("camera")}Open the work order builder</a></div>
      </div>
      <div class="card"><div class="card-head"><h3>${icon("roof")}On the job now</h3></div><div class="receipt">
        ${kv("Roof area on file", `${numFmt(w.areaSqft || 0)} sq ft`)}
        ${kv("Bundles on file", numFmt(w.bundles || 0))}
        ${kv("Squares on file", numFmt(w.squares || 0))}
        ${kv("Pitch on file", `${Number(w.pitch || 6)}/12`)}
      </div><div class="tiny dim mt10">Nothing on this page changes these numbers. The roof camera in the work order builder does, after you press Blueprint and 3D drawings are good.</div></div>`
      };
    }
    if (!w) {
      return {
        title: "Job not found",
        eyebrow: "Photo measure",
        html: `
      <div class="page-head">
        <div><h1>Job not found</h1><div class="lede">This work order is not on file, so there is no roof to measure. Open a job first, then measure its roof.</div></div>
        <div class="actions"><a class="btn ghost" href="#/work-orders">${icon("hammer")}Estimates &amp; work orders</a></div>
      </div>`
      };
    }
    if (!["sales", "admin"].includes(get().role)) {
      return {
        title: "Measure a roof",
        eyebrow: "Photo measure",
        html: `<div class="card"><div class="card-head"><h3>Office only</h3>${badge(currentRoleLabel(), "muted")}</div><div class="small muted">Measuring a roof changes the material order and the price on the job, so it is the office's job.</div></div>`
      };
    }
    mpInit(w);
    const live = w.status !== "draft" && (w.auction?.bids || []).length > 0;
    setTimeout(() => {
      mpPaint();
      mpStats();
    }, 0);
    return {
      title: "Measure a roof",
      eyebrow: "Photo measure",
      html: `
      <div class="crumbs"><a href="#/job/${esc(w.id)}">${esc(w.id)}</a> / Measure from a photo</div>
      <div class="page-head">
        <div>
          <h1>Measure ${esc(w.address)} from a photo</h1>
          <div class="lede">${esc(w.city)}, AB \xB7 ${esc(w.trade || "roofing")} \xB7 ${esc(w.customer || "customer")}. Up on the roof, take one picture with <b>On the roof: snap and measure</b>: AI reads the shingle rows and roof edges, sizes the roof, adds 8–10% overage and updates the job straight away. A straight-down photo works too: trace it and set the scale with one known length.</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/job/${esc(w.id)}">${icon("x")}Back to the job</a></div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${icon("camera")}The photo</h3><div class="right">${badge(MP.data ? "Photo loaded" : "No photo yet", MP.data ? "ok" : "warn")}</div></div>
          <div class="btn-row mb12" style="align-items:center;gap:8px;flex-wrap:wrap">
            <label class="btn sm primary">${icon("camera")}On the roof: snap and measure<input type="file" accept="image/*" capture="environment" data-mp-roof-snap hidden></label>
            <label class="btn sm ghost">${icon("camera")}${MP.data ? "Use a different photo" : "Choose a top view"}<input type="file" accept="image/*" capture="environment" data-mp-photo hidden></label>
            <button type="button" class="btn sm primary" data-mp-ai ${MP.data ? "" : "disabled"}>${icon("spark")}AI measure</button>
            <button type="button" class="btn sm ghost" data-mp-mode>${icon("target")}Set the scale</button>
            <button type="button" class="btn sm ghost" data-mp-undo>${icon("minus")}Undo</button>
            <button type="button" class="btn sm ghost" data-mp-clear>${icon("broom")}Clear</button>
          </div>
          <div class="mp-canvas-wrap"><canvas id="mp-canvas" aria-label="Tap the roof corners on this photo"></canvas></div>
          <div class="tiny dim mt8" id="mp-mode-note">Press <b>AI measure</b> and the roof reader follows the edge for you, or tap the corners by hand. The last tap does not need to join the first.</div>
          <div class="tiny dim mt6" id="mp-ai-note">${MP.ai && MP.ai.at ? `${icon("spark")}Last AI read: ${Math.round((MP.ai.confidence || 0) * 100)}% sure${MP.ai.notes ? ` \xB7 ${esc(MP.ai.notes)}` : ""}${mpModelTag(MP.ai)}.` : `AI measure runs free without a key; <button type="button" class="linkish" data-mp-ai-help>how it works</button>. Hand tracing always works.`}</div>
        </div>
        <div>
          <div class="card mb18">
            <div class="card-head"><h3>${icon("chart")}What it measures</h3></div>
            <div id="mp-stats"><div class="small muted">Tap at least three corners, then set the scale with two taps and a real length.</div></div>
            <div class="form-grid mt14">
              ${field({ label: "The length those two taps cover", id: "mp-feet", type: "number", value: MP.feet, min: "1", step: "0.1", placeholder: "e.g. 42", hint: "Feet across the front of the house, the garage door width, anything on the photo you can measure on the ground." })}
              ${field({ label: "Pitch", id: "mp-pitch", type: "select", options: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({ value: String(n), label: `${n}/12`, selected: Number(MP.pitch) === n })) })}
            </div>
            <button type="button" class="btn primary block mt10" id="mp-apply" data-mp-apply="${esc(w.id)}" ${mpGeom().ok ? "" : "disabled"}>${icon("check")}Use this measurement</button>
            ${live ? `<label class="checkline mt10"><input type="checkbox" id="mp-live-ok" ${MP.liveOk ? "checked" : ""}> <span>This job is live with bids. I understand the auction rates and the price follow the new measurement.</span></label>` : ""}
            <div class="tiny dim mt10">The photo, the corners and the scale are kept on the job, so the measurement can be checked later. Eave, rake and ridge lengths still come from the map or the measure sheet.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>${icon("roof")}On the job now</h3></div>
            <div class="receipt">
              ${kv("Roof area on file", `${numFmt(w.areaSqft || 0)} sq ft`)}
              ${kv("Bundles on file", numFmt(w.bundles || 0))}
              ${kv("Squares on file", numFmt(w.squares || 0))}
              ${kv("Pitch on file", `${Number(w.pitch || 6)}/12`)}
            </div>
            <div class="tiny dim mt10">Nothing on this side changes until you press Use this measurement.</div>
          </div>
        </div>
      </div>`
    };
  }
