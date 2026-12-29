  // files/js/views/roof-finishes.js
  /* Roofing portal: the 17 finishes, ranking graph, pricing study, brands and the
     full install write-up for each finish. Generated from roof-finishes.js and
     roof-finish-guides.js so the portal, estimates and PDF books stay in step. */
  function roofFinishesPage() {
    const fins = roofFinishList();
    const query = String(location.hash || "");
    const asked = (query.match(/[?&]finish=([^&]+)/) || [])[1] || "";
    const askedId = decodeURIComponent(asked);
    const activeId = fins.some((f) => f.id === askedId) ? askedId : "";
    const famColor = { asphalt: "#ff8a1f", metal: "#7dd3fc", tile: "#e0734a", slate: "#9aa8c7", cedar: "#b48a5a" };
    const chartW = 880;
    const leftPad = 260;
    const barW = 470;
    const rowH = 34;
    const chartH = 56 + fins.length * rowH;
    const scoreX = (v) => leftPad + Math.max(0, Math.min(10, Number(v) || 0)) / 10 * barW;
    const chartRows = fins.map((f, i) => {
      const y = 42 + i * rowH;
      const col = famColor[f.family] || "#ff8a1f";
      return `<g>
        <text x="8" y="${y + 15}" font-size="12" font-weight="700" fill="#ffd08a">#${f.rank}</text>
        <text x="38" y="${y + 15}" font-size="12" fill="#f4f1ea">${esc(f.short)}</text>
        <rect x="${leftPad}" y="${y + 3}" width="${barW}" height="16" rx="8" fill="rgba(255,255,255,.08)"></rect>
        <rect x="${leftPad}" y="${y + 3}" width="${Math.max(4, scoreX(f.score) - leftPad).toFixed(1)}" height="16" rx="8" fill="${col}"></rect>
        <text x="${scoreX(f.score) + 8}" y="${y + 16}" font-size="12" font-weight="700" fill="#f4f1ea">${f.score.toFixed(1)}/10</text>
      </g>`;
    }).join("");
    const axis = [0, 2, 4, 6, 8, 10].map((v) => {
      const x = leftPad + v / 10 * barW;
      return `<line x1="${x}" y1="30" x2="${x}" y2="${chartH - 22}" stroke="rgba(255,255,255,.09)" stroke-width="1"></line><text x="${x}" y="${chartH - 7}" font-size="10" text-anchor="middle" fill="#8fa9bf">${v}</text>`;
    }).join("");

    const rankingList = fins.map((f) => `<div class="rf-rank-row">
      <div class="rf-rank-no">#${f.rank}</div>
      <div class="rf-rank-main">
        <div class="flex wrap gap8" style="align-items:center">
          <span class="rf-swatch" style="background:${esc(f.swatch)}"></span>
          <b>${esc(f.label)}</b>
          <span class="badge ${f.score >= 8.5 ? "ok" : f.score >= 7.3 ? "warn" : "muted"}">${f.score.toFixed(1)}/10</span>
          <span class="tiny dim">${esc(ROOF_FINISH_FAMILIES[f.family].label)}</span>
        </div>
        <div class="small muted mt4">${esc(f.reason)}</div>
      </div>
    </div>`).join("");

    const priceRows = fins.map((f) => `<tr>
      <td class="num"><b>#${f.rank}</b></td>
      <td><div class="flex gap8" style="align-items:center"><span class="rf-swatch" style="background:${esc(f.swatch)}"></span><div><b>${esc(f.label)}</b><div class="tiny dim">${esc(f.tagline)}</div></div></div></td>
      <td>${esc(ROOF_FINISH_FAMILIES[f.family].short)}</td>
      <td class="r num">${money(f.pricing.low)}</td>
      <td class="r num"><b>${money(f.pricing.typical)}</b></td>
      <td class="r num">${money(f.pricing.high)}</td>
      <td class="small">${esc(f.specs.lifespan)}</td>
      <td class="small">${esc(f.specs.hail)}</td>
      <td class="r num"><b>${f.score.toFixed(1)}</b>/10</td>
      <td class="small">${esc(f.bestFor)}</td>
    </tr>`).join("");

    const cards = fins.map((f) => {
      const g = roofFinishGuide(f.id);
      const family = ROOF_FINISH_FAMILIES[f.family];
      const brands = roofFinishBrandList(f.id);
      const pdf = roofFinishPdfLinks(f.id);
      const ex = roofFinishCost(f.id, 20, 5);
      const specRows = [
        ["Lifespan", f.specs.lifespan], ["Warranty", f.specs.warranty], ["Weight", f.specs.weight],
        ["Minimum pitch", f.specs.pitch], ["Fire", f.specs.fire], ["Hail / impact", f.specs.hail],
        ["Wind", f.specs.wind], ["Maintenance", f.specs.maintenance]
      ];
      const scoreKeys = [["durability", "Durability"], ["weather", "Alberta weather"], ["value", "Value for money"], ["maintenance", "Low maintenance"], ["looks", "Curb appeal"], ["install", "Install ease"]];
      const scores = scoreKeys.map(([k, label]) => `<div class="rf-score-row">
        <span class="tiny muted">${esc(label)}</span>
        <span class="rf-score-bar"><i style="width:${Math.max(2, Math.min(100, (Number(f.scores[k]) || 0) * 10))}%"></i></span>
        <b class="num tiny">${Number(f.scores[k] || 0).toFixed(1)}</b>
      </div>`).join("");
      const brandRows = brands.map((b) => `<tr>
        <td><b>${esc(b.label)}</b></td>
        <td>${esc(b.tier)}</td>
        <td class="r num">${Math.abs(b.factor - 1) < 0.001 ? "base" : `${b.factor > 1 ? "+" : "\u2212"}${Math.abs(Math.round((b.factor - 1) * 100))}%`}</td>
        <td class="small muted">${esc(b.note)}</td>
      </tr>`).join("");
      const steps = roofFinishInstallSteps(f.id).map((s) => `<div class="rf-step">
        <div class="rf-step-no">${s.n}</div>
        <div><b>${esc(s.t)}</b><div class="small muted mt4">${esc(s.d)}</div>${s.check ? `<div class="tiny" style="color:var(--ok);margin-top:4px">Check: ${esc(s.check)}</div>` : ""}</div>
      </div>`).join("");
      const openAttr = activeId ? (activeId === f.id ? " open" : "") : (f.rank === 1 ? " open" : "");
      return `<details class="card rf-card" id="finish-${esc(f.id)}"${openAttr}>
        <summary class="rf-summary">
          <span class="rf-swatch lg" style="background:${esc(f.swatch)}"></span>
          <span class="rf-sum-title">
            <span class="tiny dim">RANK #${f.rank} OF 17 \u00b7 ${esc(family.label)}</span>
            <b>${esc(f.label)}</b>
            <em>${esc(f.tagline)}</em>
          </span>
          <span class="rf-sum-score"><b>${f.score.toFixed(1)}</b><small>/10</small></span>
        </summary>
        <div class="rf-card-body">
          <div class="rf-two-col">
            <div>
              <p class="small">${esc(f.detail)}</p>
              <div class="rf-block"><h4>Best fit</h4><p class="small muted">${esc(f.bestFor)}</p></div>
              <div class="rf-block"><h4>Alberta climate notes</h4><p class="small muted">${esc(f.albertaFit)}</p></div>
              <div class="rf-proscons">
                <div><h4>Strengths</h4><ul class="small">${f.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
                <div><h4>Watch-outs</h4><ul class="small">${f.cons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
              </div>
            </div>
            <div>
              <div class="rf-price-box">
                <span class="tiny dim">ALBERTA 2026 INSTALLED COST</span>
                <div class="rf-price-main"><b>${money(f.pricing.typical)}</b><small> / square typical</small></div>
                <div class="tiny muted">Range ${money(f.pricing.low)} to ${money(f.pricing.high)} per square \u00b7 covering about ${money(f.pricing.material)}/square</div>
                <div class="rf-price-example">2,000 sq ft example with 5% waste: <b>${money(ex.typical)}</b> typical (${money(ex.low)} to ${money(ex.high)})</div>
              </div>
              <div class="rf-block"><h4>Ranking \u2014 ${f.score.toFixed(1)} / 10</h4><p class="small muted">${esc(f.reason)}</p>${scores}</div>
              <div class="rf-pdf-row">
                <a class="btn sm primary" href="${esc(pdf.book)}" target="_blank" rel="noopener">${icon("file")}Open the roof book (PDF)</a>
                <a class="btn sm ghost" href="${esc(pdf.install)}" target="_blank" rel="noopener">${icon("download")}Install guide (PDF)</a>
                <a class="btn sm ghost" href="${esc(pdf.combined)}" target="_blank" rel="noopener">All 17 install guide</a>
              </div>
            </div>
          </div>

          <h4 class="rf-h">Specifications</h4>
          <div class="rf-spec-grid">${specRows.map(([k, v]) => `<div class="rf-spec"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>

          <h4 class="rf-h">Brands for this finish</h4>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Brand / line</th><th>Tier</th><th class="r">Material price</th><th>Note</th></tr></thead><tbody>${brandRows}</tbody></table></div>
          <div class="tiny dim mt6">Pick this finish in the Estimate portal or a work order and the brand dropdown shows exactly these ${brands.length} brand${brands.length === 1 ? "" : "s"}. Material price is relative to the base line for this finish.</div>

          <h4 class="rf-h">How to install \u2014 ${esc(f.short)}</h4>
          <p class="small">${esc(g.intro)}</p>
          <div class="rf-guide-grid">
            <div class="rf-block"><h4>Material specification</h4><p class="small muted">${esc(g.materialSpecs)}</p></div>
            <div class="rf-block"><h4>Design and layout</h4><p class="small muted">${esc(g.design)}</p></div>
            <div class="rf-block"><h4>Alberta installation notes</h4><p class="small muted">${esc(g.alberta)}</p></div>
            <div class="rf-block"><h4>Preparation</h4><p class="small muted">${esc(g.prep)}</p></div>
          </div>
          <div class="rf-two-col">
            <div class="rf-block"><h4>Tools</h4><ul class="small">${g.tools.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
            <div class="rf-block"><h4>Materials and accessories</h4><ul class="small">${g.materialsList.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          <div class="rf-steps">${steps}</div>
          <div class="rf-block"><h4>Detailing and flashing</h4><p class="small muted">${esc(g.detailing)}</p></div>
          <div class="rf-two-col">
            <div class="rf-block"><h4>Maintenance</h4><p class="small muted">${esc(g.maintenance)}</p></div>
            <div class="rf-block"><h4>Common mistakes to avoid</h4><ul class="small">${g.mistakes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
          </div>
          <div class="rf-two-col">
            <div class="rf-block"><h4>Safety</h4><p class="small muted">${esc(g.safety)}</p></div>
            <div class="rf-block"><h4>Warranty</h4><p class="small muted">${esc(g.warranty)}</p></div>
          </div>
          <div class="rf-block"><h4>Frequently asked questions</h4>
            ${g.faq.map((q) => `<details class="rf-faq"><summary>${esc(q.q)}</summary><p class="small muted mt4">${esc(q.a)}</p></details>`).join("")}
          </div>
          <div class="rf-card-foot">
            <span class="tiny dim">Sections: installation, specification, pricing, brands and ranking from the 17-finish library.</span>
            <a class="btn xs ghost" href="#/roof-finishes">Back to top</a>
          </div>
        </div>
      </details>`;
    }).join("");

    if (activeId) setTimeout(() => {
      document.querySelectorAll(".rf-card[open]").forEach((el) => { if (el.id !== `finish-${activeId}`) el.open = false; });
      const activeEl = document.getElementById(`finish-${activeId}`);
      if (activeEl) activeEl.open = true;
    }, 0);

    return {
      title: "Roof finishes",
      eyebrow: "Tiger Striped \u00b7 Roofing",
      html: `
      <div class="crumbs"><a href="#/roofing">Roofing portal</a> / Roof finishes</div>
      <div class="page-head">
        <div>
          <div class="flex gap8 wrap mb6">${badge("17 finishes", "tiger")}${badge("Alberta pricing study 2026", "viking")}${badge("Install books", "ok")}</div>
          <h1>Roof finishes \u00b7 17 systems</h1>
          <div class="lede">Study all 17 finishes, compare installed cost per square, see how each one is ranked out of 10, and read the full installation write-up. Every finish is available in the Estimate portal and work orders, where choosing it swaps the brand dropdown to the brands that make that finish.</div>
        </div>
        <div class="actions">
          <a class="btn primary" href="#/estimator">${icon("file")}Price a roof</a>
          <a class="btn ghost" href="#/work-orders">${icon("hammer")}Work orders</a>
          <a class="btn ghost" href="#/roof3d">${icon("roof")}3D Roof Studio</a>
          <a class="btn ghost" href="${esc(ROOF_FINISH_COMBINED_PDF)}" target="_blank" rel="noopener">${icon("download")}How to install all 17 (PDF)</a>
        </div>
      </div>

      <div class="note mb18">${icon("info")} <b>Planning ranges, not quotes.</b> ${esc(ROOF_FINISH_NOTES.source)}</div>

      <div class="card mb18" id="ranking">
        <div class="card-head"><div><h3>Ranking graph \u2014 best to worst, scored out of 10</h3><div class="tiny dim mt4">Overall score weighs durability, Alberta weather fit, value, maintenance, curb appeal and ease of installation. Scores are Tiger Striped's planning assessment from the published specifications below, not a manufacturer or third-party rating.</div></div><div class="right">${badge("1 = best", "tiger")}</div></div>
        <div class="rf-chart-wrap">
          <svg viewBox="0 0 ${chartW} ${chartH}" width="100%" role="img" aria-label="Bar chart ranking the 17 roof finishes from 1 to 17 with scores out of 10" style="display:block;min-width:640px">
            <rect x="0" y="0" width="${chartW}" height="${chartH}" fill="transparent"></rect>
            ${axis}
            ${chartRows}
          </svg>
        </div>
        <div class="rf-legend">${Object.entries(ROOF_FINISH_FAMILIES).map(([k, v]) => `<span><i style="background:${famColor[k]}"></i>${esc(v.label)}</span>`).join("")}</div>
        <h4 class="rf-h">Ranking and reasons</h4>
        <div class="rf-rank-list">${rankingList}</div>
      </div>

      <div class="card mb18" id="pricing">
        <div class="card-head"><div><h3>Pricing study \u2014 all 17 finishes</h3><div class="tiny dim mt4">Installed cost per square (100 sq ft) in Alberta dollars, before GST, for a typical single-family re-roof with tear-off, underlayment, flashing and disposal.</div></div><div class="right">${badge("CAD / square", "muted")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact rf-price-table">
          <thead><tr><th class="r">Rank</th><th>Finish</th><th>Family</th><th class="r">Low</th><th class="r">Typical</th><th class="r">High</th><th>Lifespan</th><th>Hail / impact</th><th class="r">Score</th><th>Best for</th></tr></thead>
          <tbody>${priceRows}</tbody>
        </table></div>
        <div class="tiny dim mt10">${esc(ROOF_FINISH_NOTES.rates)}</div>
        <div class="flex wrap gap8 mt10"><a class="btn sm ghost" href="${esc(ROOF_FINISH_COMBINED_PDF)}" target="_blank" rel="noopener">${icon("download")}Combined installation PDF \u2014 all 17</a><a class="btn sm ghost" href="#/roof3d">${icon("roof")}Try finishes in 3D</a></div>
      </div>

      <div class="rf-list-head"><h3>Finish library \u2014 write-up and installation guide for each finish</h3><div class="tiny dim">Open a finish to read everything. Each finish has its own large book PDF and a separate installation PDF.</div></div>
      ${activeId ? `<div class="note mb18">${icon("info")} Showing finish <b>${esc(roofFinishInfo(activeId).label)}</b>. <a href="#/roof-finishes">Show all finishes</a></div>` : ""}
      ${cards}
      <div class="card mt18"><div class="between wrap" style="gap:12px"><div><b>Save and share roof designs</b><div class="tiny dim mt4">Draw a roof in the 3D Roof Studio, save it, copy the share link, and send the design to an estimate with a cost range.</div></div><div class="flex gap8 wrap"><a class="btn primary" href="#/roof3d">${icon("roof")}Open 3D Roof Studio</a><a class="btn ghost" href="#/estimator">${icon("file")}Open Estimate portal</a></div></div></div>
    `
    };
  }
