  // files/js/views/health-safety.js
  var pctOf = (n4, d) => d ? Math.round(n4 / d * 100) : 0;
  var bar2 = (label, value, max, note = "") => `
  <div class="hs-bar">
    <div class="hs-bar-top"><span>${esc(label)}</span><b class="num">${esc(value)}${note ? `<span class="dim"> ${esc(note)}</span>` : ""}</b></div>
    <div class="hs-track"><i style="width:${Math.max(3, Math.min(100, value / max * 100))}%"></i></div>
  </div>`;
  var chapter = (n4, id, kicker, title, body) => `
  <section class="hs-chapter" id="${id}">
    <div class="hs-chapter-head">
      <div class="hs-chapter-num">${n4}</div>
      <div>
        <div class="hs-kicker">${esc(kicker)}</div>
        <h2>${title}</h2>
      </div>
    </div>
    ${body}
  </section>`;
  var stat2 = (k, v, s2) => `<div class="hs-stat"><div class="k">${esc(k)}</div><div class="v num">${v}</div><div class="s">${esc(s2)}</div></div>`;
  var tradeRows = [
    ["Roofing", "Falls from edges, skylights and ladders; heat; nails and cuts", "Guardrails and covers first, then 100% tie-off to an engineered anchor. Nothing on the roof in gusts over 40 km/h."],
    ["Siding", "Ladder and scaffold falls; cuts; vinyl snapping in the cold", "Scaffold with guardrails, ladders tied at 1:4, panels warmed above -5 C and never lifted in a gust."],
    ["Stone", "Silica dust; scaffold falls; mortar burns; heavy lifts", "Wet-cut or vacuum-shrouded saws, N95 respirators, tagged scaffold, two-person lifts and gloves."],
    ["Solar", "Falls; DC shock and arc flash; modules acting as sails", "Cover the array or work at dusk, lock out and test-before-touch, harness on every roof, no lift over 40 km/h."],
    ["HVAC", "Refrigerant burns; gas leaks; heat stress; roof curbs", "Recover refrigerant with gauges and gloves, leak-test before lighting, shade and water, curb and fall protection."],
    ["Electrical", "Arc flash; shock; energized panels; ladders near lines", "De-energize, lock out, test-before-touch, arc-rated clothing and a spotter. No live work without written approval."],
    ["Plumbing", "Scalds; lead and solder fumes; confined spaces; bad lifts", "Temperature-test before opening, ventilate and respirators, confined-space plan, two-person carries."],
    ["Steamfitting", "Pressure and steam; burns; rigging; hot work", "Isolate and bleed, verify zero energy, face and body protection, certified rigging and a fire watch."],
    ["Carpentry", "Saw cuts; airborne dust; falls; nail guns", "Blade guards and push sticks, vacuum or water suppression, guardrails, and treat every nail gun as loaded."],
    ["Drywall", "Silica and gypsum dust; overhead lifts; repetitive strain", "Vacuum-assisted sanding, mechanical lifts, rotation and two-person sheets \u2014 never a solo ceiling lift."],
    ["Welding", "Arc flash; fume; fire; hot slag; confined spaces", "Screen the arc, fume extraction, fire watch and permits, leathers and a respirator, gas test before entry."],
    ["Windows & doors", "Falls; glass handling; pinch points; foam and sealant vapour", "Fall protection and a platform above three metres, glazing gloves and eye protection, two-person lifts for large units, ventilation for low-expansion foam and exterior sealant."],
    ["Eavestrough", "Ladder falls; cuts from coil and metal edges; overhead work; working alone", "Ladder set on firm ground and tied off, a second person on the ground, leather gloves and eye protection when cutting coil, and no work on the eave in wind or on a wet roof."],
    ["Painting", "Solvent and paint vapour; ladders and heights; lead and mould on older surfaces; slips", "Ventilation and the product SDS on site, respirators for solvent and spray work, tested ladders and platforms, lead test before sanding paint in pre-1990 homes (especially pre-1960), and drop sheets kept flat and dry."],
    ["Insulation", "Respirator and blown-fibre dust; heat and confined attic space; falls through the ceiling; electrical", "Half-mask respirator, suit and eye protection for blown fibre, a second person at the hatch, walkboards on the joists, and all attic wiring treated as live until proven otherwise."],
    ["Concrete", "Wet concrete burns; silica dust from cutting; back strain; plant and traffic", "Rubber boots, gloves and eye protection for wet concrete, wet cutting or a respirator for dry cutting, two-person lifts and mechanical aids, and a traffic plan with the truck and pump."]
  ];
  var healthSafety = () => {
    const s2 = get();
    const signoffs = s2.roofing?.safetySignoffs || [];
    const today2 = todayISO();
    const todaySigns = signoffs.filter((x) => x.date === today2);
    const crew = new Set(signoffs.map((x) => x.name).filter(Boolean));
    const cleared = new Set(todaySigns.map((x) => x.woId));
    const jobs = s2.roofing?.workOrders || [];
    const liveJobs = jobs.filter((w) => ["awarded", "progress", "in progress"].includes(String(w.status || "").toLowerCase()));
    const liveIds = new Set(liveJobs.map((w) => w.id));
    const clearedActive = new Set([...cleared].filter((id) => liveIds.has(id)));
    const agreements = jobs.filter((w) => w.contractorContract?.signedAt);
    const last = signoffs.slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")))[0];
    const coverage = liveJobs.length ? Math.min(100, pctOf(clearedActive.size, liveJobs.length)) : 0;
    const safetyPdfs = (s2.roofing?.documents || []).filter((d) => d && d.kind === "safety" && String(d.dataUrl || "").startsWith("data:application/pdf")).sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    return {
      title: "Health and Safety",
      eyebrow: "Tiger Striped \xB7 field thesis",
      html: `
    <div class="hs-wrap">
      <header class="hs-hero">
        <div class="stripes-top"></div>
        <div class="hs-hero-grid">
          <div>
            <div class="hs-kicker">Health &amp; safety \xB7 a field thesis</div>
            <h1>Get home<br><span>whole.</span></h1>
            <p class="hs-lede">A study of the twelve seconds that change a family, the sixty-two days that follow, and the system that keeps a crew out of the WCB file.</p>
            <div class="hs-meta">
              <span>${icon("shield")} For every portal \u2014 crew, customer, contractor, sales, admin</span>
              <span>${icon("clock")} 18 minute read</span>
              <span>${icon("file")} WCB-Alberta 2025 \xB7 Alberta 2024 \xB7 OHS Act</span>
            </div>
            <div class="hero-actions">
              <a class="btn primary" href="#ch-1">${icon("file")}Read the thesis</a>
              <a class="btn subtle" href="#field-cards">${icon("check")}Field cards</a>
              <button class="btn ghost" data-action="hs-print">${icon("bill")}Print</button>
            </div>
          </div>
          <div class="hs-hero-mark" aria-hidden="true">
            <div class="hs-ring"><span>144</span><small>fatality claims<br>accepted in 2025</small></div>
          </div>
        </div>
      </header>

      <div class="hs-strip">
        ${stat2("New claims reported", "129,813", "WCB-Alberta, 2025")}
        ${stat2("Lost-time claims", "29,600", "1.4 per 100 covered workers")}
        ${stat2("Average days off work", "62.1", "per lost-time claim")}
        ${stat2("Construction claim costs", "$438M", "23.3% of all WCB claim costs")}
      </div>

      <div class="hs-layout">
        <aside class="hs-toc">
          <div class="hs-kicker">Contents</div>
          <a href="#before">Before the file</a>
          <a href="#ch-1">1 \xB7 The arithmetic of harm</a>
          <a href="#ch-2">2 \xB7 Anatomy of a fall</a>
          <a href="#ch-3">3 \xB7 The hierarchy that saves lives</a>
          <a href="#ch-4">4 \xB7 Sixteen trades, sixteen ways home</a>
          <a href="#ch-5">5 \xB7 The WCB file, unpacked</a>
          <a href="#ch-6">6 \xB7 Prevention is a system</a>
          <a href="#ch-7">7 \xB7 At all costs</a>
          <a href="#ch-8">8 \xB7 This company's file</a>
          <a href="#field-cards">9 \xB7 Field cards</a>
          <a href="#sources">The files behind this thesis</a>
        </aside>

        <article class="hs-paper">
          <section class="hs-opening" id="before">
            <div class="hs-kicker">Before the file</div>
            <p class="hs-drop">At 9:41 on a Tuesday morning in October, a twenty-four-year-old roofer stepped backward off a nine-foot eave.</p>
            <p>He was wearing a harness. It was in the truck.</p>
            <p>The anchor point would have taken twenty minutes to install, and the crew was already behind: the tear-off had run long, the shingle delivery was early, and the homeowner had asked twice when the roof would be watertight. The foreman said the edge was only nine feet. The roofer had worked nine-foot edges a hundred times. The step back was not a decision anyone made. It was a habit that had never hurt him yet.</p>
            <p>The fall lasted about 1.4 seconds. The file lasted eighteen months.</p>
            <p>The ambulance came. The deck was tarped by noon. The company reported the injury to WCB within 72 hours, as the law requires, and the worker began sixty-two days away from the only trade he knew. His employer's premium rate moved. His foreman stopped sleeping. The homeowner, who had been worried about rain, spent the afternoon watching a stretcher cross the lawn. Nobody on that street remembers the shingles.</p>
            <p>This is a composite case, not one real worker. It is built from the pattern in the statistics: an ordinary task, a compressed schedule, a control that was available and not used, and a consequence that outlives the job. That pattern is the subject of this thesis. Not the freak accident \u2014 the ordinary one.</p>
            <div class="hs-quote">The most dangerous sentence on a job site is not \u201Chold my coffee.\u201D It is \u201Cit's only nine feet.\u201D</div>
          </section>

          ${chapter("01", "ch-1", "The data", "The arithmetic of harm", `
            <p>Alberta does not have a small safety problem. In 2025, WCB-Alberta covered 2,094,313 workers across 161,747 employers and received 129,813 new claims. Of those, 29,600 involved lost time \u2014 a worker who could not do the job they were hired to do. The province's lost-time claim rate held at 1.4 per 100 covered workers, and the disabling-injury rate at 2.5 per 100. Those rates are better than they were a decade ago. They are also a rounding error away from 30,000 people.</p>
            <p>Construction is where the arithmetic gets sharp. In 2024, construction and construction trades recorded 7,934 injuries, 44% of them lost-time, and a fatality rate of 17.45 per 100,000 person-years \u2014 more than double the provincial average of 8.25. Construction generated $438 million of WCB claim costs in 2025, 23.3% of the entire system, from a sector that employs a fraction of Alberta's workforce. The industry builds the province and pays for it in bodies.</p>
            <div class="hs-grid2">
              <div class="hs-data-card">
                <div class="hs-kicker">Alberta, 2024</div>
                ${bar2("Disabling injuries", 49831, 6e4)}
                ${bar2("Lost-time claims", 27861, 6e4)}
                ${bar2("Modified-work claims", 37409, 6e4)}
                <div class="tiny dim mt10">WCB-Alberta data, prepared by Jobs, Economy and Trade.</div>
              </div>
              <div class="hs-data-card">
                <div class="hs-kicker">Construction, 2024</div>
                ${bar2("Injuries recorded", 7934, 1e4)}
                ${bar2("Lost-time share", 44, 100, "%")}
                ${bar2("Fatality rate vs province", 17.45, 20, "per 100k")}
                <div class="tiny dim mt10">Provincial fatality rate: 8.25 per 100,000 person-years.</div>
              </div>
            </div>
            <h3 class="hs-h3">What actually hurts people</h3>
            <p>The causes are not cinematic. In Alberta construction, overexertion accounts for 17% of injuries, other bodily movement 15%, and being struck by an object 14%. Sprains, strains and tears are 46% of injuries; cuts and fractures are 10% each. The back is the most injured body part at 18%, then fingers and hands at 11% each, then knees at 8%. The workers most likely to be hurt are 15 to 24 years old.</p>
            <p>Read that list again. These are not explosions. They are a bundle carried without help, a ladder moved with someone still on it, a sheet of drywall taken overhead by one person, a foot that landed a few inches off the plank. The ordinary injury is the expensive one, because it happens every day and it happens to people who are still learning the job.</p>
            <div class="hs-grid2 mt18">
              <div class="hs-data-card">
                <div class="hs-kicker">Causes \xB7 Alberta construction</div>
                ${bar2("Overexertion", 17, 20, "%")}
                ${bar2("Other bodily movement", 15, 20, "%")}
                ${bar2("Struck by object", 14, 20, "%")}
              </div>
              <div class="hs-data-card">
                <div class="hs-kicker">Body parts \xB7 Alberta construction</div>
                ${bar2("Back", 18, 20, "%")}
                ${bar2("Fingers", 11, 20, "%")}
                ${bar2("Hand or wrist", 11, 20, "%")}
                ${bar2("Knee", 8, 20, "%")}
              </div>
            </div>
            <p class="hs-note">The rate is falling. That is not the same as the problem being solved. A 1.4 lost-time rate still means 29,600 households rearranged their year around a claim.</p>
          `)}

          ${chapter("02", "ch-2", "The anatomy", "Anatomy of a fall", `
            <p>A fall is not one mistake. It is a stack of small permissions.</p>
            <div class="hs-timeline">
              <div><b>6:10 a.m.</b><span>The crew arrives. The anchor point is in the trailer. Installing it means drilling into a new eave and explaining the holes to the homeowner. The foreman decides to start the tear-off first.</span></div>
              <div><b>7:00 a.m.</b><span>The harness goes on the truck because nothing on the roof is \u201Creal\u201D work yet. The edge is nine feet. The ladder is tied. The first bundle goes up.</span></div>
              <div><b>9:41 a.m.</b><span>A bundle is short. The roofer steps back to check the row, catches his heel on the drip edge, and goes over. The harness is twenty feet away, in the truck.</span></div>
              <div><b>9:47 a.m.</b><span>911. The foreman stays with him. The crew stops. The site is secured. The homeowner is told what happened, plainly.</span></div>
              <div><b>Same day</b><span>The employer calls Alberta OHS because the worker is admitted to hospital, and starts the incident investigation. The scene is photographed and the crew is interviewed separately.</span></div>
              <div><b>Within 72 hours</b><span>The Employer Report of Injury goes to WCB. The worker files their report. The doctor reports treatment within 48 hours of treating him.</span></div>
              <div><b>Day 3 to 62</b><span>Surgery, physiotherapy, a case manager, a return-to-work plan, and a modified-duty job that does not yet exist.</span></div>
              <div><b>Month 18</b><span>The claim closes. The premium rate has moved. The crew has a new rule about anchors. The roofer has a scar and a different career plan.</span></div>
            </div>
            <p>The fall itself was physics. The injury was management. Every item on that timeline before 9:41 was a decision that could have gone the other way, and none of them felt like a safety decision at the time. That is the central finding of this thesis: <b>serious injuries are usually produced by ordinary operational choices, not by reckless people.</b></p>
            <p>The fix is therefore not a poster. It is a schedule that leaves room for the anchor, a foreman who is measured on the stop-work call as much as the bundle count, and a company that treats the twenty-minute anchor as part of the job rather than an interruption to it.</p>
            <div class="hs-quote">A fall takes 1.4 seconds. The decisions that cause it take all morning.</div>
          `)}

          ${chapter("03", "ch-3", "The method", "The hierarchy that saves lives", `
            <p>Safety professionals use a hierarchy of controls because it works in order. The further down the list a company relies, the more the protection depends on a human being doing the right thing at the worst possible moment. On a roof, that is a bad bet.</p>
            <div class="hs-hierarchy">
              <div class="hs-step"><div class="hs-step-no">1</div><div><h3>Eliminate the hazard</h3><p>Do not put a person where the fall can happen. Prefabricate the roof section on the ground, use a lift instead of a ladder, schedule the work before the edge is open. The safest roof is the one nobody stands on.</p><p class="hs-applied"><b>On our jobs:</b> stage materials at the eaves, build the panel on the deck, and never send a worker onto a wet or frosted slope to \u201Cjust check.\u201D</p></div></div>
              <div class="hs-step"><div class="hs-step-no">2</div><div><h3>Substitute something safer</h3><p>Replace the dangerous material, tool or method. A battery-powered saw instead of a gas saw. Water-based adhesive instead of solvent. A lighter panel that two people can carry instead of four people straining.</p><p class="hs-applied"><b>On our jobs:</b> cold-weather vinyl is warmed before it is cut, and brittle materials are swapped for a product rated for the temperature.</p></div></div>
              <div class="hs-step"><div class="hs-step-no">3</div><div><h3>Engineer the protection in</h3><p>Guardrails, covers, engineered anchors, platform lifts, dust shrouds, machine guards. Engineering controls work whether or not the worker is tired, rushed or new. They are the closest thing this industry has to a guarantee.</p><p class="hs-applied"><b>On our jobs:</b> guardrails and skylight covers first; a permanent anchor at every roof access; a lift with a gate instead of a ladder for panels.</p></div></div>
              <div class="hs-step"><div class="hs-step-no">4</div><div><h3>Administer the work safely</h3><p>Permits, plans, training, scheduling, supervision, inspections, tailgate meetings. These are the rules that make the first three levels possible. They fail when they are paperwork instead of practice.</p><p class="hs-applied"><b>On our jobs:</b> the fall protection plan and site safety plan travel with the address; the daily sign-off is the gate; the weather stop-work line is written down before the crew is on the roof.</p></div></div>
              <div class="hs-step last"><div class="hs-step-no">5</div><div><h3>Protect the worker</h3><p>Harness, lanyard, respirator, gloves, glasses, boots, hearing protection. PPE is essential and it is last for a reason: it protects one person, only if it fits, only if it is worn, only if it is anchored, and only if it is inspected. It is the backup plan, never the plan.</p><p class="hs-applied"><b>On our jobs:</b> 100% tie-off within six feet of an edge, inspected each shift, anchored only to an engineer-approved point \u2014 and a rescue plan that does not rely on the lanyard.</p></div></div>
            </div>
            <p>The hierarchy is also a budget tool. Every dollar spent at the top of the list removes a category of claim. Every dollar spent only on PPE leaves the hazard in place and adds a dependency on human behaviour. A company that buys harnesses but not anchors has bought the illusion of safety, not safety.</p>
          `)}

          ${chapter("04", "ch-4", "The trades", "Sixteen trades, sixteen ways home", `
            <p>Tiger Striped works across sixteen trades. The hazards change with the tool, but the logic does not: find the energy that can hurt someone \u2014 gravity, electricity, pressure, heat, dust, weight \u2014 and put a barrier between it and the person. The table below is the short version of each trade's file.</p>
            <div class="tbl-wrap">
              <table class="tbl compact hs-table stack">
                <thead><tr><th>Trade</th><th>The hazard that ends careers</th><th>The control that matters most</th></tr></thead>
                <tbody>${tradeRows.map(([t, h, c]) => `<tr><td data-label="Trade"><b>${esc(t)}</b></td><td data-label="Hazard">${esc(h)}</td><td data-label="Control">${esc(c)}</td></tr>`).join("")}</tbody>
              </table>
            </div>
            <p class="mt14">The common thread is not a trade at all. It is the transition: the moment a worker moves from the ground to the roof, from the ladder to the scaffold, from the truck to the trench, from a live panel to a dead one. Most serious injuries happen in transitions, because transitions are where the plan and the reality disagree.</p>
            <p>That is why the daily sign-off matters more than any single rule. It is the moment the crew stops and compares the plan to the site: the wind, the frost, the open hole, the ladder that moved, the new guy who has never worked this pitch. The signature is not a promise that nothing will go wrong. It is a record that someone looked.</p>
          `)}

          ${chapter("05", "ch-5", "The claim", "The WCB file, unpacked", `
            <p>WCB-Alberta is a no-fault insurance system. A worker gives up the right to sue the employer for a workplace injury; in exchange, the system pays medical costs, wage-loss benefits and rehabilitation, and the employer pays premiums. It is not charity and it is not a punishment. It is a collective fund that only works when claims are reported honestly and prevented wherever possible.</p>
            <div class="hs-grid2">
              <div class="hs-data-card">
                <div class="hs-kicker">The deadlines that matter</div>
                <div class="hs-kv"><span>Serious injury, illness or fatality to Alberta OHS</span><b>As soon as possible</b></div>
                <div class="hs-kv"><span>Employer Report of Injury to WCB</span><b>Within 72 hours</b></div>
                <div class="hs-kv"><span>Health care provider report to WCB</span><b>Within 48 hours</b></div>
                <div class="hs-kv"><span>Worker report to WCB</span><b>As soon as possible</b></div>
                <div class="tiny dim mt10">Reporting an injury is the worker's right. Pressuring a worker not to report is against the law.</div>
              </div>
              <div class="hs-data-card">
                <div class="hs-kicker">The 2025 system at a glance</div>
                <div class="hs-kv"><span>Workers covered</span><b>2,094,313</b></div>
                <div class="hs-kv"><span>Returned to work overall</span><b>93.5%</b></div>
                <div class="hs-kv"><span>Average claim duration</span><b>62.1 days</b></div>
                <div class="hs-kv"><span>Average collected premium rate (2025)</span><b>$1.40 / $100</b></div>
                <div class="tiny dim mt10">WCB-Alberta 2025 Annual Report. Provincial average; employer rates vary by rate group and experience. 2026 provincial average collected rate: $1.46 / $100 (required $1.51); WCB announced an average 3.4% increase for 2027.</div>
              </div>
            </div>
            <h3 class="hs-h3">What a claim actually costs</h3>
            <p>The direct cost is the premium. The real cost is the rest of it: the supervisor who spends three days on the investigation, the job that runs a week late, the rework, the replacement crew, the equipment that sat idle, the customer who heard the ambulance, the experienced worker who leaves because the company \u201Cdoesn't care,\u201D and the young worker who learns that speed matters more than safety. None of that appears on the WCB statement. All of it appears on the year-end.</p>
            <p>Construction's $438 million share of WCB claim costs is only the visible part of the iceberg. The hidden part is why safety is not a cost centre \u2014 it is the cheapest form of production insurance a contractor can buy.</p>
            <h3 class="hs-h3">The three rights every worker has</h3>
            <div class="hs-rights">
              <div><b>To know</b><span>The hazards of the work, and the controls that protect them.</span></div>
              <div><b>To participate</b><span>In health and safety, through the crew, the committee or the daily meeting.</span></div>
              <div><b>To refuse</b><span>Work that presents an undue hazard, without punishment or reprisal.</span></div>
            </div>
            <p>A company that punishes a refusal has not just broken the law. It has trained every worker to gamble, and the house always wins eventually.</p>
          `)}

          ${chapter("06", "ch-6", "The system", "Prevention is a system, not a slogan", `
            <p>Safety is often sold as a feeling \u2014 \u201Cwe care,\u201D \u201Csafety first,\u201D \u201Cnobody gets hurt on my watch.\u201D Feelings do not survive a schedule. A system does. The system below is deliberately small enough for a contractor to run and strict enough to matter.</p>
            <div class="hs-cadence">
              <div><span class="when">Every day</span><h3>Five-minute tailgate</h3><p>Weather, work plan, hazards, who is doing what, and the stop-work trigger. Every worker signs. No signature, no start.</p></div>
              <div><span class="when">Every week</span><h3>Walk the site</h3><p>Guardrails, anchors, ladders, cords, housekeeping, PPE, first aid. Fix what is broken before Monday.</p></div>
              <div><span class="when">Every month</span><h3>Review the file</h3><p>Near misses, claims, inspections, training gaps, and one thing that almost went wrong. Ask the crew, not the clipboard.</p></div>
              <div><span class="when">Every quarter</span><h3>Practise the emergency</h3><p>Rescue a fallen worker, call 911, find the AED, control the spill. A plan nobody has practised is a wish.</p></div>
            </div>
            <h3 class="hs-h3">The five habits that prevent most claims</h3>
            <ol class="hs-list">
              <li><b>Plan the edge before the bundles.</b> Guardrails, covers, anchors and a rescue plan are part of mobilization, not a lunchtime retrofit.</li>
              <li><b>Make the stop-work call normal.</b> Anyone can stop the job for weather, a missing guard, a bad ladder or a bad feeling. The foreman thanks them publicly, every time.</li>
              <li><b>Report the near miss.</b> The bundle that fell two feet from a worker is a free lesson. The one that hits him is a claim.</li>
              <li><b>Train the young worker twice.</b> Workers 15 to 24 have the highest injury rate. Pair them with a journeyman, teach the reason behind the rule, and check the work, not just the ticket.</li>
              <li><b>Write it down.</b> The daily sign-off, the inspection, the investigation and the correction are the memory of the company. They are also the first thing a WCB adjudicator or an OHS officer will ask for.</li>
            </ol>
            <div class="hs-quote">A safety system is a promise the company keeps when nobody is watching, and a record it can prove afterward.</div>
          `)}

          ${chapter("07", "ch-7", "The argument", "At all costs", `
            <p>\u201CAt all costs\u201D is an uncomfortable phrase in business. Costs are real. Margins are thin. A small contractor cannot gold-plate every job or refuse every steep roof. But safety is not a luxury item on the estimate. It is the condition that makes the estimate possible.</p>
            <p>The phrase means something specific on a job site: the decision to stop is made before the price of stopping is known. The anchor gets installed even if it costs twenty minutes. The crew comes off the roof even if the customer is impatient. The ladder gets re-tied even if it means walking back to the truck. You do not negotiate with gravity, and you do not put a price on a person's spine at 7 a.m. and call it productivity.</p>
            <h3 class="hs-h3">The moral case is also the business case</h3>
            <p>One lost-time claim changes the year. At 62 days average, a single injury removes a worker from production for two months, consumes supervision, delays the next job, and moves the company's premium. A fatality ends the company's innocence and often the company itself. The cost of the control \u2014 an anchor, a guardrail, a lift, a second pair of hands \u2014 is almost always a rounding error against that.</p>
            <p>There is a deeper argument. A roof is a product. A worker is a person with a family, a mortgage, a hockey team and a future. The customer buys the roof; nobody buys the right to send someone home in a cast. The company that understands this does not need a slogan. It needs a foreman who says \u201Cwe're done for today\u201D when the wind picks up, and an office that backs him when the customer complains.</p>
            <div class="hs-manifesto">
              <div>${icon("shield")}</div>
              <p>No roof is worth a fall. No schedule is worth a spine. No customer is worth a funeral.</p>
              <span>If the job cannot be done safely today, it is not done today. That is the whole policy.</span>
            </div>
            <p>Safety culture is not what a company says in a meeting. It is what a young worker sees happen when he reports a near miss, when he refuses a bad ladder, when he asks for help with a sheet. If the answer is \u201Cgood catch,\u201D the culture is real. If the answer is \u201Cdon't be soft,\u201D the company is borrowing against a future it will eventually have to pay.</p>
          `)}

          ${chapter("08", "ch-8", "The evidence here", "This company's file", `
            <p>This is not an abstract essay. The portal keeps the same safety records the field does. The numbers below are live from this workspace: they are the paper trail behind the thesis.</p>
            <div class="hs-live">
              ${stat2("Safety sign-offs on file", numFmt(signoffs.length), "daily crew signatures")}
              ${stat2("Workers covered", numFmt(crew.size), "unique names in the log")}
              ${stat2("Job sites cleared today", numFmt(clearedActive.size), clearedActive.size ? `${coverage}% of active jobs` : "no active site signed in yet today")}
              ${stat2("Crew agreements signed", numFmt(agreements.length), "WCB and safety clauses accepted")}
            </div>
            <div class="hs-progress">
              <div class="hs-progress-top"><span>Today's sign-off coverage</span><b>${coverage}%</b></div>
              <div class="hs-track big"><i style="width:${Math.max(2, coverage)}%"></i></div>
              <div class="tiny dim mt8">${liveJobs.length} active jobs \xB7 ${clearedActive.size} cleared today \xB7 ${last ? `last signature ${fmtDate(last.at, true)} by ${esc(last.name)}` : "no signatures yet today"}</div>
            </div>
            <div class="hs-plans">
              <div><b>Fall protection plan</b><span>Harness, anchor, guardrail, ladder and rescue rules for every trade.</span></div>
              <div><b>Site safety plan</b><span>PPE, housekeeping, first aid, fire, electrical and access.</span></div>
              <div><b>Weather safety plan</b><span>Wind, lightning, rain, cold, heat, smoke and visibility stop-work lines.</span></div>
              <div><b>Daily sign-off</b><span>Every worker reads and signs before the first bundle moves.</span></div>
            </div>
            <div class="card mt14">
              <div class="card-head"><h3>${icon("file")}Signed safety sign-off PDFs</h3><div class="right">${badge(`${safetyPdfs.length} on file`, safetyPdfs.length ? "ok" : "muted")}</div></div>
              ${safetyPdfs.length ? `<div class="receipt">${safetyPdfs.slice(0, 10).map((d) => `<div class="kv"><span class="k">${esc(d.name)}<div class="tiny dim">${esc(d.note || d.job || "")}</div></span><span class="v"><button type="button" class="btn xs ghost" data-action="doc-open" data-id="${esc(d.id)}">Open PDF</button> <button type="button" class="btn xs subtle" data-action="doc-download" data-id="${esc(d.id)}">Download PDF</button></span></div>`).join("")}</div>` : `<div class="small muted">No signed safety sign-off PDF has been saved yet. Sign the crew in on a job's safety papers and the signed PDF is filed here and on the job.</div>`}
            </div>
            <p class="hs-note">For customers: these records are why a crew may stand in your driveway for ten minutes before touching the roof. They are reading the plan, checking the weather and signing their names. That pause is the most valuable part of the job.</p>
          `)}

          <section class="hs-chapter" id="field-cards">
            <div class="hs-chapter-head">
              <div class="hs-chapter-num">09</div>
              <div><div class="hs-kicker">The field</div><h2>Field cards, myths and a five-question check</h2></div>
            </div>
            <div class="hs-cards">
              <div class="hs-card">
                <div class="hs-kicker">Daily five-minute check</div>
                <ul class="hs-check">
                  <li>Weather checked against the stop-work lines?</li>
                  <li>Guardrails, covers and anchors in place before anyone is exposed?</li>
                  <li>Ladders tied at 1:4, three points of contact, clear of power lines?</li>
                  <li>Harness and lanyard inspected, anchored to an approved point?</li>
                  <li>First aid, water, shade and a muster point known to everyone?</li>
                  <li>Every worker signed the daily sheet?</li>
                </ul>
                <button class="btn subtle sm mt12" data-action="hs-print">${icon("bill")}Print this card</button>
              </div>
              <div class="hs-card">
                <div class="hs-kicker">Myth vs fact</div>
                <div class="hs-myth"><b>\u201CIt's only nine feet.\u201D</b><span>Most fatal falls are under ten feet. Height is not the measure of the consequence; the landing is.</span></div>
                <div class="hs-myth"><b>\u201CThe harness protects me.\u201D</b><span>A harness that is not anchored, not fitted or not inspected is a costume. The anchor and the rescue plan do the protecting.</span></div>
                <div class="hs-myth"><b>\u201CReporting makes the company look bad.\u201D</b><span>Hiding a claim is illegal and makes the next injury more likely. The report is how the fix gets funded.</span></div>
                <div class="hs-myth"><b>\u201CSafety slows us down.\u201D</b><span>A 62-day claim slows the company down for a season. The anchor takes twenty minutes.</span></div>
              </div>
            </div>
            <div class="hs-quiz">
              <div class="hs-kicker">Five-question check</div>
              <details><summary>1. What is the first control to reach for at a roof edge?</summary><p>Guardrails or covers \u2014 an engineering control that protects everyone without depending on a harness. Tie-off comes next, not first.</p></details>
              <details><summary>2. How soon must an employer report an injury to WCB?</summary><p>Within 72 hours of becoming aware of it, when it involves lost time, modified work, medical treatment beyond first aid, or a serious condition.</p></details>
              <details><summary>3. What must happen before a worker is assigned to a job that an OHS officer is investigating?</summary><p>The hazard must be inspected and remedied, or the employer must determine there is no hazard. Work cannot simply move to another worker.</p></details>
              <details><summary>4. Why is the near miss more valuable than the injury?</summary><p>It delivers the lesson without the harm. Investigate it with the same seriousness, because the next occurrence may land six inches to the left.</p></details>
              <details><summary>5. What does \u201Cat all costs\u201D mean in practice?</summary><p>The stop-work decision is made before the cost of stopping is calculated. The anchor, the guardrail and the second pair of hands are part of the job, not optional extras.</p></details>
            </div>
          </section>

          <section class="hs-chapter" id="sources">
            <div class="hs-chapter-head">
              <div class="hs-chapter-num">\xA7</div>
              <div><div class="hs-kicker">The files</div><h2>The files behind this thesis</h2></div>
            </div>
            <p>Every figure in this paper comes from a public WCB-Alberta or Government of Alberta file. The interpretation, the composite case and the recommendations are this company's own.</p>
            <ul class="hs-sources">
              <li><a href="https://www.wcb.ab.ca/annual-report-2025/our-year-at-a-glance.html" target="_blank" rel="noopener">WCB-Alberta 2025 Annual Report \u2014 Our year at a glance</a><span>Claims, rates, fatalities, return to work and premium.</span></li>
              <li><a href="https://www.wcb.ab.ca/annual-report-2025/assets/PDFs/AR_2025_web.pdf" target="_blank" rel="noopener">WCB-Alberta 2025 Annual Report (PDF)</a><span>Claim volumes, duration and financial statements.</span></li>
              <li><a href="https://www.wcb.ab.ca/insurance-and-premiums/how-premiums-are-set/rate-setting/" target="_blank" rel="noopener">WCB-Alberta - Rate setting and 2026-2027 premium rates</a><span>Provincial average rates and annual increases.</span></li>
              <li><a href="https://open.alberta.ca/publications/workplace-injuries-illnesses-and-fatalities" target="_blank" rel="noopener">Workplace injuries, illnesses and fatalities 2024 \u2014 Alberta overview and construction sector</a><span>Causes, body parts, trade rates and fatality rates.</span></li>
              <li><a href="https://www.wcb.ab.ca/claims/report-an-injury/for-employers.html" target="_blank" rel="noopener">WCB-Alberta \u2014 Reporting an injury: for employers</a><span>The 72-hour employer report and what must be reported.</span></li>
              <li><a href="https://www.alberta.ca/report-serious-injuries-incident" target="_blank" rel="noopener">Alberta \u2014 Report serious injuries, illnesses or incidents</a><span>Immediate OHS reporting for hospital admissions, deaths and structural failures.</span></li>
              <li><a href="https://www.alberta.ca/refuse-dangerous-work" target="_blank" rel="noopener">Alberta \u2014 Refuse dangerous work</a><span>The right to refuse, and the employer's duty to inspect and remedy.</span></li>
              <li><a href="https://www.wcb.ab.ca/assets/pdfs/employers/employer_handbook.pdf" target="_blank" rel="noopener">WCB-Alberta Employer Handbook</a><span>Reporting, treatment, return to work and premium obligations.</span></li>
            </ul>
            <p class="hs-colophon">Written for the Health &amp; Safety portal \xB7 Tiger Striped Alberta \xB7 Data current to WCB-Alberta's 2025 annual report and 2026-2027 rate notices. This page is guidance, not legal advice; the current OHS Act, OHS Code and WCB policy govern every job.</p>
          </section>
        </article>
      </div>
    </div>`
    };
  };
  var handlers16 = {
    "hs-print": () => window.print()
  };

