// Which site is answering: the live office or the staging copy.
// The host's preview environment is the staging site; every other address is
// live. TSF_ENVIRONMENT=staging lets a local server act as staging in a check.

export const PRODUCTION_HOST = 'site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
export const STAGING_HOST = 'site-3aef0c0220ca4602955514c1bd4e303d.freebuff.page';
export const STAGING_NOTICE = 'Staging copy. Test site, not live. Work here stays in staging and never reaches customers.';

const RIBBON_STYLE = [
  'position:sticky',
  'top:0',
  'z-index:2147483000',
  'display:block',
  'width:100%',
  'box-sizing:border-box',
  'padding:8px 14px',
  'background:#7a2a00',
  'color:#fff5e6',
  'font:600 13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif',
  'text-align:center',
  'letter-spacing:.01em',
  'border-bottom:1px solid rgba(255,255,255,.25)',
].join(';');

export function siteEnvironment(hostname = '', override = '') {
  const forced = String(override || '').trim().toLowerCase();
  if (forced === 'staging') return 'staging';
  if (forced === 'production') return 'production';
  const host = String(hostname || '').trim().toLowerCase().split(':')[0];
  return host === STAGING_HOST ? 'staging' : 'production';
}

export function environmentInfo(hostname = '', override = '') {
  const environment = siteEnvironment(hostname, override);
  return {
    environment,
    staging: environment === 'staging',
    live: environment === 'production',
  };
}

/* Mark a staging HTML page: search engines stay out and every visitor sees a
   plain banner that this is the test site, not the live office. */
export function markStagingHtml(html) {
  const text = String(html || '');
  if (text.includes('data-staging-banner')) return text;
  const meta = '<meta name="robots" content="noindex,nofollow">';
  const withMeta = /<meta\s+name=["']robots["'][^>]*>/i.test(text)
    ? text.replace(/<meta\s+name=["']robots["'][^>]*>/i, meta)
    : text.replace(/<head(\s[^>]*)?>/i, (match) => match + meta);
  return withMeta.replace(
    /<body([^>]*)>/i,
    (match) => `${match}<div id="ts-staging-ribbon" role="status" data-staging-banner style="${RIBBON_STYLE}">${STAGING_NOTICE}</div>`,
  );
}
