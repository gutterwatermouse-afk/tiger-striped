  // files/js/views/pricing.js
  /* The public price list. Every figure on this page is read from the same
     constants the app uses to bill seats, so the page and the invoice cannot
     drift apart. */
  function pricingPage() {
    const partner = Number(SUB_PER_SEAT) || 400;
    const sales = Number(SALES_SEAT) || 400;
    const partnerTwo = Number(typeof PARTNER_TWO_SEAT_FEE === "number" ? PARTNER_TWO_SEAT_FEE : 800);
    const partnerPackage = Number(typeof PARTNER_PACKAGE_FEE === "number" ? PARTNER_PACKAGE_FEE : 2500);
    const salesTwo = Number(typeof SALES_TWO_SEAT_FEE === "number" ? SALES_TWO_SEAT_FEE : 800);
    const salesPackage = Number(typeof SALES_PACKAGE_FEE === "number" ? SALES_PACKAGE_FEE : 2500);
    const mainPartner = Number(MAIN_PARTNER_FEE) || 2500;
    const bidFee = Number(DEFAULT_BID_FEE) || 8.5;
    const gst = Number(GST_RATE) || 0.05;
    const annualMonths = Number(ANNUAL_BILLING_MONTHS) || 10;
    const freeDays = Number(FREE_TRIAL_DAYS) || 14;
    const monthly = (seatCount, rate = partner) => seatCount * rate;
    const withGst = (v) => round2(v * (1 + gst));
    const gstOf = (v) => round2(v * gst);
    const annualOf = (v) => v * annualMonths;
    const plans = [
      {
        id: "solo",
        name: "Solo",
        tone: "tiger",
        tag: "1 seat · up to 4 workers",
        line: "For a partner crew of up to 4 workers, including an owner-operator.",
        seats: [
          "1 partner seat",
          "Crew of up to 4 workers",
          "Crews over 4 move to 2 seats at " + money(partnerTwo),
          "Owner administrator access included"
        ],
        monthly: monthly(1, partner),
        includes: [
          "All 16 trade portals and price cards",
          "Sealed-bid auction feed and bidding",
          "Crew logs, daily progress and photos",
          "Direct deposit crew payouts and holdbacks",
          "Schedule & Gantt, job map, safety papers",
          "Tiger Market, TradeSbook and the Store",
          "Guided in-app setup and import help"
        ],
        cta: { href: "#/contractor-apply", label: "Start 14-day free trial", primary: true },
        note: "Best for a partner crew of 1 to 4 workers."
      },
      {
        id: "crew",
        name: "Crew",
        tone: "ok",
        tag: "2 seats · up to 8 workers",
        line: "For a partner crew of 5 to 8 workers.",
        seats: [
          "2 partner seats",
          "Crew of up to 8 workers",
          "Crews over 8 move to the 3+ seat package at " + money(partnerPackage),
          "Owner administrator access included"
        ],
        monthly: monthly(2, partner),
        includes: [
          "Everything in Solo",
          "Two-seat crew allowance for up to 8 workers",
          "Work-order creation and material takeoff",
          "Estimates, quotes and phase pricing",
          "Launch auctions and award partners",
          "Customer book, messages and progress portal",
          "Sales dashboard and commission records"
        ],
        cta: { href: "#/contractor-apply", label: "Start 14-day free trial", primary: true },
        note: "Best for a partner crew of 5 to 8 workers. Sales seats are separate."
      },
      {
        id: "multi",
        name: "Multi-crew",
        tone: "viking",
        tag: "3+ seats · 12+ workers",
        line: "For a partner crew of 12 or more workers, and any crew over 8.",
        seats: [
          "3+ seats package",
          "Crew of 12+ workers",
          "Crews of 9 to 11 also sit on this package",
          "Owner administrator access included"
        ],
        monthly: monthly(1, partnerPackage),
        includes: [
          "Everything in Crew",
          "Three-seat package for large crews",
          "Crews of 9 or more workers",
          "Full Schedule & Gantt and lookaheads",
          "Company books, payroll, T4s and PD7A",
          "Owner dashboard and audit trail",
          "Priority setup help from the office"
        ],
        cta: { href: "mailto:office@tigerstriped.ca?subject=Tiger%20Striped%203%2B%20seat%20package", label: "Talk to the office", primary: false },
        note: "3+ seats is the " + money(partnerPackage) + " package at 12+ workers. Sales seats follow their own ladder."
      }
    ];
    const planCard = (p) => {
      const tax = gstOf(p.monthly);
      const total = withGst(p.monthly);
      const annual = annualOf(p.monthly);
      const annualTax = gstOf(annual);
      const annualTotal = withGst(annual);
      return `<article class="card pricing-card${p.id === "crew" ? " pricing-feature" : ""}">
        <div class="between wrap gap8">
          <div>
            <div class="pricing-kicker">${esc(p.name)} plan</div>
            <div class="pricing-tag">${esc(p.tag)}</div>
          </div>
          ${badge(p.id === "crew" ? "Most popular" : p.id === "multi" ? "Multi-crew" : "Solo", p.tone)}
        </div>
        <p class="pricing-line">${esc(p.line)}</p>
        <div class="pricing-price">
          <span class="pricing-amount num">${money(p.monthly)}</span>
          <span class="pricing-per">CAD / month<br>+ ${money(tax)} GST</span>
        </div>
        <div class="pricing-total">${money(total)} with GST each month</div>
        <div class="pricing-annual">
          <b>Annual: ${money(annual)} CAD</b> + ${money(annualTax)} GST = <b>${money(annualTotal)}</b> a year.
          <span>Pay for ${annualMonths} months, get 12. Save ${money(p.monthly * (12 - annualMonths))} a year.</span>
        </div>
        <ul class="pricing-seats">${p.seats.map((s2) => `<li>${icon("check")}${esc(s2)}</li>`).join("")}</ul>
        <ul class="pricing-list">${p.includes.map((s2) => `<li>${icon("check")}${esc(s2)}</li>`).join("")}</ul>
        <a class="btn ${p.cta.primary ? "primary" : "ghost"} block" href="${p.cta.href}">${esc(p.cta.label)}</a>
        <div class="tiny dim mt8">${esc(p.note)}</div>
      </article>`;
    };
    const feeRows = [
      ["Partner seat · 1 seat", "Crew of up to 4 workers", money(partner), money(gstOf(partner)), money(withGst(partner))],
      ["Partner seats · 2 seats", "Crew of 5 to 8 workers", money(partnerTwo), money(gstOf(partnerTwo)), money(withGst(partnerTwo))],
      ["Partner 3+ seat package", "Crew of 12+ workers; also covers crews of 9 to 11", money(partnerPackage), money(gstOf(partnerPackage)), money(withGst(partnerPackage))],
      ["Sales seat · 1 salesman", "One salesman on the sales team", money(sales), money(gstOf(sales)), money(withGst(sales))],
      ["Sales seats · 2 salesmen", "Two salesmen on the sales team", money(salesTwo), money(gstOf(salesTwo)), money(withGst(salesTwo))],
      ["Sales 3+ seat package", "Three or more salesmen; 3 seats on the package", money(salesPackage), money(gstOf(salesPackage)), money(withGst(salesPackage))],
      ["Annual billing", `12 months prepaid (${annualMonths} months' price)`, `From ${money(annualOf(partner))}`, `From ${money(gstOf(annualOf(partner)))}`, `From ${money(withGst(annualOf(partner)))}`],
      ["Onboarding and setup", "Guided app setup, tour and import help", money(0), money(0), money(0)],
      [`${freeDays}-day trial`, "New partners and sales associates", money(0), money(0), money(0)],
      ["Main partner advertising", "Optional premium page and placement, two per trade", money(mainPartner), money(gstOf(mainPartner)), money(withGst(mainPartner))],
      ["Bid fee", `Per sealed bid, when a free-bid window is not running`, money(bidFee), money(gstOf(bidFee)), money(withGst(bidFee))],
      ["Homeowner account", "Quotes, contracts, progress, invoices and messages", money(0), money(0), money(0)]
    ];
    const faq = [
      ["Is there a setup or onboarding fee?", `No. Every plan includes guided in-app setup, the interactive tour and import help. On-site training is not part of the published price; ask the office for a written quote if you want it.`],
      ["How do partner crew seats work?", `A crew of up to 4 workers is 1 seat at ${money(partner)} a month. A crew of 5 to 8 workers is 2 seats at ${money(partnerTwo)} a month. A crew of 9 or more workers sits on the 3+ seat package at ${money(partnerPackage)} a month, built for crews of 12+ workers.`],
      ["How do sales seats work?", `1 salesman is 1 seat at ${money(sales)} a month. 2 salesmen is 2 seats at ${money(salesTwo)} a month. 3 or more salesmen is 3 seats at the ${money(salesPackage)} package. A sales seat is for a person who builds work orders, prices takeoffs, launches auctions, manages the customer book and follows up on quotes.`],
      ["How does annual billing work?", `Annual billing prepays 12 months for the price of ${annualMonths}. The discount is built into the annual price shown on each plan. Annual billing is by invoice; card checkout in the app is monthly.`],
      ["Is GST included?", `No. Every price on this page is in Canadian dollars before tax. Alberta GST is ${Math.round(gst * 100)}% and is shown as a separate line on the plan, the invoice and the receipt.`],
      ["How do I pay?", `Partner seats are paid from your partner funds balance by card or debit through Stripe, or by Interac e-Transfer to office@tigerstriped.ca with the memo PARTNER-your ID. Sales seats can be paid by card through the Stripe link. Tiger Striped adds no surcharge to seat payments; Stripe's own card processing rate applies.`],
      ["What happens after the trial?", `You get ${freeDays} days free. Before the trial ends, choose a monthly or annual plan. If you do not choose one, paid features pause; your records stay on file and you can start again later.`],
      ["Are there long contracts or exit fees?", `Monthly plans are month to month and renew each month. Cancel before the next billing date and no further monthly seat fee is charged. Annual plans are prepaid for 12 months. The partner agreement and the main partner advertising terms set out the full terms.`],
      ["Can I change plans later?", `Yes. Seats follow your crew size and sales team size each month: up to 4 workers is 1 seat, up to 8 workers is 2 seats, and 9 or more workers is the 3+ seat package at ${money(partnerPackage)}. Sales seats follow the same ladder by head count. Changes are settled on the next invoice.`],
      ["Where are Tiger Striped's books and payroll?", `The owner administrator account includes the native ledger, GST returns, job costing, payroll, T4s and PD7A in every plan that includes the office side. Solo partner seats do not open the company books or payroll.`]
    ];
    return {
      title: "Plans & pricing",
      eyebrow: "Pricing",
      html: `
      <div class="pricing-page">
      <div class="pricing-hero">
        <span class="ts-eyebrow"><span class="ts-dot"></span>Published prices · no quote needed</span>
        <h1>Simple plans.<br><em>Published prices.</em></h1>
        <p class="pricing-lede">Partner crews pay by crew size: 1 seat at ${money(partner)} for up to 4 workers, 2 seats at ${money(partnerTwo)} for up to 8 workers, and the ${money(partnerPackage)} 3+ seat package for 12+ workers. Sales seats follow the same ladder: 1 salesman is ${money(sales)}, 2 salesmen are ${money(salesTwo)}, and 3+ salesmen are ${money(salesPackage)}. Every price is on this page.</p>
        <div class="pricing-hero-actions">
          <a class="btn primary" href="#/contractor-apply">${icon("plus")}Apply as a partner</a>
          <a class="btn ghost" href="#/booking">${icon("calendar")}Book a visit</a>
          <a class="btn ghost" href="#/calculator">${icon("chart")}Compare 3-year costs</a>
          <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
          <a class="btn ghost" href="#/signin">${icon("lock")}Sign in</a>
        </div>
        <div class="pricing-currency">All prices in CAD · ${Math.round(gst * 100)}% Alberta GST shown separately · Last updated December 30, 2026</div>
      </div>

      <div class="pricing-note">${icon("shield")} <span><b>The short version:</b> a partner crew of up to 4 workers pays ${money(withGst(partner))} a month including GST for 1 seat; 5 to 8 workers pays ${money(withGst(partnerTwo))} for 2 seats; 9 or more sits on the 3+ seat package at ${money(withGst(partnerPackage))}. Sales seats: 1 salesman ${money(withGst(sales))}, 2 salesmen ${money(withGst(salesTwo))}, 3+ salesmen ${money(withGst(salesPackage))} with GST. Setup is ${money(0)}. New partners and sales associates get their first ${freeDays} days free.</span></div>

      <div class="pricing-grid">${plans.map(planCard).join("")}</div>

      <div class="pricing-included">
        <div class="card">
          <div class="card-head"><h3>${icon("roof")}What every plan includes</h3>${badge("One app", "muted")}</div>
          <div class="grid g2 pricing-includes-grid">
            <div>${icon("check")}All 16 Alberta trade portals, price cards and material takeoffs</div>
            <div>${icon("check")}Guided interactive tour and in-app company setup</div>
            <div>${icon("check")}Tiger Market, TradeSbook and the Tiger Striped Store</div>
            <div>${icon("check")}Phone-first pages, installable app and offline reading</div>
            <div>${icon("check")}Role-based access and an audit trail of changes</div>
            <div>${icon("check")}Secure sync across phone and computer</div>
          </div>
          <div class="tiny dim mt10">Office, books, payroll, dispatch and the customer book belong to the sales seats and the owner administrator. A Solo partner seat does not open those office screens.</div>
        </div>
      </div>

      <div class="pricing-section-head">
        <h2>Every fee, in one table</h2>
        <p class="small muted">If a charge is not on this list, it is not a published Tiger Striped charge. Optional paid services, if added later, always come with a written price first.</p>
      </div>
      <div class="card pricing-table-card">
        <div class="table-wrap">
          <table class="data pricing-table">
            <thead><tr><th>Item</th><th>What it covers</th><th class="r">CAD before GST</th><th class="r">GST (${Math.round(gst * 100)}%)</th><th class="r">CAD with GST</th></tr></thead>
            <tbody>${feeRows.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="r num">${esc(r[2])}</td><td class="r num">${esc(r[3])}</td><td class="r num"><b>${esc(r[4])}</b></td></tr>`).join("")}</tbody>
          </table>
        </div>
        <div class="tiny dim mt10">Payment: partner seats are paid from partner funds by card, debit or Interac e-Transfer. Card payments are processed by Stripe; Tiger Striped adds no surcharge to seat payments. Returned or stopped payments can pause bidding or seat access until the balance is cleared. Bid fees are charged per bid and are not refunded when a bid does not win. Free-bid windows may be offered from time to time; the fee shown in the app applies when you bid.</div>
      </div>

      <div class="pricing-section-head">
        <h2>Questions before you start</h2>
        <p class="small muted">Plain answers to the questions buyers ask first.</p>
      </div>
      <div class="pricing-faq">
        ${faq.map(([q, a]) => `<details class="card pricing-faq-item"><summary>${esc(q)}</summary><p class="small muted">${esc(a)}</p></details>`).join("")}
      </div>

      <div class="card pricing-cta mt18">
        <div>
          <h3>Ready to try it?</h3>
          <p class="small muted">Complete the partner application. The office approves you, your ${freeDays}-day trial starts, and you can bid or build work orders from a phone the same day.</p>
        </div>
        <div class="btn-row">
          <a class="btn primary" href="#/contractor-apply">${icon("plus")}Apply as a partner</a>
          <a class="btn ghost" href="mailto:office@tigerstriped.ca?subject=Tiger%20Striped%20plans">${icon("mail")}Email the office</a>
        </div>
      </div>

      <div class="note mt18"><b>Need a custom mix or many seats?</b> Email <a href="mailto:office@tigerstriped.ca?subject=Tiger%20Striped%20Multi-crew%20plan">office@tigerstriped.ca</a> or call the office at <a href="tel:+15879146423">1-587-914-6423</a>. We will send a written plan and annual invoice before anything is charged.</div>
      <div class="tiny dim mt12">Prices and terms last checked December 30, 2026. These are the prices the app uses for partner and sales seats. Applicable taxes are shown separately. The partner agreement and advertising terms govern the services; this page is a summary, not the contract.</div>
      </div>
      `
    };
  }
