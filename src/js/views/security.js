  // files/js/views/security.js
  /* The security page: the first thing a buyer's security team opens. It says
     what is protected, how, and what is not there yet. A page that only lists
     strengths is not believed; the honest section at the end is what makes the
     rest worth reading. Every line here is true of this build. */
  function securityPage() {
    const item = (title, body) => `<div class="setup-row"><div><b>${title}</b><div class="small muted">${body}</div></div></div>`;
    return {
      title: "Security",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>Security</h1><div class="lede">What we protect, how we protect it, and what we do not have yet. Written in plain words, and kept true to the build that is live.</div></div>
        <div class="actions"><a class="btn primary" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Questionnaire</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/privacy">${icon("shield")}Privacy &amp; account</a><a class="btn ghost" href="#/devices" id="security-devices-link">${icon("phone")}Devices</a><a class="btn subtle" href="#/signin">${icon("lock")}Sign in</a></div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Sign-in", v: "Two-factor", s: "The owner can require it from every staff account", tone: "accent" })}
        ${stat({ k: "Records", v: "Chained", s: "24 months, each line sealed to the one before" })}
        ${stat({ k: "Cards", v: "None held", s: "No card number reaches this app" })}
        ${stat({ k: "Backups", v: "24 + 15", s: "Hourly and daily copies of the office" })}
      </div>

      <div class="card">
        <div class="card-head"><h3>${icon("lock")}Signing in</h3></div>
        <div class="setup-list">
          ${item("Passwords are never stored as text", "A password is turned into a one-way code (PBKDF2) when it is set. Nobody at Tiger Striped can read it back, and a copy of the office record does not give it away.")}
          ${item("A session lasts 12 hours by default", "After that the person signs in again. The owner can set any length from 1 to 24 hours and set how many devices one person may keep signed in, from 1 to 10. Signing out closes the session on the server, not only on the screen.")}
          ${item("Five wrong passwords rest the account", "After five wrong tries the account rests for 15 minutes before another try is checked, so guessing is slow.")}
          ${item("Every request to the server has a rate limit", "Every server door counts requests: public doors such as sign-in, booking, fault reports and public reads are limited by network address, and signed-in work is limited per account. Sensitive office actions and large exports have smaller budgets. A caller over budget gets a 429 answer with Retry-After and the plain message \"Too many requests. Try again shortly.\" The limits are held in memory on each running copy of the server, so they reset on restart and are not shared across copies; booking, ad tracking and AI helpers keep their own longer rules too.")}
          ${item("Two-factor is built in", "A six-digit code from an authenticator app, with ten one-time codes for a lost phone. The owner can require it from every staff account, and the server blocks other office requests until the code is on.")}
          ${item("The two-factor key is sealed", "The key behind the six-digit code has to be read back, so it cannot be hashed. When the office is given a key, the key is sealed with AES-GCM under it, and the key is kept in the office settings, never in the office record. A copy of the record alone then makes no code. An office with no key keeps the older behaviour, and the owner can see which of the two is in force on the Access review screen. The public Encryption statement says which mode the office is in and what is not encrypted yet.")}
          ${item("Sign-ins can be closed", "The Devices screen lists the sign-ins kept on this device and lets you sign one out. Privacy & account carries the same list with the print button. An administrator can remove a person's sign-in from Access review, which closes it on every device.")}
          ${item("Single sign-on can be switched on", "The owner can connect Microsoft, Google or Okta from Access review using OpenID Connect. The office checks the provider's signed token, its issuer, client ID and nonce on the server before it opens a session. The person must already have an office account, and allowed email domains can be set too. SAML is not built yet.")}
          ${item("Automatic user setup can be switched on", "A company directory (Okta, Microsoft Entra ID, Google Workspace and others) can add, update and close accounts through SCIM 2.0 from Access review. It uses a bearer token shown once and stored only as a hash. A closed account loses every open session and cannot sign in until it is reopened. New accounts get one starting role, crew member or sales associate, and no password.")}
          ${item("Administrators can be limited to office networks", "The owner can give the office a list of addresses or ranges (IPv4 or IPv6, with a prefix length such as 198.51.100.0/24) on the Access review screen. While the list has entries, an administrator can sign in and keep administrator access only from those networks. Sign-in, every administrator request and quiet session renewal check the list. Sales, partner, crew and customer sign-ins are not affected. An empty list switches the rule off.")}
          ${item("Records are deleted after the time the owner sets", "On Import & bulk edit the owner can set how many days the office keeps each kind of record: customers, jobs, invoices, documents and photos. Enter 0 to keep a kind forever. While any rule is on, the office checks every day and removes records past the rule. Invoices cannot be set below 6 years (2200 days). Photo files past the rule are deleted and links to them are cleared from records. Each run that removes something is written into the audit trail. Audit lines keep their own two-year rule and are archived before removal.")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("users")}Who sees what</h3></div>
        <div class="setup-list">
          ${item("Five roles, one permission table", "Owner (administrator), sales associate, contractor partner, crew member and customer. Each screen names the roles that may open it. Office-only routes check the signed-in role again on the server.")}
          ${item("Custom roles the office enforces", "The owner can make named roles such as Office manager, Estimator and Foreman on Roles & screens. Each role has a base role and a list of screens. The office leaves payroll, money lists and the audit trail out of its answer when the role does not list those screens, refuses the paged lists for them, and never lets a custom role add powers beyond its base role. Only an administrator can change the role table.")}
          ${item("Crew screens hide the money", "A crew member's menu and pages do not include partner pay, invoices, fees or the books. Crew screens stay on their own work, safety and store.")}
          ${item("Sales screens hide partner pay", "A sales associate's screens show the job and the customer, not the partner's pay, holdback or payout. The same filter hides those lines from the sales audit view and its export.")}
          ${item("A customer sees only their own file", "The office answers a customer with their own records and the public market, never the company's books.")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}Records and the audit trail</h3></div>
        <div class="setup-list">
          ${item("Every important action is written down", "Who did it, their email and role, what they did, to which record, when, and the outcome. The trail is append-only: a correction is a new line, not an edit.")}
          ${item("Kept for 24 months", "Lines older than two years are written to an office file first, then removed from the live trail. The written rule is public read-only text at /api/audit/retention.txt.")}
          ${item("Every line is sealed to the line before it", "Each line carries a fingerprint of itself and of the line before it. One button, Check the trail, walks the whole trail and names the first line that does not match. A changed, removed or moved line shows up; a person who can rewrite every line could rebuild the chain, and that limit is written here rather than hidden.")}
          ${item("The office stamps the time it receives each line", "The time written on a line is the event time the device recorded. When the office seals a new line it also stamps the office time it received the line, from the server clock and never from the device. The Audit trail screen shows the office clock in America/Edmonton and warns when the device clock is off by more than two minutes.")}
          ${item("Who reads the trail is written down", "The office records who opens the Audit trail screen and who exports the trail, with their name, email, role and office time. The last 200 reads are kept beside the office settings, and a device save cannot change or wipe the read log.")}
          ${item("A written retention rule anyone can read", "The rule is published as plain text at /api/audit/retention.txt and through GET /api/audit/retention with no sign-in needed. It states the 24-month keep, the archive before removal, the seal, the office clock, the read log and the limits of what the trail does not claim. The Audit trail screen shows the same rule.")}
          ${item("The owner can take the whole trail", "One button gives an administrator every line in one CSV, oldest first, including the older office files. Taking the copy is written into the read log and into the trail itself.")}
          ${item("An access review for auditors", "One screen lists every account on file, whether or not sign-in is open, their role, whether they use two-factor, when they were last seen, and a file to save or print.")}
          ${item("A draft data agreement lists every outside service", "The Data agreement page has a plain-English data processing agreement draft and a subprocessor list naming every outside service that can touch customer data in this build: hosting, email, text messages, card payments and AI answer services, with when each is used. It is marked as a draft for the customer's lawyer to review, not legal advice, and lists the controls the office already has for exports, retention, erasure, restore drills and undo.")}
          ${item("Deletion with a receipt", "A customer can ask from Privacy & account. The office reviews the request, can close the account, and can erase a customer's personal details from the Deletion & erasure desk. Find every record shows every job, document, invoice and photo file held for that customer, and what will go, before anything is erased. Invoices stay without the name, and every erasure gets a receipt.")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("cloud")}Data, backups and payments</h3></div>
        <div class="setup-list">
          ${item("Encrypted in transit", "The hosted site is served over HTTPS, so passwords and records travel encrypted between the browser and the server. On a local office computer, use the local network or a secure tunnel rather than an open public address.")}
          ${item("Encrypted at rest by the host", "On the hosted site, the office record, the rows and the photos sit in the host's storage, which encrypts them at rest. That is the host's promise and is written in its terms. On the office's own computer, the data file is protected by that computer's disk and sign-in.")}
          ${item("Backups", "24 hourly copies and 15 daily copies of the office. A restore is a whole-office restore, not one record. Run a restore drill takes a fresh copy, rebuilds it into a test copy without touching live data, checks the counts and records how long it took. When the owner connects a second S3-compatible storage account, the office also sends one encrypted off-site copy each day, keeps the last 30 daily copies, reads each copy back to check it, and can restore the newest copy with one button. No off-site store is connected in this build yet.")}
          ${item("Libraries are listed and watched", "The Software and patch watch page lists every direct library with its exact version and licence, one runtime package and four build and test tools, with a written patch plan. A dependency watch script fails a build on a high or critical finding in a runtime package and on any critical finding anywhere, and a GitHub workflow is ready to run it every week with Dependabot updates once the project is in a GitHub repository. No quarterly outside vulnerability scan is held.")}
          ${item("One wrong change can be undone on its own", "The Undo one change card on Import & bulk edit lists the last 40 changed records. Undo puts one record back to how it was before its latest change, without rolling the whole office back. Every undo writes an audit line named Record change undone.")}
          ${item("AI helpers can send data outside Tiger Striped", "Ask Reno, Atlas, AI insights and the photo and receipt readers use AI. With no company AI key, free public third-party providers answer by default, so questions, screen text, photos and needed company or customer records can leave Tiger Striped. With a company AI key, Ask Reno, Atlas and AI insights use only your provider and no free public AI provider is used. Roof photos and receipts also stop using free public vision when a company AI key is set. Satellite picture checks still use the free public vision lane. Never type passwords or payment card numbers.")}
          ${item("Card details stay with the payment provider", "Card payment on customer invoices is switched off in this build, so no card form is shown and customers ask the office for a payment request. Where the server has Stripe or PayPal keys for the store or an advertising checkout, the card is entered on Stripe's or PayPal's own hosted page, never in this app. No card details reach the Tiger Striped server. The only card detail this app can hold is the last four digits, typed as a note.")}
          ${item("The app on a phone", "The installed app keeps a copy of the office on the device so it opens without a signal. Signing out clears the session; the device copy is cleared from the privacy screen.")}
          ${item("Where the data sits (draft note)", "The Data location page says where the live office and its backups sit on Freebuff Sites / Cloudflare (D1 database, R2 file store, Realtime), what leaves the site when a feature calls an outside service, and marks the storage country and the governing law to decide. No setting in this build pins a country or region.")}
        </div>
        <div class="btn-row mt12"><a class="btn ghost sm" href="#/location">${icon("cloud")}Open the data location note</a><a class="btn ghost sm" href="#/vendors">${icon("file")}Open the vendor list</a><a class="btn ghost sm" href="#/trust">${icon("shield")}Open the trust page</a><a class="btn ghost sm" href="#/questionnaire">${icon("file")}Open the security questionnaire</a><a class="btn ghost sm" href="#/change-log">${icon("file")}Open the change log</a><a class="btn ghost sm" href="#/encryption" id="security-encryption-link">${icon("lock")}Open the encryption statement</a><a class="btn ghost sm" href="/api/encryption.txt" download>${icon("download")}Encryption statement (text)</a><a class="btn ghost sm" href="#/dependencies">${icon("file")}Open the software and patch watch</a><a class="btn ghost sm" href="/api/audit/retention.txt" download>${icon("file")}Audit retention rule (text)</a></div>
      </div>

      <div class="card mt18" id="policies">
        <div class="card-head"><h3>${icon("file")}Written policies and the HIPAA decision</h3>${badge("Six policies", "muted")}</div>
        <p class="small muted">Six short, plain policies: information security, access, backup, incident, vendor and staff device. The office owner signs each one once a year and the signature is written into the audit trail. The same page records the HIPAA decision: this office holds no health information and offers no HIPAA business associate agreement. Do not type medical details into a job note.</p>
        <div class="btn-row mt10"><a class="btn ghost sm" href="#/policies" id="security-policies-link">${icon("file")}Open the written policies</a><a class="btn ghost sm" href="/api/policies.txt" download>${icon("download")}Download the policies (text)</a></div>
      </div>

      <div class="card mt18" id="gdpr">
        <div class="card-head"><h3>${icon("file")}Privacy, GDPR and PIPEDA</h3>${badge("Draft for a lawyer", "warn")}</div>
        <p class="small muted">A plain-English pack for the privacy questions a buyer asks: the privacy notice, the breach plan with the 72-hour GDPR report and the PIPEDA significant-harm report, the records of processing, and the data rights a person can use. It is a draft for a lawyer's read, not legal advice, and no certification is claimed.</p>
        <div class="btn-row mt10"><a class="btn ghost sm" href="#/gdpr" id="security-gdpr-link">${icon("file")}Open the GDPR and PIPEDA pack</a><a class="btn ghost sm" href="/api/gdpr.txt" download>${icon("download")}Download the pack (text)</a></div>
      </div>

      <div class="card mt18" id="pci">
        <div class="card-head"><h3>${icon("card")}Cards and PCI</h3>${badge("Out of scope", "ok")}</div>
        <p class="small muted">The question a buyer's compliance team asks first: what card data do you hold. The answer is none, and it is worth saying exactly why.</p>
        <div class="setup-list">
          ${item("No card number, no security code, no expiry", "Nothing in this app asks for a card number, a security code or an expiry. Card payments that are switched on use Stripe's or PayPal's own hosted page, so no card data is typed into this app.")}
          ${item("The card is taken outside the app", "On Stripe's or PayPal's hosted page, on a partner's terminal, or by bank transfer. The office records that the money arrived, not how the card was read.")}
          ${item("The last four digits are a note, not a payment", "A person can type the last four digits on a payment record so a customer can say \"the card ending 4021\". Four digits cannot take a payment.")}
          ${item("What that means for PCI DSS", "The office is out of scope for card data. A merchant who takes cards through Stripe's hosted pages or a terminal answers SAQ A, and this app does not change that answer. We do not claim a certificate we do not hold.")}
        </div>
        <p class="tiny dim mt10">The full PCI answer page answers the twelve requirements one by one, names the gaps, and records the owner's yearly sign-off.</p>
        <div class="btn-row mt10"><a class="btn ghost sm" href="#/pci" id="security-pci-link">${icon("card")}Open the PCI answer (SAQ A)</a><a class="btn ghost sm" href="/api/pci.txt" download>${icon("download")}Download the PCI answer</a></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What we do not have yet</h3>${badge("Read this part", "warn")}</div>
        <p class="small muted">A page that only lists strengths is not worth reading. These are the gaps, in the order they are being closed.</p>
        <div class="setup-list">
          ${item("No SOC 2 report", "The audit trail, the access review and the two-factor rule are the groundwork. The report itself needs an outside auditor, and it has not been done.")}
          ${item("No outside penetration test", "The app has automated checks and a load test. That is not the same as a firm trying to break in, and no firm has tried yet.")}
          ${item("No SAML single sign-on", "Single sign-on uses OpenID Connect, which Microsoft, Google and Okta all offer. Providers that offer only SAML are not connected yet.")}
          ${item("No group-based roles from the directory", "SCIM can add and close accounts and give one starting role (crew member or sales associate). Custom roles exist on Roles & screens, but directory groups do not assign them yet.")}
          ${item("No HIPAA", "We do not hold health information, and the app is not built or hosted for it. Do not put medical details in a job note.")}
          ${item("No vulnerability scan or outside policy audit", "There is no quarterly outside vulnerability scan and no outside auditor has reviewed the written policies yet. The scan is still in the plan.")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("send")}Tell us about a problem</h3></div>
        <p class="small muted">If you find a weakness, write to <b>security@tigerstriped.ca</b> with what you found and how to repeat it. We answer within two working days, we do not take legal action against someone who reports a problem in good faith, and we write the fix into the change log.</p>
      </div>

      <div class="tiny dim mt14">This page describes the build that is live today. It is updated with the build, and it says what is true rather than what sounds good.</div>
      `
    };
  }
