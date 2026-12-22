// Pure/store checks; no live API requests or user browser storage are touched.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const vm = require("node:vm");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file);
const originalLoad = Module._load;
Module._load = function (name, parent, isMain) {
  return originalLoad.call(this, name.startsWith("@/") ? path.join(root, "src", name.slice(2)) : name, parent, isMain);
};

const { THEME_PRESETS, themeCssVariables, getThemePreset } = require("../src/theme/presets.ts");
assert.equal(getThemePreset("unknown").id, "navy");
for (const preset of THEME_PRESETS) {
  const variables = themeCssVariables(preset.id);
  assert.equal(variables["--chakra-colors-brand-600"], preset.primary);
  for (const step of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) {
    assert.match(variables[`--chakra-colors-brand-${step}`], /^#[0-9a-f]{6}$/i);
    assert.equal(variables[`--chakra-colors-brand-${step}`], variables[`--chakra-colors-blue-${step}`]);
  }
}
const { APPEARANCE_INIT_SCRIPT, appearanceStore, setStoredTheme } = require("../src/lib/appearance-storage.ts");
for (const [saved, expected] of [["violet", "#6D28D9"], ["__proto__", "#1E3A8A"], [null, "#1E3A8A"]]) {
  const styles = new Map();
  vm.runInNewContext(APPEARANCE_INIT_SCRIPT, {
    localStorage: { getItem: () => saved }, document: { documentElement: { style: { setProperty: (key, value) => styles.set(key, value) } } },
  });
  assert.equal(styles.get("--chakra-colors-brand-600"), expected);
}
const storage = new Map(), styles = new Map(), events = new Map();
global.window = {
  localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
  addEventListener: (key, callback) => events.set(key, callback), removeEventListener: (key) => events.delete(key),
};
global.document = { documentElement: { style: { setProperty: (key, value) => styles.set(key, value) } } };
let updates = 0;
const unsubscribe = appearanceStore.subscribe(() => { updates++; });
setStoredTheme("teal");
assert.equal(appearanceStore.getSnapshot(), "teal");
assert.equal(styles.get("--chakra-colors-brand-600"), "#0F766E");
assert.equal(storage.get("challan.appearance"), "teal");
assert.equal(updates, 1);
storage.set("challan.appearance", "rose");
events.get("storage")({ key: "challan.appearance" });
assert.equal(appearanceStore.getSnapshot(), "rose");
assert.equal(updates, 2);
unsubscribe();
assert.equal(events.has("storage"), false);
window.localStorage.getItem = () => { throw new Error("Storage unavailable"); };
window.localStorage.setItem = () => { throw new Error("Storage unavailable"); };
setStoredTheme("emerald");
assert.equal(appearanceStore.getSnapshot(), "emerald");
console.log("Theme presets, initial paint, persistence, cross-tab updates and storage fallback passed.");

const { filterExportRecords, hasCancellationFields, isCancelledRecord } = require("../src/common/export/lib/exportRecords.ts");
const rows = [{ id: 1, billStatus: "N" }, { id: 2, billStatus: "Y" }, { id: 3, paymentStatus: "Cancelled" }, { id: 4, cancelled: true }, { id: 5, active: false }];
assert.equal(hasCancellationFields(rows), true);
assert.equal(hasCancellationFields([{ id: 1, name: "Customer" }]), false);
assert.deepEqual(filterExportRecords(rows, "include"), rows);
assert.deepEqual(filterExportRecords(rows, "exclude").map((row) => row.id), [1, 5]);
assert.deepEqual(filterExportRecords(rows.slice(0, 3), "exclude").map((row) => row.id), [1]);
assert.deepEqual(filterExportRecords(rows.filter((row) => [2, 5].includes(row.id)), "exclude").map((row) => row.id), [5]);
assert.equal(isCancelledRecord({ paymentStatus: " cancelled " }), true);
assert.equal(isCancelledRecord(null), false);
const { readExportPreferences, writeExportPreferences } = require("../src/common/export/lib/exportPreferences.ts");
let serialized;
writeExportPreferences({ setItem: (_, value) => { serialized = value; } }, "report", { remember: true, cancelledRecords: "exclude" });
assert.equal(readExportPreferences({ getItem: () => serialized }, "report").cancelledRecords, "exclude");
assert.equal(readExportPreferences({ getItem: () => '{"cancelledRecords":"invalid"}' }, "report").cancelledRecords, undefined);
console.log("Export cancellation filtering across scopes and remembered choices passed.");
