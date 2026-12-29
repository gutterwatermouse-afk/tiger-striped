  // files/js/credentials.js
  var STORE_KEY = "tsf-local-credentials-v1";
  var ITERATIONS = 6e5;
  /* A copy of a password on a phone is a risk: a stolen phone can be attacked
     until the password gives way. The copy is therefore a short pass, not a
     record: it works for seven days and only a sign-in with the office renews
     it. A password the office sets is never written to the device at all. */
  var OFFLINE_DAYS = 7;
  var OFFLINE_MS = OFFLINE_DAYS * 24 * 60 * 60 * 1e3;
  var encoder = new TextEncoder();
  var toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
  var fromHex = (hex) => {
    const clean8 = String(hex || "");
    if (!/^[0-9a-f]+$/i.test(clean8) || clean8.length % 2) return new Uint8Array();
    return new Uint8Array(clean8.match(/.{2}/g).map((h) => parseInt(h, 16)));
  };
  var normalEmail = (email) => String(email || "").trim().toLowerCase();
  var loadVault = () => {
    try {
      const raw2 = localStorage.getItem(STORE_KEY);
      const parsed = raw2 ? JSON.parse(raw2) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };
  var saveVault = (vault) => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(vault));
      return true;
    } catch {
      return false;
    }
  };
  var derive = async (password, saltHex, iterations) => {
    const salt = fromHex(saltHex);
    const key = await crypto.subtle.importKey("raw", encoder.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      key,
      256
    );
    return toHex(bits);
  };
  var sameHash = (a, b) => {
    if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
    let out = 0;
    for (let i = 0; i < a.length; i += 1) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
  };
  var COMMON = /* @__PURE__ */ new Set([
    "123456789012",
    "password1234",
    "qwerty123456",
    "letmein12345",
    "iloveyou1234",
    "admin1234567",
    "welcome12345",
    "tigerstriped",
    "tiger2026",
    "roofing2026",
    "passwordpassword"
  ]);
  var passwordProblem = (password, { email = "", name = "" } = {}) => {
    const pw = String(password || "");
    if (pw.length < 12) return "Use at least 12 characters.";
    if (pw.length > 128) return "Keep the password under 128 characters.";
    if (!/[a-z]/i.test(pw) || !/[0-9]/.test(pw)) return "Use letters and at least one number.";
    const lower3 = pw.toLowerCase();
    const emailName = normalEmail(email).split("@")[0];
    const firstName3 = String(name || "").trim().toLowerCase().split(/\s+/)[0];
    if (emailName.length >= 3 && lower3 === emailName) return "Do not use your email name as the password.";
    if (firstName3.length >= 3 && lower3 === firstName3) return "Do not use your first name as the password.";
    if (COMMON.has(lower3)) return "Choose a less common password.";
    return "";
  };
  var hasLocalPassword = (email) => Boolean(loadVault()[normalEmail(email)]);
  async function rememberPassword(email, password, options = {}) {
    const key = normalEmail(email);
    if (!key || !password) return false;
    /* The office set this password, so the office holds it. Nothing is written to
       the device: the person's own first sign-in writes the seven-day pass. */
    if (options && options.keep === false) {
      const vault0 = loadVault();
      if (vault0[key]) {
        delete vault0[key];
        saveVault(vault0);
      }
      /* The office is given the password before the screen says the seat is made,
         so the person can sign in the moment the message appears. */
      if (typeof setStaffPassword === "function" && typeof get === "function" && get()?.role === "admin") {
        await setStaffPassword(key, password, { name: options.name || "", role: options.role || "" }).catch(() => null);
      }
      return true;
    }
    try {
      const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash5 = await derive(password, salt, ITERATIONS);
      const vault = loadVault();
      vault[key] = { hash: hash5, salt, iterations: ITERATIONS, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      const kept = saveVault(vault);
      /* The office keeps the password too, hashed on the server, so the person can
         sign in on any device and the office checks the password. The device copy
         stays as the fallback for a phone with no signal. */
      if (typeof setStaffPassword === "function" && typeof get === "function" && get()?.role === "admin") {
        setStaffPassword(key, password).catch(() => null);
      }
      return kept;
    } catch {
      return false;
    }
  }
  /* A customer can change the email on their own file. The password is kept
     against the email, so the entry moves with it and the sign-in still works. */
  var renameLocalPassword = (fromEmail, toEmail) => {
    const from = normalEmail(fromEmail);
    const to = normalEmail(toEmail);
    if (!from || !to || from === to) return false;
    const vault = loadVault();
    if (!vault[from]) return false;
    vault[to] = vault[from];
    delete vault[from];
    return saveVault(vault);
  };
  /* How long the pass on this device has left, in days. 0 means there is none, or
     it has run out and the person needs a signal to sign in again. */
  var offlinePassLeft = (email) => {
    const entry = loadVault()[normalEmail(email)];
    if (!entry || !entry.updatedAt) return 0;
    const left = OFFLINE_MS - (Date.now() - Date.parse(entry.updatedAt));
    return left > 0 ? Math.ceil(left / (24 * 60 * 60 * 1e3)) : 0;
  };
  var forgetPassword = (email) => {
    const key = normalEmail(email);
    const vault = loadVault();
    if (!vault[key]) return false;
    delete vault[key];
    return saveVault(vault);
  };
  var forgetAllPasswords = () => saveVault({});
  async function verifyPassword(email, password) {
    const key = normalEmail(email);
    const entry = loadVault()[key];
    if (!entry || !entry.hash || !entry.salt) return false;
    /* A pass that has run out is not a pass. The person signs in with the office
       again, and a new pass is written. */
    if (!entry.updatedAt || Date.now() - Date.parse(entry.updatedAt) > OFFLINE_MS) {
      forgetPassword(key);
      return false;
    }
    try {
      const hash5 = await derive(password, entry.salt, Number(entry.iterations) || ITERATIONS);
      return sameHash(hash5, entry.hash);
    } catch {
      return false;
    }
  }
  async function migrateLegacyPasswords(state2) {
    if (!state2) return 0;
    const accounts2 = [
      ...state2.staffAccounts || [],
      ...state2.customers || [],
      ...state2.contractorApplications || []
    ];
    let migrated = 0;
    for (const account of accounts2) {
      if (!account || typeof account.password !== "string" || !account.password) continue;
      if (!hasLocalPassword(account.email)) {
        try {
          const kept = await rememberPassword(account.email, account.password);
          if (!kept) continue;
          migrated += 1;
        } catch {
          continue;
        }
      }
      delete account.password;
    }
    return migrated;
  }
  var stripPasswordFields = (value) => {
    try {
      return JSON.parse(JSON.stringify(value, (key, item) => /^(password|passwd|pass_hash|passwordhash|passwordsalt|pass_iter|adminview|adminreturn)$/i.test(key) ? void 0 : item));
    } catch {
      return value;
    }
  };

