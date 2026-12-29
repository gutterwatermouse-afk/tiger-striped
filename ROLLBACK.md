# Rollback in one step

A rollback puts the last good build back on the live site. This page gives the commands, the checks, and the record of the live practice run.

## What is kept

`npm run release:save` saves the current deployable build in `artifacts/releases/<build>/`. A snapshot holds:

- `public/` (the whole static site the host serves)
- `dist/worker.js` (the Worker bundle the host runs)
- the root page shell (`index.html`, `styles.css`, `sw.js`, the named build assets, share pages and web manifest)
- `sites.manifest.json`
- `meta.json` with the build id, save time, git commit and SHA-256 checksums of the root files, the page, the named script, style and Worker, and the Worker bundle

The last three snapshots are kept. `artifacts/releases/` is ignored by git, like the other build output, so snapshots never go into the repository.

## Save a good build

After a build has been checked on staging and verified on the live site:

```bash
npm run release:save
```

The build must be fully built: the root `index.html` and `public/index.html` must name the same build, and `public/` and `dist/worker.js` must exist.

## Roll back

One command restores the newest saved build that is not the current one:

```bash
npm run rollback
```

To pick a named build (roll forward again, or choose an older good build):

```bash
npm run rollback -- --to tb900
```

The tool:

1. Picks the target snapshot (`rollback` with no `--to` uses the newest saved build that differs from the root `index.html`; after a rollback, the same command returns to the newest saved build).
2. Checks every stored SHA-256 checksum and refuses before changing any file if the snapshot is damaged or incomplete.
3. Copies the snapshot's `public/` and `dist/worker.js` into place, then copies the root shell and `sites.manifest.json`.
4. Checks that root and public both name the restored build, and writes the switch (from, to, time, milliseconds) into `artifacts/releases/index.json`.

Then deploy `sites.manifest.json` to the host's production environment, exactly as a normal release, and check the live page:

1. The home page (with a cache-buster query) is stamped with the restored build (`js/app.tbNNN.bundle.js`).
2. The named script and style answer 200.
3. `/api/health` answers 200 with `environment: "production"`, `live: true`, `db: true`.
4. Run the live public page audit.

In this chat the deploy is done through the Sites tool for the production environment. It is one host publish step after the one-command restore.

Show the current build, saved snapshots and last switch:

```bash
npm run release:status
```

## Practise it

A rollback is not counted until it has been done on the live site. The practice run:

1. Saved the verified live build (`tb900`) with `npm run release:save`.
2. Saved the next verified live build (`tb901`).
3. Timed `npm run rollback` (restoring `tb900`), deployed production, and waited until the live page stamp and health showed `tb900`.
4. Returned to `tb901` with `npm run rollback -- --to tb901`, deployed production, and checked the live page and full public page audit again.

### Practice record

- Dec 29, 2026: saved `tb900` at 20:51:35 UTC and `tb901` at 20:53:23 UTC. Each snapshot is about 121 MB on disk, mostly the photos folder; both snapshots stay in the ignored `artifacts/releases/` folder.
- **Live rollback drill, `tb901` to `tb900`:** started 20:55:44 UTC. `npm run rollback` restored `tb900` in 139 ms. Production deploy completed 20:55:59.325 UTC. The live page stamp `tb900` and health (`environment: production`, `live: true`, `db: true`) were verified at 20:56:06 UTC — **22 seconds** from the command. `js/app.tb900.bundle.js` and `styles.tb900.css` answered 200, the page was plain (no staging marks), `/api/status` answered 200 with state good, and the live public page audit passed 22 views with 0 failures.
- **Roll forward, `tb900` to `tb901`:** started 20:58:21 UTC. `npm run rollback -- --to tb901` restored `tb901` in 117 ms. Production deploy completed 20:58:35.760 UTC. The live page stamp `tb901` and the same good health answer were verified at 20:58:42 UTC — **21 seconds** from the command. The live public page audit passed 22 views with 0 failures. One quick file read right after the deploy got the page fallback while an edge copy settled; 10 seconds later `js/app.tb901.bundle.js` (7,705,674 bytes) and `styles.tb901.css` (1,149,968 bytes) answered 200 with the right types on both staging and production.
- `npm run release:status` after the drill shows current build `tb901`, saved `tb901` and `tb900`, and last switch `tb900 -> tb901` (117 ms, restore).

## Limits

- The snapshot restores **build files only**, not office data. Customers, jobs, invoices, photos in the file store, and the database stay as they are. A new build that changes the data shape in a way the old build cannot read must not be rolled back without a data repair.
- Snapshots live on this workspace disk under the ignored `artifacts/` folder. If the workspace is lost, rebuild the old build from git history or use the host's previous deploy; snapshots are not stored in git or on another host.
- Only the last three saved builds are kept. The snapshot of the build being replaced is not saved automatically; a bad build was never a "good build" snapshot.
- The source tree and `src/js/views/whats-new.js` stay on the newest build while the live site serves the restored build. Do not run `npm run build` until you want the newest source again; a later fixed build gets a newer id.
- Host edge copies can take a short time to settle after a production deploy. Wait and check the page stamp and health again.
- Deploying to production stays a separate host action; the host does not expose a one-click rollback API here. The restore itself is one command, and the whole rollback practice is timed from the command to the verified live page.
