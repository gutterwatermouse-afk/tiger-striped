  // files/js/views/custom-fields.js
  /* Custom fields screen, for administrators: add fields to jobs and customers,
     edit a label or its choices, retire a field and restore it later. Saved
     values stay on the records when a field is retired. */
  var cfAdminState = null;
  var cfAdminAskedAt = 0;
  function openCustomFieldsAdmin(force) {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/custom-fields")) return;
    if (!force && Date.now() - cfAdminAskedAt < 5e3) return;
    cfAdminAskedAt = Date.now();
    if (typeof customFieldsGet !== "function") return;
    customFieldsGet().then((res) => {
      const s2 = get();
      const held = Array.isArray(s2 && s2.customFields) ? s2.customFields : [];
      const previousError = cfAdminState && cfAdminState.error ? cfAdminState.error : "";
      let changed = false;
      if (res && res.ok) {
        const nextFields = Array.isArray(res.fields) ? res.fields : [];
        changed = JSON.stringify(nextFields) !== JSON.stringify(held);
        cfAdminState = { fields: nextFields, limits: res.limits || null, targets: res.targets || CF_TARGET_LABELS, types: res.types || CF_TYPE_LABELS, error: "" };
        if (s2 && changed) s2.customFields = nextFields;
      } else if (res) {
        cfAdminState = { ...(cfAdminState || {}), fields: Array.isArray(cfAdminState && cfAdminState.fields) ? cfAdminState.fields : [], error: res.error || "Could not read the custom fields." };
        changed = Boolean(cfAdminState.error) && cfAdminState.error !== previousError;
      }
      /* Only redraw when the server's list differs, so a form being filled in
         is not cleared by the reply to opening the screen. */
      if (changed || previousError !== (cfAdminState && cfAdminState.error ? cfAdminState.error : "")) render();
    }).catch(() => null);
  }
  var cfAdminTake = (res) => {
    const s2 = get();
    if (s2 && Array.isArray(res.fields)) s2.customFields = res.fields;
    cfAdminState = { ...(cfAdminState || {}), fields: Array.isArray(res.fields) ? res.fields : [], error: "" };
    render();
  };
  function customFieldsPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Custom fields", eyebrow: "Controls", html: `<div class="page-head"><div><h1>Custom fields</h1><p class="muted">This screen is for administrators.</p></div></div><div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can change custom fields.</div></div>` };
    }
    const allFields = cfAdminState && Array.isArray(cfAdminState.fields) ? cfAdminState.fields : (Array.isArray(s2.customFields) ? s2.customFields : []);
    const active = allFields.filter((field) => field && !field.archivedAt);
    const retired = allFields.filter((field) => field && field.archivedAt);
    const limits = cfAdminState && cfAdminState.limits ? cfAdminState.limits : { active: 20, label: 60, options: 12, option: 40 };
    const targetLabel = (key) => CF_TARGET_LABELS[key] || key || "";
    const typeLabel = (key) => CF_TYPE_LABELS[key] || key || "";
    const choiceText = (field) => (Array.isArray(field.options) && field.options.length ? field.options.map((option) => esc(option)).join(", ") : '<span class="dim">\\u2014</span>');
    const addCard = `<div class="card mb18" id="custom-fields-add">
      <div class="card-head"><h3>${icon("plus")}Add a custom field</h3><div class="right">${badge(`${active.length} of ${limits.active} active`, active.length >= limits.active ? "warn" : "tiger")}</div></div>
      <p class="small muted">Your own fields appear on jobs or customers, and on their edit forms. Nothing is required; leave a field blank when it does not apply.</p>
      ${active.length >= limits.active ? `<div class="note warn mb12">${icon("alert")}${limits.active} active custom fields is the limit. Retire one before adding another.</div>` : ""}
      <div class="form-grid">
        ${field({ label: "Field label", id: "cf-label", placeholder: "PO number", hint: "For example Site contact, PO number or Billing contact. Up to 60 characters." })}
        ${field({ label: "Applies to", id: "cf-target", type: "select", required: false, options: [{ value: "job", label: "Job" }, { value: "customer", label: "Customer" }] })}
        ${field({ label: "Field type", id: "cf-type", type: "select", required: false, options: Object.keys(CF_TYPE_LABELS).map((key) => ({ value: key, label: CF_TYPE_LABELS[key] })) })}
        ${field({ label: "Choices (choice list only)", id: "cf-options", type: "textarea", rows: 2, required: false, className: "full", placeholder: "Front door, Back gate, Lockbox", hint: "Separate choices with commas or new lines. Up to 12 choices; each up to 40 characters." })}
      </div>
      <div class="btn-row mt10"><button class="btn sm primary" type="button" data-action="custom-field-add">${icon("plus")}Add custom field</button></div>
    </div>`;
    const activeCard = `<div class="card mb18" id="custom-fields-list">
      <div class="card-head"><h3>${icon("file")}Active fields</h3><div class="right">${badge(`${active.length} active`, active.length ? "ok" : "muted")}</div></div>
      ${cfAdminState && cfAdminState.error ? `<div class="note warn mb12">${icon("alert")}${esc(cfAdminState.error)}</div>` : ""}
      ${active.length ? `<div class="tbl-wrap"><table class="tbl compact stack"><thead><tr><th>Field</th><th>Applies to</th><th>Type</th><th>Choices</th><th>Added</th><th></th></tr></thead><tbody>
        ${active.map((field) => `<tr data-cf-field-id="${esc(field.id)}">
          <td data-label="Field"><b>${esc(field.label)}</b><div class="tiny dim">${esc(field.id)}</div></td>
          <td data-label="Applies to">${badge(targetLabel(field.target), field.target === "job" ? "tiger" : "viking")}</td>
          <td data-label="Type" class="small">${esc(typeLabel(field.type))}</td>
          <td data-label="Choices" class="small">${choiceText(field)}</td>
          <td data-label="Added" class="small">${field.createdAt ? esc(fmtDate(field.createdAt)) : "\\u2014"}</td>
          <td data-label="" class="right"><div class="flex gap6" style="justify-content:flex-end;flex-wrap:wrap"><button class="btn xs ghost" type="button" data-action="custom-field-edit-open" data-id="${esc(field.id)}">${icon("settings")}Edit</button><button class="btn xs ghost" type="button" data-action="custom-field-retire" data-id="${esc(field.id)}">${icon("x")}Retire</button></div></td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="note">${icon("file")}No custom fields yet. Add one above, like a PO number for jobs or a billing contact for customers.</div>`}
    </div>`;
    const retiredCard = retired.length ? `<div class="card mb18" id="custom-fields-retired">
      <div class="card-head"><h3>${icon("archive")}Retired fields</h3><div class="right">${badge(`${retired.length} retired`, "muted")}</div></div>
      <p class="small muted">Retired fields stay hidden on forms and records. Values already saved are kept and show again when the field is restored.</p>
      <div class="tbl-wrap"><table class="tbl compact stack"><thead><tr><th>Field</th><th>Applies to</th><th>Type</th><th>Retired</th><th></th></tr></thead><tbody>
        ${retired.map((field) => `<tr data-cf-field-id="${esc(field.id)}">
          <td data-label="Field"><b>${esc(field.label)}</b><div class="tiny dim">${esc(field.id)}</div></td>
          <td data-label="Applies to">${badge(targetLabel(field.target), "muted")}</td>
          <td data-label="Type" class="small">${esc(typeLabel(field.type))}</td>
          <td data-label="Retired" class="small">${field.archivedAt ? esc(fmtDate(field.archivedAt)) : "\\u2014"}</td>
          <td data-label="" class="right"><button class="btn xs subtle" type="button" data-action="custom-field-restore" data-id="${esc(field.id)}">Restore</button></td>
        </tr>`).join("")}
      </tbody></table></div>
    </div>` : "";
    const limitsCard = `<div class="card" id="custom-fields-limits">
      <div class="card-head"><h3>${icon("shield")}How custom fields work</h3>${badge("Office only", "muted")}</div>
      <div class="setup-list">
        <div class="setup-row"><div><b>Jobs and customers</b><div class="small muted">A field applies to either jobs or customers. Values are filled on Edit job and Edit customer, and show on the job page and customer file.</div></div></div>
        <div class="setup-row"><div><b>Limits</b><div class="small muted">Up to ${limits.active} active fields in the office. Labels up to ${limits.label} characters. Choice lists hold up to ${limits.options} choices, each up to ${limits.option} characters. Fields are optional.</div></div></div>
        <div class="setup-row"><div><b>Who changes what</b><div class="small muted">Only an administrator adds, edits, retires or restores fields. The sales team and administrators fill in the values on jobs and customers.</div></div></div>
        <div class="setup-row"><div><b>Retiring keeps the history</b><div class="small muted">A retired field disappears from forms and records; the values already saved stay on the records and return if it is restored.</div></div></div>
      </div>
    </div>`;
    return {
      title: "Custom fields",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("file")}Custom fields</h1><div class="lede">Add your own fields to jobs and customers, like site contact or PO number, without a new build.</div></div>
        <div class="actions"><button class="btn ghost" type="button" data-action="custom-fields-refresh">Refresh list</button></div>
      </div>
      ${addCard}
      ${activeCard}
      ${retiredCard}
      ${limitsCard}`
    };
  }
  var handlersCustomFields = {
    "custom-fields-refresh": () => {
      cfAdminAskedAt = 0;
      openCustomFieldsAdmin(true);
    },
    "custom-field-add": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can change custom fields.", "warn");
      const label = String(document.getElementById("cf-label")?.value || "").trim();
      const target = String(document.getElementById("cf-target")?.value || "job");
      const type = String(document.getElementById("cf-type")?.value || "text");
      const options = String(document.getElementById("cf-options")?.value || "");
      if (!label) return toast("Name the field", "Enter a field label, like PO number.", "warn");
      if (type === "select" && !options.trim()) return toast("Add choices", "A choice list needs at least one choice, separated by commas.", "warn");
      const res = await customFieldSave({ label, target, type, options });
      if (!res.ok) return toast("Field not added", res.error, "warn");
      cfAdminTake(res);
      toast("Custom field added", `${res.field ? res.field.label : label} now appears on ${target === "customer" ? "customer files" : "jobs"}.`, "ok");
    },
    "custom-field-edit-open": (id) => {
      if (get().role !== "admin") return;
      const def = (cfAdminState && Array.isArray(cfAdminState.fields) ? cfAdminState.fields : []).find((one) => one && one.id === id);
      if (!def) return toast("Field not found", "Refresh the list and try again.", "warn");
      const optionsInput = def.type === "select"
        ? field({ label: "Choices", id: "cf-edit-options", type: "textarea", rows: 2, value: (def.options || []).join(", "), hint: "Separate choices with commas or new lines. Up to 12 choices.", required: true })
        : `<div class="note">This field is ${esc(CF_TYPE_LABELS[def.type] || def.type)}. Its record and type stay the same after it is made. Retire it and add a new field to change them.</div>`;
      openModal({
        title: "Edit custom field",
        subtitle: `${def.label} \\xB7 ${CF_TARGET_LABELS[def.target] || def.target}`,
        submitLabel: "Save field",
        action: "custom-field-edit-submit",
        body: `<input type="hidden" id="cf-edit-id" value="${esc(def.id)}">
        ${field({ label: "Field label", id: "cf-edit-label", value: def.label, hint: "Up to 60 characters." })}
        ${optionsInput}`
      });
    },
    "custom-field-edit-submit": async () => {
      if (get().role !== "admin") return closeModal();
      const id = String(document.getElementById("cf-edit-id")?.value || "");
      const label = String(document.getElementById("cf-edit-label")?.value || "").trim();
      const optionsEl = document.getElementById("cf-edit-options");
      const options = optionsEl ? String(optionsEl.value || "") : undefined;
      if (!id) return closeModal();
      if (!label) return toast("Name the field", "Enter a field label.", "warn");
      const res = await customFieldSave({ id, label, ...(options !== undefined ? { options } : {}) });
      if (!res.ok) return toast("Field not saved", res.error, "warn");
      closeModal();
      cfAdminTake(res);
      toast("Custom field saved", res.changed ? `${label} is updated.` : "No change was needed.", "ok");
    },
    "custom-field-retire": async (id) => {
      if (!id) return;
      const res = await customFieldRetire(id);
      if (!res.ok) return toast("Field not retired", res.error, "warn");
      cfAdminTake(res);
      toast("Custom field retired", "Values already saved on records are kept. Restore the field to show it again.", "ok");
    },
    "custom-field-restore": async (id) => {
      if (!id) return;
      const res = await customFieldRestore(id);
      if (!res.ok) return toast("Field not restored", res.error, "warn");
      cfAdminTake(res);
      toast("Custom field restored", "The field shows again with the values already on records.", "ok");
    }
  };
