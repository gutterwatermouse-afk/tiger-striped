  // files/js/custom-fields.js
  /* Custom fields on jobs and customers: definitions come from the office, values
     stay on each record under customFields. Jobs and customers use the same helpers
     so a field looks the same on every screen. */
  var CF_TARGET_LABELS = { job: "Job", customer: "Customer" };
  var CF_TYPE_LABELS = { text: "Text", textarea: "Long text", number: "Number", date: "Date", yesno: "Yes / no", select: "Choice list" };
  var cfFields = (s2, target, includeRetired = false) => (Array.isArray(s2 && s2.customFields) ? s2.customFields : [])
    .filter((def) => def && def.id && (!target || def.target === target) && (includeRetired || !def.archivedAt))
    .slice()
    .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")) || String(a.label || "").localeCompare(String(b.label || "")));
  var cfInput = (def, value, prefix) => {
    const id = `${prefix}-${def.id}`;
    const current = value == null ? "" : String(value);
    const attrs = `data-cf-id="${esc(def.id)}"`;
    if (def.type === "textarea") return field({ label: def.label, id, type: "textarea", rows: 2, value: current, required: false, attrs });
    if (def.type === "number") return field({ label: def.label, id, type: "number", step: "any", value: current, required: false, attrs });
    if (def.type === "date") return field({ label: def.label, id, type: "date", value: current, required: false, attrs });
    if (def.type === "yesno") return field({
      label: def.label, id, type: "select", value: current, required: false, attrs,
      options: [{ value: "", label: "Not set", selected: !current }, { value: "yes", label: "Yes" }, { value: "no", label: "No" }]
    });
    if (def.type === "select") return field({
      label: def.label, id, type: "select", value: current, required: false, attrs,
      options: [{ value: "", label: "Choose one", selected: !current }, ...(Array.isArray(def.options) ? def.options : []).map((option) => ({ value: option, label: option }))]
    });
    return field({ label: def.label, id, type: "text", value: current, required: false, attrs });
  };
  var cfInputs = (s2, target, values, prefix) => {
    const defs = cfFields(s2, target);
    if (!defs.length) return "";
    const held = values && typeof values === "object" && !Array.isArray(values) ? values : {};
    return `<div class="mt12" data-cf-group="${esc(target)}"><div class="tiny dim" style="font-weight:650;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px">Custom fields</div>${defs.map((def) => cfInput(def, held[def.id] || "", prefix)).join("")}</div>`;
  };
  var cfReadValues = (s2, target, prefix) => {
    const out = {};
    cfFields(s2, target).forEach((def) => {
      const el = document.getElementById(`${prefix}-${def.id}`);
      let raw = el ? String(el.value == null ? "" : el.value).trim() : "";
      if (def.type === "textarea") raw = raw.slice(0, 2000);
      else if (def.type === "number") raw = raw && Number.isFinite(Number(raw)) ? raw.slice(0, 40) : "";
      else if (def.type === "date") raw = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
      else if (def.type === "yesno") raw = raw === "yes" || raw === "no" ? raw : "";
      else if (def.type === "select") raw = (Array.isArray(def.options) ? def.options : []).includes(raw) ? raw : "";
      else raw = raw.slice(0, 240);
      out[def.id] = raw;
    });
    return out;
  };
  var cfApplyValues = (record, values) => {
    if (!record || typeof record !== "object") return false;
    const next = record.customFields && typeof record.customFields === "object" && !Array.isArray(record.customFields) ? { ...record.customFields } : {};
    let changed = false;
    Object.keys(values || {}).forEach((id) => {
      const value = String(values[id] == null ? "" : values[id]);
      const before = next[id] == null ? "" : String(next[id]);
      if (value === before) return;
      changed = true;
      if (value === "") delete next[id];
      else next[id] = value;
    });
    if (changed) {
      if (Object.keys(next).length) record.customFields = next;
      else delete record.customFields;
    }
    return changed;
  };
  var cfValueText = (def, value) => {
    const raw = value == null ? "" : String(value);
    if (!raw) return "";
    if (def.type === "yesno") return raw === "yes" ? "Yes" : raw === "no" ? "No" : raw;
    return raw;
  };
  var cfJobCard = (s2, w) => {
    const defs = cfFields(s2, "job");
    if (!defs.length || !w) return "";
    const held = w.customFields && typeof w.customFields === "object" && !Array.isArray(w.customFields) ? w.customFields : {};
    const canEdit = s2 && (s2.role === "sales" || s2.role === "admin");
    return `<div class="card mb18" id="job-custom-fields" data-cf-count="${defs.length}">
      <div class="card-head"><h3>${icon("file")}Custom fields</h3><div class="right">${badge(`${defs.length} field${defs.length === 1 ? "" : "s"}`, "tiger")}${canEdit ? `<button class="btn xs ghost" type="button" data-action="wo-edit-job" data-id="${esc(w.id)}">${icon("settings")}Edit</button>` : ""}</div></div>
      <div class="receipt">${defs.map((def) => {
        const text = cfValueText(def, held[def.id]);
        return kv(def.label, text ? esc(text) : '<span class="dim">Not set</span>');
      }).join("")}</div>
    </div>`;
  };
  var cfCustomerRows = (s2, c) => {
    const defs = cfFields(s2, "customer");
    if (!defs.length) return "";
    const held = c && c.customFields && typeof c.customFields === "object" && !Array.isArray(c.customFields) ? c.customFields : {};
    return `<div class="tiny dim" style="padding-top:8px;font-weight:650">Custom fields</div>${defs.map((def) => {
      const text = cfValueText(def, held[def.id]);
      return kv(def.label, text ? esc(text) : '<span class="dim">Not set</span>');
    }).join("")}`;
  };
