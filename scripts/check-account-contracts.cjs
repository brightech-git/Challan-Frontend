// Run with: node scripts/check-account-contracts.cjs
// Contract checks use a mock HTTP client; no live records are changed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText, file);
const calls = [];
let responseData;
const client = Object.fromEntries(["get", "post", "put", "delete"].map((method) => [method, async (url, body) => {
  calls.push({ method, url, body });
  return { data: { success: true, data: method === "post" || method === "put" ? { sno: 5, ...body } : responseData } };
}]));
const load = Module._load;
Module._load = function (name, parent, isMain) {
  if (name === "@/lib/api/client") return { apiClient: client, unwrap: async (promise) => (await promise).data.data };
  return load.call(this, name.startsWith("@/") ? path.join(root, "src", name.slice(2)) : name, parent, isMain);
};

async function main() {
  const { mailService } = require(path.join(root, "src/services/mailService.ts"));
  await mailService.sendTransferLetter(" SFL270001 ", { toEmail: " bank@example.com ", subject: " Transfer letter ", body: " Please find attached. " });
  assert.deepEqual(calls.at(-1), {
    method: "post", url: "/mail/transfer-letter/SFL270001/send",
    body: { toEmail: "bank@example.com", subject: "Transfer letter", body: "Please find attached." },
  });
  await mailService.sendTransferLetter("KEY/1", { toEmail: "bank@example.com", subject: "Letter", body: "Attached" });
  assert.equal(calls.at(-1).url, "/mail/transfer-letter/KEY%2F1/send");
  const { partyIdSchema } = require(path.join(root, "src/lib/accountValidation.ts"));
  const schema = partyIdSchema("ID");
  for (const [input, expected] of [["1", "001"], ["001", "001"], [" bts ", "BTS"], ["M G", "M G"]]) {
    assert.equal(schema.parse(input), expected);
  }
  for (const input of ["", "   ", "1000", "ABCD"]) assert.equal(schema.safeParse(input).success, false);
  const { accountDetailsService, vendorPaymentService } = require(path.join(root, "src/services/accountService.ts"));
  const account = { partyId: "001", partyName: "Test", bankName: "Bank", branchName: "Branch", accountNo: "0000123", ifscNo: "SBIN0000800", paymentMode: "NEFT", active: true };
  for (const kind of ["company", "vendor"]) {
    const saved = await accountDetailsService.create(kind, { ...account, companyArea: " Anna Nagar ", companyPincode: "0600040", bankArea: " Perungattur ", bankPincode: "600063" });
    if (kind === "company") {
      assert.equal(calls.at(-1).body.companyArea, "Anna Nagar");
      assert.equal(saved.bankArea, "Perungattur");
      assert.equal(saved.companyPincode, "0600040");
    } else assert.equal(calls.at(-1).body.companyArea, undefined);
    assert.equal(saved.partyId, "001");
    assert.equal(calls.at(-1).body[`${kind}Id`], "001");
    assert.equal(calls.at(-1).body.accountNo, "0000123");
    assert.equal(calls.at(-1).body.partyId, undefined);
    await accountDetailsService.update(kind, saved, { ...account, partyId: "bts", companyArea: "", bankArea: " Chennai " });
    if (kind === "company") {
      assert.equal(calls.at(-1).body.companyArea, null);
      assert.equal(calls.at(-1).body.bankArea, "Chennai");
    } else assert.equal(calls.at(-1).body.bankArea, undefined);
    assert.equal(calls.at(-1).body[`${kind}Id`], "BTS");
    assert.equal(calls.at(-1).url, `/${kind}accountdetails/5`);
    responseData = [{ sno: 5, ...account, [`${kind}Id`]: "001", [`${kind}Name`]: "Test" }];
    assert.equal((await accountDetailsService.getAll(kind))[0].partyId, "001");
    await accountDetailsService.remove(kind, 5);
    assert.equal(calls.at(-1).method, "delete");
  }
  const payment = { companyId: "001", vendorId: "bts", amount: "9999999999999999.99", paymentDate: "2026-12-17", paymentMode: "NEFT", paymentStatus: "Pending", transactionRefNo: null, chequeNo: null, invoiceNo: null, remarks: null };
  await vendorPaymentService.create(payment);
  assert.equal(calls.at(-1).body.companyId, "001");
  assert.equal(calls.at(-1).body.vendorId, "BTS");
  assert.equal(calls.at(-1).body.amount, payment.amount);
  await vendorPaymentService.update(5, payment);
  assert.equal(calls.at(-1).method, "put");
  assert.equal(calls.at(-1).url, "/vendorpaymentdetails/5");
  await vendorPaymentService.getAll({ companyId: "001", vendorId: "BTS" });
  assert.equal(calls.at(-1).body.params.companyId, "001");
  await vendorPaymentService.remove(5);
  assert.equal(calls.at(-1).method, "delete");
  const { bulkPaymentSchema, bulkPaymentEntrySchema } = require(path.join(root, "src/lib/vendorPaymentValidation.ts"));
  const { companyId, vendorId, ...row } = payment;
  const draftRow = { ...row, vendorId, amount: "25000.50", transactionRefNo: "", chequeNo: "", invoiceNo: "INV-1001", remarks: "" };
  const bulk = bulkPaymentSchema.parse({ companyId, vendorId, chequeNo: "000123", payments: [draftRow, { ...draftRow, vendorId: "slt", amount: "53005.00", invoiceNo: "INV-1002" }] });
  assert.equal(bulk.payments.length, 2);
  assert.equal(bulk.payments[0].transactionRefNo, null);
  assert.equal(bulk.payments[0].companyId, undefined);
  assert.equal(bulkPaymentSchema.safeParse({ ...bulk, payments: [] }).success, false);
  for (const invalidRow of [{ ...draftRow, amount: "0.00" }, { ...draftRow, amount: "1.234" }, { ...draftRow, paymentDate: "2026-02-30" }, { ...draftRow, paymentMode: "" }]) {
    assert.equal(bulkPaymentSchema.safeParse({ companyId, vendorId, chequeNo: "000123", payments: [draftRow, invalidRow] }).success, false);
  }
  const beforeBulk = calls.length;
  await vendorPaymentService.createBulk(bulk);
  assert.equal(calls.length, beforeBulk + 1);
  assert.equal(calls.at(-1).url, "/vendorpaymentdetails/bulk");
  assert.equal(calls.at(-1).method, "post");
  assert.equal(calls.at(-1).body.companyId, "001");
  assert.equal(calls.at(-1).body.chequeNo, "000123");
  assert.equal(calls.at(-1).body.payments.some((entry) => "chequeNo" in entry), false);
  assert.equal(calls.at(-1).body.vendorId, undefined);
  assert.equal(calls.at(-1).body.payments[0].amount, "25000.50");
  assert.equal(calls.at(-1).body.payments[1].amount, "53005.00");
  assert.equal(calls.at(-1).body.payments[0].vendorId, "BTS");
  assert.equal(calls.at(-1).body.payments[1].vendorId, "SLT");
  const sharedCheque = bulkPaymentEntrySchema.parse({ companyId, vendorId: "", chequeNo: " 000123 ", payments: [draftRow, { ...draftRow, vendorId: "SLT", amount: "53005.00" }] });
  assert.equal(sharedCheque.chequeNo, "000123");
  assert.equal(sharedCheque.vendorId, undefined);
  assert.deepEqual(sharedCheque.payments.map((entry) => entry.vendorId), ["BTS", "SLT"]);
  assert.equal(bulkPaymentSchema.safeParse({ companyId, chequeNo: "000123", payments: [{ ...draftRow, vendorId: "" }] }).success, false);
  assert.deepEqual(sharedCheque.payments.map((entry) => entry.chequeNo), [undefined, undefined]);
  assert.equal(bulkPaymentEntrySchema.safeParse({ companyId, vendorId, chequeNo: "1".repeat(21), payments: [draftRow] }).success, false);
  for (const chequeNo of ["", "   "]) {
    assert.equal(bulkPaymentEntrySchema.safeParse({ companyId, vendorId: "", chequeNo, payments: [draftRow] }).success, false);
  }
  console.log("Account/payment CRUD contracts and string-ID validation passed.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
