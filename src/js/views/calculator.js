  // files/js/views/calculator.js
  /* The 3-year cost calculator, now inside the app. Tiger Striped defaults come
     from the same seat and GST constants the app bills with. ServiceTitan is
     quote-only, so its numbers are labelled planning scenarios, not quotes. */
  var COST_CALC_VALUES = null;
  var COST_CALC_PRESETS = {
    low: { stPerTech: 199, stSetup: 5000 },
    mid: { stPerTech: 299, stSetup: 15000 },
    high: { stPerTech: 500, stSetup: 50000 }
  };
  function costCalcDefaults() {
    return {
      tigerCrewSeats: 1,
      tigerSalesSeats: 2,
      tigerSeatRate: Number(typeof SUB_PER_SEAT !== "undefined" ? SUB_PER_SEAT : 400) || 400,
      tigerSetup: 0,
      tigerAddons: 0,
      tigerReportFee: 0,
      tigerCardRate: 2.9,
      stTechs: 5,
      stPerTech: 299,
      stSetup: 15000,
      stAddons: 0,
      stReportFee: 0,
      stCardRate: 2.9,
      years: 3,
      jobsMonth: 20,
      fx: 1.44,
      taxRate: Math.round((Number(typeof GST_RATE !== "undefined" ? GST_RATE : 0.05) || 0.05) * 1000) / 10,
      cardVolume: 0,
      tigerJobs: 20,
      stJobs: 20
    };
  }
  function costCalcState() {
    if (!COST_CALC_VALUES) COST_CALC_VALUES = costCalcDefaults();
    else {
      const defaults = costCalcDefaults();
      Object.keys(defaults).forEach((key) => {
        if (COST_CALC_VALUES[key] === undefined) COST_CALC_VALUES[key] = defaults[key];
      });
    }
    return COST_CALC_VALUES;
  }
  function costCalcNum(value) {
    const n = Number(String(value == null ? "" : value).replace(/[^0-9.\-]/g, ""));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  function costCalcNumbers(raw = costCalcState()) {
    const v = {};
    Object.keys(costCalcDefaults()).forEach((key) => { v[key] = costCalcNum(raw[key]); });
    v.years = Math.max(1, Math.min(10, Math.round(v.years || 3)));
    v.jobsMonth = Math.max(0, v.jobsMonth);
    v.fx = Math.max(0.1, v.fx || 1.44);
    return v;
  }
  var costCalcMoneyFmt = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
  function costCalcFmt(value) {
    return costCalcMoneyFmt.format(Math.round(value || 0)).replace("$", "C$");
  }
  function costCalcMath(v) {
    const months = v.years * 12;
    const tigerSeats = (v.tigerCrewSeats + v.tigerSalesSeats) * v.tigerSeatRate;
    const tigerMonthly = tigerSeats + v.tigerAddons;
    const tigerSub = tigerMonthly * months;
    const tigerSetup = v.tigerSetup;
    const tigerReports = v.tigerReportFee * v.tigerJobs * months;
    const tigerPay = v.cardVolume * v.tigerCardRate / 100 * months;
    const tigerPre = tigerSub + tigerSetup + tigerReports + tigerPay;
    const tigerTax = tigerPre * v.taxRate / 100;
    const tigerIncl = tigerPre + tigerTax;
    const stMonthlyUsd = v.stTechs * v.stPerTech + v.stAddons;
    const stSub = stMonthlyUsd * v.fx * months;
    const stSetup = v.stSetup * v.fx;
    const stReports = v.stReportFee * v.stJobs * v.fx * months;
    const stPay = v.cardVolume * v.stCardRate / 100 * months;
    const stPre = stSub + stSetup + stReports + stPay;
    const stTax = stPre * v.taxRate / 100;
    const stIncl = stPre + stTax;
    return {
      months, tigerSub, tigerSetup, tigerReports, tigerPay, tigerPre, tigerTax, tigerIncl,
      stSub, stSetup, stReports, stPay, stPre, stTax, stIncl,
      diff: stPre - tigerPre, diffIncl: stIncl - tigerIncl
    };
  }
  function costCalcField(label, key, hint, opts = {}) {
    const state = costCalcState();
    const raw = state[key];
    return `<label class="calc-field" for="calc-${key}">
      <span><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
      <input id="calc-${key}" data-calc-key="${key}" type="number" inputmode="decimal" value="${esc(raw)}" min="${opts.min == null ? 0 : opts.min}" ${opts.max != null ? `max="${opts.max}"` : ""} step="${opts.step == null ? 1 : opts.step}" aria-label="${esc(label)}">
    </label>`;
  }
  function costCalcVerdict(v, r) {
    const gap = Math.abs(r.diff);
    const years = `${v.years} year${v.years === 1 ? "" : "s"}`;
    if (gap < 1) return `<b>The two options cost about the same</b> under these inputs. Check the scope and contract terms before choosing on price.`;
    if (r.diff >= 0) return `<b>Tiger Striped is ${costCalcFmt(gap)} lower before tax</b> over ${years} (${costCalcFmt(gap / r.months)} per month), under these inputs. Including GST, the gap is ${costCalcFmt(Math.abs(r.diffIncl))}. Check that the quote covers the same users, reports, implementation, support and integrations.`;
    return `<b>ServiceTitan is ${costCalcFmt(gap)} lower before tax</b> over ${years} (${costCalcFmt(gap / r.months)} per month), under these inputs. Including GST, the gap is ${costCalcFmt(Math.abs(r.diffIncl))}. Check what the Tiger Striped quote includes for books, payroll and setup.`;
  }
  function costCalcDiffText(a, b) {
    const diff = b - a;
    return `${diff > 0 ? "+" : ""}${costCalcFmt(diff)}`;
  }
  function costCalcPage() {
    const raw = costCalcState();
    const v = costCalcNumbers(raw);
    const r = costCalcMath(v);
    const gap = Math.abs(r.diff);
    const lowerIsTiger = r.diff >= 0;
    const max = Math.max(r.tigerPre, r.stPre, 1);
    const tigerPct = (r.tigerPre / max * 100).toFixed(2);
    const stPct = (r.stPre / max * 100).toFixed(2);
    const yearsLabel = `${v.years} year${v.years === 1 ? "" : "s"}`;
    const activePreset = Object.keys(COST_CALC_PRESETS).find((name) => v.stPerTech === COST_CALC_PRESETS[name].stPerTech && v.stSetup === COST_CALC_PRESETS[name].stSetup) || "";
    return {
      title: "Cost calculator",
      eyebrow: "Tiger Striped · Planning tool",
      html: `
      <div class="page-head">
        <div><h1>${icon("chart")}3-year cost calculator</h1><div class="lede">Change any number to match written quotes. Tiger Striped defaults use the in-app seat rate and 5% GST; ServiceTitan is quote-only, so its numbers are planning scenarios. All results show in Canadian dollars before tax, with GST shown separately.</div></div>
        <div class="actions"><a class="btn ghost" href="#/pricing">${icon("card")}Plans &amp; pricing</a><a class="btn ghost" href="#/today">${icon("home")}Back to Today</a></div>
      </div>
      <div class="calc-meta">Defaults: 5 field technicians · 2 sales seats · 3 years · 1.44 CAD per USD · 5% GST · payment fees set to zero</div>
      <div class="calc-actions">
        <button class="btn primary" type="button" data-calc-print>${icon("file")}Print / save as PDF</button>
        <button class="btn ghost" type="button" data-calc-reset>${icon("activity")}Reset defaults</button>
      </div>

      <div class="calc-summary mt14" aria-live="polite">
        <div class="card calc-sum tiger"><div class="calc-sum-label">Tiger Striped</div><div class="calc-sum-value num" id="calc-tigerTotal">${costCalcFmt(r.tigerPre)}</div><div class="calc-sum-sub" id="calc-tigerMonthly">${yearsLabel} total before tax · ${costCalcFmt(r.tigerPre / r.months)}/mo</div></div>
        <div class="card calc-sum st"><div class="calc-sum-label">ServiceTitan</div><div class="calc-sum-value num" id="calc-stTotal">${costCalcFmt(r.stPre)}</div><div class="calc-sum-sub" id="calc-stMonthly">${yearsLabel} total before tax · ${costCalcFmt(r.stPre / r.months)}/mo</div></div>
        <div class="card calc-sum gap"><div class="calc-sum-label">Difference</div><div class="calc-sum-value num" id="calc-diffTotal">${costCalcFmt(gap)}</div><div class="calc-sum-sub" id="calc-diffLabel">${lowerIsTiger ? `Tiger Striped is lower over ${yearsLabel}` : `ServiceTitan is lower over ${yearsLabel}`}</div></div>
        <div class="card calc-sum"><div class="calc-sum-label">Tax included</div><div class="calc-sum-value num" id="calc-taxTotal">${costCalcFmt(r.tigerTax + r.stTax)}</div><div class="calc-sum-sub" id="calc-taxLabel">GST on both at ${v.taxRate || 0}%</div></div>
      </div>

      <div class="calc-grid2 mt14">
        <section class="card calc-panel tiger-card">
          <h2>${icon("hammer")}Tiger Striped</h2>
          <p class="calc-hint">Default is the in-app C$${v.tigerSeatRate || 0} per seat per month, plus GST. Partner crew tiers: 1 seat $400 (up to 4 workers), 2 seats $800 (up to 8 workers), 3+ seats $2,500 (12+ workers). Sales tiers: 1 salesman = 1 seat $400, 2 salesmen = 2 seats $800, 3+ salesmen = 3 seats at $2,500. Replace this with a written quote.</p>
          ${costCalcField("Contractor seats", "tigerCrewSeats", "1 seat per 4 workers, 2 per 4\u20138, 3+ package for 12+", { step: 1 })}
          ${costCalcField("Sales seats", "tigerSalesSeats", "1 salesman = 1 seat, 2 = 2 seats, 3+ = 3 seats", { step: 1 })}
          ${costCalcField("Monthly rate per seat", "tigerSeatRate", "CAD, before GST", { step: 10 })}
          ${costCalcField("One-time setup", "tigerSetup", "CAD; zero in the absence of a published fee", { step: 100 })}
          ${costCalcField("Monthly add-ons", "tigerAddons", "CAD; enter quote extras", { step: 10 })}
          ${costCalcField("Report fee per job", "tigerReportFee", "CAD; native measurement = 0", { step: 5 })}
          ${costCalcField("Card processing rate", "tigerCardRate", "% of monthly card volume; 0 if unused", { step: 0.1 })}
        </section>

        <section class="card calc-panel st-card">
          <h2>${icon("chart")}ServiceTitan</h2>
          <p class="calc-hint">ServiceTitan is quote-only. Presets use its ROI calculator tiers (US$199, US$249, US$299) and the reported third-party range up to US$500 per technician per month. Setup presets use reported estimates, not ServiceTitan prices.</p>
          <div class="calc-presets" role="group" aria-label="ServiceTitan scenario presets">
            <button type="button" class="calc-preset${activePreset === "low" ? " active" : ""}" data-calc-preset="low">Low: US$199 + US$5k setup</button>
            <button type="button" class="calc-preset${activePreset === "mid" ? " active" : ""}" data-calc-preset="mid">Mid: US$299 + US$15k setup</button>
            <button type="button" class="calc-preset${activePreset === "high" ? " active" : ""}" data-calc-preset="high">High: US$500 + US$50k setup</button>
          </div>
          ${costCalcField("Field technicians billed", "stTechs", "ServiceTitan prices mainly per field technician", { step: 1 })}
          ${costCalcField("Monthly rate per technician", "stPerTech", "USD, before tax", { step: 5 })}
          ${costCalcField("Implementation / onboarding", "stSetup", "USD, one time", { step: 500 })}
          ${costCalcField("Monthly Pro add-ons", "stAddons", "USD; Dispatch Pro, Marketing Pro, etc.", { step: 50 })}
          ${costCalcField("Report fee per job", "stReportFee", "USD; EagleView, Hover, GAF QuickMeasure", { step: 5 })}
          ${costCalcField("Card processing rate", "stCardRate", "% of monthly card volume; 0 if unused", { step: 0.1 })}
        </section>
      </div>

      <section class="card calc-panel mt14">
        <h2>Shared assumptions</h2>
        <p class="calc-hint">Use the same crew size, job volume and term for both products. The exchange rate only affects ServiceTitan's USD prices.</p>
        <div class="calc-shared-grid">
          ${costCalcField("Years to compare", "years", "", { min: 1, max: 10, step: 1 })}
          ${costCalcField("Jobs per month", "jobsMonth", "", { step: 1 })}
          ${costCalcField("CAD per USD", "fx", "", { min: 0.5, max: 3, step: 0.01 })}
          ${costCalcField("GST / tax rate %", "taxRate", "", { min: 0, max: 30, step: 0.5 })}
          ${costCalcField("Monthly card volume (CAD)", "cardVolume", "", { step: 1000 })}
          ${costCalcField("Tiger report jobs per month", "tigerJobs", "", { step: 1 })}
          ${costCalcField("ServiceTitan report jobs per month", "stJobs", "", { step: 1 })}
          <label class="calc-field" for="calc-currencyNote"><span><b>Currency</b><small>All results in CAD</small></span><input id="calc-currencyNote" type="text" value="All results in CAD" disabled></label>
        </div>
      </section>

      <section class="card calc-panel mt14">
        <div class="card-head"><h3>${icon("chart")}${yearsLabel} total before tax</h3><span class="tiny dim" id="calc-chartHint">Bars use the same scale. Shared term: ${yearsLabel} at ${v.fx.toFixed(2)} CAD per USD.</span></div>
        <div class="calc-bars">
          <div class="calc-bar-row">
            <div class="calc-bar-label">Tiger Striped<small id="calc-tigerBarSub">${(v.tigerCrewSeats + v.tigerSalesSeats)} seats × ${costCalcFmt(v.tigerSeatRate)}/mo + add-ons</small></div>
            <div class="calc-bar-track"><div class="calc-bar-fill tiger" id="calc-tigerBar" style="width:${tigerPct}%"></div></div>
            <div class="calc-bar-value num" id="calc-tigerBarVal">${costCalcFmt(r.tigerPre)}</div>
          </div>
          <div class="calc-bar-row">
            <div class="calc-bar-label">ServiceTitan<small id="calc-stBarSub">${v.stTechs} techs × US$${Math.round(v.stPerTech).toLocaleString("en-CA")}/mo + add-ons</small></div>
            <div class="calc-bar-track"><div class="calc-bar-fill st" id="calc-stBar" style="width:${stPct}%"></div></div>
            <div class="calc-bar-value num" id="calc-stBarVal">${costCalcFmt(r.stPre)}</div>
          </div>
        </div>
        <div class="calc-verdict" id="calc-verdict">${costCalcVerdict(v, r)}</div>
      </section>

      <section class="card calc-panel mt14">
        <div class="card-head"><h3>Cost breakdown</h3><span class="tiny dim">CAD, before and with GST</span></div>
        <div class="table-wrap">
          <table class="data calc-table">
            <thead><tr><th>Cost line</th><th class="r">Tiger Striped</th><th class="r">ServiceTitan</th><th class="r">Difference</th></tr></thead>
            <tbody>
              <tr><td>Seat / subscription fees</td><td class="r num" id="calc-rTigerSub">${costCalcFmt(r.tigerSub)}</td><td class="r num" id="calc-rStSub">${costCalcFmt(r.stSub)}</td><td class="r num" id="calc-rSubDiff">${costCalcDiffText(r.tigerSub, r.stSub)}</td></tr>
              <tr><td>One-time setup / implementation</td><td class="r num" id="calc-rTigerSetup">${costCalcFmt(r.tigerSetup)}</td><td class="r num" id="calc-rStSetup">${costCalcFmt(r.stSetup)}</td><td class="r num" id="calc-rSetupDiff">${costCalcDiffText(r.tigerSetup, r.stSetup)}</td></tr>
              <tr><td>Measurement / report fees</td><td class="r num" id="calc-rTigerReports">${costCalcFmt(r.tigerReports)}</td><td class="r num" id="calc-rStReports">${costCalcFmt(r.stReports)}</td><td class="r num" id="calc-rReportsDiff">${costCalcDiffText(r.tigerReports, r.stReports)}</td></tr>
              <tr><td>Payment processing</td><td class="r num" id="calc-rTigerPay">${costCalcFmt(r.tigerPay)}</td><td class="r num" id="calc-rStPay">${costCalcFmt(r.stPay)}</td><td class="r num" id="calc-rPayDiff">${costCalcDiffText(r.tigerPay, r.stPay)}</td></tr>
              <tr class="total"><td>Total before tax</td><td class="r num" id="calc-rTigerTotal">${costCalcFmt(r.tigerPre)}</td><td class="r num" id="calc-rStTotal">${costCalcFmt(r.stPre)}</td><td class="r num" id="calc-rTotalDiff">${costCalcDiffText(r.tigerPre, r.stPre)}</td></tr>
              <tr><td>GST / tax</td><td class="r num" id="calc-rTigerTax">${costCalcFmt(r.tigerTax)}</td><td class="r num" id="calc-rStTax">${costCalcFmt(r.stTax)}</td><td class="r num" id="calc-rTaxDiff">${costCalcDiffText(r.tigerTax, r.stTax)}</td></tr>
              <tr class="total"><td>Total including tax</td><td class="r num" id="calc-rTigerIncl">${costCalcFmt(r.tigerIncl)}</td><td class="r num" id="calc-rStIncl">${costCalcFmt(r.stIncl)}</td><td class="r num" id="calc-rInclDiff">${costCalcDiffText(r.tigerIncl, r.stIncl)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card calc-panel mt14">
        <div class="card-head"><h3>Assumptions, limits and sources</h3></div>
        <ul class="calc-notes">
          <li><b>Tiger Striped planning price:</b> the app starts at C$${Number(typeof SUB_PER_SEAT !== "undefined" ? SUB_PER_SEAT : 400) || 400} per seat per month plus GST. Partner crew seats follow crew size: 1 seat $400 for up to 4 workers, 2 seats $800 for up to 8 workers, and 3+ seats at the $2,500 package for 12+ workers (also covering 9 to 11). Sales seats follow the sales team: 1 salesman is 1 seat at $400, 2 salesmen are 2 seats at $800, and 3+ salesmen are 3 seats at the $2,500 package. This is an in-app seat plan, not a published roofing platform plan. Confirm the company contract before relying on it.</li>
          <li><b>ServiceTitan price:</b> quote-only. Its pricing page lists Core, Demand AI, Field AI and MAX with no dollar amounts, serves contractors from four trucks in one shop upward, and sells Pro products separately. Its ROI calculator uses US$199 / US$249 / US$299 per technician per month. Third-party 2026 estimates put the range at US$245–US$500 per technician per month and implementation at US$5,000–US$50,000. These are scenarios, not a ServiceTitan quote.</li>
          <li><b>Contract terms:</b> new ServiceTitan customers typically sign 12- to 36-month agreements that renew automatically; early exit can cost the remaining payments. The default term here is 36 months to match that market practice.</li>
          <li><b>Not included:</b> taxes beyond the chosen rate, internal staff time, financing dealer costs, third-party payroll or accounting software, phone or messaging fees, and any add-ons not entered above. Report fees default to zero: Tiger uses its native takeoff; ServiceTitan can order EagleView, GAF QuickMeasure or Hover reports, which are billed separately.</li>
          <li><b>Exchange rate:</b> 1.44 CAD per USD, rounded from market references on December 22, 2026. Change it to your bank's rate.</li>
          <li><b>Sources:</b> <a href="https://www.servicetitan.com/pricing" target="_blank" rel="noopener">ServiceTitan pricing</a> · <a href="https://help.servicetitan.com/docs/payroll-management" target="_blank" rel="noopener">ServiceTitan payroll help</a> · <a href="https://roofingsoftwareguide.com/guides/servicetitan-pricing-roofing/" target="_blank" rel="noopener">Roofing Software Guide pricing breakdown</a> · <a href="https://alpenglowai.com/blog/servicetitan-pricing" target="_blank" rel="noopener">Alpenglow pricing review (Dec 14, 2026)</a> · Tiger Striped source: <code>src/js/state.js</code>, <code>src/js/stripe-pay.js</code>, <code>src/js/contracts.js</code>.</li>
        </ul>
      </section>
      <div class="note mt18"><b>Planning tool only.</b> This is not a quote. Get both quotes in writing and compare the same users, reports, setup, support and integrations. <a href="#/pricing">See Tiger Striped plans and prices</a>.</div>`
    };
  }
  function costCalcSyncInputs() {
    document.querySelectorAll("[data-calc-key]").forEach((el) => {
      const key = el.dataset.calcKey;
      const state = costCalcState();
      if (document.activeElement !== el && state[key] !== undefined) el.value = state[key];
    });
  }
  function costCalcApply() {
    const state = costCalcState();
    const v = costCalcNumbers(state);
    const r = costCalcMath(v);
    const set = (suffix, text) => {
      const el = document.getElementById(`calc-${suffix}`);
      if (el) el.textContent = text;
    };
    const lowerIsTiger = r.diff >= 0;
    const gap = Math.abs(r.diff);
    const yearsLabel = `${v.years} year${v.years === 1 ? "" : "s"}`;
    set("tigerTotal", costCalcFmt(r.tigerPre));
    set("stTotal", costCalcFmt(r.stPre));
    set("diffTotal", costCalcFmt(gap));
    set("diffLabel", lowerIsTiger ? `Tiger Striped is lower over ${yearsLabel}` : `ServiceTitan is lower over ${yearsLabel}`);
    set("tigerMonthly", `${yearsLabel} total before tax · ${costCalcFmt(r.tigerPre / r.months)}/mo`);
    set("stMonthly", `${yearsLabel} total before tax · ${costCalcFmt(r.stPre / r.months)}/mo`);
    set("taxTotal", costCalcFmt(r.tigerTax + r.stTax));
    set("taxLabel", `GST on both at ${v.taxRate || 0}%`);
    const max = Math.max(r.tigerPre, r.stPre, 1);
    const tigerBar = document.getElementById("calc-tigerBar");
    const stBar = document.getElementById("calc-stBar");
    if (tigerBar) tigerBar.style.width = `${(r.tigerPre / max * 100).toFixed(2)}%`;
    if (stBar) stBar.style.width = `${(r.stPre / max * 100).toFixed(2)}%`;
    set("tigerBarVal", costCalcFmt(r.tigerPre));
    set("stBarVal", costCalcFmt(r.stPre));
    set("tigerBarSub", `${(v.tigerCrewSeats + v.tigerSalesSeats)} seats × ${costCalcFmt(v.tigerSeatRate)}/mo + add-ons`);
    set("stBarSub", `${v.stTechs} techs × US$${Math.round(v.stPerTech).toLocaleString("en-CA")}/mo + add-ons`);
    const heading = document.querySelector(".calc-panel .card-head h3");
    if (heading && /total before tax/i.test(heading.textContent || "")) heading.innerHTML = `${icon("chart")}${esc(yearsLabel)} total before tax`;
    set("chartHint", `Bars use the same scale. Shared term: ${yearsLabel} at ${v.fx.toFixed(2)} CAD per USD.`);
    const verdict = document.getElementById("calc-verdict");
    if (verdict) verdict.innerHTML = costCalcVerdict(v, r);
    const fill = (a, b, d, av, bv) => {
      set(a, costCalcFmt(av));
      set(b, costCalcFmt(bv));
      set(d, costCalcDiffText(av, bv));
    };
    fill("rTigerSub", "rStSub", "rSubDiff", r.tigerSub, r.stSub);
    fill("rTigerSetup", "rStSetup", "rSetupDiff", r.tigerSetup, r.stSetup);
    fill("rTigerReports", "rStReports", "rReportsDiff", r.tigerReports, r.stReports);
    fill("rTigerPay", "rStPay", "rPayDiff", r.tigerPay, r.stPay);
    fill("rTigerTotal", "rStTotal", "rTotalDiff", r.tigerPre, r.stPre);
    fill("rTigerTax", "rStTax", "rTaxDiff", r.tigerTax, r.stTax);
    fill("rTigerIncl", "rStIncl", "rInclDiff", r.tigerIncl, r.stIncl);
    document.querySelectorAll("[data-calc-preset]").forEach((btn) => {
      const preset = COST_CALC_PRESETS[btn.dataset.calcPreset];
      if (preset) btn.classList.toggle("active", v.stPerTech === preset.stPerTech && v.stSetup === preset.stSetup);
    });
  }
  function costCalcReset() {
    COST_CALC_VALUES = costCalcDefaults();
    costCalcSyncInputs();
    costCalcApply();
  }
  function costCalcSetPreset(name) {
    const preset = COST_CALC_PRESETS[name];
    if (!preset) return;
    const state = costCalcState();
    state.stPerTech = preset.stPerTech;
    state.stSetup = preset.stSetup;
    costCalcSyncInputs();
    costCalcApply();
  }
  document.addEventListener("input", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-calc-key]") : null;
    if (!el) return;
    const state = costCalcState();
    state[el.dataset.calcKey] = el.value;
    costCalcApply();
  });
  document.addEventListener("change", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-calc-key]") : null;
    if (!el) return;
    const state = costCalcState();
    state[el.dataset.calcKey] = el.value;
    costCalcApply();
  });
  document.addEventListener("click", (e) => {
    const preset = e.target && e.target.closest ? e.target.closest("[data-calc-preset]") : null;
    if (preset) {
      costCalcSetPreset(preset.dataset.calcPreset);
      return;
    }
    if (e.target && e.target.closest && e.target.closest("[data-calc-reset]")) {
      costCalcReset();
      return;
    }
    if (e.target && e.target.closest && e.target.closest("[data-calc-print]")) {
      window.print();
    }
  });
