// SCIM 2.0 helpers for automatic user setup from a company directory (Okta,
// Microsoft Entra ID, Google Workspace and others). The directory sends users
// here with a bearer token; the office decides what each account may do.
export const SCIM_USER_SCHEMA = 'urn:ietf:params:scim:schemas:core:2.0:User';
export const SCIM_LIST_SCHEMA = 'urn:ietf:params:scim:api:messages:2.0:ListResponse';
export const SCIM_ERROR_SCHEMA = 'urn:ietf:params:scim:api:messages:2.0:Error';
export const SCIM_PATCH_SCHEMA = 'urn:ietf:params:scim:api:messages:2.0:PatchOp';
export const SCIM_CONTENT_TYPE = 'application/scim+json; charset=utf-8';

const enc = new TextEncoder();

export const scimTokenHash = async (token) => {
  const bits = await crypto.subtle.digest('SHA-256', enc.encode(String(token || '')));
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

export const scimTokenMatches = (given, storedHash) => {
  const a = String(given || '');
  const b = String(storedHash || '');
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const scimErrorBody = (status, detail, scimType = '') => ({
  schemas: [SCIM_ERROR_SCHEMA],
  status: String(status),
  detail: String(detail || 'The request could not be completed.'),
  ...(scimType ? { scimType } : {}),
});

export const scimEmailOf = (payload) => {
  if (String(payload?.userName || '').trim().includes('@')) return String(payload.userName).trim().toLowerCase();
  const emails = Array.isArray(payload?.emails) ? payload.emails : [];
  const chosen = emails.find((one) => one && one.primary && one.value) || emails.find((one) => one && one.value);
  return String(chosen && chosen.value || '').trim().toLowerCase();
};

export const scimProfileOf = (payload) => {
  const name = payload && typeof payload.name === 'object' ? payload.name : {};
  const given = String(name.givenName || '').trim().slice(0, 80);
  const family = String(name.familyName || '').trim().slice(0, 80);
  const display = String(payload && (payload.displayName || name.formatted) || '').trim().slice(0, 120);
  return {
    givenName: given,
    familyName: family,
    name: display || [given, family].filter(Boolean).join(' ').trim(),
    title: String(payload && payload.title || '').trim().slice(0, 120),
    externalId: String(payload && payload.externalId || '').trim().slice(0, 200),
  };
};

export const scimUserOf = (user, origin) => {
  const email = String(user && user.email || '').toLowerCase();
  const id = String(user && (user.id || email) || email);
  const base = String(origin || '').replace(/\/+$/, '');
  return {
    schemas: [SCIM_USER_SCHEMA],
    id,
    ...(user.scimExternalId ? { externalId: user.scimExternalId } : {}),
    userName: email,
    displayName: user.name || email,
    name: { formatted: user.name || email },
    emails: [{ value: email, type: 'work', primary: true }],
    ...(user.scimTitle ? { title: user.scimTitle } : {}),
    active: !user.removed && !user.scimDisabled,
    meta: {
      resourceType: 'User',
      created: user.created || user.scimUpdatedAt || '',
      lastModified: user.scimUpdatedAt || user.updatedAt || user.created || '',
      location: `${base}/api/scim/v2/Users/${encodeURIComponent(id)}`,
    },
  };
};
