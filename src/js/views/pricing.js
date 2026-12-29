  // files/js/views/pricing.js
  /* The public price list. Every figure on this page is read from the same
     constants the app uses to bill seats, so the page and the invoice cannot
     drift apart. */
  function pricingPage() {
    const partner = Number(SUB_PER_SEAT) || 400;
    const sales = Number(SALES_SEAT) || 400;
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
        tag: "One crew, one login",
        line: "For the owner-operator who measures, bids and runs one crew.",
        seats: [
          "1 partner seat",
          "One crew on that partner account",
          "No per-worker charge",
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
        note: "Best for a partner crew that wants the work, not the office."
      },
      {
        id: "crew",
        name: "Crew",
        tone: "ok",
        tag: "Most popular",
        line: "For a contractor with one crew and one person selling and running the office.",
        seats: [
          "1 partner seat",
          "1 sales seat",
          "One crew on that partner account",
          "Owner administrator access included"
        ],
        monthly: monthly(1, partner) + monthly(1, sales),
        includes: [
          "Everything in Solo",
          "Work-order creation and material takeoff",
          "Estimates, quotes and phase pricing",
          "Launch auctions and award partners",
          "Customer book, messages and progress portal",
          "Sales dashboard and commission records",
          "Invoices, receipts, GST and the books"
        ],
        cta: { href: "#/contractor-apply", label: "Start 14-day free trial", primary: true },
        note: "Best for a small roofing or multi-trade company ready to stop retyping jobs."
      },
      {
        id: "multi",
        name: "Multi-crew",
        tone: "viking",
        tag: "Office + crews",
        line: "For a growing company with several partner crews and an office team.",
        seats: [
          "3 partner seats",
          "2 sales seats",
          "One crew per partner seat",
          "Owner administrator access included"
        ],
        monthly: monthly(3, partner) + monthly(2, sales),
        includes: [
          "Everything in Crew",
          "Three independent partner accounts",
          "Two sales desks for quotes and customer follow-up",
          "Full Schedule & Gantt and lookaheads",
          "Company books, payroll, T4s and PD7A",
          "Owner dashboard and audit trail",
          "Priority setup help from the office"
        ],
        cta: { href: "mailto:office@tigerstriped.ca?subject=Tiger%20Striped%20Multi-crew%20plan", label: "Talk to the office", primary: false },
        note: "Need another mix? Add extra seats at the same monthly price, one crew per partner seat."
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
      ["Partner seat", "One contractor partner account and one crew", money(partner), money(gstOf(partner)), money(withGst(partner))],
      ["Sales seat", "One person selling, estimating and running the office", money(sales), money(gstOf(sales)), money(withGst(sales))],
      ["Extra seat", "Add a partner or sales seat to any plan", money(partner), money(gstOf(partner)), money(withGst(partner))],
      ["Annual billing", `12 months prepaid (${annualMonths} months' price)`, `${money(annualOf(partner))} per seat`, `${money(gstOf(annualOf(partner)))} per seat`, `${money(withGst(annualOf(partner)))} per seat`],
      ["Onboarding and setup", "Guided app setup, tour and import help", money(0), money(0), money(0)],
      [`${freeDays}-day trial`, "New partners and sales associates", money(0), money(0), money(0)],
      ["Main partner advertising", "Optional premium page and placement, two per trade", money(mainPartner), money(gstOf(mainPartner)), money(withGst(mainPartner))],
      ["Bid fee", `Per sealed bid, when a free-bid window is not running`, money(bidFee), money(gstOf(bidFee)), money(withGst(bidFee))],
      ["Homeowner account", "Quotes, contracts, progress, invoices and messages", money(0), money(0), money(0)]
    ];
    const faq = [
      ["Is there a setup or onboarding fee?", `No. Every plan includes guided in-app setup, the interactive tour and import help. On-site training is not part of the published price; ask the office for a written quote if you want it.`],
      ["Does crew size change the price?", `No. One partner seat covers one crew, with no per-worker charge for the people on that crew. A second crew needs a second partner seat.`],
      ["What is a sales seat?", `A sales seat is for a person who builds work orders, prices takeoffs, launches auctions, manages the customer book and follows up on quotes. A partner seat bids, runs the crew and tracks progress. The same person does not need both.`],
      ["How does annual billing work?", `Annual billing prepays 12 months for the price of ${annualMonths}. The discount is built into the annual price shown on each plan. Annual billing is by invoice; card checkout in the app is monthly.`],
      ["Is GST included?", `No. Every price on this page is in Canadian dollars before tax. Alberta GST is ${Math.round(gst * 100)}% and is shown as a separate line on the plan, the invoice and the receipt.`],
      ["How do I pay?", `Partner seats are paid from your partner funds balance by card or debit through Stripe, or by Interac e-Transfer to office@tigerstriped.ca with the memo PARTNER-your ID. Sales seats can be paid by card through the Stripe link. Tiger Striped adds no surcharge to seat payments; Stripe's own card processing rate applies.`],
      ["What happens after the trial?", `You get ${freeDays} days free. Before the trial ends, choose a monthly or annual plan. If you do not choose one, paid features pause; your records stay on file and you can start again later.`],
      ["Are there long contracts or exit fees?", `Monthly plans are month to month and renew each month. Cancel before the next billing date and no further monthly seat fee is charged. Annual plans are prepaid for 12 months. The partner agreement and the main partner advertising terms set out the full terms.`],
      ["Can I change plans later?", `Yes. Add or remove seats as the company changes. Extra partner and sales seats are always ${money(partner)} CAD per month plus GST, and credits or extra seats are settled on the next invoice.`],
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
        <p class="pricing-lede">One partner seat covers one crew. A sales seat adds the office desk. Every seat is ${money(partner)} CAD a month plus GST, and every price is on this page so you can compare before you talk to us.</p>
        <div class="pricing-hero-actions">
          <a class="btn primary" href="#/contractor-apply">${icon("plus")}Apply as a partner</a>
          <a class="btn ghost" href="#/booking">${icon("calendar")}Book a visit</a>
          <a class="btn ghost" href="#/calculator">${icon("chart")}Compare 3-year costs</a>
          <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
          <a class="btn ghost" href="#/signin">${icon("lock")}Sign in</a>
        </div>
        <div class="pricing-currency">All prices in CAD · ${Math.round(gst * 100)}% Alberta GST shown separately · Last updated December 23, 2026</div>
      </div>

      <div class="pricing-note">${icon("shield")} <span><b>The short version:</b> a partner seat is ${money(withGst(partner))} a month including GST, a sales seat is ${money(withGst(sales))} a month including GST, and setup is ${money(0)}. New partners and sales associates get their first ${freeDays} days free. The exact monthly and annual figures are below.</span></div>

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
      <div class="tiny dim mt12">Prices and terms last checked December 23, 2026. These are the prices the app uses for partner and sales seats. Applicable taxes are shown separately. The partner agreement and advertising terms govern the services; this page is a summary, not the contract.</div>
      </div>
      `
    };
  }
