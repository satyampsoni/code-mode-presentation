import { engineName, seedExasol, describeWarehouse } from "./lifafa.warehouse.js";
// Loads the generated Sterling ledger into Exasol. Needs EXASOL_HOST, EXASOL_USER and EXASOL_PASSWORD.
const start = Date.now();
const loaded = await seedExasol((n) => {
  if (n % 50000 < 2000) console.log("  " + n.toLocaleString("en-IN") + " rows");
});
console.log("Loaded " + loaded.toLocaleString("en-IN") + " rows into " + engineName() + " in " + Math.round((Date.now() - start) / 1000) + " s");
console.log(JSON.stringify((await describeWarehouse()).tables.map((t) => [t.name, t.rows])));
