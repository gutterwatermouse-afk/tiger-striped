  // files/js/app.js
  var INSTALL_DISMISS_KEY = "tsf-install-dismissed-at";
  var INSTALL_HIDDEN_MS = 14 * 24 * 60 * 60 * 1e3;
  var installPrompt = typeof window !== "undefined" && window.__tsfInstallPrompt || null;
  var isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var QA_OWNER_EMAIL = "qa.owner@example.com";
  var QA_CUSTOMER_EMAIL = "qa.customer@example.com";
  var QA_UNDO_KEY = "tsf-qa-session-undo-v1";
  var QA_REDO_KEY = "tsf-qa-session-redo-v1";
  var QA_LAST_KEY = "tsf-qa-last-screen-v1";
  var QA_LAST_BASE = "tsf-qa-last-screen-v2";
  /* The last screen that threw, kept only in memory so the error card can hand
     the office a short brief without guessing from the console. */
     var lastViewError = null;
  /* One short note per build, written into the office bell like any other
     notification: unread, openable, and marked read when the office is done. */
  /* A screen that breaks on a device writes one short line to the office, so the
     fault is fixed from a list instead of from a story. The same message from the
     same screen is counted once per page, and no page sends more than ten lines. */
  var errorNotesSeen = /* @__PURE__ */ Object.create(null);
  var errorNotesSent = 0;
  var noteError = (kind, message, where) => {
    const text = String(message || "").trim().slice(0, 200);
    if (!text || typeof fetch !== "function") return;
    const at = String(where || location.hash || "").slice(0, 120);
    const key = `${kind}|${text}|${at}`;
    if (errorNotesSeen[key] || errorNotesSent >= 10) return;
    errorNotesSeen[key] = true;
    errorNotesSent += 1;
    try {
      fetch("/api/errors", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text, where: at, kind, agent: String(navigator.userAgent || "").slice(0, 120) })
      }).catch(() => null);
    } catch {
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("error", (event) => noteError("script", event.message, location.hash));
    window.addEventListener("unhandledrejection", (event) => {
      const reason = event.reason;
      noteError("promise", reason && reason.message ? reason.message : String(reason || "A promise failed"), location.hash);
    });
  }
  /* The office release note follows the newest build note, so its words are
     always the current build instead of an old one left in the code. */
  var latestBuildNote = () => {
    const list = typeof WHATS_NEW_BUILDS !== "undefined" && Array.isArray(WHATS_NEW_BUILDS) ? WHATS_NEW_BUILDS : [];
    return list.find((b) => b && b.id) || null;
  };
  var currentBuildId = () => String((latestBuildNote() || {}).id || "tb789");
  var releaseNote = () => {
    const latest = latestBuildNote();
    const build = currentBuildId();
    return {
      id: `REL-${build}`,
      title: `Build ${build} is live`,
      body: String((latest && (latest.summary || latest.title)) || "A new Tiger Striped build is live."),
      icon: "spark",
      link: "#/whats-new"
    };
  };
  var seedReleaseNote = (s2) => {
    if (!s2 || !Array.isArray(s2.alerts)) return;
    if (!["admin", "sales"].includes(s2.role) || s2.auth?.signedOut) return;
    const note = releaseNote();
    if (s2.alerts.some((a) => a.id === note.id)) return;
    s2.alerts.unshift({ id: note.id, tone: "ok", title: note.title, body: note.body, at: (/* @__PURE__ */ new Date()).toISOString(), read: false, icon: note.icon, link: note.link, roles: ["admin", "sales"], kind: "release", contractorId: "", customerEmail: "", salesId: "", salesEmail: "", action: null });
    save();
  };
  /* Each new feature in the build notes sends one email to the owner. The build
     id is kept on the office record, so another device does not send it again. */
  var featureEmailRunning = false;
  async function emailFeatureUpdate(force = false) {
    if (featureEmailRunning || typeof deliverEmail !== "function" || typeof WHATS_NEW_BUILDS === "undefined" || !Array.isArray(WHATS_NEW_BUILDS) || !WHATS_NEW_BUILDS.length) return false;
    const s2 = get();
    if (!s2 || s2.role !== "admin" || s2.auth?.signedOut) return false;
    if (s2.qaSession || String(s2.ownerEmail || "").toLowerCase() === QA_OWNER_EMAIL) return false;
    const latest = WHATS_NEW_BUILDS[0] || {};
    const id = String(latest.id || "").trim();
    if (!id) return false;
    const sent = Array.isArray(s2.featureEmailLog) ? s2.featureEmailLog : [];
    if (!force && s2.emailSettings && s2.emailSettings.featureUpdates === false) return false;
    if (!force && sent.some((row) => row && row.id === id)) return false;
    featureEmailRunning = true;
    try {
      const to = typeof OWNER_EMAIL === "string" && OWNER_EMAIL ? OWNER_EMAIL : "gutterwatermouse@gmail.com";
      const subject = `New Tiger Striped feature · ${id}: ${latest.title || "Feature update"}`;
      const points = (Array.isArray(latest.points) ? latest.points : []).filter(Boolean).map((point) => `- ${point}`);
      const link = typeof location !== "undefined" && /^https?:/i.test(location.origin || "") ? `${location.origin}/#/whats-new` : "";
      const text = [
        "Hi,",
        "",
        "A new feature is live in Tiger Striped.",
        "",
        `${id} · ${latest.date || ""} · ${latest.title || "Feature update"}`,
        "",
        String(latest.summary || "").trim(),
        points.length ? "What changed:" : "",
        ...points,
        link ? `Open What's new: ${link}` : "",
        "Tiger Striped",
      ].filter((line, index, list) => line || (index > 0 && list[index - 1])).join("\n");
      const out = await deliverEmail({ to, subject, text });
      if (!out || !out.ok) return false;
      const current = get();
      const log = Array.isArray(current.featureEmailLog) ? current.featureEmailLog.slice() : [];
      const already = log.some((row) => row && row.id === id);
      if (force || !already) {
        log.unshift({ id, to, subject, at: new Date().toISOString(), emailId: out.id && out.id !== true ? String(out.id) : "", mode: out.mode || "", resent: Boolean(force && already) });
        current.featureEmailLog = log.slice(0, 80);
        if (typeof save === "function") save();
      }
      return { ok: true, id, to, mode: out.mode || "" };
    } catch (err) {
      console.warn("The feature update email could not be sent", err);
      return false;
    } finally {
      featureEmailRunning = false;
    }
  }
  /* The pin being dragged and the click that follows it, so a drag reorders
     without opening the action under the finger. */
  var quickDrag = null;
  var quickSuppressClickUntil = 0;
  var isQaPreview = () => ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) || /\.freebuff\.site$/i.test(location.hostname);
  /* The local QA browser can feel the same haptics and redraw the same screen
     the app does, so the once-per-action check can prove itself there. */
  if (isQaPreview()) {
    window.__tsfHaptic = (pattern) => haptic(pattern);
    window.__tsfRender = () => render();
  }
  var qaSwitchVisible = (s2) => isQaPreview() && Boolean(s2.qaSession || s2.ownerEmail === QA_OWNER_EMAIL || String(s2.customerSession || "").toLowerCase() === QA_CUSTOMER_EMAIL);
  /* Screens cross-fade through the platform's own View Transitions API where the
     browser has it, so a tap feels like a native app rather than a redraw. Any
     device without it, or with motion turned down, just gets the instant swap. */
  var paintedOnce = false;
  /* The last screen that was drawn. A new screen starts at the top of the page;
     the same screen drawn again (a save, a fold, a quiet refresh) keeps its place. */
  var lastViewKey = "";
  /* The page part of the key, without the query: a tab or filter in the address
     of the same screen is not a new page and keeps the reader's place. */
  var lastPageKey = "";
  /* A fresh open starts at the top too: the browser must not put the page back
     where it was left on the last visit. */
  try {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  } catch (err) {
    /* an older browser simply keeps its own habit */
  }
  /* A new screen starts at the top. Once the reader starts to scroll (a wheel, a
     finger, a key), nothing on the page pulls it back to the top. */
  var userScrollSeq = 0;
  var noteUserScroll = () => {
    userScrollSeq += 1;
  };
  ["wheel", "touchmove", "pointerdown", "mousedown"].forEach((ev) => {
    window.addEventListener(ev, noteUserScroll, { passive: true, capture: true });
  });
  window.addEventListener("keydown", (e) => {
    if (/^(ArrowDown|ArrowUp|PageDown|PageUp|Home|End| )$/.test(String(e.key || ""))) noteUserScroll();
  }, { passive: true });
  /* A quiet redraw asked for while the reader scrolls the same screen waits for
     the thumb to stop, so the screen is never rebuilt under a moving scroll. */
  var scrollQuietRender = false;
  var scrollQuietTimer = 0;
  /* A quiet redraw must not wipe a field a person is typing in. Wait until the
     field loses focus before the screen is rebuilt. */
  function fieldBeingEdited() {
    const el = typeof document !== 'undefined' ? document.activeElement : null;
    return Boolean(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''));
  }
  function cancelScrollQuietRender() {
    scrollQuietRender = false;
    clearTimeout(scrollQuietTimer);
  }
  function flushScrollQuietRender() {
    if (!scrollQuietRender) return;
    if (fieldBeingEdited() || (typeof lastFieldTouch === 'number' && Date.now() - lastFieldTouch < 3500)) {
      clearTimeout(scrollQuietTimer);
      scrollQuietTimer = setTimeout(flushScrollQuietRender, 350);
      return;
    }
    scrollQuietRender = false;
    render();
  }
  ["pointerdown", "mousedown", "keydown", "input", "change"].forEach((ev) => {
    document.addEventListener(ev, cancelScrollQuietRender, true);
  });
  /* True while the page is being scrolled, and the time of the last scroll
     step. A plain flag, not a class on the page root: a class on the root
     restyles every element on a long phone page, which froze the start and
     the end of each scroll. */
  var pageScrolling = false;
  var lastScrollAt = 0;
  var pageTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const main = document.getElementById("view");
    if (main && main.scrollTop) main.scrollTop = 0;
  };
  /* The side menu is its own scroll box. A redraw replaces the shell, which
     used to send the menu back to the top. Hold its place, and keep the active
     portal in view when the menu has room to show it. */
  var sidebarScrollTop = 0;
  /* Side menu bars the reader has opened. They stay open through redraws so the
     menu keeps its height and scroll place; the open page's own bar always opens. */
  var navOpenKeys = /* @__PURE__ */ new Set();
  function rememberNavOpen() {
    const side = document.querySelector("#app .sidebar");
    if (!side) return;
    navOpenKeys = /* @__PURE__ */ new Set([...side.querySelectorAll(".nav-fold[open]")].map((d) => d.dataset.navGroup).filter(Boolean));
  }
  function restoreSidebarScroll() {
    const side = document.querySelector("#app .sidebar");
    if (!side) return;
    const max = Math.max(0, side.scrollHeight - side.clientHeight);
    side.scrollTop = Math.max(0, Math.min(sidebarScrollTop, max));
    const active = side.querySelector(".nav a.active");
    if (active) {
      const box = side.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      const pad = 10;
      if (item.top < box.top + pad) side.scrollTop = Math.max(0, side.scrollTop + (item.top - box.top - pad));
      else if (item.bottom > box.bottom - pad) side.scrollTop = Math.min(max, side.scrollTop + (item.bottom - box.bottom + pad));
    }
    sidebarScrollTop = side.scrollTop;
  }
  document.addEventListener("scroll", (e) => {
    if (e.target && e.target.classList && e.target.classList.contains("sidebar")) sidebarScrollTop = e.target.scrollTop;
  }, true);
  var isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent || "") || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  /* ---- signed-in devices -------------------------------------------------
     One record per device that signed in, kept with the account so every
     device can see it. The id of the device you are on lives in auth, which
     never leaves this browser. Signing out another device marks its record
     revoked, and that device closes its session the next time it opens. */
  var deviceLabel = () => {
    const ua = navigator.userAgent || "";
    const kind = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android phone" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : /Linux/.test(ua) ? "Linux computer" : "Browser";
    const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "browser";
    return `${kind} \xB7 ${browser}`;
  };
  var liveSession = (s2) => {
    if (!s2.auth || !s2.auth.onboarded || s2.auth.signedOut) return false;
    if (s2.role === "customer" && !s2.customerSession) return false;
    return true;
  };
  var sessionIdOf = (s2 = get()) => {
    if (!s2.auth || typeof s2.auth !== "object") return "";
    if (!s2.auth.sessionId) s2.auth.sessionId = `S-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    return s2.auth.sessionId;
  };
  var trackSession = () => {
    const s2 = get();
    if (!liveSession(s2)) return;
    const id = sessionIdOf(s2);
    if (!id) return;
    s2.sessions = Array.isArray(s2.sessions) ? s2.sessions.filter((x) => x && x.id) : [];
    const now = Date.now();
    const email = String(s2.auth.email || s2.profile?.email || "");
    const mine = s2.sessions.find((x) => x.id === id);
    if (!mine) {
      s2.sessions.unshift({ id, device: deviceLabel(), at: new Date(now).toISOString(), seen: new Date(now).toISOString(), email, role: s2.role || "" });
      if (s2.sessions.length > 20) s2.sessions.length = 20;
      save();
      return;
    }
    if (!mine.seen || now - new Date(mine.seen).getTime() > 10 * 60 * 1e3) {
      mine.seen = new Date(now).toISOString();
      mine.email = email || mine.email;
      mine.role = s2.role || mine.role;
      save();
    }
  };
  /* A device whose session was closed elsewhere signs itself out when it opens. */
  var enforceSession = () => {
    const s2 = get();
    if (!liveSession(s2) || !s2.auth.sessionId) return false;
    const revoked = Array.isArray(s2.sessionRevoked) ? s2.sessionRevoked : [];
    if (!revoked.includes(s2.auth.sessionId)) return false;
    const id = s2.auth.sessionId;
    s2.sessions = (Array.isArray(s2.sessions) ? s2.sessions : []).filter((x) => x && x.id !== id);
    s2.customerSession = null;
    s2.remote = null;
    s2.auth = { ...s2.auth, signedOut: true };
    delete s2.auth.sessionId;
    save();
    return true;
  };
  /* The account rows and open sessions a closed account leaves behind. The
     company books keep the jobs, invoices and audit trail; the person's login,
     roster row, photo and any open session are removed. */
  var purgeAccountRecords = (s2, email) => {
    const key = String(email || "").trim().toLowerCase();
    if (!key) return { sessions: 0 };
    const drop = (list) => Array.isArray(list) ? list.filter((x) => String(x && x.email || "").toLowerCase() !== key) : list;
    /* A row this action removes is named here, so a save can tell the office to
       delete it. A row that is merely missing from a page is never named. */
    const dropNamed = (list, collection) => {
      if (!Array.isArray(list)) return list;
      const keep = [];
      for (const x of list) {
        if (String(x && x.email || "").toLowerCase() === key) {
          if (x && x.id && typeof rowRemoved === "function") rowRemoved(collection, x.id);
          continue;
        }
        keep.push(x);
      }
      return keep;
    };
    s2.staffAccounts = drop(s2.staffAccounts);
    s2.customers = dropNamed(s2.customers, "customers");
    if (s2.roofing) {
      s2.roofing.contractors = dropNamed(s2.roofing.contractors, "roofingContractors");
      s2.roofing.salesStaff = drop(s2.roofing.salesStaff);
    }
    const gone = (Array.isArray(s2.sessions) ? s2.sessions : []).filter((x) => x && String(x.email || "").toLowerCase() === key).map((x) => x.id);
    s2.sessions = (Array.isArray(s2.sessions) ? s2.sessions : []).filter((x) => !x || String(x.email || "").toLowerCase() !== key);
    s2.sessionRevoked = Array.isArray(s2.sessionRevoked) ? s2.sessionRevoked : [];
    gone.forEach((id) => {
      if (id && !s2.sessionRevoked.includes(id)) s2.sessionRevoked.push(id);
    });
    if (s2.photos && typeof s2.photos === "object") Object.keys(s2.photos).forEach((k) => {
      if (k === key) delete s2.photos[k];
    });
    return { sessions: gone.length };
  };
  var closeOwnSession = (s2) => {
    const id = s2.auth?.sessionId;
    if (!id) return;
    s2.sessions = (Array.isArray(s2.sessions) ? s2.sessions : []).filter((x) => x && x.id !== id);
    delete s2.auth.sessionId;
  };
  var hideInstallBanner = (remember3) => {
    const el = document.getElementById("install-banner");
    if (el) el.remove();
    if (!remember3) return;
    try {
      localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
    } catch {
    }
  };
  var installBannerDismissed = () => {
    try {
      const at = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
      return at > 0 && Date.now() - at < INSTALL_HIDDEN_MS;
    } catch {
      return false;
    }
  };
  var syncInstallBanner = () => {
    if (typeof document === "undefined" || !document.body) return;
    if (isInstalled()) {
      hideInstallBanner(false);
      return;
    }
    if (installBannerDismissed()) {
      const el2 = document.getElementById("install-banner");
      if (el2) el2.remove();
      return;
    }
    /* tb862: the install offer lives in the dock bar with the other controls, so
       it is always appended outside the page (never inside the stacked page view,
       where the dock bar would hide it). */
    const phone = window.innerWidth <= 640;
    const host = document.body;
    const existing = document.getElementById("install-banner");
    if (existing) {
      if (existing.parentElement !== host) host.appendChild(existing);
      return;
    }
    const ios = isIos();
    const el = document.createElement("div");
    el.id = "install-banner";
    el.className = phone ? "install-banner inline" : "install-banner";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Install Tiger Striped");
    el.innerHTML = `<img class="install-banner-tile" src="./icons/logo-192.png?v=ts3" alt="" width="28" height="28" decoding="async" loading="lazy">
    <div class="install-banner-copy"><b>${ios ? "Add to Home Screen" : "Install app"}</b></div>
    <button type="button" class="install-banner-go" data-install-go aria-label="${ios ? "Show me how to add Tiger Striped to your home screen" : "Install Tiger Striped"}">${ios ? "Show me" : "Install"}</button>
    <button type="button" class="install-banner-close" data-install-later aria-label="Dismiss install prompt" title="Dismiss">\xD7</button>`;
    el.querySelector("[data-install-go]").addEventListener("click", () => {
      hideInstallBanner(false);
      runInstall();
    });
    el.querySelector("[data-install-later]").addEventListener("click", () => {
      hideInstallBanner(true);
    });
    host.appendChild(el);
  };
  var splashLifted = false;
  var liftSplash = () => {
    if (splashLifted || typeof document === "undefined") return;
    splashLifted = true;
    const el = document.getElementById("tsf-splash");
    if (!el) return;
    const shownFor = Date.now() - (window.__tsfSplashAt || Date.now());
    window.setTimeout(() => {
      if (window.__tsfSplashFallback) clearTimeout(window.__tsfSplashFallback);
      document.documentElement.classList.add("tsf-splash-done");
      window.setTimeout(() => el.remove(), 220);
    }, Math.max(0, 140 - shownFor));
  };
  var captureInstallPrompt = (event) => {
    if (!event) return;
    try {
      event.preventDefault();
    } catch {
    }
    installPrompt = event;
    window.__tsfInstallPrompt = event;
    syncInstallBanner();
  };
  window.addEventListener("beforeinstallprompt", captureInstallPrompt);
  window.addEventListener("tsf-install-prompt-ready", () => captureInstallPrompt(window.__tsfInstallPrompt));
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    window.__tsfInstallPrompt = null;
    hideInstallBanner(false);
    toast("Tiger Striped installed", "Open it from your home screen like any other app.");
    render();
  });
  var registerServiceWorker = () => {
    if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;
    /* The shell is registered under the build id. The plain address could be a
       copy the browser or the CDN still held from an earlier build, which left
       an installed app on the first build it ever cached. */
    const build = currentBuildId();
    const url = build ? `./sw.${build}.js` : "./sw.js";
    const register = () => navigator.serviceWorker.register(url).catch(() => null);
    register().then((reg) => {
      if (reg) setTimeout(() => reg.update().catch(() => null), 6e4);
      else setTimeout(() => { register(); }, 4e3);
    });
  };
  if (document.readyState === "complete") registerServiceWorker();
  else window.addEventListener("load", registerServiceWorker, { once: true });
  var DAILY_LOGIN_MS = 24 * 60 * 60 * 1e3;
  function dailyLoginDue(s2 = get()) {
    if (!s2?.auth?.onboarded || s2.auth.signedOut) return false;
    const last = Date.parse(s2.auth.lastLogin || "");
    return Number.isFinite(last) && Date.now() - last >= DAILY_LOGIN_MS;
  }
  function requireDailyLogin() {
    const s2 = get();
    if (!dailyLoginDue(s2)) return false;
    if (s2.role === "customer") s2.customerSession = null;
    s2.auth = { ...s2.auth || {}, signedOut: true, loginDue: true };
    save();
    return true;
  }
  var checkNotifications = () => {
    if (requireDailyLogin()) {
      render();
      return;
    }
    scanMessages();
    scanAlerts();
    notifyTomorrowAppointments();
  };
  window.addEventListener("focus", checkNotifications);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkNotifications();
  });
  var ROUTES = {
    today: { view: today, nav: "today" },
    "whats-new": { view: whatsNew, nav: "whats-new" },
    money: { view: moneyPage, nav: "money" },
    "owner-dashboard": { view: ownerDashboard, nav: "owner-dashboard" },
    insights: { view: aiInsightsPage, nav: "insights" },
    schedule: { view: schedulePage, nav: "schedule" },
    dispatch: { view: dispatchPage, nav: "dispatch" },
    roof3d: { view: roof3dPage, nav: "roof3d" },
    "roof-finishes": { view: roofFinishesPage, nav: "roofing" },
    "data-tools": { view: dataTools, nav: "data-tools" },
    setup: { view: setup, nav: "setup" },
    onboarding: { view: onboardingPlanPage, nav: "onboarding" },
    "email-settings": { view: emailSettingsPage, nav: "email-settings" },
    inbox: { view: inbox, nav: "inbox" },
    "customer-timeline": { view: customerTimeline, nav: "customer-timeline" },
    welcome: { view: index3, nav: "welcome" },
    pricing: { view: pricingPage, nav: "pricing" },
    booking: { view: bookingPage, nav: "booking" },
    calculator: { view: costCalcPage, nav: "calculator" },
    rhino: { view: index4, nav: "rhino" },
    honeybadger: { view: index5, nav: "honeybadger" },
    solar: { view: index6, nav: "solar" },
    hvac: { view: index7, nav: "hvac" },
    electrical: { view: index8, nav: "electrical" },
    plumbing: { view: index9, nav: "plumbing" },
    steam: { view: index10, nav: "steam" },
    carpentry: { view: index11, nav: "carpentry" },
    drywall: { view: index12, nav: "drywall" },
    welding: { view: index13, nav: "welding" },
    windows: { view: index14, nav: "windows" },
    eavestrough: { view: eavestrough, nav: "eavestrough" },
    painting: { view: painting, nav: "painting" },
    insulation: { view: insulation, nav: "insulation" },
    concrete: { view: concrete, nav: "concrete" },
    "auction-portal": { view: auctionPortal, nav: "auction-portal" },
    contractors: { view: contractorsRoster, nav: "contractors" },
    "xp-leaderboard": { view: xpLeaderboard, nav: "xp-leaderboard" },
    partners: { view: partnersPortal, nav: "partners" },
    "main-partner": { view: mainPartnerPage, nav: "main-partner" },
    "outside-partner": { view: outsidePartnerPage, nav: "main-partner" },
    reviews: { view: reviewsPage, nav: "reviews" },
    olympics: { view: index18, nav: "olympics" },
    contractor: { view: contractorProfile, nav: "contractors" },
    roofing: { view: () => isGuestView(get(), "roofing") ? publicRoofingPage() : index(), nav: "roofing" },
    map: { view: jobMap, nav: "map" },
    auctions: { view: auctions, nav: "auctions" },
    "bid-rules": { view: bidRulesPage, nav: "auctions" },
    job: { view: job, nav: "auctions" },
    "measure-roof": { view: roofPhotoMeasure, nav: "work-orders" },
    codes: { view: codesPage, nav: "codes" },
    cloud: { view: cloudPage, nav: "cloud" },
    privacy: { view: privacyPage, nav: "privacy" },
    devices: { view: devicesPage, nav: "devices" },
    erasure: { view: erasurePage, nav: "erasure" },
    errors: { view: errorsPage, nav: "errors" },
    monitor: { view: monitorPage, nav: "monitor" },
    "api-access": { view: apiAccessPage, nav: "api-access" },
    "custom-fields": { view: customFieldsPage, nav: "custom-fields" },
    approvals: { view: approvalsPage, nav: "approvals" },
    jobber: { view: jobberPage, nav: "jobber" },
    incident: { view: incidentPage, nav: "incident" },
    status: { view: statusPage, nav: "status" },
    security: { view: securityPage, nav: "security" },
    dpa: { view: dpaPage, nav: "dpa" },
    location: { view: locationPage, nav: "location" },
    vendors: { view: vendorPage, nav: "vendors" },
    dependencies: { view: dependencyPage, nav: "dependencies" },
    pci: { view: pciPage, nav: "pci" },
    gdpr: { view: gdprPage, nav: "gdpr" },
    policies: { view: policiesPage, nav: "policies" },
    encryption: { view: encryptionPage, nav: "encryption" },
    accessibility: { view: accessibilityPage, nav: "accessibility" },
    trust: { view: trustPage, nav: "trust" },
    questionnaire: { view: questionnairePage, nav: "questionnaire" },
    "change-log": { view: changeLogPage, nav: "change-log" },
    scan: { view: scanPage, nav: "scan" },
    disputes: { view: customerDisputes, nav: "disputes" },
    contract: { view: contract, nav: "job" },
    "contractor-agreement": { view: contractorAgreement, nav: "job" },
    "jobs-in-progress": { view: () => get().role === "worker" ? crewJobList("active") : currentJobs(), nav: "jobs-in-progress" },
    estimator: { view: () => estimatorPortal("estimate"), nav: "work-orders" },
    "work-orders": { view: () => get().role === "worker" ? crewJobList("all") : estimatorPortal("work"), nav: "work-orders" },
    "supplier-prices": { view: supplierPricesPage, nav: "supplier-prices" },
    "saved-work-orders": { view: savedWorkOrders, nav: "saved-work-orders" },
    "manual-estimate": { view: manualEstimate, nav: "work-orders" },
    "customer-tickets": { view: customerTickets, nav: "customer-tickets" },
    "sales-leaderboard": { view: salesLeaderboard2, nav: "sales-leaderboard" },
    "contractor-apply": { view: contractorApply, nav: "contractor-apply" },
    "driver-apply": { view: driverApplyPage, nav: "driver-apply" },
    "contractor-applications": { view: foremanApplications, nav: "contractor-applications" },
    interview: { view: interview, nav: "contractor-applications" },
    "roofing-documents": { view: documents, nav: "roofing-documents" },
    "insurance-portal": { view: insurancePortal, nav: "insurance-portal" },
    insurance: { view: insurancePortal, nav: "insurance-portal" },
    receipts: { view: receipts, nav: "receipts" },
    "escrow-register": { view: escrowRegister, nav: "escrow-register" },
    escrow: { view: escrowRegister, nav: "escrow-register" },
    "partner-receipts": { view: partnerReceipts, nav: "partner-receipts" },
    books: { view: partnerBooks, nav: "books" },
    "material-buyback": { view: materialBuyBack, nav: "material-buyback" },
    subscriptions: { view: subscriptions, nav: "subscriptions" },
    quote: { view: quote, nav: "quote" },
    ballpark: { view: ballparkPage, nav: "ballpark" },
    support: { view: index2, nav: "support" },
    help: { view: helpCenterPage, nav: "help" },
    audit: { view: audit, nav: "audit" },
    usage: { view: usagePage, nav: "usage" },
    roles: { view: rolesPage, nav: "roles" },
    team: { view: team, nav: "team" },
    simulation: { view: simulationPage, nav: "simulation" },
    "access-review": { view: accessReview, nav: "team" },
    "admin-edit": { view: adminEdit, nav: "admin-edit" },
    catalogue: { view: index16, nav: "catalogue" },
    assets: { view: assets, nav: "assets" },
    quotes: { view: () => estimatorPortal("requests"), nav: "work-orders" },
    "quote-view": { view: sharedQuote, nav: "quote-portal" },
    "partner-money": { view: partnerMoney, nav: "partner-money" },
    "quote-portal": { view: () => estimatorPortal("quotes"), nav: "quote-portal" },
    accounting: { view: accounting, nav: "accounting" },
    payroll: { view: payrollPage, nav: "payroll" },
    reno: { view: reno, nav: "reno" },
    "accounting-portal": { view: accountingPortal, nav: "accounting-portal" },
    morning: { view: ownerMorning, nav: "morning" },
    "health-safety": { view: healthSafety, nav: "health-safety" },
    "purchase-orders": { view: purchaseOrders, nav: "purchase-orders" },
    "sales-den": { view: salesDen, nav: "sales-den" },
    "sales-customers": { view: salesCustomers, nav: "sales-customers" },
    "sales-customer": { view: salesCustomers, nav: "sales-customers" },
    messenger: { view: messenger, nav: "messenger" },
    "make-the-sale": { view: index17, nav: "make-the-sale" },
    customer: { view: index15, nav: "customer-welcome" },
    "customer-inside": { view: inside, nav: "customer-inside" },
    "customer-stats": { view: stats, nav: "customer-stats" },
    "customer-help": { view: help, nav: "customer-help" },
    "customer-contracts": { view: contracts, nav: "customer-contracts" },
    "customer-estimates": { view: yourEstimates, nav: "customer-estimates" },
    "customer-3d": { view: customer3dPage, nav: "customer-3d" },
    "customer-progress": { view: progress, nav: "customer-progress" },
    "customer-documents": { view: documents2, nav: "customer-documents" },
    "customer-disputes": { view: disputes, nav: "customer-disputes" },
    "customer-auctions": { view: auctions2, nav: "customer-auctions" },
    "customer-contractor": { view: contractorCard, nav: "customer-contractor" },
    "customer-sales": { view: salesContactPage, nav: "customer-sales" },
    "contractor-customer": { view: contractorCustomer, nav: "jobs-in-progress" },
    "job-chat": { view: crewChat, nav: "job-chat" },
    crew: { view: crewPortal, nav: "crew" },
    checkin: { view: siteCheckin, nav: "checkin" },
    "on-site": { view: onSiteToday, nav: "on-site" },
    market: { view: marketPage, nav: "market" },
    "tigers-pawn": { view: tigersPawnPage, nav: "tigers-pawn" },
    "tiger-store": { view: tigerStorePage, nav: "tiger-store" },
    "office-store": { view: officeStoreAdminPage, nav: "office-store" },
    premium: { view: premiumStorefrontPage, nav: "premium" },
    "premium-product": { view: premiumProductPage, nav: "premium" },
    product: { view: tigerStoreProductPage, nav: "tiger-store" },
    advertising: { view: advertisingPage, nav: "advertising" },
    "tiger-store-track": { view: tigerStoreTrackPage, nav: "tiger-store-track" },
    "gift-card": { view: giftCardPage, nav: "gift-card" },
    "market-ledger": { view: marketLedgerPage, nav: "market-ledger" },
    "tool-delivery": { view: toolDeliveryPage, nav: "tool-delivery" },
    tradesbook: { view: tradesbookPage, nav: "tradesbook" }
  };
  var NAV = [
    {
      label: "Home",
      items: [
        { key: "today", label: "Today", href: "#/today", icon: "sun", viking: true, roles: ["sales", "admin", "contractor", "customer", "worker"] },
        { key: "crew", label: "Worker portal", href: "#/crew", icon: "users", viking: true, roles: ["worker"] },
        { key: "inbox", label: "Inbox", href: "#/inbox", icon: "inbox", viking: true, roles: ["sales", "admin", "contractor", "customer", "worker"] },
        { key: "codes", label: "Codes", href: "#/codes", icon: "target", viking: true, roles: ["sales", "admin"] },
        { key: "cloud", label: "Cloud & edge", href: "#/cloud", icon: "cloud", viking: true, roles: ["sales", "admin"] },
        { key: "on-site", label: "On site now", href: "#/on-site", icon: "pin", viking: true, roles: ["sales", "admin", "contractor", "worker"] },
        { key: "scan", label: "Scan a code", href: "#/scan", icon: "camera", viking: true, roles: ["sales", "admin", "contractor", "worker"] },
        { key: "money", label: "Money", href: "#/money", icon: "wallet", viking: true, roles: ["sales", "admin"] },
        { key: "escrow-register", label: "Escrow portal", href: "#/escrow", icon: "lock", viking: true, roles: ["sales", "admin"] },
        { key: "owner-dashboard", label: "Owner dashboard", href: "#/owner-dashboard", icon: "chart", viking: true, adminOnly: true },
        { key: "insights", label: "AI insights", href: "#/insights", icon: "spark", viking: true, adminOnly: true },
        { key: "data-tools", label: "Import & bulk edit", href: "#/data-tools", icon: "plus", viking: true, roles: ["sales", "admin"] },
        { key: "setup", label: "Company setup", href: "#/setup", icon: "settings", viking: true, roles: ["sales", "admin"] },
        { key: "email-settings", label: "Email settings", href: "#/email-settings", icon: "mail", viking: true, adminOnly: true }
      ]
    },
    {
      label: "Marketplace",
      items: [
        { key: "market", label: "Tiger Market", href: "#/market", icon: "money", viking: true, roles: ["sales", "admin", "contractor", "worker", "customer"] },
        { key: "tigers-pawn", label: "TIGERS PAW-N", href: "#/tigers-pawn", icon: "money", viking: true, roles: ["sales", "admin", "contractor", "worker", "customer"] },
        { key: "tiger-store", label: "Tiger Striped Store", href: "#/tiger-store", icon: "star", viking: true, roles: ["sales", "admin", "contractor", "worker", "customer"] },
        { key: "premium", label: "Tiger Premium", href: "#/premium", icon: "star", viking: true, roles: ["sales", "admin", "contractor", "worker", "customer"] },
        { key: "office-store", label: "Office store admin", href: "#/office-store", icon: "settings", viking: true, adminOnly: true },
        { key: "advertising", label: "Advertising", href: "#/advertising", icon: "star", viking: true, roles: ["sales", "admin", "contractor", "customer"] },
        { key: "market-ledger", label: "Market ledger", href: "#/market-ledger", icon: "chart", roles: ["sales", "admin"] },
        { key: "tool-delivery", label: "Tool Delivery Driver", href: "#/tool-delivery", icon: "truck", viking: true, roles: ["sales", "admin", "contractor", "worker", "customer"] }
      ]
    },
    {
      label: "Crew",
      items: [
        { key: "tradesbook", label: "TradeSbook", href: "#/tradesbook", icon: "chat", viking: true, roles: ["sales", "admin", "contractor", "worker"] }
      ]
    },
    {
      label: "Trades",
      items: [
        { key: "roofing", label: "Roofing portal", href: "#/roofing", icon: "roof", viking: true },
        { key: "rhino", label: "Siding portal", href: "#/rhino", icon: "home", viking: true },
        { key: "honeybadger", label: "Stone portal", href: "#/honeybadger", icon: "hammer", viking: true },
        { key: "solar", label: "Solar portal", href: "#/solar", icon: "sun", viking: true },
        { key: "hvac", label: "Heating & cooling", href: "#/hvac", icon: "bolt", viking: true },
        { key: "electrical", label: "Electrical", href: "#/electrical", icon: "bolt", viking: true },
        { key: "plumbing", label: "Plumbing", href: "#/plumbing", icon: "activity", viking: true },
        { key: "steam", label: "Steamfitting", href: "#/steam", icon: "settings", viking: true },
        { key: "carpentry", label: "Carpentry", href: "#/carpentry", icon: "hammer", viking: true },
        { key: "drywall", label: "Drywall", href: "#/drywall", icon: "card", viking: true },
        { key: "welding", label: "Welding", href: "#/welding", icon: "target", viking: true },
        { key: "windows", label: "Windows & doors", href: "#/windows", icon: "home", viking: true },
        { key: "eavestrough", label: "Eavestrough", href: "#/eavestrough", icon: "roof", viking: true },
        { key: "painting", label: "Painting", href: "#/painting", icon: "card", viking: true },
        { key: "insulation", label: "Insulation", href: "#/insulation", icon: "bolt", viking: true },
        { key: "concrete", label: "Concrete flatwork", href: "#/concrete", icon: "hammer", viking: true }
      ]
    },
    {
      label: "Roofing tools",
      items: [
        { key: "morning", label: "Owner's morning", href: "#/morning", icon: "sun", viking: true, adminOnly: true },
        { key: "insurance-portal", label: "Insurance jobs", href: "#/insurance-portal", icon: "shield", viking: true, roles: ["sales", "admin"] },
        { key: "map", label: "Job map", href: "#/map", icon: "pin", viking: true, roles: ["sales", "admin", "contractor", "worker"] },
        { key: "schedule", label: "Schedule & Gantt", href: "#/schedule", icon: "calendar", viking: true, roles: ["admin", "sales", "contractor", "worker"] },
        { key: "dispatch", label: "Dispatch board", href: "#/dispatch", icon: "pin", viking: true, roles: ["admin", "sales", "contractor"] },
        { key: "roof3d", label: "3D Roof Studio", href: "#/roof3d", icon: "roof", viking: true, roles: ["admin", "sales", "contractor", "worker"] },
        { key: "auctions", label: "Auction feed", href: "#/auctions", icon: "gavel", viking: true, roles: ["sales", "admin", "contractor", "worker"] },
        { key: "work-orders", label: "Estimator & work orders", href: "#/work-orders", icon: "hammer", viking: true },
        { key: "supplier-prices", label: "Supplier prices", href: "#/supplier-prices", icon: "bill", viking: true, roles: ["sales", "admin"] },
        { key: "quote-portal", label: "Quote portal", href: "#/quote-portal", icon: "file", viking: true, roles: ["sales", "admin"] },
        { key: "customer-tickets", label: "Customer tickets", href: "#/customer-tickets", icon: "check", viking: true, roles: ["sales", "admin"] },
        { key: "sales-leaderboard", label: "Sales leaderboard", href: "#/sales-leaderboard", icon: "star", viking: true, roles: ["sales", "admin"] },
        { key: "xp-leaderboard", label: "XP leaderboard", href: "#/xp-leaderboard", icon: "star", viking: true, roles: ["sales", "admin", "contractor", "worker"] },
        { key: "contractor-apply", label: "Work with us", href: "#/contractor-apply", icon: "plus", viking: true },
        { key: "driver-apply", label: "Become a driver", href: "#/driver-apply", icon: "truck", viking: true },
        { key: "contractor-applications", label: "Applications", href: "#/contractor-applications", icon: "inbox", viking: true, roles: ["sales", "admin"] },
        { key: "receipts", label: "Receipt maker", href: "#/receipts", icon: "bill", viking: true, roles: ["sales", "admin"] },
        { key: "roofing-documents", label: "Documents & invoices", href: "#/roofing-documents", icon: "file", viking: true, roles: ["sales", "admin"] },
        { key: "make-the-sale", label: "Make the sale", href: "#/make-the-sale", icon: "chat", viking: true, roles: ["sales", "admin"] },
        { key: "catalogue", label: "Vehicle catalogue", href: "#/catalogue", icon: "card", viking: true, roles: ["sales", "admin"] },
        { key: "assets", label: "Assets", href: "#/assets", icon: "home", viking: true, roles: ["sales", "admin"] },
        { key: "disputes", label: "Customer disputes", href: "#/disputes", icon: "alert", viking: true, roles: ["sales", "admin"] },
        { key: "subscriptions", label: "Subscription revenue", href: "#/subscriptions", icon: "lock", viking: true, adminOnly: true },
        { key: "purchase-orders", label: "Purchase orders", href: "#/purchase-orders", icon: "file", viking: true, roles: ["sales", "admin"] },
        { key: "messenger", label: "Messenger", href: "#/messenger", icon: "chat", viking: true, roles: ["admin", "sales", "contractor"] },
        { key: "sales-den", label: "Sales associates den", href: "#/sales-den", icon: "star", viking: true, roles: ["sales", "admin"] },
        { key: "sales-customers", label: "Customer book", href: "#/sales-customers", icon: "users", viking: true, roles: ["sales", "admin"] },
        { key: "accounting-portal", label: "Accounting portal", href: "#/accounting-portal", icon: "chart", viking: true, adminOnly: true },
        { key: "accounting", label: "Accounting & books", href: "#/accounting", icon: "bill", viking: true, adminOnly: true },
        { key: "payroll", label: "Payroll", href: "#/payroll", icon: "wallet", viking: true, adminOnly: true },
        { key: "reno", label: "Reno \xB7 maintenance", href: "#/reno", icon: "shield", viking: true, adminOnly: true },
        { key: "quote", label: "Request a quote", href: "#/quote", icon: "send", viking: true }
      ]
    },
    {
      label: "Partners",
      items: [
        { key: "jobs-in-progress", label: "Jobs in progress", href: "#/jobs-in-progress", icon: "check" },
        { key: "partner-money", label: "Money & papers", href: "#/partner-money", icon: "wallet", roles: ["admin", "contractor"] },
        { key: "books", label: "Books", href: "#/books", icon: "bill", roles: ["contractor"] },
        { key: "material-buyback", label: "Material buy back", href: "#/material-buyback", icon: "truck", roles: ["admin", "sales", "contractor"] },
        { key: "partner-receipts", label: "Snap a receipt", href: "#/partner-receipts", icon: "camera", roles: ["sales", "admin", "contractor"] },
        { key: "saved-work-orders", label: "Saved work orders", href: "#/saved-work-orders", icon: "archive", roles: ["sales", "admin"] },
        { key: "auction-portal", label: "Auction portal", href: "#/auction-portal", icon: "gavel" },
        { key: "partners", label: "Partners portal", href: "#/partners", icon: "star", adminOnly: true },
        { key: "contractors", label: "Partner cards", href: "#/contractors", icon: "user" },
        { key: "reviews", label: "Customer reviews", href: "#/reviews", icon: "star" },
        { key: "olympics", label: "Roofer Olympics", href: "#/olympics", icon: "star" }
      ]
    },
    {
      label: "Help & controls",
      items: [
        { key: "welcome", label: "Welcome", href: "#/welcome", icon: "home" },
        { key: "pricing", label: "Plans & pricing", href: "#/pricing", icon: "card" },
        { key: "calculator", label: "Cost calculator", href: "#/calculator", icon: "chart" },
        { key: "whats-new", label: "What's new", href: "#/whats-new", icon: "spark", roles: ["sales", "admin"] },
        { key: "help", label: "Help & training", href: "#/help", icon: "file" },
        { key: "support", label: "Support", href: "#/support", icon: "chat" },
        { key: "privacy", label: "Privacy & account", href: "#/privacy", icon: "lock", roles: ["sales", "admin", "contractor", "customer", "worker"] },
        { key: "devices", label: "Devices", href: "#/devices", icon: "phone", roles: ["sales", "admin", "contractor", "customer", "worker"] },
        { key: "erasure", label: "Deletion & erasure", href: "#/erasure", icon: "trash", roles: ["admin"] },
        { key: "errors", label: "Errors", href: "#/errors", icon: "alert", roles: ["admin"] },
        { key: "monitor", label: "Monitor", href: "#/monitor", icon: "activity", roles: ["admin"] },
        { key: "api-access", label: "API & webhooks", href: "#/api-access", icon: "send", roles: ["admin"] },
        { key: "custom-fields", label: "Custom fields", href: "#/custom-fields", icon: "file", roles: ["admin"] },
        { key: "approvals", label: "Approvals", href: "#/approvals", icon: "shield", roles: ["admin"] },
        { key: "jobber", label: "Jobber sync", href: "#/jobber", icon: "send", roles: ["admin"] },
        { key: "incident", label: "Incident plan", href: "#/incident", icon: "alert", roles: ["admin"] },
        { key: "audit", label: "Audit trail", href: "#/audit", icon: "shield", roles: ["sales", "admin"] },
        { key: "usage", label: "Usage", href: "#/usage", icon: "activity", ownerOnly: true },
        { key: "roles", label: "Roles & screens", href: "#/roles", icon: "lock", adminOnly: true },
        { key: "team", label: "People & access", href: "#/team", icon: "shield", adminOnly: true },
        { key: "simulation", label: "Simulation", href: "#/simulation", icon: "users", adminOnly: true },
        { key: "admin-edit", label: "Admin edit", href: "#/admin-edit", icon: "settings", adminOnly: true }
      ]
    }
  ];
  /* A crew login opens the whole customer-side view of the trade, Tiger Striped's
     tools and the job: progress, photos, documents, contracts, the market,
     TradeSbook and the job map. Money screens \u2014 prices, fees, payouts,
     invoices, escrow and the company books \u2014 stay with the office. */
  /* The partner's auction portal is not on a crew login's list: it carries the
     partner's bids, bid fees and reward money. Crew read the auction feed. */
  /* A worker opens the trade and crew work screens a partner uses: Today, jobs,
     work orders, schedule, 3D, the job map, the auction feed, Health & Safety,
     TradeSbook and the customer-side view of their own partner's jobs. The
     partner boss area, the partner auction portal, partner money and papers,
     invoices, escrow and the Tiger Striped books stay closed to a worker. */
  var WORKER_HIDDEN_NAV = new Set(["roofing", "contractors", "auction-portal", "partners", "partner-money", "partner-receipts", "messenger", "advertising", "market-ledger", "saved-work-orders", "customer-tickets", "dispatch", "books", "material-buyback"]);
  var ROUTE_ROLES = {
    today: ["sales", "admin", "contractor", "customer", "worker"],
    dispatch: ["admin", "sales", "contractor"],
    calculator: ["sales", "admin", "contractor", "customer", "worker"],
    "whats-new": ["sales", "admin"],
    usage: ["admin"],
    roles: ["admin"],
    money: ["sales", "admin"],
    "owner-dashboard": ["admin"],
    insights: ["admin"],
    schedule: ["admin", "sales", "contractor", "worker"],
    roof3d: ["admin", "sales", "contractor", "worker"],
    "data-tools": ["sales", "admin"],
    setup: ["sales", "admin"],
    onboarding: ["sales", "admin"],
    "email-settings": ["admin"],
    inbox: ["sales", "admin", "contractor", "customer", "worker"],
    "customer-timeline": ["sales", "admin"],
    tradesbook: ["sales", "admin", "contractor", "worker"],
    welcome: ["sales", "admin", "contractor", "customer", "worker"],
    pricing: ["sales", "admin", "contractor", "customer", "worker"],
    booking: ["sales", "admin", "contractor", "customer", "worker"],
    crew: ["worker"],
    checkin: ["sales", "admin", "contractor", "worker"],
    "on-site": ["sales", "admin", "contractor", "worker"],
    market: ["sales", "admin", "contractor", "worker", "customer"],
    "tigers-pawn": ["sales", "admin", "contractor", "worker", "customer"],
    "tiger-store": ["sales", "admin", "contractor", "worker", "customer"],
    "office-store": ["admin"],
    premium: ["sales", "admin", "contractor", "worker", "customer"],
    "premium-product": ["sales", "admin", "contractor", "worker", "customer"],
    product: ["sales", "admin", "contractor", "worker", "customer"],
    advertising: ["sales", "admin", "contractor", "customer"],
    "tiger-store-track": ["sales", "admin", "contractor", "worker", "customer"],
    "gift-card": ["sales", "admin", "contractor", "customer", "worker"],
    "market-ledger": ["admin", "sales"],
    "tool-delivery": ["sales", "admin", "contractor", "worker", "customer"],
    scan: ["sales", "admin", "contractor", "worker"],
    "measure-roof": ["sales", "admin"],
    codes: ["sales", "admin"],
    cloud: ["sales", "admin"],
    privacy: ["sales", "admin", "contractor", "customer", "worker"],
    devices: ["sales", "admin", "contractor", "customer", "worker"],
    dpa: ["sales", "admin", "contractor", "customer", "worker"],
    location: ["sales", "admin", "contractor", "customer", "worker"],
    vendors: ["sales", "admin", "contractor", "customer", "worker"],
    dependencies: ["sales", "admin", "contractor", "customer", "worker"],
    pci: ["sales", "admin", "contractor", "customer", "worker"],
    gdpr: ["sales", "admin", "contractor", "customer", "worker"],
    policies: ["sales", "admin", "contractor", "customer", "worker"],
    encryption: ["sales", "admin", "contractor", "customer", "worker"],
    trust: ["sales", "admin", "contractor", "customer", "worker"],
    questionnaire: ["sales", "admin", "contractor", "customer", "worker"],
    "change-log": ["sales", "admin", "contractor", "customer", "worker"],
    erasure: ["admin"],
    errors: ["admin"],
    monitor: ["admin"],
    "api-access": ["admin"],
    "custom-fields": ["admin"],
    approvals: ["admin"],
    jobber: ["admin"],
    incident: ["admin"],
    status: ["sales", "admin", "contractor", "customer"],
    security: ["sales", "admin", "contractor", "customer"],
    ballpark: ["sales", "admin", "contractor", "customer"],
    rhino: ["sales", "admin", "contractor", "worker"],
    honeybadger: ["sales", "admin", "contractor", "worker"],
    solar: ["sales", "admin", "contractor", "worker"],
    hvac: ["sales", "admin", "contractor", "worker"],
    electrical: ["sales", "admin", "contractor", "worker"],
    plumbing: ["sales", "admin", "contractor", "worker"],
    steam: ["sales", "admin", "contractor", "worker"],
    carpentry: ["sales", "admin", "contractor", "worker"],
    drywall: ["sales", "admin", "contractor", "worker"],
    welding: ["sales", "admin", "contractor", "worker"],
    windows: ["sales", "admin", "contractor", "worker"],
    eavestrough: ["sales", "admin", "contractor", "worker"],
    painting: ["sales", "admin", "contractor", "worker"],
    insulation: ["sales", "admin", "contractor", "worker"],
    concrete: ["sales", "admin", "contractor", "worker"],
    "auction-portal": ["sales", "admin", "contractor"],
    contractors: ["sales", "admin", "contractor"],
    "xp-leaderboard": ["sales", "admin", "contractor", "worker"],
    partners: ["admin"],
    "main-partner": ["sales", "admin", "contractor", "customer"],
    "outside-partner": ["sales", "admin", "contractor", "customer"],
    reviews: ["sales", "admin", "contractor", "worker"],
    olympics: ["sales", "admin", "contractor", "worker"],
    contractor: ["sales", "admin", "contractor"],
    roofing: ["sales", "admin", "contractor"],
    "roof-finishes": ["sales", "admin", "contractor", "worker"],
    map: ["sales", "admin", "contractor", "worker"],
    auctions: ["sales", "admin", "contractor", "worker"],
    "bid-rules": ["sales", "admin", "contractor", "worker"],
    job: ["sales", "admin", "contractor", "worker"],
    contract: ["contractor", "sales", "admin"],
    "contractor-agreement": ["contractor", "sales", "admin"],
    "jobs-in-progress": ["sales", "admin", "contractor", "worker"],
    "saved-work-orders": ["sales", "admin"],
    "work-orders": ["sales", "admin", "contractor", "worker"],
    estimator: ["sales", "admin"],
    "quote-portal": ["sales", "admin"],
    "quote-view": ["sales", "admin", "contractor", "customer"],
    "partner-money": ["admin", "contractor"],
    books: ["contractor"],
    "material-buyback": ["admin", "sales", "contractor"],
    "manual-estimate": ["sales", "admin"],
    "customer-tickets": ["sales", "admin"],
    "sales-leaderboard": ["sales", "admin"],
    "contractor-apply": ["sales", "admin", "contractor", "customer", "worker"],
    "driver-apply": ["sales", "admin", "contractor", "customer", "worker"],
    "contractor-applications": ["sales", "admin"],
    interview: ["sales", "admin"],
    accounting: ["admin"],
    simulation: ["admin"],
    payroll: ["admin"],
    reno: ["admin"],
    "accounting-portal": ["admin"],
    morning: ["admin"],
    "health-safety": ["customer", "contractor", "sales", "admin", "worker"],
    "purchase-orders": ["sales", "admin"],
    "supplier-prices": ["sales", "admin"],
    "roofing-documents": ["sales", "admin"],
    "insurance-portal": ["sales", "admin"],
    insurance: ["sales", "admin"],
    receipts: ["sales", "admin"],
    "escrow-register": ["sales", "admin"],
    escrow: ["sales", "admin"],
    support: ["sales", "admin", "contractor", "customer", "worker"],
    help: ["sales", "admin", "contractor", "customer", "worker"],
    "customer-help": ["customer", "worker"],
    "customer-progress": ["customer", "sales", "admin", "worker"],
    "customer-documents": ["customer", "sales", "admin", "worker"],
    "partner-receipts": ["sales", "admin", "contractor"],
    disputes: ["sales", "admin"],
    subscriptions: ["admin"],
    audit: ["sales", "admin"],
    team: ["admin"],
    "access-review": ["admin"],
    "admin-edit": ["admin"],
    catalogue: ["sales", "admin"],
    assets: ["sales", "admin"],
    quotes: ["sales", "admin"],
    "make-the-sale": ["sales", "admin"],
    "sales-den": ["sales", "admin"],
    "sales-customers": ["sales", "admin"],
    "sales-customer": ["sales", "admin"],
    messenger: ["admin", "sales", "contractor"],
    quote: ["sales", "admin", "contractor", "customer", "worker"],
    customer: ["customer"],
    "customer-contracts": ["customer", "sales", "admin", "worker"],
    "customer-estimates": ["customer", "worker"],
    "customer-3d": ["customer", "worker"],
    "customer-inside": ["customer", "worker"],
    "customer-stats": ["customer", "worker"],
    "customer-auctions": ["customer", "worker"],
    "customer-disputes": ["customer", "worker"],
    "customer-contractor": ["customer", "worker"],
    "customer-sales": ["customer", "worker"],
    "contractor-customer": ["contractor", "sales", "admin"],
    "job-chat": ["customer", "contractor", "sales", "admin", "worker"]
  };
  /* The partner's pay and payment papers belong to the partner and the
     administrator. A sales associate runs the office side of a job but never
     reads what the winning crew is paid or its payout papers. */
  var partnerPayVisible = (s2) => s2.role === "admin" || s2.role === "contractor";
  var partnerPayAlert = (a) => /^(holdback released|holdback paid|holdback due|contractor paid|partner invoice|subcontractor payment|partner subcontractor agreement signed)/i.test(String(a.title || ""));
  /* Office notices carry the customer's contract price, the escrow balance,
     material invoices, refunds and company margin. A partner is not the office:
     those notices never reach the partner's bell, today or inbox. Partner pay
     and agreement notices are named and stay. */
  var officeMoneyAlert = (a) => {
    if (partnerPayAlert(a)) return false;
    return /escrow|customer paid|contract signed|invoice|material|refund|supplier|purchase order|job complete|sold price|profit|commission/i.test(String(a.title || "")) || /escrow|customer (paid|signed|contract)|refund|sold price|profit|margin/i.test(String(a.body || ""));
  };
  var visibleAlerts = (s2) => (s2.alerts || []).filter((a) => {
    /* Driver tracking and geofence alerts go only to office roles and the
       assigned driver. Other partners, crew and customers never see them. */
    if (a.driverId) {
      const driver = typeof tdActiveDriverForView === "function" ? tdActiveDriverForView(s2) : null;
      const driverVisible = typeof tdAlertDriverVisible === "function" ? tdAlertDriverVisible(a, s2, driver) : (["admin", "sales"].includes(s2.role) ? (!a.roles || a.roles.includes(s2.role)) : Boolean(driver && driver.id === a.driverId));
      if (driverVisible !== null) return driverVisible;
    }
    if (a.roles && !a.roles.includes(s2.role)) return false;
    if (s2.role === "contractor" && officeMoneyAlert(a)) return false;
    /* A crew login is not the office and not the partner: only a notice written
       for crew reaches it, never an office or partner alert that carries pay. */
    if (s2.role === "worker") return Boolean(a.roles && a.roles.includes("worker"));
    if (s2.role === "sales" && partnerPayAlert(a)) return false;
    if (a.customerEmail) {
      if (s2.role !== "customer") return false;
      return String(a.customerEmail).toLowerCase() === String(s2.customerSession || "").toLowerCase();
    }
    if (a.salesId) {
      if (s2.role === "admin") return true;
      if (s2.role !== "sales") return false;
      const list2 = s2.roofing?.salesStaff || [];
      const mail = String(s2.auth?.email || s2.profile?.email || s2.staffSession || "").toLowerCase();
      const mine = s2.staffContractorId || list2.find((x) => String(x.email || "").toLowerCase() === mail)?.id || list2.find((x) => String(x.name || "").toLowerCase() === String(s2.profile?.name || "").toLowerCase())?.id || list2[0]?.id;
      return a.salesId === mine;
    }
    if (!a.contractorId) return true;
    if (s2.role !== "contractor") return false;
    const me2 = s2.staffContractorId || currentPersona().contractorId || "C-04";
    return a.contractorId === me2;
  });
  var PUBLIC_VIEW_ROUTES = /* @__PURE__ */ new Set([
    "welcome",
    "pricing",
    "calculator",
    "roofing",
    "rhino",
    "honeybadger",
    "solar",
    "hvac",
    "electrical",
    "plumbing",
    "steam",
    "carpentry",
    "drywall",
    "welding",
    "windows",
    "eavestrough",
    "painting",
    "insulation",
    "concrete",
    "main-partner",
    "outside-partner",
    "quote-view",
    "tiger-store-track",
    "advertising",
    "ballpark",
    "market",
    "tigers-pawn",
    "tiger-store",
    "premium",
    "premium-product",
    "product",
    "security",
    "dpa",
    "location",
    "vendors",
    "dependencies",
    "pci",
    "gdpr",
    "policies",
    "encryption",
    "accessibility",
    "trust",
    "questionnaire",
    "change-log",
    "status"
  ]);
  var PUBLIC_FORM_ROUTES = /* @__PURE__ */ new Set(["contractor-apply", "driver-apply", "quote", "booking"]);
  var isSignedOut = (s2) => Boolean(s2.auth.signedOut || !s2.auth.onboarded || s2.role === "customer" && !s2.customerSession);
  var isGuestView = (s2, route) => isSignedOut(s2) && (PUBLIC_VIEW_ROUTES.has(route) || PUBLIC_FORM_ROUTES.has(route));
  /* The three public shops show the live server lists to a visitor who is not
     signed in. The read is view only and runs when one of those screens opens
     without an account, at most every few seconds. */
  var SHOWCASE_ROUTES = /* @__PURE__ */ new Set(["market", "tigers-pawn", "tiger-store", "premium-product", "product"]);
  var guestShowcaseAt = 0;
  var guestShowcaseBusy = false;
  function refreshGuestShowcase() {
    if (guestShowcaseBusy) return;
    guestShowcaseBusy = true;
    publicShowcase().then((data) => {
      guestShowcaseBusy = false;
      if (!data || !isSignedOut(get())) return;
      guestShowcaseAt = Date.now();
      mergePublicShowcase(data);
      render();
    }).catch(() => {
      guestShowcaseBusy = false;
    });
  }
  var isAdminAccount = (s2) => {
    if (s2.adminView) return true;
    const email = String(s2.auth?.email || s2.profile?.email || "").toLowerCase();
    if (s2.ownerEmail && String(s2.ownerEmail).toLowerCase() === email) return true;
    return (s2.staffAccounts || []).some((a) => a.role === "admin" && String(a.email || "").toLowerCase() === email);
  };
  var ADMIN_VIEW_LABEL = { admin: "Administrator", sales: "Sales associate", contractor: "Partner", customer: "Customer" };
  var adminViewBanner = (s2) => {
    const view2 = s2.adminView || {};
    return `<div class="admin-view-banner" role="status">
    <div class="admin-view-copy">${icon("shield")}<div><b>Admin view</b><span>You are in <b>${esc(view2.name || view2.email || "another account")}</b>'s ${esc(ADMIN_VIEW_LABEL[view2.role] || view2.role || "portal")} portal \xB7 ${esc(view2.email || "")}</span></div></div>
    <button class="btn xs primary" data-action="admin-return">${icon("logout")}Return to admin</button>
  </div>`;
  };
  function parseHash() {
    const raw2 = (location.hash || "#/roofing").replace(/^#\/?/, "");
    const [path, ...rest] = raw2.split("?");
    const [route, param] = path.split("/");
    return { route: route || "roofing", param: param || "", query: rest.join("?") || "" };
  }
  /* A confirm link in an office booking email opens #/quotes?confirm=<id>.
     The link is one click for staff who are signed in. If the browser is signed
     out, the address waits until sign-in finishes, then opens again and
     confirms once. */
  var EMAIL_CONFIRM_RETURN = "tsf-booking-confirm-return";
  var emailConfirmReturn = () => {
    try {
      const hash = sessionStorage.getItem(EMAIL_CONFIRM_RETURN) || "";
      return /^#\/quotes\?confirm=/.test(hash) ? hash : "";
    } catch (err) {
      return "";
    }
  };
  var rememberEmailConfirm = (hash) => {
    if (!/^#\/quotes\?confirm=/.test(String(hash || ""))) return;
    try { sessionStorage.setItem(EMAIL_CONFIRM_RETURN, String(hash)); } catch (err) {}
  };
  var forgetEmailConfirm = () => {
    try { sessionStorage.removeItem(EMAIL_CONFIRM_RETURN); } catch (err) {}
  };
  var emailConfirmId = (query) => {
    const hit = /(?:^|&)confirm=([^&]+)/.exec(String(query || ""));
    if (!hit) return "";
    try { return decodeURIComponent(hit[1]).trim().slice(0, 40); } catch (err) { return ""; }
  };
  var emailConfirmDone = {};
  function emailConfirmGoSignIn(id) {
    const s3 = get();
    s3.auth = { ...(s3.auth || {}), signedOut: true, onboarded: true };
    try { sessionStorage.setItem(EMAIL_CONFIRM_RETURN, `#/quotes?confirm=${encodeURIComponent(id)}`); } catch (err) {}
    save();
    toast("Sign in to confirm", "Sign in as office staff, then the booking confirms.", "warn");
    location.hash = "#/signin";
  }
  function autoConfirmFromEmail(id) {
    if (!id) return;
    const keyFor = () => {
      const z = get();
      return `${String(z && z.auth && z.auth.email || "").toLowerCase()}|${id}`;
    };
    if (emailConfirmDone[keyFor()]) return;
    const attempt = (n) => {
      const s2 = get();
      if (!s2 || s2.auth?.signedOut || !["sales", "admin"].includes(s2.role)) return;
      const key = keyFor();
      if (emailConfirmDone[key]) return;
      /* A browser with no office sign-in has no workspace to confirm from.
         Keep the link address through sign-in, then run it there. */
      if (!s2.auth?.onboarded || !s2.remote) {
        emailConfirmGoSignIn(id);
        return;
      }
      const q = (s2.roofing?.quoteRequests || []).find((x) => x && x.id === id && x.booking);
      if (!q) {
        /* After sign-in the workspace arrives from the server a moment later. */
        if (n < 20) {
          setTimeout(() => {
            const here = parseHash();
            if (here.route === "quotes" && emailConfirmId(here.query) === id) attempt(n + 1);
          }, 250);
          return;
        }
        emailConfirmDone[key] = true;
        forgetEmailConfirm();
        toast("Booking not found", `${id} is not an online booking on file.`, "warn");
        return;
      }
      emailConfirmDone[key] = true;
      forgetEmailConfirm();
      if (q.bookingConfirmed) {
        toast("Booking already confirmed", `${q.id} \xB7 ${q.name}`, "info");
        return;
      }
      if (String(location.hash || "").includes("confirm=")) {
        try { history.replaceState(null, "", `${location.pathname}${location.search}#/quotes`); } catch (err) {}
      }
      Promise.resolve().then(() => runHandler("booking-confirm", id)).then((result) => {
        if (result && result.ok === false) {
          delete emailConfirmDone[key];
          if (result.status === 401) {
            emailConfirmGoSignIn(id);
            return;
          }
        }
        render();
      }).catch((err) => {
        console.error("Email booking confirm failed", err);
        render();
      });
    };
    attempt(0);
  }
  function applyPrefs(s2) {
    document.body.classList.toggle("large-text", Boolean(s2.preferences?.largeText));
    document.body.classList.toggle("high-contrast", Boolean(s2.preferences?.highContrast));
    document.body.classList.toggle("reduce-motion", Boolean(s2.preferences?.reduceMotion));
    document.body.classList.toggle("copper-shine-off", s2.preferences?.copperShine === false);
    /* Kept on the device too: the brand sound decides at boot, before the account is loaded. */
    try {
      localStorage.setItem("tsf-growl-muted", s2.preferences?.growl === false ? "1" : "0");
    } catch (err) {}
  }
  function publicNavHtml(def) {
    const trades = [
      ["roofing", "Roofing", "#/roofing", "roof"],
      ["rhino", "Siding", "#/rhino", "home"],
      ["honeybadger", "Masonry stone", "#/honeybadger", "hammer"],
      ["solar", "Solar", "#/solar", "sun"],
      ["hvac", "Heating & cooling", "#/hvac", "bolt"],
      ["electrical", "Electrical", "#/electrical", "bolt"],
      ["plumbing", "Plumbing", "#/plumbing", "activity"],
      ["steam", "Steamfitting", "#/steam", "settings"],
      ["carpentry", "Carpentry", "#/carpentry", "hammer"],
      ["drywall", "Drywall", "#/drywall", "card"],
      ["welding", "Welding", "#/welding", "target"],
      ["windows", "Windows & doors", "#/windows", "home"],
      ["eavestrough", "Eavestrough", "#/eavestrough", "roof"],
      ["painting", "Painting", "#/painting", "card"],
      ["insulation", "Insulation", "#/insulation", "bolt"],
      ["concrete", "Concrete flatwork", "#/concrete", "hammer"]
    ];
    const explore = [
      ["welcome", "Welcome", "#/welcome", "home"],
      ["pricing", "Plans & pricing", "#/pricing", "card"],
      ["calculator", "Cost calculator", "#/calculator", "chart"],
      ["ballpark", "Instant ballpark", "#/ballpark", "camera"],
      ["booking", "Book online", "#/booking", "calendar"],
      ["quote", "Request a quote", "#/quote", "send"],
      ["advertising", "Advertising", "#/advertising", "star"],
      ["contractor-apply", "Become a partner", "#/contractor-apply", "plus"],
      ["driver-apply", "Become a driver", "#/driver-apply", "truck"],
      ["customer", "Customer sign in", "#/customer", "user"]
    ];
    const shop = [
      ["market", "Tiger Market", "#/market", "gavel"],
      ["tiger-store", "Tiger Striped Store", "#/tiger-store", "star"],
      ["premium", "Tiger Premium", "#/premium", "star"],
      ["tigers-pawn", "TIGERS PAW-N", "#/tigers-pawn", "money"]
    ];
    const fold = (key, label, iconName, items, countText) => {
      const open = items.some(([k]) => def.nav === k) || navOpenKeys.has(key);
      return `<details class="nav-fold" data-nav-group="${key}"${open ? " open" : ""}>
      <summary class="nav-bar"><span class="nav-bar-name">${icon(iconName)}<span>${label}</span></span><span class="nav-bar-count">${countText}</span></summary>
      <nav class="nav">${items.map(([k, lbl, href, ic]) => `<a href="${href}" class="${def.nav === k ? "active" : ""}">${icon(ic)}<span>${lbl}</span></a>`).join("")}</nav>
    </details>`;
    };
    return fold("trades", "Trades", "roof", trades, `${trades.length} trades`)
      + fold("explore", "Explore", "home", explore, `${explore.length} links`)
      + fold("marketplace", "Marketplace", "star", shop, `${shop.length} shops`);
  }
  function navHtml(def, guest = false) {
    if (guest) return publicNavHtml(def);
    const s2 = get();
    const unread = visibleAlerts(s2).filter((a) => !a.read).length;
    const waitingBookings = (s2.roofing?.quoteRequests || []).filter((q) => q && q.booking && !q.bookingConfirmed && !["closed", "withdrawn"].includes(String(q.status || "").toLowerCase())).length;
    const foldHtml = (key, label, iconName, countText, open, linksHtml) => `<details class="nav-fold" data-nav-group="${key}"${open ? " open" : ""}>
      <summary class="nav-bar"><span class="nav-bar-name">${icon(iconName)}<span>${label}</span></span><span class="nav-bar-count">${countText}</span></summary>
      <nav class="nav">${linksHtml}</nav>
    </details>`;
    if (s2.role === "customer") {
      const storeKeys = ["premium", "tiger-store-track", "gift-card", "support", "pricing", "privacy", "devices"];
      const homeOpen = !storeKeys.includes(def.nav) || navOpenKeys.has("your-home");
      const storeOpen = storeKeys.includes(def.nav) || navOpenKeys.has("store-help");
      return `
    <details class="nav-fold" data-nav-group="your-home"${homeOpen ? " open" : ""}>
    <summary class="nav-bar"><span class="nav-bar-name">${icon("home")}<span>Your home</span></span><span class="nav-bar-count">21 links</span></summary>
    <nav class="nav">
      <a href="#/today" class="${def.nav === "today" ? "active" : ""}">${icon("sun")}<span>Today</span></a>
      <a href="#/inbox" class="${def.nav === "inbox" ? "active" : ""}">${icon("inbox")}<span>Inbox</span></a>
      <a href="#/customer" class="${def.nav === "customer-welcome" ? "active" : ""}">${icon("home")}<span>Welcome</span></a>
      <a href="#/customer-sales" class="${def.nav === "customer-sales" ? "active" : ""}">${icon("user")}<span>Your Tiger Striped partner</span></a>
      <a href="#/customer-contractor" class="${def.nav === "customer-contractor" ? "active" : ""}">${icon("user")}<span>Your partner card</span></a>
      <a href="#/customer-auctions" class="${def.nav === "customer-auctions" ? "active" : ""}">${icon("gavel")}<span>Auction portal</span></a>
      <a href="#/market" class="${def.nav === "market" ? "active" : ""}">${icon("money")}<span>Tiger Market</span></a>
      <a href="#/tigers-pawn" class="${def.nav === "tigers-pawn" ? "active" : ""}">${icon("money")}<span>TIGERS PAW-N</span></a>
      <a href="#/tool-delivery" class="${def.nav === "tool-delivery" ? "active" : ""}">${icon("truck")}<span>Tool Delivery Driver</span></a>
      <a href="#/advertising" class="${def.nav === "advertising" ? "active" : ""}">${icon("star")}<span>Advertise your business</span></a>
      <a href="#/customer-inside" class="${def.nav === "customer-inside" ? "active" : ""}">${icon("shield")}<span>How it works</span></a>
      <a href="#/health-safety" class="${def.nav === "health-safety" ? "active" : ""}">${icon("shield")}<span>Health and Safety</span></a>
      <a href="#/customer-stats" class="${def.nav === "customer-stats" ? "active" : ""}">${icon("star")}<span>Stats &amp; top 50</span></a>
      <a href="#/quote" class="${def.nav === "quote" ? "active" : ""}">${icon("send")}<span>Request a quote</span></a>
      <a href="#/customer-estimates" class="${def.nav === "customer-estimates" ? "active" : ""}">${icon("file")}<span>Quote portal</span></a>
      <a href="#/customer-3d" class="${def.nav === "customer-3d" ? "active" : ""}">${icon("roof")}<span>3D Studio</span></a>
      <a href="#/customer-contracts" class="${def.nav === "customer-contracts" ? "active" : ""}">${icon("file")}<span>Your contracts</span></a>
      <a href="#/customer-documents" class="${def.nav === "customer-documents" ? "active" : ""}">${icon("bill")}<span>Your documents</span></a>
      <a href="#/customer-disputes" class="${def.nav === "customer-disputes" ? "active" : ""}">${icon("alert")}<span>Disputes &amp; morale</span></a>
      <a href="#/customer-progress" class="${def.nav === "customer-progress" ? "active" : ""}">${icon("camera")}<span>Progress &amp; photos</span></a>
      <a href="#/customer-help" class="${def.nav === "customer-help" ? "active" : ""}">${icon("chat")}<span>Ask Tiger Striped</span></a>
    </nav>
    </details>
    <details class="nav-fold" data-nav-group="store-help"${storeOpen ? " open" : ""}>
    <summary class="nav-bar"><span class="nav-bar-name">${icon("star")}<span>Store &amp; help</span></span><span class="nav-bar-count">7 links</span></summary>
    <nav class="nav">
      <a href="#/premium" class="${def.nav === "premium" ? "active" : ""}">${icon("star")}<span>Tiger Premium</span></a>
      <a href="#/tiger-store-track" class="${def.nav === "tiger-store-track" ? "active" : ""}">${icon("search")}<span>Store order tracking</span></a>
      <a href="#/gift-card" class="${def.nav === "gift-card" ? "active" : ""}">${icon("card")}<span>Gift cards</span></a>
      <a href="#/support" class="${def.nav === "support" ? "active" : ""}">${icon("chat")}<span>Support</span></a>
      <a href="#/pricing" class="${def.nav === "pricing" ? "active" : ""}">${icon("card")}<span>Plans &amp; pricing</span></a>
      <a href="#/privacy" class="${def.nav === "privacy" ? "active" : ""}">${icon("lock")}<span>Privacy &amp; account</span></a>
      <a href="#/devices" class="${def.nav === "devices" ? "active" : ""}">${icon("phone")}<span>Devices</span></a>
    </nav>
    </details>`;
    }
    const visible = (group) => group.items.filter((item) => {
      /* A screen role hides every screen it does not list. */
      if (screenRole(s2)) return screenAllowed(String(item.href || "").replace(/^#\//, ""), s2);
      if (s2.role === "worker") {
        if (item.adminOnly || item.ownerOnly || WORKER_HIDDEN_NAV.has(item.key)) return false;
        return !item.roles || item.roles.includes("worker") || item.roles.includes("contractor");
      }
      /* The owner reads the usage meter without leaving the working view. */
      if (item.ownerOnly) return isAdminAccount(s2);
      return (!item.adminOnly || s2.role === "admin") && (!item.roles || item.roles.includes(s2.role));
    });
    const link = (item) => {
      const count = item.key === "support" || item.key === "roofing" ? unread : item.key === "quotes" ? visibleAlerts(s2).filter((a) => !a.read && a.kind === "quote-request").length + waitingBookings : 0;
      return `<a href="${item.href}" class="${def.nav === item.key ? "active" : ""} ${item.viking ? "viking" : ""}">
      ${icon(item.icon)}<span>${item.label}</span>${count ? `<span class="pill-count">${count}</span>` : ""}
    </a>`;
    };
    const groupKeys = { "Home": "home", "Marketplace": "marketplace", "Crew": "crew", "Trades": "trades", "Roofing tools": "roofing-office", "Partners": "partners", "Help & controls": "help-controls" };
    const groupIcons = { "Home": "sun", "Marketplace": "star", "Crew": "chat", "Trades": "roof", "Roofing tools": "hammer", "Partners": "users", "Help & controls": "shield" };
    return NAV.map((group) => {
      const items = visible(group);
      if (!items.length) return "";
      const key = groupKeys[group.label] || String(group.label).toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const open = items.some((item) => item.key === def.nav) || navOpenKeys.has(key);
      const countText = group.label === "Trades" ? `${items.length} trades` : `${items.length} ${items.length === 1 ? "link" : "links"}`;
      return foldHtml(key, esc(group.label), groupIcons[group.label] || "menu", countText, open, items.map(link).join(""));
    }).join("");
  }
  function qaSessionKnown(s2) {
    return Boolean(s2.qaSession || String(s2.auth?.email || "").toLowerCase() === QA_OWNER_EMAIL || String(s2.customerSession || "").toLowerCase() === QA_CUSTOMER_EMAIL);
  }
  function qaSessionSnapshot(s2) {
    return {
      at: (/* @__PURE__ */ new Date()).toISOString(),
      role: s2.role,
      qaSession: s2.qaSession || null,
      authEmail: s2.auth?.email || null,
      profileEmail: s2.profile?.email || null,
      profileName: s2.profile?.name || null,
      profileCompany: s2.profile?.company || null,
      ownerEmail: s2.ownerEmail || null,
      ownerName: s2.ownerName || null,
      customerSession: s2.customerSession || null
    };
  }
  function qaSessionRemember(s2) {
    if (!qaSessionKnown(s2)) return;
    try {
      localStorage.setItem(QA_UNDO_KEY, JSON.stringify(qaSessionSnapshot(s2)));
      localStorage.removeItem(QA_REDO_KEY);
    } catch (err) {
    }
  }
  function qaSessionUndoAvailable(s2) {
    if (!qaSwitchVisible(s2)) return false;
    try {
      const undo = JSON.parse(localStorage.getItem(QA_UNDO_KEY) || "null");
      return Boolean(undo && ["admin", "customer"].includes(undo.role));
    } catch (err) {
      return false;
    }
  }
  function qaSessionRedoAvailable(s2) {
    if (!qaSwitchVisible(s2)) return false;
    try {
      const redo = JSON.parse(localStorage.getItem(QA_REDO_KEY) || "null");
      return Boolean(redo && ["admin", "customer"].includes(redo.role));
    } catch (err) {
      return false;
    }
  }
  function qaLastSession(s2) {
    return s2 && s2.qaSession || (s2 && s2.role === "customer" ? "customer" : "owner");
  }
  function qaSessionName(which) {
    return which === "customer" ? "Customer" : "Owner";
  }
  /* A session move is one audit row, naming where it came from and where it
     went. A move that ends in the session it started in writes nothing. */
  function qaSessionMoveAudit(action, from, to) {
    if (!from || !to || from === to) return "";
    return addAudit({
      action,
      subject: `${qaSessionName(from)} \u2192 ${qaSessionName(to)} \xB7 local QA`,
      outcome: "Local QA only \xB7 nothing sent or charged"
    });
  }
  function qaLastSessionKey(which) {
    return `${QA_LAST_BASE}:${which === "customer" ? "customer" : "owner"}`;
  }
  function qaLastRouteFor(which) {
    if (!isQaPreview()) return "";
    const session = which === "customer" ? "customer" : "owner";
    const read = (key) => {
      try {
        const last = JSON.parse(localStorage.getItem(key) || "null");
        if (!last || !/^#\/[a-z0-9]/.test(String(last.hash || ""))) return null;
        return last;
      } catch (err) {
        return null;
      }
    };
    let last = read(qaLastSessionKey(session));
    if (!last) {
      const legacy = read(QA_LAST_KEY);
      if (legacy && (legacy.qaSession || "owner") === session) {
        try {
          localStorage.setItem(qaLastSessionKey(session), JSON.stringify(legacy));
          localStorage.removeItem(QA_LAST_KEY);
        } catch (err) {
        }
        last = legacy;
      }
    }
    return last ? String(last.hash) : "";
  }
  function qaSavedScreens(s2) {
    if (!isQaPreview() || !qaSessionKnown(s2)) return [];
    return ["owner", "customer"].filter((which) => {
      try {
        const last = JSON.parse(localStorage.getItem(qaLastSessionKey(which)) || "null");
        if (last && /^#\/[a-z0-9]/.test(String(last.hash || ""))) return true;
      } catch (err) {
      }
      if (which !== (s2.qaSession || (s2.role === "customer" ? "customer" : "owner"))) return false;
      try {
        const legacy = JSON.parse(localStorage.getItem(QA_LAST_KEY) || "null");
        return Boolean(legacy && /^#\/[a-z0-9]/.test(String(legacy.hash || "")));
      } catch (err) {
        return false;
      }
    });
  }
  function qaSessionHasAnyLast(s2) {
    return qaSavedScreens(s2).length > 0;
  }
  function clearQaSavedScreens() {
    if (!isQaPreview()) return;
    const s2 = get();
    if (!qaSessionKnown(s2)) return;
    const saved = qaSavedScreens(s2);
    try {
      for (const which of ["owner", "customer"]) localStorage.removeItem(qaLastSessionKey(which));
      localStorage.removeItem(QA_LAST_KEY);
    } catch (err) {
    }
    toast(
      saved.length ? "Saved screens forgotten" : "No saved screens",
      saved.length ? "Both the owner and customer QA sessions will open their default screen on a clean reload." : "Neither QA session is remembering a screen right now.",
      "info"
    );
    render();
  }
  function forgetQaLastScreen() {
    if (!isQaPreview()) return;
    const s2 = get();
    if (!qaSessionKnown(s2)) return;
    const which = qaLastSession(s2);
    try {
      localStorage.removeItem(qaLastSessionKey(which));
      const legacy = JSON.parse(localStorage.getItem(QA_LAST_KEY) || "null");
      if (legacy && (legacy.qaSession || "owner") === which) localStorage.removeItem(QA_LAST_KEY);
    } catch (err) {
    }
    toast("QA screen forgotten", `The ${which === "customer" ? "customer" : "owner"} session will open its default screen on a clean reload.`, "info");
    render();
  }
  function qaSessionRememberLast(s2) {
    if (!isQaPreview() || !qaSessionKnown(s2)) return;
    const hash = String(location.hash || "").trim();
    if (!/^#\/[a-z0-9]/.test(hash)) return;
    const session = qaLastSession(s2);
    try {
      localStorage.setItem(qaLastSessionKey(session), JSON.stringify({
        at: (/* @__PURE__ */ new Date()).toISOString(),
        qaSession: session,
        hash
      }));
    } catch (err) {
    }
  }
  function qaSessionLastRoute(s2) {
    if (!isQaPreview() || !qaSessionKnown(s2)) return "";
    return qaLastRouteFor(qaLastSession(s2));
  }
  function qaSessionSwitch(s2) {
    if (!qaSwitchVisible(s2)) return "";
    const owner = s2.role === "admin";
    const customer = s2.role === "customer";
    return `<div class="qa-session" aria-label="Local QA session">
      <div class="qa-session-label">QA session <span>Local only</span></div>
      <div class="flex gap8">
        <button type="button" class="btn xs ${owner ? "primary" : "ghost"}" data-action="qa-session-owner" aria-pressed="${owner}">Owner</button>
        <button type="button" class="btn xs ${customer ? "primary" : "ghost"}" data-action="qa-session-customer" aria-pressed="${customer}">Customer</button>
        ${qaSessionUndoAvailable(s2) ? `<button type="button" class="btn xs ghost" data-action="qa-session-undo">Undo</button>` : ""}
        ${qaSessionRedoAvailable(s2) ? `<button type="button" class="btn xs ghost" data-action="qa-session-redo">Redo</button>` : ""}
      </div>
      ${qaSessionHasAnyLast(s2) ? `<div class="qa-saved-screens"><div class="qa-session-label">Saved screens <span>${qaSavedScreens(s2).length === 2 ? "Owner & customer" : "One session"}</span></div><button type="button" class="qa-forget-screen" data-action="qa-session-clear-screens" title="Forget the saved screen for both the owner and customer QA sessions">Forget</button></div>` : ""}
    </div>`;
  }
  function switchQaSession(which) {
    if (!isQaPreview() || !["owner", "customer"].includes(which)) return;
    const s2 = get();
    const from = qaLastSession(s2);
    /* Clicking the session already on screen is not a move: it writes no row
       and leaves the undo and redo steps where they were. */
    if (from === which) return;
    qaSessionRemember(s2);
    const rememberedScreen = qaLastRouteFor(which === "customer" ? "customer" : "owner");
    /* One row for the move itself, with both ends named, instead of a row that
       only says which session was opened. Clicking the session already active
       is not a switch and writes nothing. */
    qaSessionMoveAudit("QA session switched", from, which);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    cloudEnabled(false);
    document.body.classList.remove("nav-open");
    const voiceClose = document.querySelector("#voice-drive [data-voice-close]");
    if (voiceClose) voiceClose.click();
    s2.adminView = null;
    s2.adminReturn = null;
    s2.remote = null;
    s2.staffSession = null;
    s2.staffContractorId = null;
    s2.auth = { ...s2.auth || {}, signedOut: false, onboarded: true, mustChange: false, loginDue: false, lastLogin: now };
    if (which === "owner") {
      s2.role = "admin";
      s2.qaSession = "owner";
      s2.customerSession = null;
      s2.ownerEmail = QA_OWNER_EMAIL;
      s2.ownerName = "QA Owner";
      s2.auth.email = QA_OWNER_EMAIL;
      s2.profile = { ...s2.profile || {}, name: "QA Owner", email: QA_OWNER_EMAIL, company: "Tiger Striped QA" };
      save();
      const nextHash = rememberedScreen || "#/jobs-in-progress";
      if (location.hash !== nextHash) location.hash = nextHash;
      qaSessionRememberLast(s2);
      toast("QA owner session", "Office view with the same local records. Nothing is sent or charged.", "ok");
    } else {
      s2.customers = s2.customers || [];
      let customer = s2.customers.find((c) => String(c.email || "").toLowerCase() === QA_CUSTOMER_EMAIL);
      if (!customer) {
        customer = { id: "CUST-QA", name: "QA Customer", email: QA_CUSTOMER_EMAIL, address: "23 Shawmeadows Crescent SW", city: "Calgary", since: "2026" };
        s2.customers.unshift(customer);
      }
      s2.role = "customer";
      s2.qaSession = "customer";
      s2.customerSession = QA_CUSTOMER_EMAIL;
      s2.auth.email = QA_CUSTOMER_EMAIL;
      s2.profile = { ...s2.profile || {}, name: customer.name, email: customer.email, company: "" };
      save();
      const nextHash = rememberedScreen || "#/customer";
      if (location.hash !== nextHash) location.hash = nextHash;
      qaSessionRememberLast(s2);
      toast("QA customer session", "Homeowner view with the same local records. Nothing is sent or charged.", "ok");
    }
    render();
  }
  function qaSessionRestore(snapshot) {
    if (!snapshot || !["admin", "customer"].includes(snapshot.role)) return false;
    const s2 = get();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    cloudEnabled(false);
    document.body.classList.remove("nav-open");
    const voiceClose = document.querySelector("#voice-drive [data-voice-close]");
    if (voiceClose) voiceClose.click();
    s2.adminView = null;
    s2.adminReturn = null;
    s2.remote = null;
    s2.staffSession = null;
    s2.staffContractorId = null;
    s2.role = snapshot.role;
    s2.qaSession = snapshot.qaSession || (snapshot.role === "admin" ? "owner" : "customer");
    s2.customerSession = snapshot.customerSession || null;
    s2.ownerEmail = snapshot.ownerEmail || QA_OWNER_EMAIL;
    s2.ownerName = snapshot.ownerName || "QA Owner";
    s2.auth = { ...s2.auth || {}, email: snapshot.authEmail || (snapshot.role === "admin" ? QA_OWNER_EMAIL : QA_CUSTOMER_EMAIL), signedOut: false, onboarded: true, mustChange: false, loginDue: false, lastLogin: now };
    s2.profile = { ...s2.profile || {}, name: snapshot.profileName || (snapshot.role === "admin" ? "QA Owner" : "QA Customer"), email: snapshot.profileEmail || snapshot.authEmail || "", company: snapshot.profileCompany || "" };
    save();
    const nextHash = qaSessionLastRoute(s2) || (snapshot.role === "customer" ? "#/customer" : "#/jobs-in-progress");
    if (location.hash !== nextHash) location.hash = nextHash;
    qaSessionRememberLast(s2);
    toast("Session restored", `Back to the ${snapshot.role === "customer" ? "QA customer" : "QA owner"} session.`, "ok");
    render();
    return true;
  }
  function undoQaSession() {
    if (!isQaPreview()) return;
    let undo = null;
    try {
      undo = JSON.parse(localStorage.getItem(QA_UNDO_KEY) || "null");
    } catch (err) {
      return;
    }
    if (!undo || !["admin", "customer"].includes(undo.role)) return;
    const s2 = get();
    const from = qaLastSession(s2);
    const to = qaLastSession(undo);
    try {
      localStorage.setItem(QA_REDO_KEY, JSON.stringify(qaSessionSnapshot(s2)));
      localStorage.removeItem(QA_UNDO_KEY);
    } catch (err) {
    }
    qaSessionMoveAudit("QA session undone", from, to);
    qaSessionRestore(undo);
  }
  function redoQaSession() {
    if (!isQaPreview()) return;
    let redo = null;
    try {
      redo = JSON.parse(localStorage.getItem(QA_REDO_KEY) || "null");
    } catch (err) {
      return;
    }
    if (!redo || !["admin", "customer"].includes(redo.role)) return;
    const s2 = get();
    const from = qaLastSession(s2);
    const to = qaLastSession(redo);
    try {
      localStorage.setItem(QA_UNDO_KEY, JSON.stringify(qaSessionSnapshot(s2)));
      localStorage.removeItem(QA_REDO_KEY);
    } catch (err) {
    }
    qaSessionMoveAudit("QA session redone", from, to);
    qaSessionRestore(redo);
  }
  function tickerHtml(s2, bt, st, openAuctions, guest = false) {
    if (guest || s2.role === "customer") return "";
    /* Read the live records, not the sample 30-day series: units logged today,
       jobs completed today, the lowest bid fee on an open auction and the fees
       already paid. These are the same figures the money pages use. */
    const today = todayISO();
    const jobs = Array.isArray(s2.roofing?.workOrders) ? s2.roofing.workOrders : [];
    const unitsToday = jobs.reduce((sum8, w) => sum8 + (Number((w.installed || {})[today]) || 0), 0);
    const done = typeof completedTotals === "function" ? completedTotals() : { todayJobs: 0, jobs: 0 };
    const liveAuctions = jobs.filter((w) => w.auction?.status === "open" && (!w.auction.endsAt || new Date(w.auction.endsAt).getTime() > Date.now()));
    const bidFree = typeof bidFreeEndsAt === "function" ? bidFreeEndsAt() : s2.bidFreeUntil;
    const bidFreeNow = Boolean(bidFree && new Date(bidFree).getTime() > Date.now());
    const fees = liveAuctions.map((w) => {
      const value = Number(w.auction?.bidFee);
      return Number.isFinite(value) && value >= 0 ? value : Number(s2.roofing?.bidFee) || 0;
    });
    const fromFee = fees.length ? Math.min(...fees) : Number(s2.roofing?.bidFee) || 0;
    const bidFeesPaid = jobs.reduce((sum8, w) => sum8 + (w.auction?.bids || []).reduce((x, b) => x + (Number(b.feePaid) || 0), 0), 0);
    return `<div class="ticker" aria-label="Live company snapshot">
          <div class="tick"><b>\u25CF Live</b> Company</div>
          <div class="tick"><b>Units today</b> ${numFmt(unitsToday)} <i class="up">\u25B2</i></div>
          <div class="tick"><b>Jobs completed</b> ${numFmt(done.jobs || 0)}</div>
          <div class="tick"><b>Jobs done today</b> ${numFmt(done.todayJobs || 0)}</div>
          <div class="tick"><b>Auctions</b> ${openAuctions} open</div>
          <div class="tick"><b>Bids from</b> ${bidFreeNow ? "Free now" : money(round2(fromFee * (1 + GST_RATE)))}</div>
          <div class="tick"><b>Bid fees</b> ${money(bidFeesPaid)}</div>
          ${s2.role === "admin" ? `<div class="tick"><b>MRR</b> ${money(s2.roofing.subscriptions.mrr)} <i class="up">\u25B2</i></div>` : ""}
        </div>`;
  }
  var ADVERTISING_NAV = /* @__PURE__ */ new Set(["roofing", "rhino", "honeybadger", "solar", "hvac", "electrical", "plumbing", "steam", "carpentry", "drywall", "welding", "windows", "eavestrough", "painting", "insulation", "concrete", "contractors", "customer-welcome", "customer-auctions", "customer-contractor", "main-partner", "outside-partner"]);
  function mobileTabs(s2, def) {
    const office = ["sales", "admin"].includes(s2.role);
    const items = s2.role === "customer" ? [
      ["today", "Today", "#/today", "sun"],
      ["customer-estimates", "Quotes", "#/customer-estimates", "file"],
      ["customer-progress", "Job", "#/customer-progress", "hammer"],
      ["customer-documents", "Docs", "#/customer-documents", "bill"],
      ["tiger-store", "Store", "#/tiger-store", "star"]
    ] : [
      ["today", "Today", "#/today", "sun"],
      ["work-orders", "Jobs", "#/work-orders", "hammer"],
      office ? ["quote-portal", "Quotes", "#/quote-portal", "file"] : ["auctions", "Auctions", "#/auctions", "gavel"],
      office ? ["money", "Money", "#/money", "wallet"] : ["jobs-in-progress", "Active", "#/jobs-in-progress", "check"],
      ["tiger-store", "Store", "#/tiger-store", "star"]
    ];
    return `<nav class="mobile-tabs" aria-label="Quick navigation">
    ${items.map(([key, label, href, ic]) => `<a href="${href}" class="${def.nav === key ? "active" : ""}">${icon(ic)}<span>${label}</span></a>`).join("")}
    <button type="button" data-action="nav-toggle">${icon("menu")}<span>Menu</span></button>
  </nav>`;
  }
  /* The office's own check of the day's storage limit, as the sign-in answer
     left it: one banner for the whole crew, gone when the day turns over. */
  var dayWarn = null;
  function shell(view2, def, guest = false) {
    const s2 = get();
    const basePersona = currentPersona();
    const persona = guest ? { name: "Visitor", email: "", label: "Public preview", tone: "muted" } : s2.remote ? { ...basePersona, name: s2.remote.name || basePersona.name, email: s2.remote.email || basePersona.email, label: s2.remote.role === "customer" ? "Homeowner" : ["hired", "active"].includes(s2.remote.status) ? basePersona.label : `${basePersona.label} \xB7 application in review`, tone: "tiger" } : basePersona;
    const premiumActive = !guest && typeof premiumMember === "function" ? premiumMember(s2) : null;
    const unread = visibleAlerts(s2).filter((a) => !a.read).length;
    const mutedBell = !guest && typeof PUSH_KINDS !== "undefined" && PUSH_KINDS.every((kind) => !pushOn(kind));
    /* The office's own check of the day's storage limit, as the sign-in answer
       left it: one banner for the whole crew, gone when the day turns over. */
    const usageWarn = !guest && dayWarn && dayWarn.day === todayISO() ? dayWarn : null;
    const bt = bundleTotals();
    const st = salesTotals();
    const openAuctions = s2.roofing.workOrders.filter((w) => w.auction?.status === "open" && (!w.auction.endsAt || new Date(w.auction.endsAt).getTime() > Date.now())).length;
    const roleOptions = [
      ["contractor", "Partner"],
      ["sales", "Sales associate"],
      ["admin", "Administrator"],
      ["customer", "Customer"]
    ];
    return `
    <a class="ts-skip-link" href="#view" id="ts-skip-link" data-action="skip-main">Skip to main content</a>
    <div class="shell">
      <div class="nav-backdrop" data-action="nav-close"></div>
      <aside class="sidebar" aria-label="Main navigation">
        <a class="brand brand-btn" href="${guest ? "#/welcome" : "#/today"}" title="${guest ? "Open the welcome page" : "Open the dashboard"}" aria-label="${guest ? "Welcome" : "Dashboard"}">
          <img class="brand-menu-logo" src="./icons/ts-logo-copper-black.webp?v=tb821" alt="" width="62" height="62" decoding="async" loading="lazy">
          <span class="brand-lockup"><span class="brand-name">Tiger Striped</span><span class="brand-sub">Dashboard</span></span>
        </a>
        <div class="sidebar-app-actions">
          ${!guest ? `<a class="btn primary sm block ts-sidebar-store" href="#/tiger-store" id="ts-sidebar-store-btn">${icon("star")}Tiger Striped Store</a>` : ""}
          ${!guest && canNoService(s2.role) ? (noServiceOn()
            ? `<button class="btn primary sm block no-service-on" data-action="no-service-sync">${icon("wifi-off")}No service mode \xB7 Sync now</button>`
            : `<button class="btn ghost sm block" data-action="no-service-toggle">${icon("wifi-off")}Jobsite has no service</button>`) : ""}
          ${!guest && ["admin", "sales", "contractor", "customer"].includes(s2.role) && supported() ? `<button class="btn ghost sm block" data-action="notify-toggle">${icon("bell")}${enabled() ? "Notifications on" : "Turn on notifications"}</button>` : ""}
          ${isInstalled() ? "" : `<button class="btn ghost sm block" data-action="install-app">${icon("download")}Install app</button>`}
          <button class="btn ghost sm block mt8" data-action="feedback-open">${icon("chat")}Send feedback</button>
        </div>
        ${navHtml(def, guest)}
        <div class="sidebar-foot">
          ${guest ? `<div class="sim-note mb12"><b>Guest mode.</b> Browse the sixteen trades, request a quote or apply. Create an account when you want to keep your jobs and quotes.</div>
            <a class="btn primary sm block" href="#/customer">${icon("user")}Create a customer account</a>
            <a class="btn ghost sm block mt8" href="#/contractor-apply">${icon("plus")}Become a partner</a>
            <a class="btn ghost sm block mt8" href="#/driver-apply">${icon("truck")}Become a driver</a>
            <a class="btn ghost sm block mt8" href="#/signin">${icon("lock")}Sign in</a>` : `
          <div class="flex gap10 mb10">
            <div class="avatar ${persona.tone}">${initials(persona.name)}</div>
            <div style="min-width:0">
              <div class="small" style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(persona.name)}</div>
              <div class="tiny dim">${esc(persona.label)}</div>
              ${premiumActive ? `<div class="mt4">${typeof premiumBadgeHtml === "function" ? premiumBadgeHtml(true) : ""}</div>` : ""}
            </div>
          </div>
          <button class="btn ghost sm block" data-action="password-open">${icon("lock")}Password &amp; sign-in</button>
          <button class="btn ghost sm block mt8" data-action="signout">${icon("logout")}Sign out</button>
          <button class="btn ghost sm block mt8" data-action="reset-demo">${icon("settings")}Reset this device</button>
          ${qaSessionSwitch(s2)}
          <div class="sim-note"><b>Your company records are on the server.</b> Signing out or resetting this device never deletes them.</div>`}
        </div>
      </aside>

      <div class="main">
        <a class="ts-top-mark" href="${guest ? "#/welcome" : "#/today"}" aria-label="Tiger Striped home" title="Tiger Striped">
          <img src="./icons/ts-logo-copper-black.webp?v=tb821" alt="Tiger Striped TS monogram" width="34" height="34" decoding="async" loading="lazy">
          <span class="ts-top-mark-word">Tiger Striped</span>
        </a>
        ${s2.adminView ? adminViewBanner(s2) : ""}
        <header class="topbar">
          <button class="icon-btn menu-btn" data-action="nav-toggle" aria-label="Open navigation">${icon("menu")}</button>
          <div class="topbar-title">
            <div class="eyebrow">${esc(view2.eyebrow || "Tiger Striped")}</div>
            <div class="t">${esc(view2.title || "Dashboard")}</div>
          </div>
          ${xpTopRewardsHtml(s2)}
          <div class="topbar-actions">
            ${!guest ? `<a class="btn xs ${def.nav === "tiger-store" ? "primary" : "ghost"} ts-store-top" href="#/tiger-store" id="ts-store-top-btn" aria-label="Open the Tiger Striped Store" title="Tiger Striped Store">${icon("star")}<span class="ts-store-top-label">Store</span></a>` : ""}
            ${!guest ? `<button class="btn xs ghost xp-spin-top" type="button" data-action="xp-wheel-open" aria-label="Open the XP Spin Wheel" title="XP Spin Wheel">${icon("star")}<span class="xp-spin-top-label">Spin</span></button>` : ""}
            ${!guest ? tigerStoreCartButtonHtml(s2) : ""}
            ${glance()}
            ${guest ? `<a class="btn xs ghost" href="#/signin">${icon("lock")}Sign in</a><a class="btn xs primary" href="#/contractor-apply">${icon("plus")}Become a partner</a>` : `${isAdminAccount(s2) && !s2.adminView ? `<select id="role-switch" aria-label="Role" style="width:auto;padding:7px 30px 7px 10px;font-size:15.8px;background-color:#191919">
              ${roleOptions.map(([v, l]) => `<option value="${v}" ${s2.role === v ? "selected" : ""}>${l}</option>`).join("")}
            </select>` : ""}
            ${`<button class="btn xs ghost quick-top" data-action="quick-actions" aria-label="Quick actions" title="Quick actions (Ctrl or Command Shift K)">${icon("bolt")}<span class="quick-top-label">Quick</span></button>
            <button class="icon-btn search-top" data-action="search-open" aria-label="Search everything" title="Search everything (Ctrl or Command K)">${icon("search")}</button>
            <button class="icon-btn${mutedBell ? " muted-bell" : ""}" data-action="bell" aria-label="${mutedBell ? "Notifications, muted" : `Notifications${unread ? `, ${unread} new` : ""}`}" title="${mutedBell ? "Push notices are muted in Quick actions" : "Notifications"}">
              ${icon(mutedBell ? "bell-off" : "bell")}${unread ? `<span class="dot-badge">${unread}</span>` : ""}
            </button>`}
            <button class="btn xs ghost ask-top" data-action="ask-reno" aria-label="Ask Reno where something is" title="Ask Reno where something is">${icon("spark")}<span class="tour-top-label">Ask</span></button>
            <button class="btn xs ghost tour-top" data-action="tour-start" aria-label="Learn this portal with Reno" title="Learn this portal with Reno">${icon("chat")}<span class="tour-top-label">Learn</span></button>
            <button class="icon-btn reno-top" data-action="reno-pop" aria-label="Reno, the site maintenance tiger" title="Reno \xB7 site health">${renoTigerFace("xs")}</button>
            <button class="icon-btn" data-action="signout" aria-label="Sign out" title="Sign out">${icon("logout")}</button>
            ${premiumActive && typeof premiumBadgeHtml === "function" ? `<span class="prem-top-badge">${premiumBadgeHtml()}</span>` : ""}
            <div class="avatar" title="${esc(persona.email)}">${initials(persona.name)}</div>`}
          </div>
        </header>
        ${tickerHtml(s2, bt, st, openAuctions, guest)}
        ${!guest && noServiceOn() ? `<div class="offline-banner no-service-banner" role="status">${icon("wifi-off")} <b>No service mode is on.</b> ${navigator.onLine ? "Cell or Wi-Fi is back. Tap Sync now to send this phone's saved work." : "Work is saved on this phone. When cell or Wi-Fi is back, tap Sync now."} <button class="btn xs primary" type="button" data-action="no-service-sync">${icon("check")}Sync now</button></div>` : navigator.onLine === false ? `<div class="offline-banner" role="status">${icon("alert")} <b>You are offline.</b> ${guest ? "Public pages you already opened still work. Some live details may be out of date." : cloudDirty() ? "Your latest changes are saved on this device and queued for the server." : "Everything already saved is on this device."} <button class="btn xs ghost" type="button" data-action="net-retry">Try again</button></div>` : ""}
        ${!guest && hasSampleCompany() ? `<div class="demo-banner">${icon("shield")} <b>Sample company loaded.</b> These jobs, partners and customers are practice data. <button class="btn xs ghost" data-action="sample-clear">Clear sample data</button></div>` : ""}
        ${usageWarn && (usageWarn.level === "urgent" || usageWarn.level === "over") ? `<div class="offline-banner" role="status">${icon("alert")} <b>Storage calls today: ${Number(usageWarn.storage || 0).toLocaleString("en-CA")} of ${Number(usageWarn.cap || 0).toLocaleString("en-CA")}.</b> ${usageWarn.level === "over" ? "The day's storage allowance is spent. The host can pause the office until midnight, so the hourly backups rest until tomorrow." : "At 100% the host can pause the office until midnight. Remove old pictures, or move to the paid plan."} <a class="btn xs ghost" href="#/usage">Show me the meter</a></div>` : ""}
        ${reviewsBar()}
        ${!guest && s2.remote ? `<div class="acct-note-wrap"><div class="note" style="margin:0;background:rgba(226,149,63,.08);border:1px solid rgba(226,149,63,.28)">${icon("shield")} <b>${esc(s2.remote.email)}</b> \xB7 ${s2.remote.role === "customer" ? "Homeowner account" : ["hired", "active"].includes(s2.remote.status) ? "Hired account" : "Application in review"} \u2014 stored on the Tiger Striped server, so this account opens on any phone or laptop.</div></div>` : ""}
        ${ADVERTISING_NAV.has(def.nav) && def.nav !== "welcome" ? mainPartnerAdStrip({ compact: true }) : ""}
        ${typeof tigerStoreAdBanner === "function" ? tigerStoreAdBanner(def.nav) : ""}
        ${pageArt(def.nav) || (CREST_NAV.has(def.nav) ? tsCrest(def.nav === "welcome" ? "xl" : "lg") : pageArtFallback(def.nav))}
        <main class="view" id="view" tabindex="-1">${view2.html || ""}</main>
        ${guest ? "" : mobileTabs(s2, def)}
      </div>
    </div>`;
  }
  /* The screens that open with the big crest at the top: the welcome, the
     sixteen trade portals and the auction feed. */
  var CREST_NAV = new Set([
    "welcome", "auctions", "auction-portal",
    "roofing", "rhino", "honeybadger", "solar", "hvac", "electrical", "plumbing",
    "steam", "carpentry", "drywall", "welding", "windows", "eavestrough",
    "painting", "insulation", "concrete",
  ]);
  var FOLDS_KEY = "tsf-open-folds";
  var restoringFolds = false;
  var foldRoute = "";
  var readOpenFolds = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOLDS_KEY) || "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  };
  var writeOpenFolds = (map) => {
    try {
      localStorage.setItem(FOLDS_KEY, JSON.stringify(map));
    } catch {
    }
    if (typeof accountDataPut === "function" && typeof accountDataState === "object" && accountDataState.loaded) accountDataPut("ui.folds", map);
  };
  var applyOpenFoldsValue = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    try {
      localStorage.setItem(FOLDS_KEY, JSON.stringify(value));
    } catch (err) { /* in-memory still works */ }
    if (foldRoute || document.querySelector("#app details")) restoreOpenFolds();
  };
  if (typeof accountDataRegister === "function") {
    accountDataRegister("ui.folds", {
      apply: applyOpenFoldsValue,
      read: () => {
        const saved = readOpenFolds();
        return Object.keys(saved).length ? saved : null;
      },
    });
  }
  var foldLabel = (details) => {
    const summary2 = details.querySelector(":scope > summary");
    if (!summary2) return "section";
    const head = summary2.querySelector("h3, h4");
    if (head?.textContent.trim()) return head.textContent.trim().replace(/\s+/g, " ").slice(0, 90);
    const clone = summary2.cloneNode(true);
    clone.querySelectorAll(".right, .pill, .badge, b").forEach((el) => el.remove());
    const text = clone.textContent.trim().replace(/\s+/g, " ");
    return (text || summary2.textContent.trim().replace(/\s+/g, " ")).slice(0, 90);
  };
  var foldKeys = (root, route) => {
    const seen = /* @__PURE__ */ new Map();
    return [...root.querySelectorAll("details")].map((d) => {
      if (d.id) return `${route}|#${d.id}`;
      const label = foldLabel(d);
      const n4 = (seen.get(label) || 0) + 1;
      seen.set(label, n4);
      return `${route}|${label}|${n4}`;
    });
  };
  var saveOpenFolds = () => {
    if (restoringFolds) return;
    const app = document.getElementById("app");
    if (!app || !foldRoute) return;
    const map = readOpenFolds();
    const keys = foldKeys(app, foldRoute);
    [...app.querySelectorAll("details")].forEach((d, i) => {
      map[keys[i]] = Boolean(d.open);
    });
    writeOpenFolds(map);
  };
  var restoreOpenFolds = () => {
    const app = document.getElementById("app");
    if (!app || !app.querySelector("details")) return;
    const { route } = parseHash();
    const map = readOpenFolds();
    const keys = foldKeys(app, route);
    restoringFolds = true;
    [...app.querySelectorAll("details")].forEach((d, i) => {
      if (Object.prototype.hasOwnProperty.call(map, keys[i])) d.open = Boolean(map[keys[i]]);
    });
    restoringFolds = false;
    foldRoute = route;
  };
  /* Dropdown bars slide open and closed. The bar's height eases from the title
     row to its content and back, so the page does not jump. Reduced motion keeps
     the instant open and close. */
  var foldWantOpen = (details) => Object.prototype.hasOwnProperty.call(details, "_foldWant") ? details._foldWant : Boolean(details.open);
  var foldSlide = (details, summary2, open) => {
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const body = details.querySelector(":scope > .fold-body");
    if (!body || reduce || typeof details.animate !== "function" || !details.classList.contains("fold")) {
      delete details._foldWant;
      details.style.overflow = "";
      details.open = open;
      saveOpenFolds();
      return;
    }
    const running = details._foldAnim;
    const startH = details.getBoundingClientRect().height;
    if (running) {
      try {
        running.cancel();
      } catch {}
      details._foldAnim = null;
    }
    details._foldWant = open;
    details.style.overflow = "hidden";
    if (open) {
      details.open = true;
      const endH = details.scrollHeight;
      const from = startH > 0 ? Math.min(startH, endH) : summary2.getBoundingClientRect().height;
      const anim = details.animate([{ height: `${from}px` }, { height: `${endH}px` }], { duration: 240, easing: "cubic-bezier(.2,.75,.2,1)" });
      details._foldAnim = anim;
      saveOpenFolds();
      const done = () => {
        if (details._foldAnim !== anim) return;
        details._foldAnim = null;
        delete details._foldWant;
        details.style.overflow = "";
        saveOpenFolds();
      };
      anim.finished.then(done, () => {});
    } else {
      const to = summary2.getBoundingClientRect().height;
      const anim = details.animate([{ height: `${startH}px` }, { height: `${to}px` }], { duration: 200, easing: "cubic-bezier(.4,0,.2,1)" });
      details._foldAnim = anim;
      const done = () => {
        if (details._foldAnim !== anim) return;
        details._foldAnim = null;
        delete details._foldWant;
        details.style.overflow = "";
        details.open = false;
        saveOpenFolds();
      };
      anim.finished.then(done, () => {});
    }
  };
  /* A phone draws a wide table as one labelled card per row. Rather than name
     every column on every screen by hand, any table that does not fit its card
     is stacked here and given the column headings as labels. Tables that already
     carry .stack keep the labels written for them. */
  function stackPhoneTables() {
    if (typeof window === "undefined" || !document.querySelectorAll) return;
    if (window.innerWidth > 640) return;
    document.querySelectorAll("#app .view .tbl-wrap").forEach((wrap) => {
      const table = wrap.querySelector("table");
      if (!table || table.classList.contains("stack")) return;
      if (table.scrollWidth <= wrap.clientWidth + 2) return;
      const heads = [...table.querySelectorAll("thead tr:last-child th")].map((th) => String(th.textContent || "").replace(/\s+/g, " ").trim());
      if (!heads.length) return;
      table.querySelectorAll("tbody tr").forEach((tr) => {
        [...tr.children].forEach((cell, i) => {
          if (cell.tagName !== "TD") return;
          if (cell.hasAttribute("colspan")) return;
          if (!cell.hasAttribute("data-label")) cell.setAttribute("data-label", heads[i] || "");
        });
      });
      table.classList.add("stack", "auto-stack");
    });
  }
  /* tb865: hex head bolts round every steel panel.
     One row of 18px silver hex head bolts runs round each panel, top, bottom
     and both sides, evenly spaced and set the same distance inside the edge.
     A size watcher draws the row again only when its panel changes size, so
     scrolling and clicking stay fast and a bolt never crosses the panel edge. */
  var BOLT_PANELS = ".card:not(.fold):not(.flush):not(.ts-stock-panel):not(.trade-art-app):not(.reno-ai-panel), .mk-card, .stat, .acct-stat, .page-head, .hero, .today-hero, .acct-hero, .mk-hero, .modal, .ts-store-card, .deck-card, .ask-box, .job-card, .box, .panel, .auth-card, .receipt, .ts-gov-tile";
  var boltRO = null, boltIO = null, boltSeen = null, boltNarrow = null, boltQueue = null, boltFrame = 0;
  function boltPaintOne(el) {
    if (!el || !el.isConnected) return;
    /* tb883: a closed <details> card shows only its summary. A layer put
       straight into the card is clipped to zero height there, so paint the
       visible summary instead; the card takes the layer back when it opens. */
    var closedDetails = el.tagName === "DETAILS" && !el.open;
    var host = closedDetails ? el.querySelector(":scope > summary") : el;
    if (!host) return;
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    var narrow = window.innerWidth <= 720;
    var box = el.__tbBoltBox;
    if (el.__tbBoltW === w && el.__tbBoltH === h && el.__tbBoltN === narrow && el.__tbBoltHost === host && box && box.parentNode === host) return;
    if (box && box.parentNode) box.remove();
    el.__tbBoltBox = null;
    if (w < 104 || h < 76) return;
    var B = 18, INSET = 8, half = B / 2;
    var x0 = INSET + half, y0 = INSET + half, x1 = w - x0, y1 = h - y0;
    var innerW = x1 - x0, innerH = y1 - y0;
    if (innerW < 8 || innerH < 8) return;
    /* tb910: fewer bolts, spaced further apart round every panel. */
    /* tb969: a bolt sits in every corner, and each side is split into the
       same number of equal gaps, with the same count on opposite sides, so
       the row mirrors left to right and top to bottom and the corner gaps
       match along each side. */
    var S = narrow ? 225 : 260;
    if (Math.min(w, h) < 230) S = narrow ? 150 : 165;
    var nH = Math.max(1, Math.round(innerW / S));
    var nV = Math.max(1, Math.round(innerH / S));
    var gapH = innerW / nH, gapV = innerH / nV;
    box = document.createElement("div");
    box.className = "tb-bolts";
    box.setAttribute("aria-hidden", "true");
    var dots = [];
    for (var hc = 0; hc <= nH; hc++) {
      var px = x0 + hc * gapH;
      dots.push([px, y0]);
      dots.push([px, y1]);
    }
    for (var vc = 1; vc < nV; vc++) {
      var py = y0 + vc * gapV;
      dots.push([x0, py]);
      dots.push([x1, py]);
    }
    /* tb881: leave out any bolt that would sit on a word or a control. */
    var pad = 2;
    var blocked = new Array(dots.length).fill(false);
    var anyLeft = function () { return blocked.some(function (b) { return !b; }); };
    /* tb899: measure in the panel's own layout pixels, not the animated
       pixels. A popup scales in while the first bolts are placed; without
       this correction the word boxes look smaller than they are and bolts
       land on the writing. Translation cancels between the two boxes; the
       scale is the drawn width over the layout width. */
    var panelRect = host.getBoundingClientRect();
    var layoutW = host.offsetWidth || w;
    var layoutH = host.offsetHeight || h;
    var scaleX = layoutW > 0 && panelRect.width > 0 ? panelRect.width / layoutW : 1;
    var scaleY = layoutH > 0 && panelRect.height > 0 ? panelRect.height / layoutH : 1;
    var originX = panelRect.left + (host.clientLeft || 0) * scaleX;
    var originY = panelRect.top + (host.clientTop || 0) * scaleY;
    var localRect = function (rc) {
      if (!rc || rc.width < 0.5 || rc.height < 0.5) return null;
      var l = (rc.left - originX) / scaleX, t = (rc.top - originY) / scaleY;
      var r = (rc.right - originX) / scaleX, b = (rc.bottom - originY) / scaleY;
      if (r < 0 || b < 0 || l > w || t > h) return null;
      return [l, t, r, b];
    };
    var blockRect = function (lr) {
      if (!lr) return;
      for (var j = 0; j < dots.length; j++) {
        if (blocked[j]) continue;
        var dx = dots[j][0], dy = dots[j][1];
        if (lr[2] > dx - half - pad && lr[0] < dx + half + pad && lr[3] > dy - half - pad && lr[1] < dy + half + pad) blocked[j] = true;
      }
    };
    var controls = host.querySelectorAll("button,a,input,select,textarea,label,summary,video,[role='button'],[role='link'],[role='tab'],[data-action]");
    for (var ci = 0; ci < controls.length && anyLeft(); ci++) {
      var ctrl = controls[ci];
      if (ctrl.closest(".tb-bolts")) continue;
      blockRect(localRect(ctrl.getBoundingClientRect()));
    }
    if (anyLeft() && document.createTreeWalker && document.createRange) {
      var walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
          var par = node.parentElement;
          if (!par || par.closest(".tb-bolts")) return NodeFilter.FILTER_REJECT;
          var tag = par.tagName;
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "OPTION") return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      var range = document.createRange();
      var tn;
      while (anyLeft() && (tn = walker.nextNode())) {
        range.selectNodeContents(tn);
        var rects = range.getClientRects();
        for (var ri = 0; ri < rects.length && anyLeft(); ri++) blockRect(localRect(rects[ri]));
      }
      try { range.detach(); } catch (err) {}
    }
    var kept = [];
    for (var ki = 0; ki < dots.length; ki++) {
      if (!blocked[ki]) kept.push(dots[ki][0].toFixed(1) + "," + dots[ki][1].toFixed(1));
    }
    box.innerHTML = kept.map((p) => {
      var xy = p.split(",");
      return "<span class=\"tb-bolt\" style=\"left:" + xy[0] + "px;top:" + xy[1] + "px\"></span>";
    }).join("");
    var cs = window.getComputedStyle ? getComputedStyle(host) : null;
    if (cs && cs.position === "static") host.classList.add("tb-bolted");
    host.appendChild(box);
    el.__tbBoltBox = box;
    el.__tbBoltHost = host;
    el.__tbBoltW = w;
    el.__tbBoltH = h;
    el.__tbBoltN = narrow;
  }
  function boltQueueOne(el) {
    if (!el || el.__tbNear === false) return;
    if (!boltQueue) boltQueue = new Set();
    boltQueue.add(el);
    if (boltFrame) return;
    var run = () => {
      boltFrame = 0;
      var list = [...boltQueue];
      boltQueue.clear();
      list.forEach(boltPaintOne);
    };
    boltFrame = typeof requestAnimationFrame === "function" ? requestAnimationFrame(run) : setTimeout(run, 16);
  }
  /* Cheap pass on every redraw: list the panels, add a size watcher to any new
     one, and let the watcher ask for a paint only where a size really changed.
     This step reads no sizes and changes nothing on screen, so it never slows a
     click or a scroll. */
  function paintBolts() {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    var nodes = [];
    try {
      document.querySelectorAll("#app :is(" + BOLT_PANELS + "), #modal-root :is(" + BOLT_PANELS + ")").forEach((n) => nodes.push(n));
    } catch (err) {
      return;
    }
    if (typeof ResizeObserver === "undefined") {
      nodes.forEach(boltQueueOne);
      return;
    }
    if (!boltSeen) boltSeen = new Set();
    /* tb912: a long Store shelf has dozens of panels. Only paint the panels
       near the visible screen; the rest get their bolts when they scroll close.
       This keeps the first Store click quick on a phone or a slow computer. */
    var hasIO = typeof IntersectionObserver !== "undefined";
    if (hasIO && !boltIO) {
      boltIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          var el = en.target;
          el.__tbNear = en.isIntersecting;
          if (en.isIntersecting) {
            el.__tbBoltW = -1;
            boltQueueOne(el);
          }
        });
      }, { root: null, rootMargin: "360px 0px 360px 0px" });
    }
    if (!boltRO) boltRO = new ResizeObserver((entries) => {
      entries.forEach((en) => {
        if (en.target.__tbNear === false) return;
        boltQueueOne(en.target);
      });
    });
    boltSeen.forEach((el) => {
      if (!el.isConnected) {
        try { boltRO.unobserve(el); } catch (err) {}
        if (boltIO) { try { boltIO.unobserve(el); } catch (err) {} }
        boltSeen.delete(el);
      }
    });
    var narrow = window.innerWidth <= 720;
    if (boltNarrow !== narrow) {
      boltNarrow = narrow;
      boltSeen.forEach((el) => {
        if (el.__tbNear === false) return;
        el.__tbBoltW = -1;
        boltQueueOne(el);
      });
    }
    nodes.forEach((el) => {
      if (boltSeen.has(el)) return;
      boltSeen.add(el);
      if (hasIO) el.__tbNear = false;
      try { boltRO.observe(el); } catch (err) {}
      if (hasIO) { try { boltIO.observe(el); } catch (err) {} }
    });
  }
  /* tb911: now and then a realistic chrome ratchet visits one bolt that is on
     screen, sweeps it tight with four ratchet strokes, and leaves. It runs every
     few minutes and never blocks a tap or a scroll. */
  var RATCHET_SVG = `<svg viewBox="0 0 280 140" width="280" height="140" aria-hidden="true">
    <defs>
      <linearGradient id="rtChrome" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fbfdff"/><stop offset=".18" stop-color="#d9e1e8"/>
        <stop offset=".42" stop-color="#8e99a3"/><stop offset=".58" stop-color="#f0f4f7"/>
        <stop offset=".8" stop-color="#707b85"/><stop offset="1" stop-color="#343c43"/>
      </linearGradient>
      <radialGradient id="rtHead" cx=".35" cy=".28" r=".78">
        <stop offset="0" stop-color="#ffffff"/><stop offset=".30" stop-color="#dde4ea"/>
        <stop offset=".62" stop-color="#8f9aa4"/><stop offset=".86" stop-color="#555f68"/>
        <stop offset="1" stop-color="#20262b"/>
      </radialGradient>
      <linearGradient id="rtGrip" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#59626a"/><stop offset=".3" stop-color="#2b3137"/>
        <stop offset=".7" stop-color="#15191c"/><stop offset="1" stop-color="#050607"/>
      </linearGradient>
      <radialGradient id="rtSocket" cx=".4" cy=".35" r=".7">
        <stop offset="0" stop-color="#3e464d"/><stop offset=".65" stop-color="#171b1f"/>
        <stop offset="1" stop-color="#050607"/>
      </radialGradient>
    </defs>
    <g transform="rotate(15 44 70)">
      <rect x="49" y="58" width="176" height="24" rx="12" fill="url(#rtChrome)" stroke="#15191c" stroke-width="2"/>
      <path d="M66 63 H198" stroke="rgba(255,255,255,.75)" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      <rect x="176" y="53" width="88" height="34" rx="17" fill="url(#rtGrip)" stroke="#07090a" stroke-width="2"/>
      <path d="M188 59 V81 M196 59 V81 M204 59 V81 M212 59 V81 M220 59 V81 M228 59 V81 M236 59 V81 M244 59 V81 M252 59 V81" stroke="rgba(255,255,255,.16)" stroke-width="2"/>
      <rect x="254" y="57" width="15" height="26" rx="7" fill="url(#rtChrome)" stroke="#1c2227" stroke-width="1.5"/>
      <circle cx="266" cy="70" r="5" fill="#20262b" stroke="#99a4ad" stroke-width="1.5"/>
    </g>
    <circle cx="44" cy="70" r="31" fill="url(#rtHead)" stroke="#101417" stroke-width="3"/>
    <circle cx="44" cy="70" r="26" fill="none" stroke="#e7edf2" stroke-width="5" stroke-dasharray="4.5 3.5" opacity=".85"/>
    <circle cx="44" cy="70" r="20.5" fill="url(#rtChrome)" stroke="#545f68" stroke-width="1.8"/>
    <circle cx="44" cy="70" r="12" fill="url(#rtSocket)" stroke="#b9c4cd" stroke-width="2"/>
    <polygon points="44,61 51.5,65.5 51.5,74.5 44,79 36.5,74.5 36.5,65.5" fill="#171c20" stroke="#7d8993" stroke-width="1.3"/>
    <circle cx="44" cy="70" r="4" fill="#050607"/>
    <path d="M18 56 A31 31 0 0 1 58 40" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="59" y="39" width="24" height="11" rx="5.5" transform="rotate(24 59 39)" fill="url(#rtChrome)" stroke="#1b2126" stroke-width="1.5"/>
    <circle cx="60" cy="44" r="2.4" fill="#1e2429"/>
    <path d="M71 48 Q84 50 82 62" fill="none" stroke="#c8d2da" stroke-width="3" stroke-linecap="round" opacity=".85"/>
  </svg>`;
  var ratchetTimer = 0, ratchetBusy = false, ratchetLast = null;
  function ratchetSchedule(wait) {
    clearTimeout(ratchetTimer);
    var ms = typeof wait === "number" ? wait : 120000 + Math.random() * 120000;
    ratchetTimer = setTimeout(function () { ratchetOnce(); }, ms);
  }
  function ratchetOnce(force) {
    if (ratchetBusy) return false;
    if (typeof document === "undefined" || !document.body) { ratchetSchedule(20000); return false; }
    if (document.visibilityState === "hidden") { if (!force) ratchetSchedule(30000); return false; }
    if (!force && (document.getElementById("market-win-cut") || document.getElementById("celebration-cut"))) { ratchetSchedule(30000); return false; }
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches && !force) {
      ratchetSchedule(180000); return false;
    }
    var vw = window.innerWidth || 1280, vh = window.innerHeight || 800;
    var list = [];
    document.querySelectorAll("#app .tb-bolt").forEach(function (b) {
      var r = b.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      if (r.left < -4 || r.top < -4 || r.right > vw + 4 || r.bottom > vh + 4) return;
      var host = b.closest(".tb-bolts");
      if (!host || host.offsetParent === null && getComputedStyle(host).position !== "fixed") return;
      list.push(b);
    });
    if (!list.length) { if (!force) ratchetSchedule(45000); return false; }
    var pick = list[Math.floor(Math.random() * list.length)];
    if (list.length > 1 && pick === ratchetLast) pick = list[(list.indexOf(pick) + 1) % list.length];
    ratchetLast = pick;
    var rc = pick.getBoundingClientRect();
    var bx = rc.left + rc.width / 2, by = rc.top + rc.height / 2;
    ratchetBusy = true;
    var pos = document.createElement("div");
    pos.className = "tb-ratchet-pos";
    pos.setAttribute("aria-hidden", "true");
    pos.style.left = bx.toFixed(1) + "px";
    pos.style.top = by.toFixed(1) + "px";
    var spin = document.createElement("div");
    spin.className = "tb-ratchet-spin";
    spin.innerHTML = RATCHET_SVG;
    pos.appendChild(spin);
    document.body.appendChild(pos);
    var total = 3900, enter = 480, stroke = 560, tighten = 360, strokes = 4;
    var frames = [
      { transform: "translate(140px, 72px) rotate(-34deg)", opacity: 0, offset: 0 },
      { transform: "translate(0px, 0px) rotate(-18deg)", opacity: 1, offset: enter / total }
    ];
    for (var i = 0; i < strokes; i++) {
      var base = enter + i * stroke;
      frames.push({ transform: "translate(0px, 0px) rotate(-18deg)", offset: base / total });
      frames.push({ transform: "translate(0px, 0px) rotate(13deg)", offset: (base + tighten) / total });
      frames.push({ transform: "translate(0px, 0px) rotate(-18deg)", offset: (base + stroke - 10) / total });
    }
    var outAt = enter + strokes * stroke;
    frames.push({ transform: "translate(0px, 0px) rotate(-18deg)", opacity: 1, offset: outAt / total });
    frames.push({ transform: "translate(110px, 54px) rotate(-34deg)", opacity: 0, offset: 1 });
    var finish = function () {
      try { pos.remove(); } catch (e) {}
      ratchetBusy = false;
      ratchetLast = pick;
      if (!force) ratchetSchedule();
      else ratchetSchedule();
    };
    try {
      var anim = spin.animate(frames, { duration: total, easing: "linear", fill: "both" });
      /* tb969: the hex head keeps the angle the ratchet leaves it at. It no
         longer jumps back to its old angle when the tool leaves, and the next
         visit starts from the angle it stopped at. */
      var fromRot = Number(pick.__tbRot) || 0;
      var toRot = fromRot + 60;
      pick.__tbRot = toRot;
      pick.style.rotate = toRot + "deg";
      if (pick.animate) {
        try {
          var deg = function (turn) { return (fromRot + turn) + "deg"; };
          pick.animate([
            { rotate: deg(0), offset: 0 },
            { rotate: deg(0), offset: enter / total },
            { rotate: deg(15), offset: (enter + tighten) / total },
            { rotate: deg(15), offset: (enter + stroke) / total },
            { rotate: deg(30), offset: (enter + stroke + tighten) / total },
            { rotate: deg(30), offset: (enter + 2 * stroke) / total },
            { rotate: deg(45), offset: (enter + 2 * stroke + tighten) / total },
            { rotate: deg(45), offset: (enter + 3 * stroke) / total },
            { rotate: deg(60), offset: (outAt - (stroke - tighten)) / total },
            { rotate: deg(60), offset: 1 }
          ], { duration: total, easing: "ease-out", fill: "none" });
        } catch (e2) {}
      }
      anim.finished.then(finish, finish);
      setTimeout(function () { if (ratchetBusy && pos.isConnected) finish(); }, total + 900);
    } catch (e3) {
      spin.style.transition = "transform .4s";
      setTimeout(finish, 900);
    }
    return true;
  }
  if (typeof window !== "undefined") {
    window.__tsfTightenBolt = function () { return ratchetOnce(true); };
    document.addEventListener("tsf:tighten-bolt", function () { ratchetOnce(true); });
  }
  /* The install offer and the Voice control belong to the page, not to the shell,
     which is drawn again on every screen. Keep both seated after any redraw. */
  function phoneChrome() {
    if (typeof syncInstallBanner === "function") syncInstallBanner();
    if (typeof voiceDriveReseat === "function") voiceDriveReseat();
    if (typeof renoAssistReseat === "function") renoAssistReseat();
    mountPageShare();
    paintBolts();
  }
  /* tb868: a press must answer at once. The redraw puts the new screen and its
     words on screen first; the housekeeping that has to read the new page
     (bolt rows, table labels, sidebar place, share bar, tour marker) runs
     right after that first picture is painted. Reading sizes before the first
     paint forced the browser to lay out the whole screen twice and held every
     button press for a third of a second on the Store. */
  var afterPaintQueue = [];
  var afterPaintFrame = 0;
  var renderDone = 0;
  var forceRedrawForAction = false;
  function afterFirstPaint(fn) {
    afterPaintQueue.push(fn);
    if (afterPaintFrame) return;
    if (typeof requestAnimationFrame !== "function") {
      const list0 = afterPaintQueue;
      afterPaintQueue = [];
      list0.forEach((f) => { try { f(); } catch (err) {} });
      return;
    }
    afterPaintFrame = requestAnimationFrame(() => {
      afterPaintFrame = requestAnimationFrame(() => {
        afterPaintFrame = 0;
        const list = afterPaintQueue;
        afterPaintQueue = [];
        list.forEach((f) => { try { f(); } catch (err) {} });
      });
    });
  }
  var phoneChromeQueued = false;
  function queuePhoneChrome() {
    if (phoneChromeQueued) return;
    phoneChromeQueued = true;
    const run = () => {
      phoneChromeQueued = false;
      phoneChrome();
    };
    if (typeof requestAnimationFrame === "function") afterFirstPaint(run);
    else setTimeout(run, 16);
  }
  if (typeof window !== "undefined" && typeof MutationObserver !== "undefined" && document.body) {
    new MutationObserver(queuePhoneChrome).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", queuePhoneChrome);
    /* tb881: a press can swap words or buttons inside the same panel without
       changing its size. Check that panel again once the swap is drawn. */
    document.addEventListener("click", (ev) => {
      const t = ev.target && ev.target.closest ? ev.target.closest(BOLT_PANELS) : null;
      if (!t || !t.__tbBoltBox) return;
      setTimeout(() => {
        if (!t.isConnected) return;
        t.__tbBoltW = -1;
        boltQueueOne(t);
      }, 120);
    }, true);
  }
  function render() {
    /* Read the scroll place before anything changes a class on the body or the
       screen. Reading it after a class change makes the browser lay out the old
       screen again, which is slow when leaving a big screen like the Store (tb869). */
    const keepAtStart = window.scrollY;
    const sideStart = document.querySelector("#app .sidebar");
    if (sideStart) sidebarScrollTop = sideStart.scrollTop;
    const s2 = get();
    applyPrefs(s2);
    /* A page draw also asks for the account's saved page data when it has not
       loaded yet, so a fresh device restores it even after a slow sign-in. */
    if (typeof accountDataTouch === "function") accountDataTouch();
    trackSession();
    /* Reno waves hello when the session changes to a signed-in one. */
    if (typeof renoWatchSignIn === "function") renoWatchSignIn(s2);
    const app = document.getElementById("app");
    if (!app) return;
    liftSplash();
    const { route, param, query } = parseHash();
    /* Dark lacquer and copper theme on every portal except the four that keep
       their own look. Market, Paw-n and the Store get larger type as well.
       Set before any early return, so sign-in and guest pages match the route. */
    const themeNav = String((ROUTES[route] || ROUTES.roofing)?.nav || "");
    document.body.classList.toggle("ts-lacquer", !["market", "tradesbook", "tool-delivery", "market-ledger"].includes(themeNav));
    document.body.classList.toggle("ts-big", ["market", "tigers-pawn", "tiger-store", "premium"].includes(themeNav));
    /* A money screen adds up what it has, so it asks for the rest of the lists on
       the way in. A list screen does not: it shows its first page and offers the
       button that brings the next one. */
    /* The office adds up the money itself, so a money screen is exact without
       reading every row. The note that used to say "this covers a page" is gone. */
    /* A click that opens another screen, or another portal, starts at the top.
       The email and the role are part of the key, so a role switch counts too. */
    const viewKey = [route, param || "", query || "", s2.role || "", s2.roleName || "", s2.auth?.email || "", s2.customerSession || ""].join("|");
    const pageKey = [route, param || "", s2.role || "", s2.roleName || "", s2.auth?.email || "", s2.customerSession || ""].join("|");
    const pageChanged = pageKey !== lastPageKey;
    const viewChanged = viewKey !== lastViewKey;
    if (!pageChanged && pageScrolling && !forceRedrawForAction) {
      scrollQuietRender = true;
      clearTimeout(scrollQuietTimer);
      scrollQuietTimer = setTimeout(flushScrollQuietRender, 450);
      return;
    }
    lastViewKey = viewKey;
    lastPageKey = pageKey;
    /* Reno turns up on every page open, in the pose that matches the role. */
    requireDailyLogin();
    if (formLockHeld(route)) return;
    if (s2.auth.mustChange && !s2.auth.signedOut) {
      app.innerHTML = changePassword2().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    /* An office that requires two-factor holds a person on the setup card until
       the code is on. The office refuses to answer until then, so this is the
       only screen that can work. */
    if (s2.twoFactorRequired && !s2.auth.signedOut && s2.role !== "customer") {
      app.innerHTML = twoFactorGatePage(s2).html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    /* The password page is also a page a signed-in person can open on purpose
       from the sidebar, not only the wall after a one-time code. */
    if (route === "change-password" && !s2.auth.signedOut) {
      app.innerHTML = changePassword2().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (s2.auth.loginDue && !["signin", "signup"].includes(route)) {
      app.innerHTML = s2.role === "customer" ? login3().html : login2().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (route === "signin") {
      app.innerHTML = login2().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (route === "signup") {
      app.innerHTML = onboarding().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (s2.role === "customer" && signedCustomer()) {
      const typed = (location.hash || "").replace(/^#\/?/, "").split("/")[0] || "customer";
      const mine = ["welcome", "pricing", "calculator", "today", "inbox", "customer", "customer-auctions", "customer-contractor", "customer-sales", "job-chat", "customer-inside", "customer-stats", "customer-help", "customer-contracts", "customer-estimates", "customer-3d", "customer-progress", "customer-documents", "customer-disputes", "market", "tigers-pawn", "tool-delivery", "quote", "booking", "contractor-apply", "driver-apply", "tiger-store", "premium", "premium-product", "product", "tiger-store-track", "gift-card", "health-safety", "outside-partner", "main-partner", "advertising", "support", "ballpark",     "privacy", "devices", "dpa", "location", "vendors", "dependencies", "pci", "gdpr", "policies", "encryption", "trust", "questionnaire", "change-log", ""];
      if (!mine.includes(typed)) {
        /* A homeowner who opens the app at another address, or who launches the
           installed app at the root, lands on their own welcome page \u2014 not on
           whatever screen happened to be first in the list. */
        location.hash = "#/customer";
        return;
      }
    }
    const openToPublic = String(location.hash || "").startsWith("#/customer") || String(location.hash || "").startsWith("#/quote") || String(location.hash || "").startsWith("#/contractor-apply") || String(location.hash || "").startsWith("#/driver-apply") || String(location.hash || "").startsWith("#/booking") || PUBLIC_VIEW_ROUTES.has(route);
    if (!s2.auth.onboarded && !openToPublic) {
      rememberEmailConfirm(location.hash);
      app.innerHTML = onboarding().html;
      return;
    }
    if (s2.auth.signedOut && !openToPublic) {
      rememberEmailConfirm(location.hash);
      app.innerHTML = login2().html;
      return;
    }
    /* The office clicked Confirm in a booking email while signed out. Sign-in
       lands on the welcome screen; go back to the confirm link once. */
    if (!s2.auth.signedOut && s2.role !== "customer" && ["admin", "sales"].includes(s2.role) && ["welcome", "roofing", "today"].includes(route)) {
      const back = emailConfirmReturn();
      if (back) {
        location.hash = back;
        return;
      }
    }
    const guest = isGuestView(s2, route);
    if (guest && SHOWCASE_ROUTES.has(route) && Date.now() - guestShowcaseAt > 15e3) refreshGuestShowcase();
    if (route === "job-chat" && s2.role === "customer" && !signedCustomer()) {
      app.innerHTML = login3().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    /* The customer sign-in page is the way in for anyone who is not signed in as
       a customer: a visitor or a staff member who opens it gets the customer
       sign-in, never the office "Restricted" screen. */
    if ((s2.role === "customer" || route === "customer") && ["today", "customer", "customer-auctions", "customer-contractor", "customer-sales", "customer-inside", "customer-stats", "customer-help", "customer-contracts", "customer-estimates", "customer-3d", "customer-progress", "customer-documents", "customer-disputes"].includes(route) && !signedCustomer()) {
      app.innerHTML = login3().html;
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    if (!isSignedOut(s2) && s2.role === "customer" && !["welcome", "pricing", "calculator", "today", "inbox", "customer", "customer-auctions", "customer-contractor", "customer-sales", "job-chat", "customer-inside", "customer-stats", "customer-help", "customer-contracts", "customer-estimates", "customer-3d", "customer-progress", "customer-documents", "customer-disputes", "market", "tigers-pawn", "tool-delivery", "quote", "booking", "contractor-apply", "driver-apply", "tiger-store", "premium", "premium-product", "product", "tiger-store-track", "gift-card", "health-safety", "outside-partner", "main-partner", "advertising", "support", "ballpark", "privacy", "devices"].includes(route)) {
      location.hash = "#/customer";
      return;
    }
    /* A crew login is deliberately narrow: their own partner's work, the safety
       papers, the job chat and the crew board \u2014 and no screen that carries the
       partner's money, bids, fees or books. Anything else sends them home. */
    /* A screen role opens only the screens its table lists. Welcome, Privacy and
       Support always open, so a person can always find their way out, and the
       page names the screens their role does open. */
    if (!isSignedOut(s2) && screenRole(s2) && !screenAllowed(route)) {
      const held = screenRole(s2);
      const catalog = typeof rolesCatalog === "function" ? rolesCatalog() : [];
      const names = (held.screens || []).map((key) => (catalog.find((item) => item.route === key) || {}).label || key);
      app.innerHTML = shell(
        {
          title: "Not your screen",
          eyebrow: "Your role",
          html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Not your screen", "muted")}</div><h1>${esc(held.label || s2.roleName || "Your role")} does not open this screen</h1><div class="lede">Your role opens ${names.length} screen${names.length === 1 ? "" : "s"}: ${esc(names.slice(0, 10).join(", "))}${names.length > 10 ? " and more" : ""}. Welcome, Privacy and Support are always open.</div></div><div class="actions"><a class="btn subtle" href="#/welcome">${icon("home")}Welcome</a><a class="btn ghost" href="#/support">${icon("chat")}Ask for another screen</a></div></div>`
        },
        { view: () => ({ title: "Not your screen", html: "" }), nav: "" }
      );
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    /* The crew gate reads the shared page list and role gate, so it can never
       drift from the menu, Ask Reno, the tours or the page list. */
    if (!isSignedOut(s2) && s2.role === "worker" && !pageCanOpen(route, "worker", s2)) {
      location.hash = "#/crew";
      return;
    }
    const def = ROUTES[route] || ROUTES.roofing;
    /* The usage meter belongs to the owner's account, not to the admin view. */
    const allowedRoles = route === "usage" && isAdminAccount(s2) ? null : ROUTE_ROLES[route];
    if (allowedRoles && !guest && !allowedRoles.includes(s2.role)) {
      /* A sales associate is the office team too, and has no role switch, so the
         old card told them this area was for the office team and to switch role
         in the top bar \u2014 neither of which was true for them. Each role now
         reads where the screen actually lives. */
      const copy = ["accounting", "accounting-portal"].includes(route)
        ? { title: "The books are closed to this role", body: "Accounting and bookkeeping \u2014 the ledger, job margins, GST position and the holdback register \u2014 is open to the administrator only." }
        : route === "crew"
          ? { title: "My crew is the crew's own screen", body: "A crew login sees its own jobs, hours and check-ins here. The office reads the same work on Partner cards and Jobs in progress." }
          : s2.role === "sales"
            ? { title: "This screen is the administrator's", body: "Payroll, subscription revenue, the team and the owner dashboard are kept by the owner. Your own book is on Today, Money and Customer book." }
            : { title: "This area is for the office team", body: "Invoices, receipts, subscription revenue and these settings are handled by the office." };
      app.innerHTML = shell(
        {
          title: copy.title,
          eyebrow: "Restricted",
          html: `<div class="page-head"><div><div class="flex gap8 mb6">${badge("Restricted", "muted")}</div><h1>${copy.title}</h1><div class="lede">${copy.body}</div></div><div class="actions"><a class="btn subtle" href="#/today">${icon("home")}Today</a><a class="btn ghost" href="#/support">${icon("chat")}Contact support</a></div></div>`
        },
        def
      );
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    let view2;
    try {
      view2 = def.view(param, query) || {};
    } catch (err) {
      console.error("View failed", route, err);
      lastViewError = {
        message: err && (err.message || String(err)) || "No message",
        route: location.hash || `#/${route}`,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        role: (get() && get().role) || "guest"
      };
      /* A crash caught by the error card must still reach the office list, with
         the screen it happened on. Without this the card keeps the fault on one
         device and the office never counts it. */
      noteError("view", lastViewError.message, lastViewError.route);
      view2 = {
        title: "Something went wrong",
        eyebrow: "Error",
        html: `<div class="card error-card">
          <div class="flex gap10" style="align-items:center"><span class="error-badge">${icon("alert")}</span><div><h3>That screen hit an error</h3><div class="small muted">Nothing was saved, and the rest of the app still works.</div></div></div>
          <div class="note bad mt12"><b>${esc(lastViewError.message)}</b><div class="tiny mt6">${esc(fmtDateTime(lastViewError.at))} \xB7 ${esc(lastViewError.route)} \xB7 ${esc(lastViewError.role)}</div></div>
          <div class="btn-row mt14">
            <button class="btn primary sm" type="button" data-action="error-retry">${icon("activity")}Try that screen again</button>
            <a class="btn subtle sm" href="#/roofing">Back to the portal</a>
            <button class="btn ghost sm" type="button" data-action="error-brief">${icon("file")}Copy the brief</button>
            <a class="btn ghost sm" href="#/support">Ask the office</a>
          </div>
          <div class="tiny dim mt12">The brief carries the page, your role, the time and the exact message, so the office can follow the same steps.</div>
        </div>`
      };
    }
    const hadOpenFold = Boolean(app.querySelector("details[open]"));
    const swap = () => {
      /* The place was read at the top of render(), before any class on the body
         changed, so drawing the screen does not lay out the old one (tb869). */
      const keepAt = keepAtStart;
      const scrollGuard = userScrollSeq;
      renderDone += 1;
      rememberNavOpen();
      app.innerHTML = shell(view2, def, guest);
      /* Cheap fixes that must be in place for the first picture stay here. The
         rest wait for the first picture (tb868). */
      syncInstallBanner();
      mountPageShare();
      wireReviewsBar();
      restoreOpenFolds();
      if (document.getElementById("tiger-store-payments") && typeof tigerStoreFetchPayStatus === "function") {
        try {
          tigerStoreFetchPayStatus().then(() => tigerStorePaintPayStatus());
        } catch (err) {
        }
      }
      if (typeof tsAdTrackAfterRender === "function") tsAdTrackAfterRender();
      syncPageScrollLock();
      afterFirstPaint(() => {
        restoreSidebarScroll();
        if (!guest && typeof aiInsightMountStrip === "function") aiInsightMountStrip(route);
        stackPhoneTables();
        tidyScreen();
        phoneChrome();
        /* A guided tour that is part-way through follows the page it just opened. */
        if (typeof tourReflow === "function") tourReflow();
        if (typeof tourInvite === "function") tourInvite(s2);
      });
      /* End-of-job rating pop-up for a customer once the completion money has
         left escrow. It never opens over another dialog. */
      if (typeof autoOpenJobRatingPrompt === "function") setTimeout(() => autoOpenJobRatingPrompt(), 500);
      if (!guest && route === "quotes" && query) {
        const confirmId = emailConfirmId(query);
        if (confirmId) autoConfirmFromEmail(confirmId);
      }
      if (viewChanged) {
        /* Start at the top once. A late layout or fade may move the page again;
           bring it back to the top only if the reader has not started to scroll. */
        pageTop();
        const settleTop = () => {
          if (userScrollSeq !== scrollGuard) return;
          pageTop();
        };
        requestAnimationFrame(settleTop);
        setTimeout(settleTop, 70);
      } else {
        /* The same screen, drawn again: a save, a fold, a fresh set of numbers.
           It keeps its place, and never fights a thumb that is already moving. */
        const hold = () => {
          if (userScrollSeq !== scrollGuard) return;
          /* A finger that has lifted can still be coasting. Leave a moving
             page alone: setting the scroll here would stop it dead. */
          if (performance.now() - lastScrollAt < 240) return;
          if (Math.abs(window.scrollY - keepAt) < 2) return;
          window.scrollTo({ top: keepAt, left: 0, behavior: "auto" });
        };
        if (hadOpenFold || keepAt) hold();
        if (keepAt) {
          /* Pictures and tall blocks settle a beat after a redraw. Hold the
             reader's place until the page has its full height again, so a
             quiet refresh never makes the page jump up and down. */
          requestAnimationFrame(hold);
          setTimeout(hold, 90);
          setTimeout(hold, 260);
        }
      }
    };
    paintedOnce = true;
    /* The new screen is drawn at once. The browser's View Transitions fade held
       the old screen on screen for a moment and locked the page while it ran;
       on a slow phone that is what made a tap feel shaky. The screen is now
       drawn straight away, at the top of the page, with no fade. */
    swap();
  }
  var showInstallGuide = () => {
    const ios = isIos();
    const steps = ios ? ["Tap the Share button in Safari \u2014 the square with an arrow pointing up.", "Scroll down and choose <b>Add to Home Screen</b>.", "Tap <b>Add</b>. Tiger Striped will appear with the tiger icon."] : ["Open the browser menu \u2014 the three dots in the top-right corner.", "Choose <b>Install app</b> or <b>Add to Home screen</b>.", "Confirm. Tiger Striped will appear with the tiger icon."];
    openModal({
      title: "Install Tiger Striped",
      subtitle: "Put the app on your home screen. It opens full-screen, like a normal phone app.",
      body: `<ol class="small muted" style="margin:8px 0 0 18px;display:grid;gap:10px;line-height:1.5">${steps.map((step2) => `<li>${step2}</li>`).join("")}</ol>`,
      action: "",
      hideCancel: true
    });
  };
  var runInstall = async () => {
    const prompt = installPrompt;
    installPrompt = null;
    window.__tsfInstallPrompt = null;
    if (prompt) {
      try {
        prompt.prompt();
        const choice = await prompt.userChoice.catch(() => ({ outcome: "dismissed" }));
        if (choice.outcome === "dismissed") hideInstallBanner(true);
        return;
      } catch {
      }
    }
    showInstallGuide();
  };
  var maybePostSignupInstallPrompt = () => {
    if (!consumePostSignupInstall()) return;
    if (isInstalled()) return;
    if (dialogShown()) return;
    openModal({
      title: "Install Tiger Striped?",
      subtitle: "Your account is ready \u2014 keep the app one tap away.",
      body: `<div class="flex gap12" style="align-items:center"><div><div style="font-weight:650">Put Tiger Striped on your home screen</div><div class="small muted mt6">Open it full screen, skip the browser bar and get job and bid updates on your phone.</div></div></div>
      <div class="note mt14">${icon("download")} On iPhone, use <b>Share \u2192 Add to Home Screen</b>. On Android, use the browser menu and choose <b>Install app</b>.</div>
      <button type="button" class="btn ghost block mt14" data-action="post-signup-install-skip">Not now</button>`,
      action: "post-signup-install",
      submitLabel: "Install app",
      hideCancel: true
    });
  };
  var openSearch = () => {
    openModal({
      title: "Search everything",
      subtitle: "Customers, jobs, quotes, invoices and documents \u2014 one box.",
      body: `<div class="search-modal">
      <label class="search-field" for="site-search">${icon("search")}<input id="site-search" type="search" placeholder="Type a name, address, job or quote number\u2026" autocomplete="off" autofocus></label>
      <div id="search-results" class="search-results">${searchResultsHtml("")}</div>
      <div class="tiny dim mt10">Tip: press <b>Ctrl K</b> or <b>\u2318 K</b> anywhere to open this search. Press <b>Ctrl Shift K</b> for quick actions, or <b>?</b> for every shortcut.</div>
    </div>`,
      action: "",
      hideCancel: true
    });
  };
  /* A picture with a feedback note: a screenshot or a phone photo, scaled down so
     the note stays small. The whole frame is kept \u2014 a screenshot loses its
     edges when it is cropped square. */
  var feedbackPhoto = "";
  var FEEDBACK_PHOTO_MAX = 1400;
  var readFeedbackPhoto = (file) => shrinkPhotoFile(file, { maxEdge: FEEDBACK_PHOTO_MAX, maxBytes: 24e4 });
  var paintFeedbackPhoto = () => {
    const label = document.getElementById("feedback-photo-label");
    const preview = document.getElementById("feedback-photo-preview");
    const remove = document.getElementById("feedback-photo-remove");
    const hint = document.getElementById("feedback-photo-hint");
    if (label) label.textContent = feedbackPhoto ? "Use a different picture" : "Attach a screenshot or photo";
    if (preview) preview.innerHTML = feedbackPhoto ? `<img class="fb-attach-preview" src="${esc(feedbackPhoto)}" alt="Attached picture" loading="lazy" decoding="async">` : "";
    if (remove) remove.hidden = !feedbackPhoto;
    if (hint) hint.textContent = feedbackPhoto ? "This picture goes with the note. Remove it if it shows something private." : "Optional. A screenshot of the screen, or a photo of what is wrong. It is resized before it is sent.";
  };
  var openFeedback = () => {
    feedbackPhoto = "";
    const s2 = get();
    openModal({
      title: "Send feedback",
      subtitle: "What is working, what is not, or what would make this easier?",
      body: `<div class="feedback-form">
        <label class="field" for="feedback-text"><span>What is on your mind?</span><textarea id="feedback-text" rows="4" placeholder="A page that tripped you up, an idea, or something that worked well\u2026" autofocus></textarea><em>Short is fine. Please do not include passwords or card numbers.</em></label>
        <div class="feedback-kinds" role="group" aria-label="Kind of feedback">
          <button class="pill active" type="button" data-action="feedback-kind" data-id="problem">Something is off</button>
          <button class="pill" type="button" data-action="feedback-kind" data-id="idea">An idea</button>
          <button class="pill" type="button" data-action="feedback-kind" data-id="praise">A compliment</button>
        </div>
        <div class="feedback-photo">
          <div class="btn-row">
            <label class="btn sm ghost photo-pick">${icon("camera")}<span id="feedback-photo-label">Attach a screenshot or photo</span><input type="file" accept="image/*" id="feedback-photo" hidden></label>
            <button class="btn sm subtle" type="button" id="feedback-photo-remove" data-action="feedback-photo-clear" ${feedbackPhoto ? "" : "hidden"}>Remove picture</button>
          </div>
          <div id="feedback-photo-preview">${feedbackPhoto ? `<img class="fb-attach-preview" src="${esc(feedbackPhoto)}" alt="Attached picture" loading="lazy" decoding="async">` : ""}</div>
          <div class="tiny dim mt6" id="feedback-photo-hint">Optional. A screenshot of the screen, or a photo of what is wrong. It is resized before it is sent.</div>
        </div>
        <div class="small muted mt12">${icon("lock")} The page you are on (${esc(location.hash || "#/welcome")}), your role and any picture you attach go with the note so the office knows where to look. ${s2.auth?.signedOut || !s2.auth?.onboarded ? "As a guest it stays with this browser for now." : "It travels with your account to the office."}</div>
        ${motionSupported() ? `<div class="note mt12 feedback-shake">${icon("activity")} <b>Shake to send.</b> Turn it on and a quick shake of the phone opens this box.<button class="btn ghost sm block mt10" type="button" data-action="shake-feedback-toggle">Shake to send ${s2.preferences?.shakeFeedback ? "on" : "off"}</button></div>` : ""}
      </div>`,
      action: "feedback-send",
      submitLabel: "Send feedback"
    });
    const input = document.getElementById("feedback-photo");
    if (!input) return;
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      input.value = "";
      if (!file) return;
      const data = await readFeedbackPhoto(file);
      if (!data) return toast("Picture not attached", "That file could not be read. Try a JPEG or a PNG.", "warn");
      feedbackPhoto = data;
      paintFeedbackPhoto();
    });
  };
  var QUICK_SHORTCUTS = [
    ["Ctrl K  /  \u2318 K", "Search everything"],
    ["Ctrl Shift K  /  \u2318 \u21E7 K", "Quick actions"],
    ["?", "Every keyboard shortcut"],
    ["N", "New quote request"],
    ["W", "Work orders"],
    ["M", "Money and books"],
    ["A", "Ask Reno"],
    ["F", "Send feedback"],
    ["Esc", "Close a window or the tour"]
  ];
  /* The key a quick action is pinned by: a link or an action name, both stable
     across roles. The pins live with the account, first pinned at the front. */
  var quickPinKey = (a) => String(a.href || a.action || a.label || "").trim();
  var quickPins = (s2) => {
    const prefs = s2 && s2.preferences;
    const list = prefs && Array.isArray(prefs.quickPins) ? prefs.quickPins : [];
    return list.map((key) => String(key)).filter(Boolean).slice(0, 8);
  };
  /* How often this role reaches for each action, kept with the account, so the
     floor can put the usual job near the top without a pin. */
  var quickUse = (s2) => {
    const map = s2 && s2.preferences && s2.preferences.quickUse;
    return map && typeof map === "object" ? map : {};
  };
  /* Pinned actions lead the palette, newest pin first, then everything else in
     its usual order. Both the visitor palette and the role palette run through
     here, so a pin means the same thing wherever it is set. */
  var orderedQuickActions = (s2, all) => {
    const pins = quickPins(s2);
    const used = quickUse(s2);
    const count = (a) => Number(used[quickPinKey(a)] || 0);
    const pinned = pins.map((key) => all.find((a) => quickPinKey(a) === key)).filter(Boolean);
    const rest = all.filter((a) => !pins.includes(quickPinKey(a)));
    const byUse = rest.slice().sort((a, b) => count(b) - count(a));
    return [...pinned, ...byUse];
  };
  var quickActionsFor = (s2) => {
    const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    if (guest) {
      return orderedQuickActions(s2, [
        { href: "#/quote", icon: "send", label: "Request a quote", hint: "Send a property and a trade to the sales desk", keys: "N" },
        { href: "#/ballpark", icon: "camera", label: "Instant ballpark", hint: "Snap a photo and get a starting range" },
        { href: "#/roofing", icon: "roof", label: "Browse the trades", hint: "Open any of the sixteen trade portals" },
        { href: "#/contractor-apply", icon: "plus", label: "Become a partner", hint: "Apply to work as a Tiger Striped partner", keys: "" },
        { href: "#/driver-apply", icon: "truck", label: "Become a driver", hint: "Apply to drive tools for Tool Delivery", keys: "" },
        { action: "feedback-open", icon: "chat", label: "Send feedback", hint: "Tell us what to fix or keep", keys: "F" },
        { action: "quick-search", icon: "search", label: "Search everything", hint: "Find a trade page or a public document", keys: "\u2318K" },
        { action: "quick-ask", icon: "spark", label: "Ask Reno", hint: "Ask where something lives in the app", keys: "A" }
      ]);
    }
    const byRole = {
      admin: [
        { href: "#/quote", icon: "send", label: "Request a quote", hint: "Start a homeowner quote", keys: "N" },
        { href: "#/work-orders", icon: "hammer", label: "New work order", hint: "Price a job and send it to auction", keys: "W" },
        { href: "#/auctions", icon: "gavel", label: "Live auctions", hint: "Jobs with bidding still open" },
        { href: "#/money", icon: "wallet", label: "Money", hint: "Invoices, payments and escrow", keys: "M" },
        { href: "#/team", icon: "shield", label: "People & access", hint: "Appoint staff or reset a login" },
        { href: "#/accounting", icon: "bill", label: "Accounting", hint: "Books, reconciliation and reports" }
      ],
      sales: [
        { href: "#/work-orders", icon: "hammer", label: "New work order", hint: "Measure, price and launch the auction", keys: "W" },
        { href: "#/quote-portal", icon: "send", label: "Quote portal", hint: "Quotes sent and waiting on a customer", keys: "N" },
        { href: "#/sales-customers", icon: "users", label: "Customer book", hint: "Every customer and their jobs" },
        { href: "#/customer-tickets", icon: "chat", label: "Customer tickets", hint: "Questions and complaints to answer" },
        { href: "#/money", icon: "wallet", label: "Money", hint: "Invoices, payments and escrow", keys: "M" }
      ],
      contractor: [
        { href: "#/auction-portal", icon: "gavel", label: "Auction portal", hint: "Every open job in your trades" },
        { href: "#/jobs-in-progress", icon: "hammer", label: "Jobs in progress", hint: "The jobs you have won" },
        { href: "#/partner-money", icon: "wallet", label: "Money & papers", hint: "What is ready and what is held back" },
        { href: "#/health-safety", icon: "shield", label: "Health and safety", hint: "Daily sign-off and site rules" },
        { href: "#/tradesbook", icon: "chat", label: "TradeSbook", hint: "The crew board" }
      ],
      customer: [
        { href: "#/quote", icon: "send", label: "Request a quote", hint: "Add another property or trade", keys: "N" },
        { href: "#/customer-estimates", icon: "file", label: "Quote portal", hint: "Prices waiting for your yes" },
        { href: "#/customer-progress", icon: "hammer", label: "Job progress", hint: "Daily photos and crew notes" },
        { href: "#/support", icon: "chat", label: "Ask Tiger Striped", hint: "Talk to the office" }
      ],
      worker: [
        { href: "#/crew", icon: "users", label: "Crew portal", hint: "Today\u2019s jobs and check-in" },
        { href: "#/checkin", icon: "check", label: "Check in", hint: "Sign in to the site safely" },
        { href: "#/xp-leaderboard", icon: "star", label: "XP leaderboard", hint: "Partner and crew XP boards by trade" },
        { href: "#/health-safety", icon: "shield", label: "Health and safety", hint: "Daily sign-off and site rules" },
        { href: "#/tradesbook", icon: "chat", label: "TradeSbook", hint: "The crew board" }
      ]
    };
    return orderedQuickActions(s2, [
      ...(byRole[s2.role] || byRole.admin),
      ...(canNoService(s2.role) ? [{ action: noServiceOn() ? "no-service-sync" : "no-service-toggle", icon: "wifi-off", label: noServiceOn() ? "No service mode \xB7 Sync now" : "Jobsite has no service", hint: noServiceOn() ? "Send saved work when cell or Wi-Fi is back" : "Work offline at a jobsite with no cell or data signal" }] : []),
      { action: "feedback-open", icon: "chat", label: "Send feedback", hint: "What is off, an idea, or a compliment", keys: "F" },
      { action: "quick-search", icon: "search", label: "Search everything", hint: "A customer, job, quote or invoice", keys: "\u2318K" },
      { action: "quick-ask", icon: "spark", label: "Ask Reno", hint: "Ask where something lives in the app", keys: "A" }
    ]);
  };
  var openQuickActions = () => {
    const s2 = get();
    const guest = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    const actions = quickActionsFor(s2);
    openModal({
      title: "Quick actions",
      subtitle: guest ? "Start here, or open a public page." : `The jobs you do most, for ${adminRoleLabel(s2.role).toLowerCase()}.`,
      body: `<div class="quick-grid">
        ${actions.map((a) => {
          const attrs = a.href ? `data-action="quick-go" data-id="${esc(a.href)}"` : `data-action="${esc(a.action)}"`;
          const key = quickPinKey(a);
          const pinned = quickPins(s2).includes(key);
          return `<div class="quick-tile-wrap ${pinned ? "pinned" : ""}" data-quick-key="${esc(key)}">
            <button class="quick-tile" type="button" ${attrs}>
              <span class="quick-icon">${icon(a.icon)}</span>
              <span class="quick-copy"><b>${esc(a.label)}</b><em>${esc(a.hint)}</em></span>
              ${a.keys ? `<kbd>${esc(a.keys)}</kbd>` : ""}
            </button>
            <button class="quick-pin" type="button" data-action="quick-pin" data-id="${esc(key)}" aria-pressed="${pinned ? "true" : "false"}" aria-label="${pinned ? `Unpin ${esc(a.label)} from the top, or drag it to reorder` : `Pin ${esc(a.label)} to the top`}" title="${pinned ? "Drag to reorder, tap to unpin" : "Pin to the top"}">${icon("pin")}</button>
          </div>`;
        }).join("")}
      </div>
      ${supported() ? `<div class="push-kinds">
        <div class="eyebrow">${icon("bell")}Push me about</div>
        ${[["messages", "New messages"], ["updates", "Quotes, bids and job updates"], ["appointments", "Tomorrow's appointments"]].map(([kind, label]) => {
          const on = pushOn(kind);
          return `<div class="push-kind-row"><span>${esc(label)}</span><button class="btn xs ghost" type="button" data-action="notify-kind" data-id="${kind}" aria-pressed="${on ? "true" : "false"}">${on ? "On" : "Off"}</button></div>`;
        }).join("")}
        <div class="tiny dim">Off keeps the phone quiet; the bell still lists them.</div>
      </div>` : ""}
      <div class="quick-keys">
        <div><kbd>\u2318 K</kbd><span>Search</span></div>
        <div><kbd>\u2318 \u21E7 K</kbd><span>Quick actions</span></div>
        <div><kbd>?</kbd><span>All shortcuts</span></div>
        <button class="btn ghost sm block mt12" type="button" data-action="shortcuts-help">${icon("chat")}Show every keyboard shortcut</button>
        ${hapticsSupported() ? `<button class="btn ghost sm block mt8" type="button" data-action="haptic-toggle">${icon("activity")}Haptics ${hapticsOn(s2) ? "on" : "off"}</button>
        <button class="btn ghost sm block mt8" type="button" data-action="haptic-strength">${icon("activity")}Tap strength ${{ light: "Light", standard: "Standard", strong: "Strong" }[hapticStrength(s2)]}</button>` : ""}
      </div>`,
      action: "",
      hideCancel: true
    });
    const grid = document.querySelector("#modal-root .quick-grid");
    if (!grid) return;
    /* A tap on a tile counts as one use of that action, so the palette learns
       the floor's usual jobs from what is actually opened. */
    grid.querySelectorAll(".quick-tile").forEach((tile) => {
      tile.addEventListener("click", () => {
        const wrap = tile.closest(".quick-tile-wrap");
        const key = wrap && wrap.dataset.quickKey;
        if (!key) return;
        const s3 = get();
        s3.preferences = s3.preferences || {};
        const used = { ...quickUse(s3) };
        used[key] = (Number(used[key]) || 0) + 1;
        s3.preferences.quickUse = used;
        save();
      }, { capture: true });
    });
  };
  var openShortcuts = () => {
    openModal({
      title: "Keyboard shortcuts",
      subtitle: "One key away from the pages you use most.",
      body: `<div class="shortcut-list">${QUICK_SHORTCUTS.map(([keys, label]) => `<div><kbd>${esc(keys)}</kbd><span>${esc(label)}</span></div>`).join("")}</div>
      <div class="note mt14">Shortcuts work when you are not typing in a field. On a phone, use the Quick button at the top of the screen.</div>`,
      action: "",
      hideCancel: true
    });
  };
  var APP_SHARE_LINK = () => `${location.origin}${location.pathname}#/welcome`;
  var APP_SHARE_TEXT = "Tiger Striped \u2014 Alberta trades, one clear price, and the job booked online.";
  var copyShareLink = async (url) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast("Link copied", "Paste it into a text, an email or a group chat.", "ok");
        return;
      }
    } catch {
    }
    const field2 = document.getElementById("share-app-url");
    if (field2) {
      field2.focus();
      field2.select();
    }
    toast("Copy the link", url, "info");
  };
  var openShareApp = () => {
    const url = APP_SHARE_LINK();
    const text = `${APP_SHARE_TEXT} ${url}`;
    const mail = `mailto:?subject=${encodeURIComponent("Tiger Striped")}&body=${encodeURIComponent(`${APP_SHARE_TEXT}

${url}`)}`;
    const sms = `sms:?&body=${encodeURIComponent(text)}`;
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const messenger2 = `fb-messenger://share/?link=${encodeURIComponent(url)}`;
    openModal({
      title: "Share Tiger Striped",
      subtitle: "Send the app to a phone, an email or a messenger.",
      action: "",
      hideCancel: true,
      body: `<div class="small muted">Anyone who opens this link sees the public Tiger Striped pages \u2014 the trades, the prices and the quote form. Nothing from your account goes with it.</div>
      <input class="input mt10" id="share-app-url" readonly value="${esc(url)}" aria-label="Tiger Striped link">
      <div class="btn-row mt12">
        <button type="button" class="btn primary" data-action="share-app-copy">${icon("file")}Copy link</button>
        <a class="btn ghost" href="${esc(mail)}">${icon("mail")}Email</a>
        <a class="btn ghost" href="${esc(sms)}">${icon("send")}Text message</a>
      </div>
      <div class="btn-row mt8">
        <a class="btn ghost" href="${esc(whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn ghost" href="${esc(messenger2)}">Messenger</a>
      </div>
      <div class="tiny dim mt10">On a phone the button opens the share sheet straight away, and every app you have \u2014 Messages, Mail, Messenger, WhatsApp \u2014 is listed there.</div>`
    });
  };
  var pageShareUrl = "";
  var pageShareLink = () => `${location.origin}${location.pathname}${location.hash || "#/welcome"}`;
  var openPageShare = (url, title) => {
    pageShareUrl = url;
    const name = title || "Tiger Striped";
    const text = `${name} \u2014 Tiger Striped ${url}`;
    const mail = `mailto:?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(`${name}\n\n${url}`)}`;
    const sms = `sms:?&body=${encodeURIComponent(text)}`;
    const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;
    openModal({
      title: "Share this page",
      subtitle: name,
      action: "",
      hideCancel: true,
      body: `<div class="small muted">Anyone who opens this link goes to the same page in Tiger Striped. Private pages still ask them to sign in.</div>
      <input class="input mt10" id="share-app-url" readonly value="${esc(url)}" aria-label="Page link">
      <div class="btn-row mt12">
        <button type="button" class="btn primary" data-action="page-share-copy">${icon("file")}Copy link</button>
        <a class="btn ghost" href="${esc(mail)}">${icon("mail")}Email</a>
        <a class="btn ghost" href="${esc(sms)}">${icon("send")}Text message</a>
      </div>
      <div class="btn-row mt8">
        <a class="btn ghost" href="${esc(whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>`
    });
  };
  /* tb870: the page Share button and the bar it sat on were removed. This only
     clears any old share bar left in the page. */
  var mountPageShare = () => {
    document.querySelectorAll("body > .page-share-bar, .page-share-bar").forEach((n) => n.remove());
  };
  var coreHandlers = {
    /* The phone's own share sheet first, because it reaches every app on the phone.
       A refused or missing sheet falls through to the button list. */
    "page-share": async (id, el) => {
      const url = pageShareLink();
      const title = String(el?.getAttribute("data-share-title") || document.querySelector(".page-head h1")?.textContent || document.title || "Tiger Striped").replace(/\s+/g, " ").trim();
      if (navigator.share) {
        try {
          await navigator.share({ title, text: `${title} \u2014 Tiger Striped`, url });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      openPageShare(url, title);
    },
    "page-share-copy": () => copyShareLink(pageShareUrl || pageShareLink()),
    "share-app": async () => {
      const url = APP_SHARE_LINK();
      if (navigator.share) {
        try {
          await navigator.share({ title: "Tiger Striped", text: APP_SHARE_TEXT, url });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      openShareApp();
    },
    "share-app-copy": () => copyShareLink(APP_SHARE_LINK()),
    /* Share the XP leaderboard view that is open, including its trade and time
       range. A phone gets its own share sheet; a desktop browser gets the link
       to copy, email or open. */
    "xp-share": async () => {
      const url = `${location.origin}${location.pathname}${location.hash || "#/xp-leaderboard"}`;
      const title = "Tiger Striped XP leaderboard";
      const text = "See the Tiger Striped XP leaderboard.";
      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      const mail = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`;
      const sms = `sms:?&body=${encodeURIComponent(`${text} ${url}`)}`;
      openModal({
        title: "Share XP leaderboard",
        subtitle: "Send this trade and time view of the boards.",
        action: "",
        hideCancel: true,
        body: `<div class="small muted">The link opens this exact trade and time range. A person needs their Tiger Striped login to see the boards; nothing from your account goes with the link.</div>
        <input class="input mt10" id="share-xp-url" readonly value="${esc(url)}" aria-label="XP leaderboard link">
        <div class="btn-row mt12">
          <button type="button" class="btn primary" data-action="xp-share-copy">${icon("file")}Copy link</button>
          <a class="btn ghost" href="${esc(mail)}">${icon("mail")}Email</a>
          <a class="btn ghost" href="${esc(sms)}">${icon("send")}Text message</a>
          <a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${icon("send")}Open it</a>
        </div>`
      });
    },
    "xp-share-copy": async () => {
      const input = document.getElementById("share-xp-url");
      if (!input) return;
      try {
        await navigator.clipboard.writeText(input.value);
        toast("Link copied", "Paste it into a text or an email.", "ok");
      } catch {
        input.focus();
        input.select();
        toast("Link selected", "Press Ctrl+C or Copy to take it.", "info");
      }
    },
    /* Share the signed-in crew's own rank and XP with a text or a link. */
    "crew-rank-share": async () => {
      const s2 = get();
      const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
      const partner = contractorById(String(s2.staffContractorId || acct?.refId || currentPersona()?.contractorId || ""));
      const crew = String(acct?.crew || currentPersona()?.crew || "").trim();
      const board = xpLeaderboardData();
      const row = partner && crew ? board.crews.find((r) => String(r.partnerId) === String(partner.id) && xpCrewKey(r.crew) === xpCrewKey(crew)) : null;
      const myXp = partner && crew ? crewXp(partner.id, crew) : { totalXp: 0 };
      const rankText = row ? `Rank #${row.rank} of ${board.crews.length} crews` : "Not ranked yet";
      const text = `${crew || "My crew"}${partner ? ` at ${partner.company || partner.name || partner.id}` : ""}: ${rankText} with ${myXp.totalXp} XP on the Tiger Striped crew XP leaderboard.`;
      const url = `${location.origin}${location.pathname}#/xp-leaderboard`;
      if (navigator.share) {
        try {
          await navigator.share({ title: "My crew XP rank", text, url });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      const mail = `mailto:?subject=${encodeURIComponent("My crew XP rank")}&body=${encodeURIComponent(`${text}\n\n${url}`)}`;
      const sms = `sms:?&body=${encodeURIComponent(`${text} ${url}`)}`;
      openModal({
        title: "Share my crew rank",
        subtitle: rankText,
        action: "",
        hideCancel: true,
        body: `<div class="small muted">Send your crew's rank and XP. The link opens the XP leaderboard for a signed-in Tiger Striped user; nothing from your account goes with it.</div>
        <input class="input mt10" id="share-crew-rank-text" readonly value="${esc(`${text} ${url}`)}" aria-label="Crew rank share text">
        <div class="btn-row mt12">
          <button type="button" class="btn primary" data-action="crew-rank-copy">${icon("file")}Copy rank</button>
          <a class="btn ghost" href="${esc(mail)}">${icon("mail")}Email</a>
          <a class="btn ghost" href="${esc(sms)}">${icon("send")}Text message</a>
          <a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${icon("star")}XP leaderboard</a>
        </div>`
      });
    },
    "crew-rank-copy": async () => {
      const input = document.getElementById("share-crew-rank-text");
      if (!input) return;
      try {
        await navigator.clipboard.writeText(input.value);
        toast("Rank copied", "Paste it into a text or an email.", "ok");
      } catch {
        input.focus();
        input.select();
        toast("Rank selected", "Press Ctrl+C or Copy to take it.", "info");
      }
    },
    /* Spend available XP on a profile reward. Only the owner can spend: a
       signed-in partner for partner XP, or the signed-in crew for that crew's
       XP. The confirmation sheet repeats the cost and that rank does not drop. */
    "xp-reward-open": (_, el) => {
      const kind = String(el?.dataset.kind || "");
      const partnerId = String(el?.dataset.partnerId || "");
      const crew = String(el?.dataset.crew || "").trim();
      const rewardId = String(el?.dataset.reward || "");
      if (!xpCanSpend(kind, partnerId, crew)) return toast("Not your XP", "Only this partner, signed-in crew or sales associate can spend its XP.", "warn");
      const earned = xpOwnerEarned(kind, partnerId, crew);
      const check = xpRewardCanBuy(kind, partnerId, crew, rewardId, earned);
      if (!check.reward) return toast("Reward not found", "Pick a reward from the list.", "warn");
      if (check.reason === "owned") return toast("Already owned", `${check.reward.name} is already on this ${kind}.`, "info");
      if (check.reason === "short") return toast("Not enough XP", `You need ${numFmt(check.reward.cost - check.available)} more XP for ${check.reward.name}.`, "warn");
      const partner = contractorById(partnerId);
      const salesRec = kind === "sales" ? (get().roofing?.salesStaff || []).find((a) => a && String(a.id || "") === partnerId) : null;
      const who = kind === "crew" ? `crew ${crew}` : kind === "sales" ? `sales associate ${salesRec?.name || partnerId}` : `partner ${partner?.company || partner?.name || partnerId}`;
      openModal({
        title: `Spend ${numFmt(check.reward.cost)} XP?`,
        subtitle: `${check.reward.name} for ${who}`,
        submitLabel: `Spend ${numFmt(check.reward.cost)} XP`,
        action: "xp-reward-confirm",
        body: `<div class="note">${icon("star")} This spends ${numFmt(check.reward.cost)} XP from ${numFmt(check.available)} available. Career XP and rank stay the same. This cannot be undone.</div>
        <p class="small muted">${esc(check.reward.note)}</p>
        <input type="hidden" id="xp-buy-kind" value="${esc(kind)}">
        <input type="hidden" id="xp-buy-partner" value="${esc(partnerId)}">
        <input type="hidden" id="xp-buy-crew" value="${esc(crew)}">
        <input type="hidden" id="xp-buy-reward" value="${esc(check.reward.id)}">`
      });
    },
    "xp-reward-confirm": async () => {
      const s2 = get();
      const kind = val("xp-buy-kind");
      const partnerId = val("xp-buy-partner");
      const crew = val("xp-buy-crew");
      const rewardId = val("xp-buy-reward");
      if (!xpCanSpend(kind, partnerId, crew)) {
        closeModal();
        return toast("Not your XP", "Only this partner, signed-in crew or sales associate can spend its XP.", "warn");
      }
      const earned = xpOwnerEarned(kind, partnerId, crew);
      const check = xpRewardCanBuy(kind, partnerId, crew, rewardId, earned);
      if (!check.ok) {
        closeModal();
        return toast(check.reason === "owned" ? "Already owned" : "Not enough XP", check.reason === "owned" ? `${check.reward?.name || "That reward"} is already on this ${kind}.` : "Pick a reward you can afford.", check.reason === "owned" ? "info" : "warn");
      }
      s2.roofing = s2.roofing || {};
      if (!Array.isArray(s2.roofing.xpSpend)) s2.roofing.xpSpend = [];
      s2.roofing.xpSpend.unshift({
        id: `XPS-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        kind,
        partnerId,
        crew: kind === "crew" ? crew : "",
        crewKey: kind === "crew" ? xpCrewKey(crew) : "",
        area: "profile",
        rewardId: check.reward.id,
        name: check.reward.name,
        cost: check.reward.cost,
        at: (/* @__PURE__ */ new Date()).toISOString()
      });
      save();
      closeModal();
      toast(`${check.reward.name} unlocked`, `${numFmt(check.reward.cost)} XP spent. ${numFmt(check.available - check.reward.cost)} XP left to spend.`, "ok");
    },
    /* Any signed-in portal role can undo a profile reward spend. The spend line
       stays in history marked Undone, the reward comes off the owner and the
       XP goes back into the available balance. Market and TradeSbook spends
       cannot be undone here. */
    "xp-spend-undo-open": (_, el) => {
      const s2 = get();
      if (!xpPortalRole(s2)) return toast("Not allowed", "Only a signed-in portal user can undo a reward spend.", "warn");
      const id = String(el?.dataset.spendId || "");
      const row = (s2.roofing?.xpSpend || []).find((r) => r && String(r.id || "") === id);
      if (!row) return toast("Spend not found", "That spend is no longer in the history.", "warn");
      if (!xpSpendIsReward(row)) return toast("This spend cannot be undone", "Only profile reward spends can be undone.", "warn");
      if (row.undoneAt) return toast("Already undone", "That reward spend is already undone.", "info");
      const reward = xpRewardOf(row.rewardId);
      openModal({
        title: `Undo ${reward?.name || row.name || "reward"}?`,
        subtitle: `Restore ${numFmt(row.cost)} XP \xB7 ${xpSpendOwnerLabel(row)}`,
        submitLabel: `Undo spend \xB7 restore ${numFmt(row.cost)} XP`,
        action: "xp-spend-undo-confirm",
        body: `<div class="note">${icon("shield")} The owner loses ${esc(reward?.name || row.name || "this reward")} and gets ${numFmt(row.cost)} XP back into the available balance. Career XP and rank stay the same. The history keeps this line marked Undone.</div>
        <p class="small muted">${esc(xpSpendOwnerLabel(row))} \xB7 spent ${esc(fmtDate(row.at))}</p>
        <input type="hidden" id="xp-undo-id" value="${esc(row.id || "")}">`
      });
    },
    "xp-spend-undo-confirm": async () => {
      const s2 = get();
      if (!xpPortalRole(s2)) {
        closeModal();
        return toast("Not allowed", "Only a signed-in portal user can undo a reward spend.", "warn");
      }
      const id = val("xp-undo-id");
      const row = (s2.roofing?.xpSpend || []).find((r) => r && String(r.id || "") === id);
      if (!row) {
        closeModal();
        return toast("Spend not found", "That spend is no longer in the history.", "warn");
      }
      if (!xpSpendIsReward(row) || row.undoneAt) {
        closeModal();
        return toast("Cannot undo that", row.undoneAt ? "That reward spend is already undone." : "Only profile reward spends can be undone.", "warn");
      }
      const actor = currentPersona()?.name || s2.profile?.name || "Portal user";
      row.undoneAt = (/* @__PURE__ */ new Date()).toISOString();
      row.undoneBy = actor;
      row.undoneByRole = s2.role;
      save();
      closeModal();
      toast("Reward undone", `${row.name || xpRewardOf(row.rewardId)?.name || "Reward"} removed \xB7 ${numFmt(row.cost)} XP restored to ${xpSpendOwnerLabel(row)}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "ts-boost-confirm": async () => {
      const s2 = get();
      const id = val("ts-boost-id");
      const post = tsFindPost(id);
      if (!post) {
        closeModal();
        return toast("Post not found", "It may have been deleted.", "warn");
      }
      const me = tsMe();
      if (tsName(post.author) !== me.name) {
        closeModal();
        return toast("Only the author can boost", "Boost your own post.", "warn");
      }
      if (tsBoostActive(post)) {
        closeModal();
        return toast("Already boosted", "This post is pinned until its boost runs out.", "info");
      }
      const spender = xpSpender(s2);
      const cost = typeof tsBoostCostFor === "function" ? tsBoostCostFor(s2) : XP_TRADESBOOK_BOOST.cost;
      if (!spender) {
        closeModal();
        return toast("No XP to spend", "Sign in as a partner, crew member or sales associate to use XP.", "warn");
      }
      if (spender.available < cost) {
        closeModal();
        return toast("Not enough XP", `You need ${numFmt(cost - spender.available)} more XP to boost this post.`, "warn");
      }
      const wantSuper = Boolean(document.getElementById("ts-boost-super")?.checked);
      let upgrade = null;
      if (wantSuper) {
        const up = superXpUpgradeSpend(spender.kind, spender.partnerId, { area: "tradesbook", itemId: XP_TRADESBOOK_SUPER_BOOST.id, name: XP_TRADESBOOK_SUPER_BOOST.name, refId: post.id, label: `Super XP upgrade \xB7 TradeSbook Super boost \xB7 ${post.id}` });
        if (!up.ok) {
          closeModal();
          return toast("Not enough Super XP", up.error, "warn");
        }
        upgrade = up;
      }
      const hours = upgrade ? XP_TRADESBOOK_SUPER_BOOST.hours : XP_TRADESBOOK_BOOST.hours;
      const now = /* @__PURE__ */ new Date();
      const upMeta = superUpgradeMeta(upgrade);
      const row = xpSpendCreate({ kind: spender.kind, partnerId: spender.partnerId, crew: spender.crew, area: "tradesbook", itemId: upgrade ? XP_TRADESBOOK_SUPER_BOOST.id : XP_TRADESBOOK_BOOST.id, name: upgrade ? XP_TRADESBOOK_SUPER_BOOST.name : XP_TRADESBOOK_BOOST.name, cost, meta: { postId: post.id, ...upMeta } });
      post.boost = { at: now.toISOString(), until: new Date(now.getTime() + hours * 3600 * 1000).toISOString(), by: me.name, cost, hours, superUpgrade: upMeta.superUpgrade, superTokens: upMeta.superTokens, superXpSpent: upMeta.superXpSpent, spendId: row.id, upgradeId: upMeta.superUpgradeId };
      save();
      closeModal();
      toast("Post boosted", upgrade ? `${numFmt(cost)} XP spent. Super XP upgrade: 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP). Your post is pinned at the top for ${hours} hours with a Super Boosted badge.` : `${numFmt(cost)} XP spent. Your post is pinned at the top for ${hours} hours.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* The cinematic brand sound is on unless the account turns it off. The choice is
       saved on the account, and mirrored on this device so the next load knows before
       it signs in. */
    "growl-toggle": () => {
      const s2 = get();
      s2.preferences = s2.preferences || {};
      const next = s2.preferences.growl === false;
      s2.preferences.growl = next;
      s2.preferences.growlChangedAt = (/* @__PURE__ */ new Date()).toISOString();
      try {
        localStorage.setItem("tsf-growl-muted", next ? "0" : "1");
      } catch (err) {}
      save();
      toast(next ? "Brand sound back on" : "Brand sound muted", next ? "The film-style sting plays on the first load of a visit and a return after an hour away." : "The app opens quietly from now on. Turn it back on here any time.", next ? "ok" : "info");
      render();
    },
    "notify-toggle": async () => {
      if (enabled()) {
        disable();
        toast("Notifications paused", "Turn them back on here whenever you want.");
        render();
        return;
      }
      const result = await enable();
      if (result.ok) {
        toast("Notifications on", "New messages, quote requests, job updates and tomorrow\u2019s appointments \u2014 only what is relevant to you.");
        await test();
        scanAlerts();
        notifyTomorrowAppointments({ force: true });
      } else if (result.reason === "denied") {
        openModal({
          title: "Notifications are blocked",
          subtitle: "The phone has this site blocked from sending notifications.",
          body: '<p class="small muted">Open the browser settings for this site and allow notifications, then come back and turn them on here. On iPhone, check Settings \u2192 Notifications \u2192 Tiger Striped.</p>',
          action: "",
          hideCancel: true
        });
      } else {
        openModal({
          title: "Install the app first",
          subtitle: "Phone notifications work best from the installed app.",
          body: '<p class="small muted">Use <b>Install app</b> in this menu, open Tiger Striped from your home screen, then turn notifications on.</p>',
          action: "",
          hideCancel: true
        });
      }
      render();
    },
    "admin-open-portal": (id) => {
      const s2 = get();
      if (s2.adminView) return toast("Already in a portal", "Use Return to admin before opening another one.", "warn");
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can open another portal.", "warn");
      const role = id === "sales" ? "sales" : "contractor";
      const roster2 = role === "sales" ? s2.roofing?.salesStaff || [] : s2.roofing?.contractors || [];
      const person = roster2.find((p) => String(p.email || "").trim());
      if (!person) return toast("No account yet", `Add a ${role === "sales" ? "sales associate" : "partner"} with an email address first.`, "warn");
      const result = startAdminView({ role, email: person.email, name: person.name, company: person.company, refId: person.id });
      if (!result.ok) return toast("Could not open that portal", "That account is missing a login. Check the roster and try again.", "warn");
      location.hash = "#/welcome";
      toast("Admin view open", `You are in ${person.name || person.email}'s ${(ADMIN_VIEW_LABEL[role] || role).toLowerCase()} portal. Return to admin sits at the top of every screen.`, "info");
    },
    "install-app": runInstall,
    "post-signup-install": async () => {
      closeModal();
      await runInstall();
    },
    "post-signup-install-skip": () => {
      closeModal();
    },
    "nav-toggle": () => {
      document.body.classList.toggle("nav-open");
    },
    "nav-close": () => {
      document.body.classList.remove("nav-open");
    },
    "search-open": openSearch,
    "feedback-open": openFeedback,
    "feedback-photo-clear": () => {
      feedbackPhoto = "";
      paintFeedbackPhoto();
    },
    "feedback-kind": (kind, el) => {
      document.querySelectorAll('.feedback-kinds [data-action="feedback-kind"]').forEach((b) => {
        const active = b === el;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    },
    "feedback-send": () => {
      const s2 = get();
      const text = String(document.getElementById("feedback-text")?.value || "").trim();
      if (text.length < 4) return toast("Add a few words first", "Tell us what happened, or what would make it better.", "warn");
      const kind = document.querySelector('.feedback-kinds [data-action="feedback-kind"].active')?.getAttribute("data-id") || "note";
      const signedIn = Boolean(s2.auth?.onboarded && !s2.auth?.signedOut);
      s2.feedback = Array.isArray(s2.feedback) ? s2.feedback : [];
      s2.feedback.unshift({
        id: `FB-${Date.now().toString(36).toUpperCase()}`,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        page: location.hash || "#/welcome",
        role: s2.role || "guest",
        kind,
        status: "new",
        text: text.slice(0, 2e3),
        photo: feedbackPhoto || "",
        by: signedIn ? s2.profile?.email || s2.auth?.email || "" : ""
      });
      if (s2.feedback.length > 200) s2.feedback.length = 200;
      feedbackPhoto = "";
      save();
      closeModal();
      haptic("success");
      toast("Feedback sent", signedIn ? "The office will see it with this page and your role." : "It stays with this browser for now.", "ok");
    },
    "privacy-export": () => {
      const s2 = get();
      const data = privacyStrip(s2);
      delete data.auth;
      delete data.remote;
      delete data.staffSession;
      delete data.customerSession;
      delete data.qaSession;
      const payload = {
        app: "Tiger Striped",
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        account: {
          name: s2.profile?.name || s2.ownerName || "",
          email: s2.profile?.email || s2.auth?.email || "",
          role: s2.role || "",
          company: s2.profile?.company || s2.ownerName || ""
        },
        note: "This is the record this app holds for the signed-in company. Passwords, sign-in tokens, card numbers and bank numbers are removed. Keep the file private.",
        data
      };
      download(`tiger-striped-my-data-${todayISO()}.json`, JSON.stringify(payload, null, 2), "application/json");
      toast("Your copy is downloading", "Keep the file somewhere private. Nothing was uploaded.", "ok");
    },
    "privacy-delete": () => {
      const s2 = get();
      if (!s2.auth?.onboarded || s2.auth?.signedOut) return toast("Sign in first", "Account deletion is tied to a signed-in account.", "warn");
      const email = String(s2.auth?.email || s2.profile?.email || "").trim().toLowerCase();
      const pending = (Array.isArray(s2.cases) ? s2.cases : []).find((x) => x?.deletion?.status === "requested" && String(x.deletion.email || "").toLowerCase() === email);
      if (pending) return toast("Already with the office", `Case ${pending.id} is open and waiting on a decision. You can add to it in Support.`, "info");
      openModal({
        title: "Request account deletion",
        subtitle: "Nothing is deleted when you send this.",
        body: `<div class="note bad">${icon("alert")} This opens a privacy request, not a delete button. The office verifies who is asking and speaks with you first, because the company book can belong to more than one person.</div>
        <label class="field" for="privacy-delete-note"><span>What should the office know?</span><textarea id="privacy-delete-note" rows="3" placeholder="Optional: a phone number, the best time, or what you want removed\u2026"></textarea></label>
        <label class="field" for="privacy-delete-word"><span>Type DELETE to confirm this request</span><input id="privacy-delete-word" type="text" autocomplete="off" autocapitalize="characters" placeholder="DELETE"></label>
        <div class="tiny dim">The request is added to your privacy case history and the audit trail. Your account keeps working until the office confirms what will be removed.</div>`,
        action: "privacy-delete-submit",
        submitLabel: "Send the request",
        danger: true
      });
    },
    "privacy-delete-submit": () => {
      const s2 = get();
      const word = String(document.getElementById("privacy-delete-word")?.value || "").trim();
      if (word !== "DELETE") return toast("Type DELETE to confirm", "That word is the deliberate pause before a privacy request is sent. Nothing has changed.", "warn");
      const note = String(document.getElementById("privacy-delete-note")?.value || "").trim().slice(0, 1200);
      const email = String(s2.auth?.email || s2.profile?.email || "").trim();
      const c = openCase({
        kind: "Privacy",
        topic: "Account deletion request",
        priority: "High",
        expectedInDays: 2,
        owner: "Privacy",
        message: `Account deletion requested from Privacy & account on ${location.hash || "#/privacy"}.${note ? ` Note: ${note}` : " No note added."} Nothing has been deleted.`
      });
      /* The office works this case with the account it names, so the decision
         applies to the right person and not just to a case number. */
      c.deletion = { email: email.toLowerCase(), name: s2.profile?.name || s2.ownerName || "", role: s2.role || "customer", at: c.openedAt, status: "requested", note };
      save();
      addAudit({ action: "Account deletion requested", subject: email || "Signed-in account", outcome: `Case ${c.id} opened \xB7 nothing deleted yet` });
      closeModal();
      toast("Deletion requested", `Case ${c.id}. Nothing has been deleted; the office will contact you first.`, "ok");
    },
    /* ---- account deletion: request -> decision -> record ----------------- */
    "deletion-approve": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can close an account.", "warn");
      const c = (Array.isArray(s2.cases) ? s2.cases : []).find((x) => x && x.id === id);
      if (!c || !c.deletion) return toast("Request not found", "That deletion request is no longer on file.", "warn");
      if (String(c.deletion.email || "").toLowerCase() === String(s2.auth?.email || "").toLowerCase()) {
        return toast("That is your account", "Ask another administrator to decide on your own request.", "warn");
      }
      if (String(c.deletion.email || "").toLowerCase() === String(s2.ownerEmail || "").toLowerCase()) {
        return toast("The owner account", "The company owner account cannot be closed here. Keep the account and write the reason on the case.", "warn");
      }
      openModal({
        title: "Close this account?",
        subtitle: `${c.deletion.name || c.deletion.email} \xB7 ${c.deletion.email}`,
        body: `<input type="hidden" id="deletion-case" value="${esc(c.id)}">
          <div class="note bad">${icon("alert")} The sign-in is removed on every device and the account comes off the roster. Jobs, invoices, bids, papers and the audit trail stay on the company books, because a record can belong to more than one person.</div>
          <div class="note mt10">${icon("shield")} The decision is written to the audit trail with your name and the time.</div>
          <label class="field" for="deletion-word"><span>Type DELETE to confirm</span><input id="deletion-word" type="text" autocomplete="off" autocapitalize="characters" placeholder="DELETE"></label>`,
        action: "deletion-approve-submit",
        submitLabel: "Close the account",
        danger: true
      });
    },
    "deletion-approve-submit": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can close an account.", "warn");
      if (String(document.getElementById("deletion-word")?.value || "").trim() !== "DELETE") return toast("Type DELETE to confirm", "Nothing has been changed.", "warn");
      const c = (Array.isArray(s2.cases) ? s2.cases : []).find((x) => x && x.id === String(document.getElementById("deletion-case")?.value || ""));
      if (!c || !c.deletion) return toast("Request not found", "That deletion request is no longer on file.", "warn");
      const email = String(c.deletion.email || "").toLowerCase();
      const account = (Array.isArray(s2.staffAccounts) ? s2.staffAccounts : []).find((a) => String(a.email || "").toLowerCase() === email);
      const server = await removeStaffSignIn(email).catch(() => ({ ok: false }));
      /* The closed account holds no screen role. */
      if (s2.permissions && s2.permissions.people && typeof s2.permissions.people === "object") delete s2.permissions.people[email];
      const closed = purgeAccountRecords(s2, email);
      const at = (/* @__PURE__ */ new Date()).toISOString();
      c.deletion.status = "approved";
      c.deletion.decidedAt = at;
      c.deletion.decidedBy = s2.auth?.email || "";
      c.status = "Resolved";
      c.messages.push({ from: "agent", at, body: `The account ${email} was closed at the request on this case. The sign-in is removed on every device and the account comes off the roster. Jobs, invoices and the papers on them stay on the company books.` });
      c.records.push("Account deletion record");
      addAudit({ action: "Account deleted", subject: email, outcome: `${c.id} \xB7 ${closed.sessions} session${closed.sessions === 1 ? "" : "s"} closed \xB7 sign-in ${server.ok ? "removed on the server and here" : "removed on this device only \u2014 the server was not reached"}` });
      addAlert({ tone: "warn", title: "Account deleted", body: `${account?.name || email} \xB7 case ${c.id}. The sign-in is gone; the books keep the history.`, icon: "shield", link: "#/support", roles: ["admin"] });
      save();
      closeModal();
      haptic("ok");
      toast("Account closed", `${email} \xB7 case ${c.id}.${server.ok ? "" : " The server was not reached, so this device holds the change."}`, "ok");
      render();
    },
    "deletion-decline": (id) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can decide this request.", "warn");
      const c = (Array.isArray(s2.cases) ? s2.cases : []).find((x) => x && x.id === id);
      if (!c || !c.deletion) return toast("Request not found", "That deletion request is no longer on file.", "warn");
      openModal({
        title: "Keep this account",
        subtitle: `${c.deletion.name || c.deletion.email} \xB7 ${c.deletion.email}`,
        body: `<input type="hidden" id="deletion-case" value="${esc(c.id)}">
          <div class="note">${icon("shield")} The account keeps working and nothing is removed. The person reads your reason on the case, so say what they can ask for instead.</div>
          <label class="field" for="deletion-reason"><span>Why the account stays</span><textarea id="deletion-reason" rows="3" required placeholder="e.g. the book still has an unpaid invoice in this name; we can remove the phone and email and keep the invoice"></textarea></label>`,
        action: "deletion-decline-submit",
        submitLabel: "Keep the account"
      });
    },
    "deletion-decline-submit": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can decide this request.", "warn");
      const c = (Array.isArray(s2.cases) ? s2.cases : []).find((x) => x && x.id === String(document.getElementById("deletion-case")?.value || ""));
      if (!c || !c.deletion) return toast("Request not found", "That deletion request is no longer on file.", "warn");
      const reason = String(document.getElementById("deletion-reason")?.value || "").trim().slice(0, 1200);
      if (!reason) return;
      const at = (/* @__PURE__ */ new Date()).toISOString();
      c.deletion.status = "declined";
      c.deletion.decidedAt = at;
      c.deletion.decidedBy = s2.auth?.email || "";
      c.deletion.reason = reason;
      c.status = "Resolved";
      c.messages.push({ from: "agent", at, body: `The account stays open. ${reason}` });
      c.records.push("Deletion decision record");
      addAudit({ action: "Account deletion declined", subject: c.deletion.email || c.id, outcome: `${c.id} \xB7 ${reason.slice(0, 90)}` });
      addAlert({ tone: "info", title: "Your account stays open", body: `Case ${c.id}: ${reason}`, icon: "shield", link: "#/support", roles: [c.deletion.role || "customer"], customerEmail: c.deletion.role === "customer" ? c.deletion.email || "" : "" });
      save();
      closeModal();
      toast("Account kept", `${c.id} \xB7 the reason is on the case for them to read.`, "ok");
      render();
    },
    "shake-feedback-toggle": async () => {
      if (!motionSupported()) return toast("No motion sensor here", "This browser cannot see the phone moving. Use the feedback button instead.", "info");
      const s2 = get();
      if (s2.preferences?.shakeFeedback) {
        s2.preferences.shakeFeedback = false;
        save();
        stopShakeFeedback();
        closeModal();
        openFeedback();
        toast("Shake to send off", "Shaking the phone will not open feedback.", "info");
        return;
      }
      const granted = await requestMotionAccess();
      if (!granted) return toast("Motion access blocked", "Allow motion for this site in the browser settings, then try again.", "warn");
      s2.preferences = s2.preferences || {};
      s2.preferences.shakeFeedback = true;
      save();
      startShakeFeedback();
      closeModal();
      openFeedback();
      toast("Shake to send on", "Give the phone a quick shake when you have something to say.", "ok");
    },
    "search-clear": () => {
      const input = document.getElementById("site-search");
      if (!input) return;
      input.value = "";
      input.focus();
      officeSearchSeq += 1;
      clearTimeout(officeSearchTimer);
      const host = document.getElementById("search-results");
      if (host) host.innerHTML = searchResultsHtml("");
    },
    "crash-retry": () => location.reload(),
    "net-retry": () => {
      if (navigator.onLine) {
        render();
        toast("Back online", "The connection is back. Your saved work will sync.", "ok");
      } else {
        toast("Still offline", "The connection has not come back yet. Your work is still saved on this device.", "warn");
      }
    },
    "no-service-toggle": () => {
      const s2 = get();
      if (!canNoService(s2.role)) return toast("Signed-in crew only", "Sign in as a crew or office account to use No service mode.", "warn");
      setNoService(true);
      closeLive();
      closeJobLive();
      save();
      toast("No service mode on", "Work is saved on this phone. When cell or Wi-Fi is back, tap Sync now.", "ok");
    },
    "no-service-sync": () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        toast("Still no signal", "No service mode stays on. Your work is safe on this phone.", "warn");
        return;
      }
      setNoService(false);
      if (!cloudIsOn()) cloudEnabled(true);
      clearTimeout(noServiceSyncTimer);
      noServiceSyncing = true;
      render();
      if (!cloudDirty() || cloudSameAsLast()) {
        noServiceSyncing = false;
        startLive();
        toast("Back in sync", "No service mode is off. Nothing was waiting to send.", "ok");
        return;
      }
      save();
      toast("Syncing your work", "Sending the work saved on this phone to the office\u2026", "info");
      noServiceSyncTimer = setTimeout(() => {
        if (!noServiceSyncing) return;
        noServiceSyncing = false;
        if (!cloudDirty() || cloudSameAsLast()) {
          startLive();
          toast("Back in sync", "All work saved on this phone reached the office.", "ok");
        } else {
          setNoService(true);
          toast("Still no service", "The office could not be reached. No service mode stays on and your work is safe on this phone.", "warn");
        }
        render();
      }, 16000);
    },
    "usage-refresh": async () => {
      await loadUsage();
      if (usageProblem) toast("The meter did not answer", usageProblem, "warn");
      else toast("Meter read", "These are the numbers as of now.", "ok");
    },
    "rows-read-rest": () => {
      if (!rowsAnyIncomplete()) return toast("Everything is here", "This device already holds every record.", "ok");
      finishRowPages();
      toast("Reading the rest", "Every page of the lists is coming in. The figures fill in when the last page lands.", "info");
    },
    "rows-more": async (collection) => {
      const more = await loadRowsPage(collection);
      render();
      if (!more) toast("Could not load more", "The next page did not arrive. Try again in a moment.", "warn");
      else if (rowsMore(collection)) toast("One more page in", "More still on the server. Use Load more again.", "ok");
      else toast("Whole list is here", "Every record on this list is now on this device.", "ok");
    },
    "quick-actions": openQuickActions,
    "quick-go": (href) => {
      closeModal();
      if (href) location.hash = href;
    },
    "quick-search": () => {
      closeModal();
      openSearch();
    },
    "quick-ask": () => {
      closeModal();
      runHandler("ask-reno");
    },
    "shortcuts-help": () => {
      closeModal();
      openShortcuts();
    },
    "haptic-toggle": () => {
      const s2 = get();
      if (!hapticsSupported()) return toast("No haptics here", "This browser does not expose the phone\u2019s vibration motor.", "info");
      s2.preferences = s2.preferences || {};
      const next = s2.preferences.haptics === false;
      s2.preferences.haptics = next;
      save();
      haptic(next ? "ok" : "tap");
      toast(next ? "Haptics on" : "Haptics off", next ? "A small tap confirms buttons and warnings." : "Taps stay silent. Turn it back on any time.", next ? "ok" : "info");
      closeModal();
      openQuickActions();
    },
    "haptic-strength": () => {
      if (!hapticsSupported()) return toast("No haptics here", "This browser does not expose the phone's vibration motor.", "info");
      const s2 = get();
      s2.preferences = s2.preferences || {};
      const order = ["light", "standard", "strong"];
      const next = order[(order.indexOf(hapticStrength(s2)) + 1) % order.length];
      s2.preferences.hapticStrength = next;
      save();
      haptic("ok");
      toast(`Tap strength ${next}`, { light: "A short tick for buttons and warnings.", standard: "The everyday buzz the app ships with.", strong: "A firmer buzz for a noisy site." }[next], "ok");
      closeModal();
      openQuickActions();
    },
    "notify-kind": (kind) => {
      if (!PUSH_KINDS.includes(kind)) return;
      const s2 = get();
      s2.preferences = s2.preferences || {};
      const chosen = { ...(s2.preferences.notify && typeof s2.preferences.notify === "object" ? s2.preferences.notify : {}) };
      const on = pushOn(kind);
      chosen[kind] = !on;
      s2.preferences.notify = chosen;
      save();
      const label = { messages: "New messages", updates: "Quotes, bids and job updates", appointments: "Tomorrow's appointments" }[kind] || kind;
      toast(`${label} ${on ? "muted" : "back on"}`, on ? "The phone stays quiet about these. They still appear in the bell." : "The phone may buzz about these again.", on ? "info" : "ok");
      closeModal();
      openQuickActions();
    },
    "error-retry": () => {
      haptic("tap");
      location.reload();
    },
    "error-brief": async () => {
      const b = lastViewError || {};
      const brief = `Tiger Striped error brief\nWhen: ${fmtDateTime(b.at || (/* @__PURE__ */ new Date()).toISOString())}\nPage: ${b.route || location.hash || "#/welcome"}\nRole: ${b.role || get().role || "guest"}\nMessage: ${b.message || "No message"}`;
      try {
        await navigator.clipboard.writeText(brief);
        toast("Brief copied", "Paste it to the office so they can follow the same steps.", "ok");
      } catch (err) {
        openModal({ title: "Error brief", subtitle: "Copy this to the office and they can follow the same steps.", body: `<pre class="small" style="white-space:pre-wrap;margin:0">${esc(brief)}</pre>`, action: "copy-error-brief", submitLabel: "Copy it" });
      }
    },
    "copy-error-brief": () => {
      const pre = document.querySelector("#modal-root pre");
      const text = pre ? pre.textContent : "";
      closeModal();
      if (!text) return;
      try {
        navigator.clipboard.writeText(text);
      } catch (err) {}
      toast("Brief copied", "Paste it to the office so they can follow the same steps.", "ok");
    },
    "quick-reorder": (id) => {
      const s2 = get();
      const [from, to] = String(id || "").split("|");
      if (!from || !to || from === to) return;
      const pins = quickPins(s2).filter((key) => key !== from);
      if (!pins.includes(to)) return;
      pins.splice(pins.indexOf(to), 0, from);
      s2.preferences = s2.preferences || {};
      s2.preferences.quickPins = pins.slice(0, 8);
      save();
      haptic("tap");
      openQuickActions();
    },
    "quick-pin": (key) => {
      if (!key) return;
      const s2 = get();
      s2.preferences = s2.preferences || {};
      const pins = quickPins(s2);
      const at = pins.indexOf(key);
      if (at >= 0) pins.splice(at, 1);
      else pins.unshift(key);
      s2.preferences.quickPins = pins.slice(0, 8);
      const one = quickActionsFor(get()).find((a) => quickPinKey(a) === key);
      save();
      toast(
        `${one ? one.label : "That action"} ${at >= 0 ? "unpinned" : "pinned to the top"}`,
        at >= 0 ? "It sits back in the usual order." : "It opens first in Quick actions from now on.",
        at >= 0 ? "info" : "ok"
      );
      closeModal();
      openQuickActions();
    },
    "search-go": (href) => {
      closeModal();
      if (href) location.hash = href;
    },
    "alerts-read-all": () => {
      const s2 = get();
      /* Only the notices this login can actually see are cleared; a crew login
         must not mark the office's own alerts read. */
      visibleAlerts(s2).forEach((a) => {
        a.read = true;
      });
      save();
      closeModal();
      toast("Notifications cleared", "Everything is marked as read.", "ok");
    },
    bell: () => {
      const s2 = get();
      const all = visibleAlerts(s2);
      const unread = all.filter((a) => !a.read);
      const ordered = [...unread, ...all.filter((a) => a.read)];
      openModal({
        title: "Notifications",
        subtitle: unread.length ? `${unread.length} need you first \xB7 ${all.length} total` : `${all.length} total \xB7 all read`,
        body: all.length ? `${unread.length ? `<div class="note mb12">${icon("bell")} <b>${unread.length} new.</b> These are at the top; open one and it is marked read.</div>` : ""}
          <div class="list">${ordered.map(
          (a) => `<div class="list-item" data-action="alert-open" data-id="${a.id}" style="cursor:pointer">
                <div class="ico" style="color:${a.tone === "bad" ? "#ffb0bd" : a.tone === "warn" ? "#ffd982" : "#ffd79a"}">${icon(a.icon || "bell")}</div>
                <div class="main"><div class="t">${esc(a.title)}${a.read ? "" : ' <span class="pill" style="padding:0 6px;font-size:11.8px">NEW</span>'}</div><div class="s notice-body">${esc(a.body)}</div>${a.action && a.action.name ? `<div class="btn-row mt10"><button class="btn xs ghost" type="button" data-action="${esc(a.action.name)}" data-id="${esc(a.action.id || "")}">${icon("send")}${esc(a.action.label || "Do it again")}</button></div>` : ""}</div>
                <div class="tiny dim nowrap">${timeAgo(a.at)}</div>
              </div>`
        ).join("")}</div>
          ${unread.length ? `<button class="btn ghost sm block mt12" type="button" data-action="alerts-read-all">${icon("check")}Mark all as read</button>` : ""}` : '<div class="empty"><b>No notifications</b>You are all caught up.</div>',
        action: "",
        hideCancel: true
      });
    },
    "alert-open": (id) => {
      const s2 = get();
      const a = s2.alerts.find((x) => x.id === id);
      if (!a) return;
      a.read = true;
      if (a.link) {
        const link = a.link;
        closeModal();
        location.hash = link;
      }
      get();
    },
    "card-pay-confirm": () => confirmCardPayment(),
    "password-open": () => {
      location.hash = "#/change-password";
    },
    signout: () => {
      const s2 = get();
      if (s2.adminView) {
        const result = stopAdminView();
        if (result.ok) {
          location.hash = "#/team";
          toast("Back in admin", "The other portal is closed. Sign out again to leave your admin account.", "ok");
          render();
          return;
        }
      }
      /* The office closes on the copper screen for four seconds, then the sign-in
         page. The work itself waits behind the screen, so nothing is lost. */
      playShutdown(() => {
        setNoService(false);
        cloudEnabled(false);
        closeLive();
        if (s2.remote) {
          logout().catch(() => {
          });
          s2.remote = null;
        }
        if (s2.role === "customer") {
          closeOwnSession(s2);
          s2.customerSession = null;
          signedOutNoteRemember(s2.profile?.email || s2.auth.email || "", "Your customer account stays in this browser.");
          save();
          location.hash = "#/customer";
          toast("Signed out", "Your customer account stays in this browser.", "info");
          render();
          return;
        }
        closeOwnSession(s2);
        s2.auth.signedOut = true;
        s2.auth.mustChange = false;
        signedOutNoteRemember(s2.remote?.email || s2.profile?.email || s2.auth.email || "", "You signed out on this device.");
        localStorage.setItem("tsf-viking-demo-v1", JSON.stringify(s2));
        toast("Signed out", "Your company records are safe on the server.", "info");
        location.hash = "#/signin";
        render();
      });
    },
    "privacy-devices-print": () => {
      const s2 = get();
      if (!liveSession(s2)) return toast("Not signed in", "Sign in to print the signed-in devices.", "warn");
      const accountEmail = String(s2.auth?.email || s2.profile?.email || "").toLowerCase();
      const mySession = s2.auth?.sessionId || sessionIdOf(s2) || "";
      const rows = (Array.isArray(s2.sessions) ? s2.sessions : [])
        .filter((x) => x && x.id && (!accountEmail || String(x.email || "").toLowerCase() === accountEmail))
        .sort((a, b) => new Date(b.seen || b.at || 0) - new Date(a.seen || a.at || 0));
      if (!rows.length) return toast("Nothing to print", "No signed-in devices are on record yet.", "warn");
      const when = (v) => v ? fmtDateTime(String(v)) : "\u2014";
      const sheet = window.open("", "_blank");
      if (!sheet) return toast("Allow pop-ups to print", "The device list opens in a new tab, then prints.", "warn");
      sheet.document.write(`<!doctype html><html><head><title>Signed-in devices</title><style>
    body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,sans-serif;margin:28px;color:#111}
    h1{font-size:19px;margin:0 0 2px}
    .meta{color:#555;font-size:12px;margin-bottom:12px}
    table{width:100%;border-collapse:collapse}
    th,td{padding:7px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
    th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#555}
  </style></head><body>
    <h1>Signed-in devices</h1>
    <div class="meta">${esc(accountEmail || "This account")} \u00B7 ${rows.length} device${rows.length === 1 ? "" : "s"} \u00B7 Printed ${esc(todayISO())}</div>
    <table><thead><tr><th>Device</th><th>Account</th><th>Role</th><th>Signed in</th><th>Last seen</th><th>Current</th></tr></thead><tbody>
      ${rows.map((x) => `<tr><td>${esc(x.device || "Unknown device")}</td><td>${esc(x.email || "")}</td><td>${esc(x.role && typeof adminRoleLabel === "function" ? adminRoleLabel(x.role) : x.role || "")}</td><td>${esc(when(x.at))}</td><td>${esc(when(x.seen))}</td><td>${x.id === mySession ? "Yes" : ""}</td></tr>`).join("")}
    </tbody></table>
    <div class="meta" style="margin-top:14px">Sign a device out from this list, or ask an administrator to close it in Access review.</div>
  </body></html>`);
      sheet.document.close();
      sheet.focus();
      sheet.print();
    },
    "devices-print": () => HANDLERS["privacy-devices-print"](),
    "session-signout": (id) => {
      const s2 = get();
      if (!liveSession(s2)) return toast("Not signed in", "Sign in to manage devices.", "warn");
      if (!id) return;
      if (id === sessionIdOf(s2)) return toast("That is this device", "Use Sign out this device to close this one.", "warn");
      const before = (Array.isArray(s2.sessions) ? s2.sessions : []).length;
      s2.sessions = (Array.isArray(s2.sessions) ? s2.sessions : []).filter((x) => x && x.id !== id);
      if (s2.sessions.length === before) return toast("Already signed out", "That device is no longer on the list.", "info");
      s2.sessionRevoked = Array.isArray(s2.sessionRevoked) ? s2.sessionRevoked : [];
      s2.sessionRevoked.push(id);
      if (s2.sessionRevoked.length > 50) s2.sessionRevoked = s2.sessionRevoked.slice(-50);
      save();
      toast("Device signed out", "It closes its session the next time it opens.", "ok");
      render();
    },
    "reset-demo": () => {
      openModal({
        title: "Reset this device?",
        subtitle: "The copy stored on this device is cleared and downloaded again from your account.",
        submitLabel: "Reset device",
        action: "reset-demo-submit",
        danger: true,
        body: '<div class="note bad">Anything saved only on this device is removed. Your company records on the server are untouched and come straight back.</div>'
      });
    },
    "reset-demo-submit": () => {
      setNoService(false);
      cloudEnabled(false);
      /* The device copy goes, and so does every seven-day sign-in pass on it. */
      if (typeof forgetAllPasswords === "function") forgetAllPasswords();
      resetAll();
      repairAuditTrail();
      closeModal();
      document.body.classList.remove("nav-open");
      location.hash = "#/roofing";
      location.reload();
    },
    "qa-session-owner": () => switchQaSession("owner"),
    "qa-session-customer": () => switchQaSession("customer"),
    "qa-session-undo": () => undoQaSession(),
    "qa-session-redo": () => redoQaSession(),
    "qa-session-forget-screen": () => forgetQaLastScreen(),
    "qa-session-clear-screens": () => clearQaSavedScreens(),
    "modal-noop": () => {
    },
    "mode-set": (id) => {
      const mode = setAppMode(id);
      toast(
        mode === "manual" ? "Manual mode" : "Auto mode",
        mode === "manual" ? "Nothing moves on its own from here. Bids, crew reports, reviews, invoices, emails and ticket steps all wait for a person." : "The app runs itself again: bids, crew reports, reviews, auctions and tickets move on their own.",
        mode === "manual" ? "tiger" : "ok"
      );
      render();
    }
  };
  var HANDLERS = Object.assign(
    {},
    coreHandlers,
    handlers6,
    handlers4,
    handlers7,
    handlers8,
    handlers9,
    handlers11,
    handlers12,
    handlers13,
    handlers17,
    handlers18,
    handlers19,
    handlers21,
    handlers22,
    handlers23,
    handlers5,
    handlers20,
    handlersToolDelivery,
    handlersSimulation,
    handlersInsights,
    handlersSchedule,
    handlersRoof3d,
    handlersRoles,
    handlers,
    handlers14,
    handlers2,
    handlers3,
    handlers15,
    handlers16,
    handlers24,
    handlers27,
    handlers25,
    handlersPawn,
    handlersMarket,
    handlersTigerStore,
    handlersPremium,
    handlersGiftCards,
    handlersAdvertising,
    handlersMarketLedger,
    handlers10,
    handlersPartnerReceipts,
    handlersPartnerBooks,
    handlersMaterialBuyBack,
    handlers26,
    handlers28,
    handlers29,
    handlers30,
    handlers31,
    handlers32,
    handlers33,
    handlersEmail,
    handlersJobber,
    handlersXpWheel,
    handlersBooking,
    handlersDispatch,
    handlersDpa,
    handlersLocation,
    handlersVendors,
    handlersDependencies,
    handlersPci,
    handlersGdpr,
    handlersPolicies,
    handlersEncryption,
    handlersTrust,
    handlersOnboardingPlan,
    handlersHelpCenter,
    handlersQuestionnaire,
    handlersChangeLog,
    handlersApiAccess,
    handlersCustomFields,
    handlersApprovals,
    handlersAccessibility
  );
  var GUEST_ACTIONS = /* @__PURE__ */ new Set([
    "install-app",
    "dpa-print",
    "dpa-retry",
    "location-print",
    "location-retry",
    "vendors-print",
    "vendors-retry",
    "vendor-review-save",
    "dependencies-print",
    "dependencies-retry",
    "dependency-check-save",
    "pci-print",
    "pci-retry",
    "gdpr-print",
    "gdpr-retry",
    "policies-print",
    "policies-retry",
    "encryption-print",
    "encryption-retry",
    "accessibility-print",
    "skip-main",
    "trust-print",
    "trust-retry",
    "questionnaire-print",
    "questionnaire-retry",
    "change-log-print",
    "change-log-download",
    "share-app",
    "share-app-copy",
    "page-share",
    "page-share-copy",
    "xp-share",
    "xp-share-copy",
    "nav-toggle",
    "nav-close",
    "contractor-apply-submit",
    "quote-submit",
    "booking-submit",
    "booking-reset",
    "bp-reset",
    /* The photo ballpark is a public page: a visitor can book the free
       walk-through and it files the same quote request as the quote form. */
    "bp-send",
    "premium-preset",
    "premium-checkout-open",
    "premium-review-filter",
    "premium-review-clear",
    "quote-withdraw",
    "quote-withdraw-yes",
    "auth-signin",
    "signin-role",
    "signin-submit",
    "cust-staff",
    "cust-signin",
    "cust-signup",
    "staff-signin",
    "guest-mode",
    /* A forgotten password has to work before anyone is signed in: opening the
       panel, sending the code and setting the new password are all public. */
    "reset-open",
    "reset-cancel",
    "reset-submit",
    "sr-code-send",
    "owner-setup",
    "customer-reset-open",
    "customer-reset-cancel",
    "customer-reset-submit",
    "fr-code-send",
    "ask-reno",
    "ask-close",
    "ask-send",
    "ask-ask",
    "ask-open",
    "ask-tour",
    /* Reno's tour invitation is shown while a person browses without signing
       in, so its Not now button has to work there too. Waving the card away
       changes nothing on the site \u2014 it only remembers not to ask again. */
    "tour-dismiss",
    /* Looking around the public market, store and pawn shop is view only:
       search, category filters and the store photo zoom change nothing. */
    "market-search",
    "tiger-store-filter-cat",
    "tiger-store-filter-clear",
    "tiger-store-photo-open",
    "tiger-store-zoom-in",
    "tiger-store-zoom-out",
    "tiger-store-zoom-reset",
    "quick-actions",
    "quick-go",
    "quick-search",
    "quick-ask",
    "quick-pin",
    "quick-reorder",
    "error-retry",
    "error-brief",
    "copy-error-brief",
    "shortcuts-help",
    "haptic-toggle",
    "haptic-strength",
    "notify-kind",
    "search-clear",
    "net-retry",
    "no-service-toggle",
    "no-service-sync",
    "feedback-open",
    "feedback-kind",
    "feedback-send",
    "feedback-photo-clear",
    "shake-feedback-toggle"
  ]);
  /* Passwords, tokens and payment numbers never leave in a data copy. */
  var privacyStrip = (value, depth = 0) => {
    if (depth > 10) return "[deep record]";
    if (Array.isArray(value)) return value.map((item) => privacyStrip(item, depth + 1));
    if (!value || typeof value !== "object") return value;
    const out = {};
    Object.entries(value).forEach(([key, inner]) => {
      if (/pass(?:word|phrase)?|pin\b|secret|token\b|hash|salt|cvv|accountnumber|routingnumber|iban\b|s\u0069n\b|session/i.test(key)) return;
      out[key] = privacyStrip(inner, depth + 1);
    });
    return out;
  };
  function runHandler(action, id, el, event) {
    beginHapticAction();
    const s2 = get();
    const { route } = parseHash();
    if (isGuestView(s2, route) && !GUEST_ACTIONS.has(action)) {
      toast("Public preview", "Create a customer account or sign in to use this. The market, store, pawn shop and trade pages are open to browse.", "warn");
      return;
    }
    const fn = HANDLERS[action];
    if (!fn) {
      toast("Not available here", action, "warn");
      return;
    }
    const noteActionFault = (err) => {
      const message = String(err && err.message || err || "Action failed");
      console.error(`Action "${action}" failed`, err);
      /* An action that throws is a fault like a screen that throws: send it to
         the office with the screen, so it is counted and fixed. */
      noteError("action", `${action}: ${message}`, location.hash || `#/${route}`);
      toast("That action hit an error", message, "bad");
    };
    try {
      const out = fn(id, el, event);
      if (out && typeof out.then === "function") return out.catch(noteActionFault);
      return out;
    } catch (err) {
      noteActionFault(err);
    }
  }
  /* Clicking any of the sixteen trade links brings Reno up in that trade's gear. */
  var RENO_TRADE_ROUTES = {
    roofing: "roofing", rhino: "siding", honeybadger: "stone", solar: "solar",
    hvac: "hvac", electrical: "electrical", plumbing: "plumbing", steam: "steam",
    carpentry: "carpentry", drywall: "drywall", welding: "welding", windows: "windows",
    eavestrough: "eavestrough", painting: "painting", insulation: "insulation", concrete: "concrete"
  };
  document.addEventListener("click", (e) => {
    const link = e.target && e.target.closest ? e.target.closest(".sidebar a[href^='#/'], .mobile-tabs a[href^='#/']") : null;
    if (!link) return;
    document.body.classList.remove("nav-open");
    const here = String(location.hash || "#/").split("?")[0];
    const there = String(link.getAttribute("href") || "").split("?")[0];
    if (here === there) pageTop();
  });
  document.addEventListener("click", (e) => {
    const link = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null;
    if (!link || typeof renoTrade !== "function") return;
    const id = RENO_TRADE_ROUTES[String(link.getAttribute("href") || "").slice(2).split("/")[0]];
    if (id) renoTrade(id);
  }, true);
  document.addEventListener("click", (e) => {
    const summary2 = e.target.closest("summary");
    if (!summary2) return;
    const details = summary2.parentElement;
    if (!details || details.tagName !== "DETAILS") return;
    if (e.target.closest("a,button,input,select,textarea")) return;
    e.preventDefault();
    const keep = window.scrollY;
    const wantOpen = !foldWantOpen(details);
    if (details.classList.contains("fold") && details.querySelector(":scope > .fold-body")) {
      foldSlide(details, summary2, wantOpen);
    } else {
      details.open = wantOpen;
      saveOpenFolds();
    }
    requestAnimationFrame(() => window.scrollTo({ top: keep, behavior: "auto" }));
  }, true);
  var formLockRoute = "";
  var formLockHeld = (route) => Boolean(formLockRoute) && formLockRoute === route && Boolean(document.querySelector("#app form[data-action]"));
  ["focusin", "input", "change"].forEach((ev) => {
    document.addEventListener(ev, (e) => {
      const el = e.target;
      const form = el && el.closest ? el.closest("#app form[data-action]") : null;
      if (!form) return;
      const route = parseHash().route;
      if (route === "contractor-apply") formLockRoute = route;
    }, true);
  });
  document.addEventListener("reset", (e) => {
    if (e.target && e.target.closest && e.target.closest("#app form[data-action]")) formLockRoute = "";
  }, true);
  document.addEventListener("toggle", (e) => {
    if (e.target && e.target.tagName === "DETAILS") saveOpenFolds();
  }, true);
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const el = e.target.closest && e.target.closest("button, a.btn, a[href^=\"#/\"], [data-action], summary, .tab, .chip");
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    haptic(el.matches(".primary, .btn.primary, .quick-tile, .nav a") ? "ok" : "tap");
  }, { capture: true, passive: true });
  /* tb868: these actions only open or close a layer on top of the screen (a
     modal, the side menu, the Reno panel, the wheel), or jump to a panel that
     is already on it. The screen beneath does not change, so it is not drawn
     again after the press; a redraw would undo the jump. */
  var NO_REDRAW_ACTIONS = new Set([
    "nav-toggle", "nav-close", "search-open", "bell", "quick-actions", "share-app", "share-app-copy", "feedback-open",
    "xp-wheel-open", "xp-wheel-close", "ask-reno", "ask-close",
    "tiger-store-cart-open", "tiger-store-item-edit", "gift-card-open", "tiger-store-photo-open",
    "market-floor-open", "market-stock-open", "wo-edit-address", "advertising-phone-jump",
    "skip-main", "cust-ask-photo"
  ]);
  document.addEventListener("click", (e) => {
    if (Date.now() < quickSuppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const target = e.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (!action) return;
    if (target.tagName === "FORM") return;
    if (target.tagName === "A") e.preventDefault();
    if (target.tagName === "BUTTON" && target.type === "submit" && target.closest("form")) return;
    if (target.tagName === "BUTTON" && !target.hasAttribute("type") && target.closest("form")) e.preventDefault();
    if (target.dataset.busy === "1") return;
    target.dataset.busy = "1";
    const release = () => {
      if (target.isConnected) delete target.dataset.busy;
    };
    const seq0 = renderDone;
    const redraw = () => {
      if (NO_REDRAW_ACTIONS.has(action)) return;
      if (renderDone !== seq0) return;
      forceRedrawForAction = true;
      try {
        render();
      } finally {
        forceRedrawForAction = false;
      }
    };
    Promise.resolve().then(() => runHandler(action, target.dataset.id, target, e)).then(redraw).catch((err) => console.error("Action failed", action, err)).then(release, release);
  });
  /* A pinned action is dragged by its pin handle onto another pinned action,
     and the drop puts it there in the order. A tap on the handle still unpins. */
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== void 0 && e.button !== 0) return;
    const handle = e.target.closest && e.target.closest("#modal-root .quick-tile-wrap.pinned .quick-pin");
    if (!handle) return;
    const wrap = handle.closest(".quick-tile-wrap");
    quickDrag = { key: wrap && wrap.dataset.quickKey || "", x: e.clientX, y: e.clientY, moved: false };
  }, true);
  document.addEventListener("pointermove", (e) => {
    if (!quickDrag) return;
    if (Math.abs(e.clientX - quickDrag.x) > 7 || Math.abs(e.clientY - quickDrag.y) > 7) quickDrag.moved = true;
  }, { capture: true, passive: true });
  document.addEventListener("pointerup", (e) => {
    const drag = quickDrag;
    quickDrag = null;
    if (!drag || !drag.moved) return;
    quickSuppressClickUntil = Date.now() + 350;
    const wrap = e.target.closest && e.target.closest("#modal-root .quick-tile-wrap.pinned");
    const to = wrap && wrap.dataset.quickKey;
    if (!to || to === drag.key) return;
    Promise.resolve().then(() => runHandler("quick-reorder", `${drag.key}|${to}`)).then(() => render()).catch((err) => console.error("Reorder failed", err));
  }, true);
  document.addEventListener("submit", (e) => {
    const form = e.target.closest("form[data-action]");
    if (!form) return;
    e.preventDefault();
    formLockRoute = "";
    if (form.dataset.busy === "1") return;
    form.dataset.busy = "1";
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.setAttribute("aria-busy", "true");
    const release = () => {
      if (form.isConnected) delete form.dataset.busy;
      if (submit && submit.isConnected) submit.removeAttribute("aria-busy");
    };
    const fseq0 = renderDone;
    Promise.resolve().then(() => runHandler(form.dataset.action, void 0, form, e)).then(() => {
      if (renderDone !== fseq0) return;
      forceRedrawForAction = true;
      try {
        render();
      } finally {
        forceRedrawForAction = false;
      }
    }).catch((err) => console.error("Form failed", form.dataset.action, err)).then(release, release);
  });
  document.addEventListener("change", (e) => {
    if (e.target && typeof acctExportPickSet === "function" && acctExportPickSet(e.target.id, e.target.value)) return;
    if (e.target && e.target.matches && e.target.matches("[data-mbb-brand]")) {
      if (typeof mbbBrandChanged === "function") mbbBrandChanged(e.target.dataset.mbbBrand, e.target.value, e.target);
      if (typeof mbbPreview === "function") mbbPreview();
      return;
    }
    if (e.target && e.target.matches && e.target.matches("[data-mbb-wo]")) {
      if (typeof mbbSetWorkOrder === "function") mbbSetWorkOrder(e.target.value);
      return;
    }
    if (e.target && e.target.closest && e.target.closest('form[data-action="mbb-submit"]')) {
      if (typeof mbbPreview === "function") mbbPreview();
      return;
    }
    if (e.target.id === "map-trade" || e.target.id === "map-city") {
      Promise.resolve().then(() => runHandler("map-filter-set", `${e.target.id === "map-trade" ? "trade" : "city"}|${e.target.value}`, e.target, e)).then(() => render()).catch((err) => console.error("Map filter failed", err));
      return;
    }
    if (e.target.id === "wo-city") {
      Promise.resolve().then(() => runHandler("wo-city", e.target.value, e.target, e)).then(() => render()).catch((err) => console.error("City change failed", err));
      return;
    }
    if (String(e.target.id || "").startsWith("dim-")) {
      const el = e.target;
      Promise.resolve().then(() => runHandler("job-dim", el.id.slice(4), el, e)).then(() => render()).catch((err) => console.error("Roof dimension update failed", err));
      return;
    }
    if (String(e.target.id || "").startsWith("run-")) {
      const el = e.target;
      const action = el.dataset.wo ? "job-run" : "wo-run";
      Promise.resolve().then(() => runHandler(action, el.id.slice(4), el, e)).then(() => render()).catch((err) => console.error("Run update failed", err));
      return;
    }
    if (["wo-product", "wo-style", "wo-area", "wo-rooftype"].includes(e.target.id)) {
      Promise.resolve().then(() => runHandler("wo-refresh")).then(() => render()).catch((err) => console.error("Recalculate failed", err));
      return;
    }
    if (e.target.id === "wo-trade") {
      Promise.resolve().then(() => runHandler("wo-trade", e.target.value, e.target, e)).then(() => render()).catch((err) => console.error("Trade switch failed", err));
      return;
    }
    if (e.target.id === "rcpt-job") {
      Promise.resolve().then(() => runHandler("rcpt-prefill", void 0, e.target, e)).then(() => render()).catch((err) => console.error("Receipt prefill failed", err));
      return;
    }
    if (e.target.id === "role-switch") {
      setRole(e.target.value);
      const waiting = visibleAlerts(get()).filter((a) => !a.read && a.kind === "quote-request").length;
      toast("Role switched", `Now viewing as ${currentPersona().label}${waiting ? ` \xB7 ${waiting} new quote request${waiting === 1 ? "" : "s"} waiting` : ""}`, waiting ? "tiger" : "ok");
      render();
    }
    if (e.target.id === "wo-photos") {
      const names = [...e.target.files || []].map((f) => f.name);
      const label = document.querySelector("[data-wo-photos]");
      if (label) label.textContent = names.length ? `${names.length} attached: ${names.join(", ")}` : "No photos attached yet";
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target && typeof acctExportPickSet === "function" && acctExportPickSet(e.target.id, e.target.value)) return;
    if (e.target && e.target.closest && e.target.closest('form[data-action="mbb-submit"]')) {
      if (typeof mbbPreview === "function") mbbPreview();
    }
    const id = e.target.id;
    const set = (sel, text) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = text;
    };
    if (id === "rcpt-gst" || e.target.closest("[data-rcpt-row]")) {
      const rows = [...document.querySelectorAll("[data-rcpt-row]")];
      const subtotal = round2(rows.reduce((n4, row2) => n4 + (Number(row2.querySelector("[data-rcpt-qty]")?.value) || 0) * (Number(row2.querySelector("[data-rcpt-price]")?.value) || 0), 0));
      const gst = document.getElementById("rcpt-gst")?.checked === false ? 0 : round2(subtotal * 0.05);
      set("[data-rcpt-subtotal]", money(subtotal));
      set("[data-rcpt-gst-line]", money(gst));
      set("[data-rcpt-total]", money(round2(subtotal + gst)));
      set("[data-rcpt-count]", String(rows.length));
      return;
    }
    if (id.startsWith("mat-")) {
      const row2 = e.target.closest(".mat-row");
      if (!row2) return;
      const cost = Number(row2.dataset.cost) || 0;
      const qty = Math.max(0, Number(e.target.value) || 0);
      const line2 = row2.querySelector(".m-total");
      if (line2) line2.textContent = money(qty * cost);
      const subtotal = round2([...document.querySelectorAll(".mat-row")].reduce((n4, r) => n4 + (Number(r.querySelector(".qty input")?.value) || 0) * (Number(r.dataset.cost) || 0), 0));
      set("[data-wo-mattotal]", money(subtotal));
      const hidden2 = document.querySelector("[data-wo-materials]");
      if (hidden2) hidden2.dataset.woMaterials = String(subtotal);
      return;
    }
    const tradeSel = document.getElementById("wo-trade");
    if (tradeSel && tradeSel.value !== "roofing" && ["wo-area", "wo-rate", "wo-style"].includes(id)) return;
    if (id === "wo-listed" || id === "wo-reserve") {
      e.target.dataset.priceTyped = "1";
      set(`[data-wo-${id === "wo-listed" ? "listing" : "reserve"}]`, `${money(Number(e.target.value) || 0)} / bundle`);
      return;
    }
    if (!["wo-area", "wo-rooftype", "wo-rate", "wo-pitch"].includes(id)) return;
    const areaSqft = Math.max(100, Number(document.getElementById("wo-area")?.value) || 100);
    const roofType = document.getElementById("wo-rooftype")?.value || "gable";
    const rate = Math.round(Math.min(ARCH_RATE_MAX, Math.max(ARCH_RATE_MIN, Number(document.getElementById("wo-rate")?.value) || ARCH_RATE_MIN)));
    const pitch = Math.min(12, Math.max(2, Math.round((Number(document.getElementById("wo-pitch")?.value) || 6) * 10) / 10));
    const take = takeoff({ id: "DRAFT", title: document.getElementById("wo-title")?.value || "", areaSqft, roofType, pitch, product: document.getElementById("wo-product")?.value });
    const bundles = take.bundles;
    const squares = take.squares;
    const estimate = pitchEstimate(bundles, rate, pitch);
    MATERIALS.forEach((m) => {
      const input = document.getElementById(`mat-${m.id}`);
      if (input) input.value = String(take.matQty[m.id] ?? 0);
      const row2 = input?.closest(".mat-row");
      const line2 = row2?.querySelector(".m-total");
      if (line2) line2.textContent = money((take.matQty[m.id] ?? 0) * m.cost);
    });
    const runsEl = document.querySelector("[data-wo-runs]");
    if (runsEl) {
      const draftRuns = roofRuns({ id: "DRAFT", title: document.getElementById("wo-title")?.value || "", areaSqft, roofType, pitch, product: document.getElementById("wo-product")?.value });
      runsEl.innerHTML = runsList(draftRuns.rows, { editable: ["sales", "admin"].includes(get().role) });
    }
    const matSum = materialTotal(MATERIALS.map((m) => ({ ...m, qty: take.matQty[m.id] ?? 0 })));
    const hiddenMat = document.querySelector("[data-wo-materials]");
    if (hiddenMat) hiddenMat.dataset.woMaterials = String(matSum);
    const matLabel = document.querySelector("[data-wo-mattotal]");
    if (matLabel) matLabel.textContent = money(matSum);
    const est = document.getElementById("wo-estimate");
    const typedQuote = quotePriceInputIsTyped(est);
    setCalculatedQuotePreview(est, estimate);
    const soldPrice = typedQuote ? Number(est.value) : estimate;
    const econ = jobEconomics(soldPrice, bundles);
    const listed = auctionStartPrice(econ.perBundle);
    const reserve = auctionReservePrice(econ.perBundle);
    const listedEl = document.getElementById("wo-listed");
    const reserveEl = document.getElementById("wo-reserve");
    if (listedEl && listedEl.dataset.priceTyped !== "1") listedEl.value = String(listed);
    if (reserveEl && reserveEl.dataset.priceTyped !== "1") reserveEl.value = String(reserve);
    const mats = Number(document.querySelector("[data-wo-materials]")?.dataset.woMaterials || 0);
    set("[data-wo-rate]", `${money(rate)} / square`);
    set("[data-wo-pitchpremium]", `${pitchPremiumPct(pitch)}% \xB7 ${pitch}/12`);
    set("[data-wo-effective]", `${money(effectiveRate(rate, pitch))} / square`);
    set("[data-wo-pitchhint]", `${pitchPremiumPct(pitch)}% pitch premium`);
    set("[data-wo-squares]", `${numFmt(squares)} \xB7 ${Math.round(take.waste * 100)}% waste`);
    set("[data-wo-estimate]", money(econ.sold));
    set("[data-wo-sold]", money(econ.sold));
    set("[data-wo-tiger]", money(econ.tiger));
    set("[data-wo-sales]", money(econ.sales));
    set("[data-wo-matcost]", money(econ.materials));
    set("[data-wo-matpct]", `${econ.matPct}%`);
    set("[data-wo-waste]", money(econ.waste));
    set("[data-wo-labour]", money(econ.labor));
    set("[data-wo-perbundle]", `${money(econ.perBundle)} (${money(econ.rawPerBundle)} exact)`);
    set("[data-wo-listing]", `${money(listed)} / bundle`);
    set("[data-wo-reserve]", `${money(reserve)} / bundle`);
    set("[data-wo-bundlecount]", numFmt(bundles));
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "site-search") return;
    const host = document.getElementById("search-results");
    if (host) host.innerHTML = searchResultsHtml(e.target.value);
    /* What the phone holds is shown first; the office is asked as well, so a
       customer, job or invoice that has not been read on this device is still
       found. */
    scheduleOfficeSearch(e.target.value);
  });
  document.addEventListener("keydown", (e) => {
    const key = String(e.key || "");
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) || Boolean(document.activeElement?.isContentEditable);
    /* A dialog only holds the keyboard when it is on screen: the hidden Reno
       panel is always in the page and must not block the display switches. */
    const modal = Boolean(document.querySelector("#tour-layer")) || (typeof dialogShown === "function" ? dialogShown() : Boolean(document.querySelector("#modal-root .modal, [role=\"dialog\"]")));
    const modifier = e.metaKey || e.ctrlKey;
    if (modifier && key.toLowerCase() === "k") {
      e.preventDefault();
      if (e.shiftKey) openQuickActions();
      else if (!typing && !modal) openSearch();
      return;
    }
    if (key === "Escape" && !modifier && !e.altKey && !e.repeat) {
      /* The tour has its own Escape; give it the key when it is running. */
      if (document.getElementById("tour-layer")) return;
      if (document.querySelector("#modal-root .modal")) {
        e.preventDefault();
        closeModal();
        return;
      }
      if (typing) return;
    }
    if (!modifier && !e.altKey && !modal && !e.repeat && (key === " " || key === "Enter")) {
      const sw = document.activeElement && document.activeElement.closest ? document.activeElement.closest('[role="switch"][data-action]') : null;
      if (sw) {
        e.preventDefault();
        const action = sw.dataset.action;
        const sequence0 = renderDone;
        const redraw = () => {
          if (renderDone !== sequence0) return;
          forceRedrawForAction = true;
          try {
            render();
          } finally {
            forceRedrawForAction = false;
          }
        };
        Promise.resolve().then(() => runHandler(action, sw.dataset.id, sw, e)).then(redraw).catch((err) => console.error("Action failed", action, err));
        return;
      }
    }
    if (typing || modifier || e.altKey || modal || e.repeat) return;
    if (key === "?") {
      e.preventDefault();
      openShortcuts();
      return;
    }
    const go = { n: "#/quote", w: "#/work-orders", m: "#/money" }[key.toLowerCase()];
    if (go) {
      e.preventDefault();
      location.hash = go;
      return;
    }
    if (key.toLowerCase() === "a") {
      e.preventDefault();
      runHandler("ask-reno");
      return;
    }
    if (key.toLowerCase() === "f") {
      e.preventDefault();
      runHandler("feedback-open");
    }
  });
  var noServiceSyncing = false;
  var noServiceSyncTimer = 0;
  function resumeAfterReconnect() {
    const s2 = get();
    if (noServiceOn()) return;
    if (!s2.auth?.onboarded || s2.auth?.signedOut) return;
    if (cloudIsOn()) {
      if (cloudDirty()) save();
      setTimeout(() => {
        if (!cloudDirty()) toast("Back in sync", "Your offline changes reached the company server.", "ok");
      }, 2500);
      return;
    }
    cloudEnabled(true);
    save();
    setTimeout(() => {
      if (!cloudDirty()) toast("Back in sync", "Your offline changes reached the company server.", "ok");
    }, 3e3);
  }
  /* Shake-to-send is opt-in: the sensor is only listened to after the toggle
     is turned on, and never while a window or a field has the screen. */
  var motionSupported = () => typeof window.DeviceMotionEvent !== "undefined" && (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad/i.test(navigator.userAgent || ""));
  var requestMotionAccess = async () => {
    const D = window.DeviceMotionEvent;
    if (D && typeof D.requestPermission === "function") {
      try {
        return (await D.requestPermission()) === "granted";
      } catch {
        return false;
      }
    }
    return true;
  };
  var shakeListening = false;
  var lastShakeAt = 0;
  var onShake = (event) => {
    if (!get().preferences?.shakeFeedback) return;
    const a = event.accelerationIncludingGravity;
    if (!a) return;
    const force = Math.abs(Number(a.x) || 0) + Math.abs(Number(a.y) || 0) + Math.abs(Number(a.z) || 0);
    const now = Date.now();
    if (force < 30 || now - lastShakeAt < 5e3) return;
    lastShakeAt = now;
    if (dialogShown()) return;
    const tag = document.activeElement && document.activeElement.tagName || "";
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
    haptic("ok");
    openFeedback();
  };
  var startShakeFeedback = () => {
    if (shakeListening || !motionSupported()) return;
    shakeListening = true;
    window.addEventListener("devicemotion", onShake, { passive: true });
  };
  var stopShakeFeedback = () => {
    if (!shakeListening) return;
    shakeListening = false;
    window.removeEventListener("devicemotion", onShake);
  };
  window.addEventListener("tsf:cloud-result", (event) => {
    if (!noServiceSyncing) return;
    noServiceSyncing = false;
    clearTimeout(noServiceSyncTimer);
    const ok = Boolean(event.detail && event.detail.ok);
    if (ok) {
      toast("Back in sync", "All work saved on this phone reached the office.", "ok");
    } else {
      setNoService(true);
      toast("Still no service", "The office could not be reached. No service mode stays on and your work is safe on this phone.", "warn");
    }
    render();
  });
  window.addEventListener("online", () => {
    render();
    if (!noServiceOn()) {
      resumeAfterReconnect();
      return;
    }
    if (!noServiceSyncing) runHandler("no-service-sync");
  });
  window.addEventListener("offline", () => render());
  var crashShownAt = 0;
  var showCrashScreen = () => {
    if (Date.now() - crashShownAt < 8e3) return;
    crashShownAt = Date.now();
    const view = document.getElementById("view");
    if (!view) return;
    view.innerHTML = errorState(
      "That screen hit a snag",
      "Your work is saved on this device. Reload this screen, or head back to the welcome page.",
      { action: "crash-retry", label: "Try this screen again", href: "#/welcome", hrefLabel: "Go to welcome" }
    );
  };
  window.addEventListener("error", (event) => {
    if (event.target !== window) return;
    showCrashScreen();
  });
  window.addEventListener("unhandledrejection", () => showCrashScreen());
  window.addEventListener("beforeunload", (event) => {
    if ((navigator.onLine === false || noServiceOn()) && cloudDirty()) {
      event.preventDefault();
      event.returnValue = "Your latest changes are saved on this device but not yet on the server.";
      return event.returnValue;
    }
  });
  /* Decoration stops for the moment a page is scrolled: nothing keeps repainting
     under the thumb, so the list moves at the screen's own refresh rate. */
  var scrollSettle = 0;
  var markScrolling = () => {
    pageScrolling = true;
    lastScrollAt = performance.now();
    clearTimeout(scrollSettle);
    scrollSettle = setTimeout(() => {
      pageScrolling = false;
      if (scrollQuietRender) {
        clearTimeout(scrollQuietTimer);
        flushScrollQuietRender();
      }
    }, 170);
  };
  window.addEventListener("scroll", markScrolling, { passive: true });
  var lastViewHash = location.hash;
  /* The hiring desk is asked for when the screen that shows it opens, not at
     boot. An administrator who never opens People & access never asks, so the
     office answers one request less on every open, and no applicant names sit on
     a phone that is not looking at them. The answer is kept for a minute, so
     moving back and forth does not ask again. */
  /* The access review is read from the office when its screen opens: only the
     office knows who holds a password and who turned two-factor on. */
  var accessReviewAskedAt = 0;
  var askAccessReview = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/access-review")) return;
    if (accessReviewFresh()) return;
    if (Date.now() - accessReviewAskedAt < 6e4) return;
    accessReviewAskedAt = Date.now();
    Promise.all([accessReviewList(), securityGet(), ssoConfigGet(), scimConfigGet()]).then(([list, rule, sso, scim]) => {
      if (rule && rule.ok) accessReviewSecuritySet(rule);
      if (sso && sso.ok) accessReviewSsoSet(sso);
      if (scim && scim.ok) accessReviewScimSet(scim);
      if (!list) return;
      accessReviewSet(list, Date.now());
      render();
    }).catch(() => null);
  };
  /* The erasure desk asks the office for the customer list when it opens, for
     the same reason: the office holds the truth, not one device. */
  var askErasureDesk = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/erasure")) return;
    openErasureDesk();
  };
  /* The error list is read from the office when its screen opens, for the same
     reason: the faults happened on other devices. */
  var askErrorDesk = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/errors")) return;
    openErrorDesk();
  };
  /* The monitor is a check the office makes about itself, so it is asked for when
     the screen opens and never at boot. */
  var askMonitor = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/monitor")) return;
    openMonitor();
  };
  /* API keys and webhooks are read from the office when their screen opens. */
  var askApiAccess = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/api-access")) return;
    openApiAccess();
  };
  /* Custom field definitions are read from the office when their screen opens. */
  var askCustomFields = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/custom-fields")) return;
    openCustomFieldsAdmin();
  };
  /* The approval rule and the invoices waiting for a yes are read when their
     screen opens. */
  var askApprovals = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/approvals")) return;
    openApprovals();
  };
  /* The status page is public, so it is read for anyone who opens it, signed in or
     not: a customer who cannot get in is the person it is for. */
  /* The incident plan is read when its screen opens, and never at boot. */
  var askIncident = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/incident")) return;
    openIncidentPlan();
  };
  var askStatus = () => {
    if (!String(location.hash || "").startsWith("#/status")) return;
    openStatusPage();
  };
  var hiringAskedAt = 0;
  var askHiringDesk = () => {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/team")) return;
    if (Date.now() - hiringAskedAt < 6e4) return;
    hiringAskedAt = Date.now();
    staffApplications().then((list) => {
      if (!list) return;
      mergeRemoteApplications(list);
      render();
    }).catch(() => null);
  };
  window.addEventListener("hashchange", () => {
    /* Only the page part of the address counts: a filter or tab in the query of
       the same screen is not a new page. render() starts a new page at the top,
       so the handler does not scroll on its own. */
    const pathOf = (hash) => String(hash || "").split("?")[0];
    const movedToNewPage = pathOf(location.hash) !== pathOf(lastViewHash);
    lastViewHash = location.hash;
    if (movedToNewPage) {
      formLockRoute = "";
      /* Only a move to another screen closes an open dialog. A redraw of the
         same screen \u2014 the saved lists finishing their load, a save \u2014 must not
         close a form the person is filling in. */
      closeModal();
    }
    document.body.classList.remove("nav-open");
    render();
    askHiringDesk();
    askAccessReview();
    askRetention();
    askBackupDrill();
    askBackupOffsite();
    askUndoLog();
    askErasureDesk();
    askErrorDesk();
    askMonitor();
    askApiAccess();
    askCustomFields();
    askApprovals();
    askIncident();
    askStatus();
    askDpa();
    askLocation();
    askVendors();
    askDependencies();
    askPci();
    askGdpr();
    askPolicies();
    askEncryption();
    askTrust();
    askQuestionnaire();
    setTimeout(maybePostSignupInstallPrompt, 220);
  });
  var lastExpiryRender = 0;
  var lastEndedKey = "";
  var lastMarketEnds = "";
  setInterval(() => {
    let expired = false;
    document.querySelectorAll("[data-countdown]").forEach((el) => {
      const ms = new Date(el.dataset.countdown).getTime() - Date.now();
      if (ms > 0) {
        el.textContent = countdown(el.dataset.countdown);
      } else {
        el.textContent = "0:00";
        expired = true;
      }
    });
    document.querySelectorAll("[data-elapsed]").forEach((el) => {
      const e = elapsed(el.dataset.elapsed);
      el.textContent = e === "just now" ? "Just posted" : `Posted ${e}`;
    });
    document.querySelectorAll("[data-auction-uptime]").forEach((el) => {
      const total = Math.max(0, Math.floor((Date.now() - new Date(el.dataset.auctionUptime).getTime()) / 1e3));
      const h = Math.floor(total / 3600);
      const m = Math.floor(total % 3600 / 60);
      const s3 = total % 60;
      el.textContent = h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s3).padStart(2, "0")}` : `${m}:${String(s3).padStart(2, "0")}`;
    });
    if (typeof marketAuctionEnds === "function") {
      const sNow = get();
      const marketEnds = ((sNow.market && sNow.market.listings) || []).filter((l) => l && l.status !== "sold" && marketAuctionEnds(l) <= Date.now()).map((l) => `${l.id}:${marketBidsOf(l).length}`).join(",");
      if (marketEnds && marketEnds !== lastMarketEnds) {
        lastMarketEnds = marketEnds;
        const ms = marketSweepAuctions(sNow);
        if (ms.changed) save();
        if (ms.winners.length && typeof openMarketWinCut === "function") {
          const lastWin = ms.winners[ms.winners.length - 1];
          openMarketWinCut({ listingId: lastWin.listing.id, title: lastWin.listing.title, winner: lastWin.bid.bidderName || "Winner", amount: marketMoneyText(lastWin.amount) });
        }
        if (ms.winners.length && simRenderAllowed()) render();
      }
    }
    if (expired && Date.now() - lastExpiryRender > 3e3 && simRenderAllowed()) {
      lastExpiryRender = Date.now();
      render();
    }
    const s2 = get();
    const ended = s2.roofing.workOrders.filter((w) => w.auction?.status === "open" && w.auction.endsAt && new Date(w.auction.endsAt).getTime() <= Date.now()).map((w) => w.id).join(",");
    if (ended !== lastEndedKey) {
      lastEndedKey = ended;
      if (ended && simRenderAllowed()) render();
    }
  }, 1e3);
  var SIM_VIEWS = /* @__PURE__ */ new Set(["today", "money", "inbox", "setup", "roofing", "map", "auctions", "auction-portal", "market", "tigers-pawn", "job", "jobs-in-progress", "rhino", "honeybadger", "solar", "hvac", "electrical", "plumbing", "steam", "carpentry", "drywall", "welding", "windows", "eavestrough", "painting", "insulation", "concrete", "quotes", "quote-portal", "accounting", "accounting-portal", "reno", "insights"]);
  var lastFieldTouch = 0;
  ["pointerdown", "mousedown", "touchstart", "focusin", "keydown", "input", "change"].forEach((ev) => {
    document.addEventListener(ev, (e) => {
      const el = e.target && e.target.closest ? e.target.closest('select, input, textarea, [data-action="role-switch"]') : null;
      if (el) lastFieldTouch = Date.now();
    }, true);
  });
  function simRenderAllowed() {
    if (document.visibilityState === "hidden") return false;
    if (!SIM_VIEWS.has(parseHash().route)) return false;
    if (document.querySelector(".modal")) return false;
    if (Date.now() - lastFieldTouch < 3500) return false;
    if (document.querySelector("select:focus, select:active")) return false;
    if (document.querySelector("details[open]")) return false;
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return false;
    return true;
  }
  setInterval(() => {
    if (document.visibilityState === "hidden") return;
    const autoBids = runAutoBids();
    if (autoBids.length && simRenderAllowed()) render();
    if (isManualMode()) return;
    emailTicketSteps();
    const openEnds = (state2) => state2.roofing.workOrders.filter((w) => w.auction?.status === "open").map((w) => w.auction.endsAt).join(",");
    const before = openEnds(get());
    refreshAuctionWindows(get());
    if (openEnds(get()) !== before) save();
    const awardedJobs = awardExpiredAuctions();
    if (awardedJobs.length) {
      const won = awardedJobs[0];
      toast("Auction won", `${won.id} \xB7 ${won.company} \xB7 ${money(won.per)}/${won.unit} \xB7 moved to Jobs in progress`, "ok");
      if (won.saving) toast("Price lowered for the customer", `${won.id} \xB7 ${money(won.saving)} off \xB7 invoice now ${money(won.after)} \xB7 customer told by portal, email and text`, "ok");
    }
    const events2 = simulateTick();
    if (!events2.length) return;
    const { route } = parseHash();
    if (simRenderAllowed()) render();
    const bid = events2.find((e) => e.kind === "bid");
    const install = events2.find((e) => e.kind === "install");
    if (bid && ["auctions", "auction-portal", "roofing", "map", "job", "jobs-in-progress"].includes(route)) {
      toast("Live bid", `${bid.c.company} \xB7 ${money(bid.perBundle)}/${tradeOf(bid.w).unit} on ${bid.w.id} \xB7 ${bid.w.city}`, "info");
    }
    if (install && ["roofing", "job", "jobs-in-progress", "map"].includes(route)) {
      toast("Crew progress", `${install.w.id} \xB7 ${numFmt(install.qty)} ${install.us} \xB7 ${Math.round(install.after.pct)}% complete`, "ok");
    }
    const blocked = events2.find((e) => e.kind === "blocked");
    if (blocked && ["roofing", "job", "jobs-in-progress", "map", "health-safety"].includes(route)) {
      toast("Job paused", `${blocked.w.id} \xB7 safety sign-off missing`, "warn");
    }
    const applicant = events2.find((e) => e.kind === "applicant");
    if (applicant && ["contractor-applications", "interview", "roofing", "welcome"].includes(route)) {
      toast("New applicant", `${applicant.app.contact} \xB7 ${applicant.app.company} \xB7 ${applicant.app.city} \xB7 ready to review`, "info");
    }
    const dispute = events2.find((e) => e.kind === "dispute");
    if (dispute && ["disputes", "roofing", "job", "jobs-in-progress"].includes(route)) {
      toast("Customer dispute", `${dispute.d.customer} \xB7 ${dispute.d.woId} \xB7 Tiger Striped stepped in for ${dispute.d.contractorCompany}`, "warn");
    }
    const meetingRan = tick();
    if (meetingRan && ["accounting", "roofing"].includes(route) && simRenderAllowed()) render();
    const sweep2 = tick2();
    if (sweep2.ran && simRenderAllowed()) render();
    const quote2 = events2.find((e) => e.kind === "quote");
    if (quote2 && ["quotes", "roofing", "dashboard"].includes(route)) {
      toast("New quote request", `${quote2.q.name} \xB7 ${quote2.q.trade} \xB7 ${quote2.q.city} \xB7 ${quote2.q.id}`, "info");
    }
    const created = events2.find((e) => e.kind === "workorder");
    if (created && ["auctions", "auction-portal", "roofing", "map", "job", "jobs-in-progress"].includes(route)) {
      toast("Work order sent to auction", `${created.w.id} \xB7 ${created.w.city} \xB7 ${tradeOf(created.w).label} \xB7 ${money(created.w.auction.listedPerBundle)}/${tradeOf(created.w).unit}`, "info");
    }
  }, 6e3);
  var live = null;
  var liveRefresh = null;
  var livePendingTimer = 0;
  /* The company room is picked by the server from the office itself. The browser
     only says which room it needs: the company, or one job inside it. */
  var liveJob = null;
  var liveJobId = "";
  function closeLive() {
    closeJobLive();
    if (liveWait) {
      clearTimeout(liveWait);
      liveWait = 0;
    }
    if (!live) return;
    const connection = live;
    live = null;
    try {
      connection.close();
    } catch {
    }
  }
  function jobOnScreen() {
    const match = /^#\/(job|job-chat|checkin|on-site)\/([^/?#]+)/.exec(location.hash || "");
    return match ? decodeURIComponent(match[2]) : "";
  }
  function closeJobLive() {
    if (liveJob) {
      try {
        liveJob.close();
      } catch {
      }
    }
    liveJob = null;
    liveJobId = "";
  }
  /* A job channel wakes only the people on that job, and only for that job. */
  function startJobLive() {
    if (noServiceOn()) return;
    const jobId = jobOnScreen();
    if (jobId === liveJobId && liveJob) return;
    closeJobLive();
    if (!jobId || !cloudIsOn() || document.visibilityState === "hidden") return;
    liveJobId = jobId;
    try {
      liveJob = connectRealtime({
        room: { job: jobId },
        onStatus(status2) {
          if (status2 === "unauthorized") closeJobLive();
        },
        onMessage(message) {
          if (message.type !== "broadcast") return;
          if (message.event !== "job" && message.event !== "workspace") return;
          clearTimeout(liveRefresh);
          liveRefresh = setTimeout(refreshLiveWorkspace, 250);
        }
      });
    } catch {
      liveJob = null;
      liveJobId = "";
    }
  }
  window.addEventListener("hashchange", () => {
    startJobLive();
  });
  /* A hidden dialog in the page (the Reno assistant panel waits hidden until
     it is opened) is not a dialog on screen. Only a dialog a person can see
     holds the live refresh back. */
  function dialogShown() {
    const list2 = document.querySelectorAll('#modal-root .modal, [role="dialog"]');
    for (const el of list2) {
      if (el.closest && el.closest("#xp-wheel-layer")) continue;
      if (el.hidden || el.getAttribute("aria-hidden") === "true") continue;
      if (el.getClientRects().length) return true;
    }
    return false;
  }
  async function refreshLiveWorkspace() {
    if (noServiceOn() || document.hidden) return;
    if (dialogShown()) return;
    const tag = document.activeElement && document.activeElement.tagName || "";
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
    if (cloudDirty()) {
      /* The device's own changes go out first; the next pass can take the office copy. */
      save();
      clearTimeout(livePendingTimer);
      livePendingTimer = setTimeout(refreshLiveWorkspace, 1200);
      return;
    }
    try {
      const info = await stateGet();
      if (!info.ok || !info.data) return;
      if (Number(info.rev) <= syncedRevision()) {
        if (info.reviewAsk && setReviewAsk(info.reviewAsk)) render();
        return;
      }
      applyRemoteState(info.data, info.rev);
      if (info.reviewAsk) setReviewAsk(info.reviewAsk);
      /* The money totals on Today, Money, Accounting and the owner dashboard are
         the office's own sums, not the page of rows this device holds. Read them
         again with the new copy, so they change with the live update too. */
      await refreshOfficeSums().catch(() => null);
      scanMessages();
      scanAlerts();
      render();
    } catch {
    }
  }
  /* The live room needs a ticket, and a ticket is one request plus the meter's
     write. A phone that opens the office, reads one thing and puts it away never
     needs the room, so the ticket waits four seconds. A screen that lives on the
     room, or a person who is working, asks for it at once. */
  var liveWait = 0;
  function startLive({ now = false } = {}) {
    if (noServiceOn()) return;
    startJobLive();
    if (live || !cloudIsOn() || document.visibilityState === "hidden") return;
    const wantsRoomNow = now || /job-chat|messenger|inbox|dispatch/.test(String(location.hash || ""));
    if (!wantsRoomNow) {
      if (liveWait) return;
      liveWait = setTimeout(() => {
        liveWait = 0;
        startLive({ now: true });
      }, 4000);
      return;
    }
    if (liveWait) {
      clearTimeout(liveWait);
      liveWait = 0;
    }
    try {
      live = connectRealtime({
        room: { office: true },
        onStatus(status2) {
          if (status2 === "unauthorized") closeLive();
        },
        onMessage(message) {
          if (message.type !== "broadcast" || message.event !== "workspace") return;
          clearTimeout(liveRefresh);
          liveRefresh = setTimeout(refreshLiveWorkspace, 250);
        }
      });
    } catch {
      live = null;
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      closeLive();
      return;
    }
    if (!cloudIsOn() || noServiceOn()) return;
    startLive();
    refreshLiveWorkspace();
  });
  /* The office comes in a page at a time on open: the rest of the record, then
     the customers, jobs and invoices a page each, so no single answer carries
     every customer and job on a phone. If paging is unavailable, the whole
     office is taken as before. */
  /* The document room, the escrow portal and the orders open on their first
     page and ask for the next one with Load more, so a big office does not
     wait for every document before the first screen shows. */
  var ROW_LISTS = ["customers", "workOrders", "invoices", "documents", "escrows", "purchaseOrders", "audit", "payrollRuns", "payrollEmployees", "messengerThreads", "alerts", "roofingQuotes", "roofingEstimates", "roofingContractors", "roofingReviews"];
  /* A screen that adds up money needs every record, so it asks for the rest of
     the lists when it is opened. The office itself opens on one page of each. */
  /* Where each record list sits in the office. Every one of these is saved as
     rows of its own, so two people on two different records never collide. */
  var ROW_PATHS = {
    customers: ["customers"],
    workOrders: ["roofing", "workOrders"],
    invoices: ["invoices"],
    payrollRuns: ["payroll", "runs"],
    payrollEmployees: ["payroll", "employees"],
    messengerThreads: ["messenger", "threads"],
    alerts: ["alerts"],
    roofingQuotes: ["roofing", "quotes"],
    roofingEstimates: ["roofing", "estimates"],
    roofingContractors: ["roofing", "contractors"],
    roofingReviews: ["roofing", "reviews"],
    documents: ["roofing", "documents"],
    escrows: ["escrows"],
    purchaseOrders: ["purchaseOrders"],
    audit: ["audit"],
  };
  /* Every list that comes whole, in pages behind the scenes; the three that a
     screen opens one page at a time are not in here. */
  var FULL_LISTS = Object.keys(ROW_PATHS).filter((name) => !ROW_LISTS.includes(name));
  function officePathGet(ref, path) {
    let node = ref;
    for (const key of path) {
      if (!node || typeof node !== "object") return void 0;
      node = node[key];
    }
    return node;
  }
  function officePathSet(ref, path, value) {
    let node = ref;
    for (let i = 0; i < path.length - 1; i += 1) {
      const key = path[i];
      if (!node[key] || typeof node[key] !== "object") node[key] = {};
      node = node[key];
    }
    node[path[path.length - 1]] = value;
  }
  var rowCursors = {};
  var rowTotals = {};

  var rowBaseline = {};
  /* The rows this device removed, named by the action that removed them. A row
     that is missing from a page is not a removal: the page may have been replaced
     by a newer one. Only this list can tell the office to delete a row. */
  var rowRemovedLog = {};
  function rowRemoved(collection, id) {
    if (!ROW_LISTS.includes(collection)) return;
    const name = String(id || "");
    if (!name) return;
    if (!rowRemovedLog[collection]) rowRemovedLog[collection] = new Set();
    rowRemovedLog[collection].add(name);
  }
  /* The rows this device edited since it read a page, and the rows an action
     removed. A save carries these by name, so a list the office only opened is
     never read whole to be saved. */
  function rowChanges() {
    const out = {};
    for (const collection of ROW_LISTS) {
      /* The trail only grows, so it travels whole as it always did. */
      if (collection === "audit") continue;
      const base = rowBaseline[collection];
      if (typeof base !== "string") continue;
      let before;
      try {
        before = JSON.parse(base);
      } catch (err) {
        continue;
      }
      const was = new Map();
      for (const row of Array.isArray(before) ? before : []) {
        if (row && typeof row.id === "string") was.set(row.id, JSON.stringify(row));
      }
      const now = new Set();
      const edited = [];
      for (const row of rowsOf(collection)) {
        if (!row || typeof row.id !== "string") continue;
        now.add(row.id);
        if (was.get(row.id) !== JSON.stringify(row)) edited.push(row);
      }
      const named = rowRemovedLog[collection];
      const gone = named ? [...named].filter((id) => !now.has(id)) : [];
      if (edited.length || gone.length) out[collection] = { rows: edited, gone };
    }
    return out;
  }
  /* The save went through: the rows it named are the office's rows now, so the
     next save starts from here and does not name them again. */
  function rowsSaved() {
    for (const collection of ROW_LISTS) {
      delete rowRemovedLog[collection];
      if (!rowCursors[collection]) continue;
      try {
        rowBaseline[collection] = JSON.stringify(rowsOf(collection));
      } catch (err) {
        /* a list that cannot be written down is saved the old way */
      }
    }
  }
  var rowsCompleting = false;
  function rowsMore(collection) {
    return Boolean(rowCursors[collection]);
  }
  function rowsLoaded(collection) {
    return rowsOf(collection).length;
  }
  function rowsLabel(collection) {
    const loaded = rowsLoaded(collection);
    const total = Number(rowTotals[collection]) || 0;
    return total > loaded ? `Load more (${loaded} of ${total})` : "Load more";
  }
  function rowsAnyIncomplete() {
    return ROW_LISTS.some((collection) => Boolean(rowCursors[collection]));
  }
  function rowListIn(ref, collection) {
    const path = ROW_PATHS[collection];
    if (!path) return null;
    return {
      rows: () => officePathGet(ref, path) || [],
      put: (value) => officePathSet(ref, path, value),
    };
  }
  /* A record another person changed first is kept as they left it: this device
     takes their copy, so the next save cannot put the old one back. Every other
     change in that save still went through. */
  function applyRowConflicts(conflicts) {
    const s2 = get();
    let kept = 0;
    let gone = 0;
    for (const conflict of conflicts || []) {
      const list = rowListIn(s2, conflict.collection);
      if (!list) continue;
      const rows2 = list.rows().slice();
      const at = rows2.findIndex((row) => row && row.id === conflict.id);
      if (conflict.gone) {
        if (at < 0) continue;
        rows2.splice(at, 1);
        list.put(rows2);
        gone += 1;
        continue;
      }
      if (at >= 0) rows2[at] = conflict.row;
      else rows2.push(conflict.row);
      list.put(rows2);
      kept += 1;
    }
    save();
    const total = kept + gone;
    if (total) {
      toast(
        "Two people saved the same record",
        `${total} record${total === 1 ? "" : "s"} changed on another device first, so their copy is kept here. Your other changes still saved.`,
        "warn",
      );
      window.dispatchEvent(new CustomEvent("tsf:merge-complete", { detail: { count: total } }));
    }
    return total;
  }
  function rowsOf(collection) {
    const path = ROW_PATHS[collection];
    if (!path) return [];
    return officePathGet(get(), path) || [];
  }
  /* Has this list been changed on this device since it was loaded? A list only
     partly here can be changed only after the rest of it is read, so a row the
     device never saw is never edited or dropped by accident. */
  function rowsTouched(collection) {
    if (!rowCursors[collection]) return false;
    /* The trail only grows here, so adding a line never needs the whole history
       read first. */
    if (collection === "audit") return false;
    let now;
    try {
      now = JSON.stringify(rowsOf(collection));
    } catch {
      return true;
    }
    if (rowBaseline[collection] === void 0) {
      rowBaseline[collection] = now;
      return false;
    }
    return now !== rowBaseline[collection];
  }
  function rowsHolding() {
    /* The audit trail is append-only, so the lines this device never read are
       always left alone: a save adds lines, it never removes one. */
    return ROW_LISTS.filter((collection) => collection === "audit" || (Boolean(rowCursors[collection]) && !rowsTouched(collection)));
  }
  function appendRows(collection, rows) {
    if (!rows.length) return;
    const path = ROW_PATHS[collection];
    if (!path) return;
    officePathSet(get(), path, [...rowsOf(collection), ...rows]);
  }
  /* A note for a screen whose figures still come from a page. Money screens no
     longer need it: the office adds up their figures. */
  /* The button that brings one more page of a list, with how much of the list is
     here and how much is on the server. Nothing at all when the whole list is
     already on this device. */
  function rowsMoreButton(collection) {
    if (!rowsMore(collection)) return "";
    return `<button class="btn subtle" data-action="rows-more" data-id="${esc(collection)}">${icon("plus")}${esc(rowsLabel(collection))}</button>`;
  }
  async function loadRowsPage(collection) {
    if (!rowCursors[collection]) return false;
    const part = await rowsPage(collection, rowCursors[collection]);
    if (!part) {
      rowCursors[collection] = null;
      return false;
    }
    appendRows(collection, part.rows);
    rowCursors[collection] = part.next;
    if (!part.next) {
      delete rowTotals[collection];
      delete rowBaseline[collection];
    }
    save();
    return true;
  }
  async function completeRows() {
    for (const collection of ROW_LISTS) {
      for (let page = 0; rowCursors[collection] && page < 500; page += 1) {
        if (!(await loadRowsPage(collection))) break;
      }
    }
  }
  function finishRowPages() {
    if (rowsCompleting) return;
    rowsCompleting = true;
    completeRows().finally(() => {
      rowsCompleting = false;
      pushCloud();
      render();
    });
  }

  async function stateLean() {
    try {
      const res = await fetch("/api/state?lean=1", { credentials: "same-origin", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      return res.status === 200 && data?.ok && data.lean ? data : null;
    } catch {
      return null;
    }
  }
  async function rowsPage(collection, after) {
    try {
      const query = `?collection=${encodeURIComponent(collection)}&limit=200${after ? `&after=${encodeURIComponent(after)}` : ""}`;
      const res = await fetch(`/api/rows${query}`, { credentials: "same-origin", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      return res.status === 200 && data?.ok ? { rows: data.rows || [], next: data.next || null } : null;
    } catch {
      return null;
    }
  }
  async function rowsBatch(names, term, limit, budget) {
    try {
      const query = `?collections=${encodeURIComponent(names.join(","))}${term ? `&q=${encodeURIComponent(term)}&limit=${Number(limit) || 8}` : ""}${budget ? `&budget=${Number(budget)}` : ""}`;
      const res = await fetch(`/api/rows${query}`, { credentials: "same-origin", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      return res.status === 200 && data?.ok && data.lists ? data.lists : null;
    } catch {
      return null;
    }
  }
  /* Customers, jobs and invoices are searched by the office, not by the phone: a
     person finds a record that this device has never read. The answer is a short
     page of matches per list, not the whole list, so the search works the same on
     a quiet day and on a year of records. The three lists only hold office data
     that a sales person or an admin may open; a partner and a crew login are not
     offered this search at all. */
  var officeSearchSeq = 0;
  var officeSearchTimer = 0;
  var officeSearchAllowed = () => ["admin", "sales"].includes(get().role);
  function officeSearchHtml(lists, painted) {
    const groups = [];
    const seen = new Set();
    const fresh = (group) => {
      if (!groups.some((one) => one.group === group)) groups.push({ group, hits: [] });
      return groups.find((one) => one.group === group);
    };
    const add = (group, title, sub, href, ic) => {
      const key = `${group}|${title}|${href}`;
      if (!href || !title || seen.has(key)) return;
      /* A hit the local list already shows is not shown twice. */
      if (String(painted || "").includes(`data-id="${href}"`)) return;
      seen.add(key);
      fresh(group).hits.push({ title, sub, href, icon: ic });
    };
    for (const c of (lists.customers || {}).rows || []) {
      add("Customers", c.name || c.email, [c.email, c.address, c.city].filter(Boolean).join(" \xB7 "), `#/customer-timeline/${encodeURIComponent(c.email || c.id || c.name)}`, "user");
    }
    for (const w of (lists.workOrders || {}).rows || []) {
      add("Work orders", `${w.id} \xB7 ${w.address || "Work order"}`, [w.customer, w.city, w.status].filter(Boolean).join(" \xB7 "), `#/job/${w.id}`, "hammer");
    }
    for (const i of (lists.invoices || {}).rows || []) {
      add("Invoices", `${i.id} \xB7 ${i.customer || "Customer"}`, [money(i.total || 0), i.status, i.woId].filter(Boolean).join(" \xB7 "), "#/roofing-documents/invoice", "bill");
    }
    /* The document room is searched by the office too. A sales person never sees
       a payout paper, the same rule the device's own search keeps. */
    const sales = get().role === "sales";
    for (const d of (lists.documents || {}).rows || []) {
      if (sales && d.kind === "payout") continue;
      add("Documents", d.name || d.fileName || d.id, [d.customer, d.woId, d.typeLabel].filter(Boolean).join(" \xB7 "), "#/roofing-documents", "file");
    }
    return groups
      .map((one) => `<div class="search-group"><div class="search-group-label">${esc(one.group)} <span class="tiny dim">from the office</span></div>${one.hits.map((h) => `<a class="search-hit" href="#" data-action="search-go" data-id="${esc(h.href)}"><span class="search-hit-ico">${icon(h.icon)}</span><span><b>${esc(h.title)}</b><em>${esc(h.sub || "")}</em></span><span class="today-go">\u203A</span></a>`).join("")}</div>`)
      .join("");
  }
  async function officeSearchPaint(value) {
    const term = String(value || "").trim();
    const host = document.getElementById("search-results");
    if (!host || term.length < 2 || !officeSearchAllowed()) return;
    const seq = (officeSearchSeq += 1);
    const lists = await rowsBatch(["customers", "workOrders", "invoices", "documents"], term, 8);
    if (!lists || seq !== officeSearchSeq) return;
    /* The box may have moved on while the office was answering: a late answer
       for an earlier word is not shown over a later one. */
    const field = document.getElementById("site-search");
    if (!field || String(field.value || "").trim() !== term) return;
    const html = officeSearchHtml(lists, host.innerHTML);
    if (!html) return;
    /* The phone found nothing of its own: the office's answers stand alone,
       rather than under a "No match" card that is no longer true. */
    host.querySelector("[data-search-empty]")?.remove();
    host.insertAdjacentHTML("beforeend", html);
  }
  function scheduleOfficeSearch(value) {
    clearTimeout(officeSearchTimer);
    officeSearchTimer = setTimeout(() => officeSearchPaint(value).catch(() => null), 260);
  }
  /* The office adds up the money itself, so a screen is exact without reading
     every invoice. These are the figures from the lean answer. */
  var officeSums = null;
  function officeInvoiceSums() {
    return officeSums && officeSums.invoices ? officeSums.invoices : null;
  }
  function officeEstimateSums() {
    return officeSums && officeSums.estimates ? officeSums.estimates : null;
  }
  /* The office adds up the jobs and the payroll too. A partner never sees these:
     they cover the whole office, and a partner sees only their own work. */
  function officeJobSums() {
    return officeSums && officeSums.jobs ? officeSums.jobs : null;
  }
  function officePayrollSums() {
    return officeSums && officeSums.payroll ? officeSums.payroll : null;
  }
  function officeContractorSums() {
    return officeSums && officeSums.contractors ? officeSums.contractors : null;
  }
  /* The owed money by age, added up by the office, so the aging buckets on a
     screen cover every invoice and not the page this device holds. */
  function officeAgingSums() {
    return officeSums && officeSums.aging ? officeSums.aging : null;
  }
  /* The fees the office raised, by invoice month and by the month the money came
     in, so the fee card does not add up the page of invoices this device holds. */
  function officeFeeSums() {
    return officeSums && officeSums.fees ? officeSums.fees : null;
  }
  /* The bids each partner placed and the jobs each partner won, counted by the
     office over every job, so the partner response table is not a page count. */
  function officePartnerSums() {
    return officeSums && officeSums.partners ? officeSums.partners : null;
  }
  /* The invoice side of the ledger, posted by the office from every invoice it
     holds, so the trial balance does not add up the page of bills on this phone. */
  function officeLedgerSums() {
    return officeSums && officeSums.ledger ? officeSums.ledger : null;
  }
  /* The books of the whole office: revenue, materials, crew labour and the sales
     commission, so the profit and loss does not depend on the page this device
     has read. */
  function officeBooksSums() {
    return officeSums && officeSums.books ? officeSums.books : null;
  }
  /* The thirteen-week cash forecast, worked out by the office over every invoice,
     job, bill, loan and GST period it holds, so the weeks on a phone cover the
     whole office and not the page it has read. */
  function officeForecastSums() {
    return officeSums && officeSums.forecast ? officeSums.forecast : null;
  }
  /* The statement lines the office already holds, by the name of each line, so a
     second phone cannot post a line the first phone posted. */
  function officeStatementSums() {
    return officeSums && officeSums.feed ? officeSums.feed : null;
  }
  /* The office's sums, read again on demand: a phone that is about to post a
     statement asks what the office holds now, not what it held when the page
     opened. */
  async function refreshOfficeSums() {
    const lean = await stateLean();
    if (lean && lean.sums) officeSums = lean.sums;
    return officeSums;
  }
  async function stateInPages() {
    const lean = await stateLean();
    if (!lean) return null;
    officeSums = lean.sums || null;
    const data = { ...(lean.data || {}) };
    data.customers = [];
    data.invoices = [];
    data.roofing = { ...(data.roofing || {}), workOrders: [] };
    const every = [...FULL_LISTS, ...ROW_LISTS];
    try {
      /* One request brings the first page of every list: a page open asked
         fifteen times before, once for each list, and asks once now. The answer
         shares its rows out across the lists, so a big office still gets a short
         first page and the rest a page at a time. */
      /* Fifteen lists share the answer, so the budget is raised enough for a page
         of each: 100 records a list, and Load more brings 200 at a time. */
      const firsts = await rowsBatch(every, "", 0, 1500);
      if (!firsts) return null;
      for (const collection of FULL_LISTS) {
        const first = firsts[collection] || { rows: [], next: null };
        const loaded = first.rows.slice();
        let after = first.next;
        for (let page = 0; after && page < 500; page += 1) {
          const part = await rowsPage(collection, after);
          if (!part) return null;
          loaded.push(...part.rows);
          after = part.next;
        }
        /* A list the office saved before the split still comes with the page, and
           no rows answer for it yet: that list is kept whole, not replaced by an
           empty table. */
        const held = officePathGet(data, ROW_PATHS[collection]);
        if (loaded.length || !Array.isArray(held) || !held.length) officePathSet(data, ROW_PATHS[collection], loaded);
        /* What this list held when it arrived, so a save names only the rows this
           device changed, even for a list it read whole. */
        try {
          rowBaseline[collection] = JSON.stringify(loaded);
        } catch (err) {
          /* a list that cannot be written down is saved the old way */
        }
      }
      /* These four start on their first page. The rest stays on the server until
         a screen asks for it, so the office opens the same size on a big day. */
      rowTotals = { ...((lean && lean.totals) || {}), ...((lean && lean.counts) || {}) };
      for (const collection of ROW_LISTS) {
        const held = officePathGet(data, ROW_PATHS[collection]);
        /* A list that is already on this device keeps its own place on the
           server. Clearing it here would take the Load more button away on the
           second read of the office, and the rest of the list could never come. */
        if (Array.isArray(held) && held.length) continue;
        const first = firsts[collection];
        rowCursors[collection] = null;
        if (!first || first.refused) continue;
        officePathSet(data, ROW_PATHS[collection], first.rows.slice());
        rowCursors[collection] = first.next;
        /* What the page held when it arrived, so a save can name the rows this
           device changed and leave the rest of the list alone. */
        try {
          rowBaseline[collection] = JSON.stringify(first.rows);
        } catch (err) {
          /* a list that cannot be written down is saved the old way */
        }
      }
    } catch (err) {
      console.warn("the record lists did not load", String(err && err.message ? err.message : err));
      return null;
    }
    return { ok: true, rev: lean.rev, data, ...(lean.reviewAsk ? { reviewAsk: lean.reviewAsk } : {}) };
  }
  /* A browser in use keeps its short session by renewing it quietly, at most a
     few times a day. A browser left alone runs out, and next time asks for the
     password again. */
  /* The time of the last renewal is kept on the device, not only in memory: a
     new open of the app is a new page, and it used to renew again every time.
     One renewal in four hours is enough for a session that lasts a day. */
  var renewedSessionAt = 0;
  var RENEW_EVERY_MS = 4 * 60 * 60 * 1000;
  var renewKept = 0;
  try {
    renewKept = Number(localStorage.getItem("tsf-renewed-at") || 0) || 0;
  } catch (err) {
    renewKept = 0;
  }
  function renewQuietly() {
    const last = Math.max(renewedSessionAt, renewKept);
    if (last && Date.now() - last < RENEW_EVERY_MS) return;
    renewedSessionAt = Date.now();
    renewKept = renewedSessionAt;
    try {
      localStorage.setItem("tsf-renewed-at", String(renewKept));
    } catch (err) {
      /* a browser that keeps no notes renews from memory only */
    }
    renewSession().catch(() => null);
  }
  async function syncWorkspace() {
    if (noServiceOn()) return false;
    try {
      /* One request answers both questions. The health check used to be asked
         first and the account after it: a page open asked the office twice to
         hear the same thing. An office that does not answer is offline, and the
         account question answers that too. */
      const who = await me();
      if (!who) {
        cloudEnabled(false);
        closeLive();
        return false;
      }
      renewQuietly();
      const info = (await stateInPages()) || (await stateGet());
      if (!info.ok) return false;
      if (info.notModified) {
        if (info.rev) setRemoteRevision(info.rev);
        cloudEnabled(true);
        startLive();
        return false;
      }
      if (info.data) {
        const changed = Number(info.rev) !== syncedRevision() ? applyRemoteState(info.data, info.rev) : false;
        if (info.reviewAsk) setReviewAsk(info.reviewAsk);
        cloudEnabled(true);
        startLive();
        return changed;
      }
      cloudEnabled(true);
      const saved = await statePut(get(), remoteRevision());
      if (saved.ok && saved.rev) setRemoteRevision(saved.rev);
      if (saved.ok && Array.isArray(saved.locked) && saved.locked.length && typeof applyStatementLock === "function") {
        applyStatementLock(saved.locked);
      }
      if (saved.ok && Array.isArray(saved.lockedJournal) && saved.lockedJournal.length && typeof applyManualLock === "function") {
        applyManualLock(saved.lockedJournal);
      }
      if (saved.ok && Array.isArray(saved.lockedBankLines) && saved.lockedBankLines.length && typeof applyBankLineLock === "function") {
        applyBankLineLock(saved.lockedBankLines);
      }
      if (saved.ok && Array.isArray(saved.lockedInvoices) && saved.lockedInvoices.length && typeof applyInvoiceLock === "function") {
        applyInvoiceLock(saved.lockedInvoices);
      }
      if (saved.ok && Array.isArray(saved.heldInvoices) && saved.heldInvoices.length && typeof applyApprovalHeld === "function") {
        applyApprovalHeld(saved.heldInvoices);
      }
      if (saved.ok && Array.isArray(saved.lockedRuns) && saved.lockedRuns.length && typeof applyPayRunLock === "function") {
        applyPayRunLock(saved.lockedRuns);
      }
      if (saved.ok && Array.isArray(saved.lockedEmployees) && saved.lockedEmployees.length && typeof applyEmployeeLock === "function") {
        applyEmployeeLock(saved.lockedEmployees);
      }
      if (saved.ok && Array.isArray(saved.lockedCustomers) && saved.lockedCustomers.length && typeof applyCustomerLock === "function") {
        applyCustomerLock(saved.lockedCustomers);
      }
      if (saved.ok && Array.isArray(saved.lockedContractors) && saved.lockedContractors.length && typeof applyContractorLock === "function") {
        applyContractorLock(saved.lockedContractors);
      }
      if (saved.ok && Array.isArray(saved.lockedThreads) && saved.lockedThreads.length && typeof applyThreadLock === "function") {
        applyThreadLock(saved.lockedThreads);
      }
      if (saved.ok && Array.isArray(saved.lockedReviews) && saved.lockedReviews.length && typeof applyReviewLock === "function") {
        applyReviewLock(saved.lockedReviews);
      }
      if (saved.ok && Array.isArray(saved.lockedDocuments) && saved.lockedDocuments.length && typeof applyDocumentLock === "function") {
        applyDocumentLock(saved.lockedDocuments);
      }
      if (saved.ok && Array.isArray(saved.lockedAlerts) && saved.lockedAlerts.length && typeof applyAlertLock === "function") {
        applyAlertLock(saved.lockedAlerts);
      }
      if (saved.ok && Array.isArray(saved.lockedAuditLines) && saved.lockedAuditLines.length && typeof applyAuditLock === "function") {
        applyAuditLock(saved.lockedAuditLines);
      }
      if (saved.ok && Array.isArray(saved.lockedProgress) && saved.lockedProgress.length && typeof applyProgressLock === "function") {
        applyProgressLock(saved.lockedProgress);
      }
      if (saved.ok && Array.isArray(saved.lockedJobs) && saved.lockedJobs.length && typeof applyJobLock === "function") {
        applyJobLock(saved.lockedJobs);
      }
      if (saved.ok && Array.isArray(saved.lockedEstimates) && saved.lockedEstimates.length && typeof applyEstimateLock === "function") {
        applyEstimateLock(saved.lockedEstimates);
      }
      if (saved.ok && Array.isArray(saved.lockedQuotes) && saved.lockedQuotes.length && typeof applyQuoteLock === "function") {
        applyQuoteLock(saved.lockedQuotes);
      }
      if (saved.ok && Array.isArray(saved.lockedPurchaseOrders) && saved.lockedPurchaseOrders.length && typeof applyPurchaseOrderLock === "function") {
        applyPurchaseOrderLock(saved.lockedPurchaseOrders);
      }
      if (saved.ok && Array.isArray(saved.lockedEscrows) && saved.lockedEscrows.length && typeof applyEscrowLock === "function") {
        applyEscrowLock(saved.lockedEscrows);
      }
      startLive();
      return false;
    } catch {
      return false;
    }
  }
  async function boot() {
    /* The brand sound greets the first load of a visit, before anything else draws. */
    if (typeof brandSoundOnLoad === "function") {
      try {
        brandSoundOnLoad();
      } catch (err) {
        console.warn("The brand sound stayed quiet", err);
      }
    }
    await hydrate();
    if (typeof schInit === "function") schInit();
    if ((get().auth?.signedOut || !get().auth?.onboarded) && noServiceOn()) setNoService(false);
    if (enforceSession()) {
      const s2 = get();
      signedOutNoteRemember(s2.profile?.email || s2.auth.email || "", "This device's session was closed from another device.");
      save();
      toast("Signed out", "This device's session was closed from another device.", "warn");
    }
    scanMessages();
    scanAlerts();
    if (!get().cleanSlate) {
      repairTradeJobs();
      ensureMaterialOrders();
      ensureSoldBy();
      tidyPlaces();
      reconcile();
      ensurePurchaseOrders();
      repairAuditTrail();
    }
    /* A bill that was paid before its escrow row was made is repaired even on a
       clean file: the row is rebuilt from the money that was actually received,
       so the money is never invented and the job can still be finished. */
    ensureEscrowRecords();
    purgeSimulatedQuotes();

    if (!get().auth?.signedOut && ["sales", "admin"].includes(get().role)) {
      try {
        updateMeasuredRoofRules();
      } catch (err) {
        console.warn("The measured roofs could not be updated", err);
      }
    }
    const s2 = get();
    const lastQaHash = qaSessionLastRoute(s2);
    if (!location.hash && lastQaHash) history.replaceState(null, "", lastQaHash);
    /* A clean link such as /pricing or /subscriptions opens the same screen as
       its hash route, so a typed or shared page address works on the site. */
    const cleanPath = (location.pathname || "/").replace(/^\/+|\/+$/g, "").toLowerCase();
    const cleanHash = { pricing: "#/pricing", plans: "#/pricing", subscription: "#/subscriptions", subscriptions: "#/subscriptions" }[cleanPath];
    if (!location.hash && cleanHash) history.replaceState(null, "", cleanHash);
    /* A signed-in homeowner launching the installed app opens on their own
       portal, not on the office roofing screen. */
    if (!location.hash) history.replaceState(null, "", signedCustomer() ? "#/customer" : "#/roofing");
    lastViewHash = location.hash;
    qaSessionRememberLast(s2);
    window.addEventListener("hashchange", () => qaSessionRememberLast(get()));
    settleStripeReturn();
    settleCardRedirect();
    try {
      /* The account answer is the health check: an office that cannot say who is
         signed in is an office that cannot be reached. One request, not two. */
      const session2 = await me();
      {
        if (session2?.staff) {
          const list2 = await staffApplications();
          if (list2) mergeRemoteApplications(list2);
        } else if (session2?.person) {
          const p = session2.person;
          s2.customers = s2.customers || [];
          if (p.role === "customer") {
            s2.role = "customer";
            s2.customerSession = p.email;
            if (!s2.customers.some((c) => String(c.email).toLowerCase() === p.email.toLowerCase())) {
              s2.customers.unshift({ id: nextCustomerId(), name: p.name, email: p.email, address: p.address || "", city: p.city || "Calgary", since: String((/* @__PURE__ */ new Date()).getFullYear()), remote: true });
            }
            s2.remote = { email: p.email, name: p.name, company: "", role: "customer", status: "active", application: null, owner: false };
          } else {
            s2.role = ["admin", "sales", "contractor", "worker"].includes(p.role) ? p.role : "contractor";
            s2.staffSession = p.email;
            s2.staffContractorId = p.refId || null;
            s2.remote = {
              email: p.email,
              name: p.name,
              company: p.company || "",
              role: s2.role,
              status: p.status || "in_review",
              application: session2.application || null,
              owner: p.isOwner === true
            };
            if (p.isOwner === true) {
              s2.ownerEmail = String(p.email || "").toLowerCase();
              s2.ownerName = p.name || "Owner";
            }
          }
          /* The named screen role travels with the person, so a phone that opens
             the office on a saved session keeps the same screen table. */
          s2.roleName = String(p.roleName || "");
          /* The day's storage check comes with the sign-in answer. It is kept in
             memory, not in the office record, so it clears when the day turns. */
          dayWarn = session2.usageWarn || null;
          s2.twoFactorRequired = Boolean(session2.twoFactorRequired);
          s2.auth = { ...s2.auth || {}, email: p.email, signedOut: false, onboarded: true, mustChange: Boolean(p.mustChange), lastLogin: s2.auth?.lastLogin || (/* @__PURE__ */ new Date()).toISOString() };
          s2.profile = { ...s2.profile || {}, name: p.name, email: p.email };
          if (String(p.email || "").toLowerCase() === OWNER_EMAIL) {
            s2.ownerEmail = OWNER_EMAIL;
            s2.ownerName = p.name || "Owner";
          }
          save();
        }
      }
    } catch {
    }
    await syncWorkspace();
    if (typeof accountDataLoad === "function") await accountDataLoad().catch(() => null);
    askHiringDesk();
    askAccessReview();
    askRetention();
    askBackupDrill();
    askBackupOffsite();
    askUndoLog();
    askErasureDesk();
    askErrorDesk();
    await seedTrialAccounts(get());
    if (isSignedOut(get())) {
      const pub = await publicMainPartners().catch(() => null);
      if (pub) mergePublicMainPartners(pub);
      const show = await publicShowcase().catch(() => null);
      if (show) {
        mergePublicShowcase(show);
        guestShowcaseAt = Date.now();
      }
    }
    scanMessages();
    scanAlerts();
    notifyTomorrowAppointments();
    window.addEventListener("tsf:card-paid", (event) => {
      const id = event.detail?.pending?.invoiceId || event.detail?.payment?.invoice_id;
      if (!id) return;
      const s3 = get();
      const inv = payCustomerInvoice(id, { method: "Stripe card" });
      render();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      if (inv && inv.status === "paid" && ["sales", "admin"].includes(s3.role)) {
        const w = s3.roofing.workOrders.find((x) => x.id === inv.woId);
        if (w) openJobKept(w, inv);
      }
    });
    window.addEventListener("tsf:staff-session", async () => {
      const list2 = await staffApplications().catch(() => null);
      if (list2) mergeRemoteApplications(list2);
      await syncWorkspace();
      scanMessages();
      scanAlerts();
      notifyTomorrowAppointments();
      render();
    });
    let mergeToastAt = 0;
    window.addEventListener("tsf:merge-complete", (event) => {
      const tag = document.activeElement && document.activeElement.tagName || "";
      const editing = ["INPUT", "TEXTAREA", "SELECT"].includes(tag) || dialogShown();
      if (!editing) render();
      const count = Number(event.detail && event.detail.count) || 0;
      if (!count) return;
      const now = Date.now();
      if (now - mergeToastAt < 5e3) return;
      mergeToastAt = now;
      toast(
        "Staff edits merged",
        `${count} overlapping change${count === 1 ? "" : "s"} kept your latest value. All other changes from both staff members were saved.`,
        "info"
      );
    });
    setInterval(async () => {
      if (!cloudIsOn() || noServiceOn() || live || document.visibilityState === "hidden" || cloudDirty()) return;
      if (dialogShown()) return;
      const tag = document.activeElement && document.activeElement.tagName || "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      try {
        const info = await stateGet();
        if (!info.ok || !info.data) return;
        if (Number(info.rev) <= syncedRevision()) {
          if (info.reviewAsk && setReviewAsk(info.reviewAsk)) render();
          return;
        }
        applyRemoteState(info.data, info.rev);
        if (info.reviewAsk) setReviewAsk(info.reviewAsk);
        await refreshOfficeSums().catch(() => null);
        scanMessages();
        scanAlerts();
        render();
      } catch {
      }
    }, 5 * 60 * 1e3);
    setInterval(() => {
      if (cloudIsOn() && cloudDirty()) save();
    }, 15e3);
    window.addEventListener("tsf:workspace-sync", async () => {
      const changed = await syncWorkspace();
      if (typeof accountDataLoad === "function") await accountDataLoad().catch(() => null);
      if (changed) render();
      const wx = await refreshWeather().catch(() => null);
      if (wx) render();
    });
    if (s2.auth.lastLogin == null && s2.auth.onboarded) {
      s2.auth.lastLogin = (/* @__PURE__ */ new Date()).toISOString();
    }
    requireDailyLogin();
    try {
      migrateLegacyDeposits();
    } catch (err) {
      console.warn("Old deposit data could not be cleaned up", err);
    }
    if (s2.preferences?.shakeFeedback) startShakeFeedback();
    if (!s2.auth.signedOut && ["sales", "admin"].includes(s2.role)) {
      try {
        autoInvoiceReminders();
      } catch (err) {
        console.warn("Reminders could not be queued", err);
      }
      autoPayDigest().catch((err) => console.warn("The money summary could not be sent", err));
      if (s2.role === "admin") {
        tigerStoreAutoLowStockEmail().catch((err) => console.warn("The low-stock email could not be sent", err));
        tigerStoreAutoMonthlyReport().catch((err) => console.warn("The monthly store report could not be sent", err));
        emailFeatureUpdate().catch((err) => console.warn("The feature update email could not be sent", err));
      }
      syncSharePayments().catch((err) => console.warn("Online payments could not be checked", err));
    }
    seedReleaseNote(s2);
    render();
    ratchetSchedule(75000 + Math.random() * 75000);
    const pullWeather = async () => {
      if (isSignedOut(get())) return;
      const wx = await refreshWeather().catch(() => null);
      if (!wx) return;
      const tag = document.activeElement && document.activeElement.tagName || "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || dialogShown()) return;
      render();
    };
    pullWeather();
    setInterval(pullWeather, 10 * 60 * 1e3);
    /* The delivery events for sent mail are fetched when a screen shows them
       (the invoice page asks), not on every open: one request less for every
       person, and the same information when it is looked at. */
    setInterval(() => {
      if (requireDailyLogin()) render();
    }, 60 * 1e3);
  }
  if (typeof renoBindPages === "function") renoBindPages();
  boot();
