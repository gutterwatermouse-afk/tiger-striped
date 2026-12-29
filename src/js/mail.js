  // files/js/mail.js
  var EMAIL_TRADES = {
    roofing: ["Roofing", "bundles"],
    siding: ["Siding", "squares"],
    stone: ["Masonry stone", "sq ft"],
    solar: ["Solar PV", "kW"],
    hvac: ["Heating & cooling", "tons"],
    electrical: ["Electrical", "circuits"],
    plumbing: ["Plumbing", "fixtures"],
    steam: ["Steamfitting", "zones"],
    carpentry: ["Carpentry", "sq ft"],
    drywall: ["Drywall", "sq ft"],
    welding: ["Welding", "weld inches"],
    windows: ["Windows & doors", "openings"],
    eavestrough: ["Eavestrough", "linear ft"],
    painting: ["Painting", "sq ft"],
    insulation: ["Insulation & air sealing", "sq ft"],
    concrete: ["Concrete flatwork", "sq ft"]
  };
  var emailJobInfo = (w) => {
    if (!w || !w.id) return null;
    const pair = EMAIL_TRADES[w.trade] || EMAIL_TRADES.roofing;
    const t = { label: pair[0], unitMany: pair[1] };
    return {
      id: w.id,
      address: w.address || "",
      city: w.city || "",
      trade: t.label || "",
      customer: w.customer || "",
      quantity: w.bundles ? `${numFmt(w.bundles)} ${t.unitMany || "units"}` : "",
      product: w.product || ""
    };
  };
  async function deliverEmail({ to, subject, text, job: job2, attachments }) {
    const address = String(to || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return { ok: false, reason: "no-address" };
    if (/@example\.(com|org|net)$/i.test(address)) return { ok: false, reason: "placeholder" };
    try {
      const res = await fetch("/api/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          to: address,
          subject: String(subject || ""),
          text: String(text || ""),
          job: job2 || null,
          attachments: Array.isArray(attachments) && attachments.length ? attachments : void 0
        })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, status: res.status, reason: out?.error || `http-${res.status}` };
      return out && out.ok ? { ok: true, id: out.id || true, mode: out.mode || "" } : { ok: false, reason: out?.error || "not-configured" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }
  var cached = null;
  var cachedMailStatus = () => cached;
  /* A postbox keeps a copy and delivers nothing; it is not a connected mailbox. */
  var mailIsLive = (st) => Boolean(st && st.configured && st.mode !== "postbox" && (st.provider === "smtp" || st.domainVerified || st.testSender));
  async function mailStatus() {
    try {
      const res = await fetch("/api/email/status", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) {
        cached = { ok: false, configured: false, error: res.status === 401 ? "Office sign-in required." : `http-${res.status}` };
        return cached;
      }
      cached = await res.json().catch(() => null) || { ok: false, configured: false, error: "The server sent an unexpected reply." };
    } catch {
      cached = { ok: false, configured: false, error: "network" };
    }
    return cached;
  }
  var events = /* @__PURE__ */ new Map();
  var EVENT_RANK = { complained: 6, bounced: 5, failed: 5, opened: 4, clicked: 4, delivered: 3, sent: 2, delivery_delayed: 1 };
  var mailStatusFor = (messageId) => messageId ? events.get(String(messageId)) || null : null;
  async function loadMailEvents() {
    try {
      const res = await fetch("/api/email/events", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return events;
      const out = await res.json().catch(() => null);
      const next = /* @__PURE__ */ new Map();
      (out && out.events || []).forEach((e) => {
        const kind = String(e.type || "").replace(/^email\./, "");
        const current = next.get(e.messageId);
        if (!current || (EVENT_RANK[kind] || 0) >= (EVENT_RANK[current.kind] || 0)) next.set(e.messageId, { ...e, kind });
      });
      events = next;
    } catch {
    }
    return events;
  }
  async function sendTestEmail(to) {
    const address = String(to || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) return { ok: false, reason: "no-address" };
    const sent = await deliverEmail({
      to: address,
      subject: "Test email from Tiger Striped",
      text: [
        "This is a test from your Tiger Striped office app.",
        "",
        "If it arrived, quotes, invoices, receipts and payment reminders reach customers from the same address.",
        "",
        "Tiger Striped"
      ].join("\n")
    });
    cached = null;
    return sent;
  }

