// Payroll maths against the 2026 CRA figures, worked out by hand in each
// assertion below, and the T4 and PD7A boxes built from real pay runs.
import assert from 'node:assert/strict';
import {RATES, payRun, rerun, t4s, pd7a, cppOn, eiOn, remitDue, register, reviewPack , filingChecklist } from '../shared/payroll.js';

const rates = RATES[2026];
const person = (over = {}) => ({ id: 'E1', name: 'Dana Whitfield', payType: 'salary', salary: 72000, active: true, province: 'AB', ...over });
const half = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/* The published 2026 maximums, worked out from the ceilings and rates. */
assert.equal(half((rates.cpp.ympe - rates.cpp.basicExemption) * rates.cpp.rate), 4230.45, 'The CPP maximum is not $4,230.45.');
assert.equal(half(rates.ei.mie * rates.ei.rate), 1123.07, 'The EI maximum is not $1,123.07.');
assert.equal(half(rates.ei.mie * rates.ei.rate * rates.ei.employerFactor), 1572.3, 'The employer EI maximum is not $1,572.30.');
assert.equal(rates.cpp.ympe, 74600);
assert.equal(rates.cpp.basicExemption, 3500);
assert.equal(rates.cpp.rate, 0.0595);
assert.equal(rates.ei.mie, 68900);
assert.equal(rates.ei.rate, 0.0163);
console.log('2026 CPP and EI maximums match CRA');

const employees = [person()];
let runs = [];
for (let i = 0; i < 24; i += 1) {
  runs.push(payRun({ employees, from: '2026-01-01', to: '2026-12-31', payDate: '2026-12-31', periods: 24, priorRuns: runs }));
}
const first = runs[0].lines[0];

/* $72,000 a year, paid twice a month: $3,000 a period.
   Pensionable = 3,000 - 3,500/24 = 2,854.17; CPP = 2,854.17 x 5.95% = 169.82.
   EI = 3,000 x 1.63% = 48.90.
   A year of that pay: CPP 4,075.68, EI at the maximum 1,123.07, so taxable
   66,801.25. Federal: 58,523 x 14% + 8,278.25 x 20.5% = 9,890.26, less the
   basic credit 16,452 x 14% = 2,303.28, is 7,586.98 a year, 316.12 a period.
   Alberta: 61,200 x 8% + 5,601.25 x 10% = 5,456.13, less 22,769 x 8% =
   1,821.52, is 3,634.61 a year, 151.44 a period. */
assert.equal(first.gross, 3000);
assert.equal(first.cpp, 169.82, `CPP is ${first.cpp}.`);
assert.equal(first.cpp2, 0, `CPP2 is ${first.cpp2}.`);
assert.equal(first.ei, 48.9, `EI is ${first.ei}.`);
assert.equal(first.federalTax, 316.12, `Federal tax is ${first.federalTax}.`);
assert.equal(first.albertaTax, 151.44, `Alberta tax is ${first.albertaTax}.`);
assert.equal(first.net, 2313.72, `Net pay is ${first.net}.`);
assert.equal(first.employerEi, 68.46, `Employer EI is ${first.employerEi}.`);
console.log('one pay period at $72,000 a year works out to the cent');

const t4 = t4s({ year: 2026, employees, runs });
const slip = t4.slips[0];
assert.equal(slip.box14, 72000, `Box 14 is ${slip.box14}.`);
assert.equal(slip.box16, 4075.68, `Box 16 is ${slip.box16}.`);
assert.equal(slip.box16A, 0, `Box 16A is ${slip.box16A}.`);
assert.equal(slip.box18, 1123.07, `Box 18 is ${slip.box18}, not the year's maximum.`);
assert.equal(slip.box24, 68900, `Box 24 is ${slip.box24}, not the year's maximum.`);
assert.equal(slip.box26, 68500.08, `Box 26 is ${slip.box26}.`);
assert.equal(slip.box26A, 0, `Box 26A is ${slip.box26A}.`);
assert.equal(t4.summary.slips, 1);
assert.equal(t4.summary.box16, slip.box16);
console.log('the T4 year adds the pay runs up and stops EI at the maximum');

/* $100,000 a year reaches both CPP ceilings: $4,230.45 of base and $416.00 of
   the second part, on $71,100 and $10,400 of pensionable pay. */
const high = [person({ salary: 100000 })];
let highRuns = [];
for (let i = 0; i < 24; i += 1) {
  highRuns.push(payRun({ employees: high, from: '2026-01-01', to: '2026-12-31', payDate: '2026-12-31', periods: 24, priorRuns: highRuns }));
}
const highT4 = t4s({ year: 2026, employees: high, runs: highRuns }).slips[0];
assert.equal(highT4.box16, 4230.45, `Box 16 is ${highT4.box16}, not the CPP maximum.`);
assert.ok(Math.abs(highT4.box16A - 416) < 0.02, `Box 16A is ${highT4.box16A}, not $416.00.`);
assert.equal(highT4.box18, 1123.07, `Box 18 is ${highT4.box18}.`);
assert.equal(highT4.employerEi, 1572.3, `Employer EI is ${highT4.employerEi}, not $1,572.30.`);
assert.equal(highT4.box26, 71100, `Box 26 is ${highT4.box26}.`);
assert.equal(highT4.box26A, 10400, `Box 26A is ${highT4.box26A}.`);
console.log('a high earner stops at both CPP ceilings');

/* A person marked CPP exempt pays none, and no EI on a person marked exempt. */
const exempt = cppOn(3000, { pensionable: 0, cpp: 0, cpp2: 0 });
assert.ok(exempt.base > 0);
const none = eiOn(3000, { insurable: 0, ei: 0, employerEi: 0 });
assert.equal(none.premium, 48.9);
const off = payRun({ employees: [person({ cppExempt: true, eiExempt: true })], from: '2026-01-01', to: '2026-01-31', payDate: '2026-01-31', periods: 24 });
assert.equal(off.lines[0].cpp, 0, 'An exempt person was charged CPP.');
assert.equal(off.lines[0].ei, 0, 'An exempt person was charged EI.');
const stopped = payRun({ employees: [person({ active: false })], from: '2026-01-01', to: '2026-01-31', payDate: '2026-01-31', periods: 24 });
assert.equal(stopped.lines.length, 0, 'A stopped person was paid.');
console.log('exempt and stopped people are left alone');

/* The PD7A for one month: the employee and employer CPP and EI, plus the
   income tax held back, due on the 15th of the next month. */
const jan = payRun({ employees, from: '2026-01-01', to: '2026-01-31', payDate: '2026-01-31', periods: 24, priorRuns: [] });
const remit = pd7a({ month: '2026-01', runs: [jan], employer: { name: 'Tiger Striped', programAccount: '123456789RP0001' } });
assert.equal(remit.month, '2026-01');
assert.equal(remit.dueDate, '2026-02-15');
assert.equal(remit.cpp, half(jan.lines[0].cpp * 2), 'The CPP remittance is not both shares.');
assert.equal(remit.ei, half(jan.lines[0].ei + jan.lines[0].employerEi), 'The EI remittance is not both shares.');
assert.equal(remit.tax, half(jan.lines[0].federalTax + jan.lines[0].albertaTax));
assert.equal(remit.total, half(remit.cpp + remit.cpp2 + remit.ei + remit.tax));
assert.equal(remit.employer.programAccount, '123456789RP0001');
assert.equal(remitDue('2026-12'), '2027-01-15');
assert.equal(pd7a({ month: '2026-05', runs: [] }).total, 0);
console.log('the PD7A adds both shares and falls due on the 15th');

/* Two people, one hourly: 40 hours at $38 is $1,520 a period. */
const crew = payRun({
  employees: [person(), person({ id: 'E2', name: 'Lee Fontaine', payType: 'hourly', rate: 38, hoursPerPeriod: 40 })],
  from: '2026-02-01', to: '2026-02-15', payDate: '2026-02-20', periods: 24,
});
assert.equal(crew.lines.length, 2);
assert.equal(crew.lines.find((line) => line.employeeId === 'E2').gross, 1520);
assert.equal(crew.totals.gross, 4520);
assert.equal(crew.totals.net, half(crew.lines[0].net + crew.lines[1].net));
console.log('an hourly and a salaried person are paid in the same run');


/* A voided run stays on file but leaves the T4 and the PD7A alone. */
const voided = { ...runs[0], id: 'PAY-VOID', voided: true, voidNote: 'Paid twice by mistake' };
const withVoid = t4s({ year: 2026, employees, runs: [...runs, voided] });
assert.equal(withVoid.summary.box14, t4.summary.box14, 'A voided run reached the T4.');
const onlyVoid = t4s({ year: 2026, employees, runs: [voided] });
assert.equal(onlyVoid.slips.length, 0, 'A voided run made a T4 slip.');
const voidRemit = pd7a({ month: '2026-01', runs: [voided], employer: {} });
assert.equal(voidRemit.total, 0, 'A voided run reached the PD7A.');
console.log('a voided run stays on file and leaves the T4 and PD7A alone');

/* Correcting the hours works the same run out again and keeps one copy. */
const hourly = [{ id: 'E3', name: 'Lee Fontaine', payType: 'hourly', rate: 38, hoursPerPeriod: 40, active: true, province: 'AB' }];
const worked = payRun({ employees: hourly, from: '2026-11-01', to: '2026-11-15', payDate: '2026-11-20', periods: 24 });
assert.equal(worked.lines[0].gross, 1520, 'A 40 hour period is not $1,520.');
const corrected = rerun({ run: worked, employees: hourly, priorRuns: [worked], hours: { E3: 45 } });
assert.equal(corrected.id, worked.id, 'A correction made a second run.');
assert.equal(corrected.lines[0].gross, 1710, `A 45 hour period is ${corrected.lines[0].gross}, not $1,710.`);
assert.equal(corrected.lines[0].hours, 45, 'The corrected hours are not kept on the run.');
assert.equal(corrected.edited, 1, 'The correction is not marked on the run.');
assert.equal(corrected.previous.totals.gross, 1520, 'The copy before the correction is not kept.');
assert.ok(corrected.lines[0].cpp > worked.lines[0].cpp, 'The correction did not raise the CPP.');
console.log('a saved run is corrected in place with one copy of what it was');


/* Adding or dropping a person on a saved run, without paying the others again. */
const two = [person(), { id: 'E4', name: 'Sam Ortiz', payType: 'salary', salary: 48000, active: true, province: 'AB' }];
const both = payRun({ employees: two, from: '2026-12-01', to: '2026-12-15', payDate: '2026-12-20', periods: 24 });
assert.deepEqual(both.employeeIds.slice().sort(), ['E1', 'E4'], 'The run does not keep who it paid.');
assert.equal(both.totals.gross, 5000, 'Two people are not $5,000 a period.');
const onlyOne = rerun({ run: both, employees: two, priorRuns: [both], onlyIds: ['E1'] });
assert.equal(onlyOne.lines.length, 1, 'Dropping a person did not take them off the run.');
assert.equal(onlyOne.lines[0].employeeId, 'E1');
assert.equal(onlyOne.totals.gross, 3000, 'The dropped run still pays the second person.');
const onlyOther = rerun({ run: both, employees: two, priorRuns: [both], onlyIds: ['E4'] });
assert.equal(onlyOther.lines.length, 1);
assert.equal(onlyOther.totals.gross, 2000, 'The other person alone is not $2,000.');
const putBack = rerun({ run: onlyOne, employees: two, priorRuns: [onlyOne], onlyIds: ['E1', 'E4'] });
assert.equal(putBack.lines.length, 2, 'Adding a person back did not pay them.');
assert.equal(putBack.totals.gross, 5000, 'The run with both people is not $5,000.');
assert.equal(putBack.edited, 2, 'The second correction is not marked.');
console.log('a person is added to or dropped from a saved run');


/* The year's register, the T4 summary and the PD7A month by month. */
const iso = (d) => d.toISOString().slice(0, 10);
const yearRuns = [];
for (let m = 1; m <= 12; m += 1) {
  for (const second of [0, 1]) {
    yearRuns.push(payRun({
      employees: [person()],
      from: iso(new Date(2026, m - 1, second ? 16 : 1)),
      to: iso(new Date(2026, m - 1, second ? 31 : 15)),
      payDate: iso(new Date(2026, m - 1, second ? 5 : 20)),
      periods: 24,
    }));
  }
}
const book = register({ year: 2026, runs: yearRuns });
assert.equal(book.rows.length, 24, 'The register does not have a row per run.');
assert.equal(book.runs, 24);
assert.equal(book.people, 1);
assert.equal(book.totals.gross, 72000, 'The register pay is not $72,000.');
assert.equal(book.totals.cpp, 4075.68, 'The register CPP is not $4,075.68.');
const pack = reviewPack({ year: 2026, employees: [person()], runs: yearRuns, employer: { name: 'Tiger Striped', businessNumber: '123456789' } });
assert.equal(pack.months.length, 12, 'The pack does not have a PD7A for every month.');
assert.equal(pack.monthsWithPay, 12, 'The pack does not count the months with pay.');
assert.equal(pack.months[0].runs, 2, 'January does not have two runs.');
assert.equal(pack.t4.summary.box14, 72000, 'The T4 summary is not box 14 pay.');
assert.equal(pack.t4.summary.slips, 1, 'The T4 summary is not one slip.');
assert.equal(pack.remitted, half(pack.months.reduce((total, month) => total + month.total, 0)), 'The months do not add up to the year.');
assert.ok(pack.remitted > 0, 'The year has nothing to remit.');
assert.ok(pack.checks.every((check) => check.ok), 'The pack checks do not add up: ' + JSON.stringify(pack.checks));
assert.equal(pack.ok, true);
const quiet = register({ year: 2027, runs: yearRuns });
assert.equal(quiet.rows.length, 0, 'Another year is picking up the runs.');
const skipped = payRun({ employees: [person()], from: '2026-12-16', to: '2026-12-31', payDate: '2027-01-05', periods: 24 });
skipped.voided = true;
skipped.voidReason = 'Paid twice by mistake';
const withoutVoid = reviewPack({ year: 2026, employees: [person()], runs: [...yearRuns, skipped] });
assert.equal(withoutVoid.register.rows.length, 24, 'A voided run is in the register.');
assert.equal(withoutVoid.t4.summary.box14, 72000, 'A voided run is in the T4 summary.');
const januaryOnly = yearRuns.filter((run) => run.periodStart.startsWith('2026-01'));
const quietYear = reviewPack({ year: 2026, employees: [person()], runs: januaryOnly });
assert.equal(quietYear.monthsWithPay, 1, 'Months with no pay are counted.');
assert.equal(quietYear.months.filter((month) => month.total === 0).length, 11, 'The months with no pay are not zero.');
console.log('the pack adds up: register, T4 summary and the PD7A month by month');


/* The year-end checklist ticks the T4s, the T4 summary and every PD7A. */
const check = filingChecklist({ year: 2026, employees: [person()], runs: yearRuns, employer: { programAccount: '123456789RP0001' }, today: '2026-12-06' });
assert.equal(check.total, 15, 'The checklist is not the T4s and twelve months.');
assert.equal(check.items.filter((item) => item.group === 't4').length, 3, 'The checklist has no three T4 items.');
assert.equal(check.items.filter((item) => item.group === 'pd7a').length, 12, 'The checklist has no twelve PD7A items.');
assert.equal(check.done, 0);
assert.equal(check.outstanding, 15);
assert.equal(check.paidMonths, 12);
assert.equal(check.t4Due, '2027-03-01');
assert.equal(check.late, 10, 'The months already due are not marked late.');
const early = filingChecklist({ year: 2026, employees: [person()], runs: yearRuns, ticks: Object.fromEntries(check.items.filter((item) => item.group === 'pd7a').slice(0, 10).map((item) => [item.id, true])), today: '2026-12-06' });
assert.equal(early.late, 0, 'A ticked month is still late.');
assert.equal(early.done, 10);
const all = filingChecklist({ year: 2026, employees: [person()], runs: yearRuns, employer: { programAccount: '123456789RP0001' }, ticks: Object.fromEntries(check.items.map((item) => [item.id, true])), today: '2026-12-06' });
assert.equal(all.done, 15);
assert.equal(all.allTicked, true);
assert.equal(all.t4Done, 3);
assert.equal(all.pd7aDone, 12);
assert.equal(all.late, 0);
const missing = filingChecklist({ year: 2026, employees: [person()], runs: yearRuns, today: '2026-12-06' });
assert.ok(missing.items.find((item) => item.id === 't4-account').detail.includes('Not set'), 'The checklist does not ask for the CRA account.');
const quietMonth = filingChecklist({ year: 2026, employees: [person()], runs: yearRuns.filter((run) => run.periodStart.startsWith('2026-01')), today: '2026-12-06' });
assert.equal(quietMonth.items.filter((item) => item.group === 'pd7a' && item.nothing).length, 11, 'The months with no pay are not marked nothing to do.');
console.log('the checklist ticks the T4s, the T4 summary and every PD7A');

console.log('Payroll maths check passed');
