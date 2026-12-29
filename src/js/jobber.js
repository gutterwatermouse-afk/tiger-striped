  // files/js/jobber.js
  var LOGIN = "https://secure.getjobber.com/login";
  var SIGNUP = "https://www.getjobber.com/sign-up/";
  var JOBBER = "https://www.getjobber.com/";
  var copiedJob = "";
  var summaryText = (job2 = {}) => {
    const lines = Array.isArray(job2.lines) ? job2.lines.filter((l) => l && l.label) : [];
    const rows = [
      "Tiger Striped \u2014 Jobber handoff",
      `Record: ${job2.kind === "work order" ? "Work order" : "Estimate"}`,
      job2.title ? `Job: ${job2.title}` : null,
      job2.customer ? `Customer: ${job2.customer}` : null,
      job2.address ? `Property: ${[job2.address, job2.city].filter(Boolean).join(", ")}` : null,
      job2.tradeLabel ? `Trade: ${job2.tradeLabel}` : null,
      "",
      job2.areaSqft ? `Measured area: ${numFmt(job2.areaSqft)} sq ft` : null,
      job2.squares ? `Squares: ${numFmt(job2.squares)}` : null,
      job2.pitch ? `Pitch: ${Number(job2.pitch) || 6}/12` : null,
      job2.units ? `Units: ${numFmt(job2.units)} ${job2.unitLabel || ""}`.trim() : null,
      job2.estimate ? `Customer estimate: ${money(job2.estimate)}` : null,
      lines.length ? "" : null,
      lines.length ? "Material takeoff:" : null,
      ...lines.slice(0, 20).map((l) => `- ${l.label}: ${numFmt(l.qty)} ${l.unit || ""} @ ${money(l.cost)}`.trim()),
      "",
      "Create the client, property, estimate and work order in Jobber from these details."
    ];
    return rows.filter((r) => r !== null).join("\n");
  };
  var copyJob = async () => {
    if (!copiedJob) return;
    try {
      await navigator.clipboard.writeText(copiedJob);
      toast("Job details copied", "Paste them into the Jobber client, quote or job notes.", "ok");
    } catch {
      try {
        const box = document.createElement("textarea");
        box.value = copiedJob;
        box.setAttribute("readonly", "");
        box.style.position = "fixed";
        box.style.opacity = "0";
        document.body.appendChild(box);
        box.select();
        document.execCommand("copy");
        box.remove();
        toast("Job details copied", "Paste them into the Jobber client, quote or job notes.", "ok");
      } catch {
        toast("Could not copy", "Select the details in the panel and copy them by hand.", "warn");
      }
    }
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-jobber-copy]")) return;
    void copyJob();
  });
  function openJobber(job2 = {}) {
    copiedJob = summaryText(job2);
    const area = Number(job2.areaSqft) || 0;
    const estimate = Number(job2.estimate) || 0;
    const record = job2.kind === "work order" ? "work order" : "estimate";
    openModal({
      title: `Jobber ${record}`,
      subtitle: "Create this record in Jobber without retyping the job",
      action: "modal-noop",
      submitLabel: "Done",
      hideCancel: true,
      wide: true,
      body: `
      <div class="note" style="border-left:3px solid var(--tiger)">${icon("file")} <b>Jobber is a separate platform.</b> Open Jobber, add the client and property, then paste these details into the quote or job. Jobber\u2019s free trial is 14 days with no credit card. An administrator can connect Jobber under Help &amp; controls → Jobber sync to move customers and service addresses both ways, send new work orders as Jobber jobs, and read Jobber jobs, quotes and invoices. This copy-and-paste handoff still works for any record.</div>
      <div class="grid g2 mt14">
        <div class="card pad-sm">
          <div class="tiny dim">${job2.kind === "work order" ? "This work order" : "This estimate"}</div>
          <div class="num" style="font-size:25px;font-weight:700">${estimate ? money(estimate) : `${numFmt(area)} <span class="tiny dim" style="font-weight:500">sq ft</span>`}</div>
          <div class="tiny dim">${job2.customer ? `${esc(job2.customer)} \xB7 ` : ""}${numFmt(area)} sq ft${job2.pitch ? ` \xB7 ${Number(job2.pitch) || 6}/12 pitch` : ""}</div>
          <button class="btn subtle sm mt12" type="button" data-jobber-copy>${icon("file")}Copy job details</button>
        </div>
        <div class="card pad-sm">
          <div class="tiny dim">How it works</div>
          <div class="small mt4">In Jobber, create the client and property, then build the quote or job. Paste the copied details into the notes and line items so the Jobber record matches this one. Send the estimate or schedule the work from Jobber as usual.</div>
        </div>
      </div>
      <div class="btn-row mt14">
        <a class="btn primary" href="${LOGIN}" target="_blank" rel="noopener noreferrer">${icon("lock")}Open Jobber</a>
        <a class="btn ghost" href="${SIGNUP}" target="_blank" rel="noopener noreferrer">${icon("plus")}Start free Jobber trial</a>
        <a class="btn ghost" href="${JOBBER}" target="_blank" rel="noopener noreferrer">${icon("chart")}See Jobber</a>
      </div>
      <div class="tiny dim mt12">Jobber is a paid platform after the trial. Tiger Striped keeps its own pricing, material takeoff, auction and contractor records; this copy button does not send anything to Jobber. Jobber sync is a separate administrator screen and needs a Jobber API connection on the server.</div>
      <div class="tiny dim mt6">Source: getjobber.com. ${esc(String(job2.title || `Tiger Striped ${record}`))}</div>`
    });
  }

