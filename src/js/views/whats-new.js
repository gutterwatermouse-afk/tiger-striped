  // files/js/views/whats-new.js
  /* The office release note opens this page. The newest build is at the top, and
     each card keeps only what changed and which build shipped it. */
  var WHATS_NEW_BUILDS = [
  {
    id: "tb972",
    date: "Jan 1",
    year: 2027,
    title: "Accessibility statement and first WCAG 2.2 AA pass: skip link, focus ring and keyboard switches",
    summary: "A new public Accessibility statement says what works today, the honest gaps and how to get help. Every app page now starts with a skip link to the main content, shows a clear focus ring on controls, and the display switches on Support have a name, a switch role and turn on with Space or Enter. No outside accessibility audit has been done and the page does not claim full conformance.",
    points: [
      "Public Accessibility statement: #/accessibility names WCAG 2.2 AA as the target and lists six things that work today, seven honest gaps and how to get help by office line, email or TTY/relay. The gaps name the missing independent audit and VPAT, no recorded manual screen reader test, canvas and drag limits, unchecked tables and contrast, and older controls without clear names. It links Support, Trust and the Change log and prints from the page. It is public and read-only, reads no customer record, and says plainly that no outside accessibility audit has been done.",
      "Skip to main content: every app page starts with a skip link that is the first stop on Tab, is visible when focused and fits a phone screen. Enter moves focus to the main landmark without changing the page address. The sidebar navigation carries a Main navigation label and each page keeps one main heading.",
      "Visible focus ring: links, buttons, inputs, selects, textareas, summaries and switches show a 3 pixel focus outline when reached by keyboard, including the high contrast setting. The main content does not draw a ring when the skip link lands on it.",
      "Display switches on Support: the Accessibility switches now have a name for assistive technology, a switch role, an on/off state and keyboard focus. Space or Enter turns each switch on or off, and the choice still applies app-wide and saves on this browser. Support also links the Accessibility statement.",
      "Tests: scripts/test-accessibility.mjs is in the default gate and package.json (test:accessibility). It covers the public statement and its gaps, the first Tab stop, the skip link with Enter, the focus ring, Print, phone fit with 0 sideways scroll, and the Support switches with names, switch state and Space and Enter toggling."
    ]
  },
  {
    id: "tb971",
    date: "Jan 1",
    year: 2027,
    title: "Devices screen, every local check in the gate, and two-factor sealing turned on",
    summary: "Phones, tablets and computers signed in to an account now have their own Devices screen. Every remaining local check is in the default gate. The Checks workflow now gives browser tests their own local server and uploads its report with a valid setting. Production holds SECRET_KEY, so two-factor secrets are sealed with AES-GCM and an existing plain-text secret is sealed the next time that person enters a code.",
    points: [
      "Devices screen: #/devices lists the devices signed in to this account, marks This device, and shows the device name, account, role, sign-in date and last seen time, with Print and Sign out buttons. Another account's devices never show. Linked from Privacy & account, the sidebar and the Security page; an administrator also gets the Access review link.",
      "E9 sealing finished: SECRET_KEY is set in the host secrets for preview and production. GET /api/encryption reports twoFactorSealed true; the Encryption statement page and text say sealed with AES-GCM under the server secret. A plain-text two-factor secret set before the key was added keeps working and is sealed in place after the next correct code. No secret value is ever returned.",
      "All remaining checks in the gate: the default gate now lists every local test, so npm run check runs them all instead of stopping at the earlier 104. The one live slow-tile check stays run with --all.",
      "Check runner: scripts/check-all.mjs starts a fresh local app server for each test that opens PREVIEW_URL, so whats-new, release-note, session-devices and the other browser checks no longer need a server started by hand. It cleans up the server and its data after each check.",
      "GitHub workflows: Checks now uses Node 22, builds the app before testing, runs the full local gate and uploads files/check-report.md with if-no-files-found: warn (the old warning value was invalid). Dependency watch uses the same valid upload setting.",
      "Tests: new node scripts/test-devices-screen.mjs covers signed-out access, account isolation, marking and signing out another device, printing, links, the administrator Access review link, and phone fit. node scripts/test-secret-sealed.mjs also proves an old plain-text secret becomes sealed after the next code."
    ]
  },
  {
    id: "tb970",
    date: "Jan 1",
    year: 2027,
    title: "Encryption statement: what is encrypted, by whom and with what, and what is not encrypted yet",
    summary: "A new public Encryption statement page says what Tiger Striped encrypts in transit, at rest and in backups, who holds each key and with what method. It reads the live office and says whether two-factor secrets are sealed or still plain text, and whether an off-site backup store is connected. The gaps are named plainly, including no key rotation and no customer-managed keys. The statement downloads as plain text at /api/encryption.txt.",
    points: [
      "Public Encryption statement page: #/encryption lists seven areas: data in transit (HTTPS handled by Cloudflare), passwords (one-way PBKDF2-SHA256, 60,000 rounds, random salt), two-factor secrets (AES-GCM when the server holds a secret), stored records and files (host encryption at rest by Cloudflare), audit trail (SHA-256 chain for integrity, not encryption), backups and off-site copies (host at rest; PBKDF2-SHA256 100,000 rounds plus AES-256-GCM off-site), and the offline copy on a phone or computer. Each says who does it, with what, and its honest limits.",
      "Live check from the server: GET /api/encryption reports whether two-factor secrets are sealed on this office and whether an off-site backup store is connected. The page shows Sealed or Not sealed yet and tells the owner the step to turn sealing on: add a long random SECRET_KEY in Sites -> Secrets (TSF_SECRET_KEY on a local server), then set two-factor up again so the stored secret is sealed. No secret value is ever returned.",
      "Key policy and gaps: the page lists where the server secret, derived two-factor key, off-site passphrase and service keys live. Gaps are named: no live server secret yet on production, no key rotation screen, no customer-managed keys, no field-level encryption for customer records, no HSM, host storage encryption relies on Cloudflare's terms, the device copy and local data file are not encrypted by the app, and the audit trail is chained rather than encrypted.",
      "Links and plain-text download: GET /api/encryption and GET /api/encryption.txt need no sign-in and read no customer record. Security page, Trust page, Security questionnaire (Q022, Q023, Q024, Q100) and the new page link to each other and to the Change log. Q024 now honestly says two-factor secrets are plain text when no server key is set. The page is not a certificate and claims no standard.",
      "Tests: node scripts/test-encryption.mjs covers the public statement and text download, sealed and unsealed live status on two local servers, no secret value in any answer, no false claims, reading does not move the office rev, the page on desktop and phone with 0 sideways scroll, the download button, and links from Security, Trust and the questionnaire."
    ]
  },
  {
    id: "tb969",
    date: "Jan 1",
    year: 2027,
    title: "Even hex bolts and hex heads that stay turned after the ratchet",
    summary: "Every steel panel now has a hex bolt in all four corners, equal gaps along each side and matching rows on opposite sides. When the chrome ratchet tightens a bolt, the hex head turns with the strokes and stays at the angle it stopped, with no jump back when the tool leaves.",
    points: [
      "Even bolt rows: a bolt sits in every corner of each panel. Each side is split into the same number of equal gaps, top matches bottom and left matches right, so the corner gaps line up all the way round. Panels under 230 pixels and phone widths still use their tighter spacing.",
      "Bolts stay clear of content: the same check leaves out any bolt that would cover a word, number, link, button or field, so labels and controls stay easy to read and press.",
      "Hex heads stay turned: each ratchet visit turns the chosen hex head 60 degrees in four strokes and leaves it at that angle when the ratchet leaves. The next visit starts from the angle where the last one stopped, instead of jumping back to the start.",
      "Tests: the bolt clearance audit passed for the admin account on desktop and phone (144 page views each, 0 overlaps), and a browser check confirmed equal gaps, mirrored rows, bolts in all four corners and hex heads that stay at 60 degrees after tightening."
    ]
  },
  {
    id: "tb968",
    date: "Jan 1",
    year: 2027,
    title: "Written policies and the HIPAA decision: six signed policies and a recorded decision",
    summary: "A new public Written policies and HIPAA decision page holds six short, plain policies: information security, access, backup, incident, vendor and staff device. The office owner signs each policy once a year and every signature is written into the audit trail. The same page records the HIPAA decision: the office holds no health information and offers no HIPAA business associate agreement. The page downloads as plain text at /api/policies.txt.",
    points: [
      "Public written policies page: #/policies holds six policies, each with its purpose, owner, review rule, plain rules and honest limits. Security covers sign-in, two-factor, the sealed audit trail, patch watching and secrets. Access covers least role, joining and leaving, quarterly access review and separation of money. Backup covers 24 hourly and 15 daily copies, restore drills and the off-site copy when connected. Incident covers contain, record, assess, tell customers, tell the regulator and fix within 30 days. Vendor covers the named list and recorded checks. Staff device covers locking the device, never typing card numbers or health details, and reporting a lost device.",
      "Yearly owner signature for each policy: a signed-in administrator picks a policy, enters the year, types their name, may add a review note and ticks the confirmation box. Signing the same policy again replaces the earlier signature. The typed name, account, role, office time and note appear on the page and in the audit trail as Policy signed. A device save keeps the office copy, so an old copy of the office cannot wipe or rewrite a signature.",
      "HIPAA decision recorded: the public page states the decision, the reasons, the rule for everyone and what would have to change first. A signed-in administrator records the decision with a typed name, optional note and confirmation. The record appears on the page and in the audit trail as HIPAA decision recorded. Only the decision that the office holds no health information is accepted; holding health information needs a HIPAA-ready host first.",
      "Plain-text download and public read API: GET /api/policies and GET /api/policies.txt need no sign-in and read no customer record. Security, Trust page, GDPR and PIPEDA pack, PCI answer and Security questionnaire link to the page. Questionnaire Q004 and Q006, the PCI answer and the Security page were updated to match the signed policies and the recorded decision.",
      "Tests: node scripts/test-policies.mjs covers the public policies and text download, signed-out refusal, validation, admin-only policy signatures and HIPAA decision, audit lines, device-save protection, the public page on desktop and phone, and signing from the page."
    ]
  },
  {
    id: "tb967",
    date: "Jan 1",
    year: 2027,
    title: "GDPR and PIPEDA pack: privacy notice, breach plan, records of processing and a yearly review",
    summary: "A new public GDPR and PIPEDA pack states the privacy notice in plain words, the breach plan with the 72-hour GDPR report and the PIPEDA significant-harm report, the records of processing and the data rights a person can use. It names the gaps plainly, including that no lawyer has read it yet, and the owner can sign a yearly review. The pack downloads as plain text at /api/gdpr.txt.",
    points: [
      "Public pack page: #/gdpr holds a nine-section privacy notice (who holds the data, what is kept, why, the lawful basis, who else sees it, where it goes, how long it is kept, the device copy and how to ask), six data rights with how to use each, eight records of processing with purpose, basis, keep rule and who sees them, seven honest gaps and five buyer questions. It is marked as a draft for a lawyer's read, not legal advice, and claims no certification.",
      "Breach plan: six steps with the time and the person for each: contain it at once, write it down the same day, assess the risk within 24 hours, tell the customers without undue delay, tell the regulator where the law requires it (GDPR within 72 hours of becoming aware; PIPEDA as soon as possible for a real risk of significant harm), and fix and review within 30 days. The gaps say the plan has not been drilled and there is no 24-hour telephone line.",
      "Yearly owner review: a signed-in administrator types their name, ticks the confirmation box and may record the lawyer's name or review date. One sign-off is kept for each year; signing the same year again replaces it. The typed name, account, role, office time and lawyer note appear on the public page and in the audit trail as GDPR and PIPEDA pack signed.",
      "Plain-text download and public read API: GET /api/gdpr and GET /api/gdpr.txt need no sign-in and read no customer record. The review is stored beside the office settings, and a device save keeps the office copy so an old copy of the office cannot wipe or rewrite it. Privacy, Security, Trust page and Security questionnaire link to the pack.",
      "Tests: node scripts/test-gdpr-pack.mjs covers the public pack and text download, signed-out refusal, validation, admin-only review sign-off, audit line, device-save protection, the public page on desktop and phone, and signing from the page."
    ]
  },
  {
    id: "tb966",
    date: "Jan 1",
    year: 2027,
    title: "PCI answer (SAQ A): twelve answers, the honest gaps and a yearly owner sign-off",
    summary: "A new public PCI answer page states the short answer (this office never sees a card number), the scope in an assessor's words, the twelve PCI DSS requirements answered one by one, and the gaps. The owner can sign the answer once a year with a typed name and an optional Stripe letter note; each sign-off is written to the audit trail. The page downloads as plain text at /api/pci.txt.",
    points: [
      "Public PCI answer page: #/pci states that the app never takes, sees, holds or stores a card number. Only the last four digits can be typed as a note, and card payments happen outside the app on Stripe's or PayPal's hosted page, a terminal, or by bank transfer. A merchant taking cards that way answers SAQ A; this app does not change that answer and no PCI DSS certificate is claimed.",
      "Scope and twelve requirements: seven scope questions in assessor's words and all twelve PCI DSS requirements answered one by one as Not applicable to card data, Done, Host's job or Partly done, with the evidence named. The page lists the gaps plainly, including no SOC 2 report, no outside penetration test, no quarterly vulnerability scan and no signed information-security policy yet.",
      "Yearly owner sign-off: a signed-in administrator types their name, ticks the confirmation box and may record the date or reference of Stripe's attestation letter. One sign-off is kept for each year; signing the same year again replaces it. The typed name, account, role, office time and Stripe letter note appear on the public page and in the audit trail as PCI answer signed.",
      "Plain-text download and public read API: GET /api/pci and GET /api/pci.txt need no sign-in and read no customer record. The sign-off is stored beside the office settings, and a device save keeps the office copy so an old copy of the office cannot wipe or rewrite it.",
      "Tests: node scripts/test-pci-answer.mjs covers the public answer and text download, signed-out refusal, validation, admin-only sign-off, audit line, device-save protection, the public page on desktop and phone, and signing from the page."
    ]
  },
  {
    id: "tb965",
    date: "Jan 1",
    year: 2027,
    title: "Audit trail that stands up: read log, office clock and written retention rule",
    summary: "The Audit trail screen now shows who opened or exported the trail, compares the office clock with the device clock and shows the written 24-month retention rule. Every new line carries the office time it was received beside the event time, and the written rule is public read-only text at /api/audit/retention.txt.",
    points: [
      "Read log: the office records every administrator who opens the Audit trail screen or exports the trail, with name, email, role, the action and office time. The last 200 reads are kept beside the office settings, a device save cannot change or wipe them, and the Audit trail screen lists them on the Who read the trail card.",
      "Office clock and receive stamp: every newly sealed audit line now carries an office received time from the server clock, beside the event time on the line. The Audit trail screen shows the office clock in America/Edmonton, compares it with this device, and warns when the device clock is off by more than two minutes. The chain fingerprint is unchanged, so older lines check exactly as before.",
      "Written retention rule: a plain-English rule published at GET /api/audit/retention and as a download at GET /api/audit/retention.txt, with no sign-in needed. It states the 24-month keep, the archive before removal, the append-only rule, the seal, the office time stamp, the read log and the honest limits. The Audit trail screen shows the same rule and links from the Security page.",
      "Read-only public pages and admin-only records: the retention rule needs no sign-in, while the office clock, the read log and recording an open need a signed-in administrator. Reading or exporting the trail does not change the office rev.",
      "Tests: node scripts/test-audit-standup.mjs covers the written rule, the public download, the office clock, the read log, the receive stamp, the device-save guard and the Audit trail screen on desktop and phone."
    ]
  },
  {
    id: "tb964",
    date: "Jan 1",
    year: 2027,
    title: "Software and patch watch: library list, patch plan and dependency checks",
    summary: "A new public Software and patch watch page lists the five direct libraries this build uses with their exact versions and licences, the written plan for patching a known hole, how holes are watched for and the checks recorded by the owner. A dependency watch script and GitHub workflow check the lock file and npm audit, and Dependabot asks for weekly updates once the project is in a GitHub repository.",
    points: [
      "Public Software and patch watch page: #/dependencies lists every direct library with exact version, licence, purpose and where it runs: worker-mailer as the one runtime package bundled into the Worker, and esbuild, nodemailer, playwright and wrangler as build and test tools. It also states that package-lock.json holds 122 packages: 1 runtime and 121 tooling.",
      "Written patch plan: a runtime package gets a critical finding patched or blocked within 7 days, high within 14 days, moderate within 30 days and low in the next planned build. A build or test tool gets critical within 7 days, high within 30 days, moderate in the next planned build and low when the tool is next updated.",
      "Automated watch: node scripts/dependency-watch.mjs compares package-lock.json with the published list, runs npm audit and writes files/dependency-watch-latest.json and .md. It fails a build on any high or critical finding in a runtime package and on any critical finding anywhere. .github/workflows/dependency-watch.yml runs it every Monday and on lock-file changes; .github/dependabot.yml asks for weekly npm update pull requests. Both run once the project is in a GitHub repository.",
      "Owner checks and build audit: an administrator records the open finding counts and a short note on #/dependencies; each record writes an audit line and shows on the public page. At build tb964 npm audit found 0 runtime findings and 5 high findings, all inside wrangler and the packages it pulls in; they do not ship to the browser or the deployed Worker.",
      "Public read-only access: GET /api/dependencies and GET /api/dependencies.txt need no sign-in and change no records. Only a signed-in administrator can record a check through POST /api/dependencies/check. Linked from the Security page, Trust page and Security questionnaire."
    ]
  },
  {
    id: "tb963",
    date: "Dec 31",
    title: "Change log page, Support form draft safety, work order material names and job-page dimension editors",
    summary: "A new public Change log page lists every build in the release record with what changed, who asked and its release date. This build also fixes the tb962 review findings: the Support request form keeps a typed draft through redraws, the B2 backup card shows a clear error if status cannot be read, material name and unit edits save onto drafts and saved jobs, and the saved job page adds base rate and measured dimension editors.",
    points: [
      "Change log page: #/change-log lists all builds in the app's release record, newest first, with the build number, release date, title, summary and change points. Search narrows the list, and Print and Download the log work without a sign-in. The page is linked from the Trust page, Security page, Vendor list, Security questionnaire and sign-in footer. It reads no company record.",
      "Support form draft and B2 error state: the Support request form now keeps the typed topic, priority and details through background redraws, so a status refresh no longer resets what was typed. If the B2 backup status cannot be read, the Support card says Could not read with the reason and a Refresh button instead of staying on Reading.",
      "Work order review fixes: material name and unit edits on the builder now save onto draft and launched work orders and show on the saved job page. The saved job page material editor changes name and unit with an audit line. The saved job page adds Edit buttons for base rate and measured dimensions, and the duplicate sold-price header button is removed. The AI math refresh wording now says it recalculates totals from current values without wiping manual edits.",
      "Backblaze B2 backup is still not connected on the live site. The owner still needs to create a private Backblaze B2 bucket and a bucket-limited key, then add the server settings in Sites → Secrets before the first encrypted copy can run. No key was requested in chat."
    ]
  },
  {
    id: "tb962",
    date: "Dec 31",
    title: "Work order Edit buttons and instant AI math, AI math refresh, tier delete, request resolve and B2 backup status",
    summary: "Every material line and key figure on the work order screens now has an Edit button, and the work order math updates immediately. The estimate and work order screens also have an AI math refresh button. Owners can delete support tiers, administrators and sales can resolve or reopen support requests, and the Support screen shows the Backblaze B2 off-site backup status.",
    points: [
      "Work order Edit buttons: every material line in the work order builder and on the saved job page has an Edit button for quantity, unit cost or line total, with an optional save-for-every-material checkbox. The materials subtotal, base rate, measured area, pitch and roof type, sold price, highest rate and lowest rate also open editors on the builder, and the job page has Edit buttons for material prices, sold price, highest rate and lowest rate. Every save recalculates materials, sold price, commission, labour pool and auction figures immediately.",
      "Material names and units: on the work order builder an edit can also change a material line name and unit, and the material list shows the edited values. Every work order edit is written into the audit trail on a saved job.",
      "AI math refresh: the estimate summary and the work order builder have an AI math refresh button that recalculates every figure from the current values without wiping manual edits. The math is the built-in estimator calculator and does not call an outside AI service.",
      "Support tier delete: an owner or administrator sees a Delete button on each support tier. Deleting removes the tier for every role and writes an audit line; at least one tier must stay, and Reset puts the three default tiers back. Controls stay admin-only.",
      "Support request resolve controls: administrators and sales see Resolve on an open support request and Reopen on a resolved one. The status, resolver and time save on the office record with a sealed audit line, and administrators and sales keep the full inbox while other roles still see only their own requests.",
      "B2 backup status: the Support screen shows the Backblaze B2 off-site backup status with connected or not connected, the server setting names that are still missing, the store and bucket when connected, and the last copy result. Secret values, keys and the passphrase never appear on the screen."
    ]
  },
  {
    id: "tb961",
    date: "Dec 31",
    title: "Editable material prices and every estimate figure with instant AI math",
    summary: "Every material line and every figure in the estimate portal now has an Edit button. Change a material name, unit, quantity, unit cost or line total, or edit the roof takeoff facts, quote price, package price, installed rate, crew labour and extra lines. The estimate, fees, GST and totals recalculate immediately.",
    points: [
      "Editable material dollar figures: every material line in the in-depth takeoff and every line in the summary Material takeoff has an Edit button. The editor changes the line name, unit, quantity, unit cost or line total, and changing the line total back-calculates the unit cost. A checkbox saves the unit price for that material everywhere: supplier prices, new estimates, quotes and work orders.",
      "Edit button on every estimate figure: measured roof area, pitch, roof type, waste allowance, squares, shingle order quantity and edge runs each have Edit buttons on the roof takeoff. The quote price, each package price, installed rate, crew labour allowance, materials takeoff prices and extra lines also open an editor. Supplier prices has an Edit button on every material row.",
      "Instant AI math: saving an edit or typing a qty, cost, quote price or rate recalculates the material takeoff, extra lines, crew labour, gross margin, package prices, fees, GST and customer total immediately, with a live AI math status note in the summary. The math is the built-in estimator calculator and does not call an outside AI service.",
      "Kept with the estimate: line names, units, quantities, costs and the crew labour override save with the estimate draft and record. Saved supplier prices apply to new estimates and existing estimates that still follow the list price."
    ]
  },
  {
    id: "tb960",
    date: "Dec 31",
    title: "Editable support tiers, support request form and Backblaze B2 reminder",
    summary: "Support tiers can now be edited by an owner or administrator, and every signed-in role can send a written support request from the Support screen. The off-site backup reminder to create a private Backblaze B2 bucket and bucket-limited key is still open for the owner.",
    points: [
      "Editable support tiers: an administrator can edit the Standard, Priority and Enterprise tiers or add a tier on #/support, changing the name, price line, response time and bullet points. Tiers save on the office record and show to every role. A reset button puts back the three default tiers. Saves from other roles keep the office tiers.",
      "Support request form: every signed-in role can send a topic, priority and details from the Support screen. The request gets a reference such as SR-0001, an office alert and a sealed audit line. Administrators and sales see all requests on the Support screen; customers, partners and crew see only their own.",
      "Backblaze B2 reminder: the live site still has no off-site backup store connected. The owner needs to create a private Backblaze B2 bucket with a bucket-limited key and add the host secrets later. Steps are in OFFSITE-BACKUP.md; no bucket or key was created in this build."
    ]
  },
  {
    id: "tb959",
    date: "Dec 31",
    title: "In-app help and training guides, support tiers decided, and audit repair safety",
    summary: "A new Help & training page has short guides by role for the office, crew, partners and customers. Support tiers and response times are published. Audit repair now refuses a missing line and keeps an old event time.",
    points: [
      "Help & training: #/help has 16 short guides across the office, crew, partner and customer roles. Every guide gives a few steps and buttons to the screen where the task happens, with Print and Mark as read saved on the office record. Office accounts see every role's guides so they can train their team; crew, partners and customers see only their own guides.",
      "Support tiers decided and published: Standard is included with every paid seat and aims for a first reply within 1 business day. Priority is $149 CAD per company per month with a first reply within 4 business hours and an onboarding session. Enterprise is $399 CAD per company per month with a first reply within 2 business hours, a named contact and crew training. All run in office hours; no tier includes a 24-hour phone line, and a signed SLA is only by separate written agreement.",
      "TB958 review fixes: audit repair now refuses a deleted or missing line and any changed line, so re-sealing cannot hide a gap. A new line with an old or backdated event time keeps its real time and gets a chainAt place after the sealed chain. Sales users no longer get dead administrator links on the onboarding checklist.",
      "Off-site setup guide: the administrator Help & training guide walks through creating a private S3-compatible bucket (Backblaze B2 example) and adding the six host secrets from OFFSITE-BACKUP.md, then pressing Copy off-site now. No off-site store is connected on the live site yet."
    ]
  },
  {
    id: "tb958",
    date: "Dec 31",
    title: "First-week onboarding checklist, audit chain repair and paid text messages only",
    summary: "A new first-week onboarding checklist walks a new company from setup to its first paid job. The audit trail now puts new lines after sealed lines and repairs a trail that is only out of time order, and text messages stay off until the office sets a Twilio account or a paid Textbelt key.",
    points: [
      "First-week onboarding: #/onboarding groups 18 steps into Day 1 Prepare the office, Day 2–3 Set the work up and Day 4–7 Run and check the first job. Steps tick automatically from the office record when customers, jobs, roles, partners or invoices exist; the rest save as ticks on the office record. Print and Download CSV are on the page, and Company setup links to it.",
      "Audit chain root fix: a new line with an old or backdated time is now stamped just after the newest sealed line before it is hashed, so it cannot slip into the middle of the sealed chain and make later lines look out of place. A check that still finds a chain out of time order can be repaired by an administrator.",
      "Administrator repair action: POST /api/audit/repair re-seals all lines in time order without changing any line text or time, writes an Audit trail repaired line, updates the seal and re-checks the chain. It refuses a changed line, a missing fingerprint or a bad seal so a real change is never hidden.",
      "Text messages now need a site key: the free shared Textbelt key is no longer used. Text messages stay off until the office sets a Twilio account or a paid Textbelt key; GET /api/sms/status shows configured false and provider none until then. The data agreement and questionnaire wording say the same."
    ]
  },
  {
    id: "tb957",
    date: "Dec 31",
    title: "Security questionnaire pack: 100 buyer questions answered with evidence and gaps named",
    summary: "A new public Security questionnaire page answers the 100 questions a buyer sends, grouped into 10 sections. Every answer links to the evidence in this build, and gaps are marked plainly. The pack downloads as a spreadsheet CSV and as plain text.",
    points: [
      "Public questionnaire: #/questionnaire answers 100 questions across company, access, data, hosting, backups, availability, audit, privacy, vendors and development. The same pack downloads from /api/questionnaire.csv and /api/questionnaire.txt.",
      "Honest gaps marked: answers that name something this build does not hold yet carry a Gap named badge, including no SOC 2, no outside penetration test, no SAML, no HIPAA, no signed security policy and no signed uptime service level agreement.",
      "Public read-only access: GET /api/questionnaire, /api/questionnaire.txt and /api/questionnaire.csv need no sign-in and change no records. The page is linked from the Trust page, Security page, Data agreement, Vendor list and sign-in footer.",
      "Facts checked against the build: PBKDF2 password hashes, optional TOTP two-factor, enforced two-factor, OpenID Connect single sign-on, SCIM 2.0, custom roles, 24-month sealed audit trail, 24 hourly and 15 daily backup copies, draft data agreement and 9 named outside services."
    ]
  },
  {
    id: "tb956",
    date: "Dec 31",
    title: "Trust page: the six buyer questions answered with links to the evidence",
    summary: "A new public Trust page answers the six questions a buyer asks, from trusting us with data to support. Each answer states what this build holds and links to the evidence. The gaps are named plainly, and the page downloads as plain text.",
    points: [
      "Public Trust page: #/trust answers six questions: trust with data, who did what, staying up, getting data out, meeting rules and support. Each answer links to the Security page, data agreement, vendor list, data location note, status page, privacy page or office evidence screens.",
      "Honest gaps: the page names what is not held yet, including no SOC 2 report, no outside penetration test, no SAML single sign-on, no directory group roles, no HIPAA, no signed security policy or quarterly scan, no signed uptime service level agreement and no 24-hour telephone support.",
      "Read-only public access: GET /api/trust and GET /api/trust.txt need no sign-in and change no records. The page is linked from Security, Data agreement, Vendor list, Data location, Privacy and the sign-in footer.",
      "Facts checked against the build: chained and sealed audit trail kept 24 months, 24 hourly and 15 daily backup copies, 9 named outside services, one-button export, QuickBooks Online or Xero accounting export, OpenID Connect single sign-on, SCIM 2.0 user setup, custom roles, enforced two-factor and custom retention rules."
    ]
  },
  {
    id: "tb955",
    date: "Dec 31",
    title: "Vendor list with reviews: every outside service, what it holds and when it was last checked",
    summary: "The public vendor list now names every outside service that can touch company data, what each one holds and when it is used. An administrator records a review after checking a service, with the date, their name, a status and a short note. The list matches the draft data agreement, now with Esri (ArcGIS) added for maps, address search and routes.",
    points: [
      "Public vendor list: #/vendors lists all 9 outside services in this build with purpose, data touched and when each is used. The same list downloads as plain text from /api/vendors.txt.",
      "Reviews recorded by the owner: an administrator picks a service, marks No change, Watch or Action needed, and adds a short note. The date and name show on the public list, each review writes an audit line, and the last check dates are kept beside the office settings so a device save cannot wipe them.",
      "Esri added to the data agreement: Esri (ArcGIS) now appears in the subprocessor list and the vendor list for map tiles, satellite roof pictures, address lookup and road routes. The draft agreement date is now 2026-12-31.",
      "Read-only public access: GET /api/vendors and GET /api/vendors.txt need no sign-in and change no records. Only a signed-in administrator can record a review through POST /api/vendors/review; other roles and signed-out requests are refused."
    ]
  },
  {
    id: "tb954",
    date: "Dec 31",
    title: "Owner counter: accounts on file and devices signed in right now",
    summary: "The Access review screen now shows a small read-only counter with two live numbers from the office: how many accounts exist and how many devices are signed in right now. It counts the real sign-in rows on the server, not the old device list, and opening the screen changes nothing.",
    points: [
      "Owner counter: the Access review screen shows accounts on file and devices signed in right now, plus how many accounts hold those open devices. Only a signed-in administrator can see it.",
      "Accurate device count: the server counts open sign-in rows that have not expired and belong to active accounts, including older sign-ins kept in the office record. Expired sign-ins and removed accounts do not count.",
      "Read-only API: GET /api/owner/counts returns the same counts to the signed-in owner only. Other roles and signed-out requests are refused, and reading the counter does not change any record.",
      "Per-person devices: the Devices column in the account list now uses the office count too, so each account shows its open devices from the server."
    ]
  },
  {
    id: "tb953",
    date: "Dec 31",
    title: "Page data restores after sign-in; more page data saved on the server; portals checked",
    summary: "A live production check found page data saved to the server but did not pull back on a fresh device after a slow sign-in. This build fixes that restore path and moves more page data to the signed-in account store: open or closed page sections, the job map street or satellite choice, notification seen history and the Reno deep web switch. Every portal was checked against the server state and row storage.",
    points: [
      "Fresh-device restore fixed: every page draw now pulls the account's saved page data when it has not loaded yet. A slow sign-in, a restored session or a missed sync event no longer leaves the estimator draft, map view or assistant settings on the old device only.",
      "More page data on the server: open and closed sections on each page, the route map street or satellite choice, seen message and alert history, and the Reno deep web switch now save to the account store and restore on another device.",
      "Live production check: the owner signed in on the live site, page data saved with the company record revision unchanged, and a second fresh browser restored it from the server. Test page data was removed after the check.",
      "Portals server check: office, sales, partner, crew and customer portals were checked against the server workspace, row storage and per-account page data, including account isolation and signed-out refusal.",
      "What stays on the device: the offline password vault, payment checkout state, QA undo snapshots, device notification permission and the voice chime volume stay local on purpose."
    ]
  },
  {
    id: "tb952",
    date: "Dec 31",
    title: "Page data saved on the server for every signed-in account",
    summary: "Every portal page now has a server-side account store for the data that used to stay only in the browser. A signed-in person's estimator draft, map view, partner bid costs, Atlas notes and Reno memory, bot and model choice now save on the server and follow the account to another device. Signed-out browsers still keep a local copy, and a short network loss retries quietly.",
    points: [
      "Server account store: a new signed-in-only API saves small page items per account, with size and item limits, account isolation and delete support. Another account on the same office never reads or changes your saved page data.",
      "Estimator draft: the estimate builder now saves its draft on the server as you work. Opening the estimator on another phone or laptop restores the customer, address, measurements and package pick.",
      "Map and partner tools: the jobs map remembers its filter, search, trade, city and view switches for the account. The partner bid calculator remembers each trade's crew cost on the server instead of only on one device.",
      "Assistant memory: Atlas notes and specialist switches, Reno's selected bot and model, and each bot's conversation memory now follow the account across devices. Forget clears the saved memory for that account.",
      "First-time customer sign-in: a customer record created at first sign-in now writes to the office row storage when customer rows already exist, so it stays on file after the next reload."
    ]
  },
  {
    id: "tb951",
    date: "Dec 31",
    title: "Roof estimator, quotes and work orders cleaned up; packages, typed final price and satellite rates fixed",
    summary: "Running several roofing jobs through the estimator and quote portal exposed quote link storage and pricing gaps. This build fixes the quote and work order records, adds clickable Good, Better and Best packages with a typed final pre-GST price and satellite starting rates, and removes the 3D image sections from the estimator and work order for now so both screens are less cluttered.",
    points: [
      "Typed final pre-GST price: typing the final price before GST on the estimate now works back to the rate per square from the measured area, pitch and finish. The rate stays editable after a satellite measure.",
      "Starting rates from satellite: the estimator fills a starting rate of $500 per square in Medicine Hat and $600 per square in Calgary. The rate can be changed by hand after the measurement.",
      "Good, Better and Best packages: the three shingle packages are clickable in the estimator, on the work order and on the customer quote link. A pick updates the price, product and unpaid invoice on the estimate, quote and work order. The office can switch the custom package brand and class setting.",
      "Quote link and portal fix: package picks and signatures on the public quote link now save into the office row storage, so the quote, work order and invoice stay in step after a reload.",
      "Cleaner layouts: the 3D studio card, 3D takeoff and print figures, 3D roof drawings and Send 3D buttons are removed from the estimator and work order for now. The satellite view and dimensioned 2D blueprint stay, and the roof camera approval button now reads Blueprint is good.",
      "Checks: four roofing jobs in Calgary, Medicine Hat, Lethbridge and Red Deer were run through the estimator and quote portal. Desktop and phone layouts had no sideways scroll, package buttons stayed in view, and the public quote link pick and signature came back to the office."
    ]
  },
  {
    id: "tb950",
    date: "Dec 31",
    title: "Route line restored after smoothing change; signed-in Esri preview and map controls verified",
    summary: "A live route window check after tb949 found the drawn road line was missing because the smoothing step received the wrong point shape. This build fixes the point shape so the smoothed road line draws on every route map. The Satellite / Street button stays in a clear corner away from the pins. The signed-in preview still uses the Esri road router.",
    points: [
      "Route line fix: the smoothing step now gets plain point pairs, so the drawn road line appears on the request preview, active route card, route window and trip history map. The line is smoothed with rounded corners, and the pickup and drop-off points stay exact.",
      "Live route window check: the saved route window kept its tiles, line and pins after switching from Street map to Satellite and back. The Satellite / Street button moved to the top-left corner on the phone map and did not cover either pin.",
      "Signed-in route preview: the live request form preview used the Esri World Route road router with no keyless fallback call. Street and Satellite tiles loaded on phone and desktop.",
      "Live store check: active items, category and search filters, and the product page worked with no broken images or page errors."
    ]
  },
  {
    id: "tb949",
    date: "Dec 31",
    title: "Signed-in route previews use Esri roads; smoother driver lines and clearer map controls",
    summary: "A signed-in route preview now uses the Esri World Route road router instead of the keyless fallback. Driver route lines are smoothed so bends look round on a phone screen. The Street map / Satellite button moves to a clear corner so it never covers the pickup or drop-off pin. Live checks verified the signed-in preview, map tiles, map controls and the Tiger Striped Store.",
    points: [
      "Signed-in route preview: the live request form preview called the Esri road router and returned 18.1 km, 20 min and 181 road points with no keyless fallback call. The map drew 8 of 8 street tiles and 8 of 8 satellite tiles, and the street / satellite switch worked both ways.",
      "Smoother driver routes: the drawn road line is smoothed inside the road path. The pickup and drop-off points stay exact and the line never leaves the road corridor. This applies to the request preview, active route card, route window and trip history map.",
      "Map control fix: the Satellite / Street button now picks a corner away from the road line and both pins. On a phone map it no longer covers the destination pin. Map tiles, pins and line stay inside the map frame on phone and desktop.",
      "Live store check: 82 active items showed, category and search filters worked, the product page opened, and no images were broken. The live route map check found no page errors."
    ]
  },
  {
    id: "tb948",
    date: "Dec 31",
    title: "Satellite map switch fixed on route previews; keyless road routes checked live",
    summary: "The Street map / Satellite switch now repaints every route map at once, including the route preview in the request form and saved route windows. Before this fix the switch saved your choice but the map tiles and button did not change. Live checks also confirm the keyless router draws a road line that follows streets, not a straight line from pickup to drop-off.",
    points: [
      "Satellite switch repaint fix: the route map now keeps its route data after the first draw. Pick Satellite or Street map in the request form preview, an active route card or a saved route window and the map repaints right away. The button label and map credit update too.",
      "Live route check: the request form preview looked up two Calgary addresses and drew 403 line points over 18.1 km. The straight line between the same points is about 10.3 km, so the line follows real roads. The line came from the keyless OSRM router because the preview was not signed in.",
      "Esri World Imagery map check: satellite tiles answer with no API key and cache beside the street tiles for offline use. Saved routes keep the layer you picked on that device."
    ]
  },
  {
    id: "tb947",
    date: "Dec 31",
    title: "Tool Delivery, TIGERS PAW-N and Tiger Store sync from customer to administrator; satellite map layer for drivers",
    summary: "Tool Delivery requests, TIGERS PAW-N submissions, offers, layaways and shop buys, and Tiger Store orders now save to the office from customer, partner and crew accounts. The office updates come back to the account. Tiger Store now offers Tool Delivery Driver for same-city orders. The driver route map adds an Esri satellite layer with no API key, and its tiles cache offline with the route.",
    points: [
      "Tool Delivery sync: a customer, partner or crew request now reaches the office Tool Delivery desk. Office distance confirmation, driver assignment and signatures come back to the account. An approved driver sees open jobs, can accept one and sign pickup and drop-off. Office rate, payout and approval fields stay on the office copy.",
      "TIGERS PAW-N sync: a customer submission reaches the office desk. The office offer comes back to the seller, and the seller can accept, sign, send Canada Post proof, buy from the shop and start or pay a layaway. Offers, funding and loan statuses stay under office control.",
      "Tiger Store sync: a customer or partner order reaches the office and lowers shelf stock. The customer sees their own orders, cart, gift cards and saved addresses. Other customers never see those rows.",
      "Tool Delivery in Tiger Store: the cart now has a delivery method choice. Pick Tool Delivery Driver when the delivery city matches Calgary. Checkout creates a flat $100 + GST $5 = $105 Tool Delivery job with the order reference, so the office and drivers see it beside store orders. Tiger Striped keeps $20 and the driver gets $80.",
      "Satellite route map for drivers: every route map has a Street map / Satellite switch. Satellite uses Esri World Imagery, which needs no API key. The service worker caches both street and satellite tiles, so a saved route still opens with no service. The route line uses rounded joins and geometric precision for a cleaner drive view."
    ]
  },
  {
    id: "tb946",
    date: "Dec 31",
    title: "Material Buy Back split timing clarified in the terms and office request card",
    summary: "Every Material Buy Back place that shows the $20 / $80 split now says it applies only when Tiger Striped accepts the materials and the driver makes the delivery. A declined request has no fee, no driver and no payout. This covers the terms and conditions, the office request card, the fee receipt and the fee paid messages.",
    points: [
      "Terms section 5: Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts the material and the driver makes the delivery. If Tiger Striped declines the request, there is no fee, no driver and no payout.",
      "Office request card: the Delivery line now says the $105 is paid by the partner only if accepted and delivered. The $20 / $80 split applies only then. A declined request has no fee, no driver and no payout.",
      "Fee receipt, fee paid notices and the Tool Delivery job note now say the driver gets $80 only when the driver makes the delivery."
    ]
  },
  {
    id: "tb945",
    date: "Dec 31",
    title: "Material Buy Back fee note clarified: no fee, no driver and no payout when declined",
    summary: "The Material Buy Back delivery fee note now says Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts the materials and the driver makes the delivery. A declined request has no fee, no driver and no payout. The same wording is used in the delivery picker, status notes and submission message.",
    points: [
      "Clear decline rule: the fee note, Tool Delivery Driver choice, picked-driver note and send confirmation now say a declined request has no fee, no driver and no payout.",
      "Clear split timing: Tiger Striped keeps $20 and the driver gets $80 only when Tiger Striped accepts and the driver makes the delivery. With no delivery, neither is paid."
    ]
  },
  {
    id: "tb944",
    date: "Dec 31",
    title: "Material Buy Back: partner pays $105 only if accepted, condition photos, load check, quick material picker and owner invoices",
    summary: "Material Buy Back now works as a reviewed deal. The partner attaches condition photos, picks materials, brand and colour quickly, adds notes and passes a truck box and legal load check using Alberta pickup load rules. Tiger Striped accepts or declines. If accepted and Tool Delivery Driver is chosen, the partner pays the flat $100 + GST $5 = $105 delivery fee before the driver takes the materials; Tiger Striped keeps $20 and the driver gets $80. If declined, the partner pays $0. After drop-off Stripe pays the partner 50% of the accepted material value plus GST. The partner page now sends PDF invoices and receipts to Tiger Striped; they go to gutterwatermouse@gmail.com and create owner notifications on site.",
    points: [
      "Partner pays the delivery fee only if accepted: the $105 Tool Delivery charge is now paid by the selling partner after Tiger Striped accepts the materials. A declined request costs the partner $0. The step 3 delivery card and terms now say this plainly.",
      "Condition photos and notes: the partner attaches 1 to 6 condition photos of the material and writes notes for the office. Office review cards and the partner request list show the photos, notes and load check.",
      "Quick material picker: a dropdown bar picks the roofing material, brand, colour and quantity in one step, fills the matching material card and adds it to the return. The full 17-material list stays available.",
      "Truck box and legal load check: the partner confirms the load fits inside the truck box, enters box length, longest piece, width and overhang, and confirms payload, GVWR/axle limits, secure tie-downs and the 300 mm flag for overhang of 1.5 m or more. Rules come from Alberta Vehicle Equipment Regulation ss. 16, 65 and 66, the federal GVWR/GAWR label rule and NSC Standard 10, with source links in the form. The server also refuses loads that do not fit or are over 2.6 m wide or over payload.",
      "Office accept or decline: the office reviews each request, can lower accepted quantities per material, then accepts or declines. Accepting makes the $105 fee due when Tool Delivery Driver was chosen; the office can also record a cash or e-transfer fee. Drop-off confirmation is blocked until the request is accepted and any fee is paid.",
      "50% payout on accepted material: the partner is paid 50% of the accepted material value plus 5% GST by Stripe after drop-off. Accepted quantities update the stock ledger, filing, partner book and Tiger Striped books.",
      "Partner invoices and receipts as PDF: the partner page has buttons to invoice finished work, invoice a Material Buy Back that Tiger Striped bought, and send receipts for buyback payouts, finished work and the $105 delivery fee. Each PDF is emailed to the owner at gutterwatermouse@gmail.com, stored on site and shown in the office owner notifications list with a PDF download button."
    ]
  },
  {
    id: "tb943",
    date: "Dec 31",
    title: "Phone layout fixes on Material Buy Back and Tool Delivery driver payout explained",
    summary: "Material Buy Back now fits the 390px phone screen cleanly: the driver buttons and payout note use compact type and the full card width, and the quick buttons sit in two columns at the top. Tool Delivery now explains the driver payout in plain words on the portal and in the request form. The delivery screens were checked at the 390px phone width.",
    points: [
      "Material Buy Back phone layout: the Step 3 delivery card now uses the full width of the return builder, so the option buttons and payout note are wider. Each option button has a short heading, a separate price line and compact description text. The driver payout note is now a short bulleted list at a readable size and weight.",
      "Top driver buttons: the Use Tool Delivery Driver, I drive it myself and Refresh buttons at the top of the return builder no longer stack as three tall full-width bars. The two delivery buttons share one row and Refresh sits below them, so the card head is shorter on a phone.",
      "Tool Delivery payout explained: the Tool Delivery portal now has a Driver payout explained note. A per-km job pays the driver the distance charge (km x city rate) plus $35 pickup labour and $35 drop-off labour. Example: 10 km at $1.91/km = $19.10 + $70 = $89.10. A flat same-city job from Tiger Market, TIGERS PAW-N or Material Buy Back pays the driver $80 from the $105 total and Tiger Striped keeps $20.",
      "When the driver is paid: after all four signatures on file and no damage or shortage note. A damage or shortage note holds the payout for office review. When the tools move to a new job site, the payout is released on job completion. Otherwise the office marks the driver paid. Tiger Premium lowers the Tiger Striped fee only. The driver payout stays the same. The request form also explains the driver payout.",
      "Delivery screens on a 390px phone: Material Buy Back partner and office, Tiger Market delivery options, TIGERS PAW-N sign window delivery choices, the Tool Delivery portal and the Tool Delivery request form were checked for sideways scroll and cramped text. The phone browser check now covers the Material Buy Back layout sizes and the Tool Delivery payout note."
    ]
  },
  {
    id: "tb942",
    date: "Dec 31",
    title: "Material Buy Back driver buttons, driver payout note and clean delivery option words",
    summary: "Material Buy Back now has Use Tool Delivery Driver and I drive it myself buttons, with a clear note that explains the driver payout. The delivery option cards in Tiger Market, TIGERS PAW-N and Material Buy Back no longer use the carved caps button font that squished the words on a phone.",
    points: [
      "Material Buy Back buttons: the return builder now uses buttons like Tiger Market and TIGERS PAW-N. Press Use Tool Delivery Driver to pick the same-city flat $100 + GST $5 = $105 delivery, or press I drive it myself. The buttons sit in Step 3 and at the top of the return builder. A hidden field holds the saved choice, so the button you press is the option that saves.",
      "Driver payout explained: the flat $105 delivery is separate from the buy-back payout and is not taken off it. Tiger Striped pays the delivery and keeps $20. The driver gets $80, paid when the run is complete with all four signatures on file and no damage or shortage note. A damage or shortage note holds the $80 for office review. The partner payout is still 50% of new cost plus 5% GST by Stripe after the office confirms drop-off.",
      "Delivery option words fixed: the delivery option cards in Tiger Market, TIGERS PAW-N and Material Buy Back are content buttons, not action buttons. A global button style was giving them the carved caps font, forced capitals and a narrow text column. They now use the normal readable font and wrap across the full card, so no words sit squished to one side.",
      "Same city only: Tool Delivery Driver needs the job city and the yard city to match. If they do not match, the app shows the Same city only message and keeps the self-drive option.",
      "Phone check: npm run test:delivery-driver-buttons now covers Material Buy Back at the 390x844 phone width. It checks the option buttons, the hidden saved method, the flat delivery job, the driver payout note, the readable option font and no sideways scroll in all three portals."
    ]
  },
  {
    id: "tb941",
    date: "Dec 31",
    title: "Office override name fix and map save audit fixes",
    summary: "A check-in override in the office now logs the signed-in office account name instead of the typed signature name. The audit of tb939 found three map save gaps and all are fixed: a new modal map or resized map now warms its own tiles, a forced save no longer waits a second 8 second budget behind a slow save, and the service worker 8 second tile timeout now also covers a tile that stalls after its headers arrive.",
    points: [
      "Office override name: the request override log and audit row now name the signed-in office account. The typed signature name is still saved on the request and in the override entry as the signed name. The pickup and drop-off override paths both use the office account name.",
      "Modal and new map size: the save job now includes every planned tile URL in its job signature. Opening a saved route map or changing the map size while a save is still running starts a new save for the new tiles, so the new map is not left out.",
      "Forced save time: pressing Save map or starting a newer save now starts at once and does not wait behind a slow warm. Each save keeps its own 8 second limit, and the older save cannot overwrite the newer status or snapshot.",
      "Service worker body timeout: the tile fetch timeout now stays active while the tile body downloads. A tile server that sends headers and then stops sending the picture is cut off at 8 seconds, so the saved copy or fallback stripes show.",
      "New checks: unit tests cover the office account name, a modal map added during a save, a forced save during a slow save, and a stalled tile body. The phone viewport live review checks the override log on the live site."
    ]
  },
  {
    id: "tb940",
    date: "Dec 31",
    title: "Delivery driver buttons in Tiger Market and TIGERS PAW-N",
    summary: "Tiger Market and TIGERS PAW-N now have buttons to choose the Tool Delivery Driver. Sold Tiger Market items show a Use Tool Delivery Driver button that opens delivery options with the driver already picked. TIGERS PAW-N sent offers show a Use Tool Delivery Driver button, and the sign window has clear Canada Post and Tool Delivery Driver choice buttons.",
    points: [
      "Tiger Market buttons: delivery options are now buttons, not small radio circles. Press Use Tool Delivery Driver to pick the same-city flat rate of $100 + GST $5 = $105. Sold rows and sold item details show a Use Tool Delivery Driver button beside Delivery options. The saved option comes from a hidden field, so the button you press is always the option that saves.",
      "TIGERS PAW-N buttons: a sent offer shows Accept, Use Tool Delivery Driver and Decline. The sign window has a Use Canada Post button and a Use Tool Delivery Driver button, and the next-step note changes to match your pick. This also fixes an old bug where the driver choice was never read when the contract was signed.",
      "Same city only: Tool Delivery Driver needs the seller and buyer cities to match Calgary. Pick the button, enter matching cities, then save or sign. If the cities do not match, the app shows the Same city only message.",
      "New browser check: npm run test:delivery-driver-buttons clicks the new buttons in both portals, checks the selected state and hidden field, and signs a TIGERS PAW-N contract with the Tool Delivery Driver to create a flat delivery job."
    ]
  },
  {
    id: "tb939",
    date: "Dec 31",
    title: "Route map slow tile and failed tile fixes",
    summary: "A live test with slow tiles and one failed tile found three gaps. Fallback stripes now clear when a late tile loads. A tile fetch that times out still counts as covered by a saved parent tile. A slow map save finishes within 8 seconds instead of showing Saving map for a minute, and two renders no longer start duplicate save jobs.",
    points: [
      "Offline stripes: a late tile that finally loads, or a tile filled from a saved copy, now clears the stripes only when every tile on the map has a picture. One loaded tile can no longer hide a missing tile, and a missing tile no longer leaves stripes behind a complete map.",
      "Slow route save: a map save stops waiting after 8 seconds of slow or failed tile fetches. A tile that times out counts as covered when a saved parent tile exists, so the route stays Offline ready. A tile with no saved copy counts as missing.",
      "No duplicate save jobs: two renders of the same route no longer start a second map save that waits behind the first one. The Offline ready status no longer sits on Saving map... while slow tiles are pending.",
      "One failed tile: a live check on the live site made one tile fail, all tiles fail, and all tiles slow. With no saved copy the map shows stripes for the missing tile and still draws the route line and pins. With a saved copy the map shows the saved tile.",
      "New live test: npm run test:tool-delivery-slow-tiles-live checks a slow tile, one failed tile, all failed tiles and saved copy fallback on the live site. The service worker 8 second tile timeout has its own unit test."
    ]
  },
  {
    id: "tb938",
    date: "Dec 31",
    title: "Offline map cache gaps, office override sign-in and slow tiles",
    summary: "Saved route maps now fill a missing tile from a saved lower-zoom parent tile, so cache gaps show map tiles instead of empty stripes. Office check-in overrides need a signed-in office account. Slow map tiles time out and use the saved copy.",
    points: [
      "Cache gaps: when an exact route tile is not saved, the map fills that box from a saved parent tile one or two zoom levels out, cropped to the exact tile box so there is no seam. The route warm also saves those parent tiles and more map widths, so the active route card and the saved route modal have coverage.",
      "Offline status: a saved parent tile counts as coverage for the route. A route with one missing exact tile still reads Offline ready when its area can be drawn from a saved parent tile.",
      "Override login: an office check-in override now needs a signed-in office account. A signed-out browser that still carries an office role can no longer release a pickup or accept a drop-off, and the message says to sign in to the office account.",
      "Slow tiles: a map tile that is still blank after 10 seconds loads the saved tile copy instead. If no saved copy exists, the map shows the offline fallback stripes after a second wait. The service worker stops a slow tile request after 8 seconds and returns an error so the page can use its saved copy or fallback stripes without waiting.",
      "The phone offline test covers the parent tile fill and the signed-out override refusal. The slow tile checks and stripe fixes are covered by the live slow tile test added in tb939."
    ]
  },
  {
    id: "tb936",
    date: "Dec 31",
    title: "Same-city Tool Delivery Driver, offline map fixes and test scripts",
    summary: "Tiger Market, TIGERS PAW-N and Material Buy Back now offer the Tool Delivery Driver option when the buyer and seller are in the same city. The flat rate is $100 plus GST ($5) = $105. Tiger Striped keeps $20 and the driver gets $80. The offline map cache audit fixes are included.",
    points: [
      "Tiger Market: the Delivery options screen adds Tool Delivery Driver when the buyer and seller city match. The contract shows the flat $100 + GST $5 = $105 rate, $20 Tiger Striped and $80 driver, and the sale creates a Tool Delivery job.",
      "TIGERS PAW-N: when the seller city matches the Tiger Striped receiving city (Calgary), the contract signing screen offers Canada Post or same-city Tool Delivery Driver. Tool Delivery creates the flat-rate job and skips the Canada Post fee and fronting fee.",
      "Material Buy Back: partners can choose Tool Delivery Driver when the work order city matches the selected yard city. The server rejects a mismatch, the flat $100 + GST $5 = $105 rate is recorded, and a Tool Delivery job is created.",
      "Offline saving explained: the driver saves the route snapshot and map tiles on the device before the run. The route line, pins and map tiles open with no service. The snapshot stays for up to 8 routes, the map tile cache holds up to 320 tiles, and the saved map is removed when the device is reset.",
      "Offline audit fixes: Device reset now removes Tool Delivery route snapshots and saved map tiles. A new route size, modal map or forced save no longer gets dropped by an old in-flight save, and an older save cannot overwrite a newer route. Tile fetches time out after 15 seconds and failed images retry after the cache fills. Saved route tiles are protected from global eviction and a route that loses tiles no longer shows Offline ready. Saving again updates the saved time, and completed or reassigned jobs remove their saved map.",
      "Check-in fixes: the drop-off office override now logs the office actor, and an office pickup override with an unconfirmed geofence is logged. New npm test scripts run the flat-delivery unit test, audit browser test, check-in browser test, guards browser test, offline browser test and live review."
    ]
  },
  {
    id: "tb935",
    date: "Dec 31",
    title: "Tool Delivery offline map and active route cache",
    summary: "Active Tool Delivery routes now save their map tiles and route snapshot on the device. Drivers can open the active route and see the saved map tiles, route line and pins with no service.",
    points: [
      "The Driver desk shows an Active route card for each active assigned job. It has Open active route and Save map for offline buttons and an offline status pill.",
      "Active route map tiles from Esri World Street Map save in a bounded on-device cache (up to 320 tiles), and the route snapshot saves for up to 8 active routes. The service worker handles cached map tiles and the page falls back to the saved tile cache when a tile cannot load.",
      "When service is off, map tiles load from the saved cache and the route line, pins and metrics still draw from the saved route. The status pill reads Offline ready, Offline map partial or Map not saved. Offline ready now covers the exact size of the drawn map, and device storage errors show Map not saved.",
      "Office check-in overrides now write a check-in override log entry with the latest check-in detail, signer and time. The request check-in log shows the office override line.",
      "Focused unit tests cover the tile plan, route snapshot cache and service worker tile cache. Local phone 390x844 and desktop checks reload with the network off and open the active route and route modal with cached map tiles, route line and pins."
    ]
  },
  {
    id: "tb934",
    date: "Dec 31",
    title: "Tool Delivery route and trip access guards fail closed",
    summary: "Route and trip history guards now fail closed if the access helper is missing. A missing helper cannot open a saved route or trip map.",
    points: [
      "The saved route action in Tool Delivery now stops with a Route access unavailable message when the route access helper is missing. It does not open the route map.",
      "The trip history action now stops with a Trip access unavailable message when the trip access helper is missing. It does not open the trip map.",
      "The Trip history card renderer also hides precise trip data when the access helper is missing or no signed-in view is present. Existing office, requester and assigned driver access rules are unchanged.",
      "Focused unit tests cover missing access helpers, denied users and allowed office, requester and assigned driver access."
    ]
  },
  {
    id: "tb933",
    date: "Dec 31",
    title: "Tool Delivery check-in precision, driver alerts on Today and check-in stage rules",
    summary: "Tool Delivery check-ins now respect the saved route address precision, the assigned driver sees driver alerts on Today, and check-in actions reject out-of-stage check-ins.",
    points: [
      "Check-in geofence uses the saved route address precision. Only an exact address match is compared; a street-level or unknown saved route point saves the check-in time without a false outside alert.",
      "Driver stop and outside-geofence alerts now appear on Today for the assigned driver as well as the bell. Other drivers, partners and customers still do not see them.",
      "Check-in actions now enforce the same stage rules as the Driver desk buttons. Drop-off check-in is rejected until both pickup signatures are on file, and pickup check-in closes after pickup release or when drop-off starts.",
      "Pickup release and drop-off actions reject out-of-order or repeated signatures, and the check-in gates fail closed if the rules module is missing. Focused unit tests cover saved precision, the Today alert filter for the assigned driver, and rejected out-of-stage check-ins."
    ]
  },
  {
    id: "tb932",
    date: "Dec 31",
    title: "Tool Delivery privacy, phone tracking watchdog and check-in rules",
    summary: "Tool Delivery location data is limited to the office and the assigned driver. A 20 second location check helps still phones record stops, check-ins now gate pickup release and drop-off signing, and the phone request card is easier to read.",
    points: [
      "Stop alerts, outside-geofence alerts, trip history, trip maps and saved trip points are visible only to Tiger Striped office roles and the assigned driver. Customers and partners no longer see precise trip points, check-in distances or driver alert details.",
      "Opening a saved route or trip history now checks ownership. Trip history and maps open only for the office or the assigned driver. A saved route opens only for the office, the requester or the assigned driver.",
      "While a trip is active, the browser asks for a location fix every 20 seconds when watchPosition is quiet. This keeps stop detection working when the phone sits still. The check stops when tracking ends.",
      "Check-in rules: pickup release needs an inside pickup check-in, drop-off signing needs a drop-off check-in, and an outside check-in alerts the office and blocks the signature unless the office overrides it. Only saved route points or an exact address match are used for the geofence, so a coarse street lookup cannot create a false outside alert.",
      "The phone request card uses compact padding, stacked route and signature rows and full-width buttons so text has more room. Tool Delivery tracking code is split into smaller modules, and focused unit tests cover stop timing, geofence checks, access rules and Esri route parsing."
    ]
  },
  {
    id: "tb931",
    date: "Dec 30",
    title: "Tool Delivery trip history, geofence check-ins, stop alerts and route pricing",
    summary: "Completed Tool Delivery runs keep every saved trip with its points, km driven and route map. Drivers check in inside a 150 m geofence, stops alert the office, and route km and pickup time set the price and ETA.",
    points: [
      "Each request with a saved trip has a Trip history card with an Open trip map button. The map shows the saved route line and location points, with km driven, point count, stops and the full saved point list. Completed runs keep earlier trips too.",
      "The Driver desk has a Site check-in geofence card. Check in at pickup and drop-off compares the device location with the saved route address. A check-in inside 150 m passes; an outside check-in is saved and alerts the office. The request shows both check-ins.",
      "When a tracked vehicle stays in one small area for 2 minutes, the trip saves a stop and the office gets one stop alert with the driver, time, place and distance from pickup or drop-off.",
      "The saved request route has an Open saved route button. The route preview ETA is now set from the requested pickup time, and the route distance in km sets the price, driver payout, fee and customer total on new requests.",
      "Road routing now uses Esri World Route through the app server. If the server has no Esri routing key, the route preview falls back to the public OSRM route service so quotes still work."
    ]
  },
  {
    id: "tb930",
    date: "Dec 30",
    title: "Driver tracking for Tool Delivery active runs",
    summary: "Drivers can share vehicle location points on an active run. Tool Delivery and the office Job map show the latest point and km driven, and tracking keeps working offline.",
    points: [
      "On the Driver desk, each active job has a Driver tracking card. Tap Start trip tracking to share vehicle location points for that run. It shows km driven, the latest point, the time and the number of saved points.",
      "The office sees every active run in a Driver tracking card on Tool Delivery. The Job map also shows the driver's latest point as a teal T pin and the saved trip as a trail, with a tracking card for the latest point and km driven.",
      "Points and the km driven save on the device with the request trip. In No service mode or offline, tracking stays on and saves points locally; they sync to the office when service returns. Tap End tracking when the run ends."
    ]
  },
  {
    id: "tb929",
    date: "Dec 30",
    title: "Esri map and route preview on Tool Delivery requests",
    summary: "A new request now shows the pickup-to-drop-off route on an Esri map, with distance in km, drive time and ETA, and the route is saved with the request.",
    points: [
      "Type the pickup and drop-off addresses in the request form. The route preview finds both addresses, draws the road route on an Esri World Street Map with A and B pins, and shows the distance in km, drive time and ETA (leaving now).",
      "Send the request and the route preview is saved with it. The request card shows the saved map and numbers again without looking them up a second time.",
      "The map tiles and address lookup use Esri services. The road line, drive time and ETA come from the public OSRM driving route service because the app has no Esri Routing key yet."
    ]
  },
  {
    id: "tb928",
    date: "Dec 30",
    title: "Driver and date range in the Tool delivery PDF file name",
    summary: "When the Driver filter is on, the Tool delivery accounting PDF file name now includes the driver's name and the payout date range.",
    points: [
      "With the Driver filter on and dates set, the PDF is saved as Tiger-Striped-Accounting-<driver>-<from>-to-<to>.pdf, for example Tiger-Striped-Accounting-bea-roadrunner-2025-01-01-to-2027-12-31.pdf.",
      "When only the Driver filter is on and no dates are set, the name ends with all-dates, for example Tiger-Striped-Accounting-bea-roadrunner-all-dates.pdf.",
      "With Driver on All drivers, the PDF file name stays Tiger-Striped-Accounting-<today>.pdf. The inside of the PDF is unchanged."
    ]
  },
  {
    id: "tb927",
    date: "Dec 30",
    title: "Driver name in the payouts CSV file name",
    summary: "When the Driver filter is on, the Tool delivery payouts CSV file name now includes the selected driver's name.",
    points: [
      "A driver-filtered CSV is saved with the driver name in the file, for example Tiger-Striped-tool-delivery-payouts-bea-roadrunner-2025-01-01-to-2027-12-31.csv.",
      "The file name carries the driver name and the payout date range, so two exports for different drivers or dates do not overwrite each other.",
      "With Driver on All drivers, the CSV file name stays as before."
    ]
  },
  {
    id: "tb926",
    date: "Dec 30",
    title: "Accounting PDF clearly shows the selected driver filter",
    summary: "When the Driver filter is on, the accounting PDF now names the driver in the Tool Delivery payouts heading, the summary and the driver totals.",
    points: [
      "The Tool Delivery section heading now reads TOOL DELIVERY DRIVER PAYOUTS — DRIVER FILTER: with the selected driver's name.",
      "A note under the heading says the report is filtered to that driver, and the Payout summary adds a Driver filter line that names the driver and says only this driver's payouts are included.",
      "The Driver totals heading and footer also name the driver, so the PDF cannot be mistaken for the whole report."
    ]
  },
  {
    id: "tb925",
    date: "Dec 30",
    title: "Driver filter on the Tool delivery payouts report",
    summary: "The Tool delivery payouts report now has a Driver filter next to the From and To dates.",
    points: [
      "Pick a driver from the Driver list and apply the filters. The report then shows only that driver's payouts. Leave it on All drivers to see every driver.",
      "The driver filter works with the payout date filter. The Payout summary, totals, Driver payout totals, both payout tables, CSV and PDF all follow the same driver and dates.",
      "When a driver is picked, the Payout summary adds a Driver line and says Driver filter on. Clear filters brings back every driver and every payout date."
    ]
  },
  {
    id: "tb924",
    date: "Dec 30",
    title: "Payout summary in the PDF, date ranges with years, phone check with the filter on",
    summary: "The Tool delivery payouts report now shows the year in every payout date range, puts the payout summary in the accounting PDF, and keeps the summary easy to read on a phone with the date filter on.",
    points: [
      "The payout date range now shows the year, for example Jan 1, 2026 to Dec 31, 2026. The summary card, date filter badge, tables, CSV and PDF use the same range.",
      "The accounting PDF now has a Payout summary with total payouts, completion payout count, manual payout count and the date range, before the payout breakdown and job table.",
      "With the date filter on, the phone report stacks each summary line as a label above its value, so the total, counts and full date range wrap cleanly and fit the screen."
    ]
  },
  {
    id: "tb923",
    date: "Dec 30",
    title: "Compact payout summary at the top of the Tool delivery payouts report",
    summary: "The Tool delivery payouts report in Accounting now opens with a compact payout summary you can read on a phone.",
    points: [
      "The top of the report now shows total payouts, the completion payout count, the manual payout count and the active date range in one short card.",
      "The summary follows the payout date filter and sits above the filter card, so the figures and dates are the first thing you see.",
      "Each line reads as a label on the left and its value on the right, so it stays easy to read on a phone."
    ]
  },
  {
    id: "tb922",
    date: "Dec 30",
    title: "Faster pictures plus a fuller Tool Delivery payouts report",
    summary: "Pages and photos now load much faster. The Tool delivery payouts report in Accounting also gains a driver totals summary, a payout date filter, work order links, CSV export and a place in the accounting PDF.",
    points: [
      "Store and page photos were shrunk to web size. The product and job photos fall from about 75 MB to under 8 MB together, with no visible change on screen. Pictures and the app files now show from the phone's saved copy at once on a return visit, and pictures below the fold wait until they are scrolled into view.",
      "The Tool delivery payouts report now has a payout date filter with From and To dates. The totals, both payout tables, the driver summary, the CSV and the PDF all follow the dates you pick. Clear the filter to see every payout date again.",
      "A new Driver payout totals card sums each driver's completion payouts, manual payouts and total paid, with the count of payouts and the last paid date. New summary cards show total payouts, paid on completion, paid manually and drivers paid.",
      "Each job row in the report now links to its work order when the job address matches a work order, or when the job already stores a work order number. The report exports to CSV with both payout types and totals, and it is included in the accounting PDF export."
    ]
  },
  {
    id: "tb921",
    date: "Dec 30",
    title: "Manual Tool Delivery payouts now listed separately",
    summary: "The Tool delivery payouts report in Accounting now has a separate Manual payouts section for driver payouts the office marked paid by hand.",
    points: [
      "A new Manual payouts section sits below the completion payouts in the Tool delivery payouts report. It is labelled Manual with a manual badge and shows the date paid, the Tool Delivery job, the driver and the amount paid.",
      "The section shows the total paid manually at the bottom. Completion payouts stay in their own table above, so the two kinds of payout do not mix.",
      "Only payouts the office marked paid by hand are in the Manual section. Held payouts that are not paid yet stay out of both tables."
    ]
  },
  {
    id: "tb920",
    date: "Dec 30",
    title: "Accounting report: Tool Delivery driver payouts released on completion",
    summary: "Accounting has a new Tool delivery payouts report. It lists every Tool Delivery driver payout released automatically on job completion, with the Tool Delivery job, the driver and the amount paid.",
    points: [
      "The new Tool delivery payouts tab in Accounting lists each completion payout with the date paid, the Tool Delivery job and route, the driver and the amount paid.",
      "The top of the report shows the total paid on completion, the number of delivery jobs and drivers paid, and the latest completion payout. The table ends with the total paid on completion.",
      "Only payouts released automatically when the job was completed for a new job move are listed. Payouts the office marked paid by hand are not in this report. The same amounts post to 5110 Tool delivery driver pay and 1000 Cash in the journal."
    ]
  },
  {
    id: "tb919",
    date: "Dec 30",
    title: "Tool Delivery: $35 pickup and drop-off labour, driver payout on completion, partner payout deduction",
    summary: "Tool Delivery driver pickup labour and drop-off labour are now $35 each ($70 total). A clean tool delivery moving tools to a new job releases the driver payout when the job is completed. When a partner books tool delivery, the charge is added up and taken off the partner's payout, paid to Tiger Striped, posted to Tool Delivery on the books, and a receipt goes to the partner.",
    points: [
      "Driver pickup labour is $35 and drop-off labour is $35, so driver labour is $70. The driver is paid the distance charge plus the $70 labour. Tiger Striped keeps 25% of the distance charge plus 15% of the $70 labour ($10.50).",
      "When the tools are moving to a new job site, the driver payout is released automatically when the buyer signs drop-off acceptance and all four signatures are complete. A damage or shortage note holds the payout for review. Unchecking the new-job box keeps the office Mark driver paid step.",
      "When a partner books tool delivery, the completed delivery charge is taken off what Tiger Striped owes the partner on their next contractor payout, from the job page or a partner invoice. If the partner used it two or more times, all the completed charges are added together and subtracted once.",
      "A tool delivery deduction receipt lists every ride, the driver payout, the Tiger Striped fee and the customer total for each ride, the total added up, the payout before and after, and the net deposit. It is filed in the partner's payment papers and Documents, and the partner gets an alert.",
      "The books now carry Tool delivery revenue (4280), Tool delivery driver pay (5110) and tool delivery charges clearing (2350). The partner payout entry credits the clearing account for the deduction; each ride clears it to Tool delivery revenue; and the driver payout debits Tool delivery driver pay and credits cash."
    ]
  },
  {
    id: "tb918",
    date: "Dec 30",
    title: "Tool Delivery driver labour fee cut to 15%",
    summary: "The Tiger Striped fee on delivery driver labour is now 15% instead of 40%. The fee on the distance stays at 25%, and the driver payout does not change.",
    points: [
      "Tiger Striped takes 15% of the $100 driver labour on every tool delivery job. That is $15 on the $50 pickup labour and $50 drop-off labour, down from $40.",
      "The fee on the per-kilometre distance stays at 25%. The driver is still paid the per-kilometre charge plus the full $100 labour.",
      "The estimates, request cards, acceptance contract and driver agreement PDFs all show the new 15% labour fee. Tiger Premium members still get 15% off the whole Tiger Striped fee."
    ]
  },
  {
    id: "tb917",
    date: "Dec 30",
    title: "New Tiger Striped Store storefront photo in 4K",
    summary: "The Tiger Striped Store page opens with a new photorealistic storefront photo. It shows a black and orange big-box store with a large copper and black TS logo where the store sign goes, Store below it, and smiling people walking in and out with shopping bags and tools.",
    points: [
      "The top photo on the Tiger Striped Store page is now a wide, photo-realistic black and orange storefront built like a big-box store, with orange roof trim and orange-framed glass entrance doors.",
      "A large copper and black TS logo with tiger stripes sits high on the front wall where the store sign goes, and the word Store is directly below it in bold white letters.",
      "Smiling people walk in and out of the doors carrying shopping bags, toolboxes and a power drill. Cars fill the parking lot under a clear evening sky.",
      "The full 4K photo is saved at photos/store-storefront-4k.jpg. The page uses a smaller web copy so the page still opens fast."
    ]
  },
  {
    id: "tb916",
    date: "Dec 30",
    title: "Crew bundle graphs with click-to-note reasons, and Tiger Market live chat and delivery contracts",
    summary: "Every crew member gets a 7, 14, 30, 60, 120, 240 and 365 day bundle installation graph, with daily amounts and a note on any bar or day to explain why it went higher or lower. Tiger Market auctions now have live chat, and a sold item has pickup, drop off, Canada Post Regular Parcel or Canada Post Xpresspost delivery, with names and addresses, a TBD Canada Post price, and a buy and sell and delivery option contract signed by both parties.",
    points: [
      "Crew graphs: open a partner card or the worker portal to see each crew member's rolling bundle totals for 7, 14, 30, 60, 120, 240 and 365 days, plus a 14 day daily strip. Each window is compared with the prior equal period, and an automatic reading names the top jobs and busiest day.",
      "Click any bar or day amount to open a note window. It shows the automatic reading and lets the crew member, partner or office write why the amount went higher or lower. Notes save with that crew and exact day or window and show on the partner card, worker portal and office copy.",
      "Tiger Market live chat: every live auction card has a chat box and message count. Open chat to read the whole thread; messages show on the card for everyone signed in and refresh live while the auction runs. Chat closes when the item sells, and the record stays with the sale.",
      "After a sale: buyer and seller choose pickup in person, drop off in person, Canada Post Regular Parcel or Canada Post Xpresspost. Each side enters their own name and address; the office can edit either side. Pickup and drop off have no shipping charge; Canada Post shipping price is TBD via Canada Post until the quote.",
      "Buy and sell and delivery option contract: the contract sets out the parties, item, price, condition, title, delivery option, Canada Post TBD quote approval, packing, risk, claims, defaults, Tiger Striped's role and Alberta governing law. Each party signs by typing their name and agreeing in their own account. Changing the option or an address clears both signatures so both sign again.",
      "Saved in the portals: sold items and their delivery status, option, price label and contract signatures show in the buyer and seller Market sections and in the office Market ledger, where the office can also update delivery details and view the signed contract."
    ]
  },
  {
    id: "tb915",
    date: "Dec 30",
    title: "Subscription invoices and receipts, and a unique top photo on every page",
    summary: "Subscription billing now makes a due invoice for each month and a numbered receipt when it is paid. Every screen also gets its own wide top photo that matches the page, and no two screens share the same picture.",
    points: [
      "Partner cards, outside partner cards and the sales desk show the current subscription invoice with its due date and status. A due invoice has a Download due invoice PDF button; the company, month, seat plan, GST and total are on the sheet.",
      "When a partner pays from partner funds, or the office runs subscription billing, the invoice is marked paid and a numbered receipt is saved with the payment. The partner card, sales card and the office Subscriptions page list receipts with a Download receipt PDF button.",
      "The office Subscriptions page has Invoices and Receipts lists for every month. Running billing keeps earlier invoices instead of replacing them, links each seat payment to its invoice and does not add the same payment twice. The office invoice export includes the subscription invoices.",
      "Every page now has its own top photo: accounting, crew, sales, partner, store, customer portal and technical pages each use a different sharp picture that fits the screen. The shared office, finance, crew, sales, partner, store and tech photos are gone, and the duplicate quote photos and customer portal photos were replaced. A photo check confirms 124 pages use 124 different top photos, plus the pawn page's own hero, with all files present."
    ]
  },
  {
    id: "tb914",
    date: "Dec 30",
    title: "Tiger Market takes money bids by e-Transfer or Stripe",
    summary: "Tiger Market now has a fourth bid tier: Money bid. Pay $5.25 CAD ($5.00 plus 5% GST) by Interac e-Transfer or Stripe card instead of spending XP, Super XP or a super token. A money bid is the top tier, so it beats every lower tier at the same dollar.",
    points: [
      "The Place a bid window now lists four tiers: XP, Super XP, super token and Money bid.",
      "Pick Money bid, then choose Interac e-Transfer or Stripe card. The e-Transfer screen shows the office email, the fee and the listing number to put in the message. The Stripe choice opens Stripe's secure checkout and places the bid only after Stripe confirms the $5.25 payment.",
      "A money bid pays no XP reward. Tiger Striped keeps the $5.00 fee; the $0.25 is GST. XP and floor boosts stay XP, Super XP or super tokens, so a money bid does not add a boost.",
      "The market rules, tier cards, bid badges, profit card, roofing bid rules and help text all show dollars beside the XP tiers. The office needs its Stripe key connected to turn on the Stripe card choice; e-Transfer works now."
    ]
  },
  {
    id: "tb913",
    date: "Dec 30",
    title: "Quote and work order PDFs use the house photos instead of blueprints",
    summary: "Quote and work order PDFs now show the front-of-house picture and the overhead picture. They no longer print the blueprint or the 3D blueprint. The pictures sit at full width at the top of each sheet, with the street front first and the overhead view second.",
    points: [
      "Quote PDFs and work order PDFs use the saved front-of-house photo and overhead photo.",
      "The dimensioned roof blueprint and the 3D roof drawing no longer print on these two sheets.",
      "The drawings remain in the app on the estimate, job page and Roof Studio."
    ]
  },
  {
    id: "tb912",
    date: "Dec 30",
    title: "Crew and sales seat tiers, and a Store that opens without freezing",
    summary: "Partner crew seats and sales seats now follow crew and team size: 1 seat at $400, 2 seats at $800, and a 3+ seat package at $2,500. The Store no longer paints every decorative bolt at once, so tapping Store stays responsive. Every page, agreement, invoice and help answer now explains the same seat system.",
    points: [
      "Partner crews: 1 seat at $400 a month for up to 4 workers; 2 seats at $800 a month for up to 8 workers; 3+ seats use the $2,500 package for 12+ workers, which also covers crews of 9 to 11.",
      "Sales seats: 1 salesman is 1 seat at $400 a month; 2 salesmen are 2 seats at $800 a month; 3+ salesmen are 3 seats at the $2,500 package. The team plan is charged once a month and covers every sales account on the roster.",
      "Billing runs, invoices, Stripe payment links, partner cards, contracts, hiring letters, the pricing page, support answers, the calculator, sales desk and admin screens all use the new seat tiers.",
      "The Store paints decorative panel bolts only when they come near the screen, instead of painting every bolt on the page at once. Opening the Store is much lighter on large pages."
    ]
  },
  {
    id: "tb911",
    date: "Dec 30",
    title: "Real steel bolts, a working ratchet, new page photos and a market win popup",
    summary: "Every panel bolt now uses a lifelike brushed steel flange bolt image, and every few minutes a realistic chrome ratchet tightens one bolt you can see. The remaining pages get wide top photos like the sixteen trade portals. Tiger Market opens with a white tiger holding a solid TIGER STRIPED sign, and a market auction win plays a roofing nail-gun popup that nails out SOLD TO THE WINNER.",
    points: [
      "Every panel on every page uses the new high-detail steel flange bolt image. The bolt spacing stays at the wider tb910 setting, so the bolts look real without crowding words or buttons.",
      "A realistic chrome ratchet comes onto the page every few minutes, finds one bolt in view, makes four tightening strokes and leaves. It never blocks taps or scrolling, and it stops on phones that ask for reduced motion.",
      "Pages that had no top picture now show a wide photo at the top like the sixteen trade pages: a new office desk, accounting desk, roofing crew, kitchen sales visit, contractor truck handshake, workshop gear and 3D design bench, with the office photo as the fallback for every remaining page.",
      "The Tiger Market banner now shows a white tiger gripping a solid carved wooden sign that reads TIGER STRIPED.",
      "When a Tiger Market auction closes with a winner, a 4K roofing popup plays: a nail gun fires steel nails into a sheet of plywood while the nails and letters hammer out SOLD TO THE WINNER, with the winner, price and item underneath."
    ]
  },
  {
    id: "tb910",
    date: "Dec 30",
    title: "Fewer panel bolts and a sign-in that waits longer",
    summary: "The decorative steel panel bolts are spaced further apart, so pages show fewer of them. Sign-in now waits longer for the office to answer, and the cloud office keeps a small sign-in list per account instead of scanning every session in the bucket.",
    points: [
      "The silver hex bolts around steel panels now sit about two thirds further apart on phones and computers, so every page shows fewer bolts while keeping the same edge spacing and clear space around words and controls.",
      "The sign-in request now waits up to 60 seconds instead of 12 seconds, so a slow office answer does not turn into an office busy message.",
      "The cloud office keeps a small sign-in list for each account in its storage, so a new sign-in reads only that person's sessions instead of scanning every session in the bucket. Older sessions are added to the list the first time that account signs in after this build."
    ]
  },
  {
    id: "tb909",
    date: "Dec 30",
    title: "Whole-site audit: every page, every role, desktop and phone",
    summary: "Every page was checked for every role on desktop and phone: public pages, the office and sales tools, partner and worker screens, and the customer portal. The audit fixed layout overflows, hidden saved documents and audit lines that were saved but missed by the audit trail.",
    points: [
      "Job documents opened for editing now show up to 60 filed documents in a scrolling list instead of the first six, so a saved or kept copy is no longer hidden behind a '+1 more' line.",
      "When a document is filed again while another copy is being edited, the kept copy now moves to the top of the versions list instead of being pushed to the end.",
      "Role, SCIM, SSO, retention and network audit lines now update the audit index after they save, so each new line appears in the audit trail straight away.",
      "Phone and desktop layout fixes: Tiger Store action buttons stack on phones; the Material Buy Back banner, Roof3D finish labels and the map job list no longer clip or squeeze their text; the staff role row wraps its Save buttons instead of running past the card; the password hint stays readable beside the show-password button on phones."
    ]
  },
  {
    id: "tb908",
    date: "Dec 30",
    title: "Document versions and in-app signatures",
    summary: "Documents now keep their earlier copies when the same document is filed again, and signed contracts, quote acceptances, permit authorizations and completion acceptances carry an in-app signature record with the typed name, time, account and a text fingerprint. No outside e-sign provider is used.",
    points: [
      "Every document keeps up to ten versions: the current copy plus nine earlier copies. When the same document is filed again with new words or a new file, the copy it replaces is saved as an earlier version. Office uploads and typed documents also get a New version button on Documents, so a revised file or revised text can be filed over the old copy. A Versions button lists the current copy and earlier copies, and opens or downloads any of them. Older copies beyond ten are trimmed.",
      "The audit trail gets a Document version kept line each time a copy is replaced, naming the version kept, the version filed and who filed it. A Signing in the app record is saved on the signed file: typed name, signed time, method, signed-in account role and email, what was agreed, any recorded on-behalf consent, and a text fingerprint that checks the signed words match that copy. It is the app's own typed-name signature under the Electronic Transactions Act (Alberta), not an outside certificate or identity check.",
      "Contracts, escrow agreements, contractor, sales and foreman agreements, quote acceptances, permit authorizations and completion acceptances use the existing in-app signature flow: type your full legal name, tick the agreement box, and save. Completion acceptances now ask for the typed full legal name too. npm run test:document-versions checks the version limit, the unchanged save, the audit line, the signature record, filing a new version on Documents, the Versions view, signing a quote and a permit in Firefox, and the phone layout."
    ]
  },
  {
    id: "tb907",
    date: "Dec 30",
    title: "Approvals: an invoice over the owner's limit needs the owner's yes",
    summary: "A new admin screen, Approvals, lets the owner set a dollar limit above which a customer invoice needs an administrator's approval before the office issues it. A held invoice does not reach the office until the owner approves it at that amount.",
    points: [
      "The rule starts off with a default limit of $5,000 including GST. The owner turns it on and sets the limit on Approvals (Help & controls), from $100 to $500,000. When the rule is on, a new invoice whose total including GST is over the limit, or an invoice changed to a new total over the limit, is held back: the office keeps its own copy, writes one pending request, and the phone that sent it drops its copy and invoice sheets and shows an Owner approval needed message. Small invoices and invoices already in the office at the same total go through as before.",
      "Only an administrator sets the rule and approves or rejects a request, with an optional note. An approval covers that invoice at that exact total including GST; a later change to the total needs a new yes. The sales team reads the rule and the requests but cannot decide. The audit trail records Invoice approval rule changed, Invoice approved and Invoice rejected. A device save cannot change the rule or the decisions.",
      "npm run test:approvals checks the permissions, the rule limits, the hold on a new invoice and on a raised total, the approval and rejection flow, the audit lines, that a device save cannot approve or switch the rule off, and the Approvals screen on desktop and phone."
    ]
  },
  {
    id: "tb906",
    date: "Dec 30",
    title: "Custom fields: your own fields on jobs and customers",
    summary: "Administrators can now add custom fields to jobs and customers, like Site contact, PO number or Billing contact, without a new build. Values are filled on the job edit form and the customer edit form, then show on the job page and the customer file.",
    points: [
      "A new admin screen under Help & controls, Custom fields, adds fields for jobs or customers. Choose a label and a type: text, long text, number, date, yes / no or a choice list with up to 12 choices. The office can hold up to 20 active fields, labels up to 60 characters and each choice up to 40 characters. Fields are optional, so a blank field never blocks a save.",
      "Only an administrator adds, edits, retires or restores a field. The sales team and administrators fill the values on jobs (Edit job) and customers (Edit customer); the job page has a Custom fields card and the customer file lists the customer fields under Customer details. A field's record and type stay fixed after it is made; its label and choices can change. Retiring hides a field on forms and records but keeps the values already saved, and restoring brings them back. The office record keeps the definitions, so a device save cannot rename or drop a field.",
      "The audit trail records Custom field added, Custom field changed, Custom field retired and Custom field restored. Every change to a field needs an administrator and a signed-in office account; customers cannot read custom field definitions. npm run test:custom-fields checks the limits, permissions, edit / retire / restore, audit lines, values saved on a job and a customer, the job and customer screens on desktop and phone, and this What's new card."
    ]
  },
  {
    id: "tb905",
    date: "Dec 30",
    title: "Accounting export: one zip for QuickBooks Online or Xero",
    summary: "Accounting now has a QuickBooks Online or Xero download. One zip holds invoices.csv, payments.csv, payroll.csv and a short README, built from the same invoices, payments and pay runs the books hold.",
    points: [
      "The Exports tab in Accounting has a new QuickBooks or Xero card. Choose the program and, if wanted, a from and to date, then download one zip. QuickBooks invoices use the invoice import columns with one Services item, GST at 5% and the customer email; QuickBooks payments use the payment import columns, go to Undeposited Funds and match the invoice by number. Xero invoices use the sales invoice template (account 200 Sales, tax type GSTON); Xero payments use a bank statement layout (date, amount, payee, description, reference) for matching the bank.",
      "Payroll is a register by pay run and employee for either program, with gross, CPP, CPP2, EI, federal and Alberta tax, net pay and the employer CPP and EI shares. Voided pay runs are left out. A date range filters invoices by invoice date, payments by payment date and payroll by pay day. The download is administrator only, and the audit trail gets an Accounting export downloaded line with the counts and period.",
      "Amounts are in Canadian dollars. Check the account codes, item names and tax names against your own QuickBooks or Xero company before you import. npm run test:accounting-export checks both zip layouts, row values, date ranges, refusals, the audit line and the export card on desktop and phone."
    ]
  },
  {
    id: "tb904",
    date: "Dec 30",
    title: "API keys and webhooks: other systems read the office and hear about changes",
    summary: "The owner can now make read-only keys for customers, jobs and invoices, and set an address that receives a signed message when a job is created, a job changes, or an invoice becomes paid.",
    points: [
      "A new owner screen, API & webhooks, makes up to 20 active keys. The full key is shown once and the office keeps only a SHA-256 hash of it. A key reads GET /api/v1/customers, /api/v1/jobs and /api/v1/invoices with an Authorization: Bearer header, one page at a time (limit 1 to 500, nextCursor for the next page), plus GET /api/v1/me. Revoking a key stops it at once. Signed-out callers, other roles and other administrators are refused; the owner's address is the only account that manages keys and webhooks.",
      "Webhooks cover job.created, job.updated and invoice.paid, with one https address for each event (localhost is allowed for tests). Each delivery is a POST of JSON signed with HMAC-SHA256 in X-Tiger-Signature over X-Tiger-Timestamp + '.' + body, with X-Tiger-Event and X-Tiger-Delivery headers. The signing secret is sealed on the office record when a server secret key is set, and only the owner can read it on the screen. A failed delivery is retried 3 times (30 seconds, then 2 minutes, then 5 minutes); the last 30 tries show on the screen. Webhooks fire on ordinary office saves; a bulk import does not send one per row.",
      "npm run test:api-webhooks checks key creation, hashing, read paging, revocation, owner-only access, webhook setup and sealing, signature checks, job created, job updated and invoice paid delivery, retry logging on a failing address, and the owner screen on desktop and phone."
    ]
  },
  {
    id: "tb903",
    date: "Dec 29",
    title: "Bulk import: thousands of customers and jobs in one go, with a dry run first",
    summary: "The Import & bulk edit screen now takes a customers CSV and a jobs CSV together, checks every row against the office without writing anything, and imports only after you confirm the dry run.",
    points: [
      "Choose or paste a customers file (name and email needed; phone, address, city, company optional) and a jobs file (customer_email and title needed; id, address, city, status, total, notes, trade, created_at optional). The dry run shows what will be added, updated, skipped or rejected, row by row, before anything is written.",
      "The import needs the dry-run token and repeats the check at write time. If the files or the office changed in between, it stops and asks for a new dry run. Customers are matched by email and updated in place; jobs are linked to their customer by email or customer id, and blank job ids get a stable id so a second run skips duplicates. Invalid rows are reported and left out; nothing is deleted.",
      "Large files are written to the office row store in batches (D1 batches on Cloudflare, one file per row on the laptop server) and the audit trail gets one Bulk import finished line with the counts. Limits: 60,000 rows and 12 MB per file; jobs need their customer in the office or in the same customers file. npm run test:bulk-import checks a 4,000-customer / 12,000-job import, the dry-run gate, duplicates, updates, permissions and the phone/desktop screen."
    ]
  },
  {
    id: "tb902",
    date: "Dec 29",
    title: "Off-site backup: an encrypted copy in a second place, ready to connect",
    summary: "The office can now send one encrypted copy of its record each day to a second S3-compatible storage account and keep the last 30 days, so a bad day for this host is not a bad day for the only copy.",
    points: [
      "The owner's Backups screen has a new Off-site copies card. Once the server has an off-site store address, bucket, key and passphrase, it copies the office record, locks the file with PBKDF2-SHA256 and AES-256-GCM before upload, reads it back and unlocks it to prove the copy works, and removes copies older than 30 days. The last copy can be restored from the same card. The steps and server setting names are in OFFSITE-BACKUP.md, and scripts/decrypt-offsite-backup.mjs unlocks a downloaded copy if the host is lost.",
      "A timer checks the daily copy on the local server and the Cloudflare Worker, retries a failed copy at most once an hour, and stores only status (time, size, store host, kept count, error) on the office record. Store keys and the passphrase stay in server settings and never appear on screen or in the API answer. The Data location note, data agreement draft and Security page say what the off-site copy holds and when it is used.",
      "Limits: no off-site store is connected on the live site yet, so nothing is sent until the owner chooses a storage provider, adds its keys and passphrase in the host settings and pays its fee. The copy holds the same office record as the local backups (customers, jobs, invoices, books, settings and audit trail); photo files stay in the host's file store and go out in the full export zip. npm run test:offsite checks encryption, an independent check of the S3 signature, upload, read-back, pruning to 30, owner-only routes, restore and the phone screen against a local stand-in store."
    ]
  },
  {
    id: "tb901",
    date: "Dec 29",
    title: "Rollback in one step: put the last good build back fast",
    summary: "A saved snapshot and one command now put the last good build files back. A live drill rolled tb901 back to tb900 and forward again, each checked live, in well under five minutes.",
    points: [
      "npm run release:save keeps a snapshot of a verified build in artifacts/releases: the public files, the Worker, the page shell and sites.manifest.json, with SHA-256 checksums. The last three snapshots are kept and the folder stays ignored by git.",
      "npm run rollback restores the newest saved build that is not the current one in one command. It checks the checksums before replacing any file and prints the build to deploy next. npm run rollback -- --to tbNNN picks a named build, and npm run release:status shows saved builds and the last switch. The steps and record are in ROLLBACK.md.",
      "Limits: a rollback restores build files only, not office data; snapshots sit on this workspace and are ignored, so rebuild from git or the host if lost; the source stays on the newest build; publishing to the host stays a separate deploy step. npm run test:rollback checks save, rollback, roll forward, checksum refusal, pruning and the command line."
    ]
  },
  {
    id: "tb900",
    date: "Dec 29",
    title: "Staging copy: every change is tried on a test site before customers see it",
    summary: "A second site now holds each build for a test before customers get it. Staging has its own data and keys, and every page is marked so nobody mistakes it for live.",
    points: [
      "The staging site is https://site-3aef0c0220ca4602955514c1bd4e303d.freebuff.page (the preview environment). Every staging page carries a Staging copy ribbon, a noindex robots meta tag and a X-Robots-Tag noindex header. The health answer reports environment: staging, staging: true, live: false; the live site reports production and live: true.",
      "Staging has its own database, file bucket, live-update room and setup codes. It has no live office mail, text, card or payout keys, so test work cannot send live messages or take payments. Build tb900 was tried on staging first and passed npm run check:staging before production got the same build.",
      "The steps are written in STAGING.md: build, deploy the preview environment, run check:staging, then deploy production. npm run test:staging checks both local modes: staging shows the banner, noindex marks and staging health, while normal mode stays plain. Limits: staging is a public test address with no password gate, so do not put real customer data on it; it uses the same code and host as live; rollback in one step is still to come."
    ]
  },
  {
    id: "tb899",
    date: "Dec 29",
    title: "300 people at once proven, and metal bolts stay off writing",
    summary: "A test office now carries 300 people through a full day of saves and message threads without losing work. The decorative bolts on panel corners, including the Tiger Market Raise floor popup, no longer cover writing or buttons.",
    points: [
      "The 300-person test runs 24 rounds per person: sign in, open the office, save a job change, write a message thread, ask for live updates and upload a small photo now and then. When a save runs into a conflict, it retries up to 10 times with a short random wait. The test stops its own test server on both pass and fail, and it fails on an unexpected answer such as 429.",
      "The test showed a local-server limit at 300 people: reused connections were closed after 5 seconds while saves waited. The local office server now keeps them open for 10 minutes. The test runs with npm run test:load:300 against the local file office, not the live hosted office. A full 24-round day for 200 saving people makes about 18,240 storage calls (365% of the free plan's 5,000 a day), so 300 people saving all day need the paid plan.",
      "The bolts on panel corners are placed only where no word, number or button sits. The old check measured the panel while it was still growing in the pop-in animation, so some bolts landed on text. The new check uses the panel's own layout size. A new audit (npm run test:bolts) checks every screen for every role at desktop and phone widths plus the Raise floor popup at four sizes while opening and after scrolling: 0 overlaps."
    ]
  },
  {
    id: "tb898",
    date: "Dec 29",
    title: "Rate limits on every server door: no one can flood the office",
    summary: "Every server request now counts against a door budget. Public doors are limited by network address and signed-in work is limited per account, with a 429 answer and Retry-After when a caller goes over.",
    points: [
      "Public doors are counted by network address: fault reports, account doors such as signup and password reset, bookings and public writes have small budgets; sign-in has room for a busy office morning (400 a minute) and public reads and health checks have steady budgets.",
      "Signed-in work is counted per account, not per address, so one office network can hold many people without one person's work holding back the rest. State saves have their own budget (240 a minute), team changes, backups, exports, erasure and status writes have a smaller one, and outbound office email stops at 30 a minute. Exports, backups and erasures are in the same smaller office budget.",
      "Over budget, the server answers 429 with Retry-After and \"Too many requests. Try again shortly.\" The limits live in memory on each running copy of the server, so they reset on restart and are not shared across copies; booking, ad tracking and AI helpers keep their existing longer rules. The Security page says all of this plainly."
    ]
  },
  {
    id: "tb897",
    date: "Dec 29",
    title: "Error tracking, finished: every crash caught, and a weekly summary on the Errors screen",
    summary: "A crash inside a screen or a button action now goes to the office error list with the screen it happened on, and the Errors screen shows a weekly summary of the last 7 days.",
    points: [
      "When a screen breaks while drawing, or a button action fails, the app sends one short line to /api/errors with the screen address and the kind (view or action). A fault already on the list is counted, not copied; the same fault on the same screen counts once per page.",
      "The Errors screen has a new This week card: faults in the last 7 days beside the 7 days before, how many lines and screens, lines seen for the first time, the top screens and each day. The office keeps the last 50 lines; the summary covers those lines.",
      "What it is not: still no one is woken by a fault, a page that never loads cannot report, and a request the office politely refuses is not a fault. The outside watch sends email when the office stops answering."
    ]
  },
  {
    id: "tb896",
    date: "Dec 29",
    title: "The outside watch: a check from another machine, and its last answer on Monitor",
    summary: "The outside watch now reads the real public answers, sends its result back to the office, and shows its last run on the Monitor screen. It is the GitHub Actions job in the project, every five minutes, with email when two passes fail.",
    points: [
      "scripts/watch.mjs asks the home page (and checks the words Tiger Striped are there), api/health (and checks the answer says ok), and api/status (and checks the four public checks are listed with the office and the record of changes fine). One failed pass is a blip; a failure on the second pass is a fault and the run goes red, so GitHub emails the owner.",
      "After each run the watch posts a short public report to /api/watch/report: three check lines, a time and fine or fault. Nothing private is kept. Monitor has a new The outside watch card with the last checks and the last 12 runs. Until the job runs in a GitHub repository, the card says no report has arrived yet.",
      "Honest limits: the watch reads only public pages and holds no password. It sends email, not a text. Its report can only appear on Monitor while the office answers again; the alarm itself is the failed run email."
    ]
  },
  {
    id: "tb895",
    date: "Dec 29",
    title: "Data location note: where the data sits, and the two decisions still open",
    summary: "A public Data location page and matching text download say where the office's data sits on Freebuff Sites / Cloudflare, and mark the storage country and governing law as decisions still to make.",
    points: [
      "The note lists the platform facts this build keeps: Cloudflare D1 for the office database, R2 for files and pictures, Realtime for live updates, backups on the same platform, and server settings for keys. It says no setting in this build pins a country or region.",
      "It says what leaves the site and where to: email, texts, hosted card checkout and AI answer services, with a link to the subprocessor list on the Data agreement page. Card numbers never reach this app.",
      "Two decisions are shown as To decide rather than guessed: the storage country or region, and the governing law. The page opens from the Data agreement page, the Security page, Privacy & account and the sign-in links, or straight at #/location. Download the note saves a dated plain text copy."
    ]
  },
  {
    id: "tb894",
    date: "Dec 29",
    title: "Data agreement: a draft DPA and the full subprocessor list for a buyer's lawyer",
    summary: "A public Data agreement page and matching text download give a buyer and their lawyer a plain-English data processing agreement draft and a list of every outside service that can touch customer data.",
    points: [
      "The draft covers who the parties are, what data is covered, how it may be used, security, subprocessors, where data sits, help with people's requests, breach notice, return and deletion, auditing, and signing blocks. It is marked as a draft for the customer's lawyer to review, not legal advice, with places marked to complete before signing.",
      "The subprocessor list names only services the code uses: Freebuff Sites / Cloudflare for hosting, database, file store and live updates; Resend for email when a key is set; Twilio or Textbelt for texts; Stripe and PayPal for hosted checkout and payouts when set; and the AI answer services, both company-key providers and free public lanes. Each row says what it does, what data it touches and when it is used.",
      "The page opens from the Security page, sign-in links, Privacy & account, or straight at #/dpa. Download the agreement saves a dated plain text copy. The provider promises at least 30 days notice before adding or replacing a subprocessor."
    ]
  },
  {
    id: "tb893",
    date: "Dec 29",
    title: "Undo one change: put one record back without rolling the office back",
    summary: "Import & bulk edit now has an Undo one change card. It lists the last 40 changed records and lets an administrator put one record back to how it was before its latest save.",
    points: [
      "The card shows what changed (added, changed or deleted), the record name, the fields changed, when and by whom. Press Undo on one row to restore that record only. Other records and the rest of the office stay as they are.",
      "Undo works for a changed record, removes a record that change added, and restores a record that change deleted. If the record changed again after that save, the undo is refused so newer work is not lost.",
      "Audit lines, payroll runs and payroll people are not in the undo list. Each undo writes an audit line named Record change undone. A whole-office restore clears the undo list. The undo list lives on the office record, so a device save cannot wipe it."
    ]
  },
  {
    id: "tb892",
    date: "Dec 29",
    title: "Restore drill: prove a backup comes back, without touching live data",
    summary: "The Backups card on Import & bulk edit now has a Run a restore drill button. It takes a fresh backup, rebuilds it into a test copy in memory, checks it against the live office and records how long the drill took.",
    points: [
      "The drill reads the backup back, splits it into rows and record, puts it back together as a test copy, and checks the backup holds the live record exactly and the rebuilt counts match. Live rows and the live office record are never replaced.",
      "The result shows the time taken, the backup tested and the counts restored. The last drill is kept on the office record, shown on the Backups card, and written into the audit trail as Restore drill passed or Restore drill failed.",
      "A restore drill is administrator only. The written drill steps and the record of the run are in files/restore-drill.md."
    ]
  },
  {
    id: "tb891",
    date: "Dec 29",
    title: "Deletion request flow: see every record before it goes",
    summary: "The Deletion & erasure desk now starts with Find every record. It shows every record held about the customer, what will go and what will stay, before anything is erased. Then the email is typed and the erasure gives a receipt.",
    points: [
      "The preview lists the customer record, jobs, documents and invoices the office found for that address, with counts. It says plainly that the customer name, address, notes and photos go, that jobs and invoices stay without a name, and that photo files are removed from the photo store.",
      "Photo files linked from the customer, their jobs, documents and invoices are now removed from the photo store during the erasure, not only unlinked. Any link left in a kept record is cleared too. The receipt and the audit line show the photo file count.",
      "The office uses the same lookup for the preview and the erasure, so the list shown is the list acted on. A deletion request remains administrator only, and nothing is erased until the customer email is typed a second time."
    ]
  },
  {
    id: "tb890",
    date: "Dec 29",
    title: "Retention rules: the owner sets how long each kind of record is kept",
    summary: "The owner can now say how many days each kind of record is kept on Import & bulk edit. While a rule is on, the office checks every day and removes records past the rule. Each kind stays off until the owner sets it, and 0 keeps it forever.",
    points: [
      "Five kinds: customers, jobs, invoices, documents and photos. Customers, jobs, documents and photos keep a floor of 30 days; invoices keep a floor of 2200 days (about six years) because tax rules ask for it.",
      "Photo files past the rule are removed from the photo store, and links to them are cleared from records so no dead picture links remain. Records with no readable date are never removed by a rule.",
      "The office checks once a day on the schedule and with the Run the check now button. The card shows how many records are past a rule right now, when the last check ran and what it removed. A run that removes something writes an audit line; setting the rules also writes an audit line."
    ]
  },
  {
    id: "tb889",
    date: "Dec 29",
    title: "One-button export: the whole office in one zip, photos included",
    summary: "The Export everything button in Import & bulk edit now gives one zip file with every record, the audit trail and every photo file. It is the copy an owner takes when leaving, and the answer to a customer who asks what is held about them.",
    points: [
      "Inside the zip: office.json holds every record; customers.csv, jobs.csv, invoices.csv and audit.csv hold the main lists for a spreadsheet; photos.csv lists the pictures; and the photos folder holds the original picture files.",
      "The zip is put together one photo at a time from the office photo store, so the whole store does not have to sit in memory. A store above about 3.5 GB is refused with a clear note because one zip file holds 4 GB at most.",
      "The button stays administrator only, the file name carries the date, and taking the copy is written into the audit trail. Records only (JSON) remains beside it for anyone who wants the old single file."
    ]
  },
  {
    id: "tb888",
    date: "Dec 29",
    title: "Administrator networks: limit admin sign-in to your office",
    summary: "The owner can give the office a list of addresses or ranges that may sign in as an administrator. While the list has entries, administrator sign-in and every administrator request are allowed only from those networks. Other roles are not affected.",
    points: [
      "Access review has a new Administrator networks card. Type one address or range per line, such as 203.0.113.10 or 198.51.100.0/24, and save. Leave it empty to switch the rule off.",
      "The card shows the address the office sees for this device. Saving a list that leaves out your current address needs a tick in the confirmation box, so a slip does not lock you out.",
      "The office checks the list at password sign-in, at the six-digit code step, at company single sign-on, at password reset, on every administrator request and on quiet session renewal.",
      "Sales, partner, crew and customer sign-ins are never stopped by this rule. Invalid addresses are refused, and every change is written into the audit trail."
    ]
  },
  {
    id: "tb887",
    date: "Dec 29",
    title: "Custom roles the office enforces",
    summary: "The owner can make named roles such as Office manager, Estimator and Foreman. The office now enforces each role's screen list in its answers, not only in the menu: payroll, money lists and the audit trail are left out when the role does not list those screens.",
    points: [
      "Roles & screens has three starter lists (Office manager, Estimator, Foreman). Pick one, change any screen, and save. The office keeps the role table and writes each change into the audit trail.",
      "The office leaves payroll, money lists (invoices, escrow, purchase orders, accounting, partner pay) and the audit trail out of a custom role's answer when the role does not list those screens. Paged lists for those screens are refused.",
      "A save from a custom role never rewrites the lists its screens hide. Only an administrator can change the role table or give out a role.",
      "A custom role still stands on its base role and never adds powers. The Security page explains custom roles and says directory groups do not assign them yet."
    ]
  },
  {
    id: "tb886",
    date: "Dec 28",
    title: "Automatic user setup from a company directory (SCIM 2.0)",
    summary: "The owner can connect a company directory so it adds, updates and closes office accounts. Accounts it creates get a starting role and no password; closed accounts lose every open session and cannot sign in until reopened.",
    points: [
      "Access review has a new Automatic user setup card with the SCIM base URL, a one-time bearer token, a starting role choice (crew member or sales associate) and an on/off switch.",
      "The directory can list, search, create, replace, patch and delete users at /api/scim/v2/Users. It can close an account (active false) or remove it; both end every open session.",
      "The bearer token is shown once and stored only as a hash. It can be replaced at any time; the old token stops working at once.",
      "Directory changes are written into the audit trail. The owner account cannot be closed or removed by the directory, and the directory cannot give someone administrator access.",
      "The Security page now explains SCIM and states that directory groups do not change roles yet."
    ]
  },
  {
    id: "tb885",
    date: "Dec 28",
    title: "Single sign-on with the company account (OpenID Connect)",
    summary: "The owner can connect Microsoft, Google or Okta so staff sign in with their company account. The office checks the provider's signed token on the server, enforces allowed email domains, and only signs in people who already have an office account.",
    points: [
      "Access review has a new Single sign-on card: provider name, issuer address, client ID, client secret, allowed email domains and a switch. The callback address is shown to copy into the provider.",
      "The server uses OpenID Connect with PKCE and a single-use state cookie. It checks the token signature against the provider key list, plus issuer, client ID, nonce, expiry and verified email before opening a session.",
      "An address outside the allowed domains, an unknown account or a removed account is refused with a clear note on the sign-in screen.",
      "The sign-in screen shows a company sign-in button when single sign-on is on. A company sign-in counts as the office's sign-in check, even when the office requires local six-digit codes for password sign-in.",
      "The client secret stays on the server, is sealed with AES-GCM when an office key is set, and is never sent back to a screen."
    ]
  },
  {
    id: "tb884",
    date: "Dec 28",
    title: "Session policy: set sign-in length and devices per person",
    summary: "The owner can now set how long one sign-in lasts and how many devices one person may keep signed in. The server enforces both limits on every sign-in and renewal, and closes the oldest sign-in when a person goes past the device limit.",
    points: [
      "Access review has a new Session policy card: choose a session length from 1 to 24 hours and a device limit from 1 to 10 per person.",
      "The server sets each new sign-in to end after the chosen number of hours, and the sign-in cookie uses the same length. Quiet renewal keeps the same policy.",
      "When a person signs in on more devices than the limit, their oldest sign-in is closed on the server, so the extra device must sign in again.",
      "The signing-in list on the Security page now says the 12-hour session is the default and the owner can change it."
    ]
  },
  {
    id: "tb883",
    date: "Dec 28",
    title: "Bolts on closed fold-out cards and steadier ad counts",
    summary: "Closed fold-out cards now show their hex bolts on the visible header line. When a card opens, the bolts move around the whole card, and they return to the header when it closes. Ad counts also keep the newer answer when two tracking calls reply out of order.",
    points: [
      "Closed fold-out cards: bolts sit inside the visible header row, so they are no longer clipped away. A short header under 76 pixels stays plain, like any other small panel.",
      "Open a fold-out card and the bolts follow the full card edge; close it and they go back around the header.",
      "Cards laid out as a grid, such as the team counters on a phone, keep their bolts inside the card edge instead of being pushed sideways.",
      "Advertising: two ad events that answer out of order no longer let an older response replace newer impression or click counts.",
      "Advertising phone bar: Results, Build ad, Approval and Pause ad jump to their panel and stay there, without a redraw pulling the page away."
    ]
  },
  {
    id: "tb882",
    date: "Dec 28",
    title: "Store fixes from the portal sweep",
    summary: "The newest store rules were checked again and every portal was walked through. Partner seat payments now save, job super-token bids work, crew spin wheels open for every crew account, and Market bids and seller actions are safe on the server. A card in a swipe row now answers the first press.",
    points: [
      "Partner seats: a partner seat payment row is kept on the server at $420 ($400 plus GST), or $2625 ($2500 plus GST) for a main partner. The paid state on the partner file follows a real payment row and cannot be changed without one.",
      "Job bids: a super-token bid on a job saves its 1 token and 850 Super XP spend on the server and is no longer dropped.",
      "XP Spin Wheel: a crew member linked to a partner and crew spins on the crew account, and a worker without a crew gets the wheel-only worker account, so the wheel opens for both.",
      "Tiger Market: signed-in customers and partners can see and place bids, and a partner seller can raise the floor once, edit stock or close with the winning bid. Other changes to listing words, price, seller or sale are refused, and a sale must match a real bid or buy-now price.",
      "Swipe rows: a card with its own action, such as a Market lot or a job, now opens on the first press while the row still selects the card."
    ]
  },
  {
    id: "tb881",
    date: "Dec 28",
    title: "Hex bolts stay clear of words and buttons",
    summary: "The silver hex bolts around steel panels now leave a gap wherever they would cover a word, a link, a button or a field, so labels and controls stay easy to read and press.",
    points: [
      "Each bolt is checked against the words, links, buttons and fields inside its panel before it is drawn.",
      "A bolt that would touch any of them is left out, with a small safety gap around the words and controls.",
      "Bolts still run around the panel edge everywhere else, and they still sit inside the panel border.",
      "After a press that swaps the words or buttons inside a panel, the bolts in that panel check again."
    ]
  },
  {
    id: "tb880",
    date: "Dec 28",
    title: "Store and ad rules now hold on the server too",
    summary: "The office server now repeats the newest store and advertising rules, so a browser cannot skip them. Fake wheel prizes, free Super XP, edited Market stock counts, unpaid sales seats and ads with a made-up end date are refused or corrected on save.",
    points: [
      "XP Spin Wheel: a new spin must match a real prize slice. An account gets two free spins in a rolling 24 hours; an extra spin needs 250 XP and its linked XP spend row. A forged prize, a third free spin or an unpaid extra spin is dropped.",
      "Super XP: new history rows must match the store rules and amounts. Buying tokens with XP needs its matching XP spend row, wheel Super XP needs a real spin, bid rewards need a matching bid spend, and a spend cannot take the balance below zero.",
      "Tiger Market: stock must be a whole number from 0 to 9999 or blank for Not counted, changed only by the seller or the office, and the seller can now read their own stock count back. New listings cannot start sold and are cleaned like the app cleans them.",
      "Sales seats: a seat payment is $400 plus $20 GST ($420) for the current month, tied to the sales account, and only one payment covers one account for one month. Paid state needs that payment row.",
      "Advertising: the ad term comes from the office paid record, not a longer date typed in the browser. A new ad cannot approve itself, an empty headline or text cannot go in review, and an expired tier or missing main partner cannot go live."
    ]
  },
  {
    id: "tb879",
    date: "Dec 28",
    title: "Daily safety sign-off rules now hold on the server too",
    summary: "The office server now repeats the daily safety sign-off rules, so a browser cannot skip them. A crew save cannot add daily progress or a crew log row for a field job without a safety sign-off dated today, and old sign-offs cannot be erased or edited.",
    points: [
      "A save from a browser cannot add daily progress or a crew log row for a job in field work unless that job has a safety sign-off dated today.",
      "A sign-off from a crew phone must carry today's date, the job, a name and a role. Backdated and future sheets are refused, and a job cannot be signed before the partner agreement is signed.",
      "Several crew can sign the same job on the same day. The same name twice on the same job and day is kept once.",
      "Sign-offs already on file cannot be erased, backdated or edited by a later save. The office can still file an older paper sheet it already holds and sign on behalf of the crew."
    ]
  },
  {
    id: "tb878",
    date: "Dec 28",
    title: "Dropdown lists also clear the header on a computer",
    summary: "The same dropdown placement now keeps open lists below the visible header on a computer as well, so the first option is never tucked under the top bar.",
    points: [
      "On a computer, an open dropdown list now sits below the visible top bar instead of starting at the very top of the window.",
      "Phone placement between the header and the bottom tab bar stays the same."
    ]
  },
  {
    id: "tb877",
    date: "Dec 28",
    title: "Dropdown lists open fully visible on a phone",
    summary: "On a phone, an open dropdown list now opens in the clear space below the header and above the bottom tab bar, so its first option is no longer hidden under the header.",
    points: [
      "Dropdown lists on a phone now start below the header, so the first option is fully visible.",
      "When a list is long, its height is trimmed to fit between the header and the bottom tab bar, and the rest scrolls inside the list.",
      "When there is room above the dropdown bar, the list still opens above it like before.",
      "The oldest list in the app uses the same placement, so this works across the estimator, work orders and other pickers."
    ]
  },
  {
    id: "tb876",
    date: "Dec 28",
    title: "Estimator and work-order dropdown lists read across the page on a phone",
    summary: "In the estimator and work orders, the open roof finish and brand dropdown lists no longer squeeze each option name into a vertical column of letters. Each option name now reads across the list, and its note sits on the next line.",
    points: [
      "The closed dropdown bar stays on one short line.",
      "In the open list, the finish or brand name reads left to right across the bar instead of stacking one letter per line.",
      "The small note under each option drops onto its own line when it is too long to sit beside the name.",
      "This works the same in the estimator and in work orders."
    ]
  },
  {
    id: "tb875",
    date: "Dec 28",
    title: "Estimator and work-order dropdown bars stay on one line on a phone",
    summary: "The roof finish, brand and equipment dropdown bars in the estimator and work orders no longer wrap a long value onto several lines and turn into a tall column. Each bar stays one short line with an ellipsis, and the full list opens when you tap it.",
    points: [
      "In the estimator and in work orders, the roof finish, brand and equipment dropdown bars now stay on one line on a phone.",
      "A long finish or brand name ends in an ellipsis instead of wrapping down the bar and making it tall.",
      "Tap a bar and the open list still shows every option in full."
    ]
  },
  {
    id: "tb874",
    date: "Dec 28",
    title: "Install pill moves out of the way of the safety sign-off sheet on a phone",
    summary: "On a phone the floating Install pill no longer sits over the Sign the crew in for today button on the daily safety sign-off sheet. The pill hides while a sheet is open and comes back as soon as the sheet closes.",
    points: [
      "While any pop-up sheet is open on a phone, the floating Install pill moves out of sight so it never covers the sign-off sheet's Sign the crew in for today button.",
      "The Install pill returns to its usual place as soon as the sheet closes.",
      "On a computer the Install pill stays where it was."
    ]
  },
  {
    id: "tb873",
    date: "Dec 27",
    title: "Daily safety sign-off checked on every partner and office page",
    summary: "Every place the safety sign-off appears now treats it as a daily requirement, not a one-time job step. Partner Today, worker Jobs in progress, the worker portal, the worker job file, the site check-in page, the office Today list, the job map, the schedule flags and the partner pages all check for a signature dated today on each working day. Crew can sign from the check-in page and from each job card.",
    points: [
      "Partner and worker pages show Sign today's safety papers whenever today's sheet has no signature, and Safety papers once someone has signed today. The button stays available so more crew can be added.",
      "The worker job file and the site check-in page now have a Sign today's safety papers button and say plainly that a new sheet is needed every working day.",
      "The office Today list and the partner Today list show a safety sign-off due reminder every day a job is active with no signature dated today.",
      "The job map flags Safety sign-off due today even before any progress is logged, and the schedule flags a missing daily sign-off on active jobs.",
      "Logging daily progress now also checks for today's signature when the log is saved, so a sheet from another day cannot be used."
    ]
  },
  {
    id: "tb872",
    date: "Dec 27",
    title: "Daily safety sign-off every day and the tiger win pictures stay 5 seconds longer",
    summary: "The daily safety sign-off now signs again every working day instead of locking after the first signature. The sign-off button stays on the job page and the current jobs card every day until the job is complete, so more crew can be added the same day and a new sheet is needed the next day. When an auction is won or a sale closes, the tiger celebration pictures now stay on screen for 10 seconds instead of 5.",
    points: [
      "The safety sign-off button stays available every day on an active job, even after someone already signed today, so more crew can be added and a fresh sheet is ready each new day.",
      "Each day keeps its own safety sheet and signed PDF in the daily sign-off log. Work stays blocked until the crew has a signature dated today.",
      "The winning tiger pictures after an auction win or a closed sale now play for another 5 seconds, 10 seconds in total, and the film loops so the tiger keeps moving.",
      "The progress bar under the tiger pictures now runs for the full 10 seconds."
    ]
  },
  {
    id: "tb871",
    date: "Dec 27",
    title: "Only the roof picture changes the measurements",
    summary: "The old photo measure card inside the estimator and the Measure from a photo page on a job no longer change any measurements or materials. Every estimate, quote and work order now follows one order: type the address, see the top view, center and zoom by hand, take the picture, press Use this photo, look at the blueprint and 3D drawings, then press Blueprint and 3D drawings are good. Only that last press updates the measurements and materials.",
    points: [
      "The estimator no longer shows the old AI measure from a photo card with its own Use this measurement in the estimate button.",
      "The job page no longer offers Measure from a photo. That page now tells you to take the roof picture in the work order builder.",
      "The roof takeoff note on the estimate now says the top view, blueprint and 3D roof come from your picture after you press Blueprint and 3D drawings are good.",
      "Typing the address or opening the satellite top view still changes nothing. The same rule covers the estimator, quotes and work orders."
    ]
  },
  {
    id: "tb870",
    date: "Dec 27",
    title: "Take the roof picture first, then approval sets the measurements",
    summary: "Typing an address no longer changes any measurements or materials on an estimate, quote or work order. The roof camera now lives in the work order builder as well as the estimator. The order is: type the address, see the top view, center and zoom by hand, take the picture, press Use this photo, look at the blueprint and 3D drawings, then press Blueprint and 3D drawings are good. Only that last press updates the measurements and materials. The Reno and Share buttons and the bar behind them are gone.",
    points: [
      "Typing an address or picking a point on the map no longer measures the roof or changes the area, materials or price.",
      "The work order builder has the roof camera now, with the same steps as the estimator: address, top view, center and zoom by hand, take the picture, Use this photo.",
      "After Use this photo the picture is saved on the top view and the blueprint and 3D drawings are shown from that picture. Measurements and materials change only when you press Blueprint and 3D drawings are good.",
      "The Reno button, the Share button and the steel bar they sat on are removed. The Install app pill and Voice stay in the corners."
    ]
  },
  {
    id: "tb869",
    date: "Dec 27",
    title: "The Store opens and closes sooner",
    summary: "Moving off a big screen like the Store made the phone measure the whole old page before it drew the next one, and opening the Store ran a screen-wide tidy-up before the first picture. The app now remembers where the page was first, and runs that tidy-up right after the picture, so the Store and the screens around it answer sooner. Nothing on screen changes.",
    points: [
      "Moving from the Store to Today, Jobs or any other screen no longer makes the phone lay out the old page first.",
      "Opening the Store draws the screen first; the screen-wide tidy-up runs right after the picture.",
      "The app still keeps your place on a screen that redraws, and still starts a new screen at the top. Same panels, same hex bolts, same buttons."
    ]
  },
  {
    id: "tb868",
    date: "Dec 27",
    title: "Buttons answer at once on the phone",
    summary: "Pressing a button now shows its answer straight away. The screen is drawn first and the bolt rows and other housekeeping follow a moment later, so a press no longer waits for the whole page to be measured twice. Buttons that only open a menu or a pop-up no longer redraw the page under them.",
    points: [
      "A button press puts the new screen up first. Bolt rows and other finishing work run right after that picture, not before it.",
      "Menus and pop-ups (side menu, search, notices, Share, Edit item, gift cards, Raise floor, Edit stock, Edit address) open without drawing the page again underneath.",
      "A press after scrolling is no longer held back until the scroll settles. The screen keeps the same bolts, in the same size, number and places."
    ]
  },
  {
    id: "tb867",
    date: "Dec 27",
    title: "Still bands and dots for a calmer phone screen",
    summary: "The moving slogan band on Tiger Market, the live run strip and the pulsing dots now stay still. An idle screen is no longer redrawn every frame, so taps and scrolling keep the phone to themselves. Bolts stay the same size, count and places.",
    points: [
      "The slogan band on Tiger Market, the live run strip and the pulsing dots now stay still.",
      "Nothing redraws on a screen that nobody touches, so the phone saves power and answers taps sooner.",
      "Every panel still carries the same silver hex head bolts, in the same size, number and places."
    ]
  },
  {
    id: "tb865",
    date: "Dec 27",
    title: "Hex head bolts and faster clicks and scrolling",
    summary: "The steel panels now carry silver hex head bolts in the same size and the same places. The Share button no longer rebuilds itself on every screen change, which took away the stutter when clicking and scrolling.",
    points: [
      "Each bolt is now a six-sided silver hex head with a dark centre, instead of a round ratchet head. Size and spacing did not change.",
      "The floating Share button and the bolt rows now stay put while you work. They only update when a page or a panel really changes.",
      "Buttons answer at once and pages scroll smoothly again."
    ]
  },
  {
    id: "tb864",
    date: "Dec 27",
    title: "Fewer ratchet bolts, spaced further apart and even all round",
    summary: "The steel panels now carry fewer ratchet bolts. Each bolt sits the same gap from the next one all the way round the panel: top, sides and bottom.",
    points: [
      "The bolts are spaced about a third further apart on a computer and on a phone, so every panel shows fewer of them.",
      "The gap from one bolt to the next is the same on every edge and around every corner.",
      "Bolts stay the same distance inside the edge and never cross the panel or touch words or pictures."
    ]
  },
  {
    id: "tb863",
    date: "Dec 27",
    title: "Ratchet bolts, fewer and bigger, all round every panel",
    summary: "Every steel panel now has a row of larger ratchet bolts all the way round it: top, bottom and both sides. There are fewer bolts, and they sit an even distance from the edge and from each other.",
    points: [
      "The bolts are bigger and drawn as ratchet heads with a toothed ring, a silver dome and a dark hex socket.",
      "Fewer bolts sit along each edge, and now the bottom edge has them too.",
      "Bolts sit the same distance inside the panel on all four sides and never cross the panel edge or touch words or pictures."
    ]
  },
  {
    id: "tb862",
    date: "Dec 27",
    title: "Reno, Share, Install app and Voice move off the panels",
    summary: "The floating buttons no longer sit over the steel panels. On a computer they dock at the bottom of the left side menu. On a phone and tablet they sit in a bar above the bottom tabs.",
    points: [
      "On a computer, Share, Install app, Voice and Reno form a stack at the bottom of the left side menu, which has no bolts.",
      "On a phone and tablet, Share, Install app and Reno sit in one full-width bar above the bottom tabs; Voice is in the tab bar on a phone.",
      "Each page now ends above the bar, so the last steel panel is never covered."
    ]
  },
  {
    id: "tb861",
    date: "Dec 27",
    title: "More bolts and clear space around them",
    summary: "The steel panels now have extra bolts along the top and down both sides, and every panel keeps its words and pictures clear of the bolts.",
    points: [
      "Each steel panel keeps a bolt in every corner and gains evenly spaced bolts along the top edge and down both sides.",
      "Every panel now has a little more space inside its edge, so words, badges and pictures never touch or cover a bolt.",
      "Picture banners, fold-out headers, full-width table cards and the Reno chat keep plain steel with no bolts."
    ]
  },
  {
    id: "tb860",
    date: "Dec 27",
    title: "Metal bolts on the corners of the steel panels",
    summary: "Every brushed stainless steel panel now has a metal bolt in each corner. Each bolt is a round silver head with a dark slot and a small shadow.",
    points: [
      "Each corner of the steel panels carries one metal bolt: cards, stats, page headers, hero panels, pop-ups and receipts.",
      "The bolts are small round silver heads with a dark slot, a light shine and a soft shadow.",
      "The brushed steel grain, the dark coat, the colours and the words did not change."
    ]
  },
  {
    id: "tb859",
    date: "Dec 27",
    title: "Straight shingles and gold token pills",
    summary: "The black shingle background now has straight, level rows with the tab cuts lined up, and every gold pill shows a small gold token picture at its right end.",
    points: [
      "The onyx black shingles in the background are redrawn on a true grid. Every row is straight and level, and the tab cuts line up from row to row.",
      "We checked every gold pill in the app. Token bid, Just listed and the Premium badge all keep near-black words on gold, so the text stays easy to read.",
      "Each gold pill now has a small gold token picture (a coin with tiger stripes and a star) at its right end."
    ]
  },
  {
    id: "tb858",
    date: "Dec 27",
    title: "Bigger words on every button",
    summary: "Button words are larger now. Normal buttons grow from about 14.5px to 17px, small buttons grow a little, and side menu buttons grow to 15.5px. The button colours, shapes and shadows stay the same.",
    points: [
      "Normal buttons (copper and steel) now show 17px words instead of about 14.5px.",
      "Small buttons grow to 15.6px, small medium buttons to 16px, and side menu buttons to 15.5px.",
      "Long side menu button words now drop to a second line instead of being cut off, and side menu group names stay whole.",
      "The phone tab bar keeps 13px words so the seven labels do not touch, and the button colours, edges and shadows did not change."
    ]
  },
  {
    id: "tb857",
    date: "Dec 27",
    title: "Bigger, bolder orange words on onyx black shingles",
    summary: "All orange writing is a little bigger and extra bold now. Behind the brushed stainless steel panels, the page shows black architectural asphalt shingles in Onyx Black. A dark coat sits over the shingles so the words stay easy to read.",
    points: [
      "Every orange word is a bit bigger (about one and a half pixels more) and heavier now.",
      "The orange labels, kickers, stat keys, table heads, menu links and numbers all use the bigger bold style.",
      "Behind the brushed stainless steel panels, the page now shows onyx black architectural asphalt shingles.",
      "The steel panels, the white writing and the copper buttons did not change."
    ]
  },
  {
    id: "tb856",
    date: "Dec 27",
    title: "Token bid pill is easy to read",
    summary: "The Token bid pill is gold, and its words had turned orange, so they nearly vanished. The words are near-black now, bold and without glow, so they read clearly on the gold.",
    points: [
      "The Token bid pill on the market page now has near-black words on the gold fill.",
      "The words are bolder and have no glow, so they stand out.",
      "The other bid pills and the rest of the page did not change."
    ]
  },
  {
    id: "tb855",
    date: "Dec 27",
    title: "Brushed stainless steel in the background",
    summary: "The hammered, dimpled metal is gone. Every steel box now shows brushed stainless steel: straight, fine grain running across the panel. The dark coat, edges and colours did not change, so the white and orange words stay easy to read.",
    points: [
      "The metal in the background is brushed stainless steel now, with straight fine lines instead of hammer marks.",
      "Cards, headers, notes, the side menu, top bar, phone tab bar, inputs, menu rows and message bubbles all use the new steel.",
      "The dark coat, edges and shadows are the same, so the white and orange words stay easy to read.",
      "The orange words and the copper buttons did not change."
    ]
  },
  {
    id: "tb854",
    date: "Dec 27",
    title: "More orange lines in white, easy-to-read Reno notice",
    summary: "The last orange sentence lines are white now: empty box lines, form hints, helper lines, deck hints and list sub lines. The orange headings, labels and menu links stay tangelo orange. The Reno notice box is darker so its words are easy to read.",
    points: [
      "Empty box lines, form hints, helper lines, deck hints and list sub lines are white now.",
      "Headings, labels, kickers, menu links and numbers stay tangelo orange.",
      "The Reno notice box is darker, and both the title and the body are white, so the words read clearly.",
      "The white writing has only a dark edge under the letters, so it reads well on steel."
    ]
  },
  {
    id: "tb853",
    date: "Dec 27",
    title: "Orange paragraphs now in white",
    summary: "The orange headings and labels stay tangelo orange, like the Tiger Striped title. The orange sentence writing is plain white now: notes, page intros, hints, small lines, footers, banners and privacy lines.",
    points: [
      "Headings, labels, kickers, menu links and numbers stay tangelo orange.",
      "The sentence writing that was orange is white now.",
      "The white writing has only a dark edge under the letters, so it reads well on steel.",
      "The steel boxes, the copper buttons and the rest of the page did not change."
    ]
  },
  {
    id: "tb852",
    date: "Dec 27",
    title: "Orange words a bit more orange",
    summary: "The tangelo orange words move a little toward orange. They now read as orange with a warm red edge, not as red. They keep the same bold weight and the same crisp look with a narrow soft edge and a dark edge under the letters.",
    points: [
      "All orange words shift a little toward orange, away from red.",
      "The words still use the tangelo family, with a warm red edge.",
      "The orange menu links in the side menu and the phone menu use the same orange.",
      "The steel boxes, the copper buttons and the rest of the page did not change."
    ]
  },
  {
    id: "tb851",
    date: "Dec 27",
    title: "Orange words in tangelo orange",
    summary: "The orange words are tangelo orange now: a deeper, redder orange, like the tangelo fruit. They keep the same bold weight and the same crisp look with a narrow soft edge and a dark edge under the letters.",
    points: [
      "All orange words switch from bright orange to tangelo orange, a deeper, redder orange.",
      "The words stay bold and crisp, with only a narrow soft edge and a dark edge under the letters.",
      "The orange menu links in the side menu and the phone menu use the same tangelo orange.",
      "The steel boxes, the copper buttons and the rest of the page did not change."
    ]
  },
  {
    id: "tb850",
    date: "Dec 27",
    title: "Crisp, bright orange words with less glow",
    summary: "The orange words keep the same bright hot orange and bold weight, but the wide glow is cut back. Each orange word now has only a narrow soft edge and a dark edge below the letters, so the words look crisp. The orange links in the side menu and phone menu have no glow now.",
    points: [
      "Orange words keep the same bright orange colour and bold weight. They now look crisp and bright.",
      "The wide orange glow is gone. Each orange word has only a narrow soft orange edge and a dark edge under the letters, so it stands off the steel.",
      "The orange links in the side menu and the phone menu have no glow now.",
      "The steel boxes, the copper buttons and the rest of the page did not change."
    ]
  },
  {
    id: "tb849",
    date: "Dec 27",
    title: "Orange words pop more, real steel on every steel box",
    summary: "Orange words are a hotter, brighter orange now, bolder, with a wider orange glow and a dark edge. Every steel box now shows real hammered steel: cards, headers, the side menu, top bar, phone tab bar, news strip, menu rows, input fields and message bubbles.",
    points: [
      "Orange words are brighter and bolder now. They carry a wider orange glow and a dark edge so they stand out from the steel.",
      "Every steel box now has the hammered forged steel photo: cards, stats, page heads, notes, tiles, menu rows, the side menu, top bar, phone tab bar, news strip, input fields and message bubbles.",
      "A dark coat sits over the photo on each box so the words stay easy to read.",
      "On a phone, the steel tiles are smaller so the hammer marks stay crisp."
    ]
  },
  {
    id: "tb848",
    date: "Dec 27",
    title: "Darker copper buttons and hammered steel behind words",
    summary: "Copper buttons are darker: the face falls from copper to dark bronze, with bold grain and white words. The steel behind the Alberta roof prices card is a different steel now: a hammered, forged plate with pebbled dents and bright hammer marks. The other steel boxes that carry words use the same hammered steel, under a dark coat so the words stay easy to read.",
    points: [
      "Copper buttons are darker now. The face falls from copper to dark bronze. The grain stays bold and the words stay white.",
      "The steel behind the Alberta roof prices card is a different steel now: a hammered, forged plate with pebbled dents and bright hammer marks.",
      "The other steel boxes that carry words use the same hammered steel: cards, stats, page heads, notes and tiles.",
      "A dark coat over the steel keeps the words easy to read."
    ]
  },
    {
      id: "tb847",
      date: "Dec 27",
      title: "Jungle style button words, darker steel, lighter copper",
      summary: "Every button word is white again in the carved jungle style font. Copper buttons are lighter and bolder. Steel buttons are darker, and every steel surface sits on a base that falls past black for depth.",
      points: [
        "The words on every button are white again, on copper and on steel. They use the carved jungle style font (Tiger Viking) in bold capitals and stay a size that fits each button.",
        "Copper buttons are lighter and bolder: a brighter copper face, heavier grain, a stronger rim and a bigger shadow.",
        "Steel buttons are darker, with the same bold brushed grain and white words.",
        "Every steel surface (cards, boxes, headers, menu rows, the side menu, top bar, fields and bubbles) now sits on a base that falls past black for depth."
      ]
    },
    {
      id: "tb846",
      date: "Dec 27",
      title: "Darker steel behind Alberta roof prices",
      summary: "The steel photo behind the Alberta roof prices card is darker. It keeps the big, clear brushed grain and scratches, so the steel still reads clearly on a phone and on desktop.",
      points: [
        "The steel plate photo behind the Alberta roof prices card is darker, and the dark coat over it is a little stronger.",
        "The grain is the same big, clear size as before, so the steel still reads clearly on a small screen.",
        "The white and orange words on the card are easier to read on the darker steel."
      ]
    },
    {
      id: "tb845",
      date: "Dec 27",
      title: "Bigger, clearer steel grain behind Alberta roof prices",
      summary: "The steel photo behind the Alberta roof prices card now shows bigger, clearer metal grain on phones and on desktop, so the steel reads clearly on a small screen.",
      points: [
        "A new steel plate photo has bolder brushed grain, wider scratches and more contrast.",
        "The photo is shown larger on screen, and the dark coat is thinner, so the metal grain reads clearly on a phone as well as on a computer.",
        "The words on the card stay easy to read. The other steel boxes, the copper buttons and the menu did not change."
      ]
    },
    {
      id: "tb844",
      date: "Dec 27",
      title: "White headers and a white and orange menu",
      summary: "Every header is plain white. In the side menu and the phone menu the group headers are white, and the links take turns white, orange, white, orange. Menu words have no shadow or glow.",
      points: [
        "Page titles, card titles, table column headers and the small label above a title are all plain white with no shadow.",
        "In the side menu and the phone menu, the group headers are white and the links take turns: first link white, next link orange, next white, and so on down each group.",
        "The open page in the menu stays white, so you can always see where you are.",
        "Menu words have no shadow or glow around the letters."
      ]
    },
    {
      id: "tb843",
      date: "Dec 27",
      title: "Bolder steel grain on every steel surface",
      summary: "The metal grain on steel buttons, menu rows, steel boxes, the side menu, top bar, fields and bubbles is now bolder, with wider bands, stronger brushed lines and brighter scratches. Button words on phone screens were checked and all fit cleanly.",
      points: [
        "Steel buttons, menu rows, steel boxes, cards, headers, the side menu, top bar, phone tab bar, news strip, input fields and message bubbles now show bolder metal grain: 3px light and dark bands in place of 2px, stronger diagonal brushed lines and brighter, wider scratches.",
        "The steel shades, the copper buttons, the black words on copper buttons and the real steel photo behind the Alberta roof prices card stay the same.",
        "Button words on phone screens were checked on many pages. No button word is cut off, the page does not scroll sideways, and the phone tab bar words stay small and fit in one row."
      ]
    },
    {
      id: "tb842",
      date: "Dec 27",
      title: "Clearer steel, sharp orange words, black words on copper buttons",
      summary: "The Alberta roof prices card shows a brighter, clearer steel photo. Orange words are sharp with no shadow. Copper buttons now use black words, and every button word is heavier and a little larger.",
      points: [
        "The steel photo behind the Alberta roof prices table is brighter and the dark coat is thinner, so the brushed grain and scratches read clearly.",
        "The orange words have no shadow under the letters now. They stay bright orange and look sharp.",
        "The words on the copper buttons are now black with a thin light edge below each letter. They are easy to read on the copper face.",
        "Every button word on steel and copper buttons is heavier and a little larger."
      ]
    },
    {
      id: "tb841",
      date: "Dec 27",
      title: "Real steel photo behind Alberta roof prices",
      summary: "The Alberta roof prices card now shows a high-resolution photo of brushed steel plate as its background, with a light dark coat so every word stays easy to read.",
      points: [
        "The card behind the Alberta roof prices table now uses a real high-resolution photo of brushed steel plate. You see the fine grain, the long light scratches and the soft sheen of real steel.",
        "A light dark coat sits over the photo so the white and orange words stay crisp and easy to read.",
        "The steel stays dark and cool. There is still no yellow or gold tone anywhere on the page."
      ]
    },
    {
      id: "tb840",
      date: "Dec 26",
      title: "Neon orange words with no glow",
      summary: "The orange words keep the bright neon orange colour, and the soft glow around the letters is gone.",
      points: [
        "The soft orange glow around the orange words is removed. The words keep the same bright neon orange colour and the same bold weight.",
        "Only a thin dark shadow under each letter stays, so the words look clean and sharp on the dark steel.",
        "The bolder white button words and the bigger steel grain did not change."
      ]
    },
    {
      id: "tb839",
      date: "Dec 26",
      title: "Bolder, clearer words on every button",
      summary: "The words on buttons stay white and are now heavier and a little larger, with a dark edge and a soft light halo, so they stand clear of the metal grain.",
      points: [
        "The words on every steel and copper button are now much bolder and slightly larger. A crisp dark edge and a soft light halo around each letter lift the words off the grain behind them.",
        "The words stay white on purpose. Black words on the dark steel buttons would be much harder to see, and the bottom of a copper button is dark brown, so black would fade there too.",
        "This covers main buttons, quiet buttons, icon buttons, the Store buttons, menu buttons and the small buttons in the top bar. Icon-only buttons keep their icons only."
      ]
    },
    {
      id: "tb838",
      date: "Dec 26",
      title: "Neon orange words and bigger steel grain",
      summary: "The orange words are now a bright neon orange with a soft orange glow. Every steel button, menu row, box, field and bubble shows bigger, bolder metal grain.",
      points: [
        "All orange words, labels, notes, links, table heads, stars, footers and the logo strip word TIGER STRIPED are now a bright neon orange with a soft orange glow around the letters. Main words stay white.",
        "The grain on steel buttons, menu rows, menu buttons and dropdown choices is now twice as wide and stronger, with bright and dark bands side by side across the whole button.",
        "Steel boxes, cards, headers, the side menu, top bar, phone tab bar, news strip, text fields and message bubbles also show wider, bolder brushed grain and brighter scratches. The steel shades and the copper buttons stay the same.",
        "There is still no yellow or gold tone anywhere on the page."
      ]
    },
    {
      id: "tb837",
      date: "Dec 26",
      title: "Seamless scrolling on phones and computers",
      summary: "The page no longer stalls when a scroll starts or stops. Scrolling up and down is steady now.",
      points: [
        "The cause of the stutter is gone: every time a scroll started, the app restyled the whole page in one go. On a long phone page that was a short freeze at the start and at the end of each scroll.",
        "A moving page is left alone now. When a saved change redraws the same screen, the app no longer pulls a coasting phone scroll to a stop.",
        "On phones, the store photo buttons drop their live blur and the store photos drop their colour filter, so the long store pages repaint less while you swipe.",
        "Store photos now decode in the background, so photos do not stall the scroll as they come into view."
      ]
    },
    {
      id: "tb836",
      date: "Dec 26",
      title: "Bigger, bolder copper grain on the important buttons",
      summary: "The grain on the copper buttons is now wider and bolder, so the bright and dark bands are easy to see on a phone screen.",
      points: [
        "The copper grain lines are now two times wider and stronger, with bright copper bands and dark bands side by side across the whole button.",
        "The brushed diagonal marks are wider and stronger too, so the copper face looks like cut metal on small phone screens.",
        "The bright copper face, the light copper rim and the soft copper glow stay the same. Copper buttons still stand clearly apart from the dark steel buttons.",
        "Primary buttons, main Save and Add buttons, the Store buttons and the Add item and View item buttons all use the bigger grain. The words stay white and bold."
      ]
    },
    {
      id: "tb835",
      date: "Dec 26",
      title: "Clearer copper grain on the important buttons",
      summary: "The important copper buttons now show a stronger metal grain and a brighter copper face, so they stand out clearly against the dark steel buttons.",
      points: [
        "The copper buttons now have stronger grain lines, with more light and dark in each line, so the brushed metal look is easy to see.",
        "The copper face is brighter and more orange, with a bright copper rim and a soft copper glow around the edge. Copper buttons now stand apart from the dark steel buttons at a glance.",
        "Primary buttons, main Save and Add buttons, the Store buttons at the side and top, and the Add item and View item buttons all use the same clear copper grain.",
        "The words on copper buttons stay white and bold with a dark shadow behind them. Quiet buttons stay fine grain steel, and the copper has no yellow or gold tone."
      ]
    },
    {
      id: "tb833",
      date: "Dec 26",
      title: "Brighter, bolder orange words and bigger small print",
      summary: "The orange words are now a deeper, brighter orange with bold weight, so they stand out clearly on dark steel. Small print on every page is now larger.",
      points: [
        "All orange second words, labels, notes, links, table heads, ticker labels, store stars and footers now use one vivid orange with bold weight and a dark shadow behind the words.",
        "Small print such as hints, counts, labels, badges, chips, table heads and footers is now bigger on every page, with a minimum easy-to-read size. On phones the small print grows too.",
        "The logo strip word TIGER STRIPED also uses the brighter orange.",
        "Main words stay white, and the dark steel boxes and fine grain buttons did not change."
      ]
    },
    {
      id: "tb832",
      date: "Dec 26",
      title: "Steady scrolling and finer grain buttons",
      summary: "Pages no longer jump or scroll roughly. Buttons and menu buttons now wear a finer grain of cut steel, and the background colours stay the same.",
      points: [
        "The page background no longer stays pinned while you scroll. A pinned background made phones repaint the whole screen on every swipe. Scrolling is smooth now, and the page no longer bounces at the ends.",
        "When a screen refreshes the same page, it holds your place until all pictures and blocks have their full height again, so the page does not jump up and down.",
        "All buttons now have a finer cut steel grain: thin hairline lines close together over the same steel fall to black. Menu rows, group headers, the Menu buttons and dropdown choices keep their dark steel background but show the finer grain too.",
        "Swipe decks snap more gently, so swiping through store items and auction lots is smooth."
      ]
    },
    {
      id: "tb831",
      date: "Dec 26",
      title: "Tiger Market tiger picture shows whole again",
      summary: "The picture of the tiger on the roof at the top of Tiger Market is no longer cut off. The whole tiger and roof now show on a phone and on a computer.",
      points: [
        "On a phone the picture used to be pressed into a thin strip, so most of the tiger was hidden. It now shows at its full shape, with the whole tiger, roof and sunset in view.",
        "On a computer the picture also keeps its full shape, so the tiger's head and tail are not trimmed at the sides.",
        "The picture still sits in the dark steel market heading box with its rounded corners."
      ]
    },
    {
      id: "tb830",
      date: "Dec 26",
      title: "Tab bars and the top news strip wear scratched steel",
      summary: "The tab bars and the top news strip now have the same scratched steel look as the rest of the app. Tab words and news words are bigger, bolder and white or bright orange so they are easy to read.",
      points: [
        "Every tab bar, including the payroll tabs, schedule tools, TradeSbook tabs, card trade and time tabs and the page tabs, now sits on a scratched steel bar. Each tab is a scratched steel piece of its own, and the open tab keeps the bright copper mark and white words.",
        "The top news strip now shows light scratches and brushed steel grain over its dark steel base. The numbers and words are white, and the labels are bright orange with a bold weight.",
        "The phone tab bar words are white and bolder too, so the five tabs at the bottom and the Menu button are easy to read."
      ]
    },
    {
      id: "tb829",
      date: "Dec 26",
      title: "Product pictures show again on the swipe deck",
      summary: "The product pictures on the Tiger Striped Store swipe cards, and on the other swipe decks, show again. A dark steel overlay had covered them.",
      points: [
        "The swipe card keeps its dark steel frame, but the picture now sits on top and shows clearly, before and after you swipe.",
        "The same fix brings back the pictures on the Tiger Market deck, the job decks and the Tradesbook deck.",
        "The cards stay dark and the words on them stay white."
      ]
    },
    {
      id: "tb828",
      date: "Dec 26",
      title: "Lighter scratches, scratched steel menu and bubbles",
      summary: "The cut steel scratches are now lighter and easier to see. The side menu rows, menu buttons and message bubbles show scratched steel too, so every part of the app matches.",
      points: [
        "All light scratches on the cut steel boxes, side menu, top bar and phone tab bar are brighter now, so the brushed metal look shows clearly.",
        "Every menu row in the side menu, the group headers, the Menu button on a phone and the round menu button on the top bar now wear scratched steel.",
        "Message bubbles keep their diamond tread and now show brighter scratches and brushed steel grain.",
        "Everything stays dark and buttons keep their smoother satin steel finish."
      ]
    },
    {
      id: "tb827",
      date: "Dec 26",
      title: "Side menu, top bar and bubbles match the cut steel",
      summary: "The side menu, top bar, phone tab bar and message bubbles now show the same light scratch and brushed steel texture as the boxes, so the whole app matches the cut steel look.",
      points: [
        "The side menu, top bar, phone tab bar and scrolling news strip show fine light scratches and brushed hairlines over the same dark steel shade.",
        "Message bubbles keep their diamond tread and now have the same light scratch streaks and brushed grain on top.",
        "Your own bubbles stay a touch lighter than the other person's bubbles, so they are still easy to tell apart. Everything stays dark."
      ]
    },
    {
      id: "tb826",
      date: "Dec 26",
      title: "Cut steel boxes get light scratches",
      summary: "The cut steel boxes now show fine light scratch streaks and brushed hairlines, so they look more like real cut metal. The boxes stay dark and still fade to black.",
      points: [
        "Fine bright scratches at slightly different angles sit over the darker brushed grain on cards, stat boxes, page heads, modals, notes, tab bars, receipts, the market bands, tiles, the Welcome install box and the pawn header.",
        "A few darker hairline scratches give the steel more depth, like marks left by a cutting tool.",
        "Boxes stay the same dark steel shade, so the whole app still matches."
      ]
    },
    {
      id: "tb825",
      date: "Dec 26",
      title: "Buttons get their own fine steel finish",
      summary: "Every button now has a finer satin steel finish, smooth with very fine brushed lines, so buttons look different from the cut steel boxes behind them.",
      points: [
        "All buttons share one fine steel finish: primary, ghost, round icon buttons, the Store button, the Install button, filter chips and follow buttons.",
        "The fine steel starts a little lighter than the boxes and falls to black, with a thin polished edge on top.",
        "The cut steel boxes, side menu and top bar keep their deeper cut metal look, so buttons stand out clearly."
      ]
    },
    {
      id: "tb824",
      date: "Dec 26",
      title: "Steel boxes get a cut metal look",
      summary: "Every steel box now has a cut metal finish: fine brushed grain, a bright cut edge on top and a dark cut edge underneath. The boxes still start dark grey and fade to black.",
      points: [
        "Cards, stat boxes, page heads, modals, notes, inputs, tab bars, receipts, the market bands, the side menu and the top bar show fine brushed steel lines and a crisp bevel edge.",
        "The cut metal look uses the same dark steel shade as before, so the whole app still matches.",
        "Message bubbles keep their diamond tread and now have the same crisp cut edge."
      ]
    },
    {
      id: "tb823",
      date: "Dec 26",
      title: "Every box starts darker to match the dark steel look",
      summary: "Some boxes and panels still started lighter or warmer than the rest. Every box now starts at a darker grey steel shade and fades to black, so the whole app matches.",
      points: [
        "All cards, stat boxes, page heads, modals, notes, inputs, the side menu and the top bar now start darker and fade to black.",
        "Tab bars, receipts, the market bands, the store tiles, the Welcome install box, the pawn shop header and the message bubbles use the same darker steel start.",
        "Copper bands on the market and trades pages are toned down to dark steel so nothing looks lighter than the rest."
      ]
    },
    {
      id: "tb822",
      date: "Dec 26",
      title: "Monitor picture, steel boxes that fade to black, black buttons and no fill bars",
      summary: "The Monitor page now opens with its own white tiger picture. Every box that holds writing or buttons now has a graded steel finish that starts dark grey and fades to black. The gold buttons are now black with white words.",
      points: [
        "Pictures: the Monitor page shows the white tiger with a copper magnifying glass and a chart on a monitor. The Money page keeps its white tiger at the money desk picture.",
        "Steel boxes: cards, stat boxes, page heads, modals, notes, the side menu and the top bar now use a graded steel finish. Each box starts dark grey and fades to black, with no bright fading.",
        "Buttons: the gold buttons, the active menu row and the active tab are now black steel with white words. Input fields are dark steel too.",
        "Bars: the market heading word gone! no longer uses a clipped gradient that could paint as a bar. It shows as plain orange words.",
        "Crew payout form: Record a crew payment now accepts a blank Reference, as the label says. Before, the form refused to send the payment until a reference was typed."
      ]
    },
    {
      id: "tb821",
      date: "Dec 26",
      title: "Copper and black TS logo, white and orange words, copper buttons, grey steel bubbles",
      summary: "Every page now opens with the copper and black TS monogram at the very top. Yellow and gold letters are gone: main words show in white and second words show in visible orange. Buttons are toned copper and message bubbles are dark grey steel with a diamond tread.",
      points: [
        "Top strip: the copper and black TS logo sits at the very top of every page on computer and phone, on the office screens and the public pages. The side menu brand uses the same copper and black logo.",
        "Words: headings and main words are solid white. Labels, small print, notes and other second words are visible orange, never yellow or gold.",
        "Buttons: main buttons, the active menu row and the active tab now use a toned copper finish instead of gold.",
        "Message bubbles: job chat, direct messages, sales messages and Reno AI bubbles now use dark grey steel with a diamond tread and white words."
      ]
    },
    {
      id: "tb820",
      date: "Dec 26",
      title: "Stat boxes show their numbers again, not fill bars",
      summary: "The gold gradient text on stat values painted the whole number box as a solid bar in many portals. Every stat value on every page now shows as a plain white number again.",
      points: [
        "The stat cards on every portal (Today, Money, Escrow, Subscriptions, Sales desk, Accounting, Auction portal, Audit trail and the rest) now show readable white numbers.",
        "Account stat cards and the four Audit trail wheel record figures use the same solid white numbers, with no gradient, shine or shadow."
      ]
    },
    {
      id: "tb819",
      date: "Dec 26",
      title: "Super tokens and the spin wheel stay in step, and partner payouts post to the books",
      summary: "Super token balances, wheel spins and XP rows now save and load for every account, so the wheel totals and history are right on every device. Every partner payment now writes its cash movement and books entry, and only an administrator can release partner money.",
      points: [
        "Super token sync: partners, sales associates, crew, customers and the owner all reload with their own Super XP balance, history and tokens used, plus their own wheel spins and XP rows. The office keeps every spin for the totals, and a save can only add that account's own new rows.",
        "Spin stats: the wheel panel now counts only the signed-in account's spins in its audit line, and the totals cover all accounts from the office record.",
        "Wheel records view: the Audit trail XP Spin Wheel records card shows readable numbers and a Show all spins button to see every spin, not just the newest 12.",
        "Partner payouts: Release crew payment now takes the money from company cash, writes a Contractor expense and posts Subcontractor labour against Cash in the books. Holdback release cannot take cash below zero. Paying a partner invoice pays the recorded invoice amount, not a reworked figure.",
        "Pay partner buttons show only to an administrator and only when the job is ready. Release all on Today reports every payment that did not go through."
      ]
    },
    {
      id: "tb818",
      date: "Dec 26",
      title: "Old and imported jobs and purchase orders open again",
      summary: "A saved or imported job with no auction record, or a purchase order with no line list, stopped several signed-in screens with an error. The workspace now fills in the missing lists on load, so the work orders, auctions, subscriptions, purchase orders and roofing screens open.",
      points: [
        "On load, every saved job without an auction record gets an empty draft auction, every auction gets its bid list filled in, and every purchase order gets a line list, so no screen stops on a missing list.",
        "Checks on the signed-in screens found no other page errors or sideways overflow. The sales seat changes, the escrow portal picture and the earlier fixes are now live."
      ]
    },
    {
      id: "tb817",
      date: "Dec 26",
      title: "Sales seats: $400 a month charged and linked to the sales associate account",
      summary: "Every sales associate now has a Sales seat card on their portal. The seat costs $400 a month plus 5% GST ($420). When the associate pays, the payment is saved on their sales associate account and shows in their payment list and in the office records.",
      points: [
        "Sales seat card on the sales portal: plan $400 a month + $20 GST = $420, status (free trial, payment due or paid this month), the linked sales account id and email, and the last seat payments with account id, amount and date.",
        "Pay button: pay $420 by card with the Stripe card form, open the Stripe Payment Link when the office has pasted one, or record an Interac e-Transfer to office@tigerstriped.ca with memo SEAT-<id> (auto-deposit is on). A payment marks the sales associate record paid for the month, sets the account active, adds a sales seat payment row with the sales account id and email, and writes the audit trail and an alert to the office and the associate.",
        "Monthly billing run: every sales seat past its 2-week free trial is billed $400 + $20 GST, marks that sales associate paid for the month and files a payment row and invoice linked to the sales account id and email.",
        "Stripe Payment Link returns now wait in the office Stripe payments card and an administrator confirms each one after it shows as paid in Stripe. A confirmed sales seat payment is applied to the matching sales associate account.",
        "A sales associate's own saves keep the seat payment and paid state they made for their own account, and the rest of the roster and seat payments stay as the office holds them."
      ]
    },
    {
      id: "tb816",
      date: "Dec 26",
      title: "Escrow portal picture: three tigers on a dusk road",
      summary: "The Escrow portal now opens with a picture at the top of the page: three tigers standing on a road at dusk, and the tiger in the middle holds a pack of money in its jaws.",
      points: [
        "The picture sits at the very top of the Escrow portal page, above the title and the money figures.",
        "On a phone the whole picture fits the screen width; on a computer it fills the top of the page and stays a steady banner height."
      ]
    },
    {
      id: "tb815",
      date: "Dec 26",
      title: "Dusk tiger-striped background, steel message bubbles and bigger, bolder words",
      summary: "The sky behind every page is now a summer dusk with soft dark tiger stripes instead of the sunburst rays. The slow light sweeps across the screen are gone. Message bubbles wear a steel diamond-tread finish, the words are brighter and heavier, and the smallest print is bigger.",
      points: [
        "Background: deep blue high in the sky, then mauve, rose and a low copper glow on the horizon, with dark stripes running through it. The panels, headers and cards are darker and calmer, with no bright halo around them.",
        "The slow band of light that crossed the screen, the header sheens, the card and Market card shines and the button glints are switched off.",
        "Message bubbles in chats, the sales chat and Reno use a steel diamond-tread texture, like the steps on a semi truck. Your own bubbles have a warmer steel tone.",
        "Text is heavier and brighter. Small print under 13px is raised to 13px and wraps inside its box.",
        "Market: sellers edit their own stock count (Edit stock on their auction row, the listing details and each live row of the Market stock bar). Sales associates can sell in the Market and the Pawn shop as themselves. A phone dialog is no longer closed about a second after it opens while the saved records finish loading."
      ]
    },
    {
      id: "tb814",
      date: "Dec 26",
      title: "Market sellers edit their own stock, and dialogs stay open on a phone",
      summary: "Sellers can now change the stock count on their own Market listing at any time. A phone that was still loading its saved records no longer closes a dialog the person had just opened, such as Start an auction or Sell an item.",
      points: [
        "Market: the seller sees the stock count on each of their own auctions and gets an Edit stock button on the auction card, on the listing details and on every live row of the office Market stock list.",
        "Edit stock opens a small form: type how many you have now (0 shows Sold out) or leave it blank for Not counted. The change is saved on the listing, written to the audit trail, and the stock shows at once on the cards and phone swipe deck while the Market stock bar is open.",
        "On a phone, the dialog for Start an auction, Sell an item on the Pawn shop, or any other opened form is no longer closed about a second after it opens when the saved records finish loading.",
        "Sales associates can start a Market auction and send an item to sell on the Pawn shop with their own name and email as the seller."
      ]
    },
    {
      id: "tb813",
      date: "Dec 26",
      title: "Launching a job to auction opens the live job again",
      summary: "Launching a work order sent the job to the auction, then the job page stopped on an error because an older saved workspace was missing its watch list. The list is now filled in, so the job page opens and shows the live auction.",
      points: [
        "Launch live auction on a new work order now lands on the live job page, with the auction open and the toast confirmed.",
        "Post to auction on a draft job page works again, and the Watch job and Pass buttons no longer fail on an older saved workspace.",
        "Saved workspaces missing a list field are repaired when they load, so a page never stops on an undefined list."
      ]
    },
    {
      id: "tb812",
      date: "Dec 26",
      title: "Small-phone layout fixes: no more cut-off text or buttons",
      summary: "I checked the main pages on a small phone and a big phone and fixed the spots where text or buttons were cut off at the screen edge.",
      points: [
        "The signed-in account banner now wraps a long account email inside its box, so it no longer runs off the screen on the Market, Store and other pages.",
        "Tradesbook: the header text and the long Premium chip stay inside the card on a small phone.",
        "Tiger Store: the store credit card and the monthly report note wrap a long account email inside the card.",
        "Market: the text side of an asset card stays inside the card and the buttons wrap instead of being cut off.",
        "Job map: the Coverage and demand table shows full city names on its own rows instead of shortening them, and its card header wraps cleanly.",
        "Owner's morning and Owner dashboard: cards stack one per row on the smallest phones, so money values and labels are not clipped."
      ]
    },
    {
      id: "tb811",
      date: "Dec 26",
      title: "The work order form keeps what you type, and its buttons stop wiping the page",
      summary: "The New work order form now saves every field into the draft as you type. Buttons, photo uploads and live refreshes redraw the same customer, address, area, scope and material counts instead of a blank form. Post to auction from the work orders page keeps you on that page.",
      points: [
        "Typing a customer, address, scope, area or material count is kept the moment it changes. Any redraw of the page \u2014 a button, adding a photo, a live update from another device \u2014 draws those values back.",
        "Material quantities typed by hand are kept when the form redraws or a draft is saved, and the material subtotal no longer drops to $0.00 while a quantity is typed. A manual material choice in the row no longer gets read as the quantity.",
        "Adding or removing a measurement photo keeps every field you already filled in. Photos on the form are saved with a draft and with the auction.",
        "Street front and top view site photos are now saved with the work order when the auction launches, the same as when a draft is saved.",
        "Post to auction on the Drafts ready to launch list no longer jumps to the job page. You stay on Work orders, the toast confirms the auction, and anything you were typing in the new work order form stays."
      ]
    },
    {
      id: "tb810",
      date: "Dec 26",
      title: "XP Spin Wheel records are audited, and the wheel shows your spin history",
      summary: "Every wheel spin is checked against its prize slice, its XP earn and spend rows, any Super XP wallet row and its audit trail line. The wheel panel now lists your spin history, and the Audit trail page has a Wheel records card.",
      points: [
        "The XP Spin Wheel panel has a Spin history list for the signed-in account. Each row shows the prize, whether it was a free spin or an extra spin paid with XP, the time and the spin id. The newest 5 show first, and Show all opens the rest.",
        "Every spin row now carries the reference of its audit trail line, and the audit line names the spin id, so the spin and the trail line find each other.",
        "Each history row shows Records match, or the exact problem when a record does not add up. A summary line gives the audit result for every spin on record.",
        "The Audit trail page has a new XP Spin Wheel records card. It shows spins on record, free and paid counts, XP won and XP paid in, Super XP and tokens won, and a list of the newest spins across every account with the check on each one.",
        "The audit flags a missing XP earn row, a missing paid-spin XP spend row, a missing Super XP wallet row, a prize that does not match its slice, a missing audit line, and any XP, Super XP or audit line that points to a spin no longer on record."
      ]
    },
    {
      id: "tb809",
      date: "Dec 26",
      title: "Today, Money and Accounting update live for an admin who stays signed in",
      summary: "The money totals on Today, Money, Accounting and the owner screens now change live when another device saves a bill, a payment or a purchase. Before, only the lists changed and the totals waited for a reload.",
      points: [
        "The money totals on Today, Money, Accounting and the owner dashboard are added up by the office. The live refresh now reads those totals again with the new copy, so they change with the live update too.",
        "A page that saved a small change of its own could move past another device's change and skip it. The live refresh now compares against the last copy it read from the office, so the other device's change still lands.",
        "Checked with two signed-in sessions on Today, Accounting, Money, the Customer book, Work orders, the office store admin and the Market ledger, on a desktop and on a phone. A lot listed from a second browser appeared on the phone Market deck without a reload."
      ]
    },
    {
      id: "tb808",
      date: "Dec 26",
      title: "Copper shine on the swipe decks, and the Store and Market decks on desktop",
      summary: "The swipe deck cards now wear the bright sunburst copper with a moving copper light band. The Tiger Striped Store deck and the Tiger Market deck also show on a desktop screen, under the page head, instead of only on a phone.",
      points: [
        "Every swipe deck card has stronger sunburst rays, a lighter copper fill, a bright gold border, a soft gold wash on the photo and a moving copper sheen. This covers the Store deck, the Market deck and the job decks, on a phone and on a desktop.",
        "On a desktop the Tiger Striped Store deck now shows under the store heading. It is a rail of item cards that scrolls sideways, with the photo, name, price, XP price, stock line and View item button.",
        "On a desktop the Tiger Market deck now shows under the market heading too. It scrolls sideways, with the lot, condition, time left, start bid and View lot button.",
        "The stock choice still holds on the Store deck: stock lines stay hidden until the office opens the Store stock bar. Copper shine off and reduced motion stop the moving light."
      ]
    },
    {
      id: "tb807",
      date: "Dec 26",
      title: "A Market stock bar on Tiger Market hides or shows stock counts",
      summary: "Sellers can type a stock count when they start an auction. The count stays hidden on the Market listing cards and the phone swipe deck until the office opens the Market stock bar on the Tiger Market page.",
      points: [
        "Start an auction now has a Stock count field. Type how many you have, or leave it blank for Not counted.",
        "Each Market listing card, the phone swipe deck card and the listing details show the stock count only while the office has the Market stock bar open. With the bar closed, buyers see no stock count.",
        "The Market stock bar sits on the Tiger Market page for the office. It lists every live and sold listing with its stock count, and the bar remembers whether it was left open or closed after a reload, like the Store stock bar.",
        "Listings started before this build show Not counted until a seller sets a count."
      ]
    },
    {
      id: "tb806",
      date: "Dec 26",
      title: "The Store product page hides the stock count",
      summary: "The Tiger Striped Store product page no longer shows the stock count. It follows the same stock choice as the product cards and the phone swipe deck.",
      points: [
        "The stock line is hidden in the product page buy box: in stock, only a few left, sold out and stock not counted. Guests, partners, crews, customers and the office see no stock count there.",
        "The Add with XP and Add for buttons still show Sold out when an item has no stock, so a sold-out item cannot be ordered. The back-in-stock email button still shows on a sold-out item.",
        "The office keeps every stock count in the Store stock bar on the store page: the low-stock alert, stock history and restock list. The product cards, the deck and the Edit item screen keep their stock details as before."
      ]
    },
    {
      id: "tb805",
      date: "Dec 25",
      title: "More copper shine on the Tiger Market",
      summary: "The Tiger Market hero and every listing card are brighter. They have stronger sunburst rays, lighter gold fills and a moving copper light band that passes across them.",
      points: [
        "The Tiger Market hero has wider, brighter gold rays, a larger sun glow, a brighter gold border and a moving copper sheen behind the words.",
        "Every listing card has stronger sunburst rays, lighter copper fills, brighter gold borders and the same moving copper sheen as the card headers. Cards with a picture also get a soft gold wash on the picture.",
        "Listing titles, notes and prices are lighter and easier to read on the brighter cards.",
        "The shine turns off for people who turn off copper shine or use reduced motion. The Store keeps its own look."
      ]
    },
    {
      id: "tb804",
      date: "Dec 25",
      title: "Brighter sunburst copper on every portal",
      summary: "The sunburst copper tones are brighter across the app: wider gold rays, a larger sun glow at the top of each page and warmer panels. All portals were checked, including Tool Delivery, TradeSbook, Tiger Market, the Market ledger, the trade portals, the driver desk and the What's new page.",
      points: [
        "Every page has stronger sunburst rays and a bigger warm gold sun glow behind the top of the page. The rays and glow are brighter on the lacquer portals and on the four portals that keep their own shell: Tool Delivery, TradeSbook, Tiger Market and the Market ledger.",
        "Cards, stats, page heads, heroes, notes, tabs and pop-up windows have warmer copper fills and brighter gold borders, with more glow behind them. The Market hero and listing cards carry the same brighter sunburst.",
        "Card headers keep their moving copper sheen, and the board headers and numbers get a stronger gold shine.",
        "The Tiger Striped Store keeps its own white heading and product look. Text sizes and layouts do not change."
      ]
    },
    {
      id: "tb803",
      date: "Dec 25",
      title: "XP Spin Wheel: spin from any page for 5 XP to 200 XP, Super XP or a super token",
      summary: "A new Spin button in the top bar opens the XP Spin Wheel on any page and in every portal. The wheel has 20 slices with a roofing nail as the selector. Two spins every 24 hours are free; extra spins cost 250 XP so the house keeps the edge. Above the wheel, All-time XP won and XP given out update on every spin across all portals.",
      points: [
        "The Spin button sits next to the Store button on every signed-in page. It opens the XP Spin Wheel over the page you are on, for partners, sales associates, crew members, the owner and customers.",
        "The wheel has 20 slices, each with its own sparkling colour: 18 XP prizes from 5 XP to 200 XP, 1 Super XP slice (100 Super XP) and 1 super token bullseye slice (1 token = 850 Super XP). A roofing nail at the top points at the winning slice. Every slice is 1 in 20.",
        "Above the wheel, All-time XP won shows this account's XP from the wheel, and XP given out shows all XP the wheel has paid to every portal. Both update at once when anyone spins. XP wins go into your regular XP balance (and your XP history); Super XP and tokens go into your Super XP balance.",
        "Spinning is free twice in a rolling 24 hours per account. After that a spin costs 250 XP, paid from your available XP. The 18 XP slices total 995 XP, so one spin averages about 106 XP of prizes; a paid spin costs 250 XP, which leaves the house about 144 XP per paid spin."
      ]
    },
    {
      id: "tb802",
      date: "Dec 25",
      title: "Km alerts name the customer, the customer page shows the km, and open accounts keep their stats live",
      summary: "Tool delivery km alerts now name the customer in the title and the message. The customer file shows each tool delivery request with the km the customer typed and the km on file. The live refresh is fixed so bids won and every stat update while a contractor, sales or worker account stays open.",
      points: [
        "The tool delivery alerts for a new request, an accepted distance and a changed distance now name the customer in the title and the body. The same text shows in the bell and in the phone notification.",
        "The customer file (Customer book) now has a Tool delivery km card. Each request shows the km the customer typed, the distance on file, whether it is waiting, confirmed or changed, and the customer total. The all-time customer history lists the tool delivery with the km too.",
        "The live refresh was audited and three blockers were fixed. The hidden Reno assistant panel was read as an open dialog, so the refresh stopped every time. A work order save (a bid, an award or a finished job) woke only that job's channel, never the company pages. And the unsaved-changes check compared the sign-in session with the saved copy, so an open account looked unsaved and skipped. Now Today, the auction portal, the earnings and crew screens and the driver desk update live, and the five-minute check runs.",
        "When the device has its own changes waiting, they are sent first and the live copy is taken as soon as they land. A visible dialog or a focused form field still pauses the redraw, so typing is never interrupted."
      ]
    },
    {
      id: "tb801",
      date: "Dec 25",
      title: "The Roles on file table scrolls sideways so no text is cut off",
      summary: "The Roles on file card at the bottom of the Roles and screens page kept its table cut off at the right edge with no way to reach the text. The table now scrolls sideways inside the card, and long cells wrap so the role, base role, screens and people all read in full.",
      points: [
        "The Roles on file table scrolls sideways inside its card. Swipe or scroll right to read the People column and the Edit and Delete buttons.",
        "Long role names, base roles and email addresses wrap inside their cells, so the table fits the card when it can and never spills past the page edge.",
        "The same scroll fix covers the usage history table, which uses the same card wrapper. No changes to the boxes, buttons or other pages."
      ]
    },
    {
      id: "tb800",
      date: "Dec 25",
      title: "Dropdown bars slide open and close smoothly",
      summary: "The drop-down bars in cards now ease open and closed instead of snapping. Their height glides from the title row to the full content and back, so the page under the bar does not jump.",
      points: [
        "Dropdown bars in cards now slide open and closed with a smooth height glide. This covers the Store stock bar and every other card drop-down bar in the app.",
        "The arrow sign, the light fade inside and the page scroll stay in the same places. The page does not jump while a bar opens or closes.",
        "Reduced motion keeps the instant open and close. A bar left open still stays open after the page redraws."
      ]
    },
    {
      id: "tb799",
      date: "Dec 25",
      title: "Store stock counts show only when the Store stock bar is open",
      summary: "The Show stock button is gone from the store page. Store product cards and the phone swipe deck keep their stock counts hidden until the office opens the Store stock bar.",
      points: [
        "The Show stock button is removed from the store page. The Size guide button sits on its own again.",
        "Store product cards and the store swipe deck hide the stock lines and the Sold out tag on the deck by default. Partners, crews, customers and guests do not see stock counts on the cards or the deck.",
        "The office opens the Store stock bar on the store page, and the stock counts show on all the product cards and deck cards while the bar stays open. Close the bar and they hide again.",
        "The product page, the cart and the office stock tables keep their stock details as before."
      ]
    },
    {
      id: "tb798",
      date: "Dec 25",
      title: "A Stock button on the store shows the stock counts for everyone",
      summary: "The store product cards and the phone swipe deck keep their stock counts hidden by default. Anyone can press the new Show stock button on the store page to see the stock counts, and press Hide stock to hide them again.",
      points: [
        "A small Show stock button now sits beside the Size guide button on the store page. Anyone can press it: the office, partners, crews, customers and guests.",
        "Press Show stock and the stock lines appear on all the store product cards and on the phone swipe deck, along with the Sold out tag on the deck. The button then reads Hide stock.",
        "Press Hide stock and the stock counts hide again. The office can still open the Store stock bar, and the counts show while that bar is open.",
        "The product page, the cart and the office stock tables keep their stock details as before."
      ]
    },
    {
      id: "tb797",
      date: "Dec 25",
      title: "Store stock counts stay hidden on the product cards and the swipe deck until the Store stock bar is open",
      summary: "The Tiger Striped Store product cards and the phone swipe deck no longer show stock counts or the Sold out tag. The office opens the Store stock bar, and the stock counts show on the cards and the deck while the bar stays open.",
      points: [
        "The stock line on every store product card is hidden: in stock, only a few left, sold out and stock not counted all wait for the Store stock bar.",
        "The store swipe deck cards keep their cash price and XP price. The Stock line and the Sold out tag show only while the Store stock bar is open.",
        "Press Store stock on the store page and the stock counts appear on all the product cards and deck cards at once. Press it again to close the bar, and the counts hide again.",
        "The product page, the cart and the office stock tables keep their stock details as they were."
      ]
    },
    {
      id: "tb796",
      date: "Dec 25",
      title: "Tiger Market opens with the store swipe deck on a phone, and the copper tones are brighter",
      summary: "On a phone the Tiger Market now starts with the same swipe deck as the Tiger Striped Store: swipe the live auctions straight under the market heading. The copper tones are brighter across the app, with stronger sunburst rays and brighter gold on the headers, cards, stat tiles, buttons, badges and tabs.",
      points: [
        "On a phone the market heading is tighter, and the swipe deck of live auctions comes straight after it, before the slogan band, notes, search bar and auction cards. Swipe for the next live auction and tap View lot to open it.",
        "The market hero and the market listing cards now wear the copper sunburst colours, so the market matches the rest of the app.",
        "The copper tones are brighter everywhere: stronger sunburst rays, a brighter glow on the page, page headers, cards and stat tiles, and brighter gold on buttons, badges, active tabs and headings. Text sizes stay the same.",
        "The Store keeps its own dark look and its white heading. Copper shine off and reduced motion still stop the moving light."
      ]
    },
    {
      id: "tb795",
      date: "Dec 25",
      title: "Card headers shine like the page headers, and the copper tones turn sunburst",
      summary: "Every card header now has the same moving copper light band as the page headers. The copper tones are now a brighter sunburst gold and orange, with a fan of light rays across the page, headers, cards, stats, heroes, buttons, badges and phone tabs.",
      points: [
        "A moving band of copper light now crosses every card header, the same shine the top bar and page header use. The band sits behind the text and takes no taps, so buttons and selects in a header still work.",
        "The copper tones are now sunburst: brighter gold at the light edge and deeper orange in the shade, on the buttons, badges, active tabs, icons and headings.",
        "The page background, page header, cards, stat tiles, hero panels and the change dialog now carry a soft sunburst fan of rays from the top.",
        "Copper shine off and reduced motion stop the card header light and keep the sunburst colours. Text, sizes and places stay the same."
      ]
    },
    {
      id: "tb794",
      date: "Dec 25",
      title: "The store swipe deck wording is cleaner, and the driver desk km cards fit a phone",
      summary: "The store swipe deck now says cash price or pay with XP, drops the empty photo count and does not repeat the category. On a phone the driver desk receipt rows stack label above value, so the waiting km cards are shorter and easier to read, and the Confirm km button sits above the receipt.",
      points: [
        "Store deck cards now show the cash price with the words cash price · or pay with XP, and an XP-only item shows its XP amount with XP price only.",
        "The card subtitle now says Delivered by mail once, without repeating the category that is already in the badge above it.",
        "The empty Photos 0 block is gone, a sold out item shows 0 in stock instead of saying sold out twice, and the hint says tap View item to open.",
        "On a phone the driver desk receipt rows put each label above its value, so the waiting km card is much shorter. The Confirm km button now sits above the receipt, and the customer name stays with the km."
      ]
    },
    {
      id: "tb793",
      date: "Dec 25",
      title: "Drivers confirm the km on the driver desk, and the customer name sits with the km",
      summary: "The driver desk now shows the tool delivery requests whose km is not confirmed yet. Each one names the customer and the km they typed, and the driver can confirm the km there. The customer name now sits in the km rows on the driver desk cards and on the request card.",
      points: [
        "The driver desk has a new Km to confirm section. It lists every tool delivery request where the customer typed the km and the km is not confirmed yet.",
        "Each waiting request shows the customer name, the km the customer typed, the route, the tools and the charges, with a Confirm km button beside it.",
        "Press Confirm km to accept the typed km. The job then opens in Open tool jobs for drivers. Tiger Striped office can still change the km.",
        "The customer name now shows in the km rows on the driver desk job cards and on the request card, and the audit entry records who confirmed the km."
      ]
    },
    {
      id: "tb792",
      date: "Dec 25",
      title: "The store swipe deck and the shop shelf sit near the top on a phone",
      summary: "On a phone the Tiger Striped Store heading is tighter, the store buttons sit two across and the category chips scroll sideways in one row. The swipe deck and the product shelf now come up near the top of the phone screen, above the Store stock bar and the office cards.",
      points: [
        "On a phone, the store heading takes less space: tighter padding and title, calmer store text, and the store buttons sit two across instead of one per row.",
        "The store category chips now scroll sideways in one row on a phone instead of wrapping down the page, so the shop shelf starts sooner.",
        "The swipe deck still comes straight after the store heading, and the product shelf still sits right under the search bar. Both now show near the top of the phone screen.",
        "The Store stock bar, the stock history tables and the office cards stay well below the shop on every screen size, and desktop keeps its full heading and wrapped chips."
      ]
    },
    {
      id: "tb791",
      date: "Dec 25",
      title: "The store puts the products near the top and hides the stock behind a drop-down bar",
      summary: "The Tiger Striped Store now shows the products right under the search bar. The stock panels sit in one Store stock drop-down bar for the office and open when you press it.",
      points: [
        "The products now sit near the top of the store page, just under the search and category bar, for every visitor.",
        "The featured cover photos now sit below the products, and the mail and bundle deal notes sit below the cover photos.",
        "The Low stock alert, Stock history & reorder points and Restock order list now sit inside one Store stock drop-down bar. Press the bar to see them.",
        "The Store stock bar shows a low count and a to-order count, so the office can see at a glance if anything needs stock."
      ]
    },
    {
      id: "tb790",
      date: "Dec 25",
      title: "Stronger copper behind every page, and a copper shine that crosses the headers",
      summary: "The copper sparkle on the dark background is brighter and the drifting band of copper light is stronger. The same band of copper light now sweeps across the top bar, the page header, the hero panels and the ticker strip.",
      points: [
        "The fine copper glints on the dark background are brighter and larger, and they twinkle with a wider glow.",
        "The drifting band of copper light behind the cards is stronger and moves a little faster.",
        "A moving band of copper light now crosses the top bar, the page header, the hero panels and the ticker strip, so the headers shine too.",
        "Copper shine off and reduced motion still stop every moving light, and the headers keep their copper colours."
      ]
    },
    {
      id: "tb789",
      date: "Dec 25",
      title: "The store swipe deck opens at the top on phones, the Reno button keeps clear of the corner controls, and the release note shows the newest build",
      summary: "The Tiger Striped Store now starts with the swipe deck on a phone. The Reno button, Voice pill, install offer, tour invite and toast notices each keep their own space at the bottom right. The office bell release note now carries the newest build text, not the old one.",
      points: [
        "On a phone, the Tiger Striped Store swipe deck now comes straight after the page heading, above the cover photos, notes, reviews and store cards.",
        "The Reno button now sits above the phone tab bar at every width where the bar shows, and the tour invite moves above the Reno button instead of covering it.",
        "The Voice pill, the install app offer and toast notices now stack above the Reno button, so they no longer overlap each other in the bottom-right corner.",
        "The release note in the office bell now takes its build name and words from the newest build note, so it no longer shows the old tb680 text. The app's service worker is registered under the current build name."
      ]
    },
    {
      id: "tb788",
      date: "Dec 25",
      title: "Every Tool Delivery signing screen shows the full contract, and your typed signature is written on the PDF",
      summary: "When you type your name to sign a Tool Delivery contract, the whole contract is now on that screen. Your typed name and date are saved into the contract PDF.",
      points: [
        "The full contract text appears in a scrollable box on every Tool Delivery signing screen: the driver agreement, the office counter-signature, the request acceptance terms, driver and partner pickup releases, and driver and partner drop-off confirmations.",
        "The text on screen is the same text that is saved to the PDF, including the signature blocks and the details you typed.",
        "Each typed signature and date is written into the PDF signature boxes: the driver agreement PDF holds the driver and office signatures, the acceptance terms PDF holds the buyer signature, and the job contract PDF holds the driver and partner pickup and drop-off signatures.",
        "The request acceptance contract on screen updates as you change the city, distance or other details in the form."
      ]
    },
    {
      id: "tb787",
      date: "Dec 25",
      title: "Tool Delivery requests let the partner or customer type the km, and Tiger Striped accepts or changes it",
      summary: "When a partner or customer asks for a tool delivery, they now type the distance they measured in km. Tiger Striped checks that km and accepts it or changes it before a driver takes the job.",
      points: [
        "The request form asks for the distance you measured in km, with a note that Tiger Striped checks it and can accept or change it.",
        "The office sees Accept km and Change km buttons on each open request. Changing the km recalculates the per-km charge, $50 pickup labour, $50 drop-off labour, Tiger Striped fee and customer total, and updates both contract PDFs.",
        "A request waits for Tiger Striped to confirm the km before a driver can accept the job. Once a driver has the job, the km is locked.",
        "The request card shows the km typed by the requester and the accepted or changed km, with a note when the office changed it."
      ]
    },
    {
      id: "tb786",
      date: "Dec 25",
      title: "The drafting pen line on the 3D Roof Studio draws more slowly",
      summary: "The bright line the tiger's pen draws across the blueprint now grows at a calmer pace.",
      points: [
        "The glowing line takes about five seconds to cross the blueprint, instead of about two.",
        "It still holds, fades and draws again in the same smooth loop, and the tiger keeps its gentle bob.",
        "With reduced motion on, the line stays still and fully drawn."
      ]
    },
    {
      id: "tb785",
      date: "Dec 24",
      title: "A little more sparkling shiny copper behind every page",
      summary: "The dark page background now has fine copper glints that twinkle and a soft band of copper light that drifts across behind the cards.",
      points: [
        "Fine copper specks twinkle slowly on the dark background between cards on every page.",
        "A soft band of copper light drifts across the background now and then, so the backdrop reads as polished copper rather than flat black.",
        "With copper shine switched off, or with reduced motion on the device, the glints and the light stay still."
      ]
    },
    {
      id: "tb784",
      date: "Dec 24",
      title: "4 photos per Quarter device, swipe decks on phones in the store, market and TradeSbook, and gallery badges on store cards",
      summary: "Every Quarter device now has 4 photos, store cards show a photo-count badge, and the Tiger Striped Store, Tiger Market and TradeSbook all have a swipe deck on phones.",
      points: [
        "All 8 Quarter devices now have a 4th gallery photo: a close-up detail view. Product pages show 1 / 4, 4 thumbnails and 4 photos on each card.",
        "Saved stores from an older build receive the new 4th photo once. Photos the office removed stay removed.",
        "Tiger Striped Store cards now carry a photo-count badge, such as 4 photos, when the item has a gallery.",
        "On a phone, Tiger Striped Store, Tiger Market and TradeSbook now open with a swipe deck of cards: swipe sideways for the next item, live auction or job picture, then tap the card to open it.",
        "Swipe the main photo on a store product page to turn to the next photo; tap to zoom still works. In TradeSbook, swipe a full-size picture to see the next photo in the post.",
        "The Tiger Striped Store test now matches the full 81-item catalogue, including the 4 newer devices."
      ]
    },
    {
      id: "tb783",
      date: "Dec 24",
      title: "The 3D Roof Studio tiger moves a little and draws a bright line across the blueprint",
      summary: "The tiger mascot on the 3D Roof Studio (the 3D maker page) now moves gently, and its drafting pen draws a bright glowing line across the blueprint.",
      points: [
        "The white tiger breathes and sways slightly, and the glow at the pen tip pulses while it works.",
        "A bright line grows from the pen tip across the roof blueprint, holds for a moment, then fades and draws again in a smooth loop.",
        "The motion is drawn inside the small SVG file with light transforms and a line reveal, so it stays smooth and light on phones.",
        "If the device asks for reduced motion, the line stays still and fully drawn, and nothing moves."
      ]
    },
    {
      id: "tb782",
      date: "Dec 24",
      title: "Tiger mascot with a drafting pen drawing blueprints on the 3D Roof Studio page",
      summary: "The 3D Roof Studio (the 3D maker page) now has a tiger mascot in its header. The tiger holds a drafting pen in its mouth and draws a house roof blueprint on the drafting table.",
      points: [
        "The 3D Roof Studio header now shows a white tiger with black stripes at a drafting table. It has a copper drafting pen in its mouth, and the pen tip touches the glowing blue roof blueprint.",
        "The illustration sits beside the 3D Roof Studio title and feature chips on desktop. On a phone it drops below the text at full width, so the page still fits without sideways scrolling.",
        "The drawing is a light SVG file on this device, so it stays sharp at any size and needs no API key or network request to draw."
      ]
    },
    {
      id: "tb781",
      date: "Dec 24",
      title: "Photo gallery on every Quarter device: 3 pictures, thumbnails, counter and zoom",
      summary: "Every Quarter preset device now has a 3-picture gallery on its product page. Each card shows a 3 photos badge, and the product page lets you switch pictures with thumbnails or zoom into the selected one.",
      points: [
        "All 8 Quarter preset devices now have 3 gallery pictures each: the cover photo plus 2 extra views. This covers the power bank, phone charger, Bluetooth speaker, earbuds, wireless charging pad, rugged phone case, Bluetooth tracker and rechargeable work light.",
        "The Quarter device cards on the Tiger Premium page show a 3 photos badge so shoppers know there is a gallery before they open the product page.",
        "The product page shows thumbnails under the main photo, a 1 / 3 counter on the photo, and highlights the active thumbnail. Tap a thumbnail to change the main photo; tap the main photo to zoom into whichever picture is showing.",
        "Saved stores from an older build receive the extra gallery photos for their Quarter devices once. If the office later removes photos from a device, the removed photos do not come back."
      ]
    },
    {
      id: "tb780",
      date: "Dec 24",
      title: "Reno AI at the bottom right: deep web search, Talk or type, and record changes",
      summary: "Reno now has his own AI help button at the bottom right, said like renovation. Ask anything by typing or talking, let him search the live web with sources, or ask him to add and change customers, work orders and job notes in the app.",
      points: [
        "A Reno button sits at the bottom right on every screen. Tap it for a chat panel with text input and a Talk button that uses your microphone and sends what you said. The Voice pill stays available just above it on desktop and in the phone bottom bar.",
        "Reno is said like renovation. The button, panel heading and aria labels spell out the pronunciation so anyone can say his name with confidence.",
        "Deep web search is on by default for general questions. Reno uses Atlas live web research and shows clickable sources under the answer. Switch Deep web off to answer from Reno's own model, or ask about the app and he uses your role and page context.",
        "Office users (admin or sales) can ask Reno to add a customer, update a customer, add a draft work order, update a job's details or scope of work, and add a job note. Reno plans the change on the server, applies it to the workspace with the normal save, cloud sync and audit trail, links to the new record and offers one-step Undo.",
        "Crew, partners and customers cannot add or change records through Reno. Reno refuses and the server rejects the request. Reno never deletes records or sends payments, invoices or messages."
      ]
    },
    {
      id: "tb779",
      date: "Dec 24",
      title: "Material Buy Back: every roofing material selectable, 50% shown, return slip and wallet",
      summary: "Material Buy Back now has a white tiger carrying a bundle of shingles at the top of the page, a picker with every roofing material at 50%, a live return slip and a partner wallet that tracks what you are owed and what Stripe paid.",
      points: [
        "A photo of a white tiger carrying a bundle of shingles sits at the top of Material Buy Back.",
        "Partners can pick from all 17 roofing materials in a card grid, with category filter buttons. Each card shows the new cost and the 50% amount Tiger Striped pays back, plus brand, colour and a quantity stepper.",
        "A live return slip totals the new cost, the 50% buy-back, 5% GST and the amount the partner gets paid before sending the return. Every material is selectable, even extra material that was not on the work order.",
        "Partners get a buy-back wallet showing paid payouts, money waiting on a payout retry, open returns and material returned, with a progress tracker on every request.",
        "The office desk shows a full price list of all roofing materials with the 50% buy-back amount and stock on hand, plus the existing drop-off, stock ledger, payout and filing records."
      ]
    },
    {
      id: "tb778",
      date: "Dec 24",
      title: "More Quarter devices, invoice PDF alerts, Share on every page, work order scope and estimate addresses",
      summary: "The Quarter preset now has more devices to pick from, invoice PDFs raise alerts, every screen has its own Share button, work orders carry a typed scope of work, and estimates pull the saved address when you pick a customer on file.",
      points: [
        "The Quarter preset device list now has four more devices to pick from: a wireless charging pad, a rugged phone case, a Bluetooth tracker and a rechargeable work light. A store saved before these devices existed picks them up, so they show on the storefront and in the Quarter checkout picker.",
        "A customer invoice PDF filed in Documents raises an office alert, and the customer gets an alert when their invoice PDF is ready. Saving a partner invoice PDF raises an office alert naming the invoice, the partner and the amount.",
        "Every page now has a Share button in its header (and a slim share bar on pages without one). On a phone it opens the share sheet; on a desktop it opens a small panel to copy the link, email it, text it or send it by WhatsApp.",
        "Work orders now have a Scope of work box on the New work order form and the Edit job sheet. The typed scope prints on the work order PDF under Scope of work and shows on the job page for the office and crew, above the standard trade steps.",
        "The Estimate portal now pulls the street address, city and postal code from the customer file as soon as the customer name or email matches a saved customer. Use the saved address button to bring the full saved address back onto the estimate."
      ]
    },
    {
      id: "tb777",
      date: "Dec 24",
      title: "Review text opt-in on jobs and at customer sign-up",
      summary: "The Edit job form now carries the full review text consent wording. New customers can opt in while creating an account, and a customer's portal opt-in now saves to the office copy and every job.",
      points: [
        "Edit job now shows the full review text opt-in wording: the customer agreed to review request texts on this phone number, message and data rates may apply, and Reply STOP opts out. The hint says the choice saves on the job and the linked customer file.",
        "The Create an account form has an optional review request text opt-in beside the phone number. It uses the same consent wording and asks for a mobile number before it accepts the tick. The server signup saves the choice on the new customer record.",
        "A customer's opt-in or opt-out in the portal details form now reaches the office workspace and every linked job, so the closed-job review request follows the customer's choice. The opt-in checkbox now sits in one clear gold-edged panel on the job form, customer file, sign-up and portal."
      ]
    },
    {
      id: "tb776",
      date: "Dec 24",
      title: "Calgary roofs: real pitch from the City 3D roof model and tighter roof-edge areas",
      summary: "Calgary addresses now read the City's 3D roof model by parcel. Each roof plane is fitted from the City's LiDAR roof heights, so the real pitch flows straight into the satellite measure, blueprint and 3D maker. City roof-edge outlines no longer get an extra overhang, and garages are told apart from the house.",
      points: [
        "Calgary addresses now get their pitch measured from the City of Calgary 3D roof model instead of starting at 6/12. Every roof face in the City's LiDAR outline is fitted, and the weighted median slope becomes the roof pitch for the roof camera, blueprint, 3D maker, estimate and work order.",
        "City aerial survey outlines are roof edges, so the app no longer adds a 1.5 ft overhang on top. Roof areas on those houses are tighter, and the roof plan, blueprint and 3D model add no extra eave beyond the outline.",
        "The survey's building label now separates a house from a garage, and a roof partly hidden by trees is ranked behind a clear one. The roof picture shows when the pitch came from the City 3D roof model, and a manual pitch change still wins."
      ]
    },
    {
      id: "tb775",
      date: "Dec 24",
      title: "Sharper finish on every page and cleaner button type and colour",
      summary: "Every page gets crisper panel edges, table rules and input rings, including the dark lacquer pages. Buttons across the app now use one strong condensed label font with a cleaner set of gold, copper, steel and rose colours.",
      points: [
        "Buttons on every page now use the same condensed uppercase label font as the store, with clearer gold, copper, steel and rose colour sets for main, quiet, subtle and danger actions.",
        "The dark panels, pop-ups, receipts and tables get firmer outlines, a clean top light, brighter row lines and a clear gold ring on active inputs and drop-downs.",
        "Main buttons use a deeper burnished gold with a bright top edge and deep espresso text, and quiet buttons read as raised copper-edged plates."
      ]
    },
    {
      id: "tb774",
      date: "Dec 24",
      title: "Review text opt-in on the customer file and in the customer portal",
      summary: "The customer portal details form and the office Edit customer details form now carry the review text opt-in and its consent wording. The choice stays in sync with the Edit job checkbox and the customer's jobs.",
      points: [
        "The customer portal details form has a review text opt-in checkbox that says what the customer agrees to, notes message and data rates and says Reply STOP to opt out. Saving it updates the customer file and every job for that customer.",
        "The office Edit customer details form has the same checkbox with wording that says to tick it only when the customer said yes. The customer file shows Review texts: Customer agreed or No agreement on file.",
        "The Edit job checkbox stays in sync with the customer file, so ticking or clearing it in either place changes both."
      ]
    },
    {
      id: "tb773",
      date: "Dec 24",
      title: "More Tiger Premium benefits across Pawn, Market, TradeSbook, ads and Tool Delivery",
      summary: "Tiger Premium now saves money and adds priority in five more places. The Tiger Premium page lists every benefit in one place.",
      points: [
        "TIGERS PAW-N: Premium members pay a 20% pawn loan fee instead of 30% and start layaway with 10% down instead of 20%. The calculator, offer preview, contract and layaway all show the member rate.",
        "Tiger Market: Premium sellers pay a 3% seller fee instead of 5% and keep 97% of each sale. TradeSbook: Premium members boost their own post for 125 XP instead of 250 XP.",
        "Advertising: Premium advertisers go first in the office review queue, show the Tiger Premium advertiser badge and sit first when two ads share a page. Tool Delivery: Premium members get 15% off the Tiger Striped fee, with the driver payout unchanged.",
        "The Tiger Premium page now has an Everything you get with Tiger Premium section listing every current and new member benefit, with links to each area."
      ]
    },
    {
      id: "tb772",
      date: "Dec 24",
      title: "Partner invoice PDFs, payment alerts and paying holdbacks",
      summary: "Partner invoices now save as a branded PDF. The office and the partner get clear alerts for invoice and holdback payments, and the office can pay a released holdback from Partner money once the 30-day window has passed.",
      points: [
        "Partner invoices have a PDF button in the office Partner invoices table, on the partner's Money & papers timeline and on the partner's finished job page. The PDF shows the partner, Tiger Striped as billed to, the job, contract labour, the 10% holdback, the amount due now and the paid or held state.",
        "A partner gets an alert when their invoice is paid and when their holdback is released. The administrator gets an alert the first time a holdback passes its 30-day release date, and the partner invoice received alert stays with the administrator.",
        "Partner money now has a Partner holdbacks card listing every retained 10% holdback with its release date. Once the 30 days have passed, Pay holdback releases it by direct deposit, clears account 2200, files the receipt in Documents and posts the payout to the books."
      ]
    },
    {
      id: "tb771",
      date: "Dec 24",
      title: "3D Roof Studio adds the garage, estimate address and blueprint address",
      summary: "A roof built from a property address now brings the detached garage into the outline and 3D model. The studio address follows into the Estimate portal, and blueprints show the property address.",
      points: [
        "When the satellite finds a detached garage near the house, the studio adds it to the measured outline, 3D model, takeoff and blueprint.",
        "Send to Estimate portal now carries the studio property address into the estimate address field.",
        "The live roof blueprint and the full blueprint sheet show the property address, and quote and work order plans fall back to the estimate address when the outline has no address label."
      ]
    },
    {
      id: "tb769",
      date: "Dec 24",
      title: "Quarter preset devices, office store admin, review filters and a Premium badge",
      summary: "The Quarter preset now includes one free Tiger Striped device. A new Office store admin screen keeps store work in one place, store reviews can be filtered, and Tiger Premium members get a Premium badge.",
      points: [
        "Quarter preset members pick one free device from the Devices collection at checkout and enter the delivery address. The device ships as a $0 store order and the stock count drops by one.",
        "The new Office store admin screen at #/office-store is for administrators. It shows shelf counts, low stock, orders, the catalogue editor, and store credits and gift cards.",
        "Store reviews on Tiger Premium can be filtered by star rating and reviewer type, searched by words, sorted four ways, and cleared with one button.",
        "Active Tiger Premium members see a gold Premium badge beside their name in the top bar, in the side menu and on their store reviews."
      ]
    },
    {
      id: "tb768",
      date: "Dec 24",
      title: "Roof drawings fixed on quotes, work orders and the job page",
      summary: "The dimensioned roof blueprint and the 3D roof drawing now agree on every quote, work order and job page. The 3D roof sits on the walls instead of floating above them, and an attached garage is drawn on both pictures.",
      points: [
        "The 3D roof planes now meet the eave line and the ridge, hip and valley lines sit on the roof surface.",
        "An attached garage appears in the same place on the blueprint and the 3D drawing, with its own pitch, roof lines and outside dimensions.",
        "The pitch label sits on a real roof face, and the peak label stays clear of it. Plans for rotated and concave roofs keep each dimension outside the roof.",
        "The job page and auction drawings now carry the same garage outline and garage run lengths as the quote and work order PDFs."
      ]
    },
    {
      id: "tb767",
      date: "Dec 24",
      title: "Side menu groups fold into counted bars",
      summary: "The side menu is shorter and easier to scan. Each grouping is a slim sideways bar with a count, such as Trades with 16 trades. Push a bar and its links open in the sidebar; push it again and they fold away.",
      points: [
        "The signed-in menu has bars for Home, Marketplace, Crew, Trades with 16 trades, Roofing tools, Partners and Help & controls.",
        "The grouping for the page you are on starts open. The menu keeps its scroll place when you open a page, and the bars you opened stay open.",
        "Guests see bars for Trades (16 trades), Explore (10 links) and Marketplace (4 shops). Customers see Your home (21 links) and Store & help (6 links).",
        "Unused code was removed to keep the app lighter, and the menu scroll test covers every grouping bar on desktop and phone."
      ]
    },
    {
      id: "tb766",
      date: "Dec 24",
      title: "Sharper edges, cleaner lines and crisper type on every page",
      summary: "Every page keeps its colours, shapes and layout, but the finish is cleaner: firmer card and panel outlines, cleaner table rules, sharper input edges, a gold focus ring for the keyboard and a thin gold scroll bar on desktop.",
      points: [
        "Cards, stat panels, heroes and windows have a crisp light top edge, a firmer outline and a tighter shadow.",
        "Tables and lists have clearer separators and a warmer row hover. Numbers line up in even columns.",
        "Inputs and drop-downs have a firm edge and a clear gold ring when active. Quiet buttons have a defined border so they read as buttons.",
        "Headings balance their lines, small text is a touch brighter, and every control shows the same gold ring when reached by keyboard."
      ]
    },
    {
      id: "tb765",
      date: "Dec 24",
      title: "Plans & pricing fee table scrolls sideways on phones",
      summary: "The Every fee, in one table card on the Plans & pricing page now scrolls left and right on a narrow screen, so every column, label and dollar figure can be read in full.",
      points: [
        "The fee table sits in its own sideways scroll area with a visible gold scroll bar. Drag or swipe the table left to see the GST and with-GST columns.",
        "Other wide tables, including the 3-year cost comparison, scroll the same way."
      ]
    },
    {
      id: "tb764",
      date: "Dec 24",
      title: "Gold buttons are darker, shinier and crisper",
      summary: "The gold buttons across the app now use a deeper, richer gold with a bright top edge and a crisp outline, so they stand out clearly on dark screens.",
      points: [
        "Primary and Viking gold buttons have a darker gold gradient, a sharper bright top edge and a crisp gold outline.",
        "The storefront gold buttons and selected gold tabs use the same darker, shinier gold."
      ]
    },
    {
      id: "tb763",
      date: "Dec 24",
      title: "Partners invoice Tiger Striped and the office pays partner invoices",
      summary: "A partner can now send an invoice to Tiger Striped from the job page or Money & papers once the job is done. The invoice lands in the administrator's Partner invoices section on the Partner money page, where the office pays the partner.",
      points: [
        "The new Invoice Tiger Striped button sits in Crew tools on the partner's job page once the job is complete, and on each finished job in the partner's Money & papers timeline. It shows the contract labour, the 10% holdback kept for 30 days and the amount due now, with an optional note.",
        "Sending an invoice files it in the Tiger Striped administrator portal under Partner invoices. A partner cannot send a second invoice for the same job, and an invoice cannot be sent before the job is signed off.",
        "The administrator's Partner money & papers page has a Partner invoices section with every invoice, the totals, and a Pay partner button for each unpaid invoice.",
        "Pay partner runs the normal payout: contract labour less 10% holdback held 30 days, direct deposit, receipt filed in Documents, partner invoice marked paid and the payout posted to the books. Paying the partner from the job page also clears any invoice on that job.",
        "The office gets a Partner invoice received notice with a link to Partner invoices, and the partner sees the invoice and its paid state on the job page and in Money & papers."
      ]
    },
    {
      id: "tb762",
      date: "Dec 24",
      title: "3D Roof Studio builds itself from a typed property address",
      summary: "Type a property address in the 3D Roof Studio and the satellite finds the house outline, then the 3D model, live blueprint and material takeoff build by themselves. The studio remembers the address, names the design after it, and keeps your material and wall look.",
      points: [
        "The new Property address panel at the top of the 3D Roof Studio controls takes any street address. Build 3D from satellite runs the same satellite find as the estimate: address search, house outline measured from the building footprint, then a roof ring from that outline.",
        "The measured outline becomes the footprint of the 3D model. Roof shape, pitch and overhang come from the satellite measure, and the blueprint, takeoff, estimate link and wall look all stay live for edits.",
        "The Footprint section shows Satellite outline in use with the house width and depth. Use the grid painter switches back to a painted footprint, and painting any square or picking a shape also clears the satellite outline.",
        "The design takes the address as its name and keeps the address on the design. Loading a template, starting a new design, loading a saved design or importing JSON clears the address panel.",
        "If the address is not found, the satellite returns no outline, or the outline will not solve, the studio says so in a clear note and leaves the current roof as it was."
      ]
    },
    {
      id: "tb761",
      date: "Dec 24",
      title: "Sharper satellite roof ridge, better material counts and clearer closeup zooms",
      summary: "The roof camera AI now traces the ridge, hip and valley lines on the satellite picture, uses the true picture scale and sets the roof type from the lines it sees. The material takeoff uses the true diagonal slope for hips and valleys, adds laps to underlayment and ice and water shield, and adds a cut allowance to ridge cap. Closeup zoom pictures are stored and drawn at higher pixels.",
      points: [
        "The roof camera AI picture is now 1408 pixels wide with the roof filling more of the frame, and the AI receives the true feet per pixel of that picture instead of the wider live view scale.",
        "The AI now marks straight ridge, hip and valley lines on the overhead picture for centering, outlining and roof checks. It sets the roof type from those lines: one long ridge is a gable, a short ridge with hips from the corners is a hip, ridges that meet at valleys are mixed.",
        "The AI note shows the ridge length it traced beside the ridge length the blueprint draws, and the roof check reports a ridge match score and a ridge note.",
        "Hip and valley runs worked out from roof area now use the true diagonal roof slope, so hips and valleys are not undercounted on steeper roofs.",
        "Underlayment rolls now follow the roof deck with 10% laps, ice and water shield adds 10% laps, and hip and ridge cap bundles add 10% for cut ends. Ridge vent sections drop to zero when a roof has no ridge.",
        "Store item photos are kept at 1800 pixels and the store photo zoom opens bigger and zooms up to 450%. The roof confirmation map is drawn at 1080 x 608 pixels and 2160 x 1215 at full screen, the live roof camera uses the top tile zoom, crew job photos are kept at 1500 pixels and other phone photos at 1800 pixels."
      ]
    },
    {
      id: "tb760",
      date: "Dec 24",
      title: "Tiger Premium product pages and saved addresses at store checkout",
      summary: "Every item in the Tiger Premium collection now has its own premium product page. The Tiger Striped Store checkout fills the mailing fields from your newest saved address, and saved addresses stay on your account on every device.",
      points: [
        "Tiger Premium product pages open at #/premium-product with the premium dark and gold look, a premium collection banner, the full item details, photos and buy buttons, and a Tiger Premium plans panel.",
        "Saved addresses in the store checkout now fill the shipping fields from your newest saved address as soon as the cart opens. Pick another saved address from the list or type a new one.",
        "Saved addresses for a customer, partner or crew account are kept by the server for that account only, so they come back after a sign-in on another device.",
        "The address you used for an order becomes your newest saved address for the next checkout."
      ]
    },
    {
      id: "tb759",
      date: "Dec 24",
      title: "Tiger Premium storefront, plan presets, store reviews and premium checkout",
      summary: "Tiger Premium is open for every portal and for visitors. The storefront has its own premium look, Month and Quarter presets, store reviews, and a premium checkout that records the payment and starts the membership. The Accounting income statement also has month and quarter date presets.",
      points: [
        "The new Tiger Premium page at #/premium has a premium dark and gold theme with a membership card, plan cards and the premium collection from the Tiger Striped Store.",
        "Month preset ($19.99 + 5% GST = $20.99 for 30 days) and Quarter preset ($49.99 + 5% GST = $52.49 for 90 days) each have a tab and a plan card, and the Quarter preset shows the savings against three monthly payments.",
        "Premium checkout shows the price before GST, the 5% GST, the total, the start date and the renewal date. It records the payment by e-Transfer or store credit, posts the sale and GST to the books, and sets the membership card and renewal date on the account.",
        "Store reviews live on the Tiger Premium storefront. Every shopper can read them, and a signed-in customer can post one review with a star rating, a title and their words. The Tiger Striped Store page has a compact Store reviews card that links to the full list.",
        "The Accounting income statement date filter now has This month, Last month, This quarter and Last quarter preset buttons next to the From and To boxes.",
        "The server keeps each person's own Tiger Premium membership, payments and review when a customer, partner or crew account saves."
      ]
    },
    {
      id: "tb758",
      date: "Dec 24",
      title: "Cleaner app bundle",
      summary: "Removed an unused roof auto-measure module that no screen calls. The app bundle is smaller, and the deployed Worker now reports when its ten-minute sweeps last ran.",
      points: [
        "The old roof auto-measure module was removed from the app bundle because no screen calls it.",
        "The Worker's edge status now shows the last booking reminder and review request sweep, so the live site can show that the sweeps are running."
      ]
    },
    {
      id: "tb757",
      date: "Dec 24",
      title: "Wider roof address, shorter work order list, and Worker sweeps",
      summary: "The Property address box on the estimate and work order forms now spans the full form width and stays inside the card. Work order lists shorten long street addresses and keep the full address on hover. The deployed site now runs the booking reminder and review request sweeps on a schedule.",
      points: [
        "The Property address field on the estimate form and the New work order form now uses the full row width.",
        "Form columns keep their width so a full-row address field stays inside its card.",
        "Work order list rows shorten long street names and addresses, with the full address in the hover tooltip. The job page and PDF keep the full address.",
        "The Worker now runs the booking reminder and review request sweeps at most once every ten minutes on site traffic, the same task the local server's timer runs, so reminders and review requests go out even when the office app stays closed."
      ]
    },
    {
      id: "tb755",
      date: "Dec 24",
      title: "Auto blueprint finds every ridge, valley, rake and eave",
      summary: "The automatic roof blueprint now solves rotated and satellite-traced house outlines on their own wall angle. Gable, hip, L, T and cut-up roofs show complete ridges, hips, valleys, rakes and eaves, and every roof line is named with its length on the drawing.",
      points: [
        "Rotated and drifted satellite outlines snap to true walls before the roof is solved, so gable and hip roofs keep the right ridges, hips, valleys and rakes at any angle.",
        "Cut-up and satellite-traced roofs use the exact roof solver, so valleys at inside corners and hips at outside corners are complete instead of broken into stray lines.",
        "Touching roof line pieces merge into one clean line, so the blueprint and the run totals in feet match the real roof.",
        "Every ridge, hip, valley, rake and eave on the automatic blueprint is tagged with its name and length.",
        "The satellite blueprint and the PDF and work-order roof drawings share the same corrected 3D roof model."
      ]
    },
    {
      id: "tb754",
      date: "Dec 24",
      title: "Store AI text, auto measure and sharper Calgary roofs",
      summary: "The Add store item form has an AI fills the text button. Roofs now measure by themselves when a Calgary address finds its building, using City of Calgary parcel addresses and aerial-survey outlines. Satellite pictures use the sharpest Calgary tile level, and the satellite blueprint and PDF drawings use the same 3D roof model as Roof Studio.",
      points: [
        "Add or edit a store item and press AI fills the text: AI writes the item name, category, description, specs and sizes from a short name or note for you to check and save.",
        "Auto measure is fixed on the estimate and work order forms. Typing a Calgary address now finds the door through City of Calgary parcel addresses, checks the city aerial building survey, and measures the roof onto the form by itself once the address settles. A Measure from this point button covers lots with no mapped building.",
        "Satellite pictures and saved roof frames now pull the sharpest Calgary imagery tiles at zoom 21 for clearer pixel detail.",
        "The satellite roof blueprint and the PDF and work-order roof drawings now build from the same 3D roof model as Roof Studio: the same planes, hips, valleys, ridges, runs and areas."
      ]
    },
    {
      id: "tb753",
      date: "Dec 24",
      title: "Dead-end buttons and portals now lead to the next step",
      summary: "A full sweep of every portal, route and button found the places where a button did nothing or a portal led nowhere. The satellite Measure this building button now runs the real roof measurement, the ballpark request carries into account signup and shows a confirmation, booking requests survive a refresh, and several links and contact details now reach a working page or phone number.",
      points: [
        "The satellite Measure this building button on the work order and estimate forms now measures the roof through the real satellite lookup and updates the form.",
        "A ballpark request is saved as a guest quote request with a group and trade, shows a confirmation with account, booking and quote links, and does not duplicate on a repeated click.",
        "Booking requests now show the confirmation card straight away, survive a page refresh in the same tab, and offer account creation and support links.",
        "Customer and support office phone and email lines are tappable links, customer request lists show all requests with a link to manage them, and the payment-request alert opens the job instead of a missing invoices page.",
        "A worker login no longer sees Dispatch board, Books or Material buy back in the menu, and the schedule hides the Dispatch board button from workers.",
        "The office erasure receipt reloads the office state after erasing, the store shows a clear notice after Stripe or PayPal sends the buyer back, and accounting's Open the store link works."
      ]
    },
    {
      id: "tb752",
      date: "Dec 24",
      title: "Side menu keeps its scroll place and portals open at the top",
      summary: "The side menu no longer jumps back to the top when you open a portal or close and reopen the menu on a phone. It holds its scroll position and keeps the portal you just opened in view. Tapping a portal in the menu always brings the page to the top.",
      points: [
        "The side menu scroll position is held when the screen redraws, on desktop and in the phone menu drawer.",
        "The portal you just opened stays in view in the menu.",
        "Opening a portal or tapping the active menu item always scrolls the page to the top.",
        "Tapping a menu link also closes the phone menu drawer straight away."
      ]
    },
    {
      id: "tb751",
      date: "Dec 24",
      title: "From and To date filter on the office Income statement",
      summary: "The office Income statement tab now has From and To date boxes. Pick a month, a quarter or any date range to read the figures for that period. The screen totals, the CSV download and the Print sheet all use the chosen dates.",
      points: [
        "Income statement tab has a From date, a To date, Apply dates and Clear.",
        "Both dates are included. Leave both empty to show the whole book to date.",
        "The Download CSV file and the Print sheet show the chosen period in the title and the dates.",
        "Office totals are kept by day, so any chosen month, quarter or custom range is exact."
      ]
    },
    {
      id: "tb750",
      date: "Dec 24",
      title: "Material Buy Back portal, stock ledger and Stripe payout for leftover materials",
      summary: "Partners can now sell leftover roofing materials from a finished work order back to Tiger Striped at 50% of the new material cost. They pick every material with its brand, colour and quantity, accept written terms and conditions, and drive the material to a Tiger Striped yard themselves. After the office confirms drop-off, Stripe pays the partner, the stock ledger records what Tiger Striped holds, a filing is stored under the work order, and both the partner book and Tiger Striped accounting post the transaction.",
      points: [
        "New Material buy back screen in the Partners menu for partners, sales and the owner.",
        "Partners pick a work order they won and tick any roofing material from the work-order materials: shingles, starter, ridge cap, underlayment, ice and water shield, drip edge, valley metal, step flashing, ridge vent, nails, cap nails, pipe boots, vents, plumbing flashing and sealant, each with brand, colour and quantity.",
        "Tiger Striped pays 50% of the new material cost on the work order plus 5% GST. The request cannot claim more than remains on the work order after earlier buy-backs.",
        "Written terms and conditions (version MBB-2026-12-24-v1) cover condition, brand, colour, self-drive drop-off, inspection, Stripe payment after drop-off, ownership, records and honest claims. The partner signs them in the portal and the signed version stays with the request.",
        "The office confirms drop-off at the yard. Stripe then pays the partner through their Stripe payout account, and the stock is added to the Tiger Striped stock ledger by material, brand, colour, unit and quantity.",
        "Each accepted buy-back is filed under BuyBack / work order / request number and posts to Tiger Striped books (1300 Materials in progress, 1200 GST input tax credits, cash or payable) and to the partner book (cash or receivable, 4000 Sales revenue, 2100 GST collected).",
        "The office desk shows the stock ledger, stock movements, buy-back register, filing register and a CSV download. Partner book tests were tightened and a browser test was added."
      ]
    },
    {
      id: "tb749",
      date: "Dec 24",
      title: "Become a driver hiring page with lift requirement",
      summary: "The Become a driver button now opens a dedicated Tool Delivery Driver hiring page, like the Become a partner page. It shows the five hiring steps, the screening guidelines and the application form. Drivers must be able to lift and carry 75 to 100 pounds on every job.",
      points: [
        "Become a driver opens the new hiring page at #/driver-apply from the Tool Delivery portal, the menu, Welcome and quick actions.",
        "The page lists the hiring process: apply online, screening checks, sign the driver agreement, office review and approval, then the driver desk.",
        "The guidelines list every requirement, including the new rule: the driver must be able to lift and carry 75 to 100 pounds (34 to 45 kg) by themselves.",
        "The application form has a required lifting declaration. The office cannot approve a driver until it is confirmed."
      ]
    },
    {
      id: "tb748",
      date: "Dec 24",
      title: "Dark lacquer and copper on every portal, and larger type on Market, Paw-n and Store",
      summary: "Every portal now wears the same dark lacquer and copper look as the Tiger Striped Store. Tiger Market, TIGERS PAW-N, Tool Delivery Driver and the Market Ledger keep their own look. Dark text is brighter across all portals, and type is larger on Market, Paw-n and the Store.",
      points: [
        "All portals except Tiger Market, Tradesbook, Tool Delivery Driver and Market Ledger now use the dark lacquer and copper store theme.",
        "Side bars, top bars, cards, tables, forms, buttons and pop-ups switch to near-black lacquer with burnished copper edges and warm bone text.",
        "Muted and dim text is brighter so labels, hints and table text are easier to read on the dark panels.",
        "Tiger Market, TIGERS PAW-N and the Tiger Striped Store use larger body text, headings, buttons and prices."
      ]
    },
    {
      id: "tb747",
      date: "Dec 24",
      title: "Watches from $200 to $2,000, and every store product is fully editable",
      summary: "All eleven watches now sit in the $200 to $2,000 range. Every store product can be edited by the administrator: cover photo, more photos, specs, price, XP, description, name, category, sizes and stock. Specs show on the product page and extra photos show as thumbnails.",
      points: [
        "All eleven watches are priced from $590 to $1,990. Their XP prices follow the dollar price, and the old luxury benchmark lines are gone from the descriptions.",
        "Watches now have a Specs list on the product page: case, bracelet, bezel, dial, crystal, water resistance, movement and sizes.",
        "Edit item now has a Specs box for any product. Type one spec per line as Name: value, for example Case: 40 mm steel. The list shows on the product page.",
        "Edit item now takes up to 4 more photos beside the cover photo. On the product page they show as thumbnails; pick a thumbnail to change the big photo, then zoom it.",
        "Every product card and product page keeps the administrator Edit item button, so name, category, description, price, XP, stock, sizes, cover photo, more photos and specs can be changed on any item.",
        "A saved store shelf picks up the new watch prices once, and only when the watch still has its old seed price. A watch the office priced by hand is not changed."
      ]
    },
    {
      id: "tb746",
      date: "Dec 24",
      title: "Smooth scrolling and no more jumps to the top",
      summary: "Scrolling no longer shakes, and a screen stays where you scrolled to. A new screen starts at the top, but once you start to scroll it stays put. Screens drawn again in place keep their place.",
      points: [
        "A new screen still opens at the top. Once you start to scroll, the page is not pulled back to the top.",
        "Screens that refresh on their own (a timer, a live update, a tab or filter in the link) keep your place and redraw only after the scroll stops, so the page does not shake under your thumb.",
        "A screen is drawn at once, with no page fade that holds the old screen still. A save or a fresh set of numbers on the same screen is drawn in place.",
        "A tab or filter that only changes the link query on the same screen keeps your scroll position."
      ]
    },
    {
      id: "tb745",
      date: "Dec 24",
      title: "Devices print, a stronger partner book, a finer store and an office income statement",
      summary: "The signed-in devices list prints, the partner book passed an audit with tighter checks and clearer statements, the store got a quieter luxury pass, and the office now has a formal Income statement with print and CSV.",
      points: [
        "Signed-in devices: the card on the Privacy and account page has a Print button. It prints the device, account, role, sign-in time, last seen time and which row is this device.",
        "Partner books audit: Gross profit always shows in the income statement, CSV and print. GST needs a revenue credit account, an account can appear only once in an entry, and receipt GST cannot exceed 5% of the subtotal. The two-factor rule now covers partner books. A blank To date reads All posted entries, not today. CSV cells that start with a formula mark are made safe.",
        "Store: the repeated rebar clip and brand badge came off the product cards. Cards now have a quiet dark panel, a copper hover edge, tidier price and detail lines, and larger poster prices.",
        "Office: Accounting has a new Income statement tab with Revenue, Cost of sales, Gross profit, Operating expenses and Net income, with % of revenue, a Print button and a Download CSV button. The office backup copy no longer carries partner books."
      ]
    },
    {
      id: "tb744",
      date: "Dec 24",
      title: "Tiger Striped Store gets a cooler, sharper look",
      summary: "The store now uses a dark lacquer and copper theme with tall poster type, squared buttons and quiet dark panels in place of the bright rainbow colours, candy buttons and thick pastel borders.",
      points: [
        "The store background is deep black with a fine tiger-stripe copper rail at the top, a copper glow and hairline bronze borders.",
        "The hero headline uses tall condensed poster type in bone with Store in burnished copper. The buttons are squared and copper or outlined.",
        "The category tabs, search bar, filters, cards, product pages, cart and store pop-ups all use the same dark theme with copper accents.",
        "Product names and prices use condensed uppercase type. The featured photos sit in a tighter two-up frame."
      ]
    },
    {
      id: "tb743",
      date: "Dec 24",
      title: "The pawn store is now called TIGERS PAW-N",
      summary: "The pawn store name changed to TIGERS PAW-N across the site: the big store sign, the menu labels, the shop, the terms and the admin messages.",
      points: [
        "The pawn store sign reads TIGERS PAW-N.",
        "Every menu link, page title and tab now reads TIGERS PAW-N.",
        "Shop, terms, loan notices and admin messages use the new name."
      ]
    },
    {
      id: "tb742",
      date: "Dec 24",
      title: "Owner sign-in email box no longer filled with an example address",
      summary: "The Administrator door on the sign-in page was pre-filling the email box with owner@example.com. Typing only the password then failed, because the email was not the owner address. The box now starts empty and the page asks for the full owner email.",
      points: [
        "The email box on the Administrator door starts empty, so the real owner email must be typed in full.",
        "A short note above the form says to type the full owner email and the owner password.",
        "Pressing Sign in with an empty email or password now says what is missing."
      ]
    },
    {
      id: "tb741",
      date: "Dec 24",
      title: "More black rebar steel work across the site",
      summary: "Ribbed black rebar rails now sit under the top bar, under the Tiger Striped crest, across the top of every page title plate, on every card, on every sign-in card and at the foot of every page.",
      points: [
        "The top bar rebar rail is thicker and carries raised ribs and bolts.",
        "A new rebar rail sits under the Tiger Striped crest in the sidebar.",
        "Every page title plate has a rebar rail across its top and a wider steel foot tab.",
        "Every card and stat tile has a short rebar clip on its top edge.",
        "The end-of-page base plate and the phone tab bar strip are thicker ribbed rebar."
      ]
    },
    {
      id: "tb740",
      date: "Dec 24",
      title: "Bolder buttons, brighter glimmer and larger pricing text",
      summary: "Button labels are bolder and the copper buttons have a sharper, more lifelike shine. The Plans & pricing page uses larger text throughout.",
      points: [
        "Every button label is heavier, so the words stand out at every size.",
        "Copper buttons have a polished glass finish and a narrow white-hot glint that sweeps across with a soft glow.",
        "Plans & pricing has larger headings, prices, plan lists, fee table and answers on computer and phone."
      ]
    },
    {
      id: "tb739",
      date: "Dec 24",
      title: "Download, print and income statement on Books",
      summary: "The Books screen now shows an income statement, has Download CSV and Print buttons, and leaves zero rows out of the reports.",
      points: [
        "The income statement groups revenue, cost of sales, gross profit and operating expenses, then net income.",
        "Download CSV saves the income statement, balance sheet, trial balance and accounts with activity. Print opens a clean copy for paper or a saved PDF.",
        "The income statement, balance sheet, trial balance and accounts list show only rows with a nonzero amount."
      ]
    },
    {
      id: "tb738",
      date: "Dec 24",
      title: "Market, store and pawn shop open to browse",
      summary: "Visitors can now look through Tiger Market, Tiger Striped Store and Tigers Pawn without signing in. A customer account is needed to use them.",
      points: [
        "The public menu lists Tiger Market, Tiger Striped Store and Tigers Pawn under Marketplace.",
        "A visitor sees the live market listings, the store shelf and the pawn shop stock, view only, and can scroll through them.",
        "Bidding, buying, adding to a cart, selling, pawning or laying away asks the person to create a customer account or sign in."
      ]
    },
    {
      id: "tb736",
      date: "Dec 23",
      title: "Trial balance card on the Books screen",
      summary: "The Books screen now shows a trial balance: every account with a balance, split into debit and credit columns.",
      points: [
        "The Trial balance card sits under the Balance sheet. It lists each account with a balance and puts the amount in the debit or the credit column.",
        "The bottom line shows total debits and total credits and says whether they match.",
        "It uses the To date from the report dates, or today when To is blank. Leave both dates blank for all posted entries."
      ]
    },
    {
      id: "tb735",
      date: "Dec 23",
      title: "Blacker title plates with a copper shine",
      summary: "The title banner at the top of each screen is now nearer black with a slow, shiny copper light.",
      points: [
        "The banner behind the page title is darker and closer to black, with softer copper stripes.",
        "A slow band of copper light crosses the banner, and the line under the title words is a brighter copper.",
        "The light stops when Copper shine or Reduce motion is on in Accessibility."
      ]
    },
    {
      id: "tb734",
      date: "Dec 23",
      title: "Date filter on profit and loss, plus a balance sheet",
      summary: "The Books screen now lets partners filter profit and loss by date and shows a simple balance sheet.",
      points: [
        "Set a From date and a To date on the Profit and loss card and press Apply dates. Leave both blank to see all posted entries.",
        "The new Balance sheet card lists assets, liabilities and equity, and says whether assets equal liabilities plus equity.",
        "The balance sheet uses the To date, or today when To is blank. Income less expenses up to that date shows as current earnings in equity."
      ]
    },
    {
      id: "tb733",
      date: "Dec 23",
      title: "Receipt camera files to both partner and Tiger Striped books",
      summary: "A partner receipt now goes to the partner's own book and to Tiger Striped's own books, each as a separate entry.",
      points: [
        "On Crew and Multi-crew, a receipt a partner files also lands in their own partner book: the cost goes to the matching expense account, the GST to GST input tax credits (1200), and the total to Cash (1000).",
        "Tiger Striped's books keep their own copy of the receipt as before. Each book has its own entry; one book never reads the other.",
        "Solo partners have no partner book, so their receipts go to Tiger Striped's books only.",
        "Sending the same receipt again does not post it twice in the partner book."
      ]
    },
    {
      id: "tb732",
      date: "Dec 23",
      title: "Profit and loss on the Books screen",
      summary: "Crew and Multi-crew partners can now see a simple profit and loss view on the Books screen. It lists income and expenses by account.",
      points: [
        "The profit and loss card shows each income and expense account that has activity, with its balance.",
        "Total income, total expenses and net income update as journal entries are posted.",
        "GST collected and GST input tax credits are not income or expenses, so they stay off the profit and loss view."
      ]
    },
    {
      id: "tb731",
      date: "Dec 23",
      title: "Add 5% GST to a sale in partner books",
      summary: "The Books screen now has an option to add 5% GST to a sale. The server splits the entry across the sale account and GST collected automatically.",
      points: [
        "Tick Add 5% GST to this sale on the Books form and type the sale amount before GST.",
        "The debit account gets the sale plus 5% GST, the credit account gets the sale, and GST collected (2100) gets the 5% GST. Debits and credits still match to the cent.",
        "Recent journal entries show the split lines and the GST included in the amount."
      ]
    },
    {
      id: "tb730",
      date: "Dec 23",
      title: "Books screen for partners",
      summary: "Crew and Multi-crew partners can now open the Books screen to see their own book, check accounts, and post a journal entry. Solo partners see a short message that books need Crew or Multi-crew.",
      points: [
        "Open Books from the Partners menu to see your own company book and its accounts.",
        "Post a simple two-line journal entry with a date, accounts, amount and memo. The server checks that debits and credits match.",
        "Solo partners cannot open a book. Ask the office to move you to Crew or Multi-crew if you want one."
      ]
    },
    {
      id: "tb729",
      date: "Dec 23",
      title: "Partner books engine with a plan gate",
      summary: "Each partner company on Crew or Multi-crew can have its own fresh bookkeeping book on the server, kept apart from Tiger Striped accounting.",
      points: [
        "A partner book is created empty with its own chart of accounts and journal; no Tiger Striped accounts, balances or customers are copied.",
        "Solo does not get partner books. The server checks the plan and subscription on every books request.",
        "Tiger Striped office accounts cannot open a partner book, and partners still receive no Tiger Striped accounting through the office state."
      ]
    },
    {
      id: "tb728",
      date: "Dec 23",
      title: "Subscription pages work with clean site links",
      summary: "Plans & pricing and Subscription revenue open from clean addresses, and the subscription wording now says one crew per partner seat.",
      points: [
        "Opening /pricing, /plans, /subscriptions or /subscription on the published site opens the matching screen.",
        "Subscription screens, trial notice, support answer and partner billing notes now say one crew per partner seat instead of regardless of crew size."
      ]
    },
    {
      id: "tb727",
      date: "Dec 23",
      title: "Plans and pricing now list one crew per partner seat",
      summary: "The plans and pricing page now says each partner seat covers one crew, instead of unlimited crews.",
      points: [
        "The Solo plan lists one crew on that partner account.",
        "The Crew and Multi-crew plans list one crew per partner seat, and the fee table and questions use the same wording."
      ]
    },
    {
      id: "tb726",
      date: "Dec 23",
      title: "Tiger Market floor and boost panels line up",
      summary: "The bid tier and bid boost choices in the Tiger Market bid panel now sit in compact rows instead of stretching into tall empty boxes.",
      points: [
        "The radio buttons on the bid tier and bid boost choices keep their normal size, so each option shows its full label beside the button.",
        "The Raise floor panel and the bid boost panel stay compact on desktop and phone widths."
      ]
    },
    {
      id: "tb725",
      date: "Dec 23",
      title: "Tiger Market floors and auction boosts",
      summary: "Every Tiger Market listing now has a floor. Sellers can raise it once before the first bid. Bidders can add one XP, Super XP or token boost to outbid the current leader.",
      points: [
        "Every listing posts a floor: the starting bid and the lowest dollar the first bid can reach.",
        "The seller can raise the floor once before the first bid: XP +3% (250 XP), Super XP +5.5% (425 Super XP), or 1 super token for the 8% maximum on floors under $2,000.",
        "A bidder can add one boost to outbid the current leader: XP +3% (250 XP), Super XP +5.5% (425 Super XP), or 2 super tokens for +8% when the bid is under $2,000.",
        "No loopholes: one boost per bid, no stacking, no boost on a first bid, no boost on your own leading bid, the floor locks after the first bid, and boost fees are not refunded and pay no reward XP."
      ]
    },
    {
      id: "tb724",
      date: "Dec 22",
      title: "Weather refresh no longer clears a sign-in form",
      summary: "The background weather refresh now waits until you are signed in and does not redraw over a field you are typing in.",
      points: [
        "A forecast refresh no longer redraws the sign-in screen, so it cannot clear the email or password while you type.",
        "A weather refresh also skips the redraw while a form field has focus or a dialog is open.",
        "The check gate sign-in checks no longer time out when the forecast answers during sign-in."
      ]
    },
    {
      id: "tb723",
      date: "Dec 22",
      title: "Privacy notes now say company keys stop free public AI",
      summary: "Atlas, Ask Reno and the privacy notes now say clearly that when a company AI key is set, no free public AI provider is used.",
      points: [
        "The Atlas privacy line now says that with a company AI key, Atlas uses only your provider and no free public AI provider is used.",
        "Ask Reno, Scout, Support, voice, AI insights, Privacy, Security, the admin AI status card and the receipt and roof-photo notes now say the same.",
        "Roof-photo and receipt readers no longer fall back to free public vision when a company AI key is set. Satellite picture checks still use the free public vision lane, and the satellite note says so."
      ]
    },
    {
      id: "tb722",
      date: "Dec 22",
      title: "Atlas keeps company data off free public AI when a company key is set",
      summary: "When a company AI key is set, Atlas now uses only keyed AI models. If those models fail or run slowly, Atlas returns the cited live sources and does not send the question to a free public AI provider.",
      points: [
        "Atlas no longer adds a free public backup lane when a company AI key is configured.",
        "A second keyed model still acts as the backup when one is available. If every keyed model fails, Atlas returns the cited evidence digest without an AI rewrite.",
        "Free public AI providers are used only when no company AI key is set."
      ]
    },
    {
      id: "tb721",
      date: "Dec 22",
      title: "Atlas searches a roofing brand's site when the question names it",
      summary: "When an Atlas question names a roofing brand such as GAF, IKO, Owens Corning or CertainTeed, Atlas now searches that manufacturer's site directly, even without words like manual or code.",
      points: [
        "Atlas spots the brand name in the question and searches that manufacturer's site directly.",
        "This works for any question that names a roofing brand, not only manual or code questions.",
        "The manufacturer's pages rank above general web pages and show the Manufacturer source label when they are not manuals."
      ]
    },
    {
      id: "tb720",
      date: "Dec 22",
      title: "Atlas searches official code and manufacturer sites directly",
      summary: "When a question mentions codes, permits or manuals, Atlas now searches government, standards and manufacturer sites directly, so official pages show up in live results.",
      points: [
        "Atlas finds the province, city or standards body named in the question and searches that official site directly.",
        "When a question mentions a manufacturer or a manual, Atlas searches that manufacturer's site, or top roofing manufacturer sites when no brand is named.",
        "Results from those direct searches stay in the source list, keep their type, date and confidence labels, and rank above general web pages."
      ]
    },
    {
      id: "tb719",
      date: "Dec 22",
      title: "Atlas ranks official codes and manufacturer manuals first",
      summary: "Atlas now puts official codes and manufacturer manuals above general web pages, and shows each source's date and confidence so the answer is easier to check.",
      points: [
        "Official code pages from governments and standards bodies come first, then official guidance and manufacturer installation manuals, then reference and general web pages.",
        "Each source shows its date when the page states one, or Date not stated, plus a High, Medium or Low confidence label.",
        "Atlas reads the top official and manual pages first and gives their type, date and confidence to the AI model when it writes the answer."
      ]
    },
    {
      id: "tb718",
      date: "Dec 22",
      title: "AI privacy notes now say what leaves Tiger Striped",
      summary: "Ask Reno, Atlas and the other AI helpers now say plainly that with no company AI key, free public third-party providers answer by default and company or customer data can leave Tiger Striped.",
      points: [
        "Ask Reno, Atlas and Scout show a privacy line before the question box: questions, screen text, memory notes, photos and needed company or customer records can go to a third-party AI provider outside Tiger Striped.",
        "Support, voice, privacy, security, AI insights, satellite AI, roof photo and receipt reading now show the same plain warning and say how to use a company AI key instead.",
        "The admin AI status card repeats the warning when keyless AI is on, so the office can see when free public providers are in use."
      ]
    },
    {
      id: "tb717",
      date: "Dec 22",
      title: "Atlas rests OVHcloud after a rate limit",
      summary: "When OVHcloud says its free model is rate-limited, Atlas now skips OVHcloud free lanes for 60 seconds instead of trying them again on every question.",
      points: [
        "A 429 rate-limit reply puts the free provider on a 60-second cooldown.",
        "During the cooldown, Atlas goes straight to the next free model instead of wasting time on the limited provider.",
        "The fallback checks now cover the OVHcloud cooldown."
      ]
    },
    {
      id: "tb716",
      date: "Dec 22",
      title: "Atlas starts its free backup sooner",
      summary: "When keyed AI models fail, Atlas now starts the free backup at once instead of waiting 3.6 seconds. The free backup also starts after 1.8 seconds when keyed models are slow.",
      points: [
        "If the main keyed model fails, the next model starts at once. If that keyed model also fails, the free backup starts at once too.",
        "If keyed models are slow or stuck, the free backup starts after 1.8 seconds instead of 3.6 seconds, so answers arrive sooner.",
        "The fallback checks now cover both fast keyed failures and slow keyed models."
      ]
    },
    {
      id: "tb715",
      date: "Dec 22",
      title: "Atlas free AI providers no longer depend on one lane",
      summary: "Atlas deep research now has two independent key-free model gateways, BlockRun and Kilo, so OVH rate limits and the broken Pollinations model do not leave the fallback with one provider.",
      points: [
        "BlockRun free models replace the broken Pollinations lane and answer without an API key.",
        "OVHcloud lanes use the current free model names, GPT-OSS 120B and Qwen3.8 27B, and fail fast so a rate limit does not block the next free model.",
        "The free lanes are split between the main model and the fallback model, with BlockRun and Kilo covering each other and a second free model on each gateway behind them. Each free model gets up to 10 seconds to finish within the 14-second answer limit."
      ]
    },
    {
      id: "tb714",
      date: "Dec 22",
      title: "Atlas deep research gets a fallback AI model",
      summary: "Atlas now has a second AI model ready for deep research. If the main model is slow or down, the fallback answers from the same live sources and memory so the research answer still arrives.",
      points: [
        "Atlas starts with the main model, then starts a different fallback model after a short pause when the first answer is not back yet.",
        "If the main model fails, a keyed backup model or a free public model takes over. If every model fails, Atlas still returns the cited evidence digest.",
        "The main model call now has a real timeout, so a stuck request is cancelled and does not block the fallback.",
        "Every reply keeps its cited sources and falls back to the written evidence digest only when every model lane fails."
      ]
    },
    {
      id: "tb713",
      date: "Dec 22",
      title: "Atlas searches online, remembers notes and redraws roofs",
      summary: "Atlas is a new deep-search assistant in Ask that reads live web sources, finds addresses and satellite coordinates, keeps account memory notes, and edits blueprints and 3D drawings with plain words.",
      points: [
        "Open Ask and pick Atlas to search several live web indexes at once, read the top pages, cite the sources, and keep earlier turns plus saved \"Remember that ...\" notes for your account.",
        "Switch Atlas specialist assistants on or off: Web scout, Maps & satellite, 3D drafter, Work-order drafter and Memory keeper. The team grows with every capability.",
        "Ask for an address or latitude/longitude and Atlas shows the matched place, coordinates and an Esri satellite tile; it also explains map tiles, WGS84, roof pitch factor and precise redraw steps.",
        "In 3D Roof Studio, the new Atlas AI roof drafter card changes pitch, roof form, wall height, overhang, ridge lift and lean, materials, footprint shape and wall finish, then saves and redraws the 3D view, takeoff and blueprint.",
        "On a work order, Atlas AI drawing editor changes pitch, roof type, overhang, rotation, size and position of the measured roof, updates the quantities and redraws both the blueprint and 3D drawing with an audit entry."
      ]
    },
    {
      id: "tb712",
      date: "Dec 22",
      title: "Cross-wing gable roofs keep all roof lines inside the outline",
      summary: "Measured roof outlines with a few inches of corner drift now frame as clean rectangular wings, so cross-wing gable roofs get their own ridges and valleys instead of one ridge that runs past the roof.",
      points: [
        "Small corner drift on satellite-measured outlines is snapped to the wall line before the gable solver splits the roof into wings.",
        "Cross-wing gable roofs now draw every ridge, valley and rake inside the roof edge on both the blueprint and the 3D drawing.",
        "The roof check now includes the outline for 147 Deer Park Place SE, which now draws three ridges, four valleys and four rakes."
      ]
    },
    {
      id: "tb711",
      date: "Dec 21",
      title: "Hip lines stand out on 3D roof drawings",
      summary: "The 3D roof drawing now draws every hip cap in bright near-white cyan with a thicker line and dark edge, so hips no longer blend into the blue roof.",
      points: [
        "Hips on 3D roof drawings now use a bright colour and heavier line instead of matching the blue roof slope.",
        "Hip lines stay clear on every roof face, including cut-up hip roofs such as 118 Panatella Cres NW."
      ]
    },
    {
      id: "tb710",
      date: "Dec 21",
      title: "L-shaped gable roofs fixed and checked against real roof shapes",
      summary: "L-shaped and other cross-wing gable roofs now get straight ridges, true valleys and closed gable ends, and a new check compares the measured roof drawing with 3D Roof Studio.",
      points: [
        "L-shaped gable roofs now frame each wing as a gable, with straight ridges, valleys at the inside corners and no false hips.",
        "Gable end walls now close up to the roof in the 3D drawing instead of leaving a gap under the rake.",
        "Valley and hip runs now use the true diagonal roof slope, so takeoff lengths match the 3D roof model.",
        "A new roof comparison check tests real house shapes (rectangle, L, T, U, cross wing and cut-up hips, square and rotated) between the measured blueprint and 3D Roof Studio."
      ]
    },
    {
      id: "tb709",
      date: "Dec 21",
      title: "Remaining customer pages added to the customer menu",
      summary: "The customer menu now links every remaining page a homeowner can open, and Ask Reno knows the 3D Studio and partner card pages.",
      points: [
        "The customer sidebar now has Inbox, Your partner card, Store order tracking, Gift cards, Support and Privacy & account.",
        "Each link opens the customer's own page with the right menu item highlighted while it is open.",
        "Ask Reno and voice answers now cover Your 3D Studio and Your partner card as well as the other customer pages."
      ]
    },
    {
      id: "tb708",
      date: "Dec 21",
      title: "Product detail pages in the Tiger Striped Store",
      summary: "Every store item now has its own product page with a large photo, the full description, prices in dollars and XP, stock and buy buttons.",
      points: [
        "Tap a product name, photo or View details on any store card to open its own page at #/product/<item>.",
        "The page shows a large zoomable photo, category, full description, dollar and XP prices, stock, bundle deals and delivery details.",
        "Pick Male or Female and a size, then add the item to the cart with XP or dollars. Gift cards keep their Buy gift card button.",
        "More items from the same category appear below the product. Administrators can edit the item right from the page.",
        "The Zoom button on store cards still opens the photo zoom popup."
      ]
    },
    {
      id: "tb707",
      date: "Dec 21",
      title: "No service mode for jobsites with no cell or data signal",
      summary: "A crew can now switch a phone into No service mode before working at a jobsite with no bars or data, then sync everything when signal returns.",
      points: [
        "Turn on No service mode from the side menu, Quick actions, the check-in page, the job page or Cloud & edge. It applies to this phone only.",
        "Check-in, crew notes, daily progress, safety papers and job photos save on the phone while the switch is on, and the phone does not waste time trying to reach the office.",
        "An amber banner stays at the top to show No service mode is on. When cell or Wi-Fi is back, tap Sync now; if the office still cannot be reached, the mode stays on so nothing is lost.",
        "The card explains the simple steps: open the job once before leaving signal, keep the app installed, turn on No service mode on site, then tap Sync now when service returns."
      ]
    },
    {
      id: "tb706",
      date: "Dec 21",
      title: "Straight, true hips, ridges and valleys on blueprints and 3D roofs",
      summary: "The measured roof blueprint and 3D roof drawing now work out the real roof planes from the outline, so hip, ridge and valley lines stay straight and meet correctly on diagonal and cut-up roofs.",
      points: [
        "Hips, ridges and valleys are solved as exact straight roof plane junctions instead of being estimated from a grid, so they follow diagonal outlines and complex shapes without bending or floating.",
        "The 3D roof drawing now shows each roof plane as a flat, true plane, with crisp straight creases where the planes meet.",
        "The blueprint draws the same solved lines as the 3D view, so the plan and the 3D roof agree with each other and with the measured roof.",
        "Convex gable and shed roofs also use exact planes now, keeping their ridges, rakes and eaves straight at any angle."
      ]
    },
    {
      id: "tb705",
      date: "Dec 21",
      title: "Customer portal pages show their top pictures",
      summary: "Every customer portal page now opens with its own picture across the top, like the quote and auction pages already did.",
      points: [
        "Welcome, Your Tiger Striped partner, How it works, Stats, 3D Studio, Contracts, Documents, Disputes, Progress and Ask Tiger Striped now show a picture at the top.",
        "New pictures were added for Welcome, 3D Studio, Contracts, Progress and Disputes, in the same tiger and TS mark style as the other portals.",
        "The Quote portal, Auction portal and Request a quote pages keep their pictures."
      ]
    },
    {
      id: "tb704",
      date: "Dec 21",
      title: "Sharper PDFs with embedded fonts",
      summary: "Quotes, invoices, work orders and every other PDF now carry their own fonts, line up columns from the real letter widths, and show a proper title in the document details.",
      points: [
        "Every PDF embeds its body font (Inter) and title and signature font (Tinos) inside the file, so phones, laptops and printers no longer swap in their own substitute fonts.",
        "Right-aligned amounts, table columns and wrapped lines are measured from the real font widths, so text lines up cleanly.",
        "Photos are marked for smooth scaling when a PDF is enlarged or printed.",
        "Each PDF carries a proper title, author and language in its document details."
      ]
    },
    {
      id: "tb703",
      date: "Dec 21",
      title: "Ask Reno AI safety fixes",
      summary: "Reno's AI routes now need a signed-in session and take the role from that session. The Ask dialog keeps keyboard focus inside, shows a plain note when the AI fails, and never lets an older answer replace a newer question.",
      points: [
        "Asking Reno, the model choices, the model status, the AI sweep, AI insights, the roof camera AI, Reno video, receipt reading and roof measuring all require a signed-in session.",
        "The server takes the role from the session, never from the browser. Company books and records are refused for every non-office role, and costly AI routes are limited to the office.",
        "A removed or inactive account cannot use the AI routes with an old session.",
        "The Ask dialog traps Tab and Shift+Tab inside the panel, closes on Escape and returns focus to the Ask button.",
        "If the AI does not answer, a plain note says so and the written guide answer stays on screen.",
        "A newer question cancels the older one, so a slow answer can never replace a refusal or a newer answer."
      ]
    },
    {
      id: "tb702",
      date: "Dec 21",
      title: "Ask Reno is quicker to use, and real email is connected",
      summary: "The Ask Reno dialog is cleaner and quicker on a phone and a laptop, Reno's trade artwork shows again on every trade page, and the server now sends real email through Resend.",
      points: [
        "The Ask Reno header, notices and memory line are shorter, so the question box and the answer are easy to see on a phone.",
        "The question box stays pinned at the top while you read, empties after each question, and keeps the cursor ready on a laptop for a quick follow-up.",
        "Brief me and Think harder now sit in their own row so they never scroll off the side, and example questions stay on one compact row.",
        "Reno's trade picture appears again when you open a trade page; a shared variable name had been hiding the picture and loading missing images.",
        "Real email now leaves the server through Resend, saved in the server's private .env file. A test email reached gutterwatermouse@gmail.com. Until a company domain is verified in Resend, real mail goes only to that owner address.",
        "The server can also send through Gmail over SMTP instead: set GMAIL_USER and GMAIL_APP_PASSWORD in the server environment or a local .env file, then open Email settings, press Check connection and Send test email."
      ]
    },
    {
      id: "tb698",
      date: "Dec 21",
      title: "Luxury watches, diamond jewelry and Viking store font",
      summary: "The Tiger Striped Store now sells the tiger-stripe watch collection, diamond-set watches and diamond necklaces. Each item explains what it is and shows a price benchmarked to current medium-to-high-end luxury brands. The store now uses a Viking-style font.",
      points: [
        "The store has a new Watches category with eight automatic tiger-stripe watches: steel and rose gold, two-tone, rose gold, yellow gold, steel and rose with a tiger dial, black and copper, and black and gold.",
        "Three factory diamond watches join them: a steel diamond-bezel watch, a rose-gold pavé diamond watch and a fully pavé yellow-gold watch. Diamond content raises their prices well above the plain steel and gold models.",
        "Three diamond necklaces sit in Jewelry: a 0.50 ct solitaire pendant, a 1.00 ct pavé tiger-stripe pendant and a 3.00 ct diamond riviera necklace.",
        "Every new product has a plain description of its materials, movement, stones and water resistance, plus a current luxury market price range from brands such as Rolex, Cartier, Tiffany, Bulgari and Van Cleef & Arpels.",
        "The Tiger Striped Store and its pop-ups use the Metamorphous Viking-style font, served from the site so it loads the same on every device."
      ]
    },
    {
      id: "tb697",
      date: "Dec 21",
      title: "Worker portal sign-in and on-time jobsite arrivals",
      summary: "Sign-in now has a fifth door for workers. A partner boss creates a Worker portal account for each hire and manages it. The first crew check-in on a job sets on time or late and updates the partner and customer stats.",
      points: [
        "The sign-in page now shows five doors: Customer, Sales associate, Partner, Worker and Administrator. A worker signs in through the Worker door and lands in the Worker portal.",
        "The partner boss creates a Worker portal account for each hire from their own partner card with the Create worker account button. The boss can create, reset and remove accounts only for the workers they hired; the worker cannot manage accounts.",
        "A worker opens the boss's trade and crew work screens, work orders, schedule, 3D, job map, auction feed, Health & Safety, TradeSbook, Tiger Market and the customer-side view of the job. The partner boss area and the Tiger Striped accounting and books stay closed.",
        "The worker's work order shows the scope, quantity, product and crew start, with the sold price hidden. Bids, fees, payouts, invoices and company books stay hidden as well.",
        "The partner boss or the office sets the scheduled crew start date and time on the job. On time means the first crew check-in on site is by the start time plus 10 minutes grace. A late check-in records the late minutes.",
        "The first check-in is saved on the job and rolls into the partner's on-time percentage, so the partner card, the customer's partner stats and the job card update from the same arrival record."
      ]
    },
    {
      id: "tb696",
      date: "Dec 21",
      title: "Signed contracts and safety sign-offs are PDFs with signatures",
      summary: "The customer contract, partner subcontractor agreement, hiring agreements and daily safety sign-offs now save as PDFs. Every signed PDF shows the signature, and Open PDF and Download PDF buttons sit on the contract pages, job pages, documents list and Health & Safety page.",
      points: [
        "Signed customer contract, escrow agreement and partner subcontractor agreement are saved as PDFs with the Tiger Striped letterhead and the signature shown in a signature block.",
        "Sales associate agreements and partner subcontractor and subscription agreements are saved as PDFs with signatures at hire and after signing.",
        "Every saved contract, job page, contract page, customer contracts page and documents list has Open PDF and Download PDF buttons. Older text copies upgrade to PDF the first time they are opened.",
        "Daily safety sign-offs save a signed PDF with every crew signature and the foreman signature. The job page, crew job file, safety log and Health & Safety page have signed PDF buttons.",
        "Signed safety PDFs are filed in Documents with the job, and a History list on Health & Safety opens or downloads them."
      ]
    },
    {
      id: "tb695",
      date: "Dec 21",
      title: "Full office audit: security, money and copy fixes",
      summary: "Every area of Tiger Striped was audited again, screen by screen, and the issues found are fixed: scoped staff data, payroll rates for 2027, T4 due dates, sales receipts, takeoff quantities and corrected copy.",
      points: [
        "Worker, contractor and sales sessions now receive only their own scoped workspace, and saves from those roles are checked on the server.",
        "Payroll has 2027 CPP, EI and tax rates, T4 slips move to the next business day when the February deadline falls on a weekend, and an unknown tax year stops instead of using old rates.",
        "Sales associate receipts post as money owed back to the associate and clear when the commission or receipt payout runs.",
        "T5018 Box 22 reports only recorded payouts and never adds GST that was not paid; the payout year follows Alberta time.",
        "Roof takeoff quantities stay at the calculated rounded-up amount for every trade, and weather, warranty, holdback, rebate, lead-paint and card payment copy now matches the app.",
        "Older simulated reviews and sample referrals are no longer created, and referral codes no longer come out blank."
      ]
    },
    {
      id: "tb694",
      date: "Dec 21",
      title: "Store watch and cap side by side",
      summary: "The Tiger Striped Store cover now shows the black and copper watch and the white TS cap side by side on desktop, and stacks them on a phone.",
      points: [
        "The two featured pictures share one row on wide screens.",
        "On a phone the watch comes first and the white TS cap sits below it.",
        "Partner pages no longer hit an error when a job stores material codes in place of dates.",
        "3D Roof Studio now has a page heading, and all 129 pages pass the phone width check."
      ]
    },
    {
      id: "tb693",
      date: "Dec 21",
      title: "Email settings page for the office",
      summary: "Administrators now have an Email settings page for the mail connection, a test to the owner, feature update emails and the server mail log.",
      points: [
        "Email settings opens from the sidebar under Home for administrators.",
        "The page shows whether mail sends through the office mailbox (SMTP), Resend or only the site postbox, and it checks the connection.",
        "Send test email goes only to gutterwatermouse@gmail.com; in postbox mode the test is filed and does not leave the server.",
        "Feature update emails show the newest build, the builds already logged, a pause switch and a button to send the newest note now.",
        "Recent mail activity lists the newest server messages and delivery events."
      ]
    },
    {
      id: "tb692",
      date: "Dec 21",
      title: "White TS cap added below the watch on the Tiger Striped Store",
      summary: "The store cover now shows a white Tiger Striped cap with the embroidered TS logo below the black and copper watch.",
      points: [
        "The store top has two featured pictures: the watch first, then the white TS cap below it.",
        "Both pictures use the same rounded cover frame on desktop and phone."
      ]
    },
    {
      id: "tb691",
      date: "Dec 21",
      title: "Customers pick Good, Better or Best from their portal",
      summary: "Customers can now choose their package on the contract in their portal or in the sign window, and the price, product and signed contract follow the pick.",
      points: [
        "On the Your contracts page and in the Sign contract window, the customer clicks Choose Good, Choose Better or Choose Best before signing.",
        "The picked package becomes the contract price and product. The quote, invoice snapshot and work order follow the same package.",
        "The signed contract names the picked package and product in its details, scope, quantities, signature block and closing note.",
        "The picker works for all 16 trades, using each trade's own Good, Better and Best product shelf."
      ]
    },
    {
      id: "tb690",
      date: "Dec 21",
      title: "Good, Better and Best on the customer contract; signed contract names the package",
      summary: "The customer contract now shows the three packages with totals including GST, and the signed contract names the package the customer picked.",
      points: [
        "The customer contract page, the contract sign screen and your contracts page show the Good, Better and Best packages with the picked package marked.",
        "The signed contract lists the picked package in its details, scope, quantities, signature block and closing note, and the work order keeps the package tier.",
        "Existing quotes and jobs without a saved package tier show the Better package until the office picks another one on the quote."
      ]
    },
    {
      id: "tb689",
      date: "Dec 20",
      title: "Quote and work order PDFs match sign-in; text contrast pass",
      summary: "The customer PDFs now use the dark espresso and copper sign-in look, and text contrast was checked across every screen for all four roles.",
      points: [
        "Quote, work order, invoice, receipt and escrow statement PDFs open with the dark espresso band, the copper TS mark, cream wordmark and office details, and close with a copper footer.",
        "PDF headings use serif titles and copper section rules that match the sign-in screens.",
        "Text contrast was checked across 86 public and signed-in screens for the office, sales, partner, crew and customer roles.",
        "Store banners, category chips, buttons, copper badges and active tabs were darkened or lightened so normal text reaches 4.5:1 and large text reaches 3:1."
      ]
    },
    {
      id: "tb688",
      date: "Dec 20",
      title: "Audit summary on the Audit trail; phone width check",
      summary: "The Audit trail now has a short summary of the newest lines: lines on file, people active, top action and newest reference. The Store, Audit trail, Today and What's new screens were checked at phone widths.",
      points: [
        "The Audit trail opens with an Audit summary card above the records list.",
        "The summary shows the lines on file, lines today and in the last 7 days, people active, the most active person, the top action and the newest reference.",
        "The summary uses the same role filter as the records list, so a sales associate never sees payout lines in the summary.",
        "The summary cards sit four across on a wide screen, two across on a tablet and one across on a phone.",
        "The Store, Audit trail, Today and What's new screens were checked at 320, 360, 390 and 430 pixel widths with no sideways scroll."
      ]
    },
    {
      id: "tb687",
      date: "Dec 20",
      title: "Watch photo stays on the Store; feature updates email the owner",
      summary: "The nail gun photo is gone from the top of the Tiger Striped Store and the watch photo stays. Each new feature now sends an email to gutterwatermouse@gmail.com.",
      points: [
        "The Tiger Striped Store opens with only the Tiger Striped watch photo. The nail gun photo is removed.",
        "Each time a new feature comes in the build notes, the app emails the update to the owner at gutterwatermouse@gmail.com.",
        "The email gives the build, title, summary and feature points, and the app remembers which build it sent so the same update is not emailed twice."
      ]
    },
    {
      id: "tb686",
      date: "Dec 20",
      title: "Ask Reno and search keep each role's records private",
      summary: "Ask Reno no longer names pages a role cannot open, and search now shows each person only their own records.",
      points: [
        "Ask Reno uses the crew role when the role cannot be read, and does not send company books or records to Scout.",
        "A blocked Ask Reno answer no longer names the hidden page. Copy for Today matches the customer, partner and crew roles.",
        "Global search no longer shows the customer book, other jobs, invoices or documents to a partner or a homeowner. Partners see only their won jobs and partner papers, and homeowners see only their own jobs, quotes, invoices and documents.",
        "The search card on Today now says what each role can find."
      ]
    },
    {
      id: "tb685",
      date: "Dec 20",
      title: "Large product photos at the top of the Tiger Striped Store",
      summary: "The Tiger Striped Store now opens with two large photos: the Tiger Striped watch and the Tiger Striped nail gun.",
      points: [
        "The two photos sit side by side at the top of the store on desktop and stack at full width on a phone.",
        "Each photo fills its frame without cropping the product."
      ]
    },
    {
      id: "tb684",
      date: "Dec 20",
      title: "Hidden page links fixed",
      summary: "Links to hidden pages now open the right screen, and Ask Reno shows where those pages really live.",
      points: [
        "The Quote step on a job file now opens the Quote portal, and a quote request pin on the map now opens Quote requests.",
        "The Estimate portal header now has a Manual estimate link.",
        "Ask Reno now shows the real place for hidden pages such as Manual estimate, Measure roof, Roof finishes and the customer's 3D Studio, instead of a menu path that does not exist."
      ]
    },
    {
      id: "tb683",
      date: "Dec 20",
      title: "Customer 3D Studio and Send 3D to customer",
      summary: "The sales associate or administrator can now press Send 3D to customer on a quote. The customer gets a 3D Studio in their portal with a model they can turn and roof pictures they can open.",
      points: [
        "The Estimate portal quote page has a Customer 3D Studio card with the button Send 3D to customer. The same button appears on the quote view for sales and admin users.",
        "The button builds a 3D model from the quote's roof area, pitch, roof shape and finish and sends it to the customer's own 3D Studio. The customer also gets a notice in their portal.",
        "The customer opens 3D Studio from the Customer portal menu, the welcome page card, the quote portal or the notice. They can drag to turn the house, use the view and zoom buttons, make it turn by itself and save a picture to their device.",
        "The 3D Studio shows pictures of the roof: a 3D roof drawing, the dimensioned roof blueprint, the satellite view, the street front and any quote photos. Each picture opens full size.",
        "Sending again updates the customer's 3D Studio with the latest quote model. Each customer only sees the models sent to their own email address."
      ]
    },
    {
      id: "tb682",
      date: "Dec 20",
      title: "Good, Better and Best packages on every quote",
      summary: "Every quote now offers Good, Better and Best packages built from the trade's own product list. The office can pick the package to quote, and the customer sees all three with their totals including GST.",
      points: [
        "The Estimate portal shows Good, Better and Best cards with a real product and price for each. Picking one sets the quoted product and prices on the quote.",
        "Good uses the lowest-cost brand on the trade's shelf, Better uses the standard brand and is the recommended package, and Best uses the premium brand.",
        "The customer quote page shows all three packages with their total including GST. The package picked by the office is marked This quote and sets the price the customer signs at.",
        "The quote PDF and quote email list the same three packages and totals, with the selected package marked."
      ]
    },
    {
      id: "tb681",
      date: "Dec 20",
      title: "Price breakdown on every job page",
      summary: "Every job page now shows the same price breakdown as the customer quote, so the job, the quote and the work order show the same job price, fees, GST and total.",
      points: [
        "The job page shows price before the auction, auction saving, quoted price, 4% rate saving, 3% profit share, job price, total saved, materials procurement fee, office administration fee, subtotal before GST, GST and total including GST.",
        "The figures come from the same price helpers as the quote PDF and the customer quote page, so the lines and amounts match.",
        "The breakdown is shown to sales and admin users. Crews still see no customer pricing on their job file."
      ]
    },
    {
      id: "tb680",
      date: "Dec 18",
      title: "Store cart, confirmation emails, receipts, photos and stock",
      summary: "The Tiger Striped Store now has a cart at the top of the screen, sends a confirmation email after every order, lets the administrator email receipts, add store photos, track stock counts and set missing prices one item at a time. Card payment hooks for Stripe and PayPal turn on when the payment keys are connected.",
      points: [
        "A Cart button now sits at the top of the member portal and on the Tiger Striped Store page. It shows the item count in a badge, opens the cart, and lets the shopper change quantity or remove items before checkout.",
        "Checkout collects the delivery address once for the whole cart, takes XP items from available XP, and handles dollar items by e-transfer or cash on delivery. Store orders save one record per cart line with quantity, options and totals.",
        "After an order is placed the store automatically emails a confirmation to the account that ordered, with every item, option, total, order number and mailing address. The order list notes when the confirmation was emailed.",
        "The administrator can email an order receipt from the order list. The receipt goes to the buyer's account email, or to another address typed in the receipt sheet, and the order notes where and when the receipt was sent.",
        "The item form for administrators now takes a store photo. The picture is shrunk on the device, shown on the store card, can be opened larger, and appears as a thumbnail in the store controls.",
        "The administrator can set a stock count for each item. Each order lowers the count by the quantity bought, the card shows in-stock, low-stock or sold-out badges, and the cart stops a buyer from ordering more than the stock left. A blank count means not counted.",
        "The store asks the administrator for missing prices one item at a time: a Missing prices card lists every item without a dollar or XP price, and Set missing prices opens the first item, saves it and opens the next until all prices are set.",
        "Stripe and PayPal card payment hooks are ready on the server. They stay off with a Not set up yet label until STRIPE_SECRET_KEY or PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET are added; once connected they appear as checkout choices and open the provider's secure payment page. No card details touch this app.",
        "The tiger-store browser test now checks the top-bar cart, multi-item checkout, stock lowering and sell-out, automatic confirmation email, missing-price prompts one at a time, photo upload, receipt email and the Stripe and PayPal readiness hook."
      ]
    },
    {
      id: "tb679",
      date: "Dec 18",
      title: "Tiger Striped Store with mail delivery",
      summary: "A new Tiger Striped Store sells Tiger Striped gear for dollars or available XP, with Male and Female options, full size lists and delivery by mail to the buyer's house. The administrator can edit prices, add items and take items off the store.",
      points: [
        "Tiger Striped Store is in the Marketplace menu for partners, crews, sales and the office. Every order is delivered by mail from Tiger Striped, and checkout asks for the buyer's full name, street address, city, province, postal code and optional phone.",
        "Seeded items and prices: shirt $25 or 5,000 XP; summer sweater $75 or 15,000 XP; sweat pants $55 or 12,000 XP; running shoes $140 or 21,000 XP; skate shoes $180 or 24,000 XP; work boots $230 with XP price not set; hat $60 or 13,000 XP; socks $15 or 4,000 XP; winter jacket, business cards, shoelaces, bandana, rubber bracelet, copper and black necklace, copper engraved chain and copper engraved ring with prices not set for the administrator to edit.",
        "Each item has a Gender dropdown (Male and Female) and a Size dropdown that switches to that gender's size list. Size lists cover men's S to 5XL and women's XS to 3XL, men's and women's half-size shoes (US 6 to 15 men, US 5 to 12 women), hat sizes, sock shoe sizes, lengths, ring sizes and plus sizes.",
        "Buying with XP uses the signed-in partner's or crew's available XP, records a Tiger Striped Store spend line in XP history, and leaves career XP, tier and rank alone. Dollar orders record the amount due for the office to collect by e-transfer or cash on delivery; no card is charged on the store screen.",
        "The administrator sees Store controls: edit any item's dollar price, XP price, description and Male/Female size lists; add items; take items off the store and restore them; and mark orders mailed. Shoppers see their own orders and the delivery address.",
        "The new tiger-store browser test checks the seeded catalogue, size switching, an XP shirt order with a home address, a dollar order, administrator price edits, adding an item, taking an item off the shelf, and the mailed status."
      ]
    },
    {
      id: "tb678",
      date: "Dec 18",
      title: "Tier rewards on the leaderboard and top reward line",
      summary: "Every XP tier now has its own reward: a tier badge and a name colour. The leaderboard and the top reward line show the tier reward.",
      points: [
        "Each of the six XP tiers now carries a reward: Copper Cub badge + copper name, Copper Stripe badge + copper-stripe name, White Stripe badge + white name, Gold Tiger badge + gold name, White Tiger badge + white-tiger name, and Tiger Legend badge + legend name.",
        "The XP tiers card on the leaderboard shows the reward under each tier. Each partner and crew row on the leaderboard shows the tier reward label beside the tier badge, and the person's name takes the tier name colour unless they own the Gold name reward.",
        "The top reward line for signed-in partners and crews now shows the current tier, the tier reward and any owned profile rewards, for example: Tiger Legend tier · Tiger Legend badge + legend name · Gold name · Tiger badge · Crown badge.",
        "The xp-spend browser test now checks the tier reward text in the tiers card, on partner and crew leaderboard rows, and in the top reward line, plus the tier name colour class on the board."
      ]
    },
    {
      id: "tb677",
      date: "Dec 18",
      title: "XP spend history, undo, tiers, leaderboard rewards and top reward line",
      summary: "XP now has tiers, a spend history with reward undo for every portal role, rewards shown on the leaderboard, and a copper-and-white reward line at the top of the screen for signed-in partners and crews.",
      points: [
        "The Spend XP card now has a Spend history list for that partner or crew. Every spend appears there: profile rewards, TradeSbook boosts and Tiger Market discounts, with the cost and date. The XP leaderboard also has an XP spend history card with every line and the owner.",
        "A profile reward spend has an Undo button for every signed-in portal role: office, sales, partner and crew. Undo opens a confirmation sheet, removes the reward, restores the XP to the owner's available balance and leaves the history line marked Undone. Career XP and rank stay the same. TradeSbook boost and Tiger Market spends stay as spent.",
        "XP now has six tiers based on career XP only: Copper Cub (0), Copper Stripe (250), White Stripe (1,000), Gold Tiger (3,000), White Tiger (10,000) and Tiger Legend (25,000). Tier badges show on the XP cards, the XP leaderboard and the leaderboard tiers card. Spending available XP does not change the tier.",
        "The XP leaderboard rows now show each partner's or crew's owned rewards beside their name, plus their tier badge. Signed-in partners and crews also get a reward line at the top of the screen with their tier and owned rewards in bold copper-and-white tiger-stripe letters, a little larger than the surrounding text.",
        "The xp-spend browser test now checks the spend history, reward buys and undo by crew, sales, admin and partner roles, the six tiers, leaderboard reward badges and the top reward line."
      ]
    },
    {
      id: "tb676",
      date: "Dec 17",
      title: "Spend XP at Tiger Market and boost TradeSbook posts",
      summary: "Available partner and crew XP can now be spent on a TradeSbook post boost or a 5% Tiger Striped cover at Tiger Market checkout.",
      points: [
        "TradeSbook now shows the signed-in partner or crew's available XP in the header. On your own post, Boost · 250 XP opens a confirmation sheet; confirming spends 250 XP, pins the post at the top of the feed for 24 hours and adds a Boosted badge.",
        "Tiger Market now shows the same available XP and an XP offer card. On a listing priced up to $4,000, a partner or signed-in crew can tick a box at checkout to spend 10,000 XP: Tiger Striped covers 5% of the purchase (up to $200), the buyer pays 95%, and the seller still gets the full listed price. Listings over $4,000 and balances under 10,000 XP cannot use the offer.",
        "Both spends use the same available balance as the profile rewards (earned XP minus spent XP), and the spend is saved in state.roofing.xpSpend with its area (tradesbook or market). Career XP and the leaderboard rank stay the same. The office can see covered sales in the Market ledger and gets no Mark 5% collected button on them.",
        "The xp-spend browser test now checks the TradeSbook boost, the $4,000 and $1,000 market discounts, the over-$4,000 and low-balance cases, seller proceeds, career XP staying the same, and a crew login spending its own XP."
      ]
    },
    {
      id: "tb675",
      date: "Dec 17",
      title: "Spend XP on profile rewards",
      summary: "Partner and crew sign-ins can now spend their own available XP on profile rewards. Career XP and rank stay on the leaderboard.",
      points: [
        "The My crew page for a crew login and the partner profile for a signed-in partner now have a Spend XP card. It shows the available XP and three rewards: Gold name (50 XP), Tiger badge (100 XP) and Crown badge (200 XP).",
        "Spending opens a confirmation sheet that repeats the cost and says rank stays the same. After the purchase the owned reward appears on the XP card, the crew card and the crew board. Gold name also shows the name in gold.",
        "Career XP and the XP leaderboard do not go down. Only the available balance drops: available XP is earned XP minus spent XP. A partner can spend only partner XP, and a crew login can spend only its own crew XP. No money, fees or pay are involved.",
        "The xp-points browser test now checks that Crew Alpha spends 150 XP on Gold name and Tiger badge (242 earned, 92 left), cannot afford the Crown badge, keeps 242 XP on the leaderboard, and that C-XP spends 350 partner XP on all three rewards (391 earned, 41 left)."
      ]
    },
    {
      id: "tb674",
      date: "Dec 17",
      title: "XP on crew badges, rank column on My crew board, filters on crew cards",
      summary: "Crew badges now carry XP, the My crew board has its own Rank column, and the Crew XP cards on the partner profile can be filtered by trade and time.",
      points: [
        "Crew badges now show their XP inside the badge: the Crews card on the partner profile shows badges such as Crew Side · 21 XP, and the My crew page header badge shows Crew Alpha · 242 XP.",
        "The My crew board (The partner's crews) now has its own Rank column. It shows each crew's rank and the crew count for the open trade and time filter, such as #5 of 7, next to the XP column.",
        "The Crew XP cards on the partner profile now have trade tabs (All trades plus the partner's job trades) and time tabs (All time, This year, This month, This week and Today). A filter shows only the crews with XP in that view and sets each card's XP, rank and breakdown to that trade and range. Both stay in the link, such as #/contractor/C-TRADE?trade=siding&period=month.",
        "The xp-points browser test now checks the XP text inside the crew badges, the Rank column on My crew (Crew Heat #5 of 7, Crew Side #4 of 7) and the crew card filters: Siding + This month shows only Crew Side 21 XP rank 1, HVAC + Today shows only Crew Heat 19 XP, and Siding + Today is empty."
      ]
    },
    {
      id: "tb673",
      date: "Dec 17",
      title: "XP on crew cards and trade and time filters on My crew board",
      summary: "Crew XP now shows on each crew in the partner profile Crews card, and the My crew board can be narrowed by trade and time range.",
      points: [
        "The Crews card on the partner profile now shows each crew's XP beside its name and trades, such as 21 XP for Crew Side, along with the existing Crew XP tiles.",
        "The My crew board (The partner's crews) now has a trade row and a time row: All trades plus the partner's job trades, and All time, This year, This month, This week and Today. Both filters stay in the link, such as #/crew?trade=siding&period=month.",
        "The filters narrow the board to crews with XP in that view. The XP column shows each crew's XP and rank for the open trade and range; the unit columns stay the all-time crew record. A range with no work shows a clear empty message.",
        "The xp-points browser test now checks the XP on the C-TRADE Crews card and the My crew board filters: Siding + This month shows only Crew Side 21 XP, HVAC + Today and All trades + Today show only Crew Heat 19 XP, and Siding + Today is empty."
      ]
    },
    {
      id: "tb672",
      date: "Dec 17",
      title: "Today only filter on Crew Today",
      summary: "Crew logins can now pick Today only on Today, on top of the trade filter.",
      points: [
        "Crew Today now has an All days / Today only row under the trade tabs. Today only keeps jobs with units, a safety sign-off or a finish dated today; all other jobs are hidden from Needs you now, Waiting on someone else and Recently finished.",
        "Today only works with the trade filter: the two stay together in the link, such as #/today?trade=hvac&today=1. A short note under the tabs says Today only is on and that All days clears it.",
        "The xp-points browser test now checks the day tabs, the links that keep the trade and today filters, HVAC + Today only showing only WO-XP-HVAC, Siding + Today only showing no jobs, and All trades + Today only hiding the Siding job from 10 days back."
      ]
    },
    {
      id: "tb671",
      date: "Dec 17",
      title: "Today filter, card filters, share my crew rank and partner rank by trade",
      summary: "Partner cards now have the trade and time filters, the XP time filters include Today, My crew can share your rank, and partners see their rank by trade.",
      points: [
        "Partner cards now has a time filter under the trade tabs: All time, This year, This month, This week and Today. A time range shows only partners with work in that range for the chosen trade, with their XP and XP rank for that view. Both filters stay in the link, such as #/contractors/siding?period=month.",
        "The XP leaderboard and the partner cards time filters now include Today. Today counts only day logs dated today and jobs completed today. An empty range shows a clear message on both boards and on Partner cards.",
        "My crew now has a Share my rank button on the XP card. A phone opens the share sheet; a desktop browser opens a sheet with the crew name, rank, XP and XP leaderboard link to copy, email or text.",
        "Partner rank by trade now shows on the partner profile as a Rank by trade card with each trade the partner has work in, its all-time rank, the partner count and its XP. The contractor Today XP card also shows a short Rank by trade line, such as Roofing #1 of 2. The figures come from the same live trade boards as the XP leaderboard.",
        "The xp-points browser test now checks the cards trade and time tabs with a Today filter, the XP leaderboard Today board, the crew rank share sheet and partner rank by trade on the profile and Today XP card."
      ]
    },
    {
      id: "tb670",
      date: "Dec 17",
      title: "Crew Today trade filter, crew trades on profiles, crew rank badge",
      summary: "Crew logins can filter Today by trade, crew trades now show on the partner profile and on My crew, and the My crew rank shows in the XP card header.",
      points: [
        "Crew Today now has a trade selector with All trades plus each trade on the partner's jobs. Picking a trade filters Needs you now, Waiting on someone else and Recently finished to that trade only, and the link keeps the trade, such as #/today?trade=siding.",
        "Crew trades are read from the work orders the crew was named on or logged work on. They show beside each crew on the partner profile Crews card, on each Crew XP tile, and as Your trades on the My crew page.",
        "The My crew XP card header now shows the crew's rank badge, such as Rank #1 of 7, next to the XP badge, with the full Rank #1 of 7 crews on the XP leaderboard line under the total.",
        "The xp-points browser test now signs in as Crew Heat at C-TRADE, checks Today shows both jobs on All trades and only the Siding or Heating & cooling job when filtered, and checks Crew Heat's Heating & cooling trade and Rank #5 of 7 on My crew. It also checks crew trades on the C-TRADE partner profile."
      ]
    },
    {
      id: "tb669",
      date: "Dec 17",
      title: "XP time filters, share link and your crew rank",
      summary: "The XP leaderboard now has time filters and a Share button, and the My crew page shows your crew's rank on the crew XP board.",
      points: [
        "The XP leaderboard has four time filters: All time, This year (last 365 days), This month (last 30 days) and This week (last 7 days). They work together with the trade selector and stay in the link.",
        "Installed XP counts only day logs dated in the chosen range. Job-done XP counts a done job in the range of its completion date, or its latest installed day when no completion date is on file. Partners and crews with no activity in the range are left off that board.",
        "A new Share button on the XP leaderboard shares the exact trade and time view. A phone opens the share sheet; a desktop browser shows the link to copy, email, text or open.",
        "The My crew XP card now shows your crew's own rank, such as Rank #1 of 7 crews on the XP leaderboard, from the same all-time crew board.",
        "The xp-points browser test now checks the year, month and week boards, the trade and time links, the share link, and the crew rank on My crew."
      ]
    },
    {
      id: "tb668",
      date: "Dec 17",
      title: "Crews can open the XP leaderboard",
      summary: "Crew logins can now see the XP leaderboard boards. They get the partner board and the crew board, with the trade selector and every trade tab.",
      points: [
        "A crew login can open the XP leaderboard from the menu and from a button on the My crew page. Both boards show the same live XP figures and shared ranks as the office view.",
        "On a trade board, partner and crew XP count only work orders in that trade, and the installed column shows that trade's own unit.",
        "Partner and crew names are plain text for crew logins, so no board link leads to a partner card that a crew login cannot open. Crews still do not get the contractor partner XP card on Today, and no money, fees, payouts or books appear on the leaderboard.",
        "The xp-points browser test now signs in as a crew member and checks the XP leaderboard opens from the crew portal link, shows the boards and trade tabs, filters Siding to C-TRADE 21 XP and Crew Side 21 XP, and has no partner card links."
      ]
    },
    {
      id: "tb667",
      date: "Dec 17",
      title: "Trade selector on the XP leaderboard",
      summary: "The XP leaderboard now has a trade selector. Pick a trade to see the top contractor partners and crews for that trade on both boards.",
      points: [
        "The selector has All trades plus one tab for each of the 16 trades. All trades keeps the full XP boards; each trade tab counts only the work orders in that trade.",
        "On a trade board, partner XP comes only from the jobs that partner won in the trade, and crew XP comes only from that crew's own day logs and done jobs in the same trade. Rankings, shared ranks and tie-breaks use the same rules as the full board.",
        "The installed column shows the trade's own unit, such as squares for Siding, tons for Heating & cooling, or bundles for Roofing. A trade with no work orders shows a clear empty message on both boards.",
        "The xp-points browser test seeds Siding and Heating & cooling jobs on a third partner and checks the 17 tabs, the trade totals and order on both boards, the unit labels, the empty board text and the return to All trades."
      ]
    },
    {
      id: "tb666",
      date: "Dec 17",
      title: "XP boundary jobs now earn the higher band",
      summary: "The XP job-done boundaries moved so the shared boundary numbers earn the higher band. A 79-bundle job now pays 20 XP instead of 15, a 100-bundle job pays 25 XP instead of 20, and a 150-bundle job pays 30 XP instead of 25.",
      points: [
        "Job-done XP now reads: 0-39 bundles = 10 XP, 40-78 = 15 XP, 79-99 = 20 XP, 100-149 = 25 XP, 150-300 = 30 XP, and a job over 300 stays at 30 XP. The bands do not overlap.",
        "Installed XP is unchanged at 1 XP per whole 10 bundles installed. The contractor partner card, Crew XP card, crew portal, XP leaderboard, partner cards list and contractor Today card all use the new bands and show the new ranges.",
        "The xp-points browser test was updated for the new bands: partner C-XP is 391 XP (136 installed + 255 job done), Crew Alpha is 242 XP, Crew Beta is 179 XP, and the other partner is still 50 XP."
      ]
    },
    {
      id: "tb665",
      date: "Dec 17",
      title: "Your contractor partner XP and rank on Today",
      summary: "A contractor partner now sees their own contractor partner XP and their rank among contractor partners at the top of their Today page.",
      points: [
        "The new Your contractor partner XP card sits above the Today stats for a contractor partner. It shows total partner XP, the rank as #n of the partners on the XP leaderboard, installed XP and job-done XP.",
        "The figures come from the same live XP board as the leaderboard and partner card. Equal total XP shares the same rank, and another partner's jobs never count.",
        "The card links straight to the XP leaderboard and to the partner's own partner card. Office roles and crew logins do not see this card.",
        "The xp-points browser test now signs in as a contractor partner and checks the Today card shows 376 XP and rank #1 of the partners, with both links present; it also checks a crew login does not get the card."
      ]
    },
    {
      id: "tb664",
      date: "Dec 17",
      title: "XP leaderboard for contractor partners and crews",
      summary: "A new XP leaderboard page ranks contractor partners and crews on separate boards so you can see who has the most XP. Every row reads the same live XP rules as the partner card.",
      points: [
        "The contractor partner leaderboard ranks every partner on the roster by total XP, with installed bundles, installed XP, done jobs and job-done XP beside each name. Each row links to the partner card.",
        "The crew leaderboard ranks every crew separately by its own XP and shows which contractor partner the crew belongs to. The same crew name at two partners stays two separate rows, and each row links to that partner's card.",
        "Both boards use the exact XP rules: 1 XP per whole 10 bundles installed, and job-done bands 0-39 = 10 XP, 40-79 = 15 XP, 80-100 = 20 XP, 101-150 = 25 XP, 151-300 = 30 XP, with a job over 300 staying at 30 XP. Equal XP shares the same rank; ties list by installed bundles, then done jobs, then name. Another partner's jobs never count.",
        "The page opens from the new XP leaderboard menu item under Roofing and from a button on Partner cards and each partner card. The xp-points browser test now also checks both boards, the order of the leaders and the separate rows for one crew name at two partners."
      ]
    },
    {
      id: "tb663",
      date: "Dec 17",
      title: "XP for the contractor partner and each crew, kept separate",
      summary: "The partner card now shows contractor partner XP above the partner card, and each crew has its own separate XP above the crews list and in the crew portal. Every point is read from the work orders and day logs on file.",
      points: [
        "Installed XP is 1 XP for each whole 10 bundles installed: the floor of the total installed bundles divided by 10, never rounded up. The partner total counts every job the partner won; a crew total counts only the bundles that crew logged itself.",
        "Job-done XP uses the job's bundle count with the stated upper limit owning each shared boundary, so the bands never overlap: 0-39 bundles = 10 XP, 40-79 = 15 XP, 80-100 = 20 XP, 101-150 = 25 XP, 151-300 = 30 XP, and a job over 300 stays at 30 XP. A job counts as done when it has status completed/complete or its installed bundles reach 100%.",
        "A done job pays its job-done XP once to the contractor partner, and separately once to each crew that was named on the winning bid or logged at least one bundle on that job. Crew XP is never mixed into the partner total, and another partner's jobs never count.",
        "A new browser test seeds jobs at 0, 10, 39, 40, 79, 80, 100, 101, 150, 151, 300 and 301 bundles, plus an open job and another partner's job, and checks the exact partner total, crew totals, partner card order and crew portal figures."
      ]
    },
    {
      id: "tb662",
      date: "Dec 17",
      title: "The daily progress report is locked at the office",
      summary: "The phone already keeps one progress report for one job and crew phone each day, but two phones that logged the same day could save two reports. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new daily progress report with the same job, crew phone and day as one the office already holds under another number is refused, and the save answers with the report the office kept. Saving the report the office already holds under the same number is a change to that report, not a second copy. A report with no job, no crew phone or no day is not locked.",
        "The report the office kept is put back when a save did not carry it, so no save can drop a report another phone logged. A refused correction keeps the office's own copy. Different jobs, different crew phones and different days all stand.",
        "The phone whose report was refused drops its own copy (or puts the office's copy of a refused correction back), takes the report the office kept, and shows an alert that the progress report was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's report that lands after another phone's save: the office keeps one report each time."
      ]
    },
    {
      id: "tb661",
      date: "Dec 17",
      title: "The audit line is locked at the office",
      summary: "Two phones that recorded the same audit line under the same next reference could keep two lines, so the trail showed the action twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new audit line with the same reference and the same words, actor and role as one the office already holds under another number is refused, and the save answers with the line the office kept. Saving the line the office already holds under the same number is a change to that line, not a second copy. A line with no reference, or with no words, actor or role, is not locked.",
        "The line the office kept is put back when a save did not carry it, so no save can drop a line another phone recorded. The refused line is left out of the hash chain, so the trail stays sound and the count is not doubled.",
        "The phone whose line was refused drops its own line (or puts the office's copy of a refused correction back), takes the line the office kept, and shows an alert that the audit line was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's line that lands after another phone's save: the office keeps one line each time and the trail check still passes."
      ]
    },
    {
      id: "tb660",
      date: "Dec 17",
      title: "The alert is locked at the office",
      summary: "Two phones that raised the same notice gave the alert different numbers, so the office kept both rows and showed the same notice twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new alert with the same words, link and audience as one the office already holds under another number is refused, and the save answers with the alert the office kept. Saving the alert the office already holds under the same number is a change to that alert, not a second copy, and an alert with no title and no body is not locked.",
        "The alert the office kept is put back when a save did not carry it, so no save can drop an alert another phone just raised. The office's counts are not double counted.",
        "The phone whose alert was refused drops its own copy (or puts the office's copy of a refused correction back), takes the alert the office kept, and shows an alert that the notice was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's alert that lands after another phone's save: the office keeps one alert each time."
      ]
    },
    {
      id: "tb659",
      date: "Dec 16",
      title: "The document is locked at the office",
      summary: "Two phones that filed the same document for one job gave the document different numbers, so the office kept both rows and the job's document room showed the same paper twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new document with the same job and name as one the office already holds under another number is refused, and the save answers with the document the office kept. Saving the document the office already holds under the same number is a change to that document, not a second copy, and a document with no job is not locked.",
        "The document the office kept is put back when a save did not carry it, so no save can drop a document another phone just filed. The office's counts are not double counted.",
        "The phone whose document was refused drops its own copy (or puts the office's copy of a refused correction back), takes the document the office kept, and shows an alert that the document was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's document that lands after another phone's save: the office keeps one document each time."
      ]
    },
    {
      id: "tb658",
      date: "Dec 16",
      title: "The review is locked at the office",
      summary: "Two phones that saved the same customer review for one job gave the review different numbers, so the office kept both reviews and the same job was counted twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new review with the same job and kind (customer or office) as one the office already holds under another number is refused, and the save answers with the review the office kept. Saving the review the office already holds under the same number is a change to that review, not a second copy, and a review with no job is not locked.",
        "The review the office kept is put back when a save did not carry it, so no save can drop a review another phone just saved. The office's counts are not double counted.",
        "The phone whose review was refused drops its own copy (or puts the office's copy of a refused correction back), takes the review the office kept, and shows an alert that the review was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's review that lands after another phone's save: the office keeps one review each time."
      ]
    },
    {
      id: "tb657",
      date: "Dec 16",
      title: "The conversation is locked at the office",
      summary: "Two phones that started the same conversation with the same person gave the thread different numbers, so the office kept both message threads and the person saw the same conversation twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new thread with the same person and subject as one the office already holds under another number is refused, and the save answers with the thread the office kept. Saving the thread the office already holds under the same number is a change to that conversation, not a second copy, and a thread with no subject or no person is not locked.",
        "The thread the office kept is put back when a save did not carry it, so no save can drop a conversation another phone just started. The office's counts are not double counted.",
        "The phone whose thread was refused drops its own copy (or puts the office's copy of a refused correction back), takes the thread the office kept, points alert links at the office's thread, and shows an alert that the conversation was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's conversation that lands after another phone's save: the office keeps one thread each time."
      ]
    },
    {
      id: "tb656",
      date: "Dec 16",
      title: "The contractor is locked at the office",
      summary: "Two phones that added the same contractor gave the contractor file different numbers, so the office kept both contractor files and counted the same crew twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A contractor whose email address the office already holds under another number is refused, and the save answers with the contractor the office kept. Saving the contractor the office already holds under the same number is a change to that contractor, not a second copy, and a contractor with no email is not locked.",
        "The contractor the office kept is put back when a save did not carry them, so no save can drop a contractor another phone just saved. The office's counts are not double counted.",
        "The phone whose contractor was refused drops its own copy (or puts the office's copy of a refused correction back), takes the contractor the office kept, points staff logins, job winners and bids, reviews and invoices at the contractor the office kept, and shows an alert that the contractor was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's contractor that lands after another phone's save: the office keeps one contractor file each time."
      ]
    },
    {
      id: "tb655",
      date: "Dec 16",
      title: "The customer is locked at the office",
      summary: "Two phones that added the same customer gave the customer file different numbers, so the office kept both customer files and counted the same person twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A customer whose email address the office already holds under another number is refused, and the save answers with the customer the office kept. Saving the customer the office already holds under the same number is a change to that customer, not a second copy, and a customer with no email is not locked.",
        "The customer the office kept is put back when a save did not carry them, so no save can drop a customer another phone just saved. The office's counts are not double counted.",
        "The phone whose customer was refused drops its own copy (or puts the office's copy of a refused correction back), takes the customer the office kept, points jobs and quote requests at the customer the office kept, and shows an alert that the customer was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's customer that lands after another phone's save: the office keeps one customer file each time."
      ]
    },
    {
      id: "tb654",
      date: "Dec 16",
      title: "The estimate is locked at the office",
      summary: "Two phones that priced the same quote request gave the estimate different numbers, so the office kept both estimates and counted the same request twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "An estimate whose quote request the office already holds under another number is refused, and the save answers with the estimate the office kept. Saving the estimate the office already holds under the same number is a change to that estimate, not a second copy.",
        "A new quote or draft job written for a refused estimate in the same save goes with it, so no stray quote or job is left behind. The office's sums are not double counted.",
        "The phone whose estimate was refused drops its own estimate, takes the office's estimate, points the quote request at it, and shows an alert that the estimate was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's estimate that lands after another phone's post: the office keeps one estimate each time."
      ]
    },
    {
      id: "tb653",
      date: "Dec 16",
      title: "The job is locked at the office",
      summary: "Two phones that started the same job from one signed estimate, one quote request or one sale room gave it different job numbers, so the office kept both jobs. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A job whose estimate, quote request or sale room the office already holds under another number is refused, and the save answers with the job the office kept. Saving the job the office already holds under the same number is a change to that job, not a second copy.",
        "The job the office kept is put back when a save did not carry it, so no save can drop a job another phone just started.",
        "The phone whose job was refused drops its own job, takes the office's job, points the estimate, quote and request at it, and shows an alert that the work order was started on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's job that lands after another phone's post: the office keeps one job each time."
      ]
    },
    {
      id: "tb652",
      date: "Dec 16",
      title: "The payroll person is locked at the office",
      summary: "A person added on two phones gets a different id on each phone, so the office kept both records and the payroll counted the same person twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A payroll person whose name and email the office already holds under another id is refused, and the save answers with the person the office kept. Saving a person under the id the office already holds is a change to that person, not a second copy, and a stopped person still holds their name.",
        "The person the office kept is put back when a save did not carry them, so no save can drop a person another phone just added.",
        "The phone whose person was refused drops its own copy (or puts the office's copy of a refused correction back), takes the person the office kept, and shows an alert that the employee was saved on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, a refused correction and a real browser's person that lands after another phone's post: the office keeps one person each time."
      ]
    },
    {
      id: "tb651",
      date: "Dec 16",
      title: "The typed bank line is locked at the office",
      summary: "A bank line typed on two phones gets its own random key on each phone, so the office kept both lines and the bank register and books counted the same money twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A typed bank line whose day, memo and lines the office already holds under another key is refused, and the save answers with the line the office kept. A line saved again under the key the office already holds is kept as it stands.",
        "The line the office kept is put back when a save did not carry it, so no save can wipe a bank line another phone just posted.",
        "The phone whose line was refused drops its own copy, keeps the office's line, and shows an alert that the bank line was posted on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's bank line that lands after another phone's post: the office keeps one line each time."
      ]
    },
    {
      id: "tb650",
      date: "Dec 16",
      title: "The manual journal entry is locked at the office",
      summary: "A manual entry typed on two phones gets its own random key on each phone, so the office kept both entries and the ledger counted the same adjustment twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A manual entry whose day, memo and lines the office already holds under another key is refused, and the save answers with the entry the office kept. An entry saved again under the key the office already holds is kept as it stands.",
        "The entry the office kept is put back when a save did not carry it, so no save can wipe an entry another phone just posted.",
        "The phone whose entry was refused drops its own copy, keeps the office's entry, and shows an alert that the entry was posted on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's entry that lands after another phone's post: the office keeps one entry each time."
      ]
    },
    {
      id: "tb649",
      date: "Dec 16",
      title: "The escrow record is locked at the office",
      summary: "An invoice carries one live escrow. Two phones that opened escrow for the same invoice gave the record their own id, so the office kept both rows. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A live escrow whose invoice the office already holds a live escrow for under another id is refused, and the save answers with the record it kept. Saving the record the office already holds under the same id is a change to that record, not a second copy, and a released escrow frees its invoice.",
        "The phone whose record was refused drops its own record, takes the office's record, points the invoice at it, and shows an alert that the escrow was opened on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's escrow that lands after another phone's post: the office keeps one record each time."
      ]
    },
    {
      id: "tb648",
      date: "Dec 16",
      title: "The purchase order is locked at the office",
      summary: "A job carries one supplier order per supplier. Two phones that raised the same order gave it their own order number, so when the numbers differed the office kept two order rows for one job and supplier and counted the materials twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "An order whose job and supplier the office already holds an order for under another id is refused, and the save answers with the order the office kept. Saving the order the office already holds under the same id is a change to that order, not a second copy.",
        "The phone whose order was refused drops its own order, takes the office's order, and shows an alert that the purchase order was raised on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's order that lands after another phone's post: the office keeps one order each time."
      ]
    },
    {
      id: "tb647",
      date: "Dec 15",
      title: "The roofing quote is locked at the office",
      summary: "An estimate carries one quote. Two phones that turned the same estimate into a quote could keep two quote rows when the quote numbers differed, so the office showed the estimate twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A quote whose estimate the office already holds a quote for under another id is refused, and the save answers with the quote the office kept. Saving the quote the office already holds under the same id is a change to that quote, not a second copy.",
        "The phone whose quote was refused drops its own quote, takes the office's quote, points the estimate at the office's quote, and shows an alert that the quote was sent on another phone. A draft work order it started for its own quote goes with it.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's quote that lands after another phone's post: the office keeps one quote each time."
      ]
    },
    {
      id: "tb646",
      date: "Dec 15",
      title: "The pay run is locked at the office",
      summary: "A pay run pays the people on one pay period. Two phones that worked out and saved the same period gave the run its own id, so the office kept both rows and counted the wages twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A live pay run whose pay period the office already holds under another id is refused, and the save answers with the run the office kept. Saving the run the office already holds under the same id is a correction of that run, not a second copy.",
        "A voided run is not a pay run any more: it holds no period, and voiding a run frees its period for a new run. A run with no period is not locked.",
        "The phone whose run was refused drops its own run, takes the office's run, and shows an alert that the pay run was saved on another phone. A refused correction puts the office's copy of that run back.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's pay run that lands after another phone's post: the office keeps one run each time and counts the wages once."
      ]
    },
    {
      id: "tb645",
      date: "Dec 15",
      title: "The invoice post is locked at the office",
      summary: "A job carries one invoice, and each progress claim of a job one claim. Two phones that raised the same invoice could both be kept when the invoices carried different ids, and the office ledger then counted the job's revenue twice. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new invoice for a job the office already has an invoice for is refused, and the save answers with the invoice the office kept. Saving the invoice the office already holds under the same id is a change to that invoice, not a second copy.",
        "A progress claim carries its claim number in its name, so claim one and claim two of one job both stand, and two phones raising the same claim keep one.",
        "The phone whose invoice was refused drops its own invoice and the document it filed for it, takes the office's invoice, closes the invoice box if it was open, and shows an alert that the invoice was raised on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment and a real browser's invoice that lands after another phone's post: the office keeps one invoice each time and counts the job's revenue once."
      ]
    },
    {
      id: "tb644",
      date: "Dec 14",
      title: "The statement post is locked at the office",
      summary: "The duplicate check a phone made before posting asked the office, but it was not a lock: two phones that asked in the same moment both heard the line was new, and the office could keep two entries for one bank line. The office now takes the lock inside the save that writes its own record.",
      points: [
        "A new statement entry whose line name the office already holds is not written, and the save answers with the lines it refused and the entry it kept.",
        "A statement line another phone saved while this save was on its way is put back, so no save can wipe a line another phone just posted.",
        "The phone whose copy was refused drops it, keeps the office's entry, and shows an alert that the line was posted on another phone.",
        "A new test sends a second phone's late save, two saves at the same moment, and a real browser's save that lands after another phone's post: the office keeps one line each time, and the losing phone is told."
      ]
    },
    {
      id: "tb643",
      date: "Dec 14",
      title: "The statement duplicate check comes from the office",
      summary: "The duplicate check read the hashes this phone had saved in its own copy of the books. A line another phone had posted was new here, so a second phone could post the same line again and the office held two entries for one bank line. The office names every statement line it holds from the journal it keeps, and every phone asks that list before it posts.",
      points: [
        "The office names each statement line by the day, the amount with its sign and the first 40 characters of the words, which is the same name a phone gives a line.",
        "An entry saved before this build is named from its own date, cash and memo, so the list carries the lines posted last month too, and the hashes a phone saved beside them are named as well.",
        "A phone marks a line imported before when the office's list holds that name, even when this phone has never saved the line itself.",
        "Posting asks the office again, just before the lines go in, and leaves out a line another phone posted a minute ago. The message says how many lines the office already held.",
        "A posted line now carries its name with the entry, so the office can name it without guessing at the words.",
        "A new test posts a $500 line on one phone, then imports the same statement on a second fresh phone: the second phone shows both lines as imported before, posts nothing, and the office still holds one $500 line and one $250 line."
      ]
    },
    {
      id: "tb642",
      date: "Dec 14",
      title: "The manual reversals and the saved statement keys come from the office",
      summary: "These were the last two pieces of ledger work a phone did alone. A manual entry was posted by the office but its reversal was not: the office read only the keys that start \"manual:\", and a reversal is saved as \"manual-rev:\", so it stayed on the phone that typed it and the cash flow grew a line for cash the office did not post. The office now posts both, and names every statement key it holds.",
      points: [
        "The office posts each reversal from the journal it holds: the reversed lines on the day the reversal was posted, as its own cash source, so the cash flow and the GST position carry it.",
        "A device leaves its own copy of a manual entry or a reversal out only when the office holds that exact key, so an entry the office has not saved yet still counts once.",
        "The saved statement feed keys and the typed bank keys were already the office's after tb640; the office now names them too, and the trial balance, the profit and loss and the balance sheet say so instead of saying the bank feed follows this device.",
        "The cash flow workpaper prints the reversal as its own line, so no gap line is needed to make the closing cash agree to the bank.",
        "A new test puts a $1,000 tools entry, its reversal, a $500 statement line and a $200 typed bank line in an office, and checks the cash flow shows $1,000.00 of reversals, $500.00 of statement feed, -$1,200.00 of typed entries, $9,700.00 of opening cash and $10,000.00 of closing cash, with no gap line, and the profit and loss shows $300.00 of net income with the tools account gone."
      ]
    },
    {
      id: "tb641",
      date: "Dec 14",
      title: "The cash forecast comes from the office",
      summary: "The thirteen-week forecast was built on each phone when the accounting screen opened, from the page of invoices and jobs that phone had read. A new phone that had read 100 of 300 invoices showed a page of the next thirteen weeks. The office works it out from every record it holds now.",
      points: [
        "Money in follows each invoice's due date from every bill the office holds, with the statutory 10% holdback shown when its lien period closes, not when the bill falls due.",
        "Money out follows the balances the office ledger already carries: the materials payable, the crew contracts still owed and the sales commission, plus the GST remittance of the period, the monthly bills on their billing day and each loan's next payments.",
        "Cash today is the money in the bank the office holds, and every week after it is added up on the office, so a phone that has read one page shows the same thirteen weeks.",
        "The card says where the forecast came from, so a device working it out on its own page no longer looks like the whole office.",
        "A new test puts 300 invoices of $10,000 and a crew contract of $4,000 on each job in an office, and checks the forecast shows $2,000,000.00 of cash today, $3,150,000.00 in over thirteen weeks, $992,250.00 out to suppliers, $1,200,000.00 out to crews, $240,000.00 out to the sales desk and a lowest balance of $817,750.00, while the device holds 100 of the invoices."
      ]
    },
    {
      id: "tb640",
      date: "Dec 14",
      title: "The cash flow and the GST position come from the office",
      summary: "Both papers added up the journal on this device, so a new phone that had read 100 of 1,200 invoices showed a page of the money and a page of the tax. The office posts every cash kind it holds and adds both papers up from its own ledger now.",
      points: [
        "The office posts the supplier payments, the sales desk commissions and expenses, the money paid back to a partner, the customer credit notes, the lines of a bank statement and the opening cash line, exactly as the ledger wrote them.",
        "The cash flow adds every line up by source from the same ledger the trial balance reads: receipts, payouts, bills, trips, the tax account, loans, assets, the statement feed and the opening line.",
        "The opening cash line is the money in the bank less every cash movement the office explains, so the closing cash on the sheet is the bank balance, not a page's figure.",
        "The GST position adds the tax collected and the credits claimed up by month from the same ledger, so it carries the tax on invoices, materials, bills, trips and expenses, and takes off what has been remitted.",
        "Neither paper reads this device's journal any more. A line named \"Cash the office does not post yet\" would show if a cash entry ever sat outside the office's ledger; it should read zero.",
        "A new test puts 1,200 invoices, a bill, a trip, an overhead bill, a supplier payment, a statement feed, a sales desk, a receipt paid back, a credit note and a remittance in an office, and checks the cash flow shows $6,300,000.00 of receipts, $4,321,000.00 of payouts and $2,076,375.00 of closing cash, and the GST position shows $598,995.00 collected, $189,010.00 of credits and $409,985.00 owing, while the device holds 100 of the invoices."
      ]
    },
    {
      id: "tb639",
      date: "Dec 14",
      title: "The opening assets and their depreciation come from the office",
      summary: "The opening balances, the assets bought since and every month's depreciation were built on a phone, when its own accounting screens were opened, out of the owned list that phone held. A fresh office showed nothing in those accounts. The office posts them from the owned list it holds now.",
      points: [
        "The asset side of the opening entry is posted at cost from the office's owned list: land to 1400, buildings to 1450 and trucks and equipment to 1500, against the owner's equity that paid for it.",
        "An asset bought after the books were opened is posted as its own purchase, out of the bank.",
        "Every month from the bought month to this one posts depreciation to 6350, against 1490 for a building and 1590 for a truck or a tool. A truck is written off over seven years, a tool over five and a building over twenty-five. Land never depreciates.",
        "The copies a device built are dropped, so no asset is counted twice. The opening cash line still follows the device, because that plug has to see the entries the device still keeps.",
        "The profit and loss reads the same depreciation from the office's books, so the net income and the sheet's earnings agree.",
        "A new test puts $400,000 of land, a $600,000 building, an $84,000 truck and $60,000 of tools in an office with no bills, and checks the sheet shows $1,144,000 of property at cost, $48,000 written off, $1,096,000 of assets and a loss of $48,000, tied, with the device holding no property entries of its own."
      ]
    },
    {
      id: "tb638",
      date: "Dec 14",
      title: "The balance sheet comes from the office",
      summary: "The sheet added up the journal on this device: the bills, the jobs and the rest that page had read. A fresh phone showed a sheet out of step with the trial balance. It now reads the same office book as the trial balance.",
      points: [
        "Every account on the sheet is the office's own figure, over every bill, job, pay run, expense, trip, closed month, loan, bank line, GST period and manual entry it holds.",
        "The current year earnings are that same book's revenue less its costs, so the assets, the liabilities and the equity always tie to the cent.",
        "The opening balances, the assets and their depreciation, the typed and imported bank feed, the sales payments and expenses, the supplier payouts, the partner receipt paybacks and the customer credit notes still follow this device.",
        "A new test puts 300 bills in an office and checks the sheet shows $1,575,000.00 of assets, $1,312,500.00 of cash, $262,500.00 of receivables, $75,000.00 of GST owing and $1,500,000.00 of earnings, while the device holds 100 of the bills."
      ]
    },
    {
      id: "tb637",
      date: "Dec 14",
      title: "The loans, bank lines, GST remittances and manual entries in the trial balance come from the office",
      summary: "These were the last entries the ledger built on a phone, when its own accounting screens were opened. A fresh office showed nothing in those accounts, and a phone that had read a page showed only part of them. The office posts all four kinds from its own records now.",
      points: [
        "For every loan the office holds, it posts the advance, each payment with its interest and the payoff, on the day each falls due.",
        "For every line of bank activity, it posts the money in or out to the account that line belongs to, with the tax on a subscription or a bid fee split out and a charge paid from partner funds owed to the partner.",
        "For every GST period the owner has remitted, it posts the transfer to the tax account and the remittance that clears the tax collected and the credits claimed.",
        "For every manual journal entry the owner typed, it posts the same lines with the same amounts.",
        "The profit and loss reads the same figures, so a bank line or a manual entry that lands on a revenue or a cost account agrees with the trial balance.",
        "The opening balances, the assets and their depreciation, the typed and imported bank feed, the sales payments and expenses, the supplier payouts, the partner receipt paybacks and the customer credit notes still follow this device.",
        "A new test puts a loan with two payments, three bank lines, one GST remittance and one manual entry in an office and checks the trial balance shows $15,000.00 in and $2,370.00 out of the bank, $191.00 of loan interest, $120.00 of customer refunds, $100.00 of subscription revenue and $800.00 of tools, with the debits and the credits both $18,675.00."
      ]
    },
    {
      id: "tb636",
      date: "Dec 13",
      title: "The expenses, trips and overhead in the trial balance come from the office",
      summary: "The ledger built these entries itself when a phone opened its own accounting screens, so a fresh office showed nothing in those accounts. The office posts them from every expense, trip and closed month it holds now.",
      points: [
        "For every expense the office holds, it posts the amount to the account of its category, the tax on it as an input tax credit, and the money out of the bank or owed to the partner or associate who paid.",
        "For every trip, it writes off the fuel, lodging and half the meals to 6400, the rest of the GST to 6900, claims the credit on the tax and takes the money out of the bank.",
        "For every month the owner has closed, it posts that month's overhead bills by their own account with the tax on them, the owner salary to 6010 and the 11% income tax set-aside to 6910, 2220 and the tax account.",
        "The profit and loss and the 11% income tax set-aside read the same figures, so the trial balance and the net income agree.",
        "A new test puts 60 expenses, 20 trips and one closed month in an office and checks the trial balance shows $12,100.00 of expenses and hosting, $2,400.00 of trips, $420.00 not deductible and $17,195.00 out of the bank, with the debits and the credits both $18,195.00, while a fresh device holds none of these entries."
      ]
    },
    {
      id: "tb635",
      date: "Dec 13",
      title: "The payroll and the income tax in the trial balance come from the office",
      summary: "The ledger never posted a pay run, so the trial balance left out every wage. Payroll is read a page at a time, so a phone could not add the runs up either. The office posts every live pay run it holds now.",
      points: [
        "For every live pay run the office holds, it posts the gross pay to 6020 Wages & salaries and the employer's own CPP and EI to 6030 Employer CPP & EI.",
        "It posts the income tax held back to 2210 Income tax withheld \u2014 CRA, the CPP to 2230 CPP payable \u2014 CRA, the EI to 2240 EI payable \u2014 CRA, and the net pay that left the bank to 1000 Cash.",
        "A voided run stays on file and pays nothing, so it is left out of the ledger and counted, exactly as the T4s and the PD7A leave it out.",
        "The wages and the employer's CPP and EI are in the books too, so the profit and loss, the net income and the 11% income tax set-aside see the payroll the trial balance shows.",
        "A new test puts 300 live pay runs and 3 voided ones in an office and checks the trial balance shows $900,000.00 of wages, $66,000.00 of employer CPP and EI, $120,000.00 of income tax held back, $90,000.00 of CPP, $36,000.00 of EI and $720,000.00 of net pay, with the debits and the credits both $966,000.00, while the device holds less than a page of the runs."
      ]
    },
    {
      id: "tb634",
      date: "Dec 13",
      title: "The job costs in the trial balance come from the office",
      summary: "The materials bill, the crew contract, the crew payout, the holdback and the sales commission were added up from the jobs and bills this device had read. A new phone showed a fraction of what the book costs. The office posts those lines from every job and every invoice it holds now.",
      points: [
        "For every bill the office holds, it posts the sales commission: 8% of the trade revenue.",
        "For every job that carries a bill, it posts the materials bill with the 5% waste and the tax on it, and the crew's contract.",
        "For every job that was paid, it posts the crew payout on the day it was paid, the holdback kept back, and the holdback when it was released.",
        "A roofing job with no measured quantity takes its quantities from a takeoff that runs on this device. The office names those jobs, that job's cost stays on the device, and the trial balance says how many there are.",
        "A new test puts 300 bills and 300 paid jobs in an office and checks the trial balance shows $161,910.00 of materials, $900,000.00 of crew contracts, $900,000.00 paid to crews, the $90,000.00 of holdback and $113,493.00 of commission from a page of 100 bills, and names 10 jobs with no measured materials when 10 are added."
      ]
    },
    {
      id: "tb633",
      date: "Dec 13",
      title: "The invoice side of the trial balance comes from the office",
      summary: "The trial balance added up the ledger on this device, and that ledger was built from the page of bills the phone had read. A new phone showed a fraction of the receivables, the revenue and the GST. The office posts the invoice side of the ledger from every bill it holds now.",
      points: [
        "For every invoice the office holds, it posts the bill to receivables, the trade revenue to its own account, the procurement fee and the office fee, the GST charged, the customer's deposit and payment, and the escrow movements.",
        "The trial balance takes that part of each account from the office and keeps the rest of the account from the entries on this device, which are built from records that are never read a page at a time.",
        "The trial balance card says that the invoice side is the office's, and that payroll, expenses, trips, loans, bank lines and crew payouts still follow this device until the next stages move them.",
        "A new test puts 300 bills, 300 jobs and 50 escrows in an office and checks the trial balance shows $1,575,000.00 of receivables, $1,312,500.00 paid, $1,418,670.00 of revenue, the fees and the GST from a page of 100 bills."
      ]
    },
    {
      id: "tb632",
      date: "Dec 13",
      title: "The cards in jobs at risk come from the office",
      summary: "The jobs at risk count came from the office, but the six cards under it were still the jobs this device had read. A phone that had read only healthy jobs showed 80 to look at with nothing under it. The office lists the jobs now.",
      points: [
        "The office lists every job that trips one of the three rules, with the job's address, customer and its flags, the jobs with the most flags first.",
        "The six cards on the dashboard are the first six the office names, so a device that has read a page still shows the jobs that need a look most.",
        "The card's small line says the office lists the jobs and the orders of the list.",
        "Only the office gets the job cards: a crew member, a sales associate or a partner who reads the same office gets the count with an empty list, because the cards name customers and job addresses.",
        "A new test puts 400 jobs in an office and checks the card says 80 to look at and lists the worst job, JOB-0131 at 131 Grove Meadow with two flags, while the device holds 100 healthy jobs."
      ]
    },
    {
      id: "tb631",
      date: "Dec 13",
      title: "The jobs at risk count comes from the office",
      summary: "The jobs at risk card on the owner dashboard counted the jobs on the page this device had read, so a new phone said 100 jobs needed a look when 300 did, and the screen said nothing about it. The office counts every open job now.",
      points: [
        "The office applies the card's own three rules to every open job: no partner after 3 days, the payout open after 21 days, or an unpaid invoice older than 30 days.",
        "The card's badge, and its \"Nothing stuck\" answer, read the office's count, so a device that has read a page still shows the whole book.",
        "The job cards under the badge are still the ones this device has read, and a small line in the card says so.",
        "The office reads no job or invoice twice for it: it uses the jobs and invoices it already read for the other money figures.",
        "A new test puts 400 jobs in an office and checks the card says 300 to look at while the device holds 100 of the jobs."
      ]
    },
    {
      id: "tb630",
      date: "Dec 13",
      title: "Partner bids, wins and win rate come from the office",
      summary: "The partner response table on the owner dashboard counted the bids on the jobs this device had read, so a new phone showed a fraction of every partner's bids and a win rate that looked better than it is, and nothing on the screen said so. The office counts every bid and every win over every job it holds now.",
      points: [
        "The office counts, for each partner, every bid they placed and every job they won, over every job in the book, and gives the partner's name and city from its own partner list.",
        "The table's bids, wins and win rate come from the office, and so does the partner count in the card header.",
        "A partner who has never bid still has a row, with no bids, because that partner needs a call.",
        "The office reads no job twice for it: it uses the jobs it already read for the other job figures, and the partner list it already read for the partner counts.",
        "A new test puts 300 jobs and five partners in an office and checks the dashboard shows 300 bids and 150 wins for the first partner (50%), 150 and 150 for the second (100%), and a partner with no bids, while the device holds 100 of the 300 jobs."
      ]
    },
    {
      id: "tb629",
      date: "Dec 13",
      title: "Fees by month come from the office",
      summary: "The procurement fees card and the fees by month table on the owner dashboard added up the invoices on this device, so a new phone that had read one month showed that month as the whole year, and nothing on the screen said so. The office adds up the fees it holds now.",
      points: [
        "The office adds up the materials procurement fee and the flat office fee on every invoice, by invoice month: the money billed, the jobs behind it, the fee still owed and the fee collected.",
        "It also adds up the fee collected on the day each bill was paid, else on its invoice date, so the year's figure covers every paid invoice.",
        "The procurement fees card takes the money collected this month, the money billed, the money still to collect and the year's collected fee from the office, and the fees by month table takes every row from it.",
        "The office's own month names the card, so the card and the table always talk about the same month.",
        "A new test puts 1,500 invoices across 2026 in an office and checks the dashboard shows $8,000 collected in December, $12,000 billed on 300 jobs, $4,000 to collect, $30,000 collected this year and $70,000 raised across the year from a page of 100 invoices."
      ]
    },
    {
      id: "tb628",
      date: "Dec 13",
      title: "Quotes, profit and the trade table come from the office",
      summary: "The owner dashboard added up the quotes and the settled jobs on this device, so a new phone that had read a page showed a fraction of the profit, a wrong conversion rate and a short trade table, and nothing on the screen said so. The office counts every quote and adds up every settled job now.",
      points: [
        "The office counts the quotes that reached a customer, how many were signed, the days each signature took and the money on the quotes still out. The conversion, the average time to accept and the quotes with customers come from those figures.",
        "The office adds up every settled job: the revenue on its invoice, what the crew was paid and the profit on file, for the whole company and for each trade.",
        "The settled job profit, its job count and the margin by trade table take those figures, so a device that has read a page still shows the whole company.",
        "The trade table says the office adds these figures up over every settled job it holds.",
        "A new test puts 200 settled jobs and 1,200 quotes in an office and checks the dashboard shows $84,000 of profit at 16%, $75,600 with customers and 480 of 1,200 quotes accepted, while the device holds a page."
      ]
    },
    {
      id: "tb627",
      date: "Dec 13",
      title: "Cash in and cash out come from the office",
      summary: "The cash flow added up the journal entries on this device, so a new phone that had read 100 of 1,200 invoices showed a fraction of the money that came in and went out, and nothing on the sheet said so. The office adds up what every customer paid and what every crew was paid now.",
      points: [
        "The office adds up the money each customer has paid: the deposit on signing and the balance once the bill is paid, on the day it arrived.",
        "The office adds up the money each crew was paid: the cash handed over, less any holdback kept, and the holdback released later.",
        "The cash flow workpaper (W5) takes those two lines from the office, so a device that has read only a page of invoices still shows the whole picture.",
        "Every other cash line stays as the ledger on this device has it, and a line of its own shows the money on the pages this device has not read, so the closing cash still equals account 1000.",
        "A new test puts 1,200 invoices with 1,200 paid jobs in an office and checks the sheet shows $3,150,000 of receipts, $4,320,000 of payouts and $250,000 of closing cash from a page of 100 invoices."
      ]
    },
    {
      id: "tb626",
      date: "Dec 12",
      title: "GST collected, credits and the amount owing come from the office",
      summary: "The GST position added up the journal entries on this device, so a new phone showed a fraction of the tax collected and the credits, and nothing said so. The office adds up the tax on every invoice and every job it holds now.",
      points: [
        "The office adds up 5% of every invoice's money before GST, and 5% of the materials every job buys with the waste allowance, by month and for the whole book.",
        "The GST position card, the GST owing figure on the books and the GST & tax tab take the collected tax, the input tax credits and the net owing from the office.",
        "The GST return workpaper (W8) uses the office's two-month figures, so a device that has read only a page of invoices still shows the whole return.",
        "The trial balance still follows the entries on this device, and its note says the GST accounts there can be lower than the return.",
        "A new test puts 1,200 invoices and 1,200 jobs in an office and checks the screens show $600,000 collected, $189,000 of credits and $411,000 owing from a page of 100 invoices."
      ]
    },
    {
      id: "tb625",
      date: "Dec 12",
      title: "Revenue, net income and gross margin come from the office",
      summary: "The profit and loss added up the invoices and jobs on this device, so a new phone showed a fraction of the revenue, the net income and the gross margin, and nothing said so. The office adds up the books it holds now.",
      points: [
        "The office adds up revenue, materials, crew labour and the sales commission over every invoice and job it holds: the invoice amount before GST, split into the trade, the procurement fee and the office fee; the job's materials with the 5% waste; what the crew is paid; and 8% of the trade revenue.",
        "The accounting portal and the profit and loss tab take the revenue, the gross margin and the net income from the office, so they are the whole office and not the page this device has read.",
        "Owner's morning takes the revenue this month and the net after the owner salary from the office's own month.",
        "The balance sheet still follows the entries on this device, and the profit and loss now says which figures are the office's.",
        "A new test puts 1,200 invoices and 1,200 jobs in an office and checks the screens show $12,000,000 revenue, 28.5% gross and $2,460,000 net from a page of 100 invoices."
      ]
    },
    {
      id: "tb624",
      date: "Dec 12",
      title: "The receivables age bands come from the office",
      summary: "The age bands added up the page of invoices this device held, so a new phone showed a fraction of each band and nothing said so. The office adds up the money still owed in each band now.",
      points: [
        "The owner dashboard, the accounting portal and the aged receivables paper show the money still owed in four bands from the office: 0 to 30 days, 31 to 60 days, 61 to 90 days and over 90 days.",
        "Owner's morning shows its three bands, and the money older than 30 days, from the office too.",
        "Each band is the money still owed after part payments, so the bands add up to the outstanding figure on the same screen.",
        "The books count an invoice by its own stated total, so an invoice with a total and no amount is no longer left out of receivables.",
        "A new test puts 1,500 invoices across four age bands in an office and checks the screens show the true bands from a page of 100 invoices."
      ]
    },
    {
      id: "tb623",
      date: "Dec 12",
      title: "The owner, books, insights and partner totals come from the office",
      summary: "Four screens added up the page of records this device held, so a new phone showed a fraction of the owed money and the partners, and nothing said so. The office adds them up now.",
      points: [
        "The owner dashboard and insights now show the outstanding money, the unpaid bill count and the receivables aging from the office, not from a page.",
        "The accounting portal shows the receivables, the open bill count and the invoices issued from the office.",
        "The partners screen shows the main and listed partner counts from the office; the outside partner count was already whole.",
        "The office also adds up the money more than 30 days old, which the owner's morning screen uses.",
        "A new test puts 1,200 invoices and 300 partners in an office, signs in on a fresh browser, and checks all four screens show the true totals from 100 invoices on the device."
      ]
    },
    {
      id: "tb622",
      date: "Dec 12",
      title: "The overdue money is exact on a new device",
      summary: "The overdue count and the overdue money came from the page this device held, so on a big office they showed a fraction and no note said so. The office adds both up over every invoice now.",
      points: [
        "Money received, outstanding, the deposits due, the overdue money, the overdue count and the overdue open count are all added up by the office over every invoice it holds.",
        "The Money screen takes the Overdue figure and the money under it, and the open bill count, from the office, so they are right on a phone that has read only one page.",
        "A new test puts 1,500 invoices in an office, 700 of them past their date, and checks the Money screen shows 700 overdue and $944,650 from a page of 100 invoices."
      ]
    },
    {
      id: "tb621",
      date: "Dec 12",
      title: "T4s and the PD7A come from the office's own pay runs",
      summary: "A phone reads payroll a page at a time, so a T4 or a PD7A worked out from the runs on the phone was short. The office now works the papers out from every pay run it holds.",
      points: [
        "The T4 slips and the summary now cover every pay run in the year, not the page this device has read. The same rule covers the PD7A remittance, the year's register, the accountant's pack and the year-end checklist.",
        "A draft run and a correction still come from the phone, because that is the work in hand.",
        "A new test puts 140 pay runs in an office, asks for the T4s and the PD7A from a phone that holds 100 of them, and checks the papers cover all 140."
      ]
    },
    {
      id: "tb620",
      date: "Dec 12",
      title: "The office adds up the jobs and the payroll",
      summary: "Jobs and payroll are read a page at a time, so their screens counted only the page this device held. The office now adds up every job, every person and every saved pay run itself.",
      points: [
        "Jobs in progress shows the true won, in progress and completed counts from a page. A partner still sees only their own jobs, never the office totals.",
        "Payroll shows the true number on the payroll, and the saved pay runs card shows the true count of live and voided runs.",
        "The sums cover the whole office: job value, gross and net pay, CPP, EI and tax held back.",
        "A new test puts 300 jobs, 400 people and 43 pay runs in an office, checks the office's figures are the true ones, and checks the two screens show them from a page of 100 jobs."
      ]
    },
    {
      id: "tb619",
      date: "Dec 12",
      title: "The office adds up the money",
      summary: "The money figures came from the page this device held, so a new phone showed about 5% of the money. The office now adds up every invoice itself and sends the figures with its first answer.",
      points: [
        "Money received, money outstanding, the deposits due and the open pipeline are now added up by the office, over every record it holds, not by the phone from one page.",
        "The first screen is exact on a brand-new device that has read only 100 invoices, and the Read the rest note is gone because nothing is missing.",
        "The counts beside the figures (paid and unpaid invoices) come from the office too.",
        "A new test puts 1,500 invoices in an office, signs in on a fresh browser, and checks the screen shows the true $11,985,000 received and $12,000,000 outstanding from 100 invoices on the device, with no note."
      ]
    },
    {
      id: "tb618",
      date: "Dec 12",
      title: "Money figures say what they cover",
      summary: "Since the office opens one page at a time, a money screen adds up the page this device holds. For 2,000 invoices that was 95% of the money missing, and the page did not say so.",
      points: [
        "A screen that adds up money now says, above its figures, that they cover only the records this device has read, and gives the count: 100 of 1,500 records are here.",
        "A Read the rest button on that note brings every page of the lists, and the figures fill in when the last page lands.",
        "Money screens no longer read every page of every list on the way in. The person chooses, and reads the rest when they need exact figures.",
        "A new test signs in on a fresh browser against an office of 1,500 invoices, checks the note and its count, checks the figure is the page and not the office, then presses Read the rest and checks the figure is exact."
      ]
    },
    {
      id: "tb617",
      date: "Dec 12",
      title: "A sign-in opens the office one page at a time",
      summary: "A new phone signed in and read every page of every list, then sent the whole office back once. Now a sign-in opens the office the same way a reload does.",
      points: [
        "Signing in on a device with no copy of the office takes one page of each list, not every record. The customer book opens on 100 of 450 with its Load more button.",
        "The first save after a sign-in is small: it carries only the rows this device changed, not the office back to itself.",
        "A money screen still reads the rest of its lists when it is opened, so its figures are whole. It no longer does that on the way in.",
        "A new test signs in on a fresh browser against an office of 450 customers and checks the opening reads, the first save, the page in the customer book, and that a money screen opened later still reads the rest."
      ]
    },
    {
      id: "tb616",
      date: "Dec 12",
      title: "A save carries only the rows you changed",
      summary: "The office opened one page at a time, but the first save after opening read every page of the customer list, so the Load more button went away before it could be pressed.",
      points: [
        "A save now names the rows this device edited. The office writes those and leaves every other row of the list exactly as it was.",
        "A row is deleted only when an action names it: closing an account names the customer and partner rows it removes. A row that is merely missing from a page is never deleted.",
        "A list the office only opened is never read whole to be saved, so the Load more button stays and the rest of the list waits on the server.",
        "A row someone else changed first is still kept as they left it, and the person is told, exactly as before.",
        "A new test opens a customer book of 450 records in a real browser, presses Load more twice, and watches the count go 100 of 450, then 300 of 450, then the whole list with the button gone."
      ]
    },
    {
      id: "tb615",
      date: "Dec 11",
      title: "Every list opens one page at a time",
      summary: "Customers, jobs and invoices opened on their first page since tb612. The other twelve lists still came whole, so a big payroll or a long inbox was read in full before the first screen.",
      points: [
        "Payroll runs and people, the messenger, alerts, quotes, estimates, partners, reviews, escrow items, orders, the document room and the trail all open on their first page now.",
        "Fifteen lists share the first answer, so each one gets 100 records. The count beside Load more says how much of the list is here and how much is on the server.",
        "Payroll, Partner cards, the messenger and the Quote portal carry a Load more button while more records are on the server.",
        "The partner record and the partner cards, payroll, Today and the office inbox read the rest of their lists when they are opened, so the numbers on those screens stay whole.",
        "The office record now keeps the count of every list, not only five, so the button has a number to show.",
        "No list is read in full to open a screen anymore, on an office of any size."
      ]
    },
    {
      id: "tb614",
      date: "Dec 11",
      title: "Every list lives in the office database",
      summary: "Customers, jobs and invoices moved first. The rest of the lists now live there too, so a save no longer spends the bucket's daily line.",
      points: [
        "Documents, escrow items, purchase orders, payroll, the messenger, alerts, quotes, estimates, partners and reviews are rows in the database now.",
        "The file bucket keeps what is not a record: the files, the photos, the sign-ins, the copy of the office and the old trail file.",
        "A row already in the bucket is copied once, the first time its list is used, and never overwrites a row written in the meantime.",
        "A save writes the database once for each record it changes and the bucket no times, so the day's 5,000 bucket calls no longer limit the office.",
        "The database allows 20,000 row writes a day, four times the bucket's line.",
        "A site with no database still works from the bucket exactly as before."
      ]
    },
    {
      id: "tb613",
      date: "Dec 11",
      title: "The audit trail and the document room are searchable",
      summary: "Both lists lived in the file bucket, so finding a line or a document meant reading the list. They live in the database now, and the database looks for the word.",
      points: [
        "The audit trail and the document room are rows in the database, copied from the bucket once, with nothing lost.",
        "A search on the trail asks the database for the lines that hold the word, not for every line. A busy trail answers its newest five hundred matches and says so.",
        "The trail keeps its order, its two-year rule and its hidden lines: a sales person still cannot search their way to a partner's pay.",
        "The search box now finds documents as well as customers, jobs and invoices, and a sales person never sees a payout paper.",
        "The trail is what grows fastest, so this is the list that spent the most of the bucket's day. It spends none of it now."
      ]
    },
    {
      id: "tb612",
      date: "Dec 11",
      title: "The office opens one page at a time",
      summary: "Opening the office read every customer, job and invoice in the background, a page after a page. It reads one page of each now.",
      points: [
        "The office opens on the first page of each big list: 200 customers of 250, for example, and the rest stays on the server.",
        "The customer book, Jobs in progress and Money show a Load more button while more records are on the server, with the count so far.",
        "A screen that adds up money asks for the rest of the lists when it is opened, so its figures are whole.",
        "Nothing is left for a save to guess: a list this device holds only a page of is named to the server, and the rows it never read are left alone.",
        "The office answers its first screen sooner on a big year of records."
      ]
    },
    {
      id: "tb611",
      date: "Dec 11",
      title: "Search finds a record without reading the whole list",
      summary: "The office searched customers, jobs and invoices by reading them, so a search cost a whole list. The database can look for the word itself.",
      points: [
        "The search box now asks the office as well as the phone. A customer, a job or an invoice that this device has never read still comes up.",
        "The database looks for the word, so a search reads only the records that match: two reads for a page, whatever the size of the list.",
        "Reading 300 customers to find one name cost 300 reads before. It costs two now, and the file bucket is not touched.",
        "The matches come a page at a time with a count, so a big office answers as fast as a small one.",
        "A % or a _ that a person types is a plain character, never a wildcard: 15% finds the row that says 15%, not every row.",
        "The search is for the office only. A partner and a crew login are not offered it, and the office still refuses to page the records for anyone not signed in."
      ]
    },
    {
      id: "tb610",
      date: "Dec 11",
      title: "Customers, jobs and invoices live in the office database",
      summary: "The file bucket counts every write and every listing against the host's 5,000-a-day line, and that line paused the office. The site has had a database since it was made and did not use it.",
      points: [
        "Customers, jobs and invoices are now rows in the office database. The rest of the office stays in the file bucket for now and works as it did.",
        "A changed customer writes the database once and the file bucket no times. It wrote the bucket once before, out of the day's 5,000.",
        "The database allows 20,000 row writes a day instead of 5,000, and answers a whole list with one read instead of a listing and a read for each row.",
        "The rows already in the bucket are copied the first time a list is used, and the copy is recorded so it happens once. A copy that stops half way runs again next time; nothing is lost.",
        "The copy never overwrites a row written in the meantime, so two people working at the same moment cannot lose each other's work.",
        "A site with no database, and the lists that have not moved, still use the bucket exactly as before."
      ]
    },
    {
      id: "tb609",
      date: "Dec 11",
      title: "A save leaves nothing behind for the meter",
      summary: "A save carried its counts in the office record it writes, but the record write itself was counted again, so the page view after the save wrote the meter file to place one count.",
      points: [
        "The save now counts its own record write in the counts it carries, and the storage is told not to count that write a second time.",
        "A one-record save writes the storage twice: the record and the office record. It no longer costs a third write on the next page view.",
        "Three page views after a save now write the meter no times. They wrote it once before.",
        "The counts are not lost: the record the save writes holds both writes and the request.",
        "A save that has to be built again on a newer record leaves its one count waiting, so the meter is written once and nothing is lost."
      ]
    },
    {
      id: "tb608",
      date: "Dec 11",
      title: "The public status page costs the storage nothing",
      summary: "The status page listed the folder of backup copies on every visit, so a watch that checks it every minute spent the day's storage calls on a page that only reads.",
      points: [
        "The office now records when its newest copy was taken and how many it keeps, in the record a save already writes.",
        "The status page and the monitor read that note instead of listing the copy folder.",
        "Five visits to the public page cost no storage write, listing or delete. They cost ten storage calls before.",
        "An office saved before this build has no note yet: it is listed once, and the next copy writes the note.",
        "A watch that reads the page every minute used to spend about 2,880 of the day's 5,000 calls. Now it spends none."
      ]
    },
    {
      id: "tb607",
      date: "Dec 11",
      title: "Opening the office costs the meter less",
      summary: "Every request wrote the day's counts file, so opening the office wrote the storage once for each request the page made, even when the page only read.",
      points: [
        "A page view that only reads the office now waits in memory. Twenty page views gather before one write carries them all.",
        "A write, a listing or a delete still writes its counts at the end of the request that made it, so the storage figures are current and the day's limit is checked where it matters.",
        "Reading the Usage screen writes what is waiting first, so the figure is never behind the person looking at it.",
        "The Usage screen says the price: a copy of the app that stops can lose the page views it was holding, nineteen at most. The storage figure cannot be wrong.",
        "On the free plan, twenty page views used to spend twenty of the day's 5,000 storage calls. Now they spend one."
      ]
    },
    {
      id: "tb606",
      date: "Dec 11",
      title: "A save writes the storage one time less",
      summary: "The office wrote its whole record twice on every save: once for the save and once for the automatic seal. The seal now rides in the save's own write.",
      points: [
        "A save that changes one record now writes the storage twice: one for the record and one for the office record. It used to write three times. A picture still costs its own write.",
        "The seal is cut from the lines the save has just written, not read back from the storage afterwards.",
        "The seal and the save carry the same moment, so nothing can slip between them.",
        "A save that changes nothing still writes nothing, and a seal a person froze is still left where it is.",
        "The host counts every write against the day's allowance, so a busy day has one third more room before the site can be paused."
      ]
    },
    {
      id: "tb605",
      date: "Dec 11",
      title: "The audit screen names the office's newest line",
      summary: "The Last reference figure used to name the newest line this phone had read, which could be an old line when the phone had read only a page.",
      points: [
        "The office answers with the newest line it holds, taken in the order the chain reads.",
        "The Last reference figure and the \"just now\" line under it read the office's line, not the phone's page.",
        "The trail screen asks the office again each time it opens, so a line written since the last look shows.",
        "A phone that has read one line no longer names that one line as the office's newest."
      ]
    },
    {
      id: "tb604",
      date: "Dec 11",
      title: "The audit screen says what the office holds today",
      summary: "The Today figure on the Audit trail counted the lines this phone had read today, so a phone that had read one page said almost nothing happened.",
      points: [
        "The office answers with how many lines it holds from today, in the office's own time zone.",
        "The Today figure reads that number, not the page the phone has read.",
        "On a wide screen the small line under the figure says how many this phone has read when that is fewer. On a phone the records list head says the same, \"Showing 1 of 8\".",
        "A phone that has just signed in no longer makes a busy day look quiet."
      ]
    },
    {
      id: "tb603",
      date: "Dec 11",
      title: "The audit screen says what the office holds",
      summary: "The figure at the top of the Audit trail used to count the lines this phone had read. Now it counts the lines the office holds.",
      points: [
        "The office answers with the number of lines it holds when a screen asks about the seal.",
        "The figure reads that number, and the small line under it says how many lines this phone has read, when that is fewer.",
        "The records list says the same: \"Showing 1 of 6\", not \"Showing 1 of 1\".",
        "A phone that has read only part of the trail no longer looks like an office with a short trail."
      ]
    },
    {
      id: "tb602",
      date: "Dec 11",
      title: "Every save seals the trail",
      summary: "The office seals the trail again after every save, so the lines just written are watched too, and not only the first save.",
      points: [
        "The seal now has three facts: when it was last cut, how many lines it holds, and the fingerprint of the newest line. It also counts how many times the trail has been sealed.",
        "A save cannot change or remove a line the seal holds, even when the removal names it. The office puts the line back.",
        "A change made on the disk, outside the app, is named by the check. A line removed from the disk no longer matches the seal.",
        "The owner's Freeze still works, and it now stops the seal from moving: the seal stays at the time a person checked it.",
        "The audit screen says which kind of seal it is: 'The trail seals itself' for the office, 'The trail is frozen' when a person froze it.",
        "The public Status page says the record is whole, sealed on a date, and sealed again after every save."
      ]
    },
    {
      id: "tb601",
      date: "Dec 11",
      title: "The trail seals itself",
      summary: "The first save of a new office seals the trail. Nobody has to press the button, and a new office is watched from its first day.",
      points: [
        "The seal is written after the first save, and it covers every line the office holds at that moment.",
        "It is marked automatic and names the office, not a person, because no person pressed it.",
        "A later save does not replace it. The owner can still press Freeze to seal everything written since, and that seal is final.",
        "The check now also says whether the sealed line is still in the trail. A line removed from the disk is named by the chain, and the seal says the trail no longer matches.",
        "The audit screen says \"Sealed automatically on the first save\" when the seal came from the office."
      ]
    },
    {
      id: "tb600",
      date: "Dec 11",
      title: "The trail can be frozen",
      summary: "One button seals every line the office holds. A save cannot change or remove a sealed line, and the public page says so.",
      points: [
        "The seal records when it was frozen, how many lines it held, the fingerprint of the newest line and who froze it.",
        "A save cannot change a sealed line: the office puts the sealed line back. A line removed by name comes back the same way.",
        "A line written after the seal goes through, because the trail still has to grow. The seal covers what came before it.",
        "It cannot be undone. A freeze that could be unfrozen would not be worth much, and the page says that.",
        "The Monitor shows the seal, and the public Status page now has a fourth check: the record of changes is whole, and sealed once it is. That check holds no line, no name and no amount."
      ]
    },
    {
      id: "tb599",
      date: "Dec 11",
      title: "Every check in one command, with a report",
      summary: "npm run check runs the twenty-six checks that cover the office and writes files/check-report.md.",
      points: [
        "The gate covers sign-in, roles, saving, reading, the audit chain, backups, erasure, export, the status page, the monitor, the incident plan, errors, the closing screen, what's new, the phone layout and the status pages.",
        "Each check runs on its own port and its own folder, one after another, so two never fight over a file.",
        "The report gives one row per check with the seconds it took, and the first reason when one fails.",
        "The command exits 1 when any check fails, so a runner shows it red.",
        "A GitHub workflow runs every check on every push and keeps the report, so the office is checked without anyone remembering to."
      ]
    },
    {
      id: "tb598",
      date: "Dec 11",
      title: "The trail cannot lose a line by accident",
      summary: "A save from an older copy keeps the lines it never saw. A line leaves the trail only when the save names it.",
      points: [
        "Before: a phone took its copy of the trail, another device wrote a line, then the phone saved. The new line was dropped.",
        "Now: the office keeps every line it already holds that the save does not carry, so an older copy cannot remove one by leaving it out.",
        "A line is removed only when the save names it, as \"audit/<id>\" in the removal list. Removal is deliberate, and the chain check still names it.",
        "The audit chain test adds a case for it: an older copy saves, and the newer line is still in the trail and the chain still reads sound."
      ]
    },
    {
      id: "tb597",
      date: "Dec 11",
      title: "The audit trail holds every line again",
      summary: "An erasure's line is written and then listed, so the trail shows the same reference as the receipt.",
      points: [
        "The office keeps a list of the ids of its records, so a read never scans every folder. A line written outside a save was left out of that list, and the trail read did not see it.",
        "The erasure now brings the list up to date after it writes: the line it just wrote, and every row it added, are listed from then on.",
        "The erasure test checks it again: the reference on the receipt is the reference in the trail, and the trail names the erasure.",
        "No customer detail is in a trail line: the reference, the time, who did it and the counts, nothing else."
      ]
    },
    {
      id: "tb596",
      date: "Dec 11",
      title: "The incident plan, on a page",
      summary: "Who checks, who writes to the customer, when the public page says a fault is being fixed, and the one promise the office makes.",
      points: [
        "The promise is one line, set by the owner, and it shows on the public Status page: for example, we answer within one hour on a working day.",
        "Who does what is written down: who checks, who sets the public line, who writes to the customer, who fixes, who writes what happened.",
        "The fault line goes up when two checks fail in a row, or when a person cannot get in and the office confirms it. It comes down when the checks read fine again.",
        "Six steps in order: notice, say it in public, write to the people affected, fix it, say it is fixed, write what happened within two working days.",
        "The page also says what the plan cannot do: it is not a 24-hour promise, it does not call anyone, and it never promises a fix time."
      ]
    },
    {
      id: "tb595",
      date: "Dec 11",
      title: "The office closes on the copper mark",
      summary: "Signing out plays four seconds of almost black with the TS logo, and a copper glow that dims to nothing.",
      points: [
        "The screen is the brand, not a spinner: the copper TS mark on near black, with a pool of copper light behind it.",
        "The glow starts bright and fades out over the four seconds, and the mark fades with it, so the last frame is black.",
        "The sign-out work waits behind the screen, so nothing is lost while it plays.",
        "A browser cannot hold a tab open for four seconds when the window is closed. The screen plays when the office is closed from inside the app, which is the moment the app controls.",
        "The style is written into the page itself, so it paints at once, like the opening splash."
      ]
    },
    {
      id: "tb594",
      date: "Dec 11",
      title: "A public status page",
      summary: "Status answers without a password: three checks in plain words, and one line from the owner when something is being fixed.",
      points: [
        "A customer who cannot get in can read it before they call. It says All good, A fault is being fixed, or Worth a look.",
        "The three checks are the office answers, records are being saved, and a copy is kept. Nothing else is on the page.",
        "The owner sets the line from the Monitor screen and clears it when the work is done. The page shows the time it was set.",
        "A fresh office with no backup does not say All good. It says worth a look, and the backup line says why.",
        "The page says what it cannot do: it comes from the office, so if the office is down the page is down too. The outside watch is the one that tells you, and its plan is written."
      ]
    },
    {
      id: "tb593",
      date: "Dec 11",
      title: "The office checks itself",
      summary: "A new Monitor screen asks seven questions every time it opens: save, backup, trail, faults, sign-ins, space and whether the office answers at all.",
      points: [
        "Each answer is one of three: fine, worth a look, or wrong. A wrong answer says what to do next, in one sentence.",
        "The trail check reads every audit line and compares each fingerprint with the one before it, so a changed line is named by number.",
        "A fault from any phone in the last day turns the fault line amber, and points at the Errors screen.",
        "A backup that has never been taken is called wrong, not fine: an office with no copy has no way back.",
        "The screen says what it is not. Nobody outside is watching, nothing wakes anyone, and the office cannot tell you it is down."
      ]
    },
    {
      id: "tb592",
      date: "Dec 11",
      title: "A fault on a phone reaches the office",
      summary: "When a screen breaks on someone's device, the app writes one short line to the office. The owner reads the list on Errors.",
      points: [
        "Before, a screen that broke on a phone left a red line in a browser console that nobody opens. The person gave up, and the fault was never fixed.",
        "Now the app sends a short line to the office: the message, the screen, the browser and the person signed in. Nothing from a record.",
        "The same fault from the same screen is counted, not copied. Fifty lines at most, and the oldest leaves first.",
        "The Errors screen is for the owner. Sales, crew, partners and customers are refused, and a signed-out browser may still report.",
        "The screen says what the list is not: it is not a monitor, nobody is woken at night, and a browser that never loads cannot report."
      ]
    },
    {
      id: "tb591",
      date: "Dec 11",
      title: "A customer can ask to be erased, and gets a receipt",
      summary: "Deletion & erasure takes the person away and keeps the money: the invoice stays, with no name on it.",
      points: [
        "A new desk, Deletion & erasure, is for the owner only. A customer asks, the owner picks the person, then types their email a second time. Nothing happens until both match.",
        "What goes: the name, email, phone, address, company, notes and photos. The job history, the amounts and the invoices stay, because the tax office may ask for them.",
        "The receipt names a reference, the counts, and who asked. The audit trail holds the same reference, so the two agree.",
        "The screen says what the flow does not do: it cannot be undone, it does not touch a backup, and it does not close a staff seat.",
        "The list comes from the office, not from the copy on one phone, so a customer added on another machine is on it."
      ]
    },
    {
      id: "tb590",
      date: "Dec 11",
      title: "A password no longer lives on a phone",
      summary: "The password the office sets is never written to the device. Only a person's own sign-in writes a pass, and it lasts seven days.",
      points: [
        "Before, a staff password the owner set could sit on a phone for weeks. A lost phone meant a live password in someone else's hands.",
        "Now the office sets the password, the device holds nothing, and the person signs in online. Their own sign-in writes a pass that lasts seven days.",
        "A pass older than seven days is refused and deleted. A wrong password still counts toward the five-try lockout.",
        "Resetting this device clears every pass on it. The office keeps the accounts, so a new phone is a new sign-in, not a new password.",
        "Crew and sales sign in through the office door, so the office knows who signed in and from where."
      ]
    },
    {
      id: "tb589",
      date: "Dec 11",
      title: "The security page says what changed",
      summary: "The public page now names the sealed two-factor key, the chained audit trail and the card answer.",
      points: [
        "The page at Security is the one a buyer's security team reads first. It now says the two-factor key is sealed, the audit trail is chained, and the office holds no card data.",
        "A new part, Cards and PCI, answers the first compliance question in four lines: no card form, no payment key, the card is taken outside the app, and the last four digits are a note.",
        "The gaps list is longer, not shorter: no vulnerability scan and no signed information-security policy are named beside the rest.",
        "The page still claims no certificate the office does not hold."
      ]
    },
    {
      id: "tb588",
      date: "Dec 11",
      title: "A PCI answer pack for a buyer",
      summary: "One document answers the card questions a compliance team asks, with the twelve requirements answered one by one.",
      points: [
        "The pack is written for someone who does not know this app: the short answer first, then the scope, then the twelve PCI DSS requirements in a table.",
        "The short answer is that this office takes, sees, holds and stores no card number. There is no card form and no payment key in the app.",
        "The only card detail the office can hold is the last four digits, typed as a note. Four digits cannot take a payment.",
        "The pack says which SAQ a merchant would answer (SAQ A) and that this app does not change it.",
        "It lists what the office does not have: no SOC 2, no penetration test, no vulnerability scan, no signed policy, no single sign-on, no HIPAA, no deletion flow.",
        "It ends with the questions a buyer will ask and the answer to each, so nobody has to write one under pressure."
      ]
    },
    {
      id: "tb587",
      date: "Dec 11",
      title: "The audit trail is chained",
      summary: "Every line carries a fingerprint of the line before it, and one button names the first line that does not match.",
      points: [
        "Before, the trail was append-only by habit, not by proof: a person who could reach the records could change a line and nothing would show.",
        "Now the office seals every new line with a fingerprint of itself and of the line before it. A changed line, a removed line or a line put in another place breaks the chain.",
        "A new button on the Audit trail screen, Check the trail, walks the whole trail and says either how many lines are sound or which line does not match and why.",
        "The check is written into the trail itself, so the next reader sees who checked it and when.",
        "The limit is written on the security page: a person who can rewrite every line could rebuild the chain. A single changed, removed or moved line is caught."
      ]
    },
    {
      id: "tb586",
      date: "Dec 11",
      title: "The two-factor key is sealed",
      summary: "The key behind the six-digit code is no longer readable in the office record.",
      points: [
        "A password is hashed, so nobody can read it back. The two-factor key is different: the office must read it back to check a code, so it sat in the record as it was.",
        "Now it is sealed with AES-GCM under a key kept in the office settings, never in the office record. A copy of the record alone makes no code.",
        "The key is set once, in the office settings. An office without a key still works, and keeps the older behaviour until a key is given.",
        "If the key is ever changed, the old codes stop working and the person sets the code up again. Nothing else in the office is affected."
      ]
    },
    {
      id: "tb585",
      date: "Dec 11",
      title: "The sales and crew doors are checked by the office",
      summary: "A staff password now lives in the office, hashed, so it opens the door on any device and the office counts the wrong tries.",
      points: [
        "Before, a staff password lived only in the device that typed it. A second phone could not use it, so the app signed in with a password it knew by itself. Anyone who knew a staff email could use that password.",
        "That password is gone. A sales associate or a crew member now types their own password, and the office checks it, the same way the owner's password is checked.",
        "The office keeps the password hashed, so the person signs in on any phone or laptop, and a new device needs nothing saved on it first.",
        "Five wrong passwords rest the door for a quarter of an hour, and the office says how long is left.",
        "The two-factor rule now meets a staff sign-in at the door, not after it. A person with a code set up is asked for it before the office opens.",
        "A phone with no signal still signs in from its own copy, so a crew member in a basement is not locked out of the job in front of them.",
        "A customer who types their email at the office door is told to use the customer sign-in."
      ]
    },
    {
      id: "tb584",
      date: "Dec 11",
      title: "A copy of the whole office in one file",
      summary: "One button on Import & bulk edit gives an administrator every record the office keeps, in one file.",
      points: [
        "The button is called Export the whole office. It sits at the top of Import & bulk edit, and only an administrator sees it.",
        "The file holds every record: customers, jobs, invoices, staff, partners, documents, the audit trail and the settings, plus a count of each.",
        "It answers two questions at once: can we take our data with us, and what do you hold about me.",
        "Photo files are listed by count and size but not carried inside the file, so the file stays small enough to open.",
        "Taking the copy is written into the audit trail, with how many records went out.",
        "A sales associate and a customer are both turned away by the office, not only by the screen."
      ]
    },
    {
      id: "tb583",
      date: "Dec 11",
      title: "A security page you can send to a buyer",
      summary: "One public page says what this office does to keep records safe, and what it does not have yet.",
      points: [
        "The page is at Security, linked from the sign-in page, and it opens without an account, so a buyer's security team can read it before they talk to you.",
        "It names the protections this build really has: hashed passwords, a twelve-hour session, five wrong tries resting the door, the two-year audit trail, hourly and daily backups, Stripe holding card numbers, and HTTPS in transit.",
        "It has a section called What we do not have yet. It says plainly that there is no SOC 2 report, no outside penetration test, no single sign-on, no HIPAA cover and no deletion flow yet.",
        "A page that only lists strengths is not believed. This one says what is missing, so the rest reads as true.",
        "It is written in plain words, with no promise of a standard the office has not been audited for."
      ]
    },
    {
      id: "tb582",
      date: "Dec 11",
      title: "Two-factor can be required from everyone",
      summary: "One switch on the Access review screen, and the office refuses to answer anyone without a six-digit code.",
      points: [
        "The switch is on the Access review screen, under the list. When it is on, every person in the office must set up a six-digit code before the office opens to them.",
        "The refusal is on the office side, not only on the screen: the office record and the lists answer 403 until the code is on, so a stolen password alone cannot read or save a single record.",
        "The app holds that person on a setup card with the key and the code box, so the code can be set up from the wall itself. The office opens the moment the code is on.",
        "Anyone who can sign in may now set up a code, not only the administrators. Before, a sales associate or a crew member could not.",
        "The code cannot be turned off while the rule stands. A customer is not locked out: the rule is for the office, not for the people who buy from it.",
        "Turning the rule on or off is written into the audit trail."
      ]
    },
    {
      id: "tb581",
      date: "Dec 11",
      title: "A screen for the quarterly access review",
      summary: "Everyone who can sign in, in one place, with a file for your auditor.",
      points: [
        "The new screen is at People & access, with a button called Access review. It lists every account: name, email, role, whether they hold a password, whether they use two-factor, when they were last seen, and how many devices they hold.",
        "The office answers the list. Only the office knows who holds a password and who turned two-factor on, so the screen is not a guess from this device.",
        "Four numbers sit at the top: how many can sign in, how many are administrators, how many have no two-factor, and how many have been quiet for 90 days.",
        "One button saves the review as a file for your auditor, and one prints it. Each person can be removed from the same screen, and the removal is written into the trail.",
        "Taking the review is written into the audit trail, so the next reader sees who took it and when."
      ]
    },
    {
      id: "tb580",
      date: "Dec 11",
      title: "The audit trail leaves in one file",
      summary: "One button on the Audit trail screen gives an administrator every line the office holds, in a file a spreadsheet reads.",
      points: [
        "Before, the button made a text file from the lines this device held, and the older lines came as a second file. An auditor had to join two files and could not be sure the device held everything.",
        "Now the office builds the file: every line, oldest first, with the reference, the time, who did it, their email and role, the action, the subject and the outcome.",
        "The lines older than the two-year rule sit in office files of their own, and they come first in the same file.",
        "A comma or a quote inside a line is escaped the way a spreadsheet expects, so a name like \"Owner, Test\" stays one cell.",
        "The export is written into the trail itself, so the next reader sees who took a copy and when.",
        "Only an administrator can take the file. A sales associate's own export leaves out partner pay, the same rule the screen keeps."
      ]
    },
    {
      id: "tb579",
      date: "Dec 11",
      title: "A page open asks three times",
      summary: "The save that changed nothing is gone, so an open of the office costs three requests instead of four.",
      points: [
        "Every open sent one save back with nothing new in it. The cause was the device's own session row: the office writes that row at sign-in, and the device kept its copy in the list it sends.",
        "A save whose only change is that list is no longer sent. A sign-out of another device still travels, because it goes in its own field.",
        "Measured on a stand-in office: an open asks 3 requests (was 4), and 4 when the screen stays long enough for the live room ticket.",
        "The day tool measures the same: 5 requests a page open in a working day, because a person who works also saves."
      ]
    },
    {
      id: "tb578",
      date: "Dec 11",
      title: "The hiring desk is asked for when you open it",
      summary: "An administrator's page open asks one time less, and the day tool is now part of the checks.",
      points: [
        "The applicants were asked for at boot, on every open, even when nobody looked at People & access. The ask now happens when that screen opens, and the answer is kept for a minute so moving back and forth does not ask again.",
        "Measured on a stand-in office: an administrator's short open asks 5 requests (was 6) and a long open 6 (was 7). A sales associate is unchanged at 5 and 6.",
        "The day tool is part of the checks now: npm run test:live-day measures a whole working day against any office, and npm run test:phone, test:installed, test:door and test:page-top run the browser checks."
      ]
    },
    {
      id: "tb577",
      date: "Dec 11",
      title: "A short look asks one time less",
      summary: "The live room ticket waits four seconds, so a quick look at the office never asks for it. The app on a home screen is now tested as it really runs.",
      points: [
        "The live room ticket is one request. A phone that opens the office, reads one thing and puts it away never needs the room, so the ticket waits four seconds. A screen that lives on the room, or a person who is working, asks at once.",
        "Measured on a stand-in office: a short open asks 5 requests for a sales associate and 6 for an administrator (was 6 and 7). A long open still asks for the room, one request later.",
        "A new test, node scripts/test-phone.mjs, opens the office on a phone-shaped window with a touch finger: the door turns a wrong password away and lets the right one in, the phone layout draws, a screen change starts at the top and the page does not scroll sideways.",
        "A new test, node scripts/test-installed.mjs, opens the app the way a home-screen icon does: the manifest names it and its icons load, the shell is kept on the device, the standalone display hides the install prompt, a screen change starts at the top, and the app opens with the network off.",
        "The local office now serves the stamped shell (/sw.tbNNN.js), so the installed app can be tested here and not only on the live site."
      ]
    },
    {
      id: "tb576",
      date: "Dec 11",
      title: "A page open asks six times instead of eight",
      summary: "The office asks less when a phone opens it, and a new tool measures a whole working day so the allowance is known before the host pauses the site.",
      points: [
        "The health check and the account answer are now one request. A reachable office answers the account question; one that cannot answer is offline.",
        "The mail delivery events are fetched when a screen shows them, not on every open. The invoice page still asks for them.",
        "A session renews once in four hours and the time is kept on the device, so a new open no longer renews it again. Before, every open renewed.",
        "Measured on a stand-in office: an administrator's open asks 7 requests (was 9) and a sales associate's 6 (was 8), with no storage call either way.",
        "A new tool, node scripts/live-day.mjs, runs a working day against any office: people signing in, opening the office again and again, and saving their work. It prints what one open costs, what the day cost in requests, storage calls, server time and live events, and the share of the free plan that used."
      ]
    },
    {
      id: "tb575",
      date: "Dec 11",
      title: "Every screen starts at the top",
      summary: "Press a button that opens another screen, another tab or another portal, and the new page shows from its top. A fresh open of the app does too.",
      points: [
        "Before, the new screen was drawn where the old one had been scrolled to, so a page could start half way down. You had to scroll back up to read the heading.",
        "The office now remembers which screen it drew last. When the screen changes, the page goes to the top: once at once, and again after the browser has laid the new page out, because a fade can paint a moment later.",
        "A fresh open of the app starts at the top as well. The browser used to put the page back where it was left on the last visit.",
        "A screen that is drawn again in place, after a save, a fold or a new set of numbers, keeps its own place, so the page does not jump under your thumb.",
        "The role switch counts as a new screen, so switching to another portal starts at the top too.",
        "Tested on a desktop window and on a phone-sized window: scrolled deep into Today, then a click to Money, a reload, and a phone tab to Money, all opened at 0px."
      ]
    },
    {
      id: "tb574",
      date: "Dec 11",
      title: "The office checks its own day, and a save costs a third less",
      summary: "The office watches the day's storage allowance itself and warns the whole crew before the host pauses the site. A save now costs two storage calls instead of three.",
      points: [
        "At 70% of the day's storage calls the office records a warning, at 85% it is urgent and at 100% the day is over. The check runs on every request, where the day's numbers are already in hand, so it costs no extra read.",
        "From 85% a banner sits across the top of every screen for the whole crew: how many calls today, how many the plan allows, and what to do. It clears itself when the day turns over.",
        "Once the day is over its limit, the hourly backup rests until tomorrow. That is the one piece of storage work nobody needs that minute, and the site stays usable.",
        "A save's counts now ride in the office record the save already writes, so a save costs two counted calls instead of three: the row it changed and the record. A read still writes the meter once.",
        "The sign-in answer carries the day's check, so a phone hears about a nearly-spent day without asking the meter separately.",
        "Tested: `node scripts/test-day-limit.mjs` drives three saves and two reads through the real worker code. The saves wrote the meter nothing, the counts are in the record, the sign-in answer carried the warning, and no backup was taken once the day was over."
      ]
    },
    {
      id: "tb573",
      date: "Dec 11",
      title: "Ten people can sign in at once, and the meter is exact",
      summary: "The sign-in door holds on a busy morning, and the usage screen no longer reads low. A rush of ten arrivals all get in; before, two or three were turned away.",
      points: [
        "A sign-in used to write the whole office record, so thirty people arriving at once queued on one record and some of them lost. Now a sign-in writes only its own small session row: thirty arrivals write thirty small rows and no office record.",
        "Two copies of the app can no longer overwrite each other. A save is only written if the record it was built on is still the newest one; a copy that loses that race builds its change again on the newer record, and nobody is told to try again.",
        "The usage meter is exact. Each request adds its own counts to the day's file once, before the answer leaves, so nothing waits in memory and a copy of the app that stops takes no count with it. Ten sign-ins at once are counted as ten.",
        "The meter's own write is one storage call per request, and it is counted like any other: the screen now names that cost instead of showing a card that said the number was close.",
        "Tested on two copies of the app sharing one bucket, ten sign-ins at the same moment through both: 10 of 10 in, 10 session rows, 9 saves refused as out of date and rebuilt, and no office record written."
      ]
    },
    {
      id: "tb572",
      date: "Dec 11",
      title: "A page open asks eight times, not twenty-two",
      summary: "Every list a screen needs now comes back in one answer, and a save that changes nothing is not written. One page open went from twenty-two requests and about three storage calls to eight requests and none.",
      points: [
        "Before, a phone opened the office by asking once for the customers, once for the jobs, once for the invoices, and so on: fifteen requests for the lists alone. Now one request brings the first page of every list, and the rows are shared out so a big office still gets a short first page.",
        "A save that changes nothing writes nothing. The app sends one when it has just read the office, and that used to cost two storage calls and a new revision every time a screen opened.",
        "Only an administrator asks for the hiring desk at boot. A sales phone no longer pulls every applicant's name.",
        "Backups keep a day of hourly copies and two weeks of daily copies instead of two days and thirty, which frees about half of the space the copies took on the plan's storage.",
        "Measured on a test office: an owner's page open asks 9 times, a sales associate's 8, and neither makes a storage call. A busy office with hundreds of jobs still pages the rest of each list one request at a time."
      ]
    },
    {
      id: "tb571",
      date: "Dec 11",
      title: "A role goes when the sign-in goes",
      summary: "Two people can hold one screen role. When a sign-in is removed, its name leaves the role table in the same step, so the table never shows a person who cannot sign in.",
      points: [
        "The server now writes the role table as well as the app, so a role given from one phone shows on every phone.",
        "Removing a staff sign-in takes that person off the role table, and the audit trail writes both changes.",
        "One role can be held by any number of people. Each of them sees the same screens.",
        "Checked on the live office: one Bookkeeper role held by two people, both signed in, both with the same four screens, and both refused the books and payroll, which stay with the administrator role."
      ]
    },
    {
      id: "tb570",
      date: "Dec 11",
      title: "Half the storage calls for the same work",
      summary: "A save cost 4.4 counted storage calls this morning and costs 2.4 now. The office keeps the last 64 changes in the record it already writes, instead of writing a copy of every record's version with each save.",
      points: [
        "A save writes the record it changed and the office record. It no longer writes a separate copy of every record's version.",
        "The office record keeps the rows each of the last 64 saves changed, with the value each row had before that save. A save still tells \"someone else changed this first\" from \"nobody touched it\", and still keeps the other person's work.",
        "A device older than those 64 saves is asked to read the office again, the same as before when the old copies ran out. Nothing is overwritten.",
        "The usage meter writes its counts in twenties instead of tens, so it costs about one storage call per twenty the office makes. The Usage screen says so in its own words.",
        "Measured: one save 4.4 to 2.4 counted calls; a page open still makes none. A free day now covers about 2,000 saves."
      ]
    },
    {
      id: "tb569",
      date: "Dec 11",
      title: "Fewer storage calls: a page lists nothing, and a save lists nothing",
      summary: "The office keeps the id of every record in the record it already writes, so a request reads the names instead of listing the folder. That is one counted storage call less for every request.",
      points: [
        "Every save writes the ids of its records into the office record it already writes. A request then reads those ids with the record: no listing of the record folder at all.",
        "A listing is one of the calls the host counts against the daily allowance, and a read is the cheaper kind. A page open made four listing calls for four requests and now makes none.",
        "One save came down from 4.4 counted calls to 3.8 on a test office of 300 jobs. The free plan's 5,000 calls a day now cover about 1,315 saves instead of 1,136.",
        "The ids are added to the ones already on the record, so a record written by another save at the same moment is never lost. A record from an older build has no ids yet and is listed the old way until its next save."
      ]
    },
    {
      id: "tb568",
      date: "Dec 11",
      title: "Roles & screens: one person, one screen, if that is what they need",
      summary: "A permission table for each screen. The owner makes a named role, ticks the screens it opens, and gives it to a person. Everything else leaves their menu.",
      points: [
        "Roles & screens sits under Help & controls for the owner, and in the menu of every administrator.",
        "A role is a name, a base role and a list of screens. Tick any screen in the app, group by group, from Today and the trade portals to Money, Payroll and the books.",
        "A person with a role sees only the screens that role lists. A screen outside the list answers plainly: it names the role and the screens that role does open, instead of showing a blank page.",
        "Welcome, Privacy and Support always open, so nobody is ever stuck without a way out.",
        "People & access gives a role to one person from a drop-down. The change is saved on their sign-in, so it follows them to any phone, and it is written into the sealed audit trail.",
        "The base role still decides what the person can do: the screen table narrows what they see and never adds a power. The screen says so, and the office chooses the smallest base that does the work."
      ]
    },
    {
      id: "tb567",
      date: "Dec 11",
      title: "The Usage screen shows storage writes, and says how close it is",
      summary: "A real crew day on the live office read about half the truth. The counts now live in a small file of their own, so a save cannot wipe them out, and the screen shows the storage calls that use up the daily allowance.",
      points: [
        "The office's counts of requests, server time and live events sat in the big office record. Every save writes that whole record back, so a save landing at the same moment wiped the counts out: a measured crew day of 30 people read 887 requests of 1,816 sent.",
        "Each day's counts now live in a small file of their own, which no save writes. They are written in tens, a moment after the answer, so the meter costs about one storage call per ten the office makes.",
        "A new meter shows storage writes and lists today against the plan's 5,000, with the writes, lists and deletes named under it. That is the number that paused the site on Dec 10.",
        "The screen now says plainly that the numbers are close and not exact, that they can read up to about a tenth low, and that the host's own counter is the true one.",
        "The stored bytes card stands on its own under the bars, with the number of files and when they were last counted."
      ]
    },
    {
      id: "tb566",
      date: "Dec 11",
      title: "Opening the office reads far less storage",
      summary: "A phone opening the office now reads 271 records instead of 1,584 on a test office with 300 jobs, so thirty phones opening at once no longer use up the day's allowance.",
      points: [
        "The office without its big lists used to read every customer, job, invoice and audit line, only to count them and drop them. The counts now travel in the office record, so that answer reads three short lists and no big ones.",
        "Asking for a page of jobs used to read every job, then keep two hundred. It now takes its place in the list first and reads only the records it shows, so a page costs the same on a quiet year as on a busy one.",
        "Paging the customers no longer reads the jobs and invoices as well: each request reads the one list it was asked for.",
        "The audit trail is unchanged. It is shown newest first, which needs the times, so it is still read whole and sorted before the page is picked.",
        "Measured on the build that ships, with an office of 40 customers, 300 jobs, 20 invoices and 30 audit lines: one page open reads 271 records, down from 1,584, and makes 4 list calls."
      ]
    },
    {
      id: "tb565",
      date: "Dec 10",
      title: "A save now costs a quarter of the storage it did",
      summary: "One save used about 33 storage calls and now uses about 4, so a busy morning no longer uses up the day's allowance and pauses the site.",
      points: [
        "Every save used to read every row of every list back, then list the row folder fifteen times and list the backup folder again. One save cost about 33 write-and-list calls on the hosting plan.",
        "Now the whole row folder is listed once, and a copy of the office is only gathered when an hour has no copy yet. The office record remembers which hour it last copied, so a plain save does not read it again.",
        "Old snapshots of row versions are tidied now and then instead of on every save, and the copy of the office is pruned with the one listing it already made.",
        "Measured on the build that ships: a save costs 4 write-and-list calls, down from 33. On the free plan's 5,000 calls a day that is about 1,250 saves instead of 150.",
        "Nothing about the office changes for the person saving: jobs, customers and invoices are written the same way, and a copy is still taken every hour and every day."
      ]
    },
    {
      id: "tb564",
      date: "Dec 10",
      title: "A busy sign-in waits and tries again by itself",
      summary: "When the door is crowded, the person reads that the office is busy and the app knocks again, instead of showing the host's error.",
      points: [
        "If several people press Sign in in the same moment, the host can answer \"Site unavailable\". The app now waits a few seconds and tries again on its own, up to three tries in all.",
        "While it waits, a short note says the office is busy and that it is trying again, with which try is running.",
        "If all three tries fail, the person reads that the office is busy and to press Sign in again in a moment, instead of the host's message.",
        "Nothing is changed on the account while it waits, so a second try cannot sign the same person in twice."
      ]
    },
    {
      id: "tb563",
      date: "Dec 10",
      title: "A Usage screen: what the office has used of its hosting allowance",
      summary: "Requests, server time, live events and storage, each against the plan, with the last seven days under it. The owner sees a ceiling coming instead of meeting it.",
      points: [
        "A new Usage screen sits in Help & controls for the owner. It shows page requests today and this month, the time the office spent answering, the live wake-ups it sent, and the bytes it keeps, each against the plan's allowance.",
        "Every number has a bar and a share of the allowance, so the fullest one is easy to see. At 90% the panel says which number to act on.",
        "The last seven days are listed under the bars, so a busy day stands out against a quiet one.",
        "The app counts these itself, because the host does not hand its own numbers back. The panel says so plainly, and storage is counted once an hour rather than on every look."
      ]
    },
    {
      id: "tb562",
      date: "Dec 10",
      title: "The audit trail has its own shelf, and keeps two years",
      summary: "Each action still writes one line, but the line stands on its own instead of sitting in the office record, and old lines go to a file before they leave.",
      points: [
        "Every audit line is now its own record. A save sends the lines this device made, not the whole history, so the office record stops growing with the trail.",
        "The trail screen opens on the newest lines and asks for the next page when you press Load more, so it draws at the same speed on a busy year as on a quiet one.",
        "The trail keeps two years. Once a day the office writes anything older than that to one file in the office storage, then takes those lines out of the trail. Nothing is dropped before the file is written.",
        "The owner's Export audit log button also brings down that file of older lines. A sales person reads the trail without the partner money lines, and a crew member cannot read the trail at all."
      ]
    },
    {
      id: "tb561",
      date: "Dec 9",
      title: "Pictures are shrunk on the phone, and the photo store has a limit",
      summary: "A phone picture is made small before it uploads, and the store now warns before it fills and stops when it is full.",
      points: [
        "Every picture a phone sends is shrunk on the phone first: the long edge becomes 1600 pixels, and the file is stepped down until it is under 500 KB. A 5 MB phone photo arrives under half a megabyte, so it uploads on a weak signal.",
        "The same shrink covers crew photos on a job, TradeSbook posts, the camera inside the app, feedback pictures and profile faces. Each one keeps its own size limit.",
        "The office now has a photo store of 5 GB. At 80% full, the owner gets one note in the bell and a warning on the screen. At 100%, a save that carries a picture is refused with the size shown, and nothing else in that save is written either.",
        "The save no longer guesses: the store counts its own files on the drive or in the bucket."
      ]
    },
    {
      id: "tb560",
      date: "Dec 9",
      title: "The sign-in door: a rest after wrong passwords, a second step, shorter sessions",
      summary: "Three guards on the way in, so a stolen password alone is not enough and a guessing attack cannot run.",
      points: [
        "Five wrong passwords for one address in a quarter of an hour rest that address for a quarter of an hour. The person sees how many tries are left, then how long to wait.",
        "The owner and every administrator can turn on two-factor: a six-digit code from an authenticator app, as well as the password. Ten one-time codes cover a lost phone, and each works once.",
        "Two-factor is off until an administrator turns it on from the password screen. Turning it off needs the password.",
        "A signed-in browser now holds a twelve-hour session instead of seven days, and renews it quietly while the office is in use. A browser left alone signs out by itself."
      ]
    },
    {
      id: "tb559",
      date: "Dec 9",
      title: "Each company has its own live room, and each job has its own channel",
      summary: "Live updates no longer share eight rooms across every company. One company has one room, and every job has a channel inside it.",
      points: [
        "Every company now has its own room for live updates. Before, eight rooms were shared by every company, so a change in one company could wake another.",
        "Every job has a channel inside the company room. A change to one job wakes only the phones that have that job open, not the whole office.",
        "A homeowner can follow the live updates for their own job only. Asking for another customer's job is refused.",
        "The app joins the job channel when the job or the job chat is open, and leaves it when you move on, so a phone holds no more connections than it needs."
      ]
    },
    {
      id: "tb558",
      date: "Dec 9",
      title: "A list that was never split is never seen as empty",
      summary: "Fixed a risk in the first save after an upgrade: a list the office had not moved to its own records yet could look empty to a phone, and that save could remove it.",
      points: [
        "The page that opens the office without its big lists now carries every list that is still inside the office record. A list with no records of its own yet travels with the page, so the phone sees it in full.",
        "A list that already has its own records still comes to the phone a page at a time, and is not sent twice.",
        "The office page keeps a list whole until its records exist. After that the list is asked for on its own, as before.",
        "A test holds an office saved before the split: it opens, saves, and keeps its crew, pay runs, payroll people, threads, alerts, documents and escrow items."
      ]
    },
    {
      id: "tb557",
      date: "Dec 9",
      title: "Payroll, the messenger and the roofing desk save record by record",
      summary: "The pay runs, the payroll people, the message threads, the alerts, the quotes, the estimates, the crew list and the reviews now save as records of their own. Two people on two different records both keep their work.",
      points: [
        "Two people can work on two different pay runs at the same moment and both keep their work. Before, a pay run was one big block, so the second person was told someone else saved first.",
        "The same now goes for the payroll people, the message threads, the alerts, the quotes, the estimates, the crew list and the reviews. A change to one record no longer carries or blocks the rest of its list.",
        "If two people change the same pay run, the first copy stays and the second person is told which one was kept. Their changes to other records in that save still go through.",
        "The public partner page and the daily health check now read the whole office after all of its lists are joined back, so they see the crew and the reviews as before."
      ]
    },
    {
      id: "tb556",
      date: "Dec 9",
      title: "Two people can save at the same time",
      summary: "A save now goes record by record. Two people working on different records at the same moment both keep their work, and an old copy can no longer put itself back over a newer one.",
      points: [
        "When two people save at the same moment, each record is checked on its own. If they changed different records, both changes stay. No one gets a message for work that does not touch theirs.",
        "If two people change the same record, the first copy stays and the second person is told which record was kept. Their other changes in that save still go through. Before, one clashed record stopped the whole save.",
        "Each part of the office now carries a mark of the save that last changed it: payroll, the settings, the activity log, and each list in the roofing portal. A phone that loaded an old copy cannot put that copy back over newer work; it is told which part changed and takes the newer one.",
        "The same rule covers a record another person deleted: a late edit does not bring it back."
      ]
    },
    {
      id: "tb555",
      date: "Dec 9",
      title: "A big office opens on the first page of each list",
      summary: "The office no longer waits for every document, escrow item and purchase order before the first screen shows. Each screen opens on its first page, and Load more brings the next one in.",
      points: [
        "Documents, the escrow portal and Purchase orders now load a page at a time. The office opens with the first page of each, so the app starts the same size on a day with five documents as on a day with five thousand.",
        "Each of the three screens shows a Load more button while more records are still on the server, with the count so far (for example Load more (200 of 250)). The button goes away when the whole list is on the device.",
        "A save waits until the lists it holds are whole, so a page that was never read is never taken for a deletion. Nothing is lost by loading a page at a time.",
        "Documents, escrow items and purchase orders now save as small rows of their own, like customers, jobs and invoices already did, so a new document adds one small record instead of making every save bigger."
      ]
    },
    {
      id: "tb554",
      date: "Dec 9",
      title: "Documents stops offering a job that is no longer on file",
      summary: "The leftover records pointing at two deleted work orders were cleared from the office. Documents still offered a way into those jobs from the two paid invoices, and those buttons led nowhere; they are gone now.",
      points: [
        "Documents &amp; invoices kept the two paid invoices whose work order was deleted, and every row still offered Open job, Job folder and a link on the job number \u2014 all three landed on the Work order not found page. The row now prints the job number with \u201Cjob not on file\u201D and keeps only Quick look and Download.",
        "The Quick look card for those documents had the same Open job button at the bottom; it now appears only when the job is still there.",
        "The cleanup itself cleared 80 records that named the two deleted jobs: 42 alerts, 2 escrow items, 4 purchase orders and 32 documents. A backup was taken first, so the office can restore it from Backups."
      ]
    },
    {
      id: "tb553",
      date: "Dec 8",
      title: "The sales login swept: two dead links fixed and a clearer restricted screen",
      summary: "The sales associate walk-through: every screen in the sales menu and every link on those screens, checked live. Two links led nowhere; both are fixed.",
      points: [
        "Every screen the sales associate login can open was walked on the live site \u2014 the 64 links in its menu, the 107 screens and record pages those reach, and the routes behind them \u2014 with no page error, no screen left blank and every page carrying its heading.",
        "Codes offered a Jobs button that opened #/job/roofing, a work order that does not exist, whenever no job was live yet. It now opens Estimates &amp; work orders.",
        "On Money, an invoice whose work order is no longer on file still showed an Open button that landed on nothing. It now appears only when the job is there, the same rule the Estimates list follows.",
        "A sales associate opening an owner-only screen \u2014 payroll, subscription revenue, the team, the owner dashboard, the books \u2014 used to read that the area was for the office team and to switch role in the top bar, a switch only an owner has. The screen now says whose it is, with Today and Contact support.",
        "The Audit trail opened an error card instead of the page when the account had never recorded an action, because it assumed a log was always there. An empty log now shows as an empty log.",
        "The sweep ran as a sales associate against the live office data, using the owner's view-as-sales for the record pages, so the names, invoices and empty states on each screen were the office's own."
      ]
    },
    {
      id: "tb552",
      date: "Dec 8",
      title: "A link to a removed job now says so, and shows the way back",
      summary: "The office sweep: every screen the administrator login can open, plus every link those screens offer, walked live. One dead end turned up \u2014 a link to a job no longer on file \u2014 and it is fixed.",
      points: [
        "Every screen the office login can open was walked on the live site \u2014 97 allowed screens plus the partner, customer, sales, document and admin-detail pages \u2014 following all 126 links the pages offer. No page failed to open, no page error was logged, and no image came back missing.",
        "A link to a job that has since been deleted landed on a small Job not found card with no heading and no way forward. It is now a full page: the heading, a line explaining the work order is not on file, and buttons to Estimates &amp; work orders and Today.",
        "Contract, subcontractor agreement, site check-in and measure-from-a-photo had the same bare card when their job was gone. Each now opens a proper Work order not found page with a way back.",
        "The Estimates list no longer offers Open job when the work order behind a quote has been deleted, so the row stops leading nowhere.",
        "The sweep ran as the real owner account against the live office data, so the numbers, names and empty states on each screen were the office's own."
      ]
    },
    {
      id: "tb551",
      date: "Dec 8",
      title: "A signature on a shared quote link reaches the office",
      summary: "Signing from a shared link used to save the acceptance on the customer's phone only. Now it lands in the office as it happens, and the link is checked first.",
      points: [
        "Signing from a shared quote link now marks the estimate signed, the quote accepted and the job's acceptance time, all in the office file.",
        "The office gets an audit line and an alert naming the customer and the price, so the acceptance is visible without anyone forwarding an email.",
        "The link is checked against the office record before anything is written: the name and property in the link must match the quote, so a made-up quote number cannot accept somebody else's work.",
        "The phone keeps its own copy, and the email button stays as the fallback when the network is out."
      ]
    },
    {
      id: "tb550",
      date: "Dec 8",
      title: "An expired quote link now has a heading and a way forward",
      summary: "The live visitor sweep was redone on tb549: 33 addresses in a fresh, signed-out browser profile, with no dead links and no page errors. The one rough screen left was the out-of-date quote link.",
      points: [
        "An expired or unknown quote link now opens a proper page head: This quote link is out of date, with a short explanation that a fresh link opens the measured price, the product and the signing box without a sign-in.",
        "It carries Request a quote and Back to the welcome page buttons, so a stale link still leads somewhere useful instead of stopping on a bare card.",
        "Live sweep: the 29 public pages and the three sign-in pages all opened with the visitor navigation, the four office-only pages correctly showed the staff sign-in, and no page errors or customer job data were visible."
      ]
    },
    {
      id: "tb549",
      date: "Dec 8",
      title: "The public site stays public, and a visitor never sees the office",
      summary: "Every screen a signed-out visitor can open was crawled: 33 public screens, following every link. No page failed to open and no dead link remains.",
      points: [
        "Roofing: a visitor who opened the roofing page got the office dashboard \u2014 weather, the job board, partner cards and customer addresses. It is now a public roofing page with the process, what the price includes and the way in.",
        "Trade pages: Bid on jobs, Auction portal and the assistant button all led to a sign-in wall, and the job cards showed customer addresses and crew prices. A visitor now gets Become a partner to bid, and the job board stays behind a sign-in.",
        "The Tiger Striped logo at the top of every public page opened the office dashboard. For a visitor it now opens Welcome.",
        "Welcome: the live auction tickets and jobs strip are hidden from a visitor, and the auction links are replaced with the partner application.",
        "Partner pages no longer offer a Partner cards link that only a signed-in account can open.",
        "The photo ballpark is public, but Book the free walk-through was refused to a visitor. It now files the request with the photo and the range.",
        "After the fixes, a 33-screen link audit found no dead links, every screen opened with a title, and a visitor, a first-time visitor and a signed-out customer were each checked for customer job data \u2014 none was visible."
      ]
    },
    {
      id: "tb548",
      date: "Dec 8",
      title: "Every customer screen opens, and the welcome page stops pointing at the office",
      summary: "Every screen a customer login can open was crawled: 40 unique screens, following every link. No page failed to open and no dead link remains.",
      points: [
        "Welcome page: the office trade portals, auction feed and auction portal bounced a customer home. Customers now get Request a quote, My auction board and their own job progress, and the sixteen trade cards open the quote form.",
        "Today: job cards now open the customer progress page instead of the office job file, and customer notices that pointed at a job or partner card are translated to the customer page.",
        "Inbox: Messenger is no longer offered to a customer.",
        "Support: office job and auction buttons are replaced with My auction board and My portal, and the office Work orders shortcut is hidden.",
        "Partner advertising pages no longer show a Partner cards link to a customer.",
        "Support, the photo ballpark and main-partner pages were allowed by role but bounced a customer home. They now open.",
        "After the fixes, a link audit across all 40 screens found no dead or restricted links, and every page rendered with a title and no page error."
      ]
    },
    {
      id: "tb547",
      date: "Dec 8",
      title: "Sales screens all open, and an empty customer timeline stays empty",
      summary: "Every screen a sales associate login can reach was crawled: 216 unique screens, following every link. The dead links found are fixed and a second link audit found none left.",
      points: [
        "Money & papers sat in the sales menu on every screen but is closed to sales. It no longer appears on a sales login.",
        "Removed four admin-only shortcuts from sales screens: Accounting & books on Money and on partner receipts, Accounting portal on escrow, and People & access from Company setup.",
        "Company setup now tells a sales associate that an administrator manages the company profile, instead of offering a link that could not open.",
        "Roofing: Your crews & partner card pointed at a partner record that is not on the roster. When the card is missing the button now opens Partner cards.",
        "A customer timeline with no customer picked was matching every notice that had no customer email, which surfaced an office notice and a link to a job that was not on the books. It now matches only a real customer email or name, and only shows notices that customer and that role may read.",
        "After the fixes, a link audit across all 216 screens found no dead or restricted links, and every linked page rendered with a title and no page error."
      ]
    },
    {
      id: "tb546",
      date: "Dec 8",
      title: "Every sales screen opens, and a menu link that went nowhere is gone",
      summary: "Every screen a sales associate login can reach was crawled: 216 unique screens, following every link. The dead links found are fixed and a second link audit found none left.",
      points: [
        "Money & papers sat in the sales menu on every screen but is closed to sales. It no longer appears on a sales login.",
        "Removed four admin-only shortcuts from sales screens: Accounting & books on Money and on partner receipts, Accounting portal on escrow, and People & access from Company setup.",
        "Company setup now tells a sales associate that an administrator manages the company profile, instead of offering a link that could not open.",
        "Roofing: Your crews & partner card pointed at a partner record that is not on the roster. When the card is missing the button now opens Partner cards.",
        "After the fixes, a link audit across all 216 screens found no dead or restricted links, and every linked page rendered with a title and no page error."
      ]
    },
    {
      id: "tb545",
      date: "Dec 8",
      title: "Every admin screen opens, and two dead links are gone",
      summary: "Every screen an admin login can reach was crawled: 255 unique screens, following every link. Two dead links turned up; both are fixed. No admin page failed to open.",
      points: [
        "Auction portal: My stat card pointed at a partner record that is not on the roster and landed on Partner not found. When the card is missing the button now opens Partner cards.",
        "Job file, job chat and check-in: the My crew button sent an admin to the crew board, which is closed to admin. It now appears only on a crew login.",
        "No page failed to open: all 255 admin screens rendered with a title, no crash screen and no page error.",
        "Admin-only areas opened normally: accounting, payroll, audit, people and access, subscriptions, owner dashboard, partner money and papers, and the document library.",
        "The crew board stays restricted to crew by design and is no longer linked from an admin screen."
      ]
    },
    {
      id: "tb544",
      date: "Dec 8",
      title: "A crew login's screens are clean, and its job file opens again",
      summary: "Every screen a crew login can open was swept for office papers, dead links and customer price or profit figures. The sweep caught a real break from the last build and closed it, plus seven dead links.",
      points: [
        "Crew job file: it was crashing with a missing page setting because the partner price fix used a flag that only exists on the office job page. It opens again and still shows only the work, the daily log and the safety papers.",
        "Crew job file: no rates, fees, invoices, material costs, customer price or margin. The page states that in its own note.",
        "Inbox: the Messenger link is gone, since a crew login cannot open Messenger.",
        "Welcome: the ballpark photo links and the Support link are gone.",
        "Privacy: the two Support links are gone.",
        "Scan: the Codes to show link is gone.",
        "TradeSbook: sales den links and sales-staff follow links are gone.",
        "Job chat: the back link goes to the job instead of the partner-only customer card.",
        "Checked as a crew login across 25 screens: no customer price, partner pay, profit or office document links; no page errors. Office screens still show material costs, the customer invoice, ballpark, support, codes and sales den links."
      ]
    },
    {
      id: "tb543",
      date: "Dec 8",
      title: "A partner's screens no longer carry office money or dead links",
      summary: "Every screen the winning partner can open was swept for office-only papers, dead links and the customer's price or the company's margin. Four money leaks and nine dead links were found and closed.",
      points: [
        "Inbox, Today and the bell: office notices about the signed customer contract price, the escrow balance, the material invoice, the customer's refund and the completed-job release no longer reach a partner. Partner pay, holdback and agreement notices still arrive.",
        "Job file: the material estimate lists products and quantities but no unit costs, line totals or materials subtotal. The payment block no longer prints the customer's invoice amount; the partner's labour payment and holdback stay.",
        "Jobs in progress: the customer's paid amount is gone; the partner's own pay remains.",
        "Work orders: the office's labour-pool split percentages and the escrow portal link are gone from a partner login.",
        "Dead links removed from partner screens: Documents & invoices, audit trail, Accounting & books, sales den, quote requests, customer tickets, My crew, codes to show and the Partners portal.",
        "Estimator & work orders now opens the work-orders screen for every role instead of a blank estimator screen on a partner login.",
        "Checked as the winning partner across 48 screens: no office document links, no customer price or margin figures, no blank-link screens. The same screens checked as admin still show material costs, the customer invoice, the split note and office notices."
      ]
    },
    {
      id: "tb542",
      date: "Dec 8",
      title: "A partner's job file no longer sends them to the office documents",
      summary: "Three links on the winning partner's job file pointed at Documents & invoices: the closed-job card, the award receipt card and the partner agreement. A partner cannot open that screen, so each link now goes to the papers on the job instead.",
      points: [
        "Closed-job card and award receipt card: the Documents & invoices button is now Your payment papers, which jumps to the payment receipt and holdback note on the job.",
        "Partner agreement: the Open in documents link is gone; View agreement still opens the signed agreement.",
        "The office and sales job file are unchanged and still link to Documents & invoices.",
        "Checked as the winning partner: no link on the job file points at the office document library, and Your payment papers lands on the two payment papers. The office job file still has its eight document links."
      ]
    },
    {
      id: "tb541",
      date: "Dec 8",
      title: "A partner's search lists only the partner's own papers",
      summary: "Searching as the winning partner returned the office's documents too: the customer invoice, the customer's receipts, the escrow agreement and the signed customer contract. They opened nowhere, because the document library is an office screen, but the titles were still in the partner's results.",
      points: [
        "Partner search: the Documents group now carries only the partner's own papers \u2014 the contractor agreement, the award receipt and the labour payment and holdback papers.",
        "The customer invoice, customer receipts, escrow agreement, signed customer contract, consent forms and permits no longer appear in a partner's results.",
        "Tapping one of the partner's papers now opens the job file it belongs to, where the paper is listed, instead of the office document library the partner cannot open.",
        "Office and sales searches are unchanged."
      ]
    },
    {
      id: "tb540",
      date: "Dec 8",
      title: "The partner's award receipt no longer shows the customer's invoice",
      summary: "The award receipt ended with the customer's invoice number and its total including GST. That put the customer's price on a paper the winning partner can open from the job file.",
      points: [
        "Award receipt: the customer invoice line is gone. The award, the winning bid, the contract labour value, the bid fee and the bid count are unchanged.",
        "Award receipts already filed are rewritten when the site opens, so the copy behind the job file loses the line too.",
        "Contractor agreement: checked and unchanged. It already states that the customer price, the company's margin, other bids and other partners' rates are confidential, and it carries only the partner's own rate and labour total.",
        "Job file: checked as the winning partner. It shows no customer price and no profit figure; the escrow steps say the customer's amount stays with the office without naming it."
      ]
    },
    {
      id: "tb539",
      date: "Dec 8",
      title: "The partner's payment receipt no longer prints the company's profit",
      summary: "The contractor payment receipt ended with the customer invoice line plus Tiger Striped's job profit. That put the company's margin on a paper the winning partner can open and download.",
      points: [
        "Contractor payment receipt: the line now reads \"Customer invoice: paid\" and no longer names the profit figure.",
        "Contractor holdback release: it never carried the profit and is unchanged.",
        "Receipts already filed are rewritten when the site opens, so the partner's copies on Money & papers and the job file lose the line as well.",
        "Nothing else on either paper moved: the labour paid, GST note, holdback amount, release date and contract total are as they were."
      ]
    },
    {
      id: "tb538",
      date: "Dec 8",
      title: "Sales no longer sees the partner's pay or payment papers",
      summary: "A sales associate could read the winning partner's labour value, payout account, contractor payment, holdback and the filed payment papers in several places. None of that is sales work: those figures and papers now belong to the partner and the administrator only.",
      points: [
        "Partner money page: closed to sales. The job file also drops the contract labour value, the TSF payout account, the contractor payment and holdback lines, the pay buttons and the award receipt card.",
        "Documents & invoices: the sales register no longer lists the contractor payment receipt, holdback release, award receipt or contractor agreement, and search skips them.",
        "Today, Inbox, the bell, the customer timeline and the audit trail no longer show the partner's pay notices or amounts for a sales login. Releasing a partner payment or holdback is now administrator-only.",
        "The partner still sees their own pay and papers on Money & papers and the job file; the administrator sees everything as before."
      ]
    },
    {
      id: "tb537",
      date: "Dec 8",
      title: "The partner's Inbox matches their bell, and search hides the customer's bill",
      summary: "Two loose ends from the crew work. A partner's Inbox listed only the notices written for partners, while their bell listed every notice that was not about another trade \u2014 so the same account showed 1 item in one place and 13 in the other. And global search handed a partner the customer's invoice and quote totals, which the partner has no screen for.",
      points: [
        "Partner \xB7 Inbox: it now uses the bell's own filter, so every notice in the bell is in the Inbox too, in the same order. The two cannot disagree again.",
        "Partner \xB7 search: invoice and quote rows are no longer in a partner's results. Work orders, customers, documents and partners still are, and the office and sales searches are unchanged.",
        "Crew search and the crew Inbox are unchanged: their own partner's jobs, and crew notices only."
      ]
    },
    {
      id: "tb536",
      date: "Dec 8",
      title: "Mark all as read works again",
      summary: "The notifications bell carried a Mark all as read button that answered \"Not available here\" instead of clearing the notices. The bell's body is wrapped in a form, so a button without a type counts as a form submit and the tap never reached the action it names. The button is a plain button now.",
      points: [
        "Bell: Mark all as read closes the panel and marks every notice the login can see as read, exactly as it was meant to.",
        "The small action button a notice can carry \u2014 the one that repeats its job \u2014 is fixed the same way, so it opens instead of submitting the form.",
        "Nothing else changed: the notices each role sees, the read state and the rest of the bell are as they were."
      ]
    },
    {
      id: "tb535",
      date: "Dec 8",
      title: "A crew login no longer sees the partner's money anywhere",
      summary: "The crew portal and job file were clean, but a crew login could still reach the partner's numbers: office notices on Today, Inbox and the bell, the office's invoice queue on Today, the customer's invoices on the customer documents page, the invoice amounts in the customer progress emails, the fees collected on the auction feed and the partner's auction portal. Each of those is closed to a crew login now.",
      points: [
        "Today, Inbox and the bell show a crew login only notices written for crew. Office and partner alerts \u2014 labour payment, holdback, escrow, invoice and fee amounts \u2014 no longer appear.",
        "Today for a crew is its own day now: sign today's safety papers, log today's progress and the jobs on the go. It no longer borrows the office queue of invoices to collect.",
        "Customer documents is closed to crew with a plain explanation; the job file, the daily log and the safety papers stay open. The customer progress page no longer prints the invoice amounts from the homeowner's emails.",
        "The auction feed no longer shows the office's fees collected, and the partner's auction portal \u2014 bids, bid fees and reward money \u2014 is no longer a crew route."
      ]
    },
    {
      id: "tb534",
      date: "Dec 8",
      title: "Payment papers open from the job itself",
      summary: "The partner could open their labour payment receipt and holdback-release note from Money & papers, but not from the job they were paid for. The winning partner's job file now carries the same papers, so the receipt opens where the work is.",
      points: [
        "Partner job file: a Your payment papers card appears once a payout has been filed on that job, listing the contractor payment receipt and any holdback-release note with Open file and Download.",
        "It uses the same stored copies and the Money & papers card, and it only shows to the partner who won that job, never to another partner or to a crew login.",
        "The office job file is unchanged: the office already has both files in Documents & invoices."
      ]
    },
    {
      id: "tb533",
      date: "Dec 8",
      title: "The partner can open their own payment papers",
      summary: "Money & papers showed what the partner was paid and what holdback had been released, but it had no copies of the paperwork: the labour payment receipt and the holdback-release note were only in the office job file. Both now sit on the partner's page, opened and downloaded from there.",
      points: [
        "Partner \xB7 Money & papers: a new Your payment papers card lists the contractor payment receipt and the holdback-release note for every job the partner won, newest first, with the amount and who filed it.",
        "Open file and Download work on the same stored copies the office job file holds, so the two sides read one receipt, not two versions of it.",
        "A partner sees only the papers for jobs they won; another partner's payouts never appear. The office view of Money & papers and the job file are unchanged."
      ]
    },
    {
      id: "tb532",
      date: "Dec 8",
      title: "Logging a day's progress no longer fails on an older saved file",
      summary: "On a job file saved before the crew log was added, pressing Save daily log answered nothing and the day was not recorded: the save wrote to a crew log list that did not exist yet. The first day's log now creates the list and saves, and the job can be taken through to completion.",
      points: [
        "Job file \xB7 Log daily progress: the daily report was filed, then the save threw on a missing crew log list, so the modal stayed open with no message and the installed count did not move. The save now creates that list when it is missing.",
        "Every other store on the same handler was already created on first use; the crew log was the one that was not.",
        "Nothing about the log's content changed: today's units, the job percentage, the crew size and the note still go to the customer's progress page, and saving twice in a day still corrects that day instead of adding a duplicate."
      ]
    },
    {
      id: "tb531",
      date: "Dec 8",
      title: "The office sees the escrow amount it is about to take",
      summary: "The Fund escrow button on a job, the invoice card and the payment card each showed a different figure: the job step said the invoice balance, and the payment card's Pay now button showed the bill, while the charge actually taken was the price on the customer's signed quote. All three now name the money that will be taken.",
      points: [
        "Job file \xB7 Paid money in escrow: the step and its button showed the invoice balance, so the office saw $19,649.05 on a job where the customer's signed quote price was $22,803.53. The step, its button and the line under it now show the escrow amount due, which is what the customer pays in.",
        "Payment card: the Pay now button and the amount due both show the escrow amount due, so the figure the office confirms is the figure recorded against the job.",
        "Customer's invoice card: the Fund escrow button names the same amount, matching what the customer's own home page already asked for.",
        "Nothing about the escrow rules changed: the customer still funds the price on their signed quote, Tiger Striped can draw only the paid supplier invoice while the work runs, and anything above the finished bill comes back to the customer at completion, with the receipt filed then."
      ]
    },
    {
      id: "tb530",
      date: "Dec 8",
      title: "Awarding a closed auction from Today goes through",
      summary: "An auction the office had already marked closed still opened the award card from Today's queue, but submitting it answered \"Already awarded\" and the job stayed in the queue with no winner. A closed auction without a winner can be awarded from that card now.",
      points: [
        "Today \xB7 Needs you now: the Award button opened the card for a job with no winner, then the save refused it because it only accepted an auction still marked open. Both kinds of closed auction \u2014 the window ran out, or the office closed it by hand \u2014 are waiting on a winner and can be awarded now.",
        "A job that already has a winner still answers Already awarded, and an auction in any other state says where the job stands instead of pretending it was closed.",
        "The rest of the award is unchanged: the lowest compliant bid wins, the job moves to Jobs in progress for that partner and their crew, the losing bidders keep their fee, and the customer gets the price and the crew notification."
      ]
    },
    {
      id: "tb529",
      date: "Dec 8",
      title: "Today tells the office to award a closed auction",
      summary: "An auction that had stopped taking bids with sealed bids on it never appeared in Today's Needs you now list, because the queue only looked for an auction the office had already closed by hand. It is raised by the close time now, so the office has a line telling them to pick the winner.",
      points: [
        "Today \xB7 Needs you now: the award item only looked for the stored closed status, and nothing closes an auction window on its own \u2014 the office closes it by awarding it. An auction that had run out of time with bids on it stayed out of the queue, so nothing told the office to award it.",
        "The item now follows the close time: an auction whose window has passed with sealed bids on it reads Award WO-xxxx, bidding has closed, with the Award button and a link to the job file.",
        "An auction the office already marked closed by hand still appears exactly as before, and a job that already has a winner is left alone.",
        "The line counts toward the Needs you tile and the card's open badge at the top of Today, the same way every other item does."
      ]
    },
    {
      id: "tb528",
      date: "Dec 8",
      title: "Every auction screen follows the close time",
      summary: "An auction that had stopped taking bids kept reading as open on the trade pages, the customer's portal, the sales desk, the office tiles and the map. They all follow the close time now, and a closed auction stays in the customer's portal marked Bidding closed until the office awards it.",
      points: [
        "Trade pages: the Bidding now counter on all fifteen trade pages counted the stored status \u2014 and the job's own open status on top of it. It counts auctions still taking bids.",
        "Customer portal: an auction that had closed but was not yet awarded fell out of the customer's list entirely, so their job vanished from the portal. It stays now, marked Bidding closed, until the winner is chosen.",
        "Sales desk and customers: a customer's stage chip said In auction, and a won sales room said live in the auction, after the window had closed. Both follow the close time now, and the room offers Post to auction again.",
        "Office: the Work orders tile on Admin edit and the support assistant's answer about a customer's job now check the close time too.",
        "Map: the In auction chip, legend and pin count no longer include auctions whose window has ended \u2014 the pin's own line already said Auction ended \u2014 waiting for award.",
        "Job file: an auction whose window has ended now offers Close & award on the Work order step, where the button used to disappear."
      ]
    },
    {
      id: "tb527",
      date: "Dec 8",
      title: "A finished auction stops reading as open",
      summary: "Once an auction's window has passed, the office auction list still called it open until something closed it. It now reads Bidding closed, the same wording the job page uses, and the support counters count only auctions still taking bids.",
      points: [
        "Admin \xB7 Auctions & bids: the badge read the stored status, so an auction whose close time had passed still said open \u2014 while the job page for that same auction already said Bidding closed.",
        "The badge and the line under the posted price now follow the close time: Auction open while the window is running, Bidding closed once it has passed, until the office closes and awards the auction.",
        "Support: the Open auctions counter counted the stored status, so it included windows that had already closed. It now counts only auctions still taking bids.",
        "Auction cards, the auction feeds and the job pages already checked the close time, and are unchanged."
      ]
    },
    {
      id: "tb526",
      date: "Dec 8",
      title: "A crew can open a job file again",
      summary: "Opening a job from a crew login sent the crew back to My crew, so Log daily progress and Safety papers looked like dead buttons. The job file opens now, cut for the crew: the work, the papers and the log, with no prices on it.",
      points: [
        "Crew \xB7 job file: the job route was not on a crew login's allowed list, so every job link was sent home to My crew. The job file and its buttons could not be opened at all.",
        "The crew's job file shows today's work with the installed count and the progress bar, today's safety sign-off with the fall-protection and site plans, the daily log entries and who is on site today.",
        "Log daily progress, Safety papers, Check in on site, Send a photo, Show the code and Job chat sit at the top of it. A note says the log opens once the crew has signed today's papers.",
        "No prices on it: no rates, bids, fees, invoices or margins. A job that is not the partner's own reads Not on your crew's list, with a way back to Jobs in progress.",
        "Checked afterwards at phone width on the live build: three crew job files with their buttons, the safety papers and the log, plus the crew tab sweep."
      ]
    },
    {
      id: "tb525",
      date: "Dec 7",
      title: "The Today pill stops contradicting the headline",
      summary: "The pill said Caught up on a screen whose headline said 2 things need you. It counts unread notices, not work, so it now says No new notices, or how many notices are new.",
      points: [
        "Today: the green pill next to the greeting said Caught up whenever there were no unread notices \u2014 even when the headline underneath counted two jobs that needed a decision. The two read as a contradiction.",
        "The pill now says No new notices when the inbox is clear, and 3 new notices (or 1 new notice) when it is not, so it describes the notices rather than the work.",
        "Wording only: the greeting, the headline, the counters, the layout and every screen behind them are unchanged.",
        "Checked afterwards at phone width on all four roles' Today screens, with the pill measured against the edge of its card."
      ]
    },
    {
      id: "tb524",
      date: "Dec 7",
      title: "The crew's Jobs and Active tabs open a real job list",
      summary: "Both tabs used to land on My crew, because both screens belonged to the office. Jobs lists every job the partner won, Active the ones on the go, and the caught-off pill on Today fits now.",
      points: [
        "Crew \xB7 Jobs: the tab asked for the office work-orders screen, which a crew login is not allowed to open, so it fell back to My crew. It lists the partner's own jobs now \u2014 address, job number, city and trade \u2014 newest first, each row opening the check-in page for that job.",
        "Crew \xB7 Active: same dead end, same fix. It lists the jobs still on the go with the installed count, a progress bar and whether you are checked in today, and the finished ones stay under Jobs.",
        "Crew \xB7 Today: the green Caught up pill ran 32px past the right edge of a 390px phone and lost its last letters with nothing to scroll to. The greeting badges wrap onto a second line instead.",
        "Crew screens only: the office, partner and homeowner screens are unchanged, and the crew still sees no prices, fees or invoices.",
        "Walked on a phone-width screen afterwards: both tabs, the check-in page each row opens, and Today at 390px."
      ]
    },
    {
      id: "tb523",
      date: "Dec 6",
      title: "Two pop-up lines stop being cut off on a phone",
      summary: "A search result's second line and one long name in the product picker were sliced short. Both show in full now, on two lines.",
      points: [
        "Search everything: each result's second line, the email, address or trade, ended in \u2026 after a few words on a phone. It reads on two lines now.",
        "The product and material picker: one long product name was trimmed by a few pixels. Option names wrap onto a second line instead.",
        "Phone widths only; the desktop windows are unchanged.",
        "Every pop-up the five roles can open was walked on a phone-width screen afterwards: the bell, the install prompt, search, the document upload, the dispute forms, the share sheet, contract signing and the pickers."
      ]
    },
    {
      id: "tb522",
      date: "Dec 6",
      title: "The inbox preview and a Messenger subject read on two lines",
      summary: "Both stopped at one short line with an ellipsis. They take two lines now, so you can tell what the note or the thread is about before opening it.",
      points: [
        "Inbox: the release note's preview used to end after a few words. It shows two lines of what the build changed.",
        "Messenger: a thread's subject in the list reads on two lines instead of stopping part-way through.",
        "Both still shorten with \u2026 when the text runs past two lines, and the full text is on the screen you open.",
        "Nothing else changed in this build; the screens were walked on a phone-width screen afterwards."
      ]
    },
    {
      id: "tb521",
      date: "Dec 6",
      title: "Two office controls stop cutting their own labels",
      summary: "On a phone the estimator's Add measurements & photos button and the work order equipment picker were cut short. Both show in full now.",
      points: [
        "Estimator: Add measurements & photos needed 324px of text in a 320px button and lost its last letters, without an ellipsis to show for it. The button now wraps onto a second line.",
        "Work orders: the equipment picker's placeholder was squeezed onto one line and ended at lift\u2026 The whole line shows now, and a longer placeholder still fits.",
        "The one-line previews in the inbox and the Messenger thread list still end in \u2026 on purpose: they are previews, and the full note or subject is one tap away.",
        "Every screen the office can open, 97 of them, was walked on a phone-width screen afterwards, at the top and the bottom of each."
      ]
    },
    {
      id: "tb520",
      date: "Dec 6",
      title: "The homeowner's device address and referral link stop being cut off",
      summary: "Two homeowner spots sliced their text at the edge of the card on a phone, because the site address is one long word. They now fold the address and stay inside.",
      points: [
        "Privacy and account: the page lists the device you are signed in on, with the site address under it. On the live address that one line pushed every row on the list about 130px past its card and the card clipped it. The rows now let the address break and shrink back to the card.",
        "Refer a friend: the card prints your own link so you can send it on. The link is a long address, and the card was cutting about 134px off it. It now folds onto the next line instead.",
        "Every screen a homeowner can open, 25 of them, was walked on a phone-width screen afterwards, at the top and the bottom of each screen, with the live address in place.",
        "Nothing else moved: office, partner and crew screens were unchanged in this build."
      ]
    },
    {
      id: "tb519",
      date: "Dec 6",
      title: "The partner's shortcuts open on the partner's own jobs",
      summary: "Two partner screens stopped on an error and five shortcuts said \"not found\". They now load in full, and each shortcut lists the partner's own work to pick from.",
      points: [
        "Roofing portal: a partner's Roofing screen stopped on \"That screen hit an error\" where the market figures had not been filled in. It loads in full again.",
        "Support: the partner's Support page stopped where the account preferences were missing. It opens again, and the suggestion buttons wrap onto a second line instead of being cut short.",
        "Partner card, customer, job, contract and partner agreement: each shortcut carried no job, so it said it could not find one. Every one now lists the partner's own work, one tap each.",
        "Messenger: the last message on a thread shows two lines on a phone instead of being sliced at the edge of its row.",
        "Every screen a partner can open was walked on a phone-width screen afterwards, and nothing is cut off inside a card."
      ]
    },
    {
      id: "tb518",
      date: "Dec 6",
      title: "The crew's Auctions, Check in and Job chat open instead of dead-ending",
      summary: "Three screens a crew member reached from their own shortcuts showed an error or a not-found card. They now open on the crew's own jobs.",
      points: [
        "Auctions: a crew member's auction feed stopped on \"That screen hit an error\" on a phone, because the swipe cards asked for a bid that had never been worked out. The feed loads in full again, with your bid shown only where you have one.",
        "Check in: the crew's Check in shortcut carried no job, so it said \"Job not found\". It now lists the jobs your crew is on, one tap each, and shows who is already checked in today.",
        "Job chat: the chat shortcut said \"the conversation is not available\". It now lists your crew's job chats with the homeowner, and a crew login can read and post in the thread for a job their partner won.",
        "Office and homeowner screens are unchanged: a job link that is not yours still says so in plain words."
      ]
    },
    {
      id: "tb517",
      date: "Dec 6",
      title: "The job map, Today and TradeBook stop cutting their own text",
      summary: "A crew address, the map's run sheet and the search label were sliced at the edge of their card on a phone. Each one now takes the room it needs.",
      points: [
        "On the job map, a job's address is no longer squeezed into a sliver beside its status pill: Edmonton \xB7 11821 44 Ave NW reads in full, with the pill on the line under it.",
        "The map's run sheet puts the status badge under the address, so Brooks \xB7 12 Prairie Rose Way is no longer cut at Rose.",
        "Today's search button reads \"Customer, job, quote, invoice or document\" over two lines instead of stopping at \"in\u2026\". The keyboard hint is hidden on a phone, where there is no keyboard.",
        "On TradeBook, a question waiting for an answer shows two lines instead of one, so the crew can read what was actually asked.",
        "Every screen a crew member and a homeowner can open was walked on a phone-width screen afterwards, at the top and the bottom of each screen, and nothing is cut off inside a card."
      ]
    },
    {
      id: "tb516",
      date: "Dec 6",
      title: "Seven screens stop cutting their own text off on a phone",
      summary: "A long pill, a long email or a pair of buttons now folds onto its own line instead of being sliced at the edge of its card.",
      points: [
        "The estimator's Quick estimate and In-depth estimate buttons stack full width, so the second one is no longer cut to \"In-depth est\u2026\".",
        "The partners portal places by trade, the owner dashboard figures, subscription revenue, the roofer olympics meet card and the scope-of-work folds all let their pills wrap onto a second line instead of running past the card edge.",
        "On the welcome screen a long email wraps under its label rather than being clipped at the card border, and the welcome split keeps one column inside the card.",
        "Every screen in the app was walked on a phone-width screen afterwards, and the only things still wider than the screen are the ones meant to scroll sideways: the swipe decks, the city list on the map and the Tiger Market ticker."
      ]
    },
    {
      id: "tb515",
      date: "Dec 6",
      title: "The install offer clears the Voice button on a laptop",
      summary: "The install offer used to sit behind the Voice button in the bottom right corner of a laptop screen. It now sits just above it, with both pills reading in full.",
      points: [
        "The Install app offer is lifted clear of the Voice button on a wide screen, so neither one is hidden behind the other.",
        "It still lines up with the right edge of the page and stays out of the way of the cards behind it.",
        "On a phone nothing changes: the offer is a row at the top of the page and Voice stays in the bottom bar."
      ]
    },
    {
      id: "tb514",
      date: "Dec 6",
      title: "Install and Voice stop covering the page on a phone",
      summary: "The Install app offer and the Voice button no longer float over the cards on a phone. The offer is a row at the top of the page, and Voice is the sixth item in the bottom bar.",
      points: [
        "The Install app offer now sits at the top of the page as a full-width row, so it scrolls away with everything else instead of covering the cards near the bottom of the screen. Tapping the \u00D7 still hides it for good.",
        "Voice is now the last item in the bottom bar, beside Today, Jobs, Quotes, Money and Menu, with the same microphone and label. It opens the same Reno voice panel and still lights up while it listens.",
        "The bottom bar now spreads evenly across however many items it holds, instead of always being split five ways.",
        "On the public preview page, where there is no bottom bar, the Voice button no longer floats over the trade buttons on a phone.",
        "On a laptop the install offer and Voice are unchanged: they still sit at the bottom right of the screen."
      ]
    },
    {
      id: "tb513",
      date: "Dec 6",
      title: "The crew board, the books, safety and access on a phone",
      summary: "The crew portal, accounting, health and safety and people and access all fit a phone screen, with every table reading as one labelled card per row.",
      points: [
        "Every table on the accounting tabs \u2014 banking, journal, budgets, profit and loss, balance sheet, job costing, month-end, GST, T5018 and statements \u2014 turns into one labelled card per row instead of running past the card.",
        "The money figures in the accounting stat cards shrink to fit, so $40,350.00 reads in full instead of being cut off at the edge.",
        "The crew portal's partner crews board, the people and access tables and the health and safety trade table stack the same way, and the three counts on people and access go one under the other.",
        "A phone now does this on its own: any table that does not fit its card becomes labelled cards, using its own column headings."
      ]
    },
    {
      id: "tb512",
      date: "Dec 6",
      title: "The rest of the office on a phone",
      summary: "The customer book, the customer file, the work orders, the invoices and the owner's morning all fit a phone screen, with nothing squeezed or running off the edge of a card.",
      points: [
        "Every work order turns into one labelled card per job, with the address, the escrow figures and the buttons all on their own lines.",
        "Every document and invoice turns into one labelled card per file, with the six actions wrapping under the details instead of pushing the row off the screen.",
        "The owner's morning mini cards drop the count under the icon instead of running past the card edge, and a job with no product on file says Roofing system rather than undefined."
      ]
    },
    {
      id: "tb511",
      date: "Dec 6",
      title: "Payroll on a phone",
      summary: "The checklist, the tables and the tabs now fit a phone screen, with nothing squeezed or cut off at the edge.",
      points: [
        "Each filing on the year-end checklist has its own tick, its figures and its due date, on lines that do not crush together.",
        "Every payroll table turns into one small card per row, with each amount named, so nothing has to be swiped sideways.",
        "All six payroll tabs wrap onto the screen instead of the last two hiding off the edge.",
        "Dashes, dots and dollar figures read properly again."
      ]
    },
    {
      id: "tb510",
      date: "Dec 6",
      title: "The year-end filing checklist",
      summary: "The T4 slips, the T4 summary and every PD7A for the year are ticked off in one place, with due dates and anything late called out.",
      points: [
        "The T4 slips, the T4 summary and the CRA account sit together, with what is in each box.",
        "Every month of the year has its own PD7A line, with what to remit and the due date; months with no pay say nothing to do.",
        "A progress bar shows how much is ticked, and anything past its due date is marked late.",
        "Ticks are kept with the office records on the server, so they stay ticked on any phone or laptop."
      ]
    },
    {
      id: "tb509",
      date: "Dec 6",
      title: "The accountant's review pack",
      summary: "The year's register, the T4 summary and the PD7A month by month, in one pack, with the figures checked and a sheet to print.",
      points: [
        "Every person on every saved pay run is in the year's register, and voided runs are left out.",
        "The T4 summary carries every box the CRA asks for, and each person has a year to date to tie to their slip.",
        "The PD7A has a line for every month, with the 15th of the next month as the due date, and the twelve add up to the year.",
        "The pack checks itself, then prints a sheet for the accountant."
      ]
    },
    {
      id: "tb508",
      date: "Dec 6",
      title: "Add or drop a person on a pay run",
      summary: "A correction to a saved run can put someone on it or take them off, and the run is worked out again for the people left ticked.",
      points: [
        "Every person on the payroll is listed on the correction with a tick, so nobody has to be paid twice or by mistake.",
        "The run keeps who it paid, and a correction only pays the people left ticked.",
        "The hours can still be put right in the same correction, and a run needs at least one person on it.",
        "The T4s and the PD7A follow the corrected run straight away."
      ]
    },
    {
      id: "tb507",
      date: "Dec 6",
      title: "Correct or void a pay run",
      summary: "A saved pay run can be put right, worked out again in place, or voided with a reason and kept on file.",
      points: [
        "Edit a saved run to change the period or put the hours right, and the office works it out again over the same run.",
        "One copy of the run before the correction stays on it, so a wrong change can be seen.",
        "Voiding keeps the run on file with the reason, but takes it out of the T4s and the PD7A and stops it counting toward the year.",
        "A voided run can be restored, and the T4s and the PD7A pick it up again."
      ]
    },
    {
      id: "tb506",
      date: "Dec 6",
      title: "Payroll, T4s and the PD7A",
      summary: "The people on the payroll, a pay run with 2026 CPP and EI, the year's T4s and the month's PD7A remittance, all worked out by the office.",
      points: [
        "Add each person with an hourly rate or a salary, and stop them when they leave.",
        "A pay run works out gross, CPP, CPP2, EI, federal and Alberta tax and net for every person, and stops CPP and EI at the year's maximum.",
        "The T4 slips add the year up with boxes 14, 16, 16A, 18, 22, 24, 26 and 26A, and the employer shares.",
        "The PD7A carries both CPP and EI shares and the income tax held back, falling due on the 15th of the next month.",
        "Only the owner can run payroll, and the figures come from the office, so every phone reports the same numbers."
      ]
    },
    {
      id: "tb505",
      date: "Dec 6",
      title: "The phone keeps its own copy in parts",
      summary: "The rest of the office is kept in the quick copy, and the customers, jobs and invoices each in their own record, so opening reads the small part first and the big lists follow.",
      points: [
        "An older whole copy is split once on first open, with nothing to re-enter.",
        "Opening reads the rest of the record first; the customers, jobs and invoices follow from their own records.",
        "The reset that fills in sample records waits for the real ones, so a reload does not double the customers.",
        "If the big lists cannot be read back yet, nothing writes over them and nothing is sent to the server."
      ]
    },
    {
      id: "tb504",
      date: "Dec 6",
      title: "The office opens a page at a time",
      summary: "Opening the office asks for the rest of the record, then the customers, jobs and invoices a page each, so a phone with hundreds of staff gets smaller answers sooner.",
      points: [
        "The rest of the record arrives first, with a count of each large list.",
        "Customers, jobs and invoices arrive two hundred at a time, page after page.",
        "If paging is unavailable, the whole office is still taken the old way, so nothing breaks."
      ]
    },
    {
      id: "tb503",
      date: "Dec 6",
      title: "A phone sends only what changed",
      summary: "Each save now carries only the parts of the office that changed since the last one, instead of the whole saved state.",
      points: [
        "Working in the books no longer re-sends the customers, jobs and invoices.",
        "Everything not sent is left exactly as it is on the server, so another person's work is never overwritten.",
        "Two staff on two different jobs still both save cleanly."
      ]
    },
    {
      id: "tb502",
      date: "Dec 6",
      title: "People & access opens a page of the staff list at a time",
      summary: "Twenty-five staff accounts at a time, with the count shown below the list, so a company with hundreds of staff opens the page quickly on a phone.",
      points: [
        "The page draws the first twenty-five accounts and says Showing 25 of 240 staff accounts.",
        "Show the next brings the next twenty-five in without leaving the page.",
        "The page you were on is kept when the phone reloads."
      ]
    },
    {
      id: "tb501",
      date: "Dec 6",
      title: "Customers, jobs and invoices are rows of their own",
      summary: "Each customer, job and invoice is saved on its own, so two staff on two different jobs both save cleanly and only the same job ever clashes.",
      points: [
        "A save writes only the rows that changed, instead of the whole office.",
        "A change someone else made to a job you never touched is kept, not overwritten.",
        "The office tells you by name when two people changed the same job, and a backup still restores every job, customer and invoice."
      ]
    },
    {
      id: "tb500",
      date: "Dec 6",
      title: "A sign-in no longer rewrites the office record",
      summary: "Each sign-in is a small row of its own, so hundreds of people signing in at once no longer rewrite the company's data or bump into each other.",
      points: [
        "Signing in writes one small row, and signing out removes it, instead of saving the whole office each time.",
        "Sign-ins made before this build keep working until they expire, so nobody is signed out by the change.",
        "Removing a staff account still ends every open session for it, in the row and in the record alike."
      ]
    },
    {
      id: "tb499",
      date: "Dec 6",
      title: "Progress pictures live apart from the office record",
      summary: "A picture sent from a phone is kept as its own file, and the record holds only its address, so photos no longer make every save slower.",
      points: [
        "A progress picture is written once as its own file on the first save after it arrives, and the record keeps only the address.",
        "The job, the homeowner's portal and the end of day email all show the picture exactly as before.",
        "The end of day email fetches the picture from its address to attach it, so nothing that already worked changes."
      ]
    },
    {
      id: "tb498",
      date: "Dec 6",
      title: "The office keeps backups you can put back",
      summary: "A copy of the office record is kept every hour and once a day, and the owner can restore any copy from the Import & bulk edit desk.",
      points: [
        "A copy is taken on the next save after the hour turns, and once a day, with the last two days of hours and the last thirty days kept.",
        "Back up now takes a copy on demand; See the backups lists them newest first with the size of each.",
        "Restoring a copy puts the customers, jobs, invoices and books back to that moment and leaves every sign-in alone, so nobody is locked out."
      ]
    },
    {
      id: "tb497",
      date: "Dec 6",
      title: "Job specification names the price either side of the auction",
      summary: "A job in progress shows its address and, once awarded, the price per bundle before and after the auction, the pay to the contractor and the customer's auction savings.",
      points: [
        "Job specification starts with the address, city and postal code.",
        "The before-auction rate and the winning after-auction rate sit side by side, per bundle.",
        "The pay to the contractor and the customer's savings are on the same card, and only the office sees the savings."
      ]
    },
    {
      id: "tb496",
      date: "Dec 6",
      title: "The crew portal fits a phone with four jobs",
      summary: "My crew keeps its shape on a phone with three or four jobs: each job holds its address and number on one wrapping line, with the customer links under it.",
      points: [
        "Each job shows its address and work order number together, wrapping instead of running past the card.",
        "Customer progress, Customer documents and Contracts sit under each job, one job at a time.",
        "The card fits a 390, 375 and 360 wide phone, and no link runs off the screen."
      ]
    },
    {
      id: "tb495",
      date: "Dec 6",
      title: "Every crew job has its own customer links",
      summary: "My crew lists the customer progress and document links for every job on the board, not only the first one, and the links hold up on a phone.",
      points: [
        "Your Tiger Striped portal lists Customer progress, Customer documents and Contracts for each job assigned to you.",
        "Each job sits on its own line with its address, so a crew with two jobs has both.",
        "On a phone the crew opens the same progress page, with the same figure, that the homeowner sees."
      ]
    },
    {
      id: "tb494",
      date: "Dec 6",
      title: "A longer opening sting, and a crew portal with the lot",
      summary: "The opening sound runs longer and comes back every ten minutes while the app is open, and a crew login now has its own Tiger Striped portal with the customer-side job pages, TradeSbook, the market and more.",
      points: [
        "The opening sting is longer, plays as the app opens, and repeats every ten minutes.",
        "My crew has a Your Tiger Striped portal card with Today, TradeSbook, the market, the map, the auction feed and the job's customer pages.",
        "A crew login opens the progress and photos, documents, contracts and quote portal, without prices, fees, invoices or the books."
      ]
    },
    {
      id: "tb493",
      date: "Dec 6",
      title: "Progress links, picture previews and portal replies",
      summary: "Emails carry the link to the homeowner's progress page, pictures show before they are sent, the homeowner can take a photo and ask about a picture, and the office sees the portal replies.",
      points: [
        "The customer message and end of day emails carry the progress page link.",
        "Pictures picked for a crew photo form show in the form before sending, with a remove button.",
        "The homeowner's reply box now opens the camera, and each picture has Ask about these pictures.",
        "The office view of the customer progress page shows the homeowner's replies."
      ]
    },
    {
      id: "tb492",
      date: "Dec 6",
      title: "File today's photos from Crew tools",
      summary: "Crew tools has a new File today's photos button, so the crew can open the daily photos form and take the pictures with the camera on a phone.",
      points: [
        "File today's photos sits beside Update customer and End of day progress in Crew tools.",
        "It opens the daily photos form, where Add a picture opens the rear camera on a phone.",
        "The pictures are saved on the job and show on the homeowner's progress page."
      ]
    },
    {
      id: "tb491",
      date: "Dec 6",
      title: "Every crew photo form opens the camera",
      summary: "The customer update form and the daily photos form now use the same Add a picture button as the end of day form, so the camera opens on a phone on every one of them.",
      points: [
        "Add a picture on the customer update and daily photos forms opens the rear camera on a phone.",
        "From your photos beside it picks pictures already on the phone.",
        "The end of day form and the job chat work the same way."
      ]
    },
    {
      id: "tb490",
      date: "Dec 6",
      title: "The crew can take the end of day pictures on the spot",
      summary: "The end of day progress form now opens the camera on a phone, right where the pictures are filed after the day's work.",
      points: [
        "Add a picture on the end of day form opens the rear camera on a phone.",
        "From your photos beside it picks pictures already on the phone.",
        "The pictures still carry the day they were taken and go by email to the office and the homeowner."
      ]
    },
    {
      id: "tb489",
      date: "Dec 6",
      title: "The crew can take the photo on the spot",
      summary: "On a phone, Add a picture opens the camera on the job and in the job chat, so the crew takes the photo of the problem right there. From your photos still picks one already on the phone.",
      points: [
        "Add a picture opens the rear camera on the job card and the job chat.",
        "From your photos beside it still picks a picture already on the phone.",
        "On a desktop the camera button opens the usual file picker."
      ]
    },
    {
      id: "tb488",
      date: "Dec 6",
      title: "A chat message can carry a picture",
      summary: "The crew and the homeowner can attach a photo to a message, so a reply can show the problem instead of describing it.",
      points: [
        "An Add a picture button sits beside the message field on the job and in the customer portal.",
        "The picture shows in the conversation, on the job and in the portal.",
        "The other side gets the picture attached to the email."
      ]
    },
    {
      id: "tb487",
      date: "Dec 6",
      title: "The homeowner can reply from their portal",
      summary: "The conversation works both ways: the homeowner types a reply beside the daily log, and the crew gets it on the job and by email.",
      points: [
        "A typing field and a send button sit on the homeowner's progress page.",
        "The crew gets the reply by email, with a notice on the job.",
        "Each side sees the whole conversation, and the homeowner's messages never go to the office owner."
      ]
    },
    {
      id: "tb486",
      date: "Dec 6",
      title: "Type a message to the homeowner on the work order",
      summary: "The work order now has a real conversation: type in the field and send. The homeowner gets the message in their portal and by email.",
      points: [
        "A typing field and a send button sit in the job card, with the latest messages above them.",
        "The message lands in the homeowner's customer portal chat and the same words are emailed to them.",
        "The job keeps the whole conversation and the office can see each message was sent."
      ]
    },
    {
      id: "tb485",
      date: "Dec 6",
      title: "The progress link shows the email the homeowner was sent",
      summary: "The homeowner's progress link now carries the copy of the picture email they were sent, and a corrected day replaces that copy on the same link.",
      points: [
        "The link shows the subject, the day the pictures were taken, the pictures attached and the message.",
        "Only the homeowner's copy goes on the link, never the office owner's copy.",
        "Pressing the progress link again after a correction replaces the copy, marked updated."
      ]
    },
    {
      id: "tb484",
      date: "Dec 6",
      title: "A corrected day replaces its email and sends the new pictures",
      summary: "When the crew fixes the same day's log with new pictures, the old copy is replaced on the daily log and the new pictures are emailed again to both sides.",
      points: [
        "The daily log keeps only the newest copy of the day's email, marked Updated with the time it changed.",
        "The homeowner's portal shows the same newest copy, never the old pictures.",
        "Saving the same log again with nothing changed sends no second email."
      ]
    },
    {
      id: "tb483",
      date: "Dec 6",
      title: "The copy of the picture email sits on both sides' daily log",
      summary: "The office sees the email that went to the office owner and the homeowner, and the homeowner's portal keeps their own copy beside the day's pictures.",
      points: [
        "Each copy shows the subject, the address it went to, the day the pictures were taken and the pictures attached.",
        "The homeowner's copy never shows the office owner's address.",
        "The documents list says when the day's note was emailed to both sides."
      ]
    },
    {
      id: "tb482",
      date: "Dec 6",
      title: "The picture email now sits on the job's daily log",
      summary: "Each end of day progress entry keeps the copy of the email that went to the office owner and to the homeowner, so both sides can see it was sent.",
      points: [
        "The daily log shows the subject, both addresses, the date the pictures were taken and the pictures attached.",
        "The copy opens on the job, with the same words the email carried.",
        "The documents list says when the day's note was emailed to both sides."
      ]
    },
    {
      id: "tb481",
      date: "Dec 6",
      title: "End of day pictures, dated and emailed to both sides",
      summary: "A new End of day progress button on the work order takes the pictures, a note and the day the pictures were taken, and emails them to the office owner and the homeowner.",
      points: [
        "Pick the date the pictures were taken, so a batch filed later is dated honestly; a future date is refused.",
        "The pictures are saved on the work order, dated in the daily log and shown in the homeowner's portal.",
        "The pictures are emailed to the office owner and the homeowner with the pictures attached."
      ]
    },
    {
      id: "tb480",
      date: "Dec 6",
      title: "A partner who left the roster cannot block a job",
      summary: "A bid from a partner no longer on the roster can never win, so declining and relisting a job now drops those bids and frees the place for a partner who is still on the roster.",
      points: [
        "Declining and relisting drops the bids from partners who have left the roster.",
        "An automatic relist drops them too, so a stale bid cannot hold the board.",
        "Every bid from a partner still on the roster stays in, and changing it stays free."
      ]
    },
    {
      id: "tb479",
      date: "Dec 6",
      title: "A pay button can only be used once",
      summary: "A step that is paid shows a signed, non-selectable button, and the money actions refuse a second press on the same job.",
      points: [
        "A completed step keeps its button in place as a signed record instead of a live one.",
        "An already-paid bill, crew payment or acceptance cannot be pressed again.",
        "Change-order top-ups still work when the office raises a new bill."
      ]
    },
    {
      id: "tb478",
      date: "Dec 6",
      title: "The money held for a paid job can be released again",
      summary: "A bill paid before its escrow row was made now rebuilds that row, so the material money, the completion release, the crew payment and the receipt all work.",
      points: [
        "Only money the customer actually paid is used.",
        "The row is rebuilt when the job page opens, when the material money releases, or when an acceptance is recorded.",
        "The build now ships under its own file name, so a cached copy can no longer keep an old app on a phone."
      ]
    },
    {
      id: "tb477",
      date: "Dec 6",
      title: "Fixes now reach an installed app",
      summary: "The installed app kept the first build it ever cached, so later fixes never arrived. The build number now reaches the app shell too.",
      points: [
        "The app shell refreshes on the next visit.",
        "The old copy is deleted, not left behind."
      ]
    },
    {
      id: "tb476",
      date: "Dec 6",
      title: "A clean file still repairs a paid bill's escrow row",
      summary: "The repair that rebuilds an escrow row from money already paid now runs on a clean file too, so a paid job can still be finished.",
      points: [
        "A clean file skips the demo repairs, but never this one.",
        "Only money the customer actually paid is used."
      ]
    },
    {
      id: "tb475",
      date: "Dec 6",
      title: "A paid job gets its escrow row back",
      summary: "A bill that was paid before its escrow row was made now repairs itself, so the material money can release and the job can be finished.",
      points: [
        "The row is funded with exactly the money the customer already paid.",
        "The refund is still worked out when the job is finished and accepted.",
        "A repair runs on the next visit; it is written to the audit trail."
      ]
    },
    {
      id: "tb474",
      date: "Dec 5",
      title: "A finished job stops asking for safety papers",
      summary: "Once the work is signed off and the crew is paid, the job page no longer offers to sign today's safety papers.",
      points: [
        "The safety prompt is only for jobs that are still on the go.",
        "The step list keeps matching the money the job has already moved."
      ]
    },
    {
      id: "tb473",
      date: "Dec 5",
      title: "The yard bill opens when the material order goes out",
      summary: "A siding job no longer stops at the material step: the supplier bill is ready to pay as soon as the material order is sent.",
      points: [
        "Paying the yard now shows the bill the job was just given.",
        "The material money can leave escrow once that bill is paid.",
        "A whole siding job ran to the receipt."
      ]
    },
    {
      id: "tb472",
      date: "Dec 5",
      title: "Siding runs the same path as a roof",
      summary: "A siding job goes from the estimator to the last receipt with the same steps: measure, quote, work order, auction, invoice, escrow, crew, acceptance and receipt.",
      points: [
        "The estimator keeps the postal code the job was entered with.",
        "The siding portal prices a job per square, not per square foot.",
        "The takeoff line no longer says the squares twice.",
        "The escrow toast says what is held and what comes back at the finish."
      ]
    },
    {
      id: "tb471",
      date: "Dec 5",
      title: "The job page reads from the top",
      summary: "The address, the status and the 13 steps now sit straight under the work order card, so nothing has to be scrolled past to see what happens next. The site photos, the record links, the codes and the crew photos come after the job details.",
      points: [
        "The 13 steps stay at the very top, one at a time, in order.",
        "The site photos, the codes and the crew photos follow the job details.",
        "A whole job was run through once, from the signed order to the last receipt.",
        "The books and the customer's own pages were checked against the same records."
      ]
    },
    {
      id: "tb470",
      date: "Dec 5",
      title: "The office can record the customer's acceptance on their behalf",
      summary: "A homeowner often walks the finished job and says yes on site without ever signing in. When Tiger Striped has accepted the work, the office can now record the customer's acceptance in their name, with how they gave it, so a finished job is not stuck waiting on a signature that was already given.",
      points: [
        "Once the crew signs the job complete, the step reads Accept for the customer for sales and admin.",
        "The note asks who accepted on the customer's behalf and how: on site, by phone, by email or on paper.",
        "The record says who recorded it; it is never a yes invented for a customer.",
        "The completion money still needs both acceptances and a supplier invoice paid in full.",
        "The customer's own acceptance in their portal works exactly as before."
      ]
    },
    {
      id: "tb469",
      date: "Dec 5",
      title: "The work order opens on the next step",
      summary: "The thirteen steps now sit at the very top of a work order, above the photos and the job codes, so the next thing to do is the first thing on screen. Only that step carries a button.",
      points: [
        "Open a job and the next task is at the top of the page, with the whole order under it.",
        "Fund escrow, pay the supplier and release the material invoice each appear once, on their own step.",
        "The specification, the takeoff, the auction, the invoice and the escrow receipt follow in the same order."
      ]
    },
    {
      id: "tb468",
      date: "Dec 5",
      title: "The work order reads in order, and every copy names the savings",
      summary: "The job page now opens with the thirteen steps laid out top to bottom, from the quote to the receipt, and only the step you are on has a button. Fund escrow, pay the supplier and release material each appear once instead of on three different cards. The 4% rate saving and the 3% profit share are named with their percentages on the invoice, the receipt, the PDF and the crew update email.",
      points: [
        "The thirteen steps read down the page in order, with the next one highlighted at the top.",
        "Fund escrow, pay the supplier and release the material invoice each appear once, on the step they belong to.",
        "Invoices, receipts and the PDF name the auction saving, the 4% rate saving and the 3% profit share.",
        "The crew's update email to the homeowner now carries the same savings.",
        "The material estimate explains why the takeoff subtotal and the supplier invoice differ: one is before GST and the other adds 5%.",
        "Escrow still releases only in order, and the material invoice is the same figure on the job and in the escrow register."
      ]
    },
    {
      id: "tb467",
      date: "Dec 5",
      title: "Every card on the public site does something",
      summary: "We pressed every button and card on the pages you can browse without signing in. Share, Send feedback and Install app all worked. Reno's tour invitation was the odd one out: its Show me button was refused there and the portal tour cannot run until you sign in, so it now offers Sign in instead.",
      points: [
        "Share opens the share sheet with a link, an email, a text and the usual apps.",
        "Send feedback opens the form and the note is kept as a guest, with this browser.",
        "Install app opens the step-by-step guide on any browser.",
        "Reno's tour invitation now offers Sign in to a visitor; Not now still waves it away, and the site remembers.",
        "Signed in, the invitation, Show me and the Learn button behave exactly as before."
      ]
    },
    {
      id: "tb466",
      date: "Dec 5",
      title: "Not now waves Reno's tour invitation away on the public site",
      summary: "Reno offers the guided tour a couple of seconds after a public page opens. Its Not now button was treated like any other action on a signed-out page and refused, so the card flickered and stayed. The button now works there, and the site remembers the answer.",
      points: [
        "Not now waves the tour invitation away while you browse without signing in.",
        "The card stays gone on the next public page and on your next visit.",
        "Nothing else on the public pages changed: buttons that would change a record still ask you to sign in.",
        "Signed in, the invitation and the Learn button behave exactly as before."
      ]
    },
    {
      id: "tb465",
      date: "Dec 5",
      title: "Your invoice and receipt show the bill, your savings and the refund",
      summary: "The invoice and receipt a customer opens from their documents page listed the bill and the savings, but the receipt never named the refund, and the invoice kept quiet about the refund until the money had already moved. Both now carry the bill, the savings and the refund, worded for the day the customer reads them.",
      points: [
        "The invoice opened from your documents page says what will be refunded at completion before you pay into escrow.",
        "Once the job is finished, the invoice and the receipt name the refund that came back for your savings.",
        "The receipt now shows the escrow activity: what you paid in, the refund and the net paid.",
        "The bill, the savings and the refund read the same on your documents page, the invoice, the receipt and the escrow statement."
      ]
    },
    {
      id: "tb464",
      date: "Dec 5",
      title: "Your home savings card keeps its money whole on a phone",
      summary: "The savings card on the customer's home page showed the bill, the savings and the refund, but on a phone every money figure broke across two lines and the badge beside the heading could run past the edge of the card. On a small screen each figure now keeps a whole line of its own, the label wraps around it, and a longer badge wraps inside the card.",
      points: [
        "The bill, the auction saving, the other discounts and the refund stay on one line each on a phone.",
        "A long row label wraps above its figure instead of squeezing the money in half.",
        "The badge beside the heading wraps inside the card instead of running off the side.",
        "The figures and the card on a computer are unchanged."
      ]
    },
    {
      id: "tb463",
      date: "Dec 5",
      title: "Your documents page shows the bill, your savings and the refund",
      summary: "A finished job's documents page listed the invoices and, deeper down, the escrow statement, so the bill, the savings and the refund were only together in that one block. The page now states them at the top for the finished job: the bill for the job, the savings added on top and the refund that comes back at completion.",
      points: [
        "For a finished job, the documents page names the bill for the job, your savings added on top and the refund at completion.",
        "The figures come from the same data as the escrow statement, so the page and the statement agree.",
        "The statement and its PDF are unchanged below; the top of the page just says the same three things.",
        "A job that is still running keeps the page as it was, with its invoices and receipts."
      ]
    },
    {
      id: "tb462",
      date: "Dec 5",
      title: "Your home page shows the bill, your savings and the refund",
      summary: "The customer's home page showed the savings but never what they were saved against, so the bill and the refund were only on the quote and the escrow statement. The savings card now starts from the bill for the customer's finished jobs, then shows the auction saving, the other discounts and the refund that comes back at completion.",
      points: [
        "The savings card on your home page shows the bill for your finished jobs.",
        "Your auction saving and any other Tiger Striped discounts are itemised under it.",
        "The refund that comes back to you at completion, your savings plus GST, is named on the card.",
        "The card explains that the savings are added on top of the bill when you pay into escrow."
      ]
    },
    {
      id: "tb461",
      date: "Dec 5",
      title: "The pay sheet shows the bill, your savings and the refund",
      summary: "Before paying into escrow, the customer's pay sheet listed the bill, the savings as money off and the price in separate places, so the refund at completion was easy to miss. It now says it plainly, on a computer and on a phone: the bill when the work is finished, the savings added on top, the price that goes into escrow and the refund that comes back.",
      points: [
        "The pay sheet shows the bill when the work is finished, your savings added on top and the price that goes into escrow.",
        "The refund that comes back to you at completion is named on the same sheet.",
        "The same four lines show on a phone, so the sheet reads the same in your hand.",
        "A change order top-up and a payment on signing keep their own simpler sheet."
      ]
    },
    {
      id: "tb460",
      date: "Dec 5",
      title: "Your quote page shows the bill, your savings and the refund",
      summary: "The quote page listed the work price, the savings and the total, but it never said that the savings are added on top of the bill when you pay into escrow and then come back to you at completion. It now says it plainly, with the bill, the savings, the price that goes into escrow and the refund, and the signed copy says the same.",
      points: [
        "The quote page shows the bill when the work is finished, your savings added on top and the price that goes into escrow.",
        "The refund that comes back to you at completion is named on the same page.",
        "The signed quote you keep carries the same lines, so the copy and the page agree.",
        "The quote summary says the savings come back at completion instead of only showing them as money off."
      ]
    },
    {
      id: "tb459",
      date: "Dec 5",
      title: "Your escrow statement shows the bill, the savings and the refund",
      summary: "The escrow statement only listed money moving in and out, so a customer had to open the invoice to work out what the bill was or how much of it was their own savings. The statement, on screen and as its PDF, now starts from the bill for the job and adds the customer's savings on top, then shows the price that went into escrow and the refund that comes back at completion.",
      points: [
        "The statement shows the bill for the job, your savings added on top and the price that went into escrow, so the three figures add up.",
        "The refund from those savings shows on the statement once the job is finished and accepted.",
        "The statement PDF carries the same rows as the screen, so the file and the page match.",
        "The exact supplier invoice, the material payout and the money still held are unchanged."
      ]
    },
    {
      id: "tb458",
      date: "Dec 5",
      title: "Every customer's invoice and receipt PDFs show the savings on top of the bill",
      summary: "The customer's invoice PDF was only showing the price on the signed quote once they had already paid into escrow, so a bill issued before any money moved showed no savings, no refund and no net figure. Both PDFs now show the bill plus the customer's savings, the refund those savings bring at completion and the net price, whether the job came through the auction or the customer is paying the standard price.",
      points: [
        "The invoice PDF now adds the customer's savings on top of the bill, including a bill sent before any money has moved.",
        "Paying into escrow files a copy of the invoice PDF beside the receipt, so the customer keeps both with the same figures.",
        "A customer paying the standard price sees the same savings, refund and net price as one who won a lower price at the auction.",
        "The wording changes with the stage: what goes into escrow, what comes back at completion, and what was paid in."
      ]
    },
    {
      id: "tb457",
      date: "Dec 5",
      title: "The finished invoice and receipt PDFs show what was saved",
      summary: "When the job is finished and accepted, the customer's documents now include a final invoice PDF and a receipt PDF that both show the quote price paid into escrow, the savings refunded at completion and the net paid. Before this the invoice PDF had no escrow figures at all, so the refund could only be seen on screen.",
      points: [
        "The final invoice PDF shows the quote price paid in, the refunded savings and the net paid, next to the bill it settles.",
        "The receipt PDF shows the money received, the refunded savings and the net paid, so the two documents add up.",
        "Releasing the escrow files the final invoice PDF beside the receipt, so the customer keeps both copies.",
        "The payment into escrow and the release rules from tb456 stay."
      ]
    },
    {
      id: "tb456",
      date: "Dec 5",
      title: "The quote price is paid into escrow and the savings come back",
      summary: "Escrow is now funded at the price on the customer's signed quote, not the lower bill after the auction. When the job is finished and both the customer and Tiger Striped accept it, the difference is refunded to the customer with the final receipt. The office job card shows the refund and the net income as a percentage of the bill.",
      points: [
        "The customer funds the quote price into escrow, so a job is never paid in and then asked for more after the auction.",
        "At completion the savings above the finished bill are refunded to the customer, with the refund line on the escrow receipt.",
        "The office result card shows the refund from escrow, change orders added and the net income as a share of the bill.",
        "The customer's savings card and escrow statement show the amount refunded; the escrow rules from tb455 stay."
      ]
    },
    {
      id: "tb455",
      date: "Dec 5",
      title: "The invoice shows the customer what they saved",
      summary: "When the full invoice is paid into escrow, the sheet the customer pays from now lists the money saved with a total: the auction saving, the rate cuts and the profit share. Before this, only the office invoice, the invoice PDF and the receipt carried those figures, so the customer could not see why the escrow amount was lower than the quote.",
      points: [
        "The customer's escrow payment sheet lists each saving and the total saved, above the subtotal and GST.",
        "The figures match the invoice PDF, the receipt and the office invoice, and they stay off the bill when there is nothing saved.",
        "Paying into escrow, the change order top-up and the release on completion work as they did in tb454."
      ]
    },
    {
      id: "tb454",
      date: "Dec 5",
      title: "A seat learns why its code cannot arrive",
      summary: "A sales seat can open the password page on a phone and it says Your account, not Owner account. What it could not do is get a code: the site still sends through Resend's shared test sender, which only reaches the office owner's inbox, and the page showed that raw provider refusal. The page now says plainly what is wrong and what fixes it \u2014 verify the company domain in Resend, or connect the office mailbox \u2014 instead of quoting the provider.",
      points: [
        "The sales seat sees the password page at phone size from the menu, labelled Your account.",
        "Asking for a code now answers in plain words when the shared test sender cannot reach that address.",
        "The owner's own inbox still gets its six-digit codes; the reset page from tb452 is untouched."
      ]
    },
    {
      id: "tb453",
      date: "Dec 5",
      title: "The password page opens while signed in",
      summary: "A signed-in person can now open the password page from the sidebar, not only as the wall after a one-time code. It asks for the current password, sends a six-digit code to the email on the account, and replaces the password with it. The device's own copy of the password is replaced at the same time, so the old password stops working there instead of lingering on that phone. The seat's plain-words message from tb454 stays.",
      points: [
        "Password & sign-in in the sidebar opens the page at #/change-password while you are signed in.",
        "The page asks for your current password, sends its code to the email on the account, and works for the administrator, a sales associate and a partner.",
        "A successful change replaces the copy kept on the device too, so the old password no longer signs in on that phone or laptop.",
        "The four doors, the real email codes and the signed-out reset from tb452 stay."
      ]
    },
    {
      id: "tb452",
      date: "Dec 5",
      title: "A forgotten password works signed out",
      summary: "The reset panel now opens before anyone is signed in. The public preview guard was turning the four reset actions away on the sign-in pages, so the six-digit code was never sent; opening the panel, sending the code, creating the owner account and setting the new password are now allowed from a signed-out page. Real email is connected too: the code leaves through Resend and reaches the inbox on the account. The signed-in password page from tb453 stays.",
      points: [
        "\"Forgot your password?\" on either sign-in page opens the reset panel while signed out instead of showing the public preview note.",
        "The send-my-code button, the owner setup and the reset submit all run from a signed-out page, so a forgotten password can be recovered before signing in.",
        "The site sends real email through Resend: the six-digit code reaches the inbox on the account, and a full reset was walked end to end.",
        "The four doors, the same picture at the top and the email-only code from tb451 stay."
      ]
    },
    {
      id: "tb451",
      date: "Dec 5",
      title: "One sign-in, four doors",
      summary: "The sign-in is rebuilt around one calm card with the same picture at the top: a Customer, Sales associate, Partner and Administrator door, one email and password form, and a short row of links. A forgotten password sends its six-digit code to the email on the account only, and the owner account can be created or replaced on the Administrator door with the site's private setup code. The signed-out reset fix from tb452 stays.",
      points: [
        "The four doors each say who they are for; the account behind the email still decides where a person lands, so no door hands out a role.",
        "There is one email-and-password form; the office code appears only on the Sales associate and Partner doors.",
        "A forgotten password sends its code to the email on the account, never a phone; the code lasts ten minutes and works once.",
        "The Administrator door can create or replace the owner account with the private owner setup code from the site settings; a wrong code changes nothing, and a new owner password ends older owner sessions.",
        "The same picture stays across the top of both sign-in pages, and the email-decides-the-door fix from tb449 and the staff seat on the customer page from tb450 stay."
      ]
    },
    {
      id: "tb450",
      date: "Dec 5",
      title: "Either door opens the right seat",
      summary: "A staff account now signs in from the customer sign-in page as well as the office one: the email on the account decides what opens, so a sales seat or a partner seat is never sent to the other page to find its login. The owner door also reads the company's own address before that address has been saved on the device.",
      points: [
        "A sales or partner email typed on the customer sign-in page opens that staff seat, with the seat's own name, role and number.",
        "A staff password typed at the wrong door is turned away with a wrong-password note, not a made-up customer account.",
        "The owner address is recognised on the customer page even on a device where the company's own address has not been saved yet.",
        "Both doors were walked with the owner and with a test sales seat; the email-decides-the-door fix from tb449 stays."
      ]
    },
    {
      id: "tb449",
      date: "Dec 5",
      title: "The email decides which door",
      summary: "The owner and any staff account now sign in from either sign-in page: the email on the account decides what opens, not the last tab that was tapped. The one-time code box no longer fills in the office code for an owner or a customer.",
      points: [
        "An owner who lands on the customer sign-in page signs in there with the owner email and password, and the office opens.",
        "The office sign-in recognises an owner or a staff address even when the page was showing another account type.",
        "The one-time code box only fills in 246810 for a sales or partner seat, so an owner is not sent the wrong code.",
        "The calmer sign-in layout from tb448 stays, and so do the finished-job acceptance card from tb447 and the no-invented-papers fix from tb446."
      ]
    },
    {
      id: "tb448",
      date: "Dec 5",
      title: "A calmer sign-in",
      summary: "Both sign-in screens are trimmed to one clear path: email and password, the role you are signing in with, and a short row of links for reset, guest browsing, partner sign-in and applying.",
      points: [
        "The office sign-in drops the free-weeks banner, the apply card and six stacked footnotes for one row of links.",
        "The customer sign-in drops the role buttons, the apply card and its duplicate partner form; partners and staff go through one link to the office sign-in.",
        "The test-team logins move to a closed section at the bottom of the office sign-in.",
        "The finished-job acceptance card from tb447 and the no-invented-papers fix from tb446 stay."
      ]
    },
    {
      id: "tb447",
      date: "Dec 5",
      title: "The finished job asks you for your acceptance",
      summary: "A homeowner with a second job still live in the auction now sees the finished job's acceptance card on their welcome page, with the job number on it. Paying the full invoice into escrow and the two-sided acceptance are walked end to end by the customer check.",
      points: [
        "The acceptance card is lifted out of the single project card, so another live job can never hide a finished job that is waiting on you.",
        "The card carries the job number and the address, so it is clear which property is waiting.",
        "The full invoice into escrow is tested, and the money stays held until Tiger Striped accepts too.",
        "Accepting after Tiger Striped accepts releases the completion money and files the receipt.",
        "Every customer page is walked by the new check; the insurance how-it-works section from tb445 and the no-invented-papers fix from tb446 stay."
      ]
    },
    {
      id: "tb446",
      date: "Dec 5",
      title: "The app stops inventing work papers",
      summary: "Opening the app no longer makes up safety sign-offs or progress notes for the jobs in the company. Only the first-run sample company gets the made-up papers, so a real job with nobody signed today shows the safety step as waiting, and logging bundles asks for today's papers first.",
      points: [
        "A job with no safety sign-off no longer reads as if the crew signed today.",
        "A job with no progress note no longer reads as if the crew filed one.",
        "The sample company still fills its first-run papers; a real company never gets a paper nobody collected.",
        "The crew log asks for today's safety papers before it opens, and says why.",
        "The insurance how-it-works section from tb445 and the reset wording from tb444 stay."
      ]
    },
    {
      id: "tb445",
      date: "Dec 5",
      title: "The insurance portal explains the job",
      summary: "The insurance jobs page now carries a how-it-works section: the eight steps of an Alberta claim, who does what, the deductible and the two insurance cheques, and the payment and lien clock a contractor and subcontractor work to.",
      points: [
        "The insurance portal opens with how an insurance job runs, from the claim and the adjuster to the completion certificate.",
        "The money part says plainly that the homeowner pays the deductible, the insurer pays actual cash value and then the depreciation, and the holdback is separate.",
        "The Alberta clock is written down: 28 days from owner to contractor, 14 days for a dispute, 7 days down each tier, and a 10% holdback released 60 days after completion.",
        "The paperwork list names WCB clearance, a $5M liability certificate, permits, a fall safety plan and the signed work authorization.",
        "The reset link wording from tb444 and the email and texting services from tb442 and tb441 stay."
      ]
    },
    {
      id: "tb444",
      date: "Dec 5",
      title: "The reset links say what they mean",
      summary: "The sign-in and customer links now say a code sent to you, rather than a reset code kept on file. Nothing about how a reset works changed: the shared recovery code stays gone, and a one-time code by text or email is still the only way to replace a forgotten password.",
      points: [
        "The reset links read 'Set a new one with a code sent to you'.",
        "The customer reset card is titled 'Set a new password with a code sent to you'.",
        "The shared recovery code stays gone from tb443; a one-time code by text or email remains the only way.",
        "The mailbox email path from tb442 and the texting service from tb441 stay."
      ]
    },
    {
      id: "tb443",
      date: "Dec 5",
      title: "The shared recovery code is gone",
      summary: "A forgotten password can no longer be reset with the one office-wide code. Each reset needs a fresh six-digit code sent to the person by text or email, which lasts ten minutes and works once. The old shared code is refused even though the site still carries it in its settings.",
      points: [
        "The office's shared recovery code no longer opens any account, on any of the four portals.",
        "A reset always needs a one-time code sent to the person: by text through Textbelt, or by email through the office mailbox, Resend or the postbox.",
        "The reset form says plainly that a code lasts ten minutes and works once, with no shared code to fall back on.",
        "The mailbox email path from tb442 and the texting service from tb441 stay."
      ]
    },
    {
      id: "tb442",
      date: "Dec 5",
      title: "Email works with no key and no signup",
      summary: "Password codes can now go out by email through the office's own mailbox over SMTP, with no API key to paste and no service to sign up for. It needs the mailbox address and password. Resend is still used when its key is set, and with neither the site captures the mail in its postbox and says so plainly.",
      points: [
        "A six-digit code can go out by email through the office mailbox on port 465 (TLS) or 587 (STARTTLS), with no API key and no signup.",
        "The mailbox address and password are the only settings: SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS.",
        "Resend's key still works and is tried when no mailbox is set; the postbox catches mail when neither is, and the office is told that it did not leave the site.",
        "A read-only /api/email/status says which way mail leaves, and how, without sending anything.",
        "The texting service from tb441 and the request a quote picture from tb440 stay."
      ]
    },
    {
      id: "tb441",
      date: "Dec 5",
      title: "Text messages work with no key and no signup",
      summary: "The site now sends password codes by text through Textbelt's free shared key, which needs no account and no key to paste. It sends one text a day; when that is used up the page says so plainly. Twilio takes over the moment the site has its own account.",
      points: [
        "A six-digit code can now go out by text with no signup and no API key, through Textbelt's free shared key.",
        "When texts are available the code request is accepted and the delivery mode says textbelt; when the day's one free text is gone the office is told plainly that the text could not be sent.",
        "The Twilio account and sender number from tb437 still work, and are tried first when they are set.",
        "A read-only /api/sms/status shows the texting service and how many texts are left, without sending one.",
        "The request a quote picture from tb440 and the insurance payer from tb438 stay."
      ]
    },
    {
      id: "tb440",
      date: "Dec 4",
      title: "A cleaner picture on the request a quote page",
      summary: "The picture above the quote form was redrawn: the pickup truck is in proportion instead of scrunched, and the truck bed holds one white tiger instead of two overlapping tigers.",
      points: [
        "The truck, cab, bed and rear wheel are drawn to a real pickup's proportions, not squashed or stretched.",
        "One white tiger stands in the bed behind the TS monogram, replacing the second tiger that was attached beside it.",
        "The dusk scene, the bronze letters, the papers and the coil of wire stay the same.",
        "The insurance payer from tb438, the password code from tb437 and the partner money fix from tb436 stay."
      ]
    },
  ];
  function whatsNew() {
    const recent = WHATS_NEW_BUILDS.slice(0, 5);
    const builds = recent.map((b, i) => `
      <div class="wn-build${i === 0 ? " latest" : ""}">
        <div class="wn-rail" aria-hidden="true"><span class="wn-dot"></span>${i === recent.length - 1 ? "" : '<span class="wn-line"></span>'}</div>
        <div class="wn-card card">
          <div class="wn-head">
            <div>
              <div class="eyebrow">${esc(b.date)} · ${esc(b.id)}</div>
              <h3>${esc(b.title)}</h3>
            </div>
            <div class="right">${i === 0 ? badge("Latest", "ok") : badge("Shipped", "muted")}</div>
          </div>
          <div class="small muted">${esc(b.summary)}</div>
          <ul class="wn-points">${b.points.map((p) => `<li>${icon("check")}<span>${esc(p)}</span></li>`).join("")}</ul>
        </div>
      </div>`).join("");
    return {
      title: "What's new",
      eyebrow: "Tiger Striped · Build history",
      html: `
      <div class="page-head">
        <div><h1>What's new</h1><div class="lede">The last few builds, newest first. Open this page from the release note in the office bell, or from Help &amp; controls.</div></div>
        <div class="actions"><a class="btn ghost" href="#/today">${icon("home")}Back to Today</a></div>
      </div>
      <div class="wn-summary">
        ${stat({ k: "Latest build", v: esc(recent[0].id), s: "In the office now" })}
        ${stat({ k: "Builds listed", v: String(recent.length), s: "Newest first" })}
        ${stat({ k: "Audience", v: "Office", s: "Sales and admins" })}
      </div>
      <div class="wn-list">${builds}</div>
      <div class="note mt18">${icon("shield")} This history is for the office. It names builds and what changed, not customer, job or payment records.</div>`
    };
  }
