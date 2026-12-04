import {
  ControllerDecorator as Controller,
  Injectable,
  ToolDecorator as Tool,
  z,
  type ExecutionContext,
} from "@nitrostack/core";
import { randomUUID } from "node:crypto";
import { accountSummary, accounts, deviceHistory, disputeStatus, findAccount, paymentWeek, policyFor, screenPayee, WEEKS } from "./lifafa.data.js";
import { describeWarehouse, queryWarehouse, usesExasol } from "./lifafa.warehouse.js";

const warehouse = usesExasol() ? "the Sterling analytics warehouse on Exasol" : "the Sterling analytics warehouse (a local SQLite stand-in for Exasol on this machine)";

type Input = Record<string, unknown>;
const vpa = z.string().describe("Sterling VPA, e.g. meera@sterling");
const paymentId = z.object({ paymentId: z.string().describe("Payment ID returned by list_payments") });

export const sterlingDefinitions: { name: string; description: string; inputSchema: z.ZodTypeAny }[] = [
  {
    name: "exasol_schema",
    description:
      "Describe " + warehouse + ": its tables (accounts, payments, watchlist), their columns, row counts and the SQL dialect. It holds every payment of every Sterling account for the last 13 weeks. Call once before the first exasol_query.",
    inputSchema: z.object({}),
  },
  {
    name: "exasol_query",
    description:
      "Run ONE read-only SELECT against " + warehouse + " and get {engine, rowCount, truncated, rows, elapsedMs}. Use it for anything that spans many payments or many accounts: let SQL do the filtering, joining, grouping and ranking, and return only the rows you need (at most 200 come back).",
    inputSchema: z.object({ sql: z.string().describe("One SELECT or WITH ... SELECT statement") }),
  },
  {
    name: "list_payments",
    description:
      "Read UPI payment history for one Sterling VPA, one statement week per call, newest week first, covering the last " +
      WEEKS +
      " weeks (about 90 days). Returns {vpa, week: {number, of, from, to}, scanned, payments: [{id, payee, amountInr, date, category}], nextCursor}. Filters (minAmountInr, payee, category) are applied inside the week; scanned counts every payment in that week. Pass nextCursor to read the week before; null means there are no more. Cursors cannot be invented or skipped.",
    inputSchema: z.object({
      vpa,
      minAmountInr: z.number().nonnegative().optional().describe("Only return payments of at least this amount in INR"),
      payee: z.string().optional().describe("Only return payments whose payee name contains this text"),
      category: z.string().optional().describe("Only return one category, e.g. wedding, transfer, gaming, supplier"),
      cursor: z.string().optional().describe("nextCursor from the previous page. Omit on the first page."),
    }),
  },
  {
    name: "get_policy",
    description: "Read the per-transaction limit and the review threshold (INR) that apply to one Sterling VPA.",
    inputSchema: z.object({ vpa }),
  },
  {
    name: "screen_payee",
    description:
      "Screen ONE payee name against the Sterling risk watchlist. Returns {name, listed, list, reason, since}. One payee per call.",
    inputSchema: z.object({ name: z.string().describe("Exact payee name from a payment") }),
  },
  {
    name: "get_account",
    description: "Read the holder name, segment (Personal or Merchant) and KYC level for one Sterling VPA.",
    inputSchema: z.object({ vpa }),
  },
  {
    name: "list_accounts",
    description: "List the Sterling VPAs in this analyst's review queue. Any other Sterling VPA can still be read by passing it directly.",
    inputSchema: z.object({}),
  },
  {
    name: "get_dispute_status",
    description: "Read whether a dispute or chargeback is open for ONE payment ID. Returns {paymentId, disputed, status}. Dispute records are not in the warehouse; one payment per call.",
    inputSchema: paymentId,
  },
  {
    name: "get_kyc_status",
    description: "Read the KYC level and the date of the last KYC refresh for one Sterling VPA.",
    inputSchema: z.object({ vpa }),
  },
  {
    name: "get_device_history",
    description: "Read how many devices have signed in to ONE Sterling VPA in the last 90 days. Device records are not in the warehouse; one account per call.",
    inputSchema: z.object({ vpa }),
  },
];

const catalogSize = Number(process.env.TRAVEL_CATALOG_SIZE || 10);
const domains = ["cards", "loans", "kyc", "treasury", "branch", "forex", "insurance", "mutual_funds", "merchant_onboarding", "collections", "payroll"];
const regions = ["maharashtra", "karnataka", "delhi", "tamil_nadu", "gujarat", "west_bengal", "telangana", "kerala", "punjab", "rajasthan"];
const facets = ["eligibility", "fees", "limits", "documents", "turnaround", "exceptions", "escalation", "support", "restrictions"];
for (const domain of domains)
  for (const region of regions)
    for (const facet of facets) {
      if (sterlingDefinitions.length >= catalogSize) break;
      sterlingDefinitions.push({
        name: "reference__" + domain + "__" + region + "__" + facet,
        description:
          "Read " + facet + " reference records for " + domain.replaceAll("_", " ") + " in " + region.replaceAll("_", " ") +
          ". Internal bank policy directory. Accepts a reference ID and locale; returns reference records with region, category and policy. Not UPI payment history, account limits or payee screening.",
        inputSchema: z.object({
          referenceId: z.string().optional().describe("Reference identifier, defaults to standard"),
          locale: z.string().optional().describe("Language locale, e.g. en-IN"),
        }),
      });
    }

@Injectable()
export class SterlingService {
  invoke(name: string, input: Input): unknown {
    if (name === "exasol_schema") return describeWarehouse();
    if (name === "exasol_query") return queryWarehouse(String(input.sql ?? ""));
    const text = (key: string) => String(input[key] ?? "");
    if (name === "list_payments")
      return paymentWeek(text("vpa"), input.cursor ? text("cursor") : undefined, {
        minAmountInr: typeof input.minAmountInr === "number" ? input.minAmountInr : undefined,
        payee: input.payee ? text("payee") : undefined,
        category: input.category ? text("category") : undefined,
      });
    if (name === "get_policy") return policyFor(text("vpa"));
    if (name === "screen_payee") return screenPayee(text("name"));
    if (name === "get_account") return accountSummary(text("vpa"));
    if (name === "list_accounts")
      return { syntheticData: true, reviewQueue: accounts.map((a) => ({ vpa: a.vpa, holder: a.holder, segment: a.segment })) };
    if (name === "get_dispute_status") return disputeStatus(text("paymentId"));
    if (name === "get_kyc_status") {
      const account = findAccount(text("vpa"));
      return { syntheticData: true, vpa: account.vpa, kyc: account.kyc, lastRefreshed: "2026-04-01" };
    }
    if (name === "get_device_history") return deviceHistory(text("vpa"));
    const [, domain, region, facet] = name.split("__");
    return {
      syntheticData: true,
      domain,
      region,
      facet,
      referenceId: input.referenceId || "standard",
      records: [{ id: domain + "-" + region + "-standard", category: domain, region, policy: facet }],
      total: 1,
    };
  }
}

@Controller({ prefix: "" })
export class SterlingController {
  constructor(private readonly service: SterlingService) {}
  async dispatch(name: string, input: Input, _ctx: ExecutionContext) {
    const id = randomUUID(),
      start = performance.now();
    const log = (event: Record<string, unknown>) =>
      process.stderr.write("TRAVEL_EVENT " + JSON.stringify({ callId: id, name, timestamp: new Date().toISOString(), ...event }) + "\n");
    log({ type: "tool.start", args: input });
    try {
      const result = await this.service.invoke(name, input);
      log({ type: "tool.end", result, durationMs: performance.now() - start });
      return result;
    } catch (error) {
      log({ type: "tool.error", error: String(error), durationMs: performance.now() - start });
      throw error;
    }
  }
}
// The real NitroStack method decorator is applied to every tool, including the generated catalog.
for (const definition of sterlingDefinitions) {
  const key = definition.name;
  Object.defineProperty(SterlingController.prototype, key, {
    value: function (this: SterlingController, input: Input, ctx: ExecutionContext) {
      return this.dispatch(key, input, ctx);
    },
    configurable: true,
  });
  Tool({
    ...definition,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  })(SterlingController.prototype, key, Object.getOwnPropertyDescriptor(SterlingController.prototype, key)!);
}
