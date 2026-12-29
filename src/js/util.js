  // files/js/util.js
  /* No service mode is a switch for this device only, stored in this browser so a
     jobsite with no cell or data signal keeps working from the saved copy. */
  var NO_SERVICE_KEY = "tsf-no-service-mode-v1";
  var noServiceOn = () => {
    try {
      return typeof localStorage !== "undefined" && localStorage.getItem(NO_SERVICE_KEY) === "1";
    } catch (err) {
      return false;
    }
  };
  var setNoService = (on) => {
    try {
      if (typeof localStorage !== "undefined") {
        if (on) localStorage.setItem(NO_SERVICE_KEY, "1");
        else localStorage.removeItem(NO_SERVICE_KEY);
      }
    } catch (err) {
    }
    return noServiceOn();
  };
  var canNoService = (role) => ["contractor", "worker", "sales", "admin"].includes(String(role || ""));
  var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var money = (n4, cur = "CAD") => {
    const v = Number(n4) || 0;
    return new Intl.NumberFormat("en-CA", { style: "currency", currency: cur, minimumFractionDigits: 2 }).format(v);
  };
  var numFmt = (n4) => new Intl.NumberFormat("en-CA").format(Math.round(Number(n4) || 0));
  var pct = (n4) => `${(Number(n4) || 0).toFixed(1)}%`;
  var clamp = (n4, min, max) => Math.min(max, Math.max(min, Number(n4) || 0));
  var round2 = (n4) => Math.round((Number(n4) || 0) * 100) / 100;
  var uid = (prefix = "ID") => `${prefix}-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  var caseNo = () => `TSF-2026-${String(Math.floor(1e5 + Math.random() * 899999))}`;
  var TIME_ZONE = "America/Edmonton";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var ZONE_FMT = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    weekday: "short",
    hourCycle: "h23"
  });
  var zoneFields = (d) => {
    const out = {};
    for (const part of ZONE_FMT.formatToParts(d)) if (part.type !== "literal") out[part.type] = part.value;
    return out;
  };
  var two = (v) => String(v).padStart(2, "0");
  var isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  var fieldsOf = (value) => {
    if (isDay(value)) {
      const d2 = /* @__PURE__ */ new Date(`${value}T12:00:00Z`);
      if (Number.isNaN(d2.getTime())) return null;
      return { year: d2.getUTCFullYear(), month: d2.getUTCMonth() + 1, day: d2.getUTCDate(), hour: 12, minute: 0, weekday: d2.getUTCDay() };
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    const f = zoneFields(d);
    const name = String(f.weekday || "").replace(/[^A-Za-z]/g, "").slice(0, 3);
    const weekday = DAYS.indexOf(name);
    return {
      year: Number(f.year),
      month: Number(f.month),
      day: Number(f.day),
      hour: Number(f.hour) % 24,
      minute: Number(f.minute),
      weekday: weekday < 0 ? 0 : weekday
    };
  };
  var todayISO = () => {
    const f = zoneFields(/* @__PURE__ */ new Date());
    return `${f.year}-${two(f.month)}-${two(f.day)}`;
  };
  var isoDate = (value) => {
    if (isDay(value)) return value;
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const f = zoneFields(d);
    return `${f.year}-${two(f.month)}-${two(f.day)}`;
  };
  var addDays = (iso, n4) => {
    const d = /* @__PURE__ */ new Date(`${String(iso).slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(d.getTime())) return String(iso);
    d.setUTCDate(d.getUTCDate() + n4);
    return d.toISOString().slice(0, 10);
  };
  var daysAgo = (n4) => addDays(todayISO(), -n4);
  var mountainHour = () => Number(zoneFields(/* @__PURE__ */ new Date()).hour) % 24;
  var fmtDate = (iso, withYear = false) => {
    if (!iso) return "\u2014";
    const f = fieldsOf(iso);
    if (!f) return String(iso);
    return `${MONTHS[f.month - 1]} ${f.day}${withYear ? `, ${f.year}` : ""}`;
  };
  var fmtTime = (iso) => {
    if (!iso) return "";
    const f = fieldsOf(iso);
    if (!f) return "";
    return `${f.hour % 12 || 12}:${two(f.minute)} ${f.hour >= 12 ? "p.m." : "a.m."} MT`;
  };
  var fmtDateTime = (iso) => {
    if (!iso) return "";
    const f = fieldsOf(iso);
    if (!f) return String(iso);
    return `${MONTHS[f.month - 1]} ${f.day}, ${fmtTime(iso)}`;
  };
  var fmtDateTimeFull = (iso) => {
    const f = fieldsOf(iso);
    if (!f) return String(iso);
    return `${fmtDate(iso, true)} \xB7 ${fmtTime(iso)}`;
  };
  var toZoneInput = (iso) => {
    if (!iso) return "";
    const f = fieldsOf(iso);
    if (!f) return "";
    return `${f.year}-${two(f.month)}-${two(f.day)}T${two(f.hour)}:${two(f.minute)}`;
  };
  var zoneOffsetMs = (d) => {
    const f = zoneFields(d);
    const wall = Date.UTC(Number(f.year), Number(f.month) - 1, Number(f.day), Number(f.hour) % 24, Number(f.minute), Number(f.second));
    return wall - Math.floor(d.getTime() / 1e3) * 1e3;
  };
  var fromZoneInput = (value) => {
    const text = String(value || "").trim();
    if (!text) return "";
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text);
    if (!m) return "";
    const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
    let ts = wall - zoneOffsetMs(new Date(wall));
    ts = wall - zoneOffsetMs(new Date(ts));
    return Number.isFinite(ts) ? new Date(ts).toISOString() : "";
  };
  var timeAgo = (iso) => {
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return "";
    const s2 = Math.max(0, Math.round((Date.now() - t) / 1e3));
    if (s2 < 60) return "just now";
    if (s2 < 3600) return `${Math.floor(s2 / 60)} min ago`;
    if (s2 < 86400) return `${Math.floor(s2 / 3600)} h ago`;
    if (s2 < 604800) return `${Math.floor(s2 / 86400)} d ago`;
    return fmtDate(iso);
  };
  var hashString = (value) => {
    let h = 2166136261;
    for (const ch of String(value ?? "")) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  var seededRandom = (seed2) => {
    let x = hashString(seed2) || 2654435769;
    return () => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      return x / 4294967296;
    };
  };
  var varyQty = (qty, seed2, id, opts = {}) => {
    /* Order quantities are already rounded up to whole packs, rolls or boxes.
       Never subtract from them: a short order leaves the crew without material.
       The calculated quantity is returned exactly. */
    const base = Number(qty) || 0;
    if (base <= 0) return 0;
    const { min = 1 } = opts;
    return Math.max(min, base);
  };
  var mulberry32 = (a) => () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  var initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "TS";
  var elapsed = (iso) => {
    const ms = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(ms) || ms < 5e3) return "just now";
    const secs = Math.floor(ms / 1e3);
    if (secs < 60) return `${secs}s ago`;
    const mins = Math.floor(secs / 60);
    if (mins < 60) return `${mins}m ${secs % 60}s ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h ago`;
  };
  var countdown = (until) => {
    const ms = new Date(until).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return "0:00";
    const total = Math.ceil(ms / 1e3);
    /* A four-hour auction is 3:59:59, not "239:59". Minutes alone only read
       well inside the last hour. */
    if (total >= 86400) {
      const days = Math.floor(total / 86400);
      const hours = Math.floor(total % 86400 / 3600);
      return `${days}d ${hours}h`;
    }
    if (total >= 3600) {
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor(total % 3600 / 60);
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    }
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  };
  var mailtoHref = (email, subject = "", body = "") => {
    const to = String(email || "").trim();
    if (!to) return "";
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    return `mailto:${to}${params.length ? `?${params.join("&")}` : ""}`;
  };
  var smsHref = (phone, body = "") => {
    const digits = String(phone || "").replace(/[^0-9+]/g, "");
    if (!digits) return "";
    return `sms:${digits}${body ? `?body=${encodeURIComponent(body)}` : ""}`;
  };
  /* An auction keeps its stored status of "open" after its close time until the
     office closes and awards it, so a readout that trusts the status alone says
     open about an auction that stopped taking bids hours ago. Every screen asks
     these three instead, so none can drift back to the raw status. */
  var auctionOpen = (a) => Boolean(a) && a.status === "open" && (!a.endsAt || new Date(a.endsAt).getTime() > Date.now());
  var auctionPast = (a) => Boolean(a) && a.status === "open" && Boolean(a.endsAt) && new Date(a.endsAt).getTime() <= Date.now();
  var auctionStateLabelOf = (a) => auctionOpen(a) ? "Auction open" : a?.status === "open" ? "Bidding closed" : a?.status || "no auction";

