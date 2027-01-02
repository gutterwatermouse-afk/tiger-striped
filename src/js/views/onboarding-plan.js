  // files/js/views/onboarding-plan.js
  /* First-week onboarding checklist. A new company gets one plan across the
     first week: set the office up, set the work up, then run and check the first
     job. Automatic ticks read the office record; people can tick the steps that
     happen outside the app. Ticks save on the office record like company setup. */
  var onboardingState = () => {
    const s2 = get();
    s2.onboarding = s2.onboarding && typeof s2.onboarding === "object" ? s2.onboarding : {};
    s2.onboarding.done = s2.onboarding.done && typeof s2.onboarding.done === "object" ? s2.onboarding.done : {};
    return s2.onboarding;
  };
  var onboardingAuto = (s2) => {
    const base = autoDone(s2);
    const roles = s2.permissions && s2.permissions.roles && typeof s2.permissions.roles === "object" ? Object.keys(s2.permissions.roles).length : 0;
    return {
      ...base,
      roles: roles > 0,
      team: Array.isArray(s2.staffAccounts) && s2.staffAccounts.length > 0,
      customers: Array.isArray(s2.customers) && s2.customers.length > 0,
      jobs: Array.isArray(s2.roofing?.workOrders) && s2.roofing.workOrders.length > 0,
      invoices: Array.isArray(s2.invoices) && s2.invoices.length > 0
    };
  };
  var ONBOARDING_PLAN = [
    {
      id: "day1",
      title: "Day 1 — Prepare the office",
      lede: "Get the company details, roles, people and starting lists in before work starts.",
      steps: [
        { key: "profile", title: "Set the company profile", body: "Name, work email and phone number customers see on documents.", href: "#/team", auto: "profile", adminOnly: true },
        { key: "area", title: "Choose the service area", body: "The cities and towns your crews travel to.", href: "#/setup", auto: "area" },
        { key: "trades", title: "Pick the trades you run", body: "Roofing, windows, eavestrough, painting, HVAC and the rest.", href: "#/roofing", auto: "trades" },
        { key: "roles", title: "Make the roles and screens", body: "Decide what each office person and crew lead may open.", href: "#/roles", auto: "roles", adminOnly: true },
        { key: "team", title: "Add office and crew accounts", body: "Give each person their own sign-in and portal account.", href: "#/team", auto: "team", adminOnly: true },
        { key: "customers", title: "Import or add customers", body: "Bring the customer list in from a file, or add the first few by hand.", href: "#/data-tools", auto: "customers" },
        { key: "jobs", title: "Import or add jobs", body: "Load open work orders so the first week starts with real jobs.", href: "#/data-tools", auto: "jobs" }
      ]
    },
    {
      id: "day2",
      title: "Day 2–3 — Set the work up",
      lede: "Set the prices, partners and people up so the first job can move without chasing.",
      steps: [
        { key: "pricing", title: "Set pricing defaults", body: "City rates, material takeoff and the margin you expect.", href: "#/estimator", auto: "pricing" },
        { key: "partners", title: "Build the partner roster", body: "Invite the crews you want bidding on your work.", href: "#/contractors", auto: "partners" },
        { key: "security", title: "Review sign-in and access", body: "Check who can sign in, which screens each role opens and two-factor settings.", href: "#/access-review", adminOnly: true },
        { key: "train_office", title: "Train the office team", body: "Walk through the short office guides for work orders, quotes, invoices, messages and reports.", href: "#/help" },
        { key: "train_crew", title: "Train the crew on the phones", body: "Show the crew guides for check-in, job photos, safety forms, chat and their pay screen.", href: "#/help" },
        { key: "intake", title: "Set up quote and booking intake", body: "Turn on the customer quote request form and booking requests.", href: "#/quote-portal" }
      ]
    },
    {
      id: "day4",
      title: "Day 4–7 — Run and check the first job",
      lede: "Put one real job through the system, then check that the books, backups and trail are sound.",
      steps: [
        { key: "firstJob", title: "Run the first live job", body: "Create a work order, award it, complete the work and close it with photos.", href: "#/work-orders", auto: "firstJob" },
        { key: "invoices", title: "Send the first invoice and take payment", body: "Bill the customer, record the payment and check the balance is zero.", href: "#/roofing-documents", auto: "invoices" },
        { key: "backup", title: "Check backups and run a restore drill", body: "Press Back up now, then Run a restore drill without changing live data.", href: "#/data-tools" },
        { key: "access_review", title: "Save the first access review", body: "Confirm who still needs each role and lock out anyone who has left.", href: "#/access-review", adminOnly: true },
        { key: "vendors", title: "Review the vendor list", body: "Check every outside service and mark each one checked, watch or action.", href: "#/vendors" }
      ]
    }
  ];
  var onboardingPlanRows = () => ONBOARDING_PLAN.flatMap((phase) => phase.steps);
  var onboardingStepDone = (step, stored, auto) => Boolean(stored[step.key] || (step.auto && auto[step.auto]));
  var onboardingStepHref = (step, s2) => (!step.adminOnly || s2.role === "admin" ? step.href : "");
  var onboardingStepBody = (step, s2) => step.adminOnly && s2.role !== "admin" ? `${step.body} Only an administrator can change this.` : step.body;
  var onboardingProgress = (s2 = get()) => {
    const stored = onboardingState().done;
    const auto = onboardingAuto(s2);
    const rows = onboardingPlanRows();
    const done = rows.filter((step) => onboardingStepDone(step, stored, auto)).length;
    return { done, total: rows.length, complete: done === rows.length };
  };
  function onboardingPlanPage() {
    const s2 = get();
    if (!["admin", "sales"].includes(s2.role)) {
      return {
        title: "First-week onboarding",
        eyebrow: "Restricted",
        html: `<div class="card"><div class="card-head"><h3>This checklist is for the office team</h3>${badge("Restricted", "warn")}</div>
        <p class="small muted mt6">Ask an administrator or sales associate to open the first-week onboarding checklist.</p>
        <div class="btn-row mt14"><a class="btn subtle" href="#/today">Today</a><a class="btn ghost" href="#/support">Contact support</a></div></div>`
      };
    }
    const stored = onboardingState().done;
    const auto = onboardingAuto(s2);
    const progress2 = onboardingProgress(s2);
    const total = progress2.total;
    const phaseHtml = ONBOARDING_PLAN.map((phase) => {
      const rows = phase.steps.map((step) => {
        const ok = onboardingStepDone(step, stored, auto);
        const href = onboardingStepHref(step, s2);
        return `<div class="setup-row ${ok ? "done" : ""}" data-onboarding-step="${esc(step.key)}">
          <span class="setup-tick">${ok ? icon("check") : icon("clock")}</span>
          <div class="setup-copy"><b>${esc(step.title)}</b><div>${esc(onboardingStepBody(step, s2))}</div></div>
          <div class="setup-actions">
            ${href ? `<a class="btn xs ghost" href="${href}">Open</a>` : ""}
            ${ok ? badge("Done", "ok") : `<button class="btn xs primary" data-action="onboarding-done" data-id="${esc(step.key)}">${icon("check")}Mark done</button>`}
          </div>
        </div>`;
      }).join("");
      return `<div class="card mt18" data-onboarding-phase="${esc(phase.id)}">
        <div class="card-head"><h3>${esc(phase.title)}</h3><div class="right">${badge(`${phase.steps.filter((step) => onboardingStepDone(step, stored, auto)).length} of ${phase.steps.length}`, "muted")}</div></div>
        <p class="small muted mb12">${esc(phase.lede)}</p>
        <div class="setup-list">${rows}</div>
      </div>`;
    }).join("");
    return {
      title: "First-week onboarding",
      eyebrow: "Tiger Striped · Getting started",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge(`${progress2.done} of ${progress2.total} done`, progress2.complete ? "ok" : "warn")}</div><h1>First-week onboarding</h1><div class="lede">One plan for the first week: prepare the office, set the work up, then run and check one real job. Steps tick by themselves when the office record shows they are done; tick the rest as you go.</div></div>
        <div class="actions"><button class="btn ghost" data-action="onboarding-print">${icon("file")}Print</button><button class="btn ghost" data-action="onboarding-csv">${icon("download")}Download CSV</button><a class="btn ghost" href="#/setup">${icon("settings")}Company setup</a></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>${icon("check")}This week's progress</h3><div class="right">${badge(`${Math.round(progress2.done / total * 100)}%`, progress2.complete ? "ok" : "warn")}</div></div>
        <div class="progress"><span style="width:${Math.round(progress2.done / total * 100)}%"></span></div>
        <p class="small muted mt10">${progress2.complete ? "All first-week steps are done. Keep the office setup page open for later changes." : `${progress2.total - progress2.done} step${progress2.total - progress2.done === 1 ? "" : "s"} left. Open a step to do the work, then tick it here.`}</p>
        <div class="btn-row mt12"><a class="btn ghost sm" href="#/setup">${icon("settings")}Open company setup</a><a class="btn ghost sm" href="#/today">${icon("home")}Back to Today</a></div>
      </div>
      ${phaseHtml}
      <div class="note mt18">${icon("shield")} Automatic ticks come from the office record, not from a test message. Ticking a step saves on the office record and syncs like the rest of the workspace, so the next office login sees the same progress.</div>`
    };
  }
  var handlersOnboardingPlan = {
    "onboarding-done": (key) => {
      const s2 = get();
      if (!["admin", "sales"].includes(s2.role)) return toast("Not allowed", "Only the office team can tick onboarding steps.", "warn");
      const step = onboardingPlanRows().find((one) => one.key === key);
      if (!step) return;
      const stored = onboardingState().done;
      stored[key] = true;
      save();
      toast("Step marked done", step.title + " is marked done on the first-week checklist.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "onboarding-print": () => window.print(),
    "onboarding-csv": () => {
      const s2 = get();
      if (!["admin", "sales"].includes(s2.role)) return;
      const stored = onboardingState().done;
      const auto = onboardingAuto(s2);
      const rows = [["Phase", "Step", "Status", "Done by", "Open"]];
      ONBOARDING_PLAN.forEach((phase) => phase.steps.forEach((step) => {
        const isDone = onboardingStepDone(step, stored, auto);
        rows.push([
          phase.title,
          step.title,
          isDone ? "Done" : "To do",
          stored[step.key] ? "Marked done" : isDone ? "Automatic check" : "",
          onboardingStepHref(step, s2)
        ]);
      }));
      const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
      download("tiger-striped-first-week-onboarding.csv", csv, "text/csv");
      toast("Checklist downloaded", "The first-week onboarding checklist is saved as a CSV file.", "ok");
    }
  };
