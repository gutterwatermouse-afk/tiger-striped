  // files/js/account-data.js
  /* Per-account page data kept on the server. Each page keeps its fast local
     copy, then mirrors changes to GET/PUT /api/account/data so the same account
     sees its draft, map view, bid costs and assistant memory on another device.
     Signed-out browsers stay local only. A failed send keeps the local copy and
     retries quietly. */
  var ACCOUNT_DATA_MAX_ITEM = 90000;
  var accountDataState = {
    loaded: false,
    loading: null,
    email: "",
    items: {},
    pending: {},
    removed: {},
    timer: 0,
    retry: 0,
  };
  var accountDataBindings = {};
  function accountDataSignedIn() {
    try {
      const s2 = get();
      return Boolean(s2 && s2.auth && s2.auth.onboarded && !s2.auth.signedOut);
    } catch (err) {
      return false;
    }
  }
  function accountDataEmail() {
    try {
      const s2 = get() || {};
      const raw = (s2.auth && s2.auth.email) || (s2.profile && s2.profile.email) || (s2.remote && s2.remote.email) || s2.staffSession || s2.customerSession || "";
      return String(raw || "").trim().toLowerCase();
    } catch (err) {
      return "";
    }
  }
  function accountDataCopy(value) {
    try {
      return JSON.parse(JSON.stringify(value === undefined ? null : value));
    } catch (err) {
      return null;
    }
  }
  function accountDataRequest(path, method, body) {
    if (typeof request === "function") return request(path, { method, body, timeout: 15000 });
    return fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body ? { "content-type": "application/json" } : void 0,
      body: body ? JSON.stringify(body) : void 0,
    }).then(async (res) => ({ status: res.status, data: await res.json().catch(() => ({})) })).catch(() => ({ status: 0, data: { ok: false, error: "offline" } }));
  }
  function accountDataSchedule(ms) {
    if (accountDataState.timer) clearTimeout(accountDataState.timer);
    accountDataState.timer = setTimeout(() => {
      accountDataState.timer = 0;
      accountDataFlush().catch(() => null);
    }, ms === undefined ? 700 : ms);
  }
  function accountDataApply(key, value) {
    const binding = accountDataBindings[key];
    if (!binding || typeof binding.apply !== "function") return;
    try {
      binding.apply(value);
    } catch (err) {
      console.warn("Page data could not be applied", key, err);
    }
  }
  function accountDataRegister(key, opts) {
    if (!key || !opts || typeof opts.apply !== "function") return;
    accountDataBindings[key] = opts;
    if (!accountDataState.loaded) return;
    if (accountDataState.pending[key] || accountDataState.removed[key]) return;
    const item = accountDataState.items[key];
    if (item) {
      accountDataApply(key, item.value);
      return;
    }
    if (typeof opts.read === "function") {
      let local = null;
      try {
        local = opts.read();
      } catch (err) {
        local = null;
      }
      if (local !== null && local !== undefined) accountDataPut(key, local);
    }
  }
  function accountDataPut(key, value) {
    if (!key || value === undefined || !accountDataSignedIn()) return false;
    const copy = accountDataCopy(value);
    if (copy === null) return false;
    let size = 0;
    try {
      size = JSON.stringify(copy).length;
    } catch (err) {
      return false;
    }
    if (size > ACCOUNT_DATA_MAX_ITEM) return false;
    const at = new Date().toISOString();
    accountDataState.items[key] = { value: copy, at };
    accountDataState.pending[key] = { value: copy, at };
    delete accountDataState.removed[key];
    accountDataSchedule();
    return true;
  }
  function accountDataDrop(key) {
    if (!key) return false;
    delete accountDataState.items[key];
    delete accountDataState.pending[key];
    if (!accountDataSignedIn()) return false;
    accountDataState.removed[key] = true;
    accountDataSchedule(120);
    return true;
  }
  async function accountDataFlush() {
    if (accountDataState.timer) {
      clearTimeout(accountDataState.timer);
      accountDataState.timer = 0;
    }
    if (!accountDataSignedIn()) return { ok: false, offline: true };
    const items = {};
    const sent = {};
    for (const key of Object.keys(accountDataState.pending)) {
      const row = accountDataState.pending[key];
      if (!row) continue;
      items[key] = row.value;
      sent[key] = row.at;
    }
    const removed = Object.keys(accountDataState.removed);
    if (!Object.keys(items).length && !removed.length) return { ok: true, empty: true };
    const res = await accountDataRequest("/account/data", "PUT", { items, removed });
    if (res.status === 200 && res.data && res.data.ok) {
      for (const key of Object.keys(items)) {
        const was = accountDataState.pending[key];
        if (was && was.at === sent[key]) delete accountDataState.pending[key];
      }
      for (const key of removed) {
        if (accountDataState.removed[key] && !accountDataState.pending[key]) delete accountDataState.removed[key];
      }
      if (Object.keys(accountDataState.pending).length || Object.keys(accountDataState.removed).length) accountDataSchedule(300);
      return { ok: true, ...res.data };
    }
    if ([400, 401, 403, 413].includes(res.status)) {
      /* A refusal will not get better on retry: keep the local copy, drop the queue. */
      for (const key of Object.keys(items)) delete accountDataState.pending[key];
      for (const key of removed) delete accountDataState.removed[key];
      return { ok: false, status: res.status, error: (res.data && res.data.error) || "Page data was refused." };
    }
    accountDataState.retry += 1;
    accountDataSchedule(Math.min(30000, 2000 * accountDataState.retry));
    return { ok: false, status: res.status || 0, offline: true };
  }
  function accountDataLoad() {
    if (!accountDataSignedIn()) return Promise.resolve(null);
    const email = accountDataEmail();
    if (accountDataState.loaded && accountDataState.email === email) {
      if (Object.keys(accountDataState.pending).length || Object.keys(accountDataState.removed).length) accountDataSchedule(150);
      return Promise.resolve(accountDataState.items);
    }
    if (accountDataState.loading) return accountDataState.loading;
    accountDataState.loading = (async () => {
      try {
        const res = await accountDataRequest("/account/data", "GET");
        if (!(res.status === 200 && res.data && res.data.ok)) return null;
        const serverItems = {};
        const rawItems = res.data.items && typeof res.data.items === "object" && !Array.isArray(res.data.items) ? res.data.items : {};
        for (const key of Object.keys(rawItems)) {
          const row = rawItems[key];
          if (!row || typeof row !== "object" || !Object.prototype.hasOwnProperty.call(row, "value")) continue;
          serverItems[key] = { value: row.value, at: String(row.at || "") };
        }
        accountDataState.email = email;
        accountDataState.items = serverItems;
        accountDataState.loaded = true;
        /* Apply the server copy for every page already on screen, or upload the
           device's existing copy the first time this account uses that page. */
        for (const key of Object.keys(accountDataBindings)) {
          const binding = accountDataBindings[key];
          if (accountDataState.pending[key] || accountDataState.removed[key]) continue;
          if (serverItems[key]) {
            accountDataApply(key, serverItems[key].value);
          } else if (typeof binding.read === "function") {
            let local = null;
            try {
              local = binding.read();
            } catch (err) {
              local = null;
            }
            if (local !== null && local !== undefined) accountDataPut(key, local);
          }
        }
        if (Object.keys(accountDataState.pending).length || Object.keys(accountDataState.removed).length) accountDataSchedule(150);
        return serverItems;
      } catch (err) {
        return null;
      } finally {
        accountDataState.loading = null;
      }
    })();
    return accountDataState.loading;
  }
  /* Called as each page draws: when the account is signed in and its page data
     has not loaded yet (a slow sign-in, a restored session, a missed event),
     pull it now. A failed pull waits a few seconds before it tries again. */
  var accountDataRetryAt = 0;
  function accountDataTouch() {
    if (!accountDataSignedIn()) return null;
    if (accountDataState.loaded && accountDataState.email === accountDataEmail()) return null;
    if (Date.now() < accountDataRetryAt) return null;
    return accountDataLoad().then((items) => {
      if (!accountDataState.loaded) accountDataRetryAt = Date.now() + 8000;
      return items;
    }).catch(() => {
      accountDataRetryAt = Date.now() + 8000;
      return null;
    });
  }
