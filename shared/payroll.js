// Payroll for an Alberta office, 2026 and 2027 rates, written once for the browser, the
// local server and Cloudflare. A pay run works out each person's gross, CPP,
// CPP2, EI and income tax for the period; a T4 adds the year up; a PD7A adds a
// month's remittance. Nothing here reads or writes a file.

export const RATES = {
  2026: {
    year: 2026,
    cpp: { basicExemption: 3500, ympe: 74600, yampe: 85000, rate: 0.0595, additional: 0.04 },
    ei: { mie: 68900, rate: 0.0163, employerFactor: 1.4 },
    federal: {
      brackets: [[58523, 0.14], [117045, 0.205], [181440, 0.26], [258482, 0.29], [Infinity, 0.33]],
      creditRate: 0.14,
      basicPersonal: 16452,
    },
    alberta: {
      brackets: [[61200, 0.08], [154259, 0.1], [185111, 0.12], [246813, 0.13], [370220, 0.14], [Infinity, 0.15]],
      creditRate: 0.08,
      basicPersonal: 22769,
    },
  },
  /* 2027 figures: CRA CPP/CPP2 (YMPE $76,700, YAMPE $87,400, 5.75% + 4%),
     ESDC EI (MIE $70,800, 1.64%), CRA T4127 indexed federal and Alberta
     brackets and basic personal amounts. */
  2027: {
    year: 2027,
    cpp: { basicExemption: 3500, ympe: 76700, yampe: 87400, rate: 0.0575, additional: 0.04 },
    ei: { mie: 70800, rate: 0.0164, employerFactor: 1.4 },
    federal: {
      brackets: [[60044, 0.14], [120088, 0.205], [186157, 0.26], [265203, 0.29], [Infinity, 0.33]],
      creditRate: 0.14,
      basicPersonal: 16879,
    },
    alberta: {
      brackets: [[62424, 0.08], [157344, 0.1], [188813, 0.12], [251750, 0.13], [377625, 0.14], [Infinity, 0.15]],
      creditRate: 0.08,
      basicPersonal: 23225,
    },
  },
};

export const ratesFor = (year) => RATES[Number(year)] || null;

export const round2 = (value) => Math.round((Number(value) || 0) * 100 + Number.EPSILON) / 100;

/* A date written as YYYY-MM-DD is a calendar date in Alberta, not midnight UTC.
   Reading the year off it directly stops a January 1 run falling into the
   previous tax year on a device west of Greenwich. */
const localYear = (value) => {
  const text = String(value || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Number(text.slice(0, 4));
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getFullYear();
};
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const bracketTax = (income, brackets) => {
  let tax = 0;
  let floor = 0;
  for (const [ceiling, rate] of brackets) {
    if (income <= floor) break;
    tax += (Math.min(income, ceiling) - floor) * rate;
    floor = ceiling;
  }
  return tax;
};

/* Tax on a year of pay, less the basic personal credit. A person's own TD1
   amounts beyond the basic one are not here yet: the sheet says so. */
export const incomeTax = (annualTaxable, province, rates = RATES[2026]) => {
  const income = Math.max(0, Number(annualTaxable) || 0);
  const federal = Math.max(0, bracketTax(income, rates.federal.brackets) - rates.federal.basicPersonal * rates.federal.creditRate);
  const alberta = province === 'AB'
    ? Math.max(0, bracketTax(income, rates.alberta.brackets) - rates.alberta.basicPersonal * rates.alberta.creditRate)
    : 0;
  return { federal: round2(federal), alberta: round2(alberta) };
};

/* The year's limits are reached, not the period's: every pay run looks at what
   the person has already contributed this year, so the last period before the
   limit takes only the room that is left. */
export const cppOn = (periodPensionable, ytd, rates = RATES[2026].cpp) => {
  const before = Math.max(0, Number(ytd && ytd.pensionable) || 0);
  const after = before + Math.max(0, Number(periodPensionable) || 0);
  /* The ceilings are gross earnings, and the basic exemption is already taken
     off the pensionable pay, so the contributory ceiling is the YMPE less that
     exemption. CPP2 is only the room between the two ceilings. */
  const first = rates.ympe - rates.basicExemption;
  const second = rates.yampe - rates.basicExemption;
  const roomBase = Math.max(0, Math.min(after, first) - Math.min(before, first));
  const extraBefore = Math.max(0, Math.min(before, second) - Math.min(before, first));
  const extraAfter = Math.max(0, Math.min(after, second) - Math.min(after, first));
  const roomExtra = Math.max(0, extraAfter - extraBefore);
  const maxBase = (rates.ympe - rates.basicExemption) * rates.rate;
  const maxExtra = (rates.yampe - rates.ympe) * rates.additional;
  const baseLeft = Math.max(0, maxBase - (Number(ytd && ytd.cpp) || 0));
  const extraLeft = Math.max(0, maxExtra - (Number(ytd && ytd.cpp2) || 0));
  return {
    base: round2(Math.min(roomBase * rates.rate, baseLeft)),
    extra: round2(Math.min(roomExtra * rates.additional, extraLeft)),
    pensionableBase: round2(roomBase),
    pensionableExtra: round2(roomExtra),
  };
};

export const eiOn = (periodInsurable, ytd, rates = RATES[2026].ei) => {
  const before = Math.max(0, Number(ytd && ytd.insurable) || 0);
  const after = before + Math.max(0, Number(periodInsurable) || 0);
  const room = Math.max(0, Math.min(after, rates.mie) - Math.min(before, rates.mie));
  const maxPremium = rates.mie * rates.rate;
  const left = Math.max(0, maxPremium - (Number(ytd && ytd.ei) || 0));
  const premium = round2(Math.min(room * rates.rate, left));
  /* The employer's share is 1.4 times the employee's, and it stops at 1.4
     times the year's maximum premium, so rounding cannot push it over. */
  const maxEmployer = round2(maxPremium * rates.employerFactor);
  const employerLeft = Math.max(0, maxEmployer - (Number(ytd && ytd.employerEi) || 0));
  const employer = round2(Math.min(premium * rates.employerFactor, employerLeft));
  return { premium, employer, insurable: round2(room) };
};

const hoursFor = (employee, hours = {}) => {
  const given = hours && hours[employee.id] != null ? Number(hours[employee.id]) : Number(employee.hoursPerPeriod);
  return Number.isFinite(given) && given >= 0 ? given : 0;
};

const grossFor = (employee, periods, hours = {}) => {
  const payType = employee.payType === 'salary' ? 'salary' : 'hourly';
  if (payType === 'salary') return round2((Number(employee.salary) || 0) / Math.max(1, periods));
  return round2((Number(employee.rate) || 0) * hoursFor(employee, hours));
};

/* A voided run stays on file for the audit trail, but it is not a pay run any
   more: it never reaches a T4 or a PD7A. */
const liveRuns = (runs) => (Array.isArray(runs) ? runs : []).filter((run) => run && run.voided !== true);

const ytdFor = (runs, employeeId, year, skipRunId = '') => {
  const lines = liveRuns(runs)
    .filter((run) => (!skipRunId || run.id !== skipRunId) && localYear(run.periodEnd || run.payDate) === year)
    .flatMap((run) => (Array.isArray(run.lines) ? run.lines : []))
    .filter((line) => line && line.employeeId === employeeId);
  return lines.reduce((sum, line) => ({
    pensionable: sum.pensionable + (Number(line.pensionableBase) + Number(line.pensionableExtra) || 0),
    insurable: sum.insurable + (Number(line.insurableEarnings) || 0),
    cpp: sum.cpp + (Number(line.cpp) || 0),
    cpp2: sum.cpp2 + (Number(line.cpp2) || 0),
    ei: sum.ei + (Number(line.ei) || 0),
    employerEi: sum.employerEi + (Number(line.employerEi) || 0),
  }), { pensionable: 0, insurable: 0, cpp: 0, cpp2: 0, ei: 0, employerEi: 0 });
};

/* One pay run: every active person's gross, the year's CPP room, EI room and the
   tax on a year of that pay, less the basic credit. */
export function payRun({ employees, from, to, payDate, periods = 26, priorRuns = [], hours = {}, skipRunId = '', onlyIds = null }) {
  const year = localYear(to || from) || new Date().getFullYear();
  const rates = ratesFor(year);
  if (!rates) throw new Error(`No payroll rates are on file for ${year}. Choose a pay year with published rates.`);
  const perPeriods = Math.max(1, Number(periods) || 26);
  const lines = [];
  const only = Array.isArray(onlyIds) ? new Set(onlyIds.map(String)) : null;
  for (const employee of (Array.isArray(employees) ? employees : []).filter((e) => e && e.active !== false && e.name && (!only || only.has(String(e.id))))) {
    const gross = grossFor(employee, perPeriods, hours);
    if (gross <= 0) continue;
    const payType = employee.payType === 'salary' ? 'salary' : 'hourly';
    const ytd = ytdFor(priorRuns, employee.id, year, skipRunId);
    const exemption = employee.cppExempt ? 0 : rates.cpp.basicExemption / perPeriods;
    const pensionable = employee.cppExempt ? 0 : Math.max(0, gross - exemption);
    const cpp = cppOn(pensionable, ytd, rates.cpp);
    const ei = employee.eiExempt ? { premium: 0, employer: 0, insurable: 0 } : eiOn(gross, ytd, rates.ei);
    const annualGross = gross * perPeriods;
    const annualCpp = Math.min(cpp.base * perPeriods, rates.cpp.ympe * rates.cpp.rate);
    const annualEi = Math.min(ei.premium * perPeriods, rates.ei.mie * rates.ei.rate);
    const tax = incomeTax(Math.max(0, annualGross - annualCpp - annualEi), employee.province || 'AB', rates);
    const federalTax = round2(tax.federal / perPeriods);
    const albertaTax = round2(tax.alberta / perPeriods);
    const net = round2(gross - cpp.base - cpp.extra - ei.premium - federalTax - albertaTax);
    lines.push({
      employeeId: employee.id,
      name: employee.name,
      trade: employee.trade || '',
      payType,
      hours: payType === 'hourly' ? hoursFor(employee, hours) : 0,
      gross,
      pensionableBase: cpp.pensionableBase,
      pensionableExtra: cpp.pensionableExtra,
      cpp: cpp.base,
      cpp2: cpp.extra,
      insurableEarnings: ei.insurable,
      ei: ei.premium,
      employerCpp: cpp.base,
      employerCpp2: cpp.extra,
      employerEi: ei.employer,
      federalTax,
      albertaTax,
      net,
    });
  }
  const total = (key) => round2(lines.reduce((sum, line) => sum + (Number(line[key]) || 0), 0));
  return {
    id: `PAY-${String(payDate || to || '').replace(/[^0-9]/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    periodStart: String(from || ''),
    periodEnd: String(to || ''),
    payDate: String(payDate || to || ''),
    periods: perPeriods,
    year,
    lines,
    totals: {
      gross: total('gross'),
      cpp: total('cpp'),
      cpp2: total('cpp2'),
      ei: total('ei'),
      federalTax: total('federalTax'),
      albertaTax: total('albertaTax'),
      net: total('net'),
      employerCpp: total('employerCpp'),
      employerCpp2: total('employerCpp2'),
      employerEi: total('employerEi'),
    },
    /* Who this run paid, so a correction can add someone or take them off
       without paying anyone the office has never heard of. */
    employeeIds: lines.map((line) => line.employeeId),
    rates: { cpp: rates.cpp.rate, cppAdditional: rates.cpp.additional, ei: rates.ei.rate, ympe: rates.cpp.ympe, mie: rates.ei.mie },
  };
}

const yearLines = (runs, year) => liveRuns(runs)
  .filter((run) => Number(run.year || localYear(run.periodEnd)) === Number(year))
  .flatMap((run) => (Array.isArray(run.lines) ? run.lines : []))
  .filter((line) => line && line.name);

/* A T4 per person for the year, with the office totals that go on the T4
   summary. Box 14 pay, 16 CPP, 16A CPP2, 18 EI, 22 income tax, 24 insurable,
   26 pensionable and 26A the additional pensionable. */
export function t4s({ year, employees = [], runs = [], employer = {} }) {
  const byId = new Map();
  for (const line of yearLines(runs, year)) {
    const row = byId.get(line.employeeId) || {
      employeeId: line.employeeId, name: line.name, box14: 0, box16: 0, box16A: 0, box18: 0,
      box22: 0, box24: 0, box26: 0, box26A: 0, employerCpp: 0, employerCpp2: 0, employerEi: 0,
    };
    row.name = line.name || row.name;
    row.box14 += Number(line.gross) || 0;
    row.box16 += Number(line.cpp) || 0;
    row.box16A += Number(line.cpp2) || 0;
    row.box18 += Number(line.ei) || 0;
    row.box22 += (Number(line.federalTax) || 0) + (Number(line.albertaTax) || 0);
    row.box24 += Number(line.insurableEarnings) || 0;
    row.box26 += Number(line.pensionableBase) || 0;
    row.box26A += Number(line.pensionableExtra) || 0;
    row.employerCpp += Number(line.employerCpp) || 0;
    row.employerCpp2 += Number(line.employerCpp2) || 0;
    row.employerEi += Number(line.employerEi) || 0;
    byId.set(line.employeeId, row);
  }
  const people = new Set((Array.isArray(employees) ? employees : []).map((e) => e && e.id).filter(Boolean));
  const slips = [...byId.values()].map((row) => {
    const out = {};
    for (const [key, value] of Object.entries(row)) out[key] = typeof value === 'number' ? round2(value) : value;
    return out;
  }).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const sum = (key) => round2(slips.reduce((total, slip) => total + (Number(slip[key]) || 0), 0));
  return {
    year: Number(year),
    slips,
    summary: {
      slips: slips.length,
      peopleOnFile: people.size,
      box14: sum('box14'),
      box16: sum('box16'),
      box16A: sum('box16A'),
      box18: sum('box18'),
      box22: sum('box22'),
      box24: sum('box24'),
      box26: sum('box26'),
      box26A: sum('box26A'),
      employerCpp: sum('employerCpp'),
      employerCpp2: sum('employerCpp2'),
      employerEi: sum('employerEi'),
    },
    employer: {
      name: String(employer.name || ''),
      address: String(employer.address || ''),
      programAccount: String(employer.programAccount || ''),
      albertaAccount: String(employer.albertaAccount || ''),
      businessNumber: String(employer.businessNumber || ''),
    },
  };
}

export const remitDue = (month) => {
  const start = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return '';
  const due = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 15));
  return due.toISOString().slice(0, 10);
};

/* The PD7A for one month: the employee and employer CPP and EI, and the income
   tax held back, with the date the remittance is due. */
export function pd7a({ month, runs = [], employer = {} }) {
  const period = String(month || '').slice(0, 7);
  const lines = liveRuns(runs)
    .filter((run) => String(run.year ? `${run.year}-${String(run.periodEnd || '').slice(5, 7)}` : run.periodEnd || '').slice(0, 7) === period)
    .flatMap((run) => (Array.isArray(run.lines) ? run.lines : []))
    .filter((line) => line && line.name);
  const sum = (key) => round2(lines.reduce((total, line) => total + (Number(line[key]) || 0), 0));
  const employeeCpp = sum('cpp');
  const employeeCpp2 = sum('cpp2');
  const employeeEi = sum('ei');
  const employerCpp = sum('employerCpp');
  const employerCpp2 = sum('employerCpp2');
  const employerEi = sum('employerEi');
  const tax = round2(sum('federalTax') + sum('albertaTax'));
  return {
    month: period,
    dueDate: remitDue(period),
    runs: liveRuns(runs).filter((run) => String(run.periodEnd || '').slice(0, 7) === period).length,
    people: lines.length,
    cpp: round2(employeeCpp + employerCpp),
    cpp2: round2(employeeCpp2 + employerCpp2),
    ei: round2(employeeEi + employerEi),
    tax,
    total: round2(employeeCpp + employeeCpp2 + employeeEi + employerCpp + employerCpp2 + employerEi + tax),
    employer: {
      name: String(employer.name || ''),
      programAccount: String(employer.programAccount || ''),
      albertaAccount: String(employer.albertaAccount || ''),
      businessNumber: String(employer.businessNumber || ''),
    },
  };
}

/* A correction to a saved run: the same pay period, worked out again with the
   hours that were put right, keeping one copy of what it was before. */
export function rerun({ run, employees = [], priorRuns = [], hours = {}, onlyIds = null }) {
  if (!run || !run.id) return null;
  const next = payRun({
    employees,
    from: run.periodStart,
    to: run.periodEnd,
    payDate: run.payDate,
    periods: run.periods,
    priorRuns: (Array.isArray(priorRuns) ? priorRuns : []).filter((other) => other && other.id !== run.id),
    hours,
    skipRunId: run.id,
    onlyIds,
  });
  next.id = run.id;
  next.createdAt = run.createdAt || '';
  next.edited = (Number(run.edited) || 0) + 1;
  next.editedAt = new Date().toISOString();
  next.employeeIds = next.lines.map((line) => line.employeeId);
  next.previous = {
    lines: Array.isArray(run.lines) ? run.lines : [],
    totals: run.totals || {},
    periodStart: run.periodStart,
    periodEnd: run.periodEnd,
    payDate: run.payDate,
    periods: run.periods,
  };
  return next;
}

/* The year's payroll register: one row per person per pay run, with the same
   boxes the T4 and the PD7A are built from. A voided run is not in it. */
export function register({ year, runs = [] }) {
  const rows = [];
  for (const run of liveRuns(runs)) {
    if (Number(run.year || localYear(run.periodEnd)) !== Number(year)) continue;
    for (const line of Array.isArray(run.lines) ? run.lines : []) {
      if (!line || !line.name) continue;
      rows.push({
        runId: run.id,
        periodStart: run.periodStart,
        periodEnd: run.periodEnd,
        payDate: run.payDate,
        employeeId: line.employeeId,
        name: line.name,
        payType: line.payType || 'salary',
        hours: Number(line.hours) || 0,
        gross: Number(line.gross) || 0,
        cpp: Number(line.cpp) || 0,
        cpp2: Number(line.cpp2) || 0,
        ei: Number(line.ei) || 0,
        insurable: Number(line.insurableEarnings) || 0,
        pensionable: (Number(line.pensionableBase) || 0) + (Number(line.pensionableExtra) || 0),
        federalTax: Number(line.federalTax) || 0,
        albertaTax: Number(line.albertaTax) || 0,
        net: Number(line.net) || 0,
        employerCpp: Number(line.employerCpp) || 0,
        employerCpp2: Number(line.employerCpp2) || 0,
        employerEi: Number(line.employerEi) || 0,
      });
    }
  }
  rows.sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.periodStart).localeCompare(String(b.periodStart)));
  const sum = (key) => round2(rows.reduce((total, row) => total + (Number(row[key]) || 0), 0));
  const people = new Set(rows.map((row) => row.employeeId));
  return {
    year: Number(year),
    rows,
    people: people.size,
    runs: new Set(rows.map((row) => row.runId)).size,
    totals: {
      gross: sum('gross'), cpp: sum('cpp'), cpp2: sum('cpp2'), ei: sum('ei'),
      insurable: sum('insurable'), pensionable: sum('pensionable'),
      federalTax: sum('federalTax'), albertaTax: sum('albertaTax'), net: sum('net'),
      employerCpp: sum('employerCpp'), employerCpp2: sum('employerCpp2'), employerEi: sum('employerEi'),
    },
  };
}

/* What an accountant asks for at the year end: the year's register, the T4
   summary, and the PD7A for every month, with the figures checked against
   each other so a total that does not add up is named, not printed quietly. */
export function reviewPack({ year, employees = [], runs = [], employer = {} }) {
  const yearRuns = liveRuns(runs).filter((run) => Number(run.year || localYear(run.periodEnd)) === Number(year));
  const book = register({ year, runs });
  const slips = t4s({ year, employees, runs, employer });
  const months = [];
  for (let month = 1; month <= 12; month += 1) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    months.push(pd7a({ month: key, runs: yearRuns, employer }));
  }
  const monthTotal = (key) => round2(months.reduce((total, month) => total + (Number(month[key]) || 0), 0));
  const checks = [
    { id: 'register-pay', label: 'The register pay adds up to box 14', expected: slips.summary.box14, actual: book.totals.gross },
    { id: 'register-cpp', label: 'The register CPP adds up to box 16', expected: slips.summary.box16, actual: book.totals.cpp },
    { id: 'register-ei', label: 'The register EI adds up to box 18', expected: slips.summary.box18, actual: book.totals.ei },
    {
      id: 'months-remit',
      label: 'The twelve months add up to the year of CPP, EI and tax',
      expected: round2(book.totals.cpp + book.totals.employerCpp + book.totals.cpp2 + book.totals.employerCpp2 + book.totals.ei + book.totals.employerEi + book.totals.federalTax + book.totals.albertaTax),
      actual: round2(monthTotal('total')),
    },
  ].map((check) => ({ ...check, ok: Math.abs(check.expected - check.actual) < 0.05 }));
  return {
    year: Number(year),
    register: book,
    t4: slips,
    months,
    monthsWithPay: months.filter((month) => month.total > 0).length,
    remitted: round2(monthTotal('total')),
    employer: slips.employer,
    checks,
    ok: checks.every((check) => check.ok),
  };
}

/* One place for the year end: the T4s, the T4 summary and every PD7A, each
   ticked off once it is filed. The due dates come from the same rules as the
   slips and the remittance, so nothing is copied by hand. */
const checklistMoney = (value) => `$${(Number(value) || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function filingChecklist({ year, employees = [], runs = [], employer = {}, ticks = {}, today = localToday() }) {
  const pack = reviewPack({ year, employees, runs, employer });
  const summary = pack.t4.summary;
  const paidMonths = pack.months.filter((month) => month.runs > 0);
  /* CRA: T4 slips are due the last day of February after the tax year. When
     that day falls on a weekend or holiday, the due date moves to the next
     business day (2027-02-28 is a Sunday, so 2026 slips are due 2027-03-01). */
  const t4Due = (() => {
    const next = Number(year) + 1;
    const last = new Date(Date.UTC(next, 2, 0)).getUTCDate();
    const due = new Date(Date.UTC(next, 1, last));
    if (due.getUTCDay() === 6) due.setUTCDate(due.getUTCDate() + 2);
    else if (due.getUTCDay() === 0) due.setUTCDate(due.getUTCDate() + 1);
    return due.toISOString().slice(0, 10);
  })();
  const items = [
    {
      id: 't4-slips',
      group: 't4',
      label: 'T4 slips',
      detail: `${summary.slips} slip${summary.slips === 1 ? '' : 's'} for ${pack.register.people} ${pack.register.people === 1 ? 'person' : 'people'}, ${checklistMoney(summary.box14)} in box 14 pay`,
      dueDate: t4Due,
    },
    {
      id: 't4-summary',
      group: 't4',
      label: 'T4 summary',
      detail: `Box 14 ${checklistMoney(summary.box14)}, box 16 ${checklistMoney(summary.box16)}, box 18 ${checklistMoney(summary.box18)}, box 22 ${checklistMoney(summary.box22)}`,
      dueDate: t4Due,
    },
    {
      id: 't4-account',
      group: 't4',
      label: 'CRA program account on the slips',
      detail: employer.programAccount ? `${employer.programAccount}${employer.businessNumber ? `, BN ${employer.businessNumber}` : ''}` : 'Not set. The T4s and the PD7A need it.',
      dueDate: t4Due,
    },
  ];
  for (const month of pack.months) {
    items.push({
      id: `pd7a-${month.month}`,
      group: 'pd7a',
      label: `PD7A for ${month.month}`,
      detail: month.runs ? `${checklistMoney(month.total)} to remit for ${month.runs} run${month.runs === 1 ? '' : 's'}` : 'No pay in the month, nothing to remit',
      dueDate: month.dueDate,
      nothing: month.runs === 0,
    });
  }
  const doneFor = (item) => Boolean(ticks && ticks[item.id]);
  const listed = items.map((item) => {
    const done = doneFor(item);
    return { ...item, done, late: Boolean(item.dueDate && !done && !item.nothing && item.dueDate < today) };
  });
  const done = listed.filter((item) => item.done).length;
  const late = listed.filter((item) => item.late).length;
  return {
    year: Number(year),
    items: listed,
    total: listed.length,
    done,
    outstanding: listed.length - done,
    late,
    paidMonths: paidMonths.length,
    t4Due,
    firstDue: pack.months[0] ? pack.months[0].dueDate : '',
    allTicked: listed.length > 0 && done === listed.length,
    t4Done: listed.filter((item) => item.group === 't4' && item.done).length,
    pd7aDone: listed.filter((item) => item.group === 'pd7a' && item.done).length,
  };
}
