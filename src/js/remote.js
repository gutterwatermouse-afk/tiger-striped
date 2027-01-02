  // files/js/remote.js
  var TIMEOUT = 12e3;
  var remote = {
    available: null,
    person: null,
    application: null,
    staff: null,
    sso: null,
    checked: false
  };
  var request = async (path, { method = "GET", body, timeout = TIMEOUT } = {}) => {
    if (noServiceOn()) return { status: 0, data: { ok: false, error: "offline" } };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(`/api${path}`, {
        method,
        credentials: "same-origin",
        /* Always take the server's copy and its revision. A cached 304 leaves the
           browser without a revision to save against, and the next save is a
           needless conflict. */
        cache: "no-store",
        headers: body ? { "content-type": "application/json" } : void 0,
        body: body ? JSON.stringify(body) : void 0,
        signal: controller.signal
      });
      if (res.status === 304) return { status: 304, data: { ok: true, notModified: true } };
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    } catch {
      return { status: 0, data: { ok: false, error: "offline" } };
    } finally {
      clearTimeout(timer);
    }
  };
  var SESSION_CACHE_MS = 1e4;
  var healthAt = 0;
  var healthInFlight = null;
  var meAt = 0;
  var meCached = false;
  var meValue = null;
  var meInFlight = null;
  var clearSessionCache = () => {
    healthAt = 0;
    healthInFlight = null;
    meAt = 0;
    meCached = false;
    meValue = null;
    meInFlight = null;
  };
  async function probe() {
    if (remote.checked && Date.now() - healthAt < SESSION_CACHE_MS) return remote.available === true;
    if (healthInFlight) return healthInFlight;
    healthInFlight = request("/health").then(({ status: status2, data }) => {
      remote.available = status2 === 200 && data && data.ok === true && data.db === true;
      remote.checked = true;
      healthAt = Date.now();
      return remote.available;
    }).finally(() => {
      healthInFlight = null;
    });
    return healthInFlight;
  }
  var adopt = (data) => {
    if (data?.person) remote.person = data.person;
    if (data?.application !== void 0) remote.application = data.application;
    return data;
  };
  async function me() {
    if (remote.available === false) return null;
    if (meCached && Date.now() - meAt < SESSION_CACHE_MS) return meValue;
    if (meInFlight) return meInFlight;
    meInFlight = request("/me").then(({ status: status2, data }) => {
      let value = null;
      if (status2 === 200 && data?.ok) {
        if (data.sso) remote.sso = { enabled: Boolean(data.sso.enabled), label: String(data.sso.label || "Company account") };
        if (data.staff) {
          remote.staff = data.staff;
          value = { staff: data.staff };
        } else if (data.signedIn) {
          adopt(data);
          /* The office's check of the day's storage limit travels with this answer. */
          value = { person: data.person, application: data.application, usageWarn: data.usageWarn || null, twoFactorRequired: Boolean(data.twoFactorRequired) };
        }
      }
      meCached = true;
      meValue = value;
      meAt = Date.now();
      return value;
    }).finally(() => {
      meInFlight = null;
    });
    return meInFlight;
  }
  async function publicMainPartners() {
    const { status: status2, data } = await request("/public/main-partners");
    return status2 === 200 && data?.ok ? data : null;
  }
  async function publicShowcase() {
    const { status: status2, data } = await request("/public/showcase");
    return status2 === 200 && data?.ok ? data : null;
  }
  async function apply(payload) {
    const { status: status2, data } = await request("/apply", { method: "POST", body: payload });
    if (status2 === 200 || status2 === 201) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "Could not save the application." };
  }
  async function signup(payload) {
    const { status: status2, data } = await request("/signup", { method: "POST", body: payload });
    if (status2 === 200 || status2 === 201) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "Could not create the account." };
  }
  /* A busy door. When several people press Sign in in the same second the host
     can answer "Site unavailable" (502/503) or nothing at all, and the account
     has not been touched yet. Nothing is lost by knocking again, so the office
     waits a few seconds, tells the person it is trying, and knocks up to three
     times before it gives up. */
  const SIGNIN_BUSY_WAITS = [2500, 6000];
  const signinBusy = (status2) => status2 === 0 || status2 === 502 || status2 === 503 || status2 === 504;
  async function login(email, password, code = "", kind = "") {
    let answer = null;
    for (let attempt = 0; attempt <= SIGNIN_BUSY_WAITS.length; attempt += 1) {
      /* tb910: a slow office can take longer than 12 seconds to check a sign-in;
         wait up to a minute before treating it as busy. */
      answer = await request("/login", { method: "POST", body: { email, password, code, ...(kind ? { kind } : {}) }, timeout: 6e4 });
      if (answer.status === 200 && answer.data?.ok) {
        clearSessionCache();
        adopt(answer.data);
        return { ok: true, ...answer.data };
      }
      if (!signinBusy(answer.status) || attempt === SIGNIN_BUSY_WAITS.length) break;
      if (typeof toast === "function") {
        toast("The office is busy", `The office is busy, trying again. Try ${attempt + 2} of ${SIGNIN_BUSY_WAITS.length + 1}.`, "info");
      }
      await new Promise((done) => setTimeout(done, SIGNIN_BUSY_WAITS[attempt]));
    }
    const { status: status2, data } = answer || { status: 0, data: null };
    const busy = signinBusy(status2);
    return {
      ok: false,
      status: status2,
      busy,
      error: busy
        ? "The office is busy right now and did not answer. Wait a moment, then press Sign in again."
        : data?.error || "Could not sign in."
    };
  }
  /* The second step of a sign-in for an account with two-factor on. */
  async function twoFactorLogin(pending, code) {
    const { status: status2, data } = await request("/login/2fa", { method: "POST", body: { pending, code }, timeout: 6e4 });
    if (status2 === 200 && data?.ok) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "That code did not work.", twoFactor: Boolean(data?.twoFactor) };
  }
  async function startTwoFactor() {
    const { status: status2, data } = await request("/2fa/start", { method: "POST", body: {} });
    return status2 === 200 && data?.ok
      ? { ok: true, secret: data.secret, url: data.url }
      : { ok: false, error: data?.error || "Two-factor could not be started." };
  }
  async function confirmTwoFactor(code) {
    const { status: status2, data } = await request("/2fa/confirm", { method: "POST", body: { code } });
    return status2 === 200 && data?.ok
      ? { ok: true, codes: data.codes || [] }
      : { ok: false, error: data?.error || "That code did not work." };
  }
  async function offTwoFactor(password) {
    const { status: status2, data } = await request("/2fa/off", { method: "POST", body: { password } });
    return status2 === 200 && data?.ok ? { ok: true } : { ok: false, error: data?.error || "Two-factor was not turned off." };
  }
  /* Quiet renewal: a browser in use keeps its session without a new password. */
  async function renewSession() {
    const { status: status2 } = await request("/session/renew", { method: "POST", body: {} });
    return status2 === 200;
  }
  /* The owner account is created or replaced with the site's private setup
     token; the server decides and returns the administrator session. */
  async function setupOwner({ name, email, password, code }) {
    const { status: status2, data } = await request("/owner/setup", { method: "POST", body: { name, email, password, code } });
    if (status2 === 200 && data?.ok) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "The owner account could not be set up." };
  }
  async function resetPassword(email, newPassword, code) {
    const { status: status2, data } = await request("/password/reset", { method: "POST", body: { email, newPassword, code } });
    if (status2 === 200 && data?.ok) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "Could not reset the password." };
  }
  async function removeStaffSignIn(email) {
    const { status: status2, data } = await request("/team/remove", { method: "POST", body: { email } });
    if (status2 === 200 && data?.ok) return { ok: true, removed: Boolean(data.removed), sessions: Number(data.sessions) || 0 };
    return { ok: false, status: status2, error: data?.error || "The server could not remove this sign-in." };
  }
  /* Administrator access for an existing sign-in: "admin" promotes, and
     "sales", "contractor" or "worker" restores ordinary staff access. */
  async function setStaffAdmin(email, role) {
    const { status: status2, data } = await request("/team/admin", { method: "POST", body: { email, role } });
    if (status2 === 200 && data?.ok) return { ok: true, person: data.person };
    return { ok: false, status: status2, error: data?.error || "The server could not change administrator access." };
  }
  /* A one-time code for changing a password, sent to the email on the account. */
  async function sendCode(email, channel, phone) {
    const { status: status2, data } = await request("/auth/code", { method: "POST", body: { email, channel, phone } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The code could not be sent." };
  }
  async function changePassword(currentPassword, newPassword, code) {
    const { status: status2, data } = await request("/password", { method: "POST", body: { currentPassword, newPassword, code } });
    if (status2 === 200 && data?.ok) {
      clearSessionCache();
      adopt(data);
      return { ok: true, ...data };
    }
    return { ok: false, status: status2, error: data?.error || "Could not change the password." };
  }
  async function logout() {
    await request("/logout", { method: "POST" });
    clearSessionCache();
    remote.person = null;
    remote.application = null;
    remote.staff = null;
  }
  /* The office keeps the staff password too, hashed on the server, so the person
     can sign in on any device and the office checks the password. */
  /* A partner boss creates the worker portal account for each hire. The office
     stores the worker role and the boss's partner id, so the worker lands in
     the Worker portal on any device. */
  async function setWorkerSignIn(email, password, extra = {}) {
    const { status: status2, data } = await request("/team/worker", {
      method: "POST",
      body: { email, password, name: extra.name || "", crew: extra.crew || "", partnerId: extra.partnerId || "" }
    });
    if (status2 === 200 && data?.ok) return { ok: true, person: data.person };
    return { ok: false, status: status2, error: data?.error || "The office did not accept the worker sign-in." };
  }
  async function setStaffPassword(email, password, extra = {}) {
    /* The person is saved to the office just before this call, and the save may
       still be on its way. A "not on the staff list" answer is tried again a
       moment later, so a new seat is not left without a password. */
    let last = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { status: status2, data } = await request("/team/password", { method: "POST", body: { email, password, ...(extra.name ? { name: extra.name } : {}), ...(extra.role ? { role: extra.role } : {}) } });
      if (status2 === 200 && data?.ok) return { ok: true };
      last = { ok: false, status: status2, error: data?.error || "The office did not take the password." };
      if (status2 !== 404) return last;
      await new Promise((done) => setTimeout(done, 700));
    }
    return last;
  }
  /* Single sign-on through the office's company provider. */
  async function ssoConfigGet() {
    const { status: status2, data } = await request("/sso/config");
    if (status2 === 200 && data?.ok) return { ok: true, enabled: Boolean(data.enabled), label: data.label || "Company account", issuer: data.issuer || "", clientId: data.clientId || "", domains: Array.isArray(data.domains) ? data.domains : [], hasSecret: Boolean(data.hasSecret), sealed: Boolean(data.sealed), redirectUri: data.redirectUri || "", at: data.at || "", by: data.by || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function ssoConfigSet(rule) {
    const { status: status2, data } = await request("/sso/config", { method: "POST", body: rule || {} });
    if (status2 === 200 && data?.ok) return { ok: true, enabled: Boolean(data.enabled), label: data.label || "Company account", issuer: data.issuer || "", clientId: data.clientId || "", domains: Array.isArray(data.domains) ? data.domains : [], hasSecret: Boolean(data.hasSecret), sealed: Boolean(data.sealed), redirectUri: data.redirectUri || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  /* Automatic user setup from a company directory (SCIM 2.0). */
  async function scimConfigGet() {
    const { status: status2, data } = await request("/scim/config");
    if (status2 === 200 && data?.ok) return { ok: true, enabled: Boolean(data.enabled), defaultRole: data.defaultRole || "worker", baseUrl: data.baseUrl || "", hasToken: Boolean(data.hasToken), tokenTail: data.tokenTail || "", tokenAt: data.tokenAt || "", lastSeenAt: data.lastSeenAt || "", lastAction: data.lastAction || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function scimConfigSet(rule) {
    const { status: status2, data } = await request("/scim/config", { method: "POST", body: rule || {} });
    if (status2 === 200 && data?.ok) return { ok: true, enabled: Boolean(data.enabled), defaultRole: data.defaultRole || "worker", baseUrl: data.baseUrl || "", hasToken: Boolean(data.hasToken), tokenTail: data.tokenTail || "", tokenAt: data.tokenAt || "", lastSeenAt: data.lastSeenAt || "", lastAction: data.lastAction || "", ...(data.token ? { token: data.token } : {}) };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  /* The office security rule: two-factor for everyone, session length and the
     device limit for each person. */
  async function securityGet() {
    const { status: status2, data } = await request("/security");
    if (status2 === 200 && data?.ok) return { ok: true, requireTwoFactor: Boolean(data.requireTwoFactor), sessionHours: Number(data.sessionHours) || 12, maxDevices: Number(data.maxDevices) || 5, adminAllowlist: Array.isArray(data.adminAllowlist) ? data.adminAllowlist : [], yourIp: data.yourIp || "", at: data.at || "", by: data.by || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function securitySet(rule) {
    const body = rule && typeof rule === "object" ? rule : { requireTwoFactor: Boolean(rule) };
    const { status: status2, data } = await request("/security", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, requireTwoFactor: Boolean(data.requireTwoFactor), sessionHours: Number(data.sessionHours) || 12, maxDevices: Number(data.maxDevices) || 5, adminAllowlist: Array.isArray(data.adminAllowlist) ? data.adminAllowlist : [], yourIp: data.yourIp || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  /* How long the office keeps each kind of record, and a run of the rules now. */
  async function retentionGet() {
    const { status: status2, data } = await request("/retention");
    if (status2 === 200 && data?.ok) return { ok: true, days: data.days || {}, types: Array.isArray(data.types) ? data.types : [], counts: data.counts || {}, expired: data.expired || {}, totalNow: Number(data.totalNow) || 0, lastRunAt: data.lastRunAt || "", lastRun: data.lastRun || null, updatedAt: data.updatedAt || "", updatedBy: data.updatedBy || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function retentionSet(rules) {
    const { status: status2, data } = await request("/retention", { method: "POST", body: { rules: rules && typeof rules === "object" ? rules : {} } });
    if (status2 === 200 && data?.ok) return { ok: true, days: data.days || {} };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function retentionRun() {
    const { status: status2, data } = await request("/retention/run", { method: "POST", body: {} });
    if (status2 === 200 && data?.ok) return { ok: true, ran: Boolean(data.ran), total: Number(data.total) || 0, counts: data.counts || {}, at: data.at || "" };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  /* Everyone who can sign in, as the office holds them: the only place that
     knows who has a password and who turned two-factor on. */
  async function accessReviewList() {
    const { status: status2, data } = await request("/access/review");
    if (status2 === 200 && data?.ok) {
      /* Whether the two-factor keys on this office are sealed. The owner sees it
         on the review screen, so the security page does not have to guess. */
      remote.accessReviewSealed = Boolean(data.sealed);
      remote.accessReviewTotals = data.totals && typeof data.totals === "object" ? data.totals : null;
      return data.people || [];
    }
    return null;
  }
  /* The erasure desk works from the office list, not from the copy on one
     device: a customer added on another machine has to be on it. */
  async function eraseList() {
    const { status: status2, data } = await request("/erase/list");
    if (status2 === 200 && data?.ok) return data.customers || [];
    return null;
  }
  /* A deletion request, before anything is erased: every record held about the
     customer, with what will go and what will stay. */
  async function erasePreview(email) {
    const { status: status2, data } = await request("/erase/preview", { method: "POST", body: { email } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The office did not answer." };
  }
  /* Per-record undo: the recent changed records and undoing one. */
  async function undoRecent() {
    const { status: status2, data } = await request("/undo/recent");
    if (status2 === 200 && data?.ok) return { ok: true, entries: data.entries || [] };
    return { ok: false, status: status2, error: data?.error || "Could not read the undo list." };
  }
  async function undoRun(key) {
    const { status: status2, data } = await request("/undo/run", { method: "POST", body: { key } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The change could not be undone." };
  }
  /* Backups: the last restore drill and a new drill. */
  async function backupDrillGet() {
    const { status: status2, data } = await request("/backups/drill");
    if (status2 === 200 && data?.ok) return { ok: true, drill: data.drill || null };
    return { ok: false, status: status2, error: data?.error || "Could not read the last restore drill." };
  }
  async function backupDrillRun() {
    const { status: status2, data } = await request("/backups/drill", { method: "POST" });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The restore drill did not finish.", drill: data?.drill || null };
  }
  /* Off-site backup: its status, one copy now, or restoring the newest copy. */
  async function backupOffsiteGet() {
    const { status: status2, data } = await request("/backups/offsite");
    if (status2 === 200 && data?.ok) return { ok: true, offsite: data.offsite || null };
    return { ok: false, status: status2, offsite: data?.offsite || null, error: data?.error || "Could not read the off-site backup status." };
  }
  async function backupOffsiteRun() {
    const { status: status2, data } = await request("/backups/offsite", { method: "POST", body: {} });
    if (status2 === 200 && data?.ok) return { ok: true, offsite: data.offsite || null };
    return { ok: false, status: status2, offsite: data?.offsite || null, error: data?.error || "The off-site copy did not finish." };
  }
  async function backupOffsiteRestore() {
    const { status: status2, data } = await request("/backups/offsite/restore", { method: "POST", body: {} });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The off-site copy could not be restored." };
  }
  /* Bulk import: the dry run plans both files without writing, and the import
     sends the same files with the dry-run token. Large files get two minutes. */
  async function bulkImportPreview(customersCsv, jobsCsv) {
    const { status: status2, data } = await request("/bulk-import/preview", {
      method: "POST",
      body: { customersCsv: String(customersCsv || ""), jobsCsv: String(jobsCsv || "") },
      timeout: 12e4,
    });
    if (status2 === 200 && data?.ok) return { ok: true, preview: data.preview || null };
    return { ok: false, status: status2, error: data?.error || "The dry run could not be read." };
  }
  async function bulkImportCommit(customersCsv, jobsCsv, token) {
    const { status: status2, data } = await request("/bulk-import/commit", {
      method: "POST",
      body: { customersCsv: String(customersCsv || ""), jobsCsv: String(jobsCsv || ""), token: String(token || "") },
      timeout: 12e4,
    });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "The import did not finish." };
  }
  /* API keys and webhooks, for the owner only. */
  async function apiKeysGet() {
    const { status: status2, data } = await request("/api-keys");
    if (status2 === 200 && data?.ok) return { ok: true, keys: data.keys || [] };
    return { ok: false, status: status2, error: data?.error || "Could not read the API keys." };
  }
  async function apiKeyCreate(name) {
    const { status: status2, data } = await request("/api-keys", { method: "POST", body: { name: String(name || "") } });
    if (status2 === 200 || status2 === 201) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not create the API key." };
  }
  async function apiKeyRevoke(id) {
    const { status: status2, data } = await request("/api-keys/revoke", { method: "POST", body: { id: String(id || "") } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not revoke the API key." };
  }
  async function webhooksGet() {
    const { status: status2, data } = await request("/webhooks");
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not read the webhooks." };
  }
  async function webhookSave(event, url, rotate) {
    const { status: status2, data } = await request("/webhooks", {
      method: "POST",
      body: { event: String(event || ""), url: String(url || ""), rotate: rotate === true },
    });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the webhook." };
  }
  /* Custom fields for jobs and customers: read the definitions, save one as an
     administrator, retire or restore it. */
  async function customFieldsGet() {
    const { status: status2, data } = await request("/custom-fields");
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not read the custom fields." };
  }
  async function customFieldSave(input) {
    const { status: status2, data } = await request("/custom-fields", { method: "POST", body: input || {} });
    if (status2 === 200 || status2 === 201) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the custom field." };
  }
  async function customFieldRetire(id) {
    const { status: status2, data } = await request("/custom-fields", { method: "POST", body: { action: "retire", id: String(id || "") } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not retire the custom field." };
  }
  async function customFieldRestore(id) {
    const { status: status2, data } = await request("/custom-fields", { method: "POST", body: { action: "restore", id: String(id || "") } });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not restore the custom field." };
  }
  /* Invoice approvals: read the rule and the requests; an administrator sets
     the rule and approves or rejects an invoice waiting for a yes. */
  async function approvalsGet() {
    const { status: status2, data } = await request("/approvals");
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not read the invoice approvals." };
  }
  async function approvalRuleSave(input) {
    const { status: status2, data } = await request("/approvals", {
      method: "POST",
      body: { action: "rule", enabled: input?.enabled === true, threshold: Number(input?.threshold) },
    });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the approval rule." };
  }
  async function approvalDecide(action, id, note) {
    const { status: status2, data } = await request("/approvals", {
      method: "POST",
      body: { action: String(action || "approve"), id: String(id || ""), note: String(note || "") },
    });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save that approval decision." };
  }
  /* The error list and its weekly summary, for the owner: what broke on a
     device, counted, and how the last seven days compare with the week before. */
  async function errorList() {
    const { status: status2, data } = await request("/errors");
    if (status2 === 200 && data?.ok) return { errors: data.errors || [], summary: data.summary || null };
    return null;
  }
  /* Record a vendor list review as an administrator. The office returns the
     refreshed list so the public page shows the new date and status at once. */
  async function vendorReviewSave(id, status, note) {
    const { status: status2, data } = await request("/vendors/review", {
      method: "POST",
      body: { id: String(id || ""), status: String(status || ""), note: String(note || "") },
    });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the vendor review." };
  }
  /* Record a dependency check as an administrator. The office returns the
     refreshed watch data so the public page shows the new check at once. */
  async function dependencyCheckSave(counts, note) {
    const body = {
      critical: counts && counts.critical,
      high: counts && counts.high,
      moderate: counts && counts.moderate,
      low: counts && counts.low,
      note: String(note || ""),
    };
    const { status: status2, data } = await request("/dependencies/check", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the dependency check." };
  }
  /* Sign the yearly PCI answer as an administrator. The office returns the
     refreshed answer so the public page shows the sign-off at once. */
  async function pciSignSave(year, signedBy, letterRef, confirmed) {
    const body = {
      year,
      signedBy: String(signedBy || ""),
      letterRef: String(letterRef || ""),
      confirmed: confirmed === true,
    };
    const { status: status2, data } = await request("/pci/sign", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the PCI sign-off." };
  }
  /* Sign the yearly review of the GDPR and PIPEDA pack as an administrator.
     The office returns the refreshed pack so the public page shows it at once. */
  async function gdprSignSave(year, signedBy, lawyerNote, confirmed) {
    const body = {
      year,
      signedBy: String(signedBy || ""),
      lawyerNote: String(lawyerNote || ""),
      confirmed: confirmed === true,
    };
    const { status: status2, data } = await request("/gdpr/sign", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the pack review." };
  }
  /* Sign one written policy as an administrator. The office returns the
     refreshed policy list so the page shows the signature at once. */
  async function policySignSave(policyId, year, signedBy, note, confirmed) {
    const body = {
      policyId: String(policyId || ""),
      year,
      signedBy: String(signedBy || ""),
      note: String(note || ""),
      confirmed: confirmed === true,
    };
    const { status: status2, data } = await request("/policies/sign", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the policy signature." };
  }
  /* Record the HIPAA decision as an administrator. */
  async function hipaaRecordSave(decision, signedBy, note, confirmed) {
    const body = {
      decision: String(decision || "no"),
      signedBy: String(signedBy || ""),
      note: String(note || ""),
      confirmed: confirmed === true,
    };
    const { status: status2, data } = await request("/policies/hipaa", { method: "POST", body });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not save the HIPAA decision." };
  }
  /* The office checks itself: save, backup, trail, faults, sign-ins, space. */
  async function monitorRead() {
    const { status: status2, data } = await request("/monitor");
    if (status2 === 200 && data?.ok) return data;
    return null;
  }
  /* The public status page: three checks and one line from the owner. */
  async function statusRead() {
    const { status: status2, data } = await request("/status");
    if (status2 === 200 && data?.ok) return data;
    return null;
  }
  async function statusSet(note) {
    const { status: status2, data } = await request("/status", { method: "POST", body: { note: String(note || "") } });
    if (status2 === 200 && data?.ok) return { ok: true, state: data.state };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  /* The incident plan: the names and the one promise. */
  async function incidentRead() {
    const { status: status2, data } = await request("/incident");
    if (status2 === 200 && data?.ok) return data.plan || {};
    return null;
  }
  async function incidentSave(plan) {
    const { status: status2, data } = await request("/incident", { method: "POST", body: plan });
    if (status2 === 200 && data?.ok) return { ok: true };
    return { ok: false, error: data?.error || "The office did not answer." };
  }
  async function staffApplications() {
    const { status: status2, data } = await request("/applications");
    if (status2 === 200 && data?.ok) return data.applications || [];
    return null;
  }
  async function hire(id) {
    const { status: status2, data } = await request(`/applications/${encodeURIComponent(id)}/hire`, { method: "POST" });
    if (status2 === 200 && data?.ok) return { ok: true, ...data };
    return { ok: false, status: status2, error: data?.error || "Could not hire on the server." };
  }
  async function stateGet() {
    const { status: status2, data } = await request("/state");
    if (status2 === 304) return { ok: true, notModified: true };
    if (status2 !== 200 || !data?.ok) return { ok: false, status: status2, error: data?.error || "Could not load the workspace." };
    return { ok: true, ...data };
  }
  async function statePut(workspace, baseRev, { partial = false, removed = [], holding = [], changedRows = null } = {}) {
    const body = { data: workspace };
    if (partial) body.partial = true;
    if (Array.isArray(removed) && removed.length) body.removed = removed;
    /* The rows this device edited and the rows it removed, list by list. The
       office writes these and leaves every other row of those lists alone, so a
       list this device holds one page of is never read whole to be saved. */
    if (changedRows && typeof changedRows === "object" && Object.keys(changedRows).length) body.changedRows = changedRows;
    /* The lists this device holds only a page of, so the server leaves the rows
       it never read alone. */
    if (Array.isArray(holding) && holding.length) body.holding = holding;
    if (Number.isFinite(Number(baseRev))) body.baseRev = Number(baseRev);
    const { status: status2, data } = await request("/state", { method: "PUT", body });
    if (status2 !== 200 || !data?.ok) {
      return {
        ok: false,
        status: status2,
        data: data?.data,
        rev: data?.rev,
        updatedBy: data?.updatedBy,
        error: data?.error || "Could not save the workspace."
      };
    }
    return { ok: true, ...data };
  }

