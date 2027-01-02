  // files/js/notifications.js
  var FLAG = "tsf-notifications";
  var SEEN = "tsf-notify-seen";
  var ALERT_SEEN = "tsf-notify-alert-seen";
  var REMIND = "tsf-notify-reminded";
  var supported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
  var enabled = () => supported() && Notification.permission === "granted" && localStorage.getItem(FLAG) !== "off";
  /* The three kinds of push the app ever sends. Each person picks which of them
     may reach the phone in Quick actions; everything is on until one is turned
     off, and the choice rides with the account like the other settings. */
  var PUSH_KINDS = ["messages", "updates", "appointments"];
  var pushOn = (kind) => {
    if (!PUSH_KINDS.includes(kind)) return true;
    let prefs = null;
    try {
      prefs = get().preferences;
    } catch (err) {
      return true;
    }
    const chosen = prefs && prefs.notify && typeof prefs.notify === "object" ? prefs.notify[kind] : void 0;
    return chosen !== false;
  };
  var readSeen = () => {
    try {
      return JSON.parse(localStorage.getItem(SEEN) || "{}") || {};
    } catch {
      return {};
    }
  };
  var notifyPushSeen = (key, value) => {
    if (typeof accountDataPut !== "function") return;
    if (typeof accountDataState !== "object" || !accountDataState.loaded) return;
    accountDataPut(key, value);
  };
  var writeSeen = (seen) => {
    try {
      const latest = Object.entries(seen || {}).slice(-400);
      const kept = Object.fromEntries(latest);
      localStorage.setItem(SEEN, JSON.stringify(kept));
      notifyPushSeen("notify.seen", kept);
    } catch {
    }
  };
  var readAlertSeen = () => {
    try {
      return JSON.parse(localStorage.getItem(ALERT_SEEN) || "{}") || {};
    } catch {
      return {};
    }
  };
  var writeAlertSeen = (seen) => {
    try {
      /* Keep only the latest ids so the little map cannot grow forever. */
      const latest = Object.entries(seen).slice(-400);
      const kept = Object.fromEntries(latest);
      localStorage.setItem(ALERT_SEEN, JSON.stringify(kept));
      notifyPushSeen("notify.alerts", kept);
    } catch {
    }
  };
  async function show(title, options2 = {}) {
    if (!enabled()) return false;
    const body = String(options2.body || "").trim();
    const payload = {
      body,
      icon: "./icons/logo-192.png?v=logo1",
      badge: "./icons/logo-192.png?v=logo1",
      tag: options2.tag || "tsf-notification",
      renotify: Boolean(options2.tag),
      data: { url: options2.url || "./" }
    };
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, payload);
        return true;
      }
    } catch {
    }
    try {
      new Notification(title, payload);
      return true;
    } catch {
      return false;
    }
  }
  async function enable() {
    if (!supported()) return { ok: false, reason: "unsupported" };
    const result = await Notification.requestPermission();
    if (result === "granted") {
      localStorage.setItem(FLAG, "on");
      return { ok: true };
    }
    return { ok: false, reason: result };
  }
  function disable() {
    try {
      localStorage.setItem(FLAG, "off");
    } catch {
    }
  }
  function test() {
    return show("Notifications are on", {
      body: "Messages, quote requests, job updates and tomorrow\u2019s appointments that need you will appear here \u2014 never the page you are already on.",
      tag: "tsf-welcome",
      url: "#/messenger"
    });
  }
  function scanMessages() {
    const role = get().role;
    if (!["admin", "sales", "contractor"].includes(role)) return;
    let rows = [];
    try {
      rows = threadsForCurrent();
    } catch {
      return;
    }
    const seen = readSeen();
    const firstRun = !localStorage.getItem(SEEN);
    const next = { ...seen };
    rows.forEach((thread) => {
      const last = thread.last;
      if (!last) return;
      const previous = seen[thread.id];
      const incoming = role === "admin" ? last.from === "party" : last.from === "admin";
      if (!firstRun && previous && previous !== last.id && incoming && enabled() && pushOn("messages")) {
        const who = role === "admin" ? thread.partyName || last.author || "Field" : "Tiger Striped office";
        show(`New message from ${who}`, {
          body: last.body.length > 180 ? `${last.body.slice(0, 177)}\u2026` : last.body,
          tag: `msg-${thread.id}`,
          url: `#/messenger/${thread.id}`
        });
      }
      next[thread.id] = last.id;
    });
    writeSeen(next);
  }
  /* A notification should never repeat what the person is already looking at.
     If the alert points at the open job, quote desk or page in front of them,
     the in-app notification centre already shows it and the phone stays quiet. */
  function sameAlertContext(alert) {
    if (typeof document === "undefined" || document.visibilityState === "hidden") return false;
    const here = String((typeof location !== "undefined" && location.hash) || "").replace(/^#\/?/, "").split("?")[0];
    const link = String(alert.link || "").replace(/^#\/?/, "").split("?")[0];
    if (!here || !link) return false;
    if (here === link) return true;
    if (here.startsWith(`${link}/`) || link.startsWith(`${here}/`)) return true;
    const job = /^job\/([^/]+)/.exec(here)?.[1] || /^job\/([^/]+)/.exec(link)?.[1];
    return Boolean(job && here.includes(`job/${job}`) && link.includes(`job/${job}`));
  }

  /* The context line is the bit that makes a phone notification useful when
     the person is away from the app: where the thing is, not just what happened. */
  function alertContext(alert) {
    const link = String(alert.link || "");
    const job = /job\/([^/?#]+)/.exec(link)?.[1] || "";
    if (job) return `Job ${job}`;
    if (/quotes/.test(link)) return "Quote desk";
    if (/interview|contractor-applications/.test(link)) return "Hiring";
    if (/accounting|subscriptions|money/.test(link)) return "Money";
    if (/support/.test(link)) return "Support";
    if (/team/.test(link)) return "People & access";
    if (/crew/.test(link)) return "Crew";
    return "Tiger Striped";
  }

  /* New alerts arrive from the server, the simulator and the office. Only the
     ones this person can actually see are pushed, and only once. The first
     scan after install marks the existing bell as history, not a burst of
     notifications for things that happened before the phone was set up. */
  /* Once the 30-day deficiency window has passed on a released crew payment, the
     administrator gets one bell notice to pay the holdback from Partner money. */
  function scanHoldbacksDue() {
    try {
      const s2 = get();
      if (!s2 || s2.role !== "admin") return false;
      const jobs = (s2.roofing && s2.roofing.workOrders) || [];
      let changed = false;
      jobs.forEach((w) => {
        if (!w || !w.contractorPaidAt || w.contractorHoldbackReleasedAt || w.holdbackDueAlertedAt) return;
        const amount = Math.round((Number(w.contractorHoldback) || 0) * 100) / 100;
        if (!(amount > 0)) return;
        const due = typeof crewHoldbackReleaseDate === "function" ? crewHoldbackReleaseDate(w) : "";
        if (!due || todayISO() < due) return;
        const c = typeof contractorById === "function" && w.auction?.winnerId ? contractorById(w.auction.winnerId) : null;
        const who = c ? c.company || c.name : "the partner";
        w.holdbackDueAlertedAt = (/* @__PURE__ */ new Date()).toISOString();
        addAlert({ tone: "warn", title: "Holdback due", body: `${money(amount)} holdback for ${who} on ${w.id} - ${w.address} is past the 30-day window. Pay it in Partner money.`, icon: "send", link: "#/partner-money", roles: ["admin"] });
        changed = true;
      });
      if (changed) save();
      return changed;
    } catch (err) {
      return false;
    }
  }
  function scanAlerts() {
    scanHoldbacksDue();
    if (!enabled()) return false;
    let list = [];
    try {
      list = typeof visibleAlerts === "function" ? visibleAlerts(get()) : [];
    } catch {
      return false;
    }
    const seen = readAlertSeen();
    const firstRun = !localStorage.getItem(ALERT_SEEN);
    const next = { ...seen };
    list.forEach((alert) => {
      if (alert && alert.id) next[alert.id] = 1;
    });
    /* Mark the first scan even when the bell is empty: otherwise the first
       alert after turning notifications on would be treated as old history. */
    writeAlertSeen(next);
    if (firstRun || !list.length) return false;
    const fresh = list.filter((alert) => alert && alert.id && !alert.read && !seen[alert.id]);
    if (!fresh.length) return false;
    const candidates = fresh.filter((alert) => !sameAlertContext(alert));
    if (!candidates.length) return false;
    if (!pushOn("updates")) return false;
    const first = candidates[0];
    const more = candidates.length - 1;
    const where = alertContext(first);
    const body = String(first.body || "").trim();
    const context = body && !new RegExp(where.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(body)
      ? `${body}${body.endsWith(".") ? "" : "."} ${where}.`
      : body;
    return show(
      more ? `${first.title || "New update"} +${more} more` : first.title || "New update",
      {
        body: `${context || "Open Tiger Striped to see what needs you."}${more ? ` ${more} more waiting in the bell.` : ""}`,
        tag: more ? "tsf-alerts" : `tsf-alert-${first.id || "new"}`,
        url: first.link || "#/inbox"
      }
    );
  }
  function notifyTomorrowAppointments({ force = false } = {}) {
    if (!enabled()) return false;
    if (!pushOn("appointments")) return false;
    if (get().role !== "sales") return false;
    const associate = mySalesAssociate();
    if (!associate) return false;
    const list2 = tomorrowAppointments(associate.id);
    if (!list2.length) return false;
    const key = `${REMIND}-${todayISO()}`;
    if (!force && localStorage.getItem(key) === "1") return false;
    const lines = list2.slice(0, 3).map((a) => `${a.time || "TBC"} \xB7 ${a.contact}`);
    if (list2.length > 3) lines.push(`+${list2.length - 3} more`);
    return show(list2.length === 1 ? "Appointment tomorrow" : `${list2.length} appointments tomorrow`, {
      body: lines.join("\n"),
      tag: "tsf-tomorrow",
      url: "#/sales-den"
    }).then((shown) => {
      if (shown) {
        try {
          localStorage.setItem(key, "1");
        } catch {
        }
      }
      return shown;
    });
  }
  /* Which messages and alerts this account already saw follows it to another
     device, so a fresh phone starts quiet instead of announcing old history. */
  var readNotifyMap = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) && Object.keys(parsed).length ? parsed : null;
    } catch (err) {
      return null;
    }
  };
  var applyNotifyMap = (key, value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* in-memory still works */ }
  };
  if (typeof accountDataRegister === "function") {
    accountDataRegister("notify.seen", {
      apply: (value) => applyNotifyMap(SEEN, value),
      read: () => readNotifyMap(SEEN),
    });
    accountDataRegister("notify.alerts", {
      apply: (value) => applyNotifyMap(ALERT_SEEN, value),
      read: () => readNotifyMap(ALERT_SEEN),
    });
  }

