// files/js/views/payroll.js
/* Payroll for the office: the people on the payroll, a pay run for a period,
   the year's T4 slips and the month's PD7A remittance. The figures are worked
   out by the office API from shared/payroll.js, so the tax and CPP rules live in
   one place and a phone cannot change the numbers it reports. */
var PAY_TABS = [
  { id: "employees", label: "Employees" },
  { id: "runs", label: "Pay runs" },
  { id: "t4", label: "T4s" },
  { id: "pd7a", label: "PD7A remittance" },
  { id: "pack", label: "Accountant's pack" },
  { id: "checklist", label: "Year-end checklist" }
];
var payUi = { tab: "employees", editing: "", month: "", runsAll: false };
var payDraft = null;
var payT4 = null;
var payRemit = null;
var payEdit = null;
var payVoid = "";
var payPack = null;
var payChecklist = null;
var payTicks = () => {
  const year = String(payChecklist?.year || new Date().getFullYear());
  const all = get().payroll?.ticks || {};
  return all[year] && typeof all[year] === "object" ? all[year] : {};
};

var payPeople = () => {
  const s2 = get();
  const list = s2?.payroll && Array.isArray(s2.payroll.employees) ? s2.payroll.employees : [];
  return list.filter((e) => e && e.id);
};
var payRuns = () => {
  const s2 = get();
  const list = s2?.payroll && Array.isArray(s2.payroll.runs) ? s2.payroll.runs : [];
  return list.filter((r) => r && r.id).slice().sort((a, b) => String(b.periodEnd).localeCompare(String(a.periodEnd)));
};
var payEmployer = () => {
  const s2 = get();
  const saved = s2?.payroll && s2.payroll.employer ? s2.payroll.employer : {};
  return {
    name: saved.name || s2?.ownerName || "Tiger Striped Roofing",
    address: saved.address || "",
    programAccount: saved.programAccount || "",
    albertaAccount: saved.albertaAccount || "",
    businessNumber: saved.businessNumber || ""
  };
};
var payAmount = (value) => (Number(value) ? money(Number(value)) : "\u2014");
/* The office adds up the payroll over every person and every saved run, so these
   figures are exact on a device that has read only a page. */
var payOfficeSums = () => (typeof officePayrollSums === "function" ? officePayrollSums() : null);
var payOnPayroll = () => {
  const sums = payOfficeSums();
  return sums ? sums.activeEmployees : payPeople().filter((e) => e.active !== false).length;
};
var payPerson = (id) => payPeople().find((e) => e.id === id) || null;
/* The office keeps one live pay run per pay period. When another phone saved
   the same period first, the office refuses this phone's run and answers with
   the run it kept. This phone drops its own run (or, when the refused run was a
   correction of a run the office already had, puts the office's copy of that
   run back), takes the run the office kept, and says so, so every phone and
   the office show one run and count the wages once. */
var applyPayRunLock = (locked) => {
  const drops = Array.isArray(locked) ? locked : [];
  if (!drops.length) return 0;
  const s2 = get();
  s2.payroll = s2.payroll && typeof s2.payroll === "object" ? s2.payroll : {};
  s2.payroll.runs = Array.isArray(s2.payroll.runs) ? s2.payroll.runs : [];
  const runs = s2.payroll.runs;
  const findRun = (id) => runs.findIndex((run) => run && String(run.id) === id);
  drops.forEach((one) => {
    const id = String(one && one.id || "");
    if (!id) return;
    const at = findRun(id);
    if (one && one.oldRun && one.oldRun.id) {
      /* The refused run was a change to a run the office already has: the
         office's copy of that run stands. */
      if (at >= 0) runs[at] = { ...one.oldRun };
      else runs.unshift({ ...one.oldRun });
    } else if (at >= 0) {
      runs.splice(at, 1);
    }
    if (payDraft && String(payDraft.id || "") === id) payDraft = null;
    if (payEdit && String(payEdit.id || "") === id) payEdit = null;
    const keep = one && one.run;
    if (keep && keep.id) {
      const keepId = String(keep.id);
      const at2 = findRun(keepId);
      if (at2 >= 0) runs[at2] = { ...keep };
      else runs.unshift({ ...keep });
    }
  });
  save();
  /* The office's sums are read again, so this phone counts the pay run once
     and shows the run the office kept. */
  if (typeof refreshOfficeSums === "function") {
    refreshOfficeSums().then(() => {
      save();
      if (typeof render === "function") render();
    }).catch(() => null);
  }
  if (typeof toast === "function") {
    toast("Pay run saved on another phone", "Another phone saved this pay period first. The office kept one run, and this phone took the office's copy.", "warn");
  }
  return drops.length;
};
/* The office keeps one payroll person per name and email. When another phone
   added the same person first, the office refuses this phone's copy and
   answers with the person it kept. This phone drops its own copy (or, when the
   refused person was a change to someone the office already had, puts the
   office's copy of that person back), takes the person the office kept, and
   says so, so every phone and the office show one person. */
var applyEmployeeLock = (locked) => {
  const drops = Array.isArray(locked) ? locked : [];
  if (!drops.length) return 0;
  const s2 = get();
  s2.payroll = s2.payroll && typeof s2.payroll === "object" ? s2.payroll : {};
  s2.payroll.employees = Array.isArray(s2.payroll.employees) ? s2.payroll.employees : [];
  const people = s2.payroll.employees;
  const findPerson = (id) => people.findIndex((person) => person && String(person.id) === id);
  drops.forEach((one) => {
    const id = String(one && one.id || "");
    if (!id) return;
    const at = findPerson(id);
    if (one && one.oldEmployee && one.oldEmployee.id) {
      /* The refused person was a change to someone the office already has:
         the office's copy of that person stands. */
      if (at >= 0) people[at] = { ...one.oldEmployee };
      else people.unshift({ ...one.oldEmployee });
    } else if (at >= 0) {
      people.splice(at, 1);
    }
    if (payUi.editing && String(payUi.editing) === id) payUi.editing = "";
    const keep = one && one.employee;
    if (keep && keep.id) {
      const keepId = String(keep.id);
      const at2 = findPerson(keepId);
      if (at2 >= 0) people[at2] = { ...keep };
      else people.unshift({ ...keep });
    }
  });
  save();
  /* The office's sums are read again, so this phone counts the person once
     and shows the person the office kept. */
  if (typeof refreshOfficeSums === "function") {
    refreshOfficeSums().then(() => {
      save();
      if (typeof render === "function") render();
    }).catch(() => null);
  }
  if (typeof toast === "function") {
    toast("Employee saved on another phone", "Another phone saved this person first. The office kept one record, and this phone took the office's copy.", "warn");
  }
  return drops.length;
};

async function payAsk(payload) {
  try {
    /* The office works the T4s, the PD7As and the other papers out from the pay
       runs it holds. A change made a moment ago — a voided run, a corrected
       figure — reaches it on the next save, so wait for that save before asking
       for a paper that would otherwise read the copy from before the change. */
    if (typeof cloudDirty === "function" && typeof cloudIsOn === "function" && cloudIsOn() && cloudDirty()) {
      for (let waited = 0; waited < 4_000 && cloudDirty(); waited += 100) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    const res = await fetch("/api/payroll", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) return { error: data.error || "Payroll could not be worked out." };
    return data;
  } catch (err) {
    return { error: "The office could not be reached. Payroll needs the connection." };
  }
}

var payPrint = (title, html) => {
  const sheet = window.open("", "_blank");
  if (!sheet) {
    toast("Allow pop-ups to print", "The sheet opens in a new tab, then prints.", "warn");
    return;
  }
  sheet.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,sans-serif;margin:28px;color:#111}
    h1{font-size:19px;margin:0 0 2px}h2{font-size:15px;margin:22px 0 6px}
    table{width:100%;border-collapse:collapse;margin:8px 0 16px}
    th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
    th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#555}
    td.r,th.r{text-align:right}.dim{color:#666}.tot td{font-weight:700;border-top:2px solid #333}
    .box{display:inline-block;border:1px solid #999;padding:6px 10px;margin:3px 0;min-width:150px}
    .box b{display:block;font-size:10px;color:#555;text-transform:uppercase;letter-spacing:.04em}
  </style></head><body>${html}</body></html>`);
  sheet.document.close();
  sheet.focus();
  sheet.print();
};

var payEmployeeForm = () => {
  const editing = payUi.editing ? payPerson(payUi.editing) : null;
  const e = editing || {};
  const type = e.payType === "salary" ? "salary" : "hourly";
  return `<div class="card mt16" id="pr-form">
    <div class="card-head"><h3>${editing ? `Edit ${esc(e.name)}` : "Add someone to the payroll"}</h3><div class="right small dim">${editing ? "Changes save over the person" : "Name and pay are required"}</div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
      <div class="field"><span>Name</span><input id="pe-name" value="${esc(e.name || "")}" placeholder="Dana Whitfield"></div>
      <div class="field"><span>Email</span><input id="pe-email" type="email" value="${esc(e.email || "")}" placeholder="dana@tigerstriped.ca"></div>
      <div class="field"><span>Trade</span><input id="pe-trade" value="${esc(e.trade || "")}" placeholder="Roofing"></div>
      <div class="field"><span>Paid by</span><select id="pe-type">
        <option value="hourly"${type === "hourly" ? " selected" : ""}>Hourly</option>
        <option value="salary"${type === "salary" ? " selected" : ""}>Salary</option>
      </select></div>
      <div class="field"><span>Hourly rate</span><input id="pe-rate" type="number" min="0" step="0.01" value="${e.rate ?? ""}" placeholder="38.00"></div>
      <div class="field"><span>Salary a year</span><input id="pe-salary" type="number" min="0" step="100" value="${e.salary ?? ""}" placeholder="72000"></div>
      <div class="field"><span>Hours a period</span><input id="pe-hours" type="number" min="0" step="0.5" value="${e.hoursPerPeriod ?? 80}" placeholder="80"></div>
      <div class="field"><span>Started</span><input id="pe-start" type="date" value="${esc(e.startDate || todayISO())}"></div>
    </div>
    <div class="btn-row mt12">
      <label class="small"><input id="pe-cppx" type="checkbox"${e.cppExempt ? " checked" : ""}> CPP exempt</label>
      <label class="small"><input id="pe-eix" type="checkbox"${e.eiExempt ? " checked" : ""}> EI exempt</label>
    </div>
    <div class="btn-row mt12">
      <button class="btn sm" type="button" data-action="pr-employee-save" data-pr-id="${esc(e.id || "")}">${icon("check")}${editing ? "Save changes" : "Add to payroll"}</button>
      ${editing ? `<button class="btn ghost sm" type="button" data-action="pr-employee-edit" data-pr-id="">Cancel</button>` : ""}
    </div>
    <div class="tiny dim mt8">CPP and EI use the rates on file for the pay year (2026 and 2027) and stop at the year's maximum. Income tax uses the federal and Alberta brackets with the basic personal credit; other TD1 amounts are not applied yet.</div>
  </div>`;
};

var payEmployeeRow = (e) => {
  const pay = e.payType === "salary" ? `${money(Number(e.salary) || 0)} a year` : `${money(Number(e.rate) || 0)} an hour \xB7 ${Number(e.hoursPerPeriod) || 0} h`;
  return `<tr>
    <td data-label="Person"><span class="stack-cell"><div style="font-weight:560">${esc(e.name)}</div><div class="tiny dim">${esc(e.trade || "\u2014")}${e.startDate ? ` \xB7 since ${esc(e.startDate)}` : ""}</div></span></td>
    <td class="small dim" data-label="Email">${esc(e.email || "\u2014")}</td>
    <td class="r small" data-label="Pay">${pay}</td>
    <td class="small" data-label="Deductions">${e.cppExempt || e.eiExempt ? [e.cppExempt ? "CPP exempt" : "", e.eiExempt ? "EI exempt" : ""].filter(Boolean).join(" \xB7 ") : "CPP and EI"}</td>
    <td class="r" data-label="Status">${e.active === false ? '<span class="pill warn">Stopped</span>' : '<span class="pill ok">On payroll</span>'}</td>
    <td class="r" data-label=""><button class="btn xs ghost" type="button" data-action="pr-employee-edit" data-pr-id="${esc(e.id)}">Edit</button>
      <button class="btn xs ghost" type="button" data-action="pr-employee-stop" data-pr-id="${esc(e.id)}">${e.active === false ? "Restart" : "Stop"}</button></td>
  </tr>`;
};

var payEmployeesTab = () => {
  const people = payPeople();
  return `${payEmployeeForm()}
    <div class="card mt16">
      <div class="card-head"><h3>On the payroll</h3><div class="right small dim">${people.filter((e) => e.active !== false).length} on payroll \xB7 ${people.length} on file</div></div>
      ${people.length ? `<div class="tbl-wrap"><table class="tbl compact stack">
        <thead><tr><th>Person</th><th>Contact</th><th class="r">Pay</th><th>Deductions</th><th class="r">Status</th><th></th></tr></thead>
        <tbody>${people.map(payEmployeeRow).join("")}</tbody>
      </table></div>` : '<div class="empty mt12"><b>Nobody on the payroll yet</b>Add the first person above, with their rate or salary.</div>'}
    </div>`;
};

var payRunPreview = () => {
  if (!payDraft) return "";
  const run = payDraft;
  const line = (l) => `<tr>
    <td data-label="Person"><span class="stack-cell"><div style="font-weight:540">${esc(l.name)}</div><div class="tiny dim">${esc(l.trade || "")}</div></span></td>
    <td class="r num" data-label="Gross">${money(l.gross)}</td>
    <td class="r num" data-label="CPP">${payAmount(l.cpp)}</td>
    <td class="r num" data-label="CPP2">${payAmount(l.cpp2)}</td>
    <td class="r num" data-label="EI">${payAmount(l.ei)}</td>
    <td class="r num" data-label="Federal tax">${payAmount(l.federalTax)}</td>
    <td class="r num" data-label="Alberta tax">${payAmount(l.albertaTax)}</td>
    <td class="r num" data-label="Net"><b>${money(l.net)}</b></td>
  </tr>`;
  return `<div class="card mt16">
    <div class="card-head"><h3>This run, before it is saved</h3><div class="right small dim">${esc(run.periodStart)} to ${esc(run.periodEnd)} \xB7 pay day ${esc(run.payDate)}</div></div>
    <div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Person</th><th class="r">Gross</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Federal tax</th><th class="r">Alberta tax</th><th class="r">Net</th></tr></thead>
      <tbody>${run.lines.map(line).join("")}
        <tr class="tot"><td data-label=""><b>Total</b></td><td class="r num" data-label="Gross"><b>${money(run.totals.gross)}</b></td><td class="r num" data-label="CPP">${money(run.totals.cpp)}</td><td class="r num" data-label="CPP2">${money(run.totals.cpp2)}</td><td class="r num" data-label="EI">${money(run.totals.ei)}</td><td class="r num" data-label="Federal tax">${money(run.totals.federalTax)}</td><td class="r num" data-label="Alberta tax">${money(run.totals.albertaTax)}</td><td class="r num" data-label="Net"><b>${money(run.totals.net)}</b></td></tr>
      </tbody></table></div>
    <div class="small dim mt8">The office also pays ${money(run.totals.employerCpp + run.totals.employerCpp2 + run.totals.employerEi)} in employer CPP, CPP2 and EI on this run.</div>
    <div class="btn-row mt12">
      <button class="btn sm" type="button" data-action="pr-run-save">${icon("check")}Save this pay run</button>
      <button class="btn ghost sm" type="button" data-action="pr-run-cancel">Discard</button>
    </div>
  </div>`;
};

var payRunRow = (run) => {
  const voided = run.voided === true;
  const edited = Number(run.edited) || 0;
  const note = voided
    ? `Voided ${esc(String(run.voidedAt || "").slice(0, 10))}${run.voidNote ? ` \xB7 ${esc(run.voidNote)}` : ""}`
    : edited ? `Edited ${edited} time${edited === 1 ? "" : "s"}${run.editedAt ? ` \xB7 ${esc(String(run.editedAt).slice(0, 10))}` : ""}` : "";
  return `<tr${voided ? ' style="opacity:.6"' : ""}>
  <td class="small" data-label="Period"><span class="stack-cell">${esc(run.periodStart)} to ${esc(run.periodEnd)}${note ? `<div class="tiny dim">${note}</div>` : ""}</span></td>
  <td class="small dim" data-label="Pay day">${esc(run.payDate)}</td>
  <td class="r num" data-label="People">${(run.lines || []).length}</td>
  <td class="r num" data-label="Gross">${money(run.totals?.gross)}</td>
  <td class="r num" data-label="CPP">${money(run.totals?.cpp)}</td>
  <td class="r num" data-label="EI">${money(run.totals?.ei)}</td>
  <td class="r num" data-label="Net">${money(run.totals?.net)}</td>
  <td class="r" data-label="State">${voided ? '<span class="pill warn">Voided</span>' : edited ? '<span class="pill">Corrected</span>' : ""}</td>
  <td class="r" data-label="">${voided
    ? `<button class="btn xs ghost" type="button" data-action="pr-run-unvoid" data-pr-id="${esc(run.id)}">Restore</button>`
    : `<button class="btn xs ghost" type="button" data-action="pr-run-edit" data-pr-id="${esc(run.id)}">Edit</button>
       <button class="btn xs ghost" type="button" data-action="pr-run-void" data-pr-id="${esc(run.id)}">Void</button>`}
  </td>
</tr>`;
};

var payEditForm = () => {
  if (!payEdit) return "";
  const run = payEdit;
  const onRun = Array.isArray(run.employeeIds) ? run.employeeIds.map(String) : (run.lines || []).map((line) => String(line.employeeId));
  const people = payPeople();
  const members = people.map((person) => `<label class="pay-member">
      <input type="checkbox" data-pr-member="${esc(person.id)}"${onRun.includes(String(person.id)) ? " checked" : ""}>
      <span>${esc(person.name)}${person.active === false ? ' <span class="pill warn">Stopped</span>' : ""}</span>
    </label>`).join("");
  const hourly = (run.lines || []).filter((line) => line.payType === "hourly");
  const fields = hourly.map((line) => `<tr>
    <td data-label="Person">${esc(line.name)}</td>
    <td class="r" data-label="Hours"><input data-pr-hours="${esc(line.employeeId)}" type="number" min="0" step="0.5" value="${Number(line.hours) || 0}" style="width:96px;text-align:right" aria-label="${esc(`${line.name} hours`)}"></td>
    <td class="r num" data-label="Gross before">${money(line.gross)}</td>
  </tr>`).join("");
  return `<div class="card mt16">
    <div class="card-head"><h3>Correct ${esc(run.periodStart)} to ${esc(run.periodEnd)}</h3><div class="right small dim">Work it out again, then it saves over the same run</div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px">
      <div class="field"><span>Period starts</span><input id="pr-edit-from" type="date" value="${esc(run.periodStart)}"></div>
      <div class="field"><span>Period ends</span><input id="pr-edit-to" type="date" value="${esc(run.periodEnd)}"></div>
      <div class="field"><span>Pay day</span><input id="pr-edit-pay" type="date" value="${esc(run.payDate)}"></div>
      <div class="field"><span>Pay periods a year</span><input id="pr-edit-periods" type="number" min="1" max="52" value="${Number(run.periods) || 24}"></div>
    </div>
    <div class="card mt12">
      <div class="card-head"><h3>Who is paid on this run</h3><div class="right small dim">${people.length} on the payroll \xB7 ${onRun.length} on this run</div></div>
      <div class="small dim">Untick someone to take them off this run; tick someone to pay them on it. The office keeps everyone else exactly as they were.</div>
      <div class="grid mt8" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:4px 16px">${members || '<div class="small dim">Nobody is on the payroll yet.</div>'}</div>
    </div>
    ${fields ? `<div class="tbl-wrap mt12"><table class="tbl compact stack">
      <thead><tr><th>Person paid hourly</th><th class="r">Hours</th><th class="r">Gross before</th></tr></thead>
      <tbody>${fields}</tbody></table></div>` : '<div class="small dim mt8">Everyone on this run is salaried, so the hours cannot be changed here; the salary for the period stands.</div>'}
    <div class="btn-row mt12">
      <button class="btn sm" type="button" data-action="pr-run-edit-save">${icon("check")}Work it out again and save</button>
      <button class="btn ghost sm" type="button" data-action="pr-run-edit-cancel">Cancel</button>
    </div>
    <div class="tiny dim mt8">One copy of the run before this correction is kept on it, so a wrong change can be seen.</div>
  </div>`;
};

var payVoidCard = () => {
  const run = payRuns().find((r) => r.id === payVoid);
  if (!run) return "";
  return `<div class="card mt16">
    <div class="card-head"><h3>Void ${esc(run.periodStart)} to ${esc(run.periodEnd)}?</h3><div class="right small dim">${money(run.totals?.net)} net</div></div>
    <div class="small dim">A voided run stays on file with what it paid, but it comes out of the T4s and the PD7A and stops counting toward the year's CPP and EI. It can be restored.</div>
    <div class="field mt8"><span>Why it is void (kept with the run)</span><input id="pr-void-note" maxlength="120" placeholder="Paid twice by mistake"></div>
    <div class="btn-row mt12">
      <button class="btn sm" type="button" data-action="pr-run-void-save" data-pr-id="${esc(run.id)}">${icon("x")}Void the run</button>
      <button class="btn ghost sm" type="button" data-action="pr-run-void-cancel">Keep it</button>
    </div>
  </div>`;
};

var payRunsTab = () => {
  const today = todayISO();
  const runs = payRuns();
  const live = runs.filter((run) => run.voided !== true);
  const office = payOfficeSums();
  const liveCount = office ? office.liveRuns : live.length;
  const runCount = office ? office.runs : runs.length;
  return `${payEdit ? payEditForm() : `<div class="card">
    <div class="card-head"><h3>Work out a pay run</h3><div class="right small dim">2026 and 2027 CPP and EI rates</div></div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px">
      <div class="field"><span>Period starts</span><input id="pr-from" type="date" value="${today}"></div>
      <div class="field"><span>Period ends</span><input id="pr-to" type="date" value="${today}"></div>
      <div class="field"><span>Pay day</span><input id="pr-pay" type="date" value="${today}"></div>
      <div class="field"><span>Pay periods a year</span><input id="pr-periods" type="number" min="1" max="52" value="24"></div>
    </div>
    <div class="btn-row mt12">
      <button class="btn sm" type="button" data-action="pr-run">${icon("bolt")}Work out the pay</button>
      <span class="small dim">Nothing saves until you look at it.</span>
    </div>
  </div>`}
  ${payVoid ? payVoidCard() : ""}
  ${payRunPreview()}
  <div class="card mt16">
    <div class="card-head"><h3>Saved pay runs</h3><div class="right small dim">${liveCount} live${runCount !== liveCount ? ` \xB7 ${runCount - liveCount} void` : ""}</div></div>
    ${runs.length ? `<div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Period</th><th>Pay day</th><th class="r">People</th><th class="r">Gross</th><th class="r">CPP</th><th class="r">EI</th><th class="r">Net</th><th class="r">State</th><th></th></tr></thead>
      <tbody>${(payUi.runsAll ? runs : runs.slice(0, 40)).map(payRunRow).join("")}</tbody></table></div>
      ${runs.length > 40 ? `<div class="btn-row mt8"><button class="btn ghost sm" type="button" data-action="pr-runs-all">${icon("plus")}${payUi.runsAll ? "Show newest 40 runs" : `Show all ${runs.length} saved runs`}</button></div>` : ""}
      <div class="small dim mt8">Voiding keeps the run on file and takes it out of the T4s and the PD7A. A correction works the run out again with the hours put right.</div>` : '<div class="empty mt12"><b>No pay run saved yet</b>Work one out above, look it over, then save it.</div>'}
  </div>`;
};


var payByPerson = (pack) => {
  const map = new Map();
  for (const row of pack.register.rows) {
    const key = String(row.employeeId || row.name);
    const one = map.get(key) || { name: row.name, gross: 0, cpp: 0, cpp2: 0, ei: 0, federalTax: 0, albertaTax: 0, net: 0, pensionable: 0, insurable: 0 };
    one.gross += Number(row.gross) || 0;
    one.cpp += Number(row.cpp) || 0;
    one.cpp2 += Number(row.cpp2) || 0;
    one.ei += Number(row.ei) || 0;
    one.federalTax += Number(row.federalTax) || 0;
    one.albertaTax += Number(row.albertaTax) || 0;
    one.net += Number(row.net) || 0;
    one.pensionable += Number(row.pensionable) || 0;
    one.insurable += Number(row.insurable) || 0;
    map.set(key, one);
  }
  return [...map.values()].sort((a, b) => String(a.name).localeCompare(String(b.name)));
};

var payPackTab = () => {
  const thisYear = new Date().getFullYear();
  const years = [thisYear, thisYear - 1, thisYear - 2, thisYear - 3];
  const pack = payPack;
  const rows = pack ? pack.register.rows.slice(0, 300) : [];
  const people = pack ? payByPerson(pack) : [];
  const months = pack ? pack.months : [];
  const checks = pack ? pack.checks : [];
  const line = (row) => `<tr>
    <td class="small dim" data-label="Pay day">${esc(row.payDate)}</td>
    <td data-label="Person">${esc(row.name)}</td>
    <td class="r num" data-label="Hours">${row.payType === "hourly" ? (Number(row.hours) || 0).toFixed(1) : ""}</td>
    <td class="r num" data-label="Gross">${money(row.gross)}</td>
    <td class="r num" data-label="CPP">${payAmount(row.cpp)}</td>
    <td class="r num" data-label="CPP2">${payAmount(row.cpp2)}</td>
    <td class="r num" data-label="EI">${payAmount(row.ei)}</td>
    <td class="r num" data-label="Tax">${payAmount(round2(row.federalTax + row.albertaTax))}</td>
    <td class="r num" data-label="Net">${money(row.net)}</td>
  </tr>`;
  const person = (one) => `<tr>
    <td data-label="Person">${esc(one.name)}</td>
    <td class="r num" data-label="Gross">${money(one.gross)}</td>
    <td class="r num" data-label="CPP">${money(one.cpp)}</td>
    <td class="r num" data-label="CPP2">${payAmount(one.cpp2)}</td>
    <td class="r num" data-label="EI">${money(one.ei)}</td>
    <td class="r num" data-label="Tax">${money(round2(one.federalTax + one.albertaTax))}</td>
    <td class="r num" data-label="Net">${money(one.net)}</td>
    <td class="r num" data-label="Pensionable">${money(one.pensionable)}</td>
    <td class="r num" data-label="Insurable">${money(one.insurable)}</td>
  </tr>`;
  const month = (m) => `<tr${m.total ? "" : ' style="opacity:.55"'}>
    <td class="small" data-label="Month">${esc(m.month)}</td>
    <td class="r num" data-label="Runs">${m.runs}</td>
    <td class="r num" data-label="CPP">${money(m.cpp)}</td>
    <td class="r num" data-label="CPP2">${payAmount(m.cpp2)}</td>
    <td class="r num" data-label="EI">${money(m.ei)}</td>
    <td class="r num" data-label="Tax">${money(m.tax)}</td>
    <td class="r num" data-label="To remit"><b>${money(m.total)}</b></td>
    <td class="small dim" data-label="Due">${m.dueDate ? `due ${esc(m.dueDate)}` : ""}</td>
  </tr>`;
  const check = (c) => `<li class="small" style="padding:3px 0">${c.ok ? '<span class="pill ok">adds up</span>' : '<span class="pill warn">does not add up</span>'} ${esc(c.label)} <span class="dim">${money(c.expected)} / ${money(c.actual)}</span></li>`;
  return `<div class="card">
    <div class="card-head"><h3>Work out the year's pack</h3><div class="right small dim">Register, T4 summary and the PD7A for every month</div></div>
    <div class="btn-row">
      <div class="field" style="min-width:150px"><span>Tax year</span><select id="pr-pack-year">${years.map((y) => `<option value="${y}">${y}</option>`).join("")}</select></div>
      <button class="btn sm" type="button" data-action="pr-pack">${icon("doc")}Work out the pack</button>
      ${pack ? `<button class="btn ghost sm" type="button" data-action="pr-pack-print">${icon("print")}Print the pack</button>` : ""}
    </div>
    <div class="small dim mt8">The pack reads the saved pay runs and leaves out every voided one. Nothing is changed by working it out.</div>
  </div>
  ${pack ? `<div class="card mt16">
    <div class="card-head"><h3>Checks for ${pack.year}</h3><div class="right small dim">${pack.ok ? "Everything adds up" : "Something does not add up"}</div></div>
    <ul style="list-style:none;margin:0;padding:0">${checks.map(check).join("")}</ul>
    <div class="small dim mt8">${pack.register.runs} pay run${pack.register.runs === 1 ? "" : "s"} \xB7 ${pack.register.people} ${pack.register.people === 1 ? "person" : "people"} \xB7 ${pack.monthsWithPay} month${pack.monthsWithPay === 1 ? "" : "s"} with pay \xB7 ${money(pack.remitted)} to remit over the year.</div>
  </div>
  <div class="card mt16">
    <div class="card-head"><h3>The year's register</h3><div class="right small dim">${pack.register.rows.length} row${pack.register.rows.length === 1 ? "" : "s"}${pack.register.rows.length > 300 ? " \xB7 the first 300 here, the print has the rest" : ""}</div></div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Pay day</th><th>Person</th><th class="r">Hours</th><th class="r">Gross</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Tax</th><th class="r">Net</th></tr></thead>
      <tbody>${rows.map(line).join("")}</tbody></table></div>` : '<div class="empty mt12"><b>No pay runs in that year</b>Nothing has been paid in the year the pack was worked out for.</div>'}
  </div>
  ${people.length ? `<div class="card mt16">
    <div class="card-head"><h3>Each person, year to date</h3><div class="right small dim">${people.length} on the register</div></div>
    <div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Person</th><th class="r">Gross</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Tax</th><th class="r">Net</th><th class="r">Pensionable</th><th class="r">Insurable</th></tr></thead>
      <tbody>${people.map(person).join("")}</tbody></table></div>
  </div>` : ""}
  <div class="card mt16">
    <div class="card-head"><h3>T4 summary ${pack.year}</h3><div class="right small dim">${pack.t4.summary.slips} slip${pack.t4.summary.slips === 1 ? "" : "s"} \xB7 the T4 boxes these books fill</div></div>
    <div class="tbl-wrap"><table class="tbl compact">
      <tbody>
        ${[
          ["Box 14 \u2014 pay", money(pack.t4.summary.box14)],
          ["Box 16 \u2014 CPP", money(pack.t4.summary.box16)],
          ["Box 16A \u2014 CPP2", money(pack.t4.summary.box16A)],
          ["Box 18 \u2014 EI", money(pack.t4.summary.box18)],
          ["Box 22 \u2014 income tax", money(pack.t4.summary.box22)],
          ["Box 24 \u2014 insurable", money(pack.t4.summary.box24)],
          ["Box 26 \u2014 pensionable", money(pack.t4.summary.box26)],
          ["Box 26A \u2014 CPP2 pay", money(pack.t4.summary.box26A)],
          ["Employer CPP and CPP2", money(round2(pack.t4.summary.employerCpp + pack.t4.summary.employerCpp2))],
          ["Employer EI", money(pack.t4.summary.employerEi)]
        ].map(([label, value]) => `<tr><td>${label}</td><td class="r num">${value}</td></tr>`).join("")}
      </tbody></table></div>
  </div>
  <div class="card mt16">
    <div class="card-head"><h3>The PD7A month by month</h3><div class="right small dim">Both shares, with the 15th of the next month</div></div>
    <div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Month</th><th class="r">Runs</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Tax</th><th class="r">To remit</th><th></th></tr></thead>
      <tbody>${months.map(month).join("")}
        <tr class="tot"><td data-label=""><b>The year</b></td><td class="r num" data-label="Runs">${pack.register.runs}</td><td class="r num" data-label="CPP">${money(round2(months.reduce((t, m) => t + m.cpp, 0)))}</td><td class="r num" data-label="CPP2">${payAmount(round2(months.reduce((t, m) => t + m.cpp2, 0)))}</td><td class="r num" data-label="EI">${money(round2(months.reduce((t, m) => t + m.ei, 0)))}</td><td class="r num" data-label="Tax">${money(round2(months.reduce((t, m) => t + m.tax, 0)))}</td><td class="r num" data-label="To remit"><b>${money(pack.remitted)}</b></td><td data-label=""></td></tr>
      </tbody></table></div>
  </div>` : ""}`;
};


var payChecklistTab = () => {
  const thisYear = new Date().getFullYear();
  const years = [thisYear, thisYear - 1, thisYear - 2, thisYear - 3];
  const list = payChecklist;
  const ticked = list ? list.done : 0;
  const total = list ? list.total : 15;
  const percent = total ? Math.round((ticked / total) * 100) : 0;
  const row = (item) => `<label class="pay-tick">
    <input type="checkbox" data-action="pr-tick" data-pr-item="${esc(item.id)}" data-pr-year="${list.year}"${item.done ? " checked" : ""}>
    <span class="pay-tick-body">
      <span class="pay-tick-line"><b>${esc(item.label)}</b>${item.late ? ' <span class="pill warn">late</span>' : ""}${item.nothing ? ' <span class="pill">nothing to do</span>' : ""}</span>
      <span class="pay-tick-detail small dim">${esc(item.detail)}</span>
      ${item.dueDate ? `<span class="pay-tick-due tiny dim">due ${esc(item.dueDate)}</span>` : ""}
    </span>
  </label>`;
  const group = (id, title) => {
    const items = list ? list.items.filter((item) => item.group === id) : [];
    return `<div class="card mt16">
      <div class="card-head"><h3>${esc(title)}</h3><div class="right small dim">${items.filter((item) => item.done).length} of ${items.length} ticked</div></div>
      ${items.length ? items.map(row).join("") : '<div class="small dim">Work out the checklist first.</div>'}
    </div>`;
  };
  return `<div class="card">
    <div class="card-head"><h3>Year-end filing checklist</h3><div class="right small dim">The T4s, the T4 summary and every PD7A in one place</div></div>
    <div class="btn-row">
      <div class="field" style="min-width:150px"><span>Tax year</span><select id="pr-check-year">${years.map((y) => `<option value="${y}"${list && list.year === y ? " selected" : ""}>${y}</option>`).join("")}</select></div>
      <button class="btn sm" type="button" data-action="pr-checklist">${icon("check")}Work out the checklist</button>
    </div>
    <div class="small dim mt8">A tick is kept with the office's records on the server, so it is still ticked on any phone or laptop. Working the checklist out changes no pay and files nothing with the CRA.</div>
  </div>
  ${list ? `<div class="card mt16">
    <div class="card-head"><h3>${list.year} \u2014 ${list.done} of ${list.total} ticked</h3><div class="right small dim">${list.outstanding} left${list.late ? ` \xB7 ${list.late} late` : ""}</div></div>
    <div style="height:10px;background:#e8e8e8;border-radius:99px;overflow:hidden"><div style="height:100%;width:${percent}%;background:${list.late ? "#c2410c" : "#15803d"}"></div></div>
    <div class="small dim mt8">${list.paidMonths} month${list.paidMonths === 1 ? "" : "s"} with pay \xB7 T4s due ${esc(list.t4Due)} \xB7 first PD7A due ${esc(list.firstDue || "\u2014")} \xB7 T4s ${list.t4Done}/3 \xB7 PD7A ${list.pd7aDone}/12</div>
    ${list.allTicked ? '<div class="pill ok mt8">Every item is ticked. Keep the slips and the summaries with the year\'s records.</div>' : ''}
  </div>` : ""}
  ${group("t4", "T4 sl" + "ips and the T4 summary")}
  ${group("pd7a", "PD7A every month")}`;
};

var payPackPrint = () => {
  if (!payPack) return;
  const pack = payPack;
  const people = payByPerson(pack);
  const row = (one) => `<tr><td>${esc(one.name)}</td><td class="r">${money(one.gross)}</td><td class="r">${money(one.cpp)}</td><td class="r">${money(one.cpp2)}</td><td class="r">${money(one.ei)}</td><td class="r">${money(round2(one.federalTax + one.albertaTax))}</td><td class="r">${money(one.net)}</td><td class="r">${money(one.pensionable)}</td><td class="r">${money(one.insurable)}</td></tr>`;
  const month = (m) => `<tr><td>${esc(m.month)}</td><td class="r">${m.runs}</td><td class="r">${money(m.cpp)}</td><td class="r">${money(m.cpp2)}</td><td class="r">${money(m.ei)}</td><td class="r">${money(m.tax)}</td><td class="r">${money(m.total)}</td><td>${esc(m.dueDate)}</td></tr>`;
  const check = (c) => `<li>${c.ok ? "Adds up" : "DOES NOT ADD UP"}: ${esc(c.label)} (${money(c.expected)} / ${money(c.actual)})</li>`;
  payPrint(`Review pack ${pack.year}`, `<h1>Payroll review pack \u2014 ${pack.year}</h1>
    <div class="dim">${esc(pack.employer.name)}${pack.employer.businessNumber ? ` \xB7 BN ${esc(pack.employer.businessNumber)}` : ""}${pack.employer.programAccount ? ` \xB7 RP ${esc(pack.employer.programAccount)}` : ""}${pack.employer.albertaAccount ? ` \xB7 Alberta ${esc(pack.employer.albertaAccount)}` : ""}</div>
    <h2>What the pack checks</h2><ul>${pack.checks.map(check).join("")}</ul>
    <h2>Each person, year to date</h2>
    <table><thead><tr><th>Person</th><th class="r">Gross</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Tax</th><th class="r">Net</th><th class="r">Pensionable</th><th class="r">Insurable</th></tr></thead><tbody>${people.map(row).join("")}
      <tr class="tot"><td>Total</td><td class="r">${money(pack.register.totals.gross)}</td><td class="r">${money(pack.register.totals.cpp)}</td><td class="r">${money(pack.register.totals.cpp2)}</td><td class="r">${money(pack.register.totals.ei)}</td><td class="r">${money(round2(pack.register.totals.federalTax + pack.register.totals.albertaTax))}</td><td class="r">${money(pack.register.totals.net)}</td><td class="r">${money(pack.register.totals.pensionable)}</td><td class="r">${money(pack.register.totals.insurable)}</td></tr></tbody></table>
    <h2>T4 summary ${pack.year}</h2>
    <div class="box"><b>Box 14 pay</b>${money(pack.t4.summary.box14)}</div>
    <div class="box"><b>Box 16 CPP</b>${money(pack.t4.summary.box16)}</div>
    <div class="box"><b>Box 16A CPP2</b>${money(pack.t4.summary.box16A)}</div>
    <div class="box"><b>Box 18 EI</b>${money(pack.t4.summary.box18)}</div>
    <div class="box"><b>Box 22 tax</b>${money(pack.t4.summary.box22)}</div>
    <div class="box"><b>Box 24 insurable</b>${money(pack.t4.summary.box24)}</div>
    <div class="box"><b>Box 26 pensionable</b>${money(pack.t4.summary.box26)}</div>
    <div class="box"><b>Box 26A CPP2 pay</b>${money(pack.t4.summary.box26A)}</div>
    <div class="box"><b>Employer CPP and CPP2</b>${money(round2(pack.t4.summary.employerCpp + pack.t4.summary.employerCpp2))}</div>
    <div class="box"><b>Employer EI</b>${money(pack.t4.summary.employerEi)}</div>
    <div class="dim" style="margin-top:8px">${pack.t4.summary.slips} slip${pack.t4.summary.slips === 1 ? "" : "s"} \xB7 ${pack.monthsWithPay} month${pack.monthsWithPay === 1 ? "" : "s"} with pay \xB7 ${money(pack.remitted)} to remit over the year</div>
    <h2>The PD7A month by month</h2>
    <table><thead><tr><th>Month</th><th class="r">Runs</th><th class="r">CPP</th><th class="r">CPP2</th><th class="r">EI</th><th class="r">Tax</th><th class="r">To remit</th><th>Due</th></tr></thead><tbody>${pack.months.map(month).join("")}
      <tr class="tot"><td>The year</td><td class="r">${pack.register.runs}</td><td class="r">${money(round2(pack.months.reduce((t, m) => t + m.cpp, 0)))}</td><td class="r">${money(round2(pack.months.reduce((t, m) => t + m.cpp2, 0)))}</td><td class="r">${money(round2(pack.months.reduce((t, m) => t + m.ei, 0)))}</td><td class="r">${money(round2(pack.months.reduce((t, m) => t + m.tax, 0)))}</td><td class="r">${money(pack.remitted)}</td><td></td></tr></tbody></table>`);
};

var payT4Tab = () => {
  const years = [];
  const thisYear = new Date().getFullYear();
  for (let y = thisYear; y >= thisYear - 3; y -= 1) years.push(y);
  const slips = payT4?.slips || [];
  const slip = (row) => `<tr>
    <td data-label="Person">${esc(row.name)}</td>
    <td class="r num" data-label="14 Pay">${money(row.box14)}</td>
    <td class="r num" data-label="16 CPP">${money(row.box16)}</td>
    <td class="r num" data-label="16A CPP2">${payAmount(row.box16A)}</td>
    <td class="r num" data-label="18 EI">${money(row.box18)}</td>
    <td class="r num" data-label="22 Tax">${money(row.box22)}</td>
    <td class="r num" data-label="24 Insurable">${money(row.box24)}</td>
    <td class="r num" data-label="26 Pensionable">${money(row.box26)}</td>
    <td class="r num" data-label="26A CPP2 pay">${payAmount(row.box26A)}</td>
  </tr>`;
  return `<div class="card">
    <div class="card-head"><h3>Work out the year's T4s</h3><div class="right small dim">From the saved pay runs</div></div>
    <div class="btn-row">
      <div class="field" style="min-width:150px"><span>Tax year</span><select id="pr-year">${years.map((y) => `<option value="${y}">${y}</option>`).join("")}</select></div>
      <button class="btn sm" type="button" data-action="pr-t4">${icon("doc")}Work out the T4s</button>
      ${payT4 ? `<button class="btn ghost sm" type="button" data-action="pr-t4-print">${icon("print")}Print</button>` : ""}
    </div>
  </div>
  ${payT4 ? `<div class="card mt16">
    <div class="card-head"><h3>T4 slips for ${payT4.year}</h3><div class="right small dim">${slips.length} slip${slips.length === 1 ? "" : "s"}</div></div>
    ${slips.length ? `<div class="tbl-wrap"><table class="tbl compact stack">
      <thead><tr><th>Person</th><th class="r">14 Pay</th><th class="r">16 CPP</th><th class="r">16A CPP2</th><th class="r">18 EI</th><th class="r">22 Tax</th><th class="r">24 Insurable</th><th class="r">26 Pensionable</th><th class="r">26A CPP2 pay</th></tr></thead>
      <tbody>${slips.map(slip).join("")}
        <tr class="tot"><td data-label=""><b>Total</b></td><td class="r num" data-label="14 Pay"><b>${money(payT4.summary.box14)}</b></td><td class="r num" data-label="16 CPP">${money(payT4.summary.box16)}</td><td class="r num" data-label="16A CPP2">${payAmount(payT4.summary.box16A)}</td><td class="r num" data-label="18 EI">${money(payT4.summary.box18)}</td><td class="r num" data-label="22 Tax">${money(payT4.summary.box22)}</td><td class="r num" data-label="24 Insurable">${money(payT4.summary.box24)}</td><td class="r num" data-label="26 Pensionable">${money(payT4.summary.box26)}</td><td class="r num" data-label="26A CPP2 pay">${payAmount(payT4.summary.box26A)}</td></tr>
      </tbody></table></div>` : '<div class="empty mt12"><b>No pay runs in that year</b>A T4 needs at least one saved pay run.</div>'}
    <div class="small dim mt8">The T4 summary carries ${payT4.summary.slips} slip${payT4.summary.slips === 1 ? "" : "s"} and also the employer shares: ${money(payT4.summary.employerCpp)} CPP, ${money(payT4.summary.employerCpp2)} CPP2 and ${money(payT4.summary.employerEi)} EI.</div>
  </div>` : ""}`;
};

var payPd7aTab = () => {
  const month = payUi.month || todayISO().slice(0, 7);
  const rows = [
    ["CPP \u2014 employee and employer", payRemit?.cpp],
    ["CPP2 \u2014 employee and employer", payRemit?.cpp2],
    ["EI \u2014 employee and employer", payRemit?.ei],
    ["Income tax held back", payRemit?.tax]
  ];
  return `<div class="card">
    <div class="card-head"><h3>Work out a PD7A</h3><div class="right small dim">What the office sends the CRA each month</div></div>
    <div class="btn-row">
      <div class="field" style="min-width:170px"><span>Month</span><input id="pr-month" type="month" value="${esc(month)}"></div>
      <button class="btn sm" type="button" data-action="pr-pd7a">${icon("doc")}Work out the remittance</button>
      ${payRemit ? `<button class="btn ghost sm" type="button" data-action="pr-pd7a-print">${icon("print")}Print</button>` : ""}
    </div>
  </div>
  ${payRemit ? `<div class="card mt16">
    <div class="card-head"><h3>${esc(payRemit.month)} remittance</h3><div class="right small dim">Due ${esc(payRemit.dueDate)}</div></div>
    ${payRemit.total ? `<div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>What</th><th class="r">Amount</th></tr></thead>
      <tbody>${rows.map(([label, value]) => `<tr><td>${label}</td><td class="r num">${money(value || 0)}</td></tr>`).join("")}
        <tr class="tot"><td><b>Total to remit</b></td><td class="r num"><b>${money(payRemit.total)}</b></td></tr>
      </tbody></table></div>
      <div class="small dim mt8">${payRemit.runs} pay run${payRemit.runs === 1 ? "" : "s"} in the month \xB7 ${payRemit.people} pay line${payRemit.people === 1 ? "" : "s"}. ${payRemit.employer.programAccount ? `Program account ${esc(payRemit.employer.programAccount)}.` : "Add the program account on this page before you remit."}</div>` : `<div class="empty mt12"><b>Nothing to remit for ${esc(payRemit.month)}</b>No saved pay run falls in that month.</div>`}
  </div>` : ""}`;
};

var payrollPage = () => {
  const s2 = get();
  if (s2.role !== "admin") {
    return {
      title: "Payroll",
      eyebrow: "Office",
      html: `<div class="page-head"><div><h1>Payroll</h1><div class="lede">Payroll holds every wage, T4 and remittance, so it stays with the owner and administrators.</div></div></div>
        <div class="card mt16"><div class="small dim">${icon("lock")} Only an administrator can open payroll. Ask the owner to run this step.</div></div>`
    };
  }
  const employer = payEmployer();
  const tab = PAY_TABS.some((t) => t.id === payUi.tab) ? payUi.tab : "employees";
  const body = tab === "runs" ? payRunsTab() : tab === "t4" ? payT4Tab() : tab === "pd7a" ? payPd7aTab() : tab === "pack" ? payPackTab() : tab === "checklist" ? payChecklistTab() : payEmployeesTab();
  const account = [employer.programAccount ? `RP ${esc(employer.programAccount)}` : "", employer.albertaAccount ? `Alberta ${esc(employer.albertaAccount)}` : ""].filter(Boolean).join(" \xB7 ");
  return {
    title: "Payroll",
    eyebrow: "Office",
    html: `<div class="page-head">
      <div><h1>Payroll</h1><div class="lede">The people on the payroll, a pay run with the CPP and EI rates for the pay year, the year's T4s and the month's PD7A remittance. The figures are worked out by the office, so every phone reports the same numbers.</div></div>
      <div class="right"><span class="pill viking">${payOnPayroll()} on payroll</span> ${rowsMoreButton("payrollEmployees")}${rowsMoreButton("payrollRuns")}</div>
    </div>
    <div class="card">
      <div class="tabs">${PAY_TABS.map((t) => `<button class="tab${t.id === tab ? " active" : ""}" type="button" data-action="pr-tab" data-pr-tab="${t.id}">${esc(t.label)}</button>`).join("")}</div>
      <div class="small dim mt8">${account || "Add the CRA program account below so the T4s and the PD7A carry it."}</div>
      <div class="grid mt12" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px">
        <div class="field"><span>CRA program account</span><input id="pr-rp" value="${esc(employer.programAccount)}" placeholder="123456789RP0001"></div>
        <div class="field"><span>Alberta account</span><input id="pr-ab" value="${esc(employer.albertaAccount)}" placeholder="1234567"></div>
        <div class="field"><span>Business number</span><input id="pr-bn" value="${esc(employer.businessNumber)}" placeholder="123456789"></div>
        <div class="field"><span>Employer name</span><input id="pr-name" value="${esc(employer.name)}" placeholder="Tiger Striped Roofing"></div>
        <div class="field"><span>Employer address</span><input id="pr-addr" value="${esc(employer.address)}" placeholder="Calgary, AB"></div>
      </div>
      <div class="btn-row mt8"><button class="btn ghost xs" type="button" data-action="pr-employer-save">${icon("check")}Save the employer details</button></div>
    </div>
    ${body}`,
  };
};

var payrollT4Print = () => {
  if (!payT4) return;
  const employer = payT4.employer;
  const rows = payT4.slips.map((s) => `<tr><td>${esc(s.name)}</td><td class="r">${money(s.box14)}</td><td class="r">${money(s.box16)}</td><td class="r">${money(s.box16A)}</td><td class="r">${money(s.box18)}</td><td class="r">${money(s.box22)}</td><td class="r">${money(s.box24)}</td><td class="r">${money(s.box26)}</td><td class="r">${money(s.box26A)}</td></tr>`).join("");
  payPrint(`T4 summary ${payT4.year}`, `<h1>T4 summary \u2014 ${payT4.year}</h1>
    <div class="dim">${esc(employer.name)}${employer.businessNumber ? ` \xB7 BN ${esc(employer.businessNumber)}` : ""}${employer.programAccount ? ` \xB7 RP ${esc(employer.programAccount)}` : ""}</div>
    <table><thead><tr><th>Person</th><th class="r">14 Pay</th><th class="r">16 CPP</th><th class="r">16A CPP2</th><th class="r">18 EI</th><th class="r">22 Tax</th><th class="r">24 Insurable</th><th class="r">26 Pensionable</th><th class="r">26A CPP2 pay</th></tr></thead><tbody>${rows}
    <tr class="tot"><td>Total</td><td class="r">${money(payT4.summary.box14)}</td><td class="r">${money(payT4.summary.box16)}</td><td class="r">${money(payT4.summary.box16A)}</td><td class="r">${money(payT4.summary.box18)}</td><td class="r">${money(payT4.summary.box22)}</td><td class="r">${money(payT4.summary.box24)}</td><td class="r">${money(payT4.summary.box26)}</td><td class="r">${money(payT4.summary.box26A)}</td></tr></tbody></table>
    <h2>Employer shares</h2>
    <div class="box"><b>CPP</b>${money(payT4.summary.employerCpp)}</div>
    <div class="box"><b>CPP2</b>${money(payT4.summary.employerCpp2)}</div>
    <div class="box"><b>EI</b>${money(payT4.summary.employerEi)}</div>
    <div class="dim" style="margin-top:14px">Prepared from the saved pay runs. ${payT4.year} CPP and EI rates; federal and Alberta tax with the basic personal credit.</div>`);
};

var payrollPd7aPrint = () => {
  if (!payRemit) return;
  payPrint(`PD7A ${payRemit.month}`, `<h1>PD7A remittance \u2014 ${payRemit.month}</h1>
    <div class="dim">${esc(payRemit.employer.name)}${payRemit.employer.programAccount ? ` \xB7 RP ${esc(payRemit.employer.programAccount)}` : ""}${payRemit.employer.albertaAccount ? ` \xB7 Alberta ${esc(payRemit.employer.albertaAccount)}` : ""}</div>
    <div class="dim">Due ${esc(payRemit.dueDate)}</div>
    <table><thead><tr><th>What</th><th class="r">Amount</th></tr></thead><tbody>
      <tr><td>CPP \u2014 employee and employer</td><td class="r">${money(payRemit.cpp)}</td></tr>
      <tr><td>CPP2 \u2014 employee and employer</td><td class="r">${money(payRemit.cpp2)}</td></tr>
      <tr><td>EI \u2014 employee and employer</td><td class="r">${money(payRemit.ei)}</td></tr>
      <tr><td>Income tax held back</td><td class="r">${money(payRemit.tax)}</td></tr>
      <tr class="tot"><td>Total to remit</td><td class="r">${money(payRemit.total)}</td></tr>
    </tbody></table>
    <div class="dim">${payRemit.runs} pay run${payRemit.runs === 1 ? "" : "s"} in the month \xB7 ${payRemit.people} pay line${payRemit.people === 1 ? "" : "s"}. Income tax held back is remitted with the same PD7A.</div>`);
};

var handlers27 = {
  "pr-runs-all": () => {
    payUi.runsAll = !payUi.runsAll;
    render();
  },
  "pr-tab": (id, el) => {
    const tab = el?.getAttribute("data-pr-tab");
    if (!tab) return;
    payUi.tab = tab;
    render();
  },
  "pr-employee-edit": (id, el) => {
    payUi.editing = el?.getAttribute("data-pr-id") || "";
    render();
  },
  "pr-employee-save": (id, el) => {
    const value = (key) => document.getElementById(key)?.value?.trim() || "";
    const name = value("pe-name");
    const type = value("pe-type") === "salary" ? "salary" : "hourly";
    const rate = Number(value("pe-rate")) || 0;
    const salary = Number(value("pe-salary")) || 0;
    const hours = Number(value("pe-hours")) || 0;
    if (!name) return toast("Add a name", "The payroll needs a name for each person.", "warn");
    if (type === "hourly" && rate <= 0) return toast("Add an hourly rate", "An hourly person needs a rate above zero.", "warn");
    if (type === "salary" && salary <= 0) return toast("Add a salary", "A salaried person needs a salary above zero.", "warn");
    const s2 = get();
    s2.payroll = s2.payroll || { employees: [], runs: [], employer: {} };
    s2.payroll.employees = Array.isArray(s2.payroll.employees) ? s2.payroll.employees : [];
    if (s2.payroll.employees.length >= 2000 && !el?.getAttribute("data-pr-id")) return toast("Payroll is full", "Two thousand people is the limit on this page.", "warn");
    const editId = el?.getAttribute("data-pr-id") || "";
    const person = editId ? s2.payroll.employees.find((e) => e.id === editId) : null;
    const next = {
      id: person?.id || `EMP-${Date.now().toString(36).toUpperCase()}`,
      name: name.slice(0, 80),
      email: value("pe-email").toLowerCase().slice(0, 120),
      trade: value("pe-trade").slice(0, 40),
      payType: type,
      rate: type === "hourly" ? rate : 0,
      salary: type === "salary" ? salary : 0,
      hoursPerPeriod: Math.max(0, hours),
      startDate: value("pe-start"),
      cppExempt: Boolean(document.getElementById("pe-cppx")?.checked),
      eiExempt: Boolean(document.getElementById("pe-eix")?.checked),
      province: "AB",
      active: person ? person.active !== false : true
    };
    if (person) Object.assign(person, next);
    else s2.payroll.employees.push(next);
    payUi.editing = "";
    save();
    toast(person ? "Payroll saved" : "Added to the payroll", next.name, "ok");
    render();
  },
  "pr-employee-stop": (id, el) => {
    const person = payPerson(el?.getAttribute("data-pr-id") || "");
    if (!person) return;
    person.active = person.active === false;
    save();
    toast(person.active ? "Back on the payroll" : "Stopped", person.name, person.active ? "ok" : "warn");
    render();
  },
  "pr-employer-save": () => {
    const value = (key) => document.getElementById(key)?.value?.trim() || "";
    const s2 = get();
    s2.payroll = s2.payroll || { employees: [], runs: [], employer: {} };
    s2.payroll.employer = {
      name: value("pr-name").slice(0, 80),
      address: value("pr-addr").slice(0, 120),
      programAccount: value("pr-rp").slice(0, 20),
      albertaAccount: value("pr-ab").slice(0, 20),
      businessNumber: value("pr-bn").slice(0, 20)
    };
    save();
    toast("Employer details saved", "They go on the T4s and the PD7A.", "ok");
    render();
  },
  "pr-run": async () => {
    const value = (key) => document.getElementById(key)?.value || "";
    const from = value("pr-from");
    const to = value("pr-to");
    const payDate = value("pr-pay") || to;
    const periods = Number(value("pr-periods")) || 24;
    if (!from || !to || from > to) return toast("Check the pay period", "The period needs a start on or before its end.", "warn");
    const data = await payAsk({ action: "run", employees: payPeople(), runs: payRuns(), from, to, payDate, periods });
    if (data.error) return toast("Payroll did not run", data.error, "warn");
    if (!data.run?.lines?.length) return toast("Nobody to pay", "Add someone to the payroll, or check that they are on it.", "warn");
    payDraft = data.run;
    render();
  },
  "pr-run-cancel": () => {
    payDraft = null;
    render();
  },
  "pr-run-save": () => {
    if (!payDraft) return;
    const s2 = get();
    s2.payroll = s2.payroll || { employees: [], runs: [], employer: {} };
    s2.payroll.runs = Array.isArray(s2.payroll.runs) ? s2.payroll.runs : [];
    s2.payroll.runs.push(payDraft);
    if (s2.payroll.runs.length > 2000) s2.payroll.runs = s2.payroll.runs.slice(-2000);
    const saved = payDraft;
    payDraft = null;
    save();
    toast("Pay run saved", `${saved.lines.length} paid \xB7 ${money(saved.totals.net)} net`, "ok");
    render();
  },
  "pr-run-drop": (id, el) => {
    const s2 = get();
    const runId = el?.getAttribute("data-pr-id") || "";
    if (!s2.payroll || !Array.isArray(s2.payroll.runs)) return;
    s2.payroll.runs = s2.payroll.runs.filter((run) => run.id !== runId);
    save();
    toast("Pay run removed", "The T4s and the PD7A are worked out again next time.", "warn");
    render();
  },
  "pr-run-edit": (id, el) => {
    const run = payRuns().find((r) => r.id === el?.getAttribute("data-pr-id"));
    if (!run || run.voided) return;
    payEdit = run;
    payVoid = "";
    payUi.tab = "runs";
    render();
  },
  "pr-run-edit-cancel": () => {
    payEdit = null;
    render();
  },
  "pr-run-edit-save": async () => {
    if (!payEdit) return;
    const value = (key) => document.getElementById(key)?.value || "";
    const from = value("pr-edit-from");
    const to = value("pr-edit-to");
    const payDate = value("pr-edit-pay") || to;
    const periods = Number(value("pr-edit-periods")) || Number(payEdit.periods) || 24;
    if (!from || !to || from > to) return toast("Check the pay period", "The period needs a start on or before its end.", "warn");
    const hours = {};
    document.querySelectorAll("[data-pr-hours]").forEach((input) => {
      hours[input.getAttribute("data-pr-hours")] = Number(input.value) || 0;
    });
    const onlyIds = [];
    document.querySelectorAll("[data-pr-member]").forEach((input) => {
      if (input.checked) onlyIds.push(input.getAttribute("data-pr-member"));
    });
    if (!onlyIds.length) return toast("Put someone on the run", "A pay run needs at least one person on it.", "warn");
    const given = { ...payEdit, periodStart: from, periodEnd: to, payDate, periods };
    const data = await payAsk({ action: "rerun", run: given, employees: payPeople(), runs: payRuns(), hours, onlyIds });
    if (data.error) return toast("The correction did not run", data.error, "warn");
    const s2 = get();
    s2.payroll = s2.payroll || { employees: [], runs: [], employer: {} };
    s2.payroll.runs = Array.isArray(s2.payroll.runs) ? s2.payroll.runs : [];
    const at = s2.payroll.runs.findIndex((run) => run.id === payEdit.id);
    if (at >= 0) s2.payroll.runs[at] = data.run;
    else s2.payroll.runs.push(data.run);
    payEdit = null;
    save();
    toast("Pay run corrected", "The T4s and the PD7A now use the corrected run.", "ok");
    render();
  },
  "pr-run-void": (id, el) => {
    payVoid = el?.getAttribute("data-pr-id") || "";
    payEdit = null;
    payUi.tab = "runs";
    render();
  },
  "pr-run-void-cancel": () => {
    payVoid = "";
    render();
  },
  "pr-run-void-save": () => {
    const run = payRuns().find((r) => r.id === payVoid);
    if (!run) return;
    run.voided = true;
    run.voidedAt = new Date().toISOString();
    run.voidNote = (document.getElementById("pr-void-note")?.value || "").trim().slice(0, 120);
    payVoid = "";
    save();
    toast("Pay run voided", "It stays on file and comes out of the T4s and the PD7A.", "warn");
    render();
  },
  "pr-run-unvoid": (id, el) => {
    const run = payRuns().find((r) => r.id === el?.getAttribute("data-pr-id"));
    if (!run) return;
    run.voided = false;
    delete run.voidedAt;
    delete run.voidNote;
    save();
    toast("Pay run restored", "It counts again in the T4s and the PD7A.", "ok");
    render();
  },
  "pr-pack": async () => {
    const year = Number(document.getElementById("pr-pack-year")?.value) || new Date().getFullYear();
    const data = await payAsk({ action: "pack", year, employees: payPeople(), runs: payRuns(), employer: payEmployer() });
    if (data.error) return toast("The pack was not worked out", data.error, "warn");
    payPack = data;
    render();
  },
  "pr-pack-print": () => payPackPrint(),
  "pr-checklist": async () => {
    const year = Number(document.getElementById("pr-check-year")?.value) || new Date().getFullYear();
    const data = await payAsk({ action: "checklist", year, employees: payPeople(), runs: payRuns(), employer: payEmployer(), ticks: payTicks() });
    if (data.error) return toast("The checklist was not worked out", data.error, "warn");
    payChecklist = data;
    render();
  },
  "pr-tick": async (id, el) => {
    const year = String(el?.getAttribute("data-pr-year") || new Date().getFullYear());
    const item = el?.getAttribute("data-pr-item") || "";
    if (!item) return;
    const s2 = get();
    s2.payroll = s2.payroll || {};
    s2.payroll.ticks = s2.payroll.ticks && typeof s2.payroll.ticks === "object" ? s2.payroll.ticks : {};
    const yearTicks = s2.payroll.ticks[year] && typeof s2.payroll.ticks[year] === "object" ? s2.payroll.ticks[year] : {};
    if (el.checked) yearTicks[item] = true;
    else delete yearTicks[item];
    s2.payroll.ticks[year] = yearTicks;
    save();
    const data = await payAsk({ action: "checklist", year: Number(year), employees: payPeople(), runs: payRuns(), employer: payEmployer(), ticks: yearTicks });
    if (!data.error) payChecklist = data;
    render();
  },
  "pr-t4": async () => {
    const year = Number(document.getElementById("pr-year")?.value) || new Date().getFullYear();
    const data = await payAsk({ action: "t4", year, employees: payPeople(), runs: payRuns(), employer: payEmployer() });
    if (data.error) return toast("The T4s were not worked out", data.error, "warn");
    payT4 = { year: data.year, slips: data.slips || [], summary: data.summary || {}, employer: data.employer || payEmployer() };
    render();
  },
  "pr-t4-print": () => payrollT4Print(),
  "pr-pd7a": async () => {
    const month = document.getElementById("pr-month")?.value || todayISO().slice(0, 7);
    payUi.month = month;
    const data = await payAsk({ action: "pd7a", month, runs: payRuns(), employer: payEmployer() });
    if (data.error) return toast("The remittance was not worked out", data.error, "warn");
    payRemit = data;
    render();
  },
  "pr-pd7a-print": () => payrollPd7aPrint(),
};
