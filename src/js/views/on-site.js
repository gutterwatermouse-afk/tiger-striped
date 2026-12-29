// files/js/views/on-site.js
/* Who is on site right now. Every check-in the crew stamps lands on its job, so the
   office board is just today's check-ins gathered across the jobs that person may see.
   No pay rates, no invoice money, no partner fees — a site board only. */
function onSiteToday() {
  const s2 = get();
  const day = todayISO();
  const ownJobsOnly = ["contractor", "worker"].includes(s2.role);
  const myPartner = String(s2.staffContractorId || (typeof currentCrewId === "function" ? currentCrewId() : "") || "").trim();
  const jobs = (s2.roofing?.workOrders || []).filter((w) => {
    if (!Array.isArray(w.siteCheckins) || !w.siteCheckins.length) return false;
    if (ownJobsOnly) return String(w.auction?.winnerId || "") === myPartner;
    return true;
  });
  const rows = [];
  jobs.forEach((w) => {
    (w.siteCheckins || [])
      .filter((c) => isoDate(c.at) === day)
      .forEach((c) => rows.push({ w, c }));
  });
  rows.sort((a, b) => String(b.c.at).localeCompare(String(a.c.at)));
  const people = [...new Set(rows.map((r) => String(r.c.by || "").trim()).filter(Boolean))];
  const jobOrder = [...new Set(rows.map((r) => r.w.id))];
  const last = rows[0]?.c?.at || "";
  const openJobHref = (w) => `#/job/${esc(w.id)}`;
  const jobCard = (id) => {
    const w = jobs.find((x) => x.id === id);
    if (!w) return "";
    const here = rows.filter((r) => r.w.id === id).map((r) => r.c);
    const crewNames = [...new Set(here.map((c) => String(c.crew || "").trim()).filter(Boolean))];
    return `<div class="card">
      <div class="card-head">
        <div><h3>${esc(w.address || "Site")}</h3><div class="tiny dim">${esc(w.id)} \xB7 ${esc(w.city || "")}${w.city ? ", AB" : ""} \xB7 ${esc(tradeLabel(w))}${crewNames.length ? ` \xB7 ${esc(crewNames.join(", "))}` : ""}</div></div>
        <div class="right">${badge(`${here.length} on site`, "ok")}</div>
      </div>
      <div class="receipt">${here.map((c) => `<div class="kv"><span class="k">${esc(c.by || "Crew")}${c.crew ? ` \xB7 ${esc(c.crew)}` : ""}${c.note ? `<div class="tiny dim">${esc(c.note)}</div>` : ""}</span><span class="v num">${esc(fmtDateTime(c.at))}</span></div>`).join("")}</div>
      <div class="tiny dim mt10"><a class="linkish" href="${openJobHref(w)}">Open the work order</a></div>
    </div>`;
  };
  return {
    title: "On site now",
    eyebrow: "Crew",
    html: `
    <div class="page-head">
      <div>
        <h1>Who's on site</h1>
        <div class="lede">Every check-in stamped today${ownJobsOnly ? " on your jobs" : ""}. It updates as the crew checks in, so the board is the same one the crew sees on the job.</div>
      </div>
      <div class="actions">${badge(people.length ? `${people.length} on site now` : "Nobody on site", people.length ? "ok" : "muted")}</div>
    </div>
    ${rows.length ? `<div class="grid g3 spec-grid">
      <div class="card"><div class="tiny dim">People on site</div><div class="num" style="font-weight:700;font-size:30px">${people.length}</div><div class="tiny dim">${esc(people.slice(0, 6).join(", "))}${people.length > 6 ? ` +${people.length - 6}` : ""}</div></div>
      <div class="card"><div class="tiny dim">Jobs with a crew today</div><div class="num" style="font-weight:700;font-size:30px">${jobOrder.length}</div><div class="tiny dim">${esc(jobOrder.slice(0, 4).join(", "))}${jobOrder.length > 4 ? " \u2026" : ""}</div></div>
      <div class="card"><div class="tiny dim">Latest check-in</div><div class="num" style="font-weight:700;font-size:22px">${esc(last ? fmtDateTime(last) : "\u2014")}</div><div class="tiny dim">Today, ${esc(fmtDate(day))}</div></div>
    </div>
    <div class="mt18">${jobOrder.map(jobCard).join("")}</div>` : `<div class="card">${emptyState("Nobody has checked in today", ownJobsOnly ? "When your crew checks in on a job, they appear here with the time and any note." : "When a crew checks in with the job code, they appear here with the time and any note.")}</div>`}`
  };
}
