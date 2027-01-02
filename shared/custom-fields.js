// Custom fields (D4): the office adds its own fields to jobs and customers,
// such as a site contact or a PO number, without a new build. Definitions are
// managed by an administrator on the server; values live on the records.

export const CUSTOM_FIELD_TARGETS = {
  job: 'Job',
  customer: 'Customer',
};

export const CUSTOM_FIELD_TYPES = {
  text: 'Text',
  textarea: 'Long text',
  number: 'Number',
  date: 'Date',
  yesno: 'Yes / no',
  select: 'Choice list',
};

export const CUSTOM_FIELD_LIMITS = {
  active: 20,
  label: 60,
  options: 12,
  option: 40,
  text: 240,
  longText: 2000,
  number: 40,
};

export const customFieldsOf = (workspace) => (
  workspace && Array.isArray(workspace.customFields)
    ? workspace.customFields.filter((field) => field && typeof field === 'object' && field.id)
    : []
);

export const activeCustomFieldsOf = (workspace, target = '') => customFieldsOf(workspace)
  .filter((field) => !field.archivedAt && (!target || field.target === target));

const cleanLabel = (value) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim();

const cleanChoices = (raw, type) => {
  if (type !== 'select') return { options: [] };
  const parts = Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split(/[\n,]+/);
  const options = [];
  const seen = new Set();
  for (const part of parts) {
    const option = cleanLabel(part);
    if (!option) continue;
    if (option.length > CUSTOM_FIELD_LIMITS.option) {
      return { error: `A choice can be up to ${CUSTOM_FIELD_LIMITS.option} characters.` };
    }
    const key = option.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(option);
    if (options.length > CUSTOM_FIELD_LIMITS.options) {
      return { error: `A choice list can hold up to ${CUSTOM_FIELD_LIMITS.options} choices.` };
    }
  }
  if (!options.length) return { error: 'Add at least one choice for a choice list.' };
  return { options };
};

/* Plan one add, edit, retire or restore against the fields already held. The
   caller writes the returned fields only when there is no error. */
export function planCustomFieldAction(fields, payload = {}, { by = '', at = new Date().toISOString(), newId = '' } = {}) {
  const held = (Array.isArray(fields) ? fields : [])
    .filter((field) => field && typeof field === 'object' && field.id)
    .map((field) => ({ ...field }));
  const body = payload && typeof payload === 'object' ? payload : {};
  const id = cleanLabel(body.id);
  const action = cleanLabel(body.action || (id ? 'save' : 'save')).toLowerCase();
  const activeCount = held.filter((field) => !field.archivedAt).length;

  if (action === 'retire' || action === 'restore') {
    if (!id) return { error: 'Choose a custom field first.' };
    const index = held.findIndex((field) => field.id === id);
    if (index < 0) return { error: 'That custom field is not on file.' };
    const existing = held[index];
    if (action === 'retire') {
      if (existing.archivedAt) {
        return { ok: true, op: 'unchanged', changed: false, field: existing, fields: held };
      }
      held[index] = { ...existing, archivedAt: at, archivedBy: by };
      return {
        ok: true, op: 'retired', changed: true, field: held[index], fields: held,
        action: 'Custom field retired', subject: existing.label,
        outcome: `${CUSTOM_FIELD_TARGETS[existing.target] || existing.target} field hidden; saved values kept`,
      };
    }
    if (!existing.archivedAt) {
      return { ok: true, op: 'unchanged', changed: false, field: existing, fields: held };
    }
    if (activeCount >= CUSTOM_FIELD_LIMITS.active) {
      return { error: `${CUSTOM_FIELD_LIMITS.active} active custom fields is the limit. Retire one before restoring another.` };
    }
    held[index] = { ...existing, archivedAt: null, archivedBy: '', restoredAt: at, restoredBy: by };
    return {
      ok: true, op: 'restored', changed: true, field: held[index], fields: held,
      action: 'Custom field restored', subject: existing.label,
      outcome: `${CUSTOM_FIELD_TARGETS[existing.target] || existing.target} field shown again`,
    };
  }

  if (action !== 'save') return { error: 'Use save, retire or restore for a custom field.' };

  if (id) {
    const index = held.findIndex((field) => field.id === id);
    if (index < 0) return { error: 'That custom field is not on file.' };
    const existing = held[index];
    const wantedTarget = cleanLabel(body.target || existing.target).toLowerCase();
    const wantedType = cleanLabel(body.type || existing.type).toLowerCase();
    if (wantedTarget !== existing.target || wantedType !== existing.type) {
      return { error: 'The record type and field type stay the same after the field is made. Retire it and add a new field to change them.' };
    }
    const label = cleanLabel(body.label);
    if (!label) return { error: 'Enter a field label.' };
    if (label.length > CUSTOM_FIELD_LIMITS.label) return { error: `A field label can be up to ${CUSTOM_FIELD_LIMITS.label} characters.` };
    const duplicate = held.find((field) => field.id !== existing.id && field.target === existing.target && cleanLabel(field.label).toLowerCase() === label.toLowerCase());
    if (duplicate) return { error: `A field called "${label}" already exists on a ${CUSTOM_FIELD_TARGETS[existing.target]}.` };
    const choices = cleanChoices(body.options === undefined ? existing.options : body.options, existing.type);
    if (choices.error) return { error: choices.error };
    const same = existing.label === label && JSON.stringify(existing.options || []) === JSON.stringify(choices.options);
    if (same) {
      return { ok: true, op: 'unchanged', changed: false, field: existing, fields: held };
    }
    held[index] = {
      ...existing, label, options: choices.options, updatedAt: at, updatedBy: by,
    };
    return {
      ok: true, op: 'updated', changed: true, field: held[index], fields: held,
      action: 'Custom field changed', subject: label,
      outcome: `${CUSTOM_FIELD_TARGETS[existing.target] || existing.target} · ${CUSTOM_FIELD_TYPES[existing.type] || existing.type}`,
    };
  }

  const label = cleanLabel(body.label);
  if (!label) return { error: 'Enter a field label.' };
  if (label.length > CUSTOM_FIELD_LIMITS.label) return { error: `A field label can be up to ${CUSTOM_FIELD_LIMITS.label} characters.` };
  const target = cleanLabel(body.target).toLowerCase();
  if (!CUSTOM_FIELD_TARGETS[target]) return { error: 'Choose Job or Customer for the field.' };
  const type = cleanLabel(body.type || 'text').toLowerCase();
  if (!CUSTOM_FIELD_TYPES[type]) return { error: 'Choose a field type.' };
  const duplicate = held.find((field) => field.target === target && cleanLabel(field.label).toLowerCase() === label.toLowerCase());
  if (duplicate) return { error: `A field called "${label}" already exists on a ${CUSTOM_FIELD_TARGETS[target]}.` };
  if (activeCount >= CUSTOM_FIELD_LIMITS.active) {
    return { error: `${CUSTOM_FIELD_LIMITS.active} active custom fields is the limit. Retire one before adding another.` };
  }
  const choices = cleanChoices(body.options, type);
  if (choices.error) return { error: choices.error };
  const cleanId = cleanLabel(newId).toUpperCase();
  if (!/^CF-[A-F0-9]{6,12}$/.test(cleanId)) return { error: 'The custom field could not be given an id. Try again.' };
  if (held.some((field) => field.id === cleanId)) return { error: 'A custom field with that id already exists. Try again.' };
  const field = {
    id: cleanId,
    label,
    target,
    type,
    options: choices.options,
    archivedAt: null,
    archivedBy: '',
    createdAt: at,
    createdBy: by,
    updatedAt: at,
    updatedBy: by,
  };
  held.push(field);
  return {
    ok: true, op: 'created', changed: true, field, fields: held,
    action: 'Custom field added', subject: label,
    outcome: `${CUSTOM_FIELD_TARGETS[target]} · ${CUSTOM_FIELD_TYPES[type]}${type === 'select' ? ` · ${field.options.length} choices` : ''}`,
  };
}
