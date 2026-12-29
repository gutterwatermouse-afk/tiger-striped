# Staging copy

Staging is a second public site where each build is tried before customers get it.

- Staging site: `https://site-3aef0c0220ca4602955514c1bd4e303d.freebuff.page` (the preview environment of the Tiger Striped · Viking Charged Roofers site).
- Live site: `https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page` (the production environment).

## What keeps it apart from live

Checked with the host environment list on Dec 29, 2026:

- **Separate data.** Staging has its own database (`site-76c63ab96e724fed80d6046a47748d9b`), its own file bucket (`site-135a229b9e79471ea7724675e16c4420`) and its own realtime room. Live has different ones (`site-16e8a3dc087f4c18b86251bea2fcf0cc`, `site-0b61341425494569bc20e6fb983c675c`, and its own room).
- **No live sending keys.** The preview environment holds only `OWNER_RESET_CODE` and `SETUP_CODE`. It has no `RESEND_API_KEY`, SMTP mail, SMS, Stripe or payout keys, so test work cannot send live mail, texts or card charges.
- **Clear mark.** Every staging HTML page gets a sticky **Staging copy** ribbon, a `noindex,nofollow` robots meta tag and a `X-Robots-Tag: noindex, nofollow` header. `/api/health` answers `environment: "staging"`, `staging: true`, `live: false`.
- **Live stays plain.** `/api/health` on production answers `environment: "production"`, `staging: false`, `live: true`; the live pages have no staging ribbon and no no-index header.

The rule lives in `shared/environment.js`. If the preview URL ever changes, update `STAGING_HOST` there.

## How a change goes out

1. Put the new build id at the top of `src/js/views/whats-new.js` (for example `tb900`).
2. Run the checks for the change and `npm run test:staging` (the local staging and live modes).
3. Build: `npm run build && node scripts/build-worker.mjs`.
4. Deploy `sites.manifest.json` to the **preview** environment (site `7d2f4c1a-9e63-4b58-8a02-5c1e7b3d9f24`, environment `preview`).
5. Check the staging site: `npm run check:staging` (or `node scripts/check-staging.mjs <url>`). It checks the staging health fields, no-index header and meta, the build stamp, the script and style files, and the banner on desktop and phone with no sideways scroll.
6. Only after that passes, deploy the same build to the **production** environment and verify the live site.
7. After the live check passes, run `npm run release:save` so the build is kept as a good snapshot for rollback. The rollback steps and live practice record are in `ROLLBACK.md`.

## Limits

- Staging is a public test address. It has no password gate, so do not put real customer data on it.
- It uses the same code and hosting platform as live; only the data and keys are separate.
- Deploying to staging and promoting to live is done by hand for now. Rollback uses saved build snapshots and one command; see `ROLLBACK.md`.
