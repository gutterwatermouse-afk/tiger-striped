  // files/js/views/scan.js
  /* Reading a code instead of only showing one. The phone camera is opened in the page,
     a code is looked for about seven times a second, and whatever it holds is handed to
     the same routes the printed code points at. Decoding uses the browser's own
     BarcodeDetector where it exists (Android Chrome), and the vendored jsQR reader
     everywhere else, loaded only when this page is opened. No picture is uploaded and
     nothing leaves the device. */
  var SCAN = { stream: null, timer: 0, running: false, last: "", kind: "", note: "", at: 0, loading: null, detector: null, error: "" };

  /* jsQR is 130 KB: it is fetched the first time the scanner is used, then kept. */
  var scanLib = () => {
    if (window.jsQR) return Promise.resolve(window.jsQR);
    if (SCAN.loading) return SCAN.loading;
    SCAN.loading = new Promise((resolve) => {
      const tag = document.createElement("script");
      tag.src = "./js/jsqr.min.js";
      tag.async = true;
      tag.onload = () => resolve(window.jsQR || null);
      tag.onerror = () => {
        SCAN.loading = null;
        resolve(null);
      };
      document.head.appendChild(tag);
    });
    return SCAN.loading;
  };

  /* What the code points at, in the words the office uses. Recognises the app's own
     links, the shared bill/progress pages, and anything else falls back to a plain link. */
  var scanTarget = (text) => {
    const raw = String(text || "").trim();
    if (!raw) return { kind: "empty", label: "Nothing in that code", note: "", href: "" };
    let url = null;
    try {
      url = new URL(raw, location.href);
    } catch (err) {
      return { kind: "text", label: "Text, not a link", note: raw.slice(0, 120), href: "" };
    }
    const sameSite = url.origin === location.origin;
    const hash = url.hash || "";
    const job = hash.match(/^#\/job\/([^/?]+)/);
    if (job) return { kind: "job", label: "A job in the app", note: job[1], href: hash, sameSite: true };
    const checkin = hash.match(/^#\/checkin\/([^/?]+)/);
    if (checkin) return { kind: "checkin", label: "A site check-in code", note: checkin[1], href: hash, sameSite: true };
    const measure = hash.match(/^#\/measure-roof\/([^/?]+)/);
    if (measure) return { kind: "measure", label: "A roof measurement", note: measure[1], href: hash, sameSite: true };
    const quoteView = hash.match(/^#\/quote-view\/([^/?]+)/);
    if (quoteView) return { kind: "quote-view", label: "A quote to review and sign", note: quoteView[1], href: hash, sameSite: true };
    if (hash.startsWith("#/signin")) {
      let crewEmail = (hash.split("email=")[1] || "").split("&")[0];
      try {
        crewEmail = decodeURIComponent(crewEmail.replace(/\+/g, " "));
      } catch (err) {
      }
      return { kind: "signin", label: "A crew sign-in code", note: crewEmail, href: hash, sameSite: true };
    }
    if (/^#\/gift-card\//.test(hash)) return { kind: "gift-card", label: "A Tiger Striped gift card", note: "Scan to add the gift card to store credit", href: hash, sameSite: true };
    if (hash.startsWith("#/crew")) return { kind: "crew", label: "The crew board", note: "", href: "#/crew", sameSite: true };
    if (hash.startsWith("#/quote")) return { kind: "quote", label: "A quote request", note: "", href: hash, sameSite: true };
    if (url.pathname === "/share" || url.pathname === "/share.html") return { kind: "share", label: "A shared bill or progress page", note: url.search.includes("t=") ? "the code holds the key to it" : "", href: url.href, sameSite: sameSite, external: !sameSite };
    if (sameSite) return { kind: "app", label: "A link into this app", note: hash || url.pathname, href: hash || url.href, sameSite: true };
    return { kind: "link", label: "A link to another site", note: url.hostname, href: url.href, sameSite: false };
  };

  var scanResultHtml = () => {
    if (SCAN.error) return `<div class="small warn">${esc(SCAN.error)}</div>`;
    if (!SCAN.last) {
      return `<div class="small muted">Press <b>Start the camera</b> and hold a code inside the frame. It reads the app's own codes \u2014 jobs, site check-ins, crew sign-in, quotes and the shared bill pages \u2014 and any other link, which it shows without opening.</div>`;
    }
    const t = scanTarget(SCAN.last);
    const canOpen = Boolean(t.href) && (t.sameSite || t.kind === "share");
    const button = canOpen
      ? `<button type="button" class="btn primary" data-scan-open="${esc(t.href)}">${icon("arrow-left")}Open it</button>`
      : "";
    return `<div class="flex gap8 mb10" style="align-items:center;flex-wrap:wrap">${badge(t.label, t.kind === "link" ? "muted" : "ok")}${SCAN.at ? `<span class="tiny dim">${esc(new Date(SCAN.at).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }))}</span>` : ""}</div>
      ${t.note ? `<div class="small">${esc(t.note)}</div>` : ""}
      <div class="scan-text mt8">${esc(SCAN.last)}</div>
      <div class="btn-row mt12" style="flex-wrap:wrap">
        ${button}
        <button type="button" class="btn subtle" data-scan-again>${icon("camera")}Scan another</button>
        <button type="button" class="btn ghost" data-scan-copy>${icon("file")}Copy the link</button>
      </div>
      ${t.kind === "link" ? `<div class="tiny dim mt8">This one points somewhere else, so the app will not open it. The full link is above if you want to copy it.</div>` : ""}`;
  };

  var scanPaint = () => {
    const box = document.getElementById("scan-result");
    if (box) box.innerHTML = scanResultHtml();
    const live = document.getElementById("scan-live");
    if (live) live.innerHTML = SCAN.running ? `${badge("Camera on", "ok")} <span class="tiny dim">Looking for a code\u2026</span>` : `<span class="tiny dim">Camera off</span>`;
    document.querySelectorAll("[data-scan-start]").forEach((b) => {
      b.disabled = SCAN.running;
    });
    document.querySelectorAll("[data-scan-stop]").forEach((b) => {
      b.disabled = !SCAN.running;
    });
  };

  var scanStop = () => {
    SCAN.running = false;
    clearTimeout(SCAN.timer);
    if (SCAN.stream) {
      SCAN.stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (err) {
        }
      });
    }
    SCAN.stream = null;
    const video = document.getElementById("scan-video");
    if (video) video.srcObject = null;
    scanPaint();
  };

  var scanFound = (text) => {
    const value = String(text || "").trim();
    if (!value) return;
    SCAN.last = value;
    SCAN.at = Date.now();
    SCAN.error = "";
    scanStop();
    const t = scanTarget(value);
    scanPaint();
    if (navigator.vibrate) {
      try {
        navigator.vibrate(40);
      } catch (err) {
      }
    }
    toast("Code read", t.label, "ok");
  };

  /* One pass every ~140 ms: fast enough to feel instant, light enough for an old phone. */
  var scanTick = async () => {
    if (!SCAN.running) return;
    const video = document.getElementById("scan-video");
    if (!video || video.readyState < 2 || !video.videoWidth) {
      SCAN.timer = setTimeout(scanTick, 200);
      return;
    }
    try {
      if ("BarcodeDetector" in window) {
        SCAN.detector = SCAN.detector || new window.BarcodeDetector({ formats: ["qr_code"] });
        const found = await SCAN.detector.detect(video);
        if (found && found.length) {
          scanFound(found[0].rawValue);
          return;
        }
      } else {
        const lib = await scanLib();
        if (lib) {
          const canvas = document.getElementById("scan-canvas");
          const vw = video.videoWidth || 640;
          const vh = video.videoHeight || 480;
          const width = Math.min(720, vw);
          const height = Math.max(1, Math.round(width * (vh / vw)));
          if (canvas) {
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, width, height);
            const frame = ctx.getImageData(0, 0, width, height);
            const code = lib(frame.data, width, height, { inversionAttempts: "dontInvert" });
            if (code && code.data) {
              scanFound(code.data);
              return;
            }
          }
        }
      }
    } catch (err) {
    }
    if (SCAN.running) SCAN.timer = setTimeout(scanTick, 140);
  };

  var scanStart = async () => {
    if (SCAN.running) return;
    SCAN.error = "";
    const video = document.getElementById("scan-video");
    if (!video) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      SCAN.error = "This browser cannot open the camera. Use the photo option below, or type the code in.";
      scanPaint();
      return;
    }
    SCAN.last = "";
    scanPaint();
    try {
      SCAN.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      video.srcObject = SCAN.stream;
      video.setAttribute("playsinline", "");
      await video.play().catch(() => {});
      SCAN.running = true;
      scanPaint();
      scanTick();
    } catch (err) {
      SCAN.running = false;
      const name = String((err && err.name) || "");
      SCAN.error = /NotAllowed|Permission/i.test(name)
        ? "The camera was blocked. Allow the camera for this site in the browser, then press Start again."
        : /NotFound|Devices/i.test(name)
          ? "No camera was found on this device."
          : "The camera did not open. Use the photo option below, or type the code in.";
      scanPaint();
    }
  };

  /* A photo of a code works where the live camera is blocked or awkward. */
  var scanPhoto = (file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve("");
    reader.onload = async () => {
      const lib = await scanLib();
      if (!lib) return resolve("");
      const img = new Image();
      img.onerror = () => resolve("");
      img.onload = () => {
        try {
          const width = Math.min(1000, img.naturalWidth || 600);
          const height = Math.max(1, Math.round(width * ((img.naturalHeight || 400) / (img.naturalWidth || 600))));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, width, height);
          const frame = ctx.getImageData(0, 0, width, height);
          const code = lib(frame.data, width, height, { inversionAttempts: "attemptBoth" });
          resolve(code && code.data ? code.data : "");
        } catch (err) {
          resolve("");
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });

  function scanPage() {
    const s2 = get();
    if (!["sales", "admin", "contractor", "worker"].includes(s2.role)) {
      return {
        title: "Scan a code",
        eyebrow: "Camera",
        html: `<div class="page-head"><div><h1>Scan a code</h1><div class="lede">Reading codes is for the crew and the office.</div></div></div><div class="card">${emptyState("Not for this login", "Sign in as the office or a crew member to use the camera.")}</div>`
      };
    }
    return {
      title: "Scan a code",
      eyebrow: "Camera",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Camera", "tiger")}${badge("Nothing uploaded", "viking")}</div>
          <h1>Scan a code</h1>
          <div class="lede">Point the phone at any code the app prints \u2014 a job, a site check-in, a crew sign-in card, a quote to sign, a shared bill \u2014 and it opens straight to the right screen. The picture is read on this device and is never sent anywhere.</div>
        </div>
        <div class="actions">${["contractor", "worker"].includes(get().role) ? "" : `<a class="btn ghost" href="#/codes">${icon("target")}Codes to show</a>`}</div>
      </div>

      <div class="grid g2">
        <div class="card">
          <div class="card-head"><h3>${icon("camera")}The camera</h3><div class="right" id="scan-live" role="status" aria-live="polite"><span class="tiny dim">Camera off</span></div></div>
          <div class="scan-frame"><video id="scan-video" playsinline muted aria-label="Camera looking for a code"></video><canvas id="scan-canvas" hidden></canvas><div class="scan-corners" aria-hidden="true"></div></div>
          <div class="btn-row mt12" style="flex-wrap:wrap">
            <button type="button" class="btn primary" data-scan-start>${icon("camera")}Start the camera</button>
            <button type="button" class="btn ghost" data-scan-stop disabled>${icon("x")}Stop</button>
            <label class="btn subtle">${icon("file")}Use a photo<input type="file" accept="image/*" capture="environment" data-scan-photo hidden></label>
          </div>
          <details class="mt12">
            <summary class="small muted">Type a code or paste a link instead</summary>
            <div class="btn-row mt8" style="flex-wrap:wrap">
              <input class="input" id="scan-manual" type="text" inputmode="url" autocomplete="off" aria-label="Paste a link or code" placeholder="https://\u2026 or #/job/TS-1042" style="min-width:220px;flex:1">
              <button type="button" class="btn subtle" data-scan-manual>${icon("check")}Read it</button>
            </div>
          </details>
          <div class="tiny dim mt10">Nothing is uploaded. On Android the browser's own code reader is used; elsewhere a small reader is fetched the first time this page opens, then kept offline.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("target")}What it read</h3><div class="right">${badge("On this device", "muted")}</div></div>
          <div id="scan-result" role="status" aria-live="polite">${scanResultHtml()}</div>
        </div>
      </div>`
    };
  }

  document.addEventListener("change", async (event) => {
    const input = event.target.closest("[data-scan-photo]");
    if (!input || !input.files || !input.files.length) return;
    const file = input.files[0];
    input.value = "";
    toast("Reading the photo", "Looking for a code in it\u2026");
    const text = await scanPhoto(file);
    if (!text) {
      SCAN.last = "";
      SCAN.error = "No code was found in that picture. Get the whole code in frame, straight on, with a little light on it.";
      scanPaint();
      return;
    }
    scanFound(text);
  });

  document.addEventListener("click", (event) => {
    const start = event.target.closest("[data-scan-start]");
    if (start) {
      event.preventDefault();
      scanStart();
      return;
    }
    const stop = event.target.closest("[data-scan-stop]");
    if (stop) {
      event.preventDefault();
      scanStop();
      return;
    }
    const again = event.target.closest("[data-scan-again]");
    if (again) {
      event.preventDefault();
      SCAN.last = "";
      SCAN.error = "";
      scanPaint();
      scanStart();
      return;
    }
    const open = event.target.closest("[data-scan-open]");
    if (open) {
      event.preventDefault();
      const href = open.getAttribute("data-scan-open") || "";
      scanStop();
      if (/^https?:/i.test(href)) location.assign(href);
      else {
        location.hash = href;
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      }
      return;
    }
    const copy = event.target.closest("[data-scan-copy]");
    if (copy) {
      event.preventDefault();
      const text = String(SCAN.last || "");
      const done = () => toast("Link copied", "Paste it anywhere you need it.");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(() => toast("Could not copy", "Select the link above and copy it by hand.", "warn"));
      else toast("Could not copy", "Select the link above and copy it by hand.", "warn");
      return;
    }
    const manual = event.target.closest("[data-scan-manual]");
    if (manual) {
      event.preventDefault();
      const field = document.getElementById("scan-manual");
      const value = String((field && field.value) || "").trim();
      if (!value) return toast("Nothing typed", "Paste a link or type the code's address.", "warn");
      scanFound(value);
    }
  });

  window.addEventListener("hashchange", () => {
    if (!String(location.hash || "").startsWith("#/scan")) scanStop();
  });
