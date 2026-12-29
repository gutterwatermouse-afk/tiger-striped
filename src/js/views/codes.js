  // files/js/views/codes.js
  /* Every code in the app on one screen, big enough to scan straight off the monitor or the
     tablet: the app itself, the referral card, each crew sign-in, and the job and check-in
     codes for the jobs that are live. A code holds a link only, never a password or a price. */
  function codesPage() {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return {
        title: "Codes",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Codes</h1><div class="lede">Codes are part of the office.</div></div></div><div class="card">${emptyState("Office only", "Sign in as a sales associate or administrator to see the codes.")}</div>`
      };
    }
    const appLink = `${location.origin}${location.pathname}`;
    const jobs = (s2.roofing.workOrders || []).filter((w) => !["draft", "archived", "cancelled"].includes(String(w.status))).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const live = jobs.filter((w) => Boolean(w.auction?.winnerId) || ["awarded", "in-progress", "started"].includes(String(w.status))).slice(0, 6);
    const partners = (s2.roofing.contractors || []).filter((c) => String(c.reviewLink || "").trim()).slice(0, 6);
    const logins = (s2.staffAccounts || []).filter((a) => a.role === "worker").slice(0, 8);
    const tile = (title, link, blurb) => `<figure class="qr-mini" data-qr-link="${esc(link)}" data-qr-title="${esc(title)}">
        <div class="qr-mini-mark">${qrSvg(link, { px: 132, label: title })}</div>
        <figcaption><b>${esc(title)}</b><span>${blurb}</span>
          <div class="btn-row mt6" style="gap:6px;justify-content:center">
            <button type="button" class="btn xs primary" data-qr-full>${icon("eye")}On screen</button>
            <button type="button" class="btn xs ghost" data-qr-print>${icon("file")}Print</button>
          </div>
        </figcaption></figure>`;
    const section = (title, iconName, blurb, tiles, empty) => `<div class="card mb18">
      <div class="card-head"><h3>${icon(iconName)}${title}</h3><div class="right">${badge(`${tiles.length}`, tiles.length ? "muted" : "warn")}</div></div>
      <div class="tiny dim mb10">${blurb}</div>
      ${tiles.length ? `<div class="qr-row">${tiles.join("")}</div>` : `<div class="small muted">${empty}</div>`}
    </div>`;
    return {
      title: "Codes",
      eyebrow: "On screen",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("On screen", "tiger")}${badge("Scan with a phone camera", "viking")}</div>
          <h1>Codes</h1>
          <div class="lede">Every code in one place, shown on the screen instead of printed. Press <b>On screen</b> and the code fills the display so a phone can scan it across the desk or the counter; press <b>Print</b> and it comes out as a card with the link written under it. None of these carry a password or a price.</div>
        </div>
        <div class="actions"><a class="btn primary" href="#/scan">${icon("camera")}Scan a code</a><button type="button" class="btn subtle" data-qr-print-all>${icon("file")}Print all codes</button><a class="btn ghost" href="${live[0] ? `#/job/${esc(live[0].id)}` : "#/work-orders"}">${icon("hammer")}${live[0] ? "Open the newest job" : "Estimates &amp; work orders"}</a></div>
      </div>

      <div class="grid g2 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("home")}This app on a phone</h3></div>
          <div class="qr-row" style="grid-template-columns:1fr">${tile("Tiger Striped", appLink, "Opens the app on any phone. Sign in with your own email and password, or a crew card.")}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("send")}Referral card</h3></div>
          <div class="qr-row" style="grid-template-columns:1fr">${tile("Get your own quote", qrLink("quote"), "A neighbour scans it and asks for their own estimate, no sign-in and no app install.")}</div>
        </div>
      </div>

      ${section("Job codes", "roof", "Shown on the truck, the clipboard or the screen: the job itself and the site check-in for the jobs on the go.", live.flatMap((w) => [
        tile(`Job ${w.id}`, qrLink(`job/${w.id}`), `${esc(w.address)}, ${esc(w.city)} \xB7 opens the job with the progress, the crew's photos and the safety papers.`),
        tile(`Check-in \xB7 ${w.address}`, qrLink(`checkin/${w.id}`), `${esc(w.id)} \xB7 the crew scans it on site, taps once and the time lands on the job.`)
      ]), "No job is live yet. A job gets these codes once a partner wins it.")}

      ${section("Crew sign-in cards", "users", "One card per crew login. The code opens the sign-in with their email filled in; the password stays with them.", logins.map((a) => tile(`Sign in \xB7 ${a.name || a.email}`, qrLink(`signin?email=${encodeURIComponent(a.email || "")}`), `${esc(a.crew || "Crew")}${a.company ? ` \xB7 ${esc(a.company)}` : ""} \xB7 no password in the code.`)), "No crew logins yet. Add one from a partner's card.")}

      ${section("Review codes", "star", "The customer scans it and lands on the partner's review page, so the crew who did the work gets the review.", partners.map((c) => tile(c.company || c.name || c.id, c.reviewLink, "Partner review page \xB7 change the link on the partner's card and the code follows.")), "No partner has a review link on file yet.")}

      <div class="note">${icon("lock")} A code is only a link. Anyone can read it, so nothing secret goes in one: no passwords, no prices, no card numbers. A crew card that is lost can be removed on the partner's card, and the login stops working.</div>`
    };
  }
