// Post-checks quote math, invoice math, savings refund math and signatures
// against the saved 100-job state, then updates the result JSON.
import fs from 'node:fs';
const RES = process.argv[2] || 'files/100-jobs-results.json';
const STATE = process.argv[3] || RES.replace(/\.json$/, '-state.json');
const r = JSON.parse(fs.readFileSync(RES, 'utf8'));
const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const wMap = new Map((s.roofing?.workOrders || []).map((w) => [w.id, w]));
for (const row of r.rows) {
  const w = wMap.get(row.wo) || {};
  row.contractSigned = Boolean(w.contract?.signedAt);
  row.agreementSigned = Boolean(w.contractorContract?.signedAt);
  row.expectedQuoteAllIn = round2((row.signedPrice + row.procurement + row.officeFee) * 1.05);
  row.quoteFundedMatches = Math.abs(round2(row.funded - row.expectedQuoteAllIn)) < 0.05;
  row.expectedInvoiceAmount = round2(row.signedPrice - row.auctionSaving - row.rateReturn - row.profitShare + row.procurement + row.officeFee);
  row.invoiceFormulaMatches = Math.abs(round2(row.invoiceAmount - row.expectedInvoiceAmount)) < 0.05;
  row.expectedRefund = round2(Math.max(0, row.funded - row.invoiceTotal));
  row.refundFormulaMatches = Math.abs(round2(row.refund - row.expectedRefund)) < 0.05;
  row.gstFormulaMatches = Math.abs(round2(row.gst - round2(row.invoiceAmount * 0.05))) < 0.02;
  row.escrowFlowMatches = Math.abs(round2(row.funded - row.materialReleased - row.released - row.refund)) < 0.03;
  const poTotal = round2((s.purchaseOrders || []).filter((p) => p && p.woId === row.wo).reduce((n, p) => n + (Number(p.total) || 0), 0));
  row.poTotal = poTotal;
  row.materialReleasedMatchesPo = Math.abs(round2(row.materialReleased - poTotal)) < 0.03;
  row.supplierPaidMatchesPo = Math.abs(round2(row.supplierPaid - poTotal)) < 0.03;
}
r.checks.everyContractSigned = r.rows.every((x) => x.contractSigned);
r.checks.everyAgreementSigned = r.rows.every((x) => x.agreementSigned);
r.checks.everyQuoteFundedMatches = r.rows.every((x) => x.quoteFundedMatches);
r.checks.everyInvoiceFormulaMatches = r.rows.every((x) => x.invoiceFormulaMatches);
r.checks.everyRefundFormulaMatches = r.rows.every((x) => x.refundFormulaMatches);
r.checks.everyGstFormulaMatches = r.rows.every((x) => x.gstFormulaMatches);
r.checks.everyEscrowFlowMatches = r.rows.every((x) => x.escrowFlowMatches);
r.checks.everySupplierPaidMatchesPo = r.rows.every((x) => x.supplierPaidMatchesPo);
r.checks.everyMaterialReleasedMatchesPo = r.rows.every((x) => x.materialReleasedMatchesPo);
r.checks.totalCustomerSavingsRefunded = round2(r.rows.reduce((n, x) => n + x.refund, 0));
const wos = (s.roofing?.workOrders || []).filter((w) => r.rows.some((x) => x.wo === w.id));
r.checks.stateCustomerSavingsRefunded = round2(wos.reduce((n, w) => n + (Number((s.escrows || []).find((e) => e && e.woId === w.id)?.refundedAmount) || 0), 0));
r.checks.customerSavingsMatch = Math.abs(r.checks.totalCustomerSavingsRefunded - r.checks.stateCustomerSavingsRefunded) < 0.05;
r.checks.stateEscrowsAllCleared = wos.every((w) => (s.escrows || []).find((e) => e && e.woId === w.id)?.status === 'released');
r.checks.stateInvoicesAllPaid = wos.every((w) => (s.invoices || []).find((i) => i.woId === w.id)?.status === 'paid');
r.checks.stateContractsAllSigned = wos.every((w) => Boolean(w.contract?.signedAt && w.contractorContract?.signedAt));
fs.writeFileSync(RES, JSON.stringify(r, null, 1));
const failed = Object.entries(r.checks).filter(([k, v]) => v === false && typeof v === 'boolean').map(([k]) => k);
console.log(JSON.stringify({ checks: r.checks, failed }, null, 1));
if (failed.length) process.exitCode = 1;
