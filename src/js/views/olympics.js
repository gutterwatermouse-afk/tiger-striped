  // files/js/views/olympics.js
  var OLYMPIC_EVENTS = [
    {
      id: "steep",
      name: "Steep-slope shingle sprint",
      unit: "32 sq ft mock deck",
      base: 118,
      spread: 44,
      rule: "Laminate shingles on a 32 sq ft steep deck, four nails inside the nailing zone, top and sides cut flush. Fastest clean deck wins. A nail outside the zone adds 5 seconds, a cut short of flush adds 3.",
      source: "Western Roofing Expo \xB7 The Roofing Games steep-slope nailing competition"
    },
    {
      id: "screw",
      name: "Screw-gun run",
      unit: "24 self-drilling screws",
      base: 38,
      spread: 16,
      rule: "Twenty-four self-drilling screws at four inches on centre down an 8 ft steel purlin. Fastest run wins; a stripped or over-driven screw adds 2 seconds and a missed mark adds 4.",
      source: "METALCON \xB7 MCA Metal Roofing Championship Games, Screw Gun Challenge"
    },
    {
      id: "seam",
      name: "Standing-seam run",
      unit: "6 \xD7 16 in panels",
      base: 156,
      spread: 52,
      rule: "Six 16-inch metal panels set over notched sub-purlins, then seamed with the power seamer. Time stops when the last seam is closed and the panel ends are square.",
      source: "METALCON \xB7 MCA Metal Roofing Championship Games, Standing Seam and Seam It Up challenges"
    },
    {
      id: "lowslope",
      name: "Low-slope detail",
      unit: "TPO corner & drain",
      base: 196,
      spread: 58,
      rule: "A membrane corner, a field seam and a drain detail on a low-slope mock-up. Judged on time, then on the inspection: any fishmouth, wrinkle or open lap adds 8 seconds.",
      source: "IFD World Championship \xB7 waterproofing discipline"
    },
    {
      id: "metal",
      name: "Metal panel and trim",
      unit: "8 ft panel bay",
      base: 92,
      spread: 30,
      rule: "One 8 ft panel bay with gable trim, fastened on the marks and sealed. Fastest bay that passes the straight-edge check wins.",
      source: "IFD World Championship \xB7 industrial and metal roofing discipline"
    },
    {
      id: "facade",
      name: "Facade corner",
      unit: "vinyl corner & J-channel",
      base: 112,
      spread: 36,
      rule: 'An outside corner in .046" vinyl with J-channel, starter strip and a wrapped corner. Speed counts, but an out-of-plumb corner adds 6 seconds.',
      source: "IFD World Championship \xB7 facade discipline"
    }
  ];
  var ROUNDS = ["Quarter-final", "Semi-final", "Final"];
  var FIELD = 12;
  var DUEL_FIELD = 8;
  var hash4 = (str) => {
    let h = 2166136261;
    for (let i = 0; i < String(str).length; i += 1) {
      h ^= String(str).charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  var rnd = (key) => hash4(key) % 1e5 / 1e5;
  var ability = (c) => {
    const rating2 = Math.min(1, (Number(c.rating) || 4) / 5);
    const done = Math.min(1, (Number(c.jobsDone) || 0) / 450);
    return Math.max(0.32, Math.min(0.97, rating2 * 0.55 + done * 0.45));
  };
  var seasonOf = (d) => {
    const m = d.getMonth();
    if (m === 11 || m <= 1) return "Winter";
    if (m <= 4) return "Spring";
    if (m <= 7) return "Summer";
    return "Fall";
  };
  var eventScore = (c, ev, seedKey) => {
    const noise = rnd(`${seedKey}|${ev.id}|${c.id}`);
    const time = round2(ev.base + ev.spread * (1 - ability(c)) * (0.55 + noise * 0.95));
    const penRoll = rnd(`${seedKey}|${ev.id}|${c.id}|pen`);
    const pen = penRoll > 0.6 ? Math.round(2 + rnd(`${seedKey}|${ev.id}|${c.id}|pen2`) * 10) : 0;
    return { time, pen, total: round2(time + pen) };
  };
  var duelScore = (c, seedKey) => round2(58 + 46 * (1 - ability(c)) * (0.6 + rnd(`${seedKey}|${c.id}`) * 0.85));
  var shuffle2 = (list2, seedKey) => list2.map((item) => ({ item, k: hash4(`${seedKey}|${item.id}`) })).sort((a, b) => a.k - b.k).map((x) => x.item);
  var contractName = (c) => c ? `${c.name}` : "Unknown roofer";
  var companyOf = (c) => c ? c.company : "";
  var scoreEvent = (field2, ev, seedKey) => {
    const rows = field2.map((c) => ({ contractorId: c.id, ...eventScore(c, ev, seedKey) })).sort((a, b) => a.total - b.total).map((row2, i) => ({ ...row2, place: i + 1 }));
    return { eventId: ev.id, rows, winnerId: rows[0].contractorId };
  };
  var duelBetween = (a, b, seedKey) => {
    const ta = duelScore(a, seedKey);
    const tb = duelScore(b, seedKey);
    return { a: a.id, b: b.id, ta, tb, winnerId: ta <= tb ? a.id : b.id };
  };
  var bracketOf = (field2, seedKey, rounds = ROUNDS) => {
    const seeded = (field2 || []).filter(Boolean);
    if (seeded.length < 2) return { rounds: [], championId: seeded[0] ? seeded[0].id : null };
    let alive = seeded.slice();
    const out = [];
    rounds.forEach((name, r) => {
      if (alive.length < 2) return;
      const duels = [];
      const winners = [];
      for (let i = 0; i < alive.length; i += 2) {
        if (!alive[i + 1]) {
          winners.push(alive[i]);
          continue;
        }
        const d = duelBetween(alive[i], alive[i + 1], `${seedKey}|r${r}`);
        duels.push(d);
        winners.push(d.winnerId === alive[i].id ? alive[i] : alive[i + 1]);
      }
      if (duels.length) out.push({ name, duels });
      alive = winners;
    });
    return { rounds: out, championId: alive[0] ? alive[0].id : null };
  };
  var poolFor = (s2, seedKey, count = FIELD) => {
    const roster2 = s2.roofing && s2.roofing.contractors || [];
    if (!roster2.length) return [];
    return shuffle2(roster2, seedKey).slice(0, Math.min(count, roster2.length));
  };
  var standings = (results) => {
    const tally = {};
    results.forEach((r) => r.rows.forEach((row2) => {
      tally[row2.contractorId] = tally[row2.contractorId] || { points: 0, places: [] };
      tally[row2.contractorId].points += row2.place;
      tally[row2.contractorId].places.push(row2.place);
    }));
    return Object.entries(tally).map(([contractorId, t]) => ({ contractorId, ...t })).sort((a, b) => a.points - b.points || a.places[0] - b.places[0]);
  };
  var simulateMeet = (s2, at, seedKey) => {
    const field2 = poolFor(s2, seedKey, FIELD);
    const results = OLYMPIC_EVENTS.map((ev) => scoreEvent(field2, ev, `${seedKey}|${ev.id}`));
    const table = standings(results);
    const finalists = table.slice(0, DUEL_FIELD).map((row2) => contractorById(row2.contractorId)).filter(Boolean);
    const duel = finalists.length >= 2 ? bracketOf(finalists, `${seedKey}|duel`) : null;
    const venue = field2[0] && field2[0].city ? `${field2[0].city} (simulated host)` : "Calgary (simulated host)";
    return {
      id: `OLY-${String(hash4(seedKey) % 9e3 + 1e3)}`,
      at,
      simulated: true,
      label: `${seasonOf(new Date(at))} ${new Date(at).getFullYear()}`,
      venue,
      poolIds: field2.map((c) => c.id),
      results,
      championId: table[0] ? table[0].contractorId : null,
      duel
    };
  };
  var ensure = () => {
    const s2 = get();
    s2.olympics = s2.olympics || {};
    const o = s2.olympics;
    if (o.seeded) return o;
    const today2 = /* @__PURE__ */ new Date();
    o.meets = [];
    [11, 8, 5, 2].forEach((monthsAgo) => {
      const d = new Date(today2.getFullYear(), today2.getMonth() - monthsAgo, 15);
      const at = d.toISOString().slice(0, 10);
      o.meets.push(simulateMeet(s2, at, `meet|${at}`));
    });
    o.duels = [];
    o.nextAt = new Date(today2.getFullYear(), today2.getMonth() + 1, 15).toISOString().slice(0, 10);
    o.seeded = true;
    o.savedAt = (/* @__PURE__ */ new Date()).toISOString();
    save();
    return o;
  };
  var recordsOf = (o) => OLYMPIC_EVENTS.map((ev) => {
    let best = null;
    let meet = null;
    (o.meets || []).forEach((m) => {
      const result = (m.results || []).find((r) => r.eventId === ev.id);
      if (!result) return;
      result.rows.forEach((row2) => {
        if (!best || row2.total < best.total) {
          best = { ...row2 };
          meet = m;
        }
      });
    });
    return { ev, best, meet };
  });
  var medal = (place) => place === 1 ? "\u{1F947}" : place === 2 ? "\u{1F948}" : place === 3 ? "\u{1F949}" : "";
  var timeText = (sec) => `${Number(sec).toFixed(2)}s`;
  var rowsTable = (rows) => `
  <div class="tbl-wrap"><table class="tbl compact">
    <thead><tr><th class="r">Place</th><th>Roofer</th><th class="r">Clock</th><th class="r">Penalties</th><th class="r">Total</th></tr></thead>
    <tbody>${rows.map((row2) => {
    const c = contractorById(row2.contractorId);
    return `<tr>
        <td class="r num">${medal(row2.place)} ${row2.place}</td>
        <td class="small"><b>${esc(contractName(c))}</b><div class="tiny dim">${esc(companyOf(c))}</div></td>
        <td class="r num">${timeText(row2.time)}</td>
        <td class="r num">${row2.pen ? `+${row2.pen}s` : "\u2014"}</td>
        <td class="r num"><b>${timeText(row2.total)}</b></td>
      </tr>`;
  }).join("")}</tbody>
  </table></div>`;
  var duelCard = (duel, title = "1v1 nail-off") => {
    if (!duel) return "";
    const champion = contractorById(duel.championId);
    return `<div class="card">
    <div class="card-head"><h3>${esc(title)}</h3><div class="right">${badge(`${duel.rounds.length} rounds \xB7 ${(duel.rounds[0]?.duels.length || 0) * 2} roofers`, "viking")}</div></div>
    <div class="small muted mb12">Two roofers, the same 16 sq ft deck, four nails in the zone. Fastest clean run goes through \u2014 odd numbers get a bye.</div>
    <div class="grid g3">
      ${duel.rounds.map((round) => `<div>
        <div class="eyebrow">${esc(round.name)}</div>
        ${round.duels.map((d) => {
      const a = contractorById(d.a);
      const b = contractorById(d.b);
      const aWon = d.winnerId === d.a;
      return `<div style="padding:8px 0;border-top:1px solid rgba(255,255,255,.08)">
            <div class="between"><span class="small" style="color:${aWon ? "var(--ok)" : "inherit"}">${esc(contractName(a))}</span><span class="num tiny">${timeText(d.ta)}</span></div>
            <div class="between"><span class="small" style="color:${!aWon ? "var(--ok)" : "inherit"}">${esc(contractName(b))}</span><span class="num tiny">${timeText(d.tb)}</span></div>
          </div>`;
    }).join("")}
      </div>`).join("")}
    </div>
    <div class="note mt12">1v1 champion: <b>${esc(contractName(champion))}</b>${champion ? ` \xB7 ${esc(champion.company)} \xB7 ${esc(champion.city)}` : ""}</div>
  </div>`;
  };
  function index18() {
    const s2 = get();
    const roster2 = s2.roofing && s2.roofing.contractors || [];
    if (roster2.length < 2) {
      return {
        title: "Roofer Olympics",
        eyebrow: "Contractors",
        html: `<div class="page-head"><div><h1>Tiger Striped Roofer Olympics</h1><div class="lede">A simulated quarterly skills meet for the contractor pool. Results are generated on this device, not recorded at a real event.</div></div></div>
        <div class="card">${emptyState("Two roofers needed for a meet", "Add at least two contractors to the roster and the next meet, the six events and the 1v1 bracket will appear here.")}</div>`
      };
    }
    const o = ensure();
    const office = s2.role === "sales" || s2.role === "admin";
    const meets = o.meets || [];
    const latest = meets[0] || null;
    const records = recordsOf(o);
    const next = o.nextAt ? new Date(`${o.nextAt}T12:00:00Z`) : null;
    const daysOut = next ? Math.max(0, Math.round((next.getTime() - Date.parse(`${todayISO()}T12:00:00Z`)) / 864e5)) : 0;
    const champion = latest ? contractorById(latest.championId) : null;
    const duel = latest ? latest.duel : null;
    const duelChampion = duel ? contractorById(duel.championId) : null;
    const duelRecord = (o.duels || [])[0] || null;
    return {
      title: "Tiger Striped Roofer Olympics",
      eyebrow: "Contractors",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge("Simulated results", "viking")}</div><h1>Tiger Striped Roofer Olympics</h1><div class="lede">A simulated quarterly skills meet for the contractor pool: six timed events, a 1v1 bracket, and a record book kept on this device. Times, penalties and winners are generated from each contractor's rating and job count \u2014 they are not real competition results. Event names and rules are modelled on the real competitions: the IFD World Championship disciplines, the Western Roofing Expo steep-slope sprint and the METALCON metal games.</div></div>
        <div class="actions">
          ${office ? `<button class="btn primary" data-action="olympic-run">${icon("check")}Simulate the next meet</button>` : badge("The office runs the simulated meet", "muted")}
          ${office && latest ? `<button class="btn ghost" data-action="olympic-duel">${icon("gavel")}Simulate a 1v1</button>` : ""}
        </div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Next meet", v: next ? fmtDate(o.nextAt) : "\u2014", s: next ? `${daysOut} day${daysOut === 1 ? "" : "s"} out \xB7 every three months` : "not scheduled" })}
        ${stat({ k: "Roofers in the field", v: numFmt(latest ? latest.poolIds.length : 0), s: latest ? `${latest.label} \xB7 ${latest.venue}` : "no meet yet" })}
        ${stat({ k: "Events", v: String(OLYMPIC_EVENTS.length), s: "steep, metal, seam, low-slope, trim, facade" })}
        ${stat({ k: "1v1 champion", v: duelChampion ? contractName(duelChampion) : "\u2014", s: duelChampion ? `${duelChampion.company}` : "no bracket yet" })}
      </div>

      <div class="card mb18">
        <div class="between wrap" style="gap:12px">
          <div>
            <div class="eyebrow">Schedule</div>
            <h3 style="margin:4px 0 2px">${next ? `${fmtDate(o.nextAt)} \xB7 ${seasonOf(next)} simulated meet` : "No simulated meet scheduled"}</h3>
            <div class="small muted">Each simulated meet enters up to twelve roofers in six events, then the top eight in a 1v1 bracket. Times, penalties and winners are generated on this device and saved to the record book.</div>
          </div>
          <div class="right">${badge(`${meets.length} simulated meet${meets.length === 1 ? "" : "s"} on file`, "viking")}</div>
        </div>
      </div>

      <div class="between mt18 mb10"><h2 style="margin:0">The events</h2><span class="tiny dim">times in seconds \xB7 penalties added to the clock</span></div>
      <div class="grid g3 mb18">
        ${records.map(({ ev, best, meet }) => {
        const holder = best ? contractorById(best.contractorId) : null;
        return `<div class="card">
            <div class="between"><div style="font-weight:700">${esc(ev.name)}</div>${badge(ev.unit, "muted")}</div>
            <div class="tiny dim mt6">${esc(ev.rule)}</div>
            <div class="receipt mt12">
              ${kv("Course record", best ? `<b style="color:var(--tiger)">${timeText(best.total)}</b>` : "\u2014")}
              ${kv("Held by", holder ? `${esc(holder.name)} \xB7 ${esc(holder.company)}` : "\u2014")}
              ${kv("Set at", meet ? `${esc(meet.label)} \xB7 ${fmtDate(meet.at)}` : "\u2014")}
            </div>
            <div class="tiny dim mt10">Modelled on ${esc(ev.source)}</div>
          </div>`;
      }).join("")}
      </div>

      ${latest ? `
        <div class="between mt18 mb10"><h2 style="margin:0">${esc(latest.label)} simulated meet</h2><span class="tiny dim">${fmtDate(latest.at)} \xB7 ${esc(latest.venue)}</span></div>
        <div class="card mb18">
          <div class="between wrap" style="gap:10px">
            <div><div class="eyebrow">Overall champion</div><div style="font-weight:700;font-size:21.9px">${esc(contractName(champion))}</div><div class="tiny dim">${champion ? `${esc(champion.company)} \xB7 ${esc(champion.city)} \xB7 ${champion.jobsDone} jobs` : ""}</div></div>
            <div class="right">${badge("Lowest aggregate places across six events", "ok")}</div>
          </div>
        </div>

        ${duelCard(duel)}

        ${latest.results.map((result) => {
        const ev = OLYMPIC_EVENTS.find((e) => e.id === result.eventId);
        const winner = contractorById(result.winnerId);
        return `<div class="card mt14">
            <div class="card-head"><h3>${esc(ev.name)}</h3><div class="right">${badge(`Won by ${winner ? winner.name : "\u2014"} \xB7 ${timeText(result.rows[0].total)}`, "ok")}</div></div>
            ${rowsTable(result.rows)}
          </div>`;
      }).join("")}
      ` : ""}

      ${duelRecord ? `<div class="mt14">${duelCard(duelRecord, `1v1 bracket \xB7 ${fmtDate(duelRecord.at)}`)}</div>` : ""}

      <div class="card mt18">
        <div class="card-head"><h3>Simulated record book</h3><div class="right">${badge(`${meets.length} simulated meets saved`, "viking")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact">
          <thead><tr><th>Meet</th><th>Date</th><th>Champion</th><th>Event winners</th><th>1v1</th></tr></thead>
          <tbody>${meets.map((m) => {
        const champ = contractorById(m.championId);
        const winners = m.results.map((r) => {
          const c = contractorById(r.winnerId);
          const ev = OLYMPIC_EVENTS.find((e) => e.id === r.eventId);
          return `${ev.name.split(" ")[0]} \u2014 ${c ? c.name.split(" ")[1] || c.name : "\u2014"} ${timeText(r.rows[0].total)}`;
        }).join(" \xB7 ");
        const dc = m.duel ? contractorById(m.duel.championId) : null;
        return `<tr>
              <td class="small"><b>${esc(m.label)}</b><div class="tiny dim">${esc(m.venue)}</div></td>
              <td class="small dim">${fmtDate(m.at)}</td>
              <td class="small"><b>${esc(contractName(champ))}</b><div class="tiny dim">${esc(companyOf(champ))}</div></td>
              <td class="tiny">${esc(winners)}</td>
              <td class="small">${esc(contractName(dc))}</td>
            </tr>`;
      }).join("")}</tbody>
        </table></div>
        <div class="tiny dim mt10">Saved in this browser. The times and winners are simulated from contractor ratings and job counts, not timed at a real event. Simulating a meet adds its results and bracket to the record book and moves the next simulated meet three months out.</div>
      </div>
    `
    };
  }
  var handlers15 = {
    "olympic-run": () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Office only", "The meet is run from the office.", "warn");
      if (!(s2.roofing && (s2.roofing.contractors || []).length >= 2)) return toast("Two roofers needed", "The meet needs at least two contractors on the roster.", "warn");
      const o = ensure();
      const at = o.nextAt || todayISO();
      const meet = simulateMeet(s2, at, `meet|${at}|${o.meets.length}`);
      o.meets.unshift(meet);
      const next = new Date(at);
      next.setMonth(next.getMonth() + 3);
      o.nextAt = next.toISOString().slice(0, 10);
      o.savedAt = (/* @__PURE__ */ new Date()).toISOString();
      const champion = contractorById(meet.championId);
      const winner = contractorById(meet.results[0].winnerId);
      addAudit({ action: "Simulated Roofer Olympics meet run", subject: meet.id, outcome: `${meet.label} simulated meet \xB7 ${meet.poolIds.length} roofers \xB7 champion ${champion ? champion.name : "\u2014"} \xB7 steep-slope winner ${winner ? winner.name : "\u2014"} in ${timeText(meet.results[0].rows[0].total)} (generated)` });
      addAlert({ tone: "ok", title: "Simulated Roofer Olympics result", body: `Simulated ${meet.label} meet: ${champion ? champion.name : "\u2014"} took the overall, ${winner ? winner.name : "\u2014"} the steep-slope sprint. Next simulated meet ${fmtDate(o.nextAt)}.`, icon: "star", link: "#/olympics" });
      save();
      toast("Simulated meet complete", `${meet.label} \xB7 champion ${champion ? champion.name : "\u2014"} \xB7 next simulated meet ${fmtDate(o.nextAt)}`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "olympic-duel": () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Office only", "The 1v1 bracket is run from the office.", "warn");
      const o = ensure();
      const latest = o.meets[0];
      const latestTop = latest ? standings(latest.results || []).slice(0, DUEL_FIELD).map((r) => contractorById(r.contractorId)).filter(Boolean) : [];
      const field2 = latestTop.length >= 2 ? latestTop : poolFor(s2, `duel|${Date.now()}`, DUEL_FIELD);
      if (field2.length < 2) return toast("Not enough roofers", "The roster needs at least two contractors.", "warn");
      const at = todayISO();
      const bracket = bracketOf(field2, `duel|${at}|${(o.duels || []).length}`);
      o.duels = o.duels || [];
      o.duels.unshift({ id: `OLY-1V1-${String(hash4(at) % 9e3 + 1e3)}`, at, meetId: latest ? latest.id : null, fieldIds: field2.map((c) => c.id), ...bracket });
      save();
      const champ = contractorById(bracket.championId);
      addAudit({ action: "Simulated Roofer Olympics 1v1 run", subject: o.duels[0].id, outcome: `${field2.length} roofers \xB7 simulated champion ${champ ? champ.name : "\u2014"} \xB7 ${bracket.rounds[bracket.rounds.length - 1].duels[0] ? timeText(bracket.rounds[bracket.rounds.length - 1].duels[0].ta) : ""} (generated)` });
      toast("Simulated 1v1 complete", `${champ ? champ.name : "\u2014"} won the simulated bracket \xB7 ${champ ? champ.company : ""}`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

