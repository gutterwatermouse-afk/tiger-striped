  // files/js/views/cloud.js
  /* "Cloud & edge" answers the two questions a crew actually asks: is my work saved
     somewhere other than this phone, and how far away is the computer answering it.
     Both checks are read-only. The edge check asks /api/edge, which is answered by
     whichever Cloudflare data centre took the request and never touches storage. */
  var EDGE_STATE = { at: 0, ms: 0, data: null, error: "" };

  function edgePlace(data) {
    if (!data) return "";
    if (data.local) return "This computer (the office laptop)";
    const code = String(data.colo || "").toUpperCase();
    const known = (data.colos || {})[code] || [];
    const place = [data.city || known[0], data.region || known[1]].filter(Boolean).join(", ");
    return place || data.country || known[2] || "The nearest data centre";
  }

  function edgeFeel(ms) {
    if (!ms) return { label: "No answer", tone: "warn" };
    if (ms < 250) return { label: "Quick", tone: "ok" };
    if (ms < 800) return { label: "Fine", tone: "muted" };
    return { label: "Slow", tone: "warn" };
  }

  function edgeClock(ts) {
    try {
      return new Date(ts).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", second: "2-digit" });
    } catch {
      return "";
    }
  }

  function edgeLiveHtml() {
    if (!EDGE_STATE.at) return `<div class="small muted">Asking where this phone is being answered\u2026</div>`;
    if (EDGE_STATE.error) return `<div class="small warn">${esc(EDGE_STATE.error)}</div>`;
    const data = EDGE_STATE.data || {};
    const feel = edgeFeel(EDGE_STATE.ms);
    return `<div class="flex gap10" style="align-items:flex-end">
        <div class="edge-big">${EDGE_STATE.ms} ms</div>
        ${badge(feel.label, feel.tone)}
      </div>
      <div class="small mt8"><b>${esc(edgePlace(data))}</b>${data.colo ? ` <span class="tiny dim">${esc(data.colo)}</span>` : ""}</div>
      <div class="tiny dim mt4">That is the round trip from this device to the edge and back, measured just now at ${esc(edgeClock(EDGE_STATE.at))}. Lower is quicker; anything under a quarter of a second feels instant.</div>`;
  }

  function edgeTiles() {
    const data = EDGE_STATE.data || {};
    const known = Boolean(EDGE_STATE.at) && !EDGE_STATE.error;
    const tile = (title, iconName, on, blurb) => `<div class="edge-tile">
        <div class="flex gap8" style="align-items:center">${icon(iconName)}<b>${esc(title)}</b></div>
        <div class="mt6">${on === null ? badge("Not checked", "muted") : on ? badge("On", "ok") : badge("Off", "warn")}</div>
        <div class="tiny dim mt6">${blurb}</div>
      </div>`;
    return `<div class="edge-tiles">
      ${tile("Files and photos", "camera", known ? Boolean(data.storage) : null, "Job photos, signed papers and receipts are kept in the site's own file storage, not inside this browser.")}
      ${tile("Office record", "archive", known ? Boolean(data.database) : null, "The shared book of jobs, quotes and crew \u2014 the copy every phone loads when it signs in.")}
      ${tile("Live updates", "bolt", known ? Boolean(data.realtime) : null, "Messages, job chats and progress appear on the other person's screen without a refresh.")}
    </div>`;
  }

  async function edgeCheck(quiet) {
    const box = document.getElementById("edge-live");
    if (box && !quiet) box.innerHTML = `<div class="small muted">Checking\u2026</div>`;
    const started = performance.now();
    try {
      if (noServiceOn()) throw new Error("no-service-mode");
      const res = await fetch("/api/edge", { cache: "no-store", credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (res.status !== 200 || !data.ok) throw new Error(data.error || "The edge did not answer.");
      // The data centre's code is on the finished response, appended by the host.
      const ray = String(res.headers.get("cf-ray") || "").split("-").pop().toUpperCase();
      const code = String(data.colo || ray || "").toUpperCase();
      const colo = /^[A-Z]{3}$/.test(code) ? code : "";
      EDGE_STATE = { at: Date.now(), ms: Math.max(1, Math.round(performance.now() - started)), data: { ...data, colo }, error: "" };
    } catch (err) {
      EDGE_STATE = {
        at: Date.now(),
        ms: 0,
        data: null,
        error: noServiceOn()
          ? "No service mode is on. This phone is working from its saved copy; tap Sync now when cell or Wi-Fi is back."
          : navigator.onLine === false
          ? "This device is offline. The app keeps working from its own copy and catches up when signal returns."
          : "The edge did not answer just now. Nothing is lost \u2014 the app keeps working from this device."
      };
    }
    const live = document.getElementById("edge-live");
    if (live) live.innerHTML = edgeLiveHtml();
    const tiles = document.getElementById("edge-tiles");
    if (tiles) tiles.innerHTML = edgeTiles();
    const stamp = document.getElementById("edge-stamp");
    if (stamp) stamp.textContent = `Checked ${edgeClock(EDGE_STATE.at)}`;
    return EDGE_STATE;
  }

  function edgeBytes(n) {
    const v = Number(n) || 0;
    if (v < 1024) return `${v} bytes`;
    if (v < 1024 * 1024) return `${Math.round(v / 1024)} KB`;
    if (v < 1024 * 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(v < 10 * 1024 * 1024 ? 1 : 0)} MB`;
    return `${(v / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  function edgeLink() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return { label: "Not reported by this browser", detail: "" };
    const type = String(conn.type || "").toLowerCase();
    const kind = type === "wifi" ? "Wi-Fi" : type === "cellular" ? "Mobile data" : type === "ethernet" ? "Wired" : type === "none" ? "Offline" : "";
    const speed = String(conn.effectiveType || "").toUpperCase();
    const detail = [speed && `${speed} speed`, conn.downlink ? `${conn.downlink} Mbps down` : "", conn.rtt ? `${conn.rtt} ms lag` : ""].filter(Boolean).join(" \xB7 ");
    return { label: [kind, conn.saveData ? "data saver on" : ""].filter(Boolean).join(" \xB7 ") || "Connected", detail };
  }

  async function deviceInfo() {
    const box = document.getElementById("device-info");
    if (!box) return;
    const link = edgeLink();
    let usage = null;
    let quota = null;
    let persisted = null;
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usage = Number(est.usage) || 0;
        quota = Number(est.quota) || 0;
      }
    } catch {
    }
    try {
      if (navigator.storage && navigator.storage.persisted) persisted = await navigator.storage.persisted();
    } catch {
    }
    const share = usage === null ? "Not reported by this browser" : `${edgeBytes(usage)}${quota ? ` of ${edgeBytes(quota)} available` : ""}`;
    box.innerHTML = `
      <div class="edge-kv"><span>Copy kept on this device</span><b>${esc(share)}</b></div>
      <div class="edge-kv"><span>Kept through a cleanup</span><b>${persisted === null ? "Not offered by this browser" : persisted ? "Yes, protected" : "Not protected yet"}</b></div>
      <div class="edge-kv"><span>Connection</span><b>${esc(link.label)}</b>${link.detail ? `<div class="tiny dim">${esc(link.detail)}</div>` : ""}</div>
      ${persisted === false && navigator.storage && navigator.storage.persist ? `<div class="btn-row mt12"><button type="button" class="btn subtle" data-device-protect>${icon("lock")}Protect the offline copy</button></div><div class="tiny dim mt6">Protecting it stops the browser throwing the offline copy away when the device runs low on space.</div>` : ""}
      ${persisted ? `<div class="tiny dim mt8">${icon("check")}The offline copy is protected \u2014 the browser will not clear it to free up space.</div>` : ""}`;
  }

  function cloudPage() {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return {
        title: "Cloud & edge",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Cloud &amp; edge</h1><div class="lede">Connection status is part of the office.</div></div></div><div class="card">${emptyState("Office only", "Sign in as a sales associate or administrator to see the connection status.")}</div>`
      };
    }
    const on = cloudIsOn();
    const rev = remoteRevision();
    const dirty = cloudDirty();
    setTimeout(() => {
      if (document.getElementById("edge-live")) edgeCheck(true);
      if (document.getElementById("device-info")) deviceInfo();
    }, 80);
    return {
      title: "Cloud & edge",
      eyebrow: "Where it runs",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Cloud", "tiger")}${badge("Edge", "viking")}${on ? badge("Saving to the office copy", "ok") : badge("This device only", "warn")}</div>
          <h1>Cloud &amp; edge</h1>
          <div class="lede">The app is answered by the site's own server or its edge network from the point nearest the phone that opened it, and the shared records \u2014 jobs, quotes, photos, signatures \u2014 sit in the site's own storage. This page shows what answered you and whether the work on this device has reached the office copy.</div>
        </div>
        <div class="actions">
          <button type="button" class="btn primary" data-edge-check>${icon("bolt")}Check now</button>
        </div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("archive")}Is the work saved?</h3><div class="right">${on ? badge("Cloud on", "ok") : badge("Cloud off", "warn")}</div></div>
          <div class="edge-kv"><span>Save number in the cloud</span><b>${rev ? `#${numFmt(rev)}` : "Not read yet"}</b></div>
          <div class="edge-kv"><span>Changes on this device</span><b>${dirty ? "Waiting to go up" : "Nothing waiting"}</b></div>
          <div class="edge-kv"><span>Saved on this device</span><b>Always, straight away</b></div>
          <div class="small muted mt10">${dirty ? "Something changed on this device a moment ago. It goes up on its own within a second or two; the button below sends it immediately." : "Everything on this device is already in the office copy. Every change saves here first, then goes up, so a basement or a dead zone never loses work."}</div>
          <div class="btn-row mt12">
            <button type="button" class="btn subtle" data-edge-save>${icon("download")}Send my copy now</button>
            <a class="btn ghost" href="#/setup">${icon("settings")}Company setup</a>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("pin")}Where it is answered</h3><div class="right"><span class="tiny dim" id="edge-stamp">${EDGE_STATE.at ? `Checked ${edgeClock(EDGE_STATE.at)}` : "Checking\u2026"}</span></div></div>
          <div class="edge-live" id="edge-live">${EDGE_STATE.at ? edgeLiveHtml() : `<div class="small muted">Asking where this phone is being answered\u2026</div>`}</div>
          <div class="small muted mt12">The check above names the computer or edge centre that answered this phone. A local office server is answered on the office computer; the hosted app is answered from a nearby data centre, so a phone in Alberta does not wait on a machine far away.</div>
        </div>
      </div>

      ${noServiceCardHtml()}

      <div class="card mb18">
        <div class="card-head"><h3>${icon("shield")}What is switched on</h3><div class="right">${badge("Checked live", "muted")}</div></div>
        <div id="edge-tiles">${edgeTiles()}</div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("lock")}This device</h3><div class="right">${badge("Local copy", "muted")}</div></div>
        <div id="device-info"><div class="small muted">Reading this device\u2026</div></div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>${icon("download")}Get it on this phone</h3><div class="right">${isInstalled() ? badge("Installed", "ok") : badge("Free", "muted")}</div></div>
        <div class="small muted">Installed, it opens full screen with its own icon and no browser bar, and it still opens in a basement or a dead zone from the copy saved on the device. The same app installs on an iPhone, an Android phone, a tablet, a Windows laptop, a Mac or a Chromebook \u2014 nothing separate to download from a store.</div>
        <div class="edge-kv"><span>iPhone or iPad ${isIos() ? badge("This device", "tiger") : ""}</span><b>Share \u2192 Add to Home Screen</b></div>
        <div class="edge-kv"><span>Android</span><b>Browser menu \u2192 Install app</b></div>
        <div class="edge-kv"><span>Windows, Mac or Chromebook</span><b>The install icon in the address bar</b></div>
        <div class="tiny dim mt8">Once it is on the home screen, press and hold the icon for <b>Today</b>, <b>Jobs</b>, <b>Codes</b> and <b>Cloud &amp; edge</b>.</div>
        <div class="btn-row mt12">
          ${isInstalled() ? `<span class="small muted">${icon("check")}Running as an installed app on this device.</span>` : `<button type="button" class="btn primary" data-install-here>${icon("download")}Install it here</button>`}
          <button type="button" class="btn ghost" data-install-steps>${icon("eye")}Show me how</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>${icon("mail")}Email and receipt photos</h3><div class="right">${badge("Works on the phone", "ok")}</div></div>
        <div class="small muted">Two jobs are set up in the office, not on this device:</div>
        <div class="edge-kv"><span>Email straight from the app</span><b>Office mailbox over SMTP, or a Resend key</b></div>
        <div class="edge-kv"><span>Reading a photo of a receipt</span><b>On the phone, no AI key needed</b></div>
        <div class="tiny dim mt8">Email sends from the office's own mailbox over SMTP with no API key, or through Resend when its key is added. Until one is connected, messages are kept in the site's email log and not delivered, and quotes and bills go out by the share link, by text or by printing. Receipt photos are read on the device when the server reader is not used. With no company AI key, the server reader can send the picture to a free public third-party provider outside Tiger Striped. With a company AI key, the server reader uses only your provider and no free public AI provider is used; if it cannot answer, the phone reader runs instead.</div>
      </div>`
    };
  }

  document.addEventListener("click", (event) => {
    const check = event.target.closest("[data-edge-check]");
    if (check) {
      event.preventDefault();
      edgeCheck();
      return;
    }
    const protect = event.target.closest("[data-device-protect]");
    if (protect) {
      event.preventDefault();
      if (!navigator.storage || !navigator.storage.persist) return toast("This browser cannot protect the copy", "The copy still works; it just may be cleared when space runs out.", "warn");
      navigator.storage.persist().then((granted) => {
        deviceInfo();
        toast(granted ? "Offline copy protected" : "Not protected yet", granted ? "The browser will keep the app's copy on this device." : "The browser declined for now. It often agrees once the app is installed.", granted ? "ok" : "warn");
      }).catch(() => toast("Could not protect the copy", "The copy still works on this device.", "warn"));
      return;
    }
    const installHere = event.target.closest("[data-install-here]");
    if (installHere) {
      event.preventDefault();
      runInstall();
      return;
    }
    const installSteps = event.target.closest("[data-install-steps]");
    if (installSteps) {
      event.preventDefault();
      showInstallGuide();
      return;
    }
    const send = event.target.closest("[data-edge-save]");
    if (send) {
      event.preventDefault();
      save();
      if (!cloudIsOn()) {
        toast("Cloud is switched off on this device", "The work is saved on this device only.", "warn");
        return;
      }
      pushCloud();
      toast("Sending your copy", "The office record picks up the newest save within a second or two.");
    }
  });
