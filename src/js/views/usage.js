  // files/js/views/usage.js
  /* How much of the hosting allowance the office has used. The numbers come from
     the app's own meter: every request it answered, the time it spent answering,
     every storage call it made, the live events it sent, and the bytes it keeps.
     A request that makes a storage call writes its counts at once. Plain page
     views gather and are written twenty at a time, or when this screen is read.
     That write is itself a storage call and is counted with the rest. */
  var usageAnswer = null;
  var usageProblem = "";
  var usageReading = false;

  var usageBytes = (bytes) => {
    const value = Number(bytes) || 0;
    if (value >= 1024 ** 3) return `${Math.round((value / 1024 ** 3) * 10) / 10} GB`;
    if (value >= 1024 ** 2) return `${Math.round(value / 1024 ** 2)} MB`;
    if (value >= 1024) return `${Math.round(value / 1024)} KB`;
    return `${Math.max(0, Math.round(value))} B`;
  };
  var usageMinutes = (ms) => {
    const minutes = (Number(ms) || 0) / 60_000;
    if (minutes >= 10) return `${Math.round(minutes)} min`;
    return `${Math.round(minutes * 10) / 10} min`;
  };
  var usageCount = (value) => (Number(value) || 0).toLocaleString("en-CA");
  var usagePercent = (used, allowed) => {
    const cap = Number(allowed) || 0;
    if (!cap) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(used) || 0) / cap * 1000) / 10));
  };
  var usageTone = (percent) => (percent >= 90 ? "bad" : percent >= 70 ? "" : "ok");
  var usageMeter = ({ label, used, allowed, percent, note }) => `<div class="card">
        <div class="tiny dim">${esc(label)}</div>
        <div class="flex between" style="align-items:baseline;gap:10px;margin:6px 0 8px"><b class="num" style="font-size:19px">${esc(used)}</b><span class="tiny dim">of ${esc(allowed)}</span></div>
        <div class="bar lg ${usageTone(percent)}"><span style="width:${percent}%"></span></div>
        <div class="tiny dim mt8">${percent}% of the allowance \u00B7 ${esc(note)}</div>
      </div>`;

  async function loadUsage() {
    if (usageReading) return;
    usageReading = true;
    try {
      const res = await fetch("/api/usage", { credentials: "same-origin", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.status === 200 && data && data.ok) {
        usageAnswer = data;
        usageProblem = "";
      } else {
        usageProblem = (data && data.error) || "The office did not answer.";
      }
    } catch (err) {
      usageProblem = "The office was not reachable.";
    }
    usageReading = false;
    if (String(location.hash || "").startsWith("#/usage")) render();
  }

  function usagePage() {
    if (!usageAnswer && !usageReading && !usageProblem) loadUsage();
    const answer = usageAnswer || {};
    const plan = answer.plan || { label: "Free plan", requestsDay: 20_000, requestsMonth: 200_000, serverMsDay: 17 * 60_000, liveEventsDay: 2_000_000, filesBytes: 2 * 1024 ** 3, storageCallsDay: 5_000 };
    const today = answer.today || { requests: 0, ms: 0, liveEvents: 0, storage: 0, writes: 0, lists: 0, deletes: 0 };
    const month = answer.month || { requests: 0 };
    const files = answer.files || null;
    const history = Array.isArray(answer.history) ? answer.history : [];
    const counting = answer.counting || {};
    const countedHere = counting.storage !== false;
    const storageDay = Number(plan.storageCallsDay) || 0;
    const requestsPct = usagePercent(today.requests, plan.requestsDay);
    const monthPct = usagePercent(month.requests, plan.requestsMonth);
    const timePct = usagePercent(today.ms, plan.serverMsDay);
    const eventsPct = usagePercent(today.liveEvents, plan.liveEventsDay);
    const storagePct = countedHere ? usagePercent(today.storage, storageDay) : 0;
    const filesPct = files ? usagePercent(files.bytes, plan.filesBytes) : 0;
    const busiest = Math.max(requestsPct, monthPct, timePct, eventsPct, storagePct, filesPct);

    return {
      title: "Usage",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>Usage</h1><div class="lede">What the office has used of its hosting allowance today, counted by the app itself. You see a ceiling coming here, before the office stops taking work.</div></div>
        <div class="actions">
          <button class="btn ghost" data-action="usage-refresh">${icon("activity")}${usageReading ? "Reading\u2026" : "Read the meter again"}</button>
          <a class="btn subtle" href="#/audit">${icon("shield")}Audit trail</a>
        </div>
      </div>

      ${usageProblem ? `<div class="note bad mb14">${icon("alert")} ${esc(usageProblem)}</div>` : ""}
      ${!usageAnswer && !usageProblem ? `<div class="note mb14">${icon("activity")} Reading the meter\u2026</div>` : ""}

      <div class="grid g4 mb18">
        ${usageMeter({
          label: "Page requests today",
          used: usageCount(today.requests),
          allowed: usageCount(plan.requestsDay),
          percent: requestsPct,
          note: `${usageCount(month.requests)} this month of ${usageCount(plan.requestsMonth)}`,
        })}
        ${usageMeter({
          label: "Storage calls today",
          used: countedHere ? usageCount(today.storage) : "Not counted here",
          allowed: countedHere ? usageCount(storageDay) : "the daily limit on the live office",
          percent: storagePct,
          note: countedHere
            ? `${usageCount(today.writes)} writes \u00B7 ${usageCount(today.lists)} lists \u00B7 ${usageCount(today.deletes)} deletes`
            : "this copy counts no bucket, so the live office shows it",
        })}
        ${usageMeter({
          label: "Server time today",
          used: usageMinutes(today.ms),
          allowed: usageMinutes(plan.serverMsDay),
          percent: timePct,
          note: "time the office spent answering",
        })}
        ${usageMeter({
          label: "Live events today",
          used: usageCount(today.liveEvents),
          allowed: usageCount(plan.liveEventsDay),
          percent: eventsPct,
          note: "wake-ups sent to open phones",
        })}
      </div>

      <div class="card mb18">
        <div class="tiny dim">Files kept</div>
        <div class="flex between" style="align-items:baseline;gap:10px;margin:6px 0 8px"><b class="num" style="font-size:19px">${files ? usageBytes(files.bytes) : "\u2014"}</b><span class="tiny dim">of ${usageBytes(plan.filesBytes)}</span></div>
        <div class="bar lg ${usageTone(filesPct)}"><span style="width:${filesPct}%"></span></div>
        <div class="tiny dim mt8">${filesPct}% of the allowance \u00B7 ${files ? `${files.objects} files: pictures ${usageBytes(files.photos)}, records ${usageBytes(files.records)} \u00B7 counted ${timeAgo(files.at)}` : "not counted yet"}</div>
      </div>

      <div class="note ${busiest >= 90 ? "bad" : ""}">
        ${icon("shield")} ${busiest >= 90
          ? `One number is at ${busiest}% of the allowance. Clear old pictures, or ask the hosting provider for a larger plan, before the day fills up.`
          : `The fullest number today is ${busiest}% of its allowance, on the ${esc(plan.label)}.`}
      </div>

      <div class="card flush mt18 mb18">
        <div class="card-head" style="padding:16px 18px 0;margin-bottom:8px"><h3>How these numbers are counted</h3><div class="right">${badge(counting.exact === false ? "Close, not exact" : countedHere ? "Counted by the office" : "Storage not counted here", "muted")}</div></div>
        <div style="padding:0 18px 16px" class="stack8">
          <div class="tiny">The office counts every request it answers and every storage call it makes, itself. The host does not give these numbers to the app.</div>
          <div class="tiny">A write, a listing or a delete is added to the day's file at the end of the request that made it, so the storage numbers are current and the day's limit is checked where it matters. A page view makes no storage call, so it waits in memory until ${usageCount(counting.plainBatch || 20)} have gathered, and it is always written when someone reads this screen.</div>
          <div class="tiny">A copy of the app that stops can lose the page views it was holding, ${usageCount((counting.plainBatch || 20) - 1)} at most, so the page figure can read a little low. The storage figure cannot: every call is written as it happens.</div>
          <div class="tiny">The write that records the counts is one storage call, and it is counted too. A save carries its counts in the office record it already writes, so a save costs no meter write at all. The storage meter above shows the total: that is the price of a number you can trust.</div>
          <div class="tiny">The host's own counter also includes work the office does not see, such as uploads of a new build. If the two ever disagree, believe the host.</div>
        </div>
      </div>

      <div class="card flush">
        <div class="card-head" style="padding:16px 18px 0;margin-bottom:8px"><h3>Last seven days</h3><div class="right">${badge(esc(plan.label), "muted")}</div></div>
        ${history.length ? `<div class="scroll-x"><table class="table" style="border-spacing:14px 6px">
          <thead><tr><th>Day</th><th class="num">Requests</th><th class="num">Storage calls</th><th class="num">Server time</th><th class="num">Live events</th></tr></thead>
          <tbody>${history.map((row) => `<tr>
            <td class="mono">${esc(row.day)}</td>
            <td class="num">${usageCount(row.requests)}</td>
            <td class="num">${row.storage === undefined ? "\u2014" : usageCount(row.storage)}</td>
            <td class="num">${usageMinutes(row.ms)}</td>
            <td class="num">${usageCount(row.liveEvents)}</td>
          </tr>`).join("")}</tbody>
        </table></div>` : `<div class="tiny dim" style="padding:12px 18px">No days counted yet. A day appears here after the office has answered a few requests.</div>`}
      </div>

      <div class="tiny dim mt14">Counted inside the app: every request that reached it, the time each answer took, every write, listing and delete it made in storage, the live wake-ups it sent and the bytes it keeps. The plan's allowance is written in <span class="mono">shared/usage.js</span>. Files are counted once an hour.</div>
    `,
    };
  }
