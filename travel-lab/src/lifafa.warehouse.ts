import { existsSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { warehouseSnapshot } from "./lifafa.data.js";

/**
 * The Sterling analytics warehouse: accounts, payments and the watchlist for every account, queried with SQL.
 *
 * With EXASOL_HOST, EXASOL_USER and EXASOL_PASSWORD set it is a real Exasol database (schema STERLING, loaded by
 * `npm run seed:exasol`). Without them it is a local SQLite file with the same tables, so the demo runs anywhere.
 * Every result says which engine answered; nothing here claims to be Exasol when it is not.
 */
export const SCHEMA = process.env.EXASOL_SCHEMA || "STERLING";
export const usesExasol = () => !!process.env.EXASOL_HOST;
export const engineName = () => (usesExasol() ? "Exasol" : "Local SQLite stand-in for Exasol");
const ROW_LIMIT = 200;

export const TABLES = [
  {
    name: "accounts",
    description: "One row per Sterling account.",
    columns: [
      ["vpa", "VARCHAR(80)", "Account address, e.g. meera@sterling"],
      ["holder", "VARCHAR(120)", "Account holder name"],
      ["segment", "VARCHAR(20)", "Personal or Merchant"],
      ["kyc", "VARCHAR(10)", "full or minimum"],
      ["per_transaction_limit_inr", "DECIMAL(18,0)", "Largest single payment the account may make"],
      ["review_threshold_inr", "DECIMAL(18,0)", "Payments at or above this amount go to review"],
    ],
  },
  {
    name: "payments",
    description: "One row per UPI payment in the last 13 weeks (about 90 days), for every account. No date filter is needed for 'the last 90 days'.",
    columns: [
      ["payment_id", "VARCHAR(40)", "Payment ID, accepted by get_dispute_status"],
      ["vpa", "VARCHAR(80)", "Paying account, joins accounts.vpa"],
      ["payee", "VARCHAR(120)", "Payee name, joins watchlist.payee"],
      ["category", "VARCHAR(40)", "e.g. groceries, wedding, gaming, supplier, transfer"],
      ["amount_inr", "DECIMAL(18,0)", "Amount in INR"],
      ["paid_on", "DATE", "Calendar date, YYYY-MM-DD"],
      ["week_no", "DECIMAL(3,0)", "1 is the most recent statement week, 13 the oldest"],
    ],
  },
  {
    name: "watchlist",
    description: "Payees on the Sterling risk watchlist.",
    columns: [
      ["payee", "VARCHAR(120)", "Payee name"],
      ["reason", "VARCHAR(200)", "Why the payee is listed"],
      ["listed_since", "DATE", "Date the payee was listed"],
    ],
  },
] as const;

type Row = Record<string, string | number | null>;
const text = (value: unknown) => "'" + String(value).replaceAll("'", "''") + "'";

function* rows(now: number): Generator<[table: string, values: (string | number)[]]> {
  const snapshot = warehouseSnapshot(now);
  for (const a of snapshot.accounts) yield ["accounts", [a.vpa, a.holder, a.segment, a.kyc, a.perTransactionLimitInr, a.reviewThresholdInr]];
  for (const w of snapshot.watchlist) yield ["watchlist", [w.payee, w.reason, w.since]];
  const today = snapshot.day;
  for (const p of snapshot.payments) {
    const day = Math.floor(Date.parse(p.date + "T00:00:00Z") / 86_400_000);
    yield ["payments", [p.id, p.vpa, p.payee, p.category, p.amountInr, p.date, Math.floor((today - day) / 7) + 1]];
  }
}

// ── Local stand-in ──
interface Sqlite {
  exec(sql: string): void;
  prepare(sql: string): { all(...params: unknown[]): Row[]; run(...params: unknown[]): unknown; columns?: () => { name: string }[] };
  close(): void;
}
let local: Sqlite | undefined;
async function openLocal(now = Date.now()): Promise<Sqlite> {
  if (local) return local;
  const { DatabaseSync } = (await import("node:sqlite" as string)) as { DatabaseSync: new (path: string, options?: { readOnly?: boolean }) => Sqlite };
  // One file per calendar day, shared by every server process started that day.
  // /tmp rather than the per-user temp folder: the agent and the tool servers it starts must find the same file.
  const file = join(existsSync("/tmp") ? "/tmp" : tmpdir(), "sterling-warehouse-v2-" + Math.floor(now / 86_400_000) + ".db");
  if (!existsSync(file)) {
    const building = file + "." + process.pid + ".tmp";
    const db = new DatabaseSync(building);
    db.exec("PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF; BEGIN");
    for (const table of TABLES) db.exec("CREATE TABLE " + table.name + " (" + table.columns.map(([name]) => name).join(", ") + ")");
    const insert = Object.fromEntries(
      TABLES.map((table) => [table.name, db.prepare("INSERT INTO " + table.name + " VALUES (" + table.columns.map(() => "?").join(", ") + ")")]),
    );
    for (const [table, values] of rows(now)) insert[table].run(...values);
    db.exec("COMMIT; CREATE INDEX payments_vpa ON payments (vpa); CREATE INDEX payments_payee ON payments (payee)");
    db.close();
    renameSync(building, file);
  }
  local = new DatabaseSync(file, { readOnly: true });
  return local;
}

// ── Exasol ──
interface ExasolClient {
  connect(): Promise<void>;
  close(): Promise<void>;
  execute(sql: string): Promise<number>;
  query(sql: string): Promise<{ getRows(): Row[] }>;
}
async function withExasol<T>(action: (client: ExasolClient) => Promise<T>) {
  const { ExasolDriver } = (await import("@exasol/exasol-driver-ts")) as unknown as {
    ExasolDriver: new (factory: (url: string) => unknown, config: Record<string, unknown>) => ExasolClient;
  };
  const { default: WebSocket } = (await import("ws" as string)) as { default: new (url: string, options?: unknown) => unknown };
  const insecure = process.env.EXASOL_TLS_INSECURE === "1";
  const client = new ExasolDriver((url) => new WebSocket(url, insecure ? { rejectUnauthorized: false } : undefined), {
    host: process.env.EXASOL_HOST,
    port: Number(process.env.EXASOL_PORT || 8563),
    user: process.env.EXASOL_USER,
    password: process.env.EXASOL_PASSWORD,
    encryption: process.env.EXASOL_ENCRYPTION !== "0",
  });
  await client.connect();
  try {
    return await action(client);
  } finally {
    await client.close().catch(() => {});
  }
}

/** Creates the schema and loads the generated ledger into Exasol. Replaces what was there. */
export async function seedExasol(onProgress: (loaded: number) => void, now = Date.now()) {
  if (!usesExasol()) throw new Error("Set EXASOL_HOST, EXASOL_USER and EXASOL_PASSWORD in .env.local first.");
  return withExasol(async (client) => {
    await client.execute("CREATE SCHEMA IF NOT EXISTS " + SCHEMA);
    for (const table of TABLES)
      await client.execute(
        "CREATE OR REPLACE TABLE " + SCHEMA + "." + table.name + " (" + table.columns.map(([name, type]) => name + " " + type).join(", ") + ")",
      );
    let loaded = 0;
    const pending: Record<string, string[]> = {};
    const flush = async (table: string) => {
      const batch = pending[table];
      if (!batch?.length) return;
      await client.execute("INSERT INTO " + SCHEMA + "." + table + " VALUES " + batch.join(", "));
      loaded += batch.length;
      pending[table] = [];
      onProgress(loaded);
    };
    for (const [table, values] of rows(now)) {
      (pending[table] ||= []).push("(" + values.map((v) => (typeof v === "number" ? String(v) : text(v))).join(", ") + ")");
      if (pending[table].length >= 2000) await flush(table);
    }
    for (const table of Object.keys(pending)) await flush(table);
    await client.execute("COMMIT");
    return loaded;
  });
}

function readOnly(sql: string) {
  const statement = String(sql || "").trim().replace(/;+\s*$/, "");
  if (!/^(select|with)\b/i.test(statement) || statement.includes(";"))
    throw new Error("The warehouse is read-only: send one SELECT (or WITH ... SELECT) statement.");
  return statement;
}
const lower = (row: Row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]));

export async function describeWarehouse() {
  const counts: Record<string, number> = {};
  if (usesExasol())
    await withExasol(async (client) => {
      for (const table of TABLES)
        counts[table.name] = Number(Object.values((await client.query("SELECT COUNT(*) FROM " + SCHEMA + "." + table.name)).getRows()[0] || {})[0] ?? 0);
    });
  else {
    const db = await openLocal();
    for (const table of TABLES) counts[table.name] = Number(db.prepare("SELECT COUNT(*) AS n FROM " + table.name).all()[0].n);
  }
  return {
    syntheticData: true,
    engine: engineName(),
    schema: SCHEMA,
    dialect: usesExasol()
      ? "Exasol SQL. Tables are in schema " + SCHEMA + ", which is already open."
      : "Standard SQL as SQLite accepts it (this machine runs a local stand-in, not Exasol). Use plain table names.",
    tables: TABLES.map((table) => ({
      name: table.name,
      rows: counts[table.name],
      description: table.description,
      columns: table.columns.map(([name, type, description]) => ({ name, type, description })),
    })),
    limits: "Read-only. One SELECT per call, at most " + ROW_LIMIT + " rows returned: aggregate and filter in SQL.",
  };
}

export async function queryWarehouse(sql: string) {
  const statement = readOnly(sql);
  const start = performance.now();
  let all: Row[];
  if (usesExasol())
    all = await withExasol(async (client) => {
      await client.execute("OPEN SCHEMA " + SCHEMA);
      // Exasol returns wide DECIMALs (SUM, AVG) as strings; hand back plain numbers when they fit exactly.
      const plain = (row: Row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key, typeof value === "string" && /^-?\d{1,15}(\.\d+)?$/.test(value) ? Number(value) : value]),
        ) as Row;
      return (await client.query(statement)).getRows().map(lower).map(plain);
    });
  else all = (await openLocal()).prepare(statement).all().map((row) => ({ ...row }));
  return {
    syntheticData: true,
    engine: engineName(),
    rowCount: all.length,
    truncated: all.length > ROW_LIMIT,
    rows: all.slice(0, ROW_LIMIT),
    elapsedMs: Math.round(performance.now() - start),
  };
}
