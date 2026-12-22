// Mock HTTP contract checks; no live master records are changed.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file);
const calls = [];
let listedRows = [];
const apiClient = Object.fromEntries(["get", "post", "put", "delete"].map((method) => [method, async (url, body, config) => {
  calls.push({ method, url, body, config }); return { data: { data: method === "get" ? listedRows : body ?? [] } };
}]));
const originalLoad = Module._load;
Module._load = function (name, parent, isMain) {
  if (name === "@/lib/api/client") return { apiClient, unwrap: async (request) => (await request).data.data };
  return originalLoad.call(this, name.startsWith("@/") ? path.join(root, "src", name.slice(2)) : name, parent, isMain);
};
(async () => {
  const { financeMasterService: service } = require(path.join(root, "src/services/financeMasterService.ts"));
  await service.list("cost"); assert.equal(calls.at(-1).url, "/costcentre");
  await service.save("cost", null, { costId: "001", costName: "Head Office", active: "Y" });
  assert.equal(calls.at(-1).method, "post"); assert.equal(calls.at(-1).body.costId, "001");
  await service.save("cost", { costId: "001" }, { costName: "Office", active: "N" });
  assert.equal(calls.at(-1).url, "/costcentre/001"); assert.equal(calls.at(-1).body.pass, undefined);
  await service.remove("cost", { costId: "001" }); assert.equal(calls.at(-1).method, "delete");
  await service.list("expense"); assert.equal(calls.at(-1).url, "/expenseType");
  await service.save("expense", null, { expenseType: "Travel" });
  assert.equal(calls.at(-1).body.expenseTypeId, undefined);
  await service.save("expense", { sno: 99, expenseTypeId: 7 }, { expenseType: "Transport", active: true });
  assert.equal(calls.at(-1).url, "/expenseType/7");
  await service.remove("expense", { sno: 99, expenseTypeId: 7 });
  assert.equal(calls.at(-1).url, "/expenseType/7"); assert.equal(calls.at(-1).method, "delete");
  console.log("Cost Center and Expense Type CRUD contract checks passed.");
  const { pettyCashService } = require(path.join(root, "src/services/pettyCashService.ts"));
  const beforeMissingCost = calls.length;
  assert.deepEqual(await pettyCashService.list("2026-12-21", "2026-12-21", ""), []);
  assert.equal(calls.length, beforeMissingCost);
  await pettyCashService.list("2026-12-21", "2026-12-21", "SFL");
  assert.equal(calls.at(-1).url, "/expensesTran");
  assert.equal(calls.at(-1).body.params.fromDate, "2026-12-21");
  assert.equal(calls.at(-1).body.params.costId, "SFL");
  await pettyCashService.list("2026-12-21", "2026-12-21", "SFT");
  assert.equal(calls.at(-1).body.params.costId, "SFT");
  const sample = [
    { sno: 68, billNo: "0001", rowSign: "SFJ270001-3", uniqueKey: "SFJ270001", expenseTypeId: 1, paymentAmount: "260.00", receiptAmount: "100.00", billStatus: "N" },
    { sno: 66, billNo: "0001", rowSign: "SFJ270001-1", uniqueKey: "SFJ270001", expenseTypeId: 1, paymentAmount: "500.00", receiptAmount: "300.00", billStatus: "N" },
    { sno: 67, billNo: "0001", rowSign: "SFJ270001-2", uniqueKey: "SFJ270001", expenseTypeId: 1, paymentAmount: "1200.00", receiptAmount: "500.00", billStatus: "N" },
  ];
  listedRows = [{ uniqueKey: "SFJ270001", count: 3, totalPayment: 1960, totalReceipt: 900, totalExpenses: 1060,
    customer: { sno: 9, customerName: "MURUGAN TRADERS" }, items: sample }];
  const groupedRows = await pettyCashService.list("2026-12-21", "2026-12-21", "SFJ");
  assert.equal(groupedRows.length, 3);
  assert.equal(groupedRows[0].customer.customerName, "MURUGAN TRADERS");
  assert.equal(groupedRows[0].rowSign, "SFJ270001-3");
  assert.equal(groupedRows[0].paymentAmount, "260.00");
  assert.equal(groupedRows[0].receiptAmount, "100.00");
  const { pettyCashEntrySchema } = require(path.join(root, "src/lib/pettyCashValidation.ts"));
  const validEntry = { billDate: "2026-12-21", paymentAmount: "500.00", receiptAmount: "300.00", remarks: "Travel fare" };
  assert.equal(pettyCashEntrySchema.safeParse(validEntry).success, true);
  assert.equal(pettyCashEntrySchema.parse({ ...validEntry, receiptAmount: "" }).receiptAmount, "0.00");
  for (const change of [{ paymentAmount: "0" }, { paymentAmount: "-1" }, { receiptAmount: "501" }, { receiptAmount: "-1" }, { receiptAmount: "1.234" }, { paymentAmount: "10000000000000000" }]) {
    assert.equal(pettyCashEntrySchema.safeParse({ ...validEntry, ...change }).success, false);
  }
  const { buildPettyCashLedger, pettyCashTotals } = require(path.join(root, "src/lib/pettyCashLedger.ts"));
  assert.deepEqual(buildPettyCashLedger(groupedRows).map((row) => row.balance), ["200.00", "900.00", "1,060.00"]);
  assert.equal(pettyCashTotals(groupedRows).balance, BigInt(106000));
  assert.equal(pettyCashTotals([{ ...sample[0], billStatus: "Y" }]).balance, BigInt(0));
  const moreRows = [...sample, { ...sample[0], sno: 100, uniqueKey: "SFJ270002", rowSign: "SFJ270002-1", paymentAmount: "1.10", receiptAmount: "0.10" }];
  assert.equal(buildPettyCashLedger(moreRows).at(-1).balance, "1,061.00");
  assert.deepEqual(buildPettyCashLedger(moreRows).map((row) => row.index), [1, 2, 3, 4]);
  assert.equal(buildPettyCashLedger([...moreRows, { ...sample[0], sno: 101, billNo: "0002", rowSign: "SFJ270002-2", billStatus: "Y" }]).at(-1).balance, "1,061.00");
  listedRows = [];
  await pettyCashService.createBulk({ uniqueKey: null, costId: "SFJ", items: [{ ...validEntry, expenseTypeId: 1 }] });
  assert.equal(calls.at(-1).url, "/expensesTran/bulk");
  assert.equal(calls.at(-1).body.items[0].paymentAmount, "500.00");
  assert.equal(calls.at(-1).body.items[0].receiptAmount, "300.00");
  assert.equal("amount" in calls.at(-1).body.items[0], false);
  assert.equal("paymentType" in calls.at(-1).body.items[0], false);
  await pettyCashService.createBulk({ uniqueKey: null, costId: "SFJ", items: [
    { ...validEntry, expenseTypeId: 1 },
    { ...validEntry, expenseTypeId: 1, billCopy: new Blob(["bill image"], { type: "image/png" }) },
  ] });
  assert.ok(calls.at(-1).body instanceof FormData);
  assert.equal(calls.at(-1).body.has("billCopy1"), false);
  assert.equal(calls.at(-1).body.get("billCopy2").type, "image/png");
  const uploadedBatch = JSON.parse(calls.at(-1).body.get("expenses"));
  assert.equal(uploadedBatch.items[1].paymentAmount, "500.00");
  assert.equal(uploadedBatch.items[1].receiptAmount, "300.00");
  assert.equal("billCopy" in uploadedBatch.items[1], false);
  const input = { ...validEntry, costId: "SFJ", expenseTypeId: 1 };
  await pettyCashService.update(sample[1], input);
  assert.equal(calls.at(-1).method, "put");
  assert.equal(calls.at(-1).url, "/expensesTran/0001/SFJ270001-1");
  assert.equal(calls.at(-1).body.rowSign, "SFJ270001-1");
  assert.equal(calls.at(-1).body.receiptAmount, "300.00");
  assert.equal("amount" in calls.at(-1).body, false);
  assert.equal("paymentType" in calls.at(-1).body, false);
  await pettyCashService.uploadBillCopy({ ...sample[1], ...input }, new Blob(["test image"], { type: "image/png" }));
  assert.equal(calls.at(-1).url, "/expensesTran/0001/SFJ270001-1");
  assert.ok(calls.at(-1).body instanceof FormData);
  const uploadedExpense = JSON.parse(calls.at(-1).body.get("expense"));
  assert.equal(uploadedExpense.paymentAmount, "500.00");
  assert.equal(uploadedExpense.receiptAmount, "300.00");
  assert.equal(uploadedExpense.rowSign, "SFJ270001-1");
  assert.equal("amount" in uploadedExpense, false);
  assert.equal("paymentType" in uploadedExpense, false);
  await pettyCashService.cancel(sample[1].uniqueKey, " Wrong entry ");
  assert.equal(calls.at(-1).url, "/expensesTran/cancel/SFJ270001");
  assert.equal(calls.at(-1).method, "post");
  assert.equal(calls.at(-1).config.params.cancelRemarks, "Wrong entry");
  await pettyCashService.remove(66);
  assert.equal(calls.at(-1).url, "/expensesTran/66");
  console.log("Petty cash separate amounts, validation, running balances, CRUD and upload contracts passed.");
  const { customerInfoService } = require(path.join(root, "src/services/customerInfoService.ts"));
  const { customerInfoDefaults, customerInfoInput, customerInfoFields } = require(path.join(root, "src/components/accounts/customerInfoFields.ts"));
  const defaults = customerInfoDefaults(undefined, "SFL");
  assert.equal(defaults.dtOfBirth, "");
  assert.equal(defaults.costId, "SFL");
  const customer = customerInfoInput({ ...defaults, customerName: " Test Customer ", emailId: "test@example.com", mobileNo: "9876543210" });
  assert.equal(customer.customerName, "TEST CUSTOMER");
  assert.equal(customer.emailId, "test@example.com");
  assert.equal(customer.cashId, null);
  assert.equal(customer.dtOfBirth, null);
  assert.equal(customer.gstNumber, null);
  const selectedCustomer = customerInfoInput(customerInfoDefaults({ ...customer, sno: 17, uniqueKey: "SFL270001", billStatus: "N", createdBy: 7 }));
  assert.equal(selectedCustomer.customerName, "TEST CUSTOMER");
  assert.equal("sno" in selectedCustomer, false);
  assert.equal("uniqueKey" in selectedCustomer, false);
  assert.equal("createdBy" in selectedCustomer, false);
  assert.equal(customerInfoFields.find((field) => field.name === "customerName").schema.safeParse("").success, false);
  assert.equal(customerInfoFields.find((field) => field.name === "mobileNo").schema.safeParse("98abc76543").success, false);
  assert.equal(customerInfoFields.find((field) => field.name === "pinCode").schema.safeParse("6000ab").success, false);
  await customerInfoService.list(" Test ", " sfl270001 ");
  assert.equal(calls.at(-1).url, "/customerinfo");
  assert.equal(calls.at(-1).body.params.uniqueKey, "SFL270001");
  await customerInfoService.getById(12);
  assert.equal(calls.at(-1).url, "/customerinfo/12");
  await customerInfoService.getByKey(" sfl270001 ");
  assert.equal(calls.at(-1).url, "/customerinfo/by-key/SFL270001");
  await customerInfoService.update(12, customer);
  assert.equal(calls.at(-1).method, "put");
  assert.equal(calls.at(-1).url, "/customerinfo/12");
  assert.equal(calls.at(-1).body.customerName, "TEST CUSTOMER");
  assert.equal("sno" in calls.at(-1).body, false);
  await pettyCashService.createBulk({ uniqueKey: null, costId: "SFL", customer, items: [{ billDate: "2026-12-21", paymentAmount: "125.50", receiptAmount: "0.00", expenseTypeId: 7 }] });
  assert.equal(calls.at(-1).url, "/expensesTran/bulk");
  assert.equal(calls.at(-1).body.customer.customerName, "TEST CUSTOMER");
  assert.equal(calls.at(-1).body.customer.costId, "SFL");
  console.log("Customer Info validation, search, update and expense-linked creation contracts passed.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
