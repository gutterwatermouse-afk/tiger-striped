  // files/js/views/help-center.js
  /* In-app help and training. Short guides by role so a new crew member,
     partner or office person can learn a task without a call. Office accounts
     see every role's guides so they can train their crew and partners. */
  var HELP_GROUPS = [
    { id: "office", label: "Office team", lede: "Set up the company, run the day and keep the books straight." },
    { id: "crew", label: "Crew", lede: "Start the day, check in safe on site and get paid." },
    { id: "partner", label: "Partners", lede: "Find work, bid, run the job and read your money." },
    { id: "customer", label: "Customers", lede: "Ask for a quote, follow the job and get help." }
  ];
  var HELP_GUIDES = [
    {
      id: "office-first-day",
      role: "office",
      roles: ["sales", "admin"],
      minutes: 5,
      title: "Your first day in the office",
      summary: "Find your way around the office portal and the first screen to open each morning.",
      steps: [
        "Sign in and open Today. It shows the work that needs a person, new alerts and the setup card.",
        "Check the first-week onboarding checklist and finish any open step.",
        "Use Search at the top to find a customer, job or screen by name.",
        "Open Support for Reno and the office contact lines. Open Help & training for these short guides."
      ],
      links: [
        { label: "Today", href: "#/today" },
        { label: "First-week checklist", href: "#/onboarding" },
        { label: "Help & training", href: "#/help" },
        { label: "Support", href: "#/support" }
      ]
    },
    {
      id: "office-customer-job",
      role: "office",
      roles: ["sales", "admin"],
      minutes: 6,
      title: "Add a customer and a job",
      summary: "Bring a customer in, add the address and open the work order.",
      steps: [
        "Open Customers or Import & bulk edit to add one customer or load a list from a file.",
        "Save the service address and contact number on the customer record.",
        "Open Work orders and press New work order. Pick the customer, trade and address.",
        "Open the job file to see the scope, crew, documents, chat and progress in one place."
      ],
      links: [
        { label: "Customer book", href: "#/sales-customers" },
        { label: "Import & bulk edit", href: "#/data-tools" },
        { label: "Work orders", href: "#/work-orders" }
      ]
    },
    {
      id: "office-quote-invoice",
      role: "office",
      roles: ["sales", "admin"],
      minutes: 7,
      title: "From quote to a paid invoice",
      summary: "Price the work, send the quote, invoice the customer and record the payment.",
      steps: [
        "Open the Estimator, pick the trade and address, and enter the measurements and rates.",
        "Send the quote from the quote portal so the customer can review and approve it.",
        "When the work is done, open Invoices and create the invoice from the job.",
        "Record the payment, check the balance reads zero and keep the receipt with the job."
      ],
      links: [
        { label: "Estimator", href: "#/estimator" },
        { label: "Quote portal", href: "#/quote-portal" },
        { label: "Documents & invoices", href: "#/roofing-documents" }
      ]
    },
    {
      id: "office-help-train",
      role: "office",
      roles: ["sales", "admin"],
      minutes: 4,
      title: "Use help, training and support",
      summary: "Show a new person where to learn, and where to get a person when work goes sideways.",
      steps: [
        "Open Help & training and work through the office guides with the new person.",
        "Use the Learn button at the top of any page to start Reno's guided tour of that portal.",
        "Open Support for the Reno assistant, the office line and office@tigerstriped.ca.",
        "Check the Support tiers card when a customer asks what response time their plan includes."
      ],
      links: [
        { label: "Help & training", href: "#/help" },
        { label: "Support", href: "#/support" },
        { label: "What's New", href: "#/whats-new" }
      ]
    },
    {
      id: "office-admin-setup",
      role: "office",
      roles: ["admin"],
      minutes: 8,
      title: "Set up roles, security, backups and an off-site copy",
      summary: "Administrator steps to protect the office record and keep a second copy outside the host.",
      steps: [
        "Open Roles & screens and make only the roles the office needs. Open People & access to add staff logins.",
        "Open Access review to check who can sign in and run the first review.",
        "Open Import & bulk edit and press Back up now, then Run a restore drill. Live data is not changed by a drill.",
        "For off-site copies, create a private S3-compatible bucket and a key limited to that bucket. For Backblaze B2, use the endpoint https://s3.<region>.backblazeb2.com and the bucket region.",
        "Add the six host secrets listed in OFFSITE-BACKUP.md, then press Copy off-site now and check that the read-back unlocks. Keep the passphrase somewhere safe outside the host."
      ],
      links: [
        { label: "Roles & screens", href: "#/roles" },
        { label: "People & access", href: "#/team" },
        { label: "Access review", href: "#/access-review" },
        { label: "Import & bulk edit", href: "#/data-tools" },
        { label: "Vendor list", href: "#/vendors" }
      ]
    },
    {
      id: "crew-start-day",
      role: "crew",
      roles: ["worker"],
      minutes: 4,
      title: "Start your day on the phone",
      summary: "See today's job, check your route and get on site without a phone call.",
      steps: [
        "Sign in and open Today to see today's job card and any crew notice.",
        "Open Schedule to see the start time and address for your crew.",
        "Use Map for the route to the site. Download the map tiles before you leave cell service.",
        "Open Check in when you reach the site."
      ],
      links: [
        { label: "Today", href: "#/today" },
        { label: "Schedule", href: "#/schedule" },
        { label: "Map", href: "#/map" },
        { label: "Check in", href: "#/checkin" }
      ]
    },
    {
      id: "crew-on-site",
      role: "crew",
      roles: ["worker"],
      minutes: 5,
      title: "Check in and stay safe on site",
      summary: "Record the site check-in, safety sign-off and any hazard before work starts.",
      steps: [
        "Open Check in and enter the code or press the check-in button on the job.",
        "Read the safety sign-off on the job. Nothing starts on a roof until the day's sign-off is done.",
        "Take a site photo if the office asked for one and report any damage you find.",
        "Open On site to see the job scope and the office notes for the address."
      ],
      links: [
        { label: "Check in", href: "#/checkin" },
        { label: "On site", href: "#/on-site" },
        { label: "Today", href: "#/today" }
      ]
    },
    {
      id: "crew-job-chat",
      role: "crew",
      roles: ["worker"],
      minutes: 5,
      title: "Photos, paperwork and job chat",
      summary: "Send progress photos, finish the job forms and ask the office in job chat.",
      steps: [
        "Open the job and add progress photos before you cover the work.",
        "Fill the job forms the office needs, then mark the stage done.",
        "Use job chat for changes to the scope, materials or schedule.",
        "Check the job file before you leave to be sure no photo or form is missing."
      ],
      links: [
        { label: "Jobs in progress", href: "#/jobs-in-progress" },
        { label: "Job chat", href: "#/job-chat" },
        { label: "Work orders", href: "#/work-orders" }
      ]
    },
    {
      id: "crew-pay-help",
      role: "crew",
      roles: ["worker"],
      minutes: 4,
      title: "Your pay, XP and getting help",
      summary: "See your pay status, your XP balance and how to reach the office.",
      steps: [
        "Open TradeSbook for your XP, crew profile and available rewards.",
        "Open Today for crew notices about pay, safety or a changed job.",
        "Open Support for Reno and the office contact lines.",
        "Use Help & training any time for these short crew guides."
      ],
      links: [
        { label: "TradeSbook", href: "#/tradesbook" },
        { label: "Today", href: "#/today" },
        { label: "Support", href: "#/support" }
      ]
    },
    {
      id: "partner-bid",
      role: "partner",
      roles: ["contractor"],
      minutes: 5,
      title: "Find a job and place a bid",
      summary: "Read the job card, place one sealed bid and watch the result.",
      steps: [
        "Open the Auction feed and choose a job. The address and unit count are on every card.",
        "Read the job scope and rules before you bid. The office floor is private.",
        "Press Place a bid and enter one price per unit. A bid fee applies only when you bid on a job.",
        "Open Jobs in progress after the award to see the awarded work and the named office contact."
      ],
      links: [
        { label: "Auction feed", href: "#/auctions" },
        { label: "Bid rules", href: "#/bid-rules" },
        { label: "Jobs in progress", href: "#/jobs-in-progress" }
      ]
    },
    {
      id: "partner-job",
      role: "partner",
      roles: ["contractor"],
      minutes: 5,
      title: "Run the job and send updates",
      summary: "Check in the crew, keep photos and safety records current and message the office.",
      steps: [
        "Open Jobs in progress and open the awarded job.",
        "Have each crew member check in on site and finish the day's safety sign-off.",
        "Add progress photos and log finished bundles so the office reports stay right.",
        "Use job chat for scope changes, delays or material questions."
      ],
      links: [
        { label: "Jobs in progress", href: "#/jobs-in-progress" },
        { label: "Check in", href: "#/checkin" },
        { label: "Job chat", href: "#/job-chat" }
      ]
    },
    {
      id: "partner-money",
      role: "partner",
      roles: ["contractor"],
      minutes: 5,
      title: "Get paid and read your books",
      summary: "Find the invoice and payout status, partner money and your books.",
      steps: [
        "Open Partner money to see what the office has paid and what is still open.",
        "Open Books for your invoices and receipts.",
        "Open Work orders to check the job file behind a payment question.",
        "Ask Support if a payout does not match your records. The award email names your contact."
      ],
      links: [
        { label: "Partner money", href: "#/partner-money" },
        { label: "Books", href: "#/books" },
        { label: "Support", href: "#/support" }
      ]
    },
    {
      id: "customer-quote",
      role: "customer",
      roles: ["customer"],
      minutes: 4,
      title: "Request a quote and track it",
      summary: "Send a quote request, see where it sits and review your estimates.",
      steps: [
        "Open Request a quote and enter the address and what you want done.",
        "Open your home screen to see your requests and their status.",
        "Open Estimates to review a quote the office sends you.",
        "Use Ask Tiger if you want to know what happens next."
      ],
      links: [
        { label: "Request a quote", href: "#/quote" },
        { label: "Your home", href: "#/customer" },
        { label: "Estimates", href: "#/customer-estimates" }
      ]
    },
    {
      id: "customer-job",
      role: "customer",
      roles: ["customer"],
      minutes: 4,
      title: "Follow your job and pay",
      summary: "See the job progress, documents, invoices and messages in one place.",
      steps: [
        "Open your home screen to see your active job and its stage.",
        "Open Documents & invoices to see the paperwork and any amount due.",
        "Use job chat to ask the crew or office a question about the work.",
        "Keep a copy of paid invoices for your records."
      ],
      links: [
        { label: "Your home", href: "#/customer" },
        { label: "Documents & invoices", href: "#/customer-documents" },
        { label: "Job chat", href: "#/job-chat" }
      ]
    },
    {
      id: "customer-help",
      role: "customer",
      roles: ["customer"],
      minutes: 3,
      title: "Ask Tiger and get a person",
      summary: "Use the assistant for simple questions and call the office when you need a person.",
      steps: [
        "Open Ask Tiger for questions about your quote, job or warranty.",
        "Open Support for the office line and office@tigerstriped.ca.",
        "For a site emergency, call 911 first and then the office line.",
        "Read the Privacy page to see how your records are kept."
      ],
      links: [
        { label: "Ask Tiger", href: "#/customer-help" },
        { label: "Support", href: "#/support" },
        { label: "Privacy", href: "#/privacy" }
      ]
    },
    {
      id: "customer-privacy",
      role: "customer",
      roles: ["customer"],
      minutes: 3,
      title: "Your privacy choices",
      summary: "See what the office holds, how to ask for a copy and how to ask for a correction.",
      steps: [
        "Open Privacy for the plain-English summary of the data the office keeps.",
        "Open the Data agreement to see the outside services that touch customer data.",
        "Ask the office for a copy, correction or erasure. The office answers with its export and erasure tools.",
        "Use Support if you need help finding the right contact."
      ],
      links: [
        { label: "Privacy", href: "#/privacy" },
        { label: "Data agreement", href: "#/dpa" },
        { label: "Support", href: "#/support" }
      ]
    }
  ];
  var helpCenterState = () => {
    const s2 = get();
    s2.help = s2.help && typeof s2.help === "object" ? s2.help : {};
    s2.help.read = s2.help.read && typeof s2.help.read === "object" ? s2.help.read : {};
    return s2.help;
  };
  var helpIsOffice = (s2) => ["admin", "sales"].includes(s2.role);
  var helpVisibleGuides = (s2) => HELP_GUIDES.filter((guide) => helpIsOffice(s2) ? (guide.role !== "office" || guide.roles.includes(s2.role)) : guide.roles.includes(s2.role));
  var helpMyGuides = (s2) => HELP_GUIDES.filter((guide) => guide.roles.includes(s2.role));
  function helpCenterPage() {
    const s2 = get();
    if (!s2.auth || s2.auth.signedOut || !["admin", "sales", "contractor", "worker", "customer"].includes(s2.role)) {
      return {
        title: "Help & training",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Help &amp; training</h1><div class="lede">Sign in to open the short guides for your role.</div></div><div class="actions"><a class="btn ghost" href="#/support">${icon("chat")}Support</a></div></div>
        <div class="card"><p class="small muted">The Help &amp; training guides open inside the app for signed-in office, crew, partner and customer accounts.</p></div>`
      };
    }
    const stored = helpCenterState().read;
    const visible = helpVisibleGuides(s2);
    const mine = helpMyGuides(s2);
    const readCount = mine.filter((guide) => Boolean(stored[guide.id])).length;
    const pct = mine.length ? Math.round(readCount / mine.length * 100) : 0;
    const groups = HELP_GROUPS.map((group) => {
      const list = visible.filter((guide) => guide.role === group.id);
      if (!list.length) return "";
      const groupRead = list.filter((guide) => Boolean(stored[guide.id])).length;
      const cards = list.map((guide) => {
        const read = Boolean(stored[guide.id]);
        const adminOnly = guide.roles.length === 1 && guide.roles[0] === "admin";
        return `<details class="card fold help-guide" data-help-guide="${esc(guide.id)}" data-help-role="${esc(guide.role)}">
          <summary><h3>${esc(guide.title)}</h3><span class="right">${adminOnly ? badge("Admin only", "warn") : ""}${read ? badge("Read", "ok") : badge(`${guide.minutes} min`, "muted")}</span></summary>
          <div class="fold-body">
            <p class="small muted">${esc(guide.summary)}</p>
            <ol class="small help-steps mt10">${guide.steps.map((step) => `<li>${esc(step)}</li>`).join("")}</ol>
            <div class="btn-row mt12">
              ${guide.links.map((link) => `<a class="btn ghost sm" href="${esc(link.href)}">${esc(link.label)}</a>`).join("")}
              ${read ? badge("Marked as read", "ok") : `<button class="btn primary sm" data-action="help-read" data-id="${esc(guide.id)}">${icon("check")}Mark as read</button>`}
            </div>
          </div>
        </details>`;
      }).join("");
      return `<div class="mt18" data-help-group="${esc(group.id)}">
        <div class="card-head"><h3>${esc(group.label)}</h3><div class="right">${badge(`${groupRead} of ${list.length} read`, groupRead === list.length ? "ok" : "muted")}</div></div>
        <p class="small muted mb12">${esc(group.lede)}</p>
        <div class="col gap12">${cards}</div>
      </div>`;
    }).join("");
    return {
      title: "Help & training",
      eyebrow: "Tiger Striped · Learn your role",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge(`${readCount} of ${mine.length} of your guides read`, readCount === mine.length ? "ok" : "warn")}</div><h1>Help &amp; training</h1><div class="lede">Short guides for the office, crew, partners and customers. Learn a task in a few minutes, then open the screen and do it. Office accounts see every role's guides so they can train their team.</div></div>
        <div class="actions"><button class="btn ghost" data-action="help-print">${icon("file")}Print</button><a class="btn ghost" href="#/support">${icon("chat")}Support</a>${helpIsOffice(s2) ? `<a class="btn ghost" href="#/onboarding">${icon("check")}First-week checklist</a>` : ""}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>${icon("check")}Your learning progress</h3><div class="right">${badge(`${pct}%`, readCount === mine.length ? "ok" : "warn")}</div></div>
        <div class="progress"><span style="width:${pct}%"></span></div>
        <p class="small muted mt10">${readCount === mine.length ? "All of your role guides are read. Open any guide again when you need a refresher." : `${mine.length - readCount} of your role guides are still open. Open a guide, read the steps, then press Mark as read.`}</p>
        <div class="tiny dim mt8">Ticks save on the office record. The guides are for learning; they do not change prices, permissions or records.</div>
      </div>
      ${groups}
      <div class="note mt18">${icon("shield")} Roadside rule: if work goes sideways, open Support first. For a site emergency call 911 before the office. The Help &amp; training guides are for learning only.</div>`
    };
  }
  var handlersHelpCenter = {
    "help-read": (id) => {
      const s2 = get();
      if (!s2.auth || s2.auth.signedOut) return toast("Sign in first", "Help & training guides need a signed-in account.", "warn");
      const guide = helpVisibleGuides(s2).find((one) => one.id === id);
      if (!guide) return toast("Guide not found", "That guide is not open to this role.", "warn");
      helpCenterState().read[id] = true;
      save();
      toast("Guide marked as read", guide.title + " is saved as read on the office record.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "help-print": () => window.print()
  };
