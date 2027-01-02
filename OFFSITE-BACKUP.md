# Off-site backup

An encrypted copy of the office record in a second storage place, so a bad day
for this host is not a bad day for the only copy.

The code is built and tested. **No off-site store is connected on the live site
yet.** Nothing leaves the host until the owner chooses a second store, adds its
keys and passphrase in the host's Secrets panel, and pays that store's fee.

## What it copies

Each copy holds the same office record as the local backups: customers, jobs,
invoices, books, staff, partners, documents, settings and the audit trail.
Photo files stay in the host's file store and are included in the full export
zip instead. Partner books stay out, as they do in local backups.

## What the owner needs

Choose an S3-compatible storage provider in a second place (a different account
or provider from the live host, ideally in a region you choose). Create a
private bucket and a key limited to that bucket. Then add these server settings
on the host (for example in the Freebuff Sites Secrets panel). Never put them in
the office record, a public page or GitHub.

| Setting | What it is |
| --- | --- |
| `OFFSITE_BACKUP_ENDPOINT` | Store web address, for example `https://s3.us-west-004.backblazeb2.com` (must be HTTPS; plain HTTP is allowed only for a local test address). |
| `OFFSITE_BACKUP_REGION` | Store region name the provider gives for the bucket. Default `us-east-1` if left out. |
| `OFFSITE_BACKUP_BUCKET` | Bucket name. Keep the bucket private. |
| `OFFSITE_BACKUP_KEY_ID` | Key ID that can read, write, list and delete objects in that bucket. |
| `OFFSITE_BACKUP_APP_KEY` | Secret key for that key ID. |
| `OFFSITE_BACKUP_PASSPHRASE` | At least 12 characters. Used to lock every copy before upload. **Store a copy somewhere safe outside the host.** Without it, copies cannot be unlocked. |
| `OFFSITE_BACKUP_PREFIX` | Optional folder inside the bucket. Default `tiger-striped/backups`. |

Do not use the live host's own storage bucket or keys for this. The point is a
second place.

### Backblaze B2 example

1. Sign in to Backblaze and create a private bucket in the region you choose.
2. Create an Application Key limited to that bucket with Read, Write, List and
   Delete access. Copy the key ID and application key once into the host's
   Secrets panel; never put them in the office record or chat.
3. On the host add:
   - `OFFSITE_BACKUP_ENDPOINT=https://s3.<region>.backblazeb2.com`
   - `OFFSITE_BACKUP_REGION=<the bucket region, for example us-west-004>`
   - `OFFSITE_BACKUP_BUCKET=<your private bucket name>`
   - `OFFSITE_BACKUP_KEY_ID=<your key ID>`
   - `OFFSITE_BACKUP_APP_KEY=<your application key>`
   - `OFFSITE_BACKUP_PASSPHRASE=<at least 12 characters; keep a copy off the host>`
4. Open Import & bulk edit → Off-site copies and press **Copy off-site now**.
   The card should show the store host, bucket, last copy time and unlocked
   read-back. The daily timer then sends one encrypted copy a day and keeps 30.
5. The live site has no off-site store connected until an owner adds these
   secrets and confirms the first copy.

## What runs

- A timer on the local server and the Cloudflare Worker checks for a due copy at
  most every 10 minutes. It takes a fresh local backup, encrypts the office
  record with PBKDF2-SHA256 (100,000 rounds) and AES-256-GCM, uploads it as
  `d-YYYYMMDD.enc` under the prefix, reads it back, unlocks it and checks it
  matches the original, then deletes daily copies past the newest 30. A failed
  copy is retried at most once an hour, so a broken setting does not hammer the
  store.
- The owner can press **Copy off-site now** on Import & bulk edit → Off-site
  copies. A manual copy replaces today's copy and is checked the same way.
- The owner can press **Restore latest off-site copy** to download and unlock the
  newest daily copy and put the office record back to that moment. Sign-ins stay
  as they are; everything saved after that copy is replaced.
- The screen shows only status: connected or not, store host, bucket, last copy
  time and size, how many copies are kept, and the last error. It never shows
  the store key, app key or passphrase. The API returns the same status and is
  open to administrators only.

## If the host is lost

1. Sign in to the second store's console and download the newest `d-YYYYMMDD.enc`
   file from the bucket and prefix.
2. Unlock it on any computer with Node:

   ```sh
   OFFSITE_BACKUP_PASSPHRASE='your passphrase' \
     node scripts/decrypt-offsite-backup.mjs d-20261229.enc --out office-backup.json
   ```

3. Keep `office-backup.json` private; it holds the office records.
4. On the replacement Tiger Striped host, add the same off-site settings and
   sign in as owner. Press **Restore latest off-site copy** on Import & bulk edit
   → Off-site copies. If the store cannot be reached from the new host, contact
   whoever runs the office site to place the backup into the new host's backup
   folder and use the normal Backups → Restore path.

## Checks

```sh
source scripts/browser-env.sh
node scripts/test-offsite-backup.mjs
```

The check starts a local stand-in S3 store that verifies every AWS Signature
Version 4 request independently, then runs a real local Tiger Striped server.
It checks encryption (the uploaded file does not contain readable customer
text), read-back, pruning to 30 days, settings kept off screen and out of API
answers, owner-only routes, restoring the newest copy, unconfigured behavior,
the unlock command, and the phone screen.

## Limits

- No live off-site store is connected yet. Live sends nothing until the owner
  adds a store and keys.
- Only the office record is copied off-site. Photo files and partner books are
  not included; use the full export zip for a complete copy including photos.
- This is one daily copy, not a continuous copy. Up to a day of work can be lost
  if the host fails between copies; use **Copy off-site now** before risky work.
- The off-site store fee and quota are the owner's to arrange with the chosen
  provider.
