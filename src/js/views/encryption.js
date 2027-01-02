  // files/js/views/encryption.js
  /* Encryption statement (E9): what is encrypted, by whom and with what, the
     live status of two-factor sealing and the off-site copy, and the gaps that
     are still open. Public and read-only; reads no customer record. */
  var encryptionData = null;
  var encryptionRequested = false;
  var encryptionFailed = false;
  function loadEncryption(force) {
    if (force) {
      encryptionRequested = false;
      encryptionFailed = false;
    }
    if (encryptionData || encryptionRequested) return;
    if (typeof fetch !== "function") return;
    encryptionRequested = true;
    fetch("/api/encryption", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          encryptionData = data;
          encryptionFailed = false;
        } else encryptionFailed = true;
      })
      .catch(() => { encryptionFailed = true; })
      .finally(() => { render(); });
  }
  function askEncryption() {
    if (!String(location.hash || "").startsWith("#/encryption")) return;
    loadEncryption(false);
  }
  function encryptionPage() {
    if (!encryptionData && !encryptionRequested) loadEncryption(false);
    const d = encryptionData;
    if (!d) {
      return {
        title: "Encryption statement",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("lock")}Encryption statement</h1><div class="lede">What is encrypted, by whom and with what, and what is not encrypted yet.</div></div></div>
        <div class="card mt18" id="encryption-page">${encryptionFailed ? `<div class="note warn">${icon("alert")}The encryption statement could not be read from the office. <button class="btn ghost sm ml10" data-action="encryption-retry">Try again</button></div>` : `<div class="small muted">Reading the encryption statement from the office…</div>`}</div>`,
      };
    }
    const sections = Array.isArray(d.sections) ? d.sections : [];
    const keys = Array.isArray(d.keys) ? d.keys : [];
    const turnOn = Array.isArray(d.turnOn) ? d.turnOn : [];
    const gaps = Array.isArray(d.gaps) ? d.gaps : [];
    const live = d.live && typeof d.live === "object" ? d.live : {};
    const sealed = Boolean(live.twoFactorSealed);
    const offsite = Boolean(live.offsiteConfigured);
    const card = (section) => {
      const st = section.status && typeof section.status === "object" ? section.status : { label: "Partly in place", tone: "warn" };
      const limits = Array.isArray(section.limits) ? section.limits : [];
      return `<div class="card mt18" data-encryption-section="${esc(section.id || "")}">
        <div class="card-head"><h3>${icon("lock")}${esc(section.title || "")}</h3>${badge(String(st.label || "Partly in place"), st.tone || "warn")}</div>
        <div class="small"><b>By:</b> ${esc(section.who || "")}</div>
        <div class="small"><b>With:</b> ${esc(section.what || "")}</div>
        <p class="small muted mt8">${esc(section.detail || "")}</p>
        ${limits.length ? `<div class="note mt10"><b>Honest limits.</b> ${limits.map((limit) => esc(limit)).join(" ")}</div>` : ""}
      </div>`;
    };
    return {
      title: "Encryption statement",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="encryption-page">
        <div><h1>${icon("lock")}Encryption statement</h1><div class="lede">What Tiger Striped encrypts, by whom and with what, and what is not encrypted yet. The live status below comes from the office itself.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/encryption.txt" download id="encryption-download">${icon("download")}Download the statement</a>
          <button class="btn ghost" type="button" data-action="encryption-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/security">${icon("shield")}Security page</a>
        </div>
      </div>

      <div class="note mt18" id="encryption-note">${icon("lock")} <b>${esc(d.statement || "")}</b></div>

      <div class="grid g4 mt18" id="encryption-summary">
        ${stat({ k: "In transit", v: "HTTPS", s: "Every hosted page and request", tone: "accent" })}
        ${stat({ k: "Passwords", v: "Hashed", s: "PBKDF2-SHA256, never stored as text" })}
        ${stat({ k: "Two-factor secret", v: sealed ? "Sealed" : "Not sealed yet", s: sealed ? "AES-GCM under the server secret" : "No server secret set; stored as plain text", tone: sealed ? "accent" : "warn" })}
        ${stat({ k: "Off-site backup", v: offsite ? "Connected" : "Not connected", s: offsite ? "Each daily copy encrypted before upload" : "No off-site copy is sent yet", tone: offsite ? "accent" : "warn" })}
      </div>

      <div class="card mt18" id="encryption-live">
        <div class="card-head"><h3>${icon("shield")}Live check on this office</h3>${badge("Read from the server", "muted")}</div>
        <div class="setup-list">
          <div class="setup-row" data-encryption-status="twofactor"><div><b>Two-factor secrets:</b> ${sealed ? "sealed with AES-GCM under the server secret." : "not sealed. No server secret is set, so two-factor secrets are stored as plain text."} <span class="tiny dim">The Access review screen shows the same state to the owner.</span></div></div>
          <div class="setup-row" data-encryption-status="offsite"><div><b>Off-site backup copy:</b> ${offsite ? "a store is connected and each daily copy is encrypted before upload." : "no off-site store is connected, so no off-site copy is sent."}</div></div>
          <div class="setup-row" data-encryption-status="host"><div><b>Host storage at rest:</b> D1 and R2 storage are encrypted at rest by Cloudflare. The app does not add its own layer for customer records.</div></div>
        </div>
        <div class="tiny dim mt8">Checked ${esc(fmtDate(live.checkedAt) || live.checkedAt || "")}. This page never shows a secret value.</div>
      </div>

      <div id="encryption-sections">${sections.map(card).join("")}</div>

      <div class="card mt18" id="encryption-keys">
        <div class="card-head"><h3>${icon("shield")}Key policy</h3>${badge("Who holds the keys", "muted")}</div>
        <div class="setup-list">${keys.map((key) => `<div class="setup-row" data-encryption-key="${esc(key.id || "")}"><div><b>${esc(key.label || "")}</b><div class="small muted">${esc(key.text || "")}</div></div></div>`).join("")}</div>
      </div>

      <div class="card mt18" id="encryption-turn-on">
        <div class="card-head"><h3>${icon("check")}How to turn on two-factor sealing</h3>${badge(sealed ? "On for this office" : "Owner step", sealed ? "ok" : "warn")}</div>
        <ol class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">${turnOn.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
      </div>

      <div class="card mt18" id="encryption-gaps">
        <div class="card-head"><h3>${icon("alert")}Gaps named plainly</h3>${badge(gaps.length + " gaps", gaps.length ? "warn" : "ok")}</div>
        <ul class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">${gaps.map((gap) => `<li data-encryption-gap="yes">${esc(gap)}</li>`).join("")}</ul>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this page points</h3></div>
        <div class="small muted">The Security page lists the safeguards in this build and names the gaps. The Written policies page holds the signed information security policy. The DATA protection and encryption section of the Security questionnaire answers the buyer questions, and the Change log records each build.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/policies">${icon("file")}Written policies</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/gdpr">${icon("file")}GDPR and PIPEDA pack</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/encryption.txt" download>${icon("download")}Download the statement (text)</a></div>
      </div>`,
    };
  }
  var handlersEncryption = {
    "encryption-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "encryption-retry": () => {
      encryptionData = null;
      encryptionRequested = false;
      encryptionFailed = false;
      loadEncryption(true);
      render();
    },
  };
