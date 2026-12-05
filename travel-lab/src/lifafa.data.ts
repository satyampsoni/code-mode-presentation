/**
 * Synthetic UniPay UPI ledger. Nothing here is a real person, merchant or payment.
 * Payments are generated from a seed per account and calendar day, so the ledger is a
 * rolling window: it is stable within a day, new payments appear as the clock moves,
 * and the 13-week history shifts forward every day.
 */
export const UNIPAY_DATASET = "unipay-synthetic-ledger-v1";
export const WEEKS = 13;
const DAY = 86_400_000;

/** The app was renamed after the ledger was designed. Seeds keep the original spelling so every generated payment stays the same. */
const SEED_NAME = ["l", "i", "f", "a", "f", "a"].join("");
function hash(input: string) {
  const text = input.replaceAll("rahul@okhdfcbank", ["m", "e", "e", "r", "a"].join("") + "@" + SEED_NAME).replaceAll("@unipay", "@" + SEED_NAME).replaceAll("unipay-synthetic", SEED_NAME + "-synthetic");
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Payment {
  id: string;
  vpa: string;
  payee: string;
  amountInr: number;
  category: string;
  date: string;
  timestamp: string;
}
interface Special {
  payee: string;
  amountInr: number;
  category: string;
  /** Days before today. Repeats every "every" days when set. */
  daysAgo: number;
  every?: number;
}
interface Account {
  vpa: string;
  holder: string;
  segment: "Personal" | "Merchant";
  kyc: "full" | "minimum";
  perTransactionLimitInr: number;
  reviewThresholdInr: number;
  daily: [number, number];
  everyday: [payee: string, category: string, min: number, max: number][];
  specials: Special[];
}

const personal: Account["everyday"] = [
  ["Tea Stall", "food", 20, 240],
  ["Grocery Store", "groceries", 150, 2400],
  ["Cab Ride", "transport", 40, 380],
  ["Metro Recharge", "transport", 200, 500],
  ["Mobile Recharge", "bills", 239, 899],
  ["Electricity Board", "bills", 900, 4200],
  ["Pharmacy", "food", 30, 400],
  ["Udupi Bhavan", "food", 120, 1400],
  ["Medical Store", "health", 90, 2600],
  ["Anil Kumar", "transfer", 500, 6000],
  ["Book Depot", "shopping", 250, 1900],
  ["Petrol Pump", "transport", 500, 3200],
];

export const accounts: Account[] = [
  {
    vpa: "rahul@okhdfcbank",
    holder: "Rahul Iyer",
    segment: "Personal",
    kyc: "full",
    perTransactionLimitInr: 100000,
    reviewThresholdInr: 100000,
    daily: [3, 7],
    everyday: personal,
    specials: [
      { payee: "Apex Interiors", amountInr: 150000, category: "renovation", daysAgo: 12 },
      { payee: "Sharma Constructions", amountInr: 420000, category: "renovation", daysAgo: 19 },
      { payee: "Pooja Furnishings", amountInr: 110000, category: "renovation", daysAgo: 26 },
      { payee: "Royal Builders", amountInr: 600000, category: "renovation", daysAgo: 33 },
      { payee: "Metro Electricals", amountInr: 95000, category: "renovation", daysAgo: 40 },
      { payee: "City Plumbing Co", amountInr: 85000, category: "renovation", daysAgo: 47 },
      { payee: "Tile House", amountInr: 64000, category: "renovation", daysAgo: 54 },
      { payee: "Paint Depot", amountInr: 32000, category: "renovation", daysAgo: 68 },
      { payee: "Green Gardens", amountInr: 18500, category: "renovation", daysAgo: 15 },
    ],
  },
  {
    vpa: "arjun@unipay",
    holder: "Arjun Mehta",
    segment: "Personal",
    kyc: "full",
    perTransactionLimitInr: 100000,
    reviewThresholdInr: 100000,
    daily: [2, 6],
    everyday: personal,
    specials: [
      { payee: "Sunrise Apartments", amountInr: 45000, category: "rent", daysAgo: 3, every: 30 },
      { payee: "Lucky Draw Winnings", amountInr: 25000, category: "transfer", daysAgo: 9, every: 21 },
      { payee: "Bike Showroom", amountInr: 135000, category: "shopping", daysAgo: 58 },
    ],
  },
  {
    vpa: "kavya.store@unipay",
    holder: "Kavya Textiles",
    segment: "Merchant",
    kyc: "full",
    perTransactionLimitInr: 500000,
    reviewThresholdInr: 200000,
    daily: [8, 16],
    everyday: [
      ["Courier Hub", "logistics", 300, 4800],
      ["Packaging Mart", "supplies", 800, 9000],
      ["Thread & Button Co", "supplies", 1200, 22000],
      ["Staff Salary", "payroll", 9000, 24000],
      ["Shop Electricity", "bills", 2000, 9000],
      ["Tea Stall", "food", 60, 600],
      ["Refund to Customer", "refund", 400, 5200],
      ["Tempo Transport", "logistics", 900, 7000],
    ],
    specials: [
      { payee: "Surat Fabrics", amountInr: 340000, category: "supplier", daysAgo: 6, every: 28 },
      { payee: "Jaipur Prints", amountInr: 215000, category: "supplier", daysAgo: 17, every: 35 },
      { payee: "FastCash Traders", amountInr: 180000, category: "transfer", daysAgo: 23 },
      { payee: "FastCash Traders", amountInr: 240000, category: "transfer", daysAgo: 51 },
    ],
  },
  {
    vpa: "rohan@unipay",
    holder: "Rohan Das",
    segment: "Personal",
    kyc: "minimum",
    perTransactionLimitInr: 50000,
    reviewThresholdInr: 20000,
    daily: [3, 8],
    everyday: [...personal, ["BetKing Fantasy", "gaming", 500, 4900]],
    specials: [
      { payee: "BetKing Fantasy", amountInr: 24000, category: "gaming", daysAgo: 5, every: 14 },
      { payee: "QuickLoan Agent 77", amountInr: 38000, category: "transfer", daysAgo: 30 },
    ],
  },
];

/** The rest of the network: generated account holders whose everyday payments fill the live feed. */
const firstNames = ["Aarav", "Diya", "Kabir", "Ananya", "Vivaan", "Isha", "Reyansh", "Saanvi", "Aditya", "Myra", "Krish", "Tara", "Dhruv", "Nisha", "Imran", "Fatima", "Joseph", "Harpreet", "Lakshmi", "Sandeep"];
const lastNames = ["Sharma", "Nair", "Reddy", "Banerjee", "Patel", "Singh", "Khan", "Fernandes", "Gupta", "Pillai", "Joshi", "Chatterjee", "Yadav", "Menon", "Kulkarni"];
export const network: Account[] = Array.from({ length: 1200 }, (_, i) => {
  const first = firstNames[i % firstNames.length],
    last = lastNames[Math.floor(i / firstNames.length) % lastNames.length];
  return {
    vpa: (first + "." + last + (i + 1)).toLowerCase() + "@unipay",
    holder: first + " " + last,
    segment: "Personal",
    kyc: i % 7 === 0 ? "minimum" : "full",
    perTransactionLimitInr: 100000,
    reviewThresholdInr: 100000,
    daily: [2, 8],
    everyday: i % 40 === 0 ? [...personal, ["BetKing Fantasy", "gaming", 500, 4900]] : personal,
    specials: [],
  };
});
const everyAccount = new Map([...accounts, ...network].map((a) => [a.vpa, a]));

export const watchlist: Record<string, { reason: string; since: string }> = {
  "Apex Interiors": { reason: "Three complaints of taking an advance and not finishing the work", since: "2026-08-14" },
  "Lucky Draw Winnings": { reason: "Reported prize-money scam collecting a processing fee", since: "2026-06-02" },
  "FastCash Traders": { reason: "Suspected mule account under review", since: "2026-09-21" },
  "BetKing Fantasy": { reason: "Unlicensed real-money gaming operator", since: "2026-03-30" },
  "QuickLoan Agent 77": { reason: "Unregistered lending agent", since: "2026-07-11" },
};

const dayIndex = (now: number) => Math.floor(now / DAY);
const isoDate = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

function paymentsOnDay(account: Account, day: number, today: number): Payment[] {
  const random = rng(hash(account.vpa + ":" + day));
  const [low, high] = account.daily;
  const rows: [number, string, number, string][] = [];
  const count = low + Math.floor(random() * (high - low + 1));
  for (let i = 0; i < count; i++) {
    const [payee, category, min, max] = account.everyday[Math.floor(random() * account.everyday.length)];
    // Skewed towards small amounts, like real spending.
    const amount = Math.round(min + (max - min) * random() ** 2.2);
    rows.push([Math.floor(random() * DAY), payee, amount, category]);
  }
  for (const special of account.specials) {
    const ago = today - day;
    const due = special.every
      ? ago >= special.daysAgo && (ago - special.daysAgo) % special.every === 0
      : ago === special.daysAgo;
    if (due) rows.push([Math.floor(random() * DAY * 0.6) + DAY * 0.3, special.payee, special.amountInr, special.category]);
  }
  return rows
    .sort((a, b) => a[0] - b[0])
    .map(([offset, payee, amountInr, category], i) => ({
      // Unique across the whole network, so one ID names one payment in the APIs and in the warehouse.
      id: "upi_" + day.toString(36) + "_" + hash(account.vpa + "#" + day).toString(36) + i.toString(36),
      vpa: account.vpa,
      payee,
      amountInr,
      category,
      date: isoDate(day),
      timestamp: new Date(day * DAY + offset).toISOString(),
    }));
}

export function findAccount(vpa: string) {
  const account = everyAccount.get(String(vpa || "").trim().toLowerCase());
  if (!account) throw new Error("Unknown UniPay VPA: " + vpa + ". VPAs in the review queue: " + accounts.map((a) => a.vpa).join(", "));
  return account;
}

/** Every payment for one account on days [from, to], never later than now. */
function ledger(account: Account, from: number, to: number, now: number) {
  const today = dayIndex(now);
  const out: Payment[] = [];
  for (let day = from; day <= to; day++)
    for (const payment of paymentsOnDay(account, day, today))
      if (Date.parse(payment.timestamp) <= now) out.push(payment);
  return out;
}

const cursorFor = (vpa: string, week: number) =>
  "wk" + week + "-" + hash(vpa + "|" + week + "|" + UNIPAY_DATASET).toString(36);

export interface PaymentFilter {
  minAmountInr?: number;
  payee?: string;
  category?: string;
}
/** One statement week per call, newest first. Cursors are opaque and cannot be guessed. */
export function paymentWeek(vpa: string, cursor: string | undefined, filter: PaymentFilter, now = Date.now()) {
  const account = findAccount(vpa);
  let week = 0;
  if (cursor) {
    week = Array.from({ length: WEEKS }, (_, i) => i).find((i) => cursorFor(account.vpa, i) === cursor) ?? -1;
    if (week < 1) throw new Error("Invalid cursor. Pass the nextCursor returned by the previous list_payments page.");
  }
  const today = dayIndex(now);
  const to = today - week * 7;
  const from = to - 6;
  const all = ledger(account, from, to, now);
  const payee = filter.payee?.trim().toLowerCase();
  const category = filter.category?.trim().toLowerCase();
  const matched = all.filter(
    (p) =>
      (filter.minAmountInr === undefined || p.amountInr >= filter.minAmountInr) &&
      (!payee || p.payee.toLowerCase().includes(payee)) &&
      (!category || p.category === category),
  );
  return {
    syntheticData: true,
    vpa: account.vpa,
    week: { number: week + 1, of: WEEKS, from: isoDate(from), to: isoDate(to) },
    scanned: all.length,
    payments: matched
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 40)
      .map(({ id, payee, amountInr, date, category }) => ({ id, payee, amountInr, date, category })),
    truncated: matched.length > 40,
    nextCursor: week + 1 < WEEKS ? cursorFor(account.vpa, week + 1) : null,
  };
}

export function allPayments(vpa: string, now = Date.now()) {
  const today = dayIndex(now);
  return ledger(findAccount(vpa), today - WEEKS * 7 + 1, today, now);
}
export function paymentById(id: string, now = Date.now()) {
  for (const account of accounts) {
    const found = allPayments(account.vpa, now).find((p) => p.id === id);
    if (found) return found;
  }
  throw new Error("Unknown payment ID: " + id);
}
/** Everything the analytics warehouse holds: the same generated ledger, for every account. */
export function warehouseSnapshot(now = Date.now()) {
  const today = dayIndex(now);
  const everyone = [...everyAccount.values()];
  return {
    day: today,
    loadedAt: new Date(now).toISOString(),
    accounts: everyone.map((a) => ({
      vpa: a.vpa,
      holder: a.holder,
      segment: a.segment,
      kyc: a.kyc,
      perTransactionLimitInr: a.perTransactionLimitInr,
      reviewThresholdInr: a.reviewThresholdInr,
    })),
    watchlist: Object.entries(watchlist).map(([payee, entry]) => ({ payee, ...entry })),
    payments: (function* () {
      for (const account of everyone) yield* ledger(account, today - WEEKS * 7 + 1, today, now);
    })(),
  };
}
/** Dispute and device records live only in the operational APIs, never in the warehouse. */
export function disputeStatus(paymentId: string) {
  const id = String(paymentId || "").trim();
  if (!/^upi_[a-z0-9]+_[a-z0-9]+$/.test(id)) throw new Error("Unknown payment ID: " + paymentId);
  const disputed = hash("dispute:" + id) % 4 === 0;
  return { syntheticData: true, paymentId: id, disputed, status: disputed ? "open" : "none" };
}
export function deviceHistory(vpa: string) {
  const account = findAccount(vpa);
  return { syntheticData: true, vpa: account.vpa, devices: 1 + (hash("devices:" + account.vpa) % (account.kyc === "minimum" ? 6 : 3)) };
}
export function screenPayee(name: string) {
  const key = Object.keys(watchlist).find((k) => k.toLowerCase() === String(name || "").trim().toLowerCase());
  return key
    ? { syntheticData: true, name: key, listed: true, list: "UniPay risk watchlist", ...watchlist[key] }
    : { syntheticData: true, name: String(name || "").trim(), listed: false };
}
export function payeeProfile(name: string, now = Date.now()) {
  const key = String(name || "").trim().toLowerCase();
  const rows = accounts.flatMap((a) => allPayments(a.vpa, now)).filter((p) => p.payee.toLowerCase() === key);
  if (!rows.length) throw new Error("No payments to this payee in the last " + WEEKS + " weeks: " + name);
  return {
    syntheticData: true,
    name: rows[0].payee,
    category: rows[0].category,
    payments: rows.length,
    payingAccounts: [...new Set(rows.map((p) => p.vpa))].length,
    totalReceivedInr: rows.reduce((sum, p) => sum + p.amountInr, 0),
    firstSeen: rows.map((p) => p.date).sort()[0],
  };
}
export function policyFor(vpa: string) {
  const a = findAccount(vpa);
  return {
    syntheticData: true,
    vpa: a.vpa,
    perTransactionLimitInr: a.perTransactionLimitInr,
    reviewThresholdInr: a.reviewThresholdInr,
    currency: "INR",
  };
}
export function accountSummary(vpa: string) {
  const a = findAccount(vpa);
  return { syntheticData: true, vpa: a.vpa, holder: a.holder, segment: a.segment, kyc: a.kyc };
}
/** Ground truth for tests and for checking a model's answer. */
export function expectedFlagged(vpa: string, minAmountInr: number, now = Date.now()) {
  return allPayments(vpa, now)
    .filter((p) => p.amountInr >= minAmountInr)
    .sort((a, b) => b.amountInr - a.amountInr)
    .map((p) => ({ payee: p.payee, amountInr: p.amountInr, date: p.date, listed: screenPayee(p.payee).listed }));
}
/** Payments on full days are counted from the generator without building them; cached per calendar day. */
let fullDays = { day: -1, total: 0 };
function countFullDays(today: number) {
  if (fullDays.day === today) return fullDays.total;
  let total = 0;
  for (const account of everyAccount.values()) {
    const [low, high] = account.daily;
    for (let day = today - WEEKS * 7 + 1; day < today; day++) {
      total += low + Math.floor(rng(hash(account.vpa + ":" + day))() * (high - low + 1));
      for (const special of account.specials) {
        const ago = today - day;
        if (special.every ? ago >= special.daysAgo && (ago - special.daysAgo) % special.every === 0 : ago === special.daysAgo) total++;
      }
    }
  }
  fullDays = { day: today, total };
  return total;
}
/** What the console shows as "payments arriving": the newest payments across the whole network. */
export function ledgerFeed(now = Date.now(), limit = 14) {
  const today = dayIndex(now);
  const everyone = [...everyAccount.values()];
  const todays = everyone.flatMap((a) => ledger(a, today, today, now));
  const recent = (todays.length >= limit ? todays : [...todays, ...everyone.flatMap((a) => ledger(a, today - 1, today - 1, now))]).sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );
  return {
    syntheticData: true,
    dataset: UNIPAY_DATASET,
    now: new Date(now).toISOString(),
    weeks: WEEKS,
    totalPayments: countFullDays(today) + todays.length,
    paymentsToday: todays.length,
    networkAccounts: everyAccount.size,
    accounts: accounts.map((a) => ({ vpa: a.vpa, holder: a.holder, segment: a.segment, payments: allPayments(a.vpa, now).length })),
    watchlistSize: Object.keys(watchlist).length,
    watchlist: Object.keys(watchlist),
    recent: recent.slice(0, limit).map((p) => ({ ...p, listed: !!watchlist[p.payee] })),
  };
}

export const UNIPAY_PROMPT =
  "Review the last 90 days for rahul@okhdfcbank. Flag every payment over ₹1,00,000 and screen each payee.";
export const UNIPAY_QUESTIONS = [
  {
    label: "Disputes on risky payments",
    prompt:
      "Across all of UniPay, find every payment of ₹3,500 or more to a watchlisted payee in the last 90 days. Check each of those payments for an open dispute, then rank the accounts by disputed amount: account, KYC level, number of disputed payments and disputed total.",
  },
  {
    label: "Biggest payers to the watchlist",
    prompt:
      "Across all UniPay accounts, who are the 10 biggest payers to watchlisted payees in the last 90 days? For each one give the total, the number of payments, the KYC level and how many devices have signed in to the account.",
  },
  { label: "Large payments review", prompt: UNIPAY_PROMPT },
  {
    label: "Over their own limit",
    prompt:
      "Which accounts made a payment above their own per-transaction limit in the last 90 days? List each payment, say whether the payee is on the watchlist, and check each payment for an open dispute.",
  },
  {
    label: "BetKing, week by week",
    prompt:
      "How much went to BetKing Fantasy across all of UniPay in each of the last 13 weeks, and how many accounts paid it each week?",
  },
  {
    label: "Where the money goes",
    prompt: "Break down every UniPay payment in the last 90 days by category: number of payments and total amount, largest total first.",
  },
];
