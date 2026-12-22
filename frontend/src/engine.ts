import type { Prediction, PurchaseTotals } from "./model.ts";
export type Features = {
  total: number;
  quantity: number;
  orders: number;
  aov: number;
};
export const fields = [
  "id",
  "date",
  "invoice",
  "qty",
  "price",
  "amount",
] as const;
export type Field = (typeof fields)[number];
export type Mapping = Record<Field, number>;
const aliases = {
  id: [
    "customerid",
    "customer",
    "clientid",
    "customername",
    "customeremail",
    "email",
    "userid",
    "buyerid",
    "client",
    "رقمالعميل",
    "معرفالعميل",
    "العميل",
  ],
  date: [
    "invoicedate",
    "orderdate",
    "date",
    "purchasedate",
    "transactiondate",
    "createdat",
    "timestamp",
    "تاريخالفاتورة",
    "التاريخ",
    "تاريخالطلب",
  ],
  invoice: [
    "invoiceno",
    "invoiceid",
    "invoicenumber",
    "invoice",
    "orderno",
    "orderid",
    "ordernumber",
    "order",
    "transactionid",
    "رقمالطلب",
    "رقمالفاتورة",
    "الفاتورة",
  ],
  qty: [
    "quantity",
    "qty",
    "units",
    "count",
    "items",
    "الكمية",
    "كمية",
    "العدد",
  ],
  price: [
    "unitprice",
    "price",
    "priceperunit",
    "itemprice",
    "السعر",
    "سعرالوحدة",
  ],
  amount: [
    "amount",
    "total",
    "totalprice",
    "revenue",
    "sales",
    "ordertotal",
    "totalamount",
    "linetotal",
    "subtotal",
    "المبلغ",
    "الإجمالي",
    "الاجمالي",
  ],
};
export function detect(headers: string[]) {
  const keys = headers.map((h) =>
    h
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0640]/g, "")
      .replace(/[^\p{L}\d]/gu, ""),
  );
  const m = {} as Mapping;
  for (const f of fields)
    m[f] = aliases[f].map((a) => keys.indexOf(a)).find((i) => i >= 0) ?? -1;
  if (m.amount >= 0 && m.qty < 0) m.price = -1;
  else if (m.price >= 0) m.amount = -1;
  return m;
}
export function valid(m: Mapping) {
  const used = fields.map((f) => m[f]).filter((i) => i >= 0);
  return (
    m.id >= 0 &&
    m.date >= 0 &&
    m.invoice >= 0 &&
    m.amount >= 0 !== m.price >= 0 &&
    (m.qty >= 0 || m.amount >= 0) &&
    new Set(used).size === used.length
  );
}
export const groups = [
  "champions",
  "loyal",
  "potential",
  "risk",
  "sleep",
  "lost",
] as const;
export type Group = (typeof groups)[number];
export type Customer = Features & {
  id: string;
  recency: number;
  group: Group;
  tier: number;
  risk: number;
};
export function classify(
  r: number,
  f: number,
  m: number,
  orders: number,
): Group {
  if (r <= 0.2) return orders > 1 && (f >= 0.6 || m >= 0.6) ? "risk" : "lost";
  if (r <= 0.4) return (orders > 1 && f >= 0.5) || m >= 0.65 ? "risk" : "sleep";
  if (orders > 1 && r >= 0.7 && f >= 0.6 && m >= 0.6) return "champions";
  if (orders > 1 && (f >= 0.5 || m >= 0.7)) return "loyal";
  return "potential";
}
// Mid-ranks keep ties together, including datasets with only single-order buyers.
function ranks(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b),
    result = new Map<number, number>();
  for (let start = 0; start < sorted.length;) {
    let end = start + 1;
    while (sorted[end] === sorted[start]) end++;
    result.set(sorted[start], (start + end) / (2 * sorted.length));
    start = end;
  }
  return (x: number) => result.get(x)!;
}
export type DateOrder = "DMY" | "MDY";
function digits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) & 15),
  );
}
function dateNumber(value: string, order: DateOrder) {
  const parts =
    /^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})(?:[ T](?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d| [AP]M)?)?$/i.exec(
      digits(value),
    );
  if (!parts) return NaN;
  const [a, b, c] = parts.slice(1).map(Number);
  const [year, month, day] =
    parts[1].length === 4 ? [a, b, c] : order === "DMY" ? [c, b, a] : [c, a, b];
  const time = Date.UTC(year, month - 1, day),
    d = new Date(time);
  return year >= 1000 &&
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
    ? time / 86400000
    : NaN;
}
function numeric(s: string) {
  const v = digits(s)
    .replace(/^[£$€]\s*/, "")
    .replaceAll("٫", ".")
    .replaceAll("٬", ",");
  return /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(v)
    ? Number(v.replaceAll(",", ""))
    : NaN;
}
export const emptyReport = () => ({
  empty: 0,
  duplicate: 0,
  missing: 0,
  returns: 0,
  invalid: 0,
  date: 0,
  broken: 0,
  accepted: 0,
});
export type Report = ReturnType<typeof emptyReport>;
export function aggregate(m: Mapping, width: number, order: DateOrder = "DMY") {
  const report = emptyReport(),
    seen = new Set<string>();
  const buyers = new Map<
    string,
    { orders: Set<string>; quantity: number; total: number; last: number }
  >();
  let first = Infinity,
    last = -Infinity;
  function add(raw: string[], broken = false) {
    const row = raw.map((x) => x.trim());
    if (!row.some(Boolean)) {
      report.empty++;
      return;
    }
    if (broken || row.length !== width) {
      report.broken++;
      return;
    }
    const key = JSON.stringify(raw);
    if (seen.has(key)) {
      report.duplicate++;
      return;
    }
    seen.add(key);
    const id = row[m.id],
      invoice = row[m.invoice];
    if (!id || !invoice) {
      report.missing++;
      return;
    }
    const qty = m.qty < 0 ? 1 : numeric(row[m.qty]),
      price = numeric(row[m.price >= 0 ? m.price : m.amount]);
    if (/^c/i.test(invoice) || qty < 0 || price < 0) {
      report.returns++;
      return;
    }
    const value = m.amount >= 0 ? price : price * qty;
    if (
      !(qty > 0 && price > 0) ||
      !Number.isFinite(qty + value) ||
      qty > Number.MAX_SAFE_INTEGER ||
      value > Number.MAX_SAFE_INTEGER
    ) {
      report.invalid++;
      return;
    }
    const date = dateNumber(row[m.date], order);
    if (!Number.isFinite(date)) {
      report.date++;
      return;
    }
    const buyer = buyers.get(id) ?? {
      orders: new Set<string>(),
      quantity: 0,
      total: 0,
      last: date,
    };
    buyer.orders.add(invoice);
    buyer.quantity += qty;
    buyer.total += value;
    buyer.last = Math.max(buyer.last, date);
    buyers.set(id, buyer);
    first = Math.min(first, date);
    last = Math.max(last, date);
    report.accepted++;
  }
  function features(): PurchaseTotals[] {
    return Array.from(buyers.values(), (b) => [
      b.total,
      b.quantity,
      b.orders.size,
    ]);
  }
  function finish(prediction: Prediction) {
    seen.clear();
    if (!buyers.size) return null;
    const rows = Array.from(buyers, ([id, b]) => ({
      id,
      quantity: b.quantity,
      total: b.total,
      orders: b.orders.size,
      aov: b.total / b.orders.size,
      recency: last - b.last,
    }));
    const r = ranks(rows.map((c) => -c.recency)),
      f = ranks(rows.map((c) => c.orders)),
      money = ranks(rows.map((c) => c.total));
    // Every label comes from the trained K-Means behind /api/segment; the
    // browser only aggregates the file into purchase totals.
    const k = prediction.model.k,
      score = prediction.model.silTest,
      sampled = prediction.model.trainCustomers,
      labels = prediction.segments.map((s) => (s === "high" ? 1 : 0));
    const customers: Customer[] = rows.map((c, i) => ({
      ...c,
      tier: labels[i],
      risk: Math.round(100 * (1 - r(-c.recency))),
      group: classify(r(-c.recency), f(c.orders), money(c.total), c.orders),
    }));
    const totals = summarize(customers);
    const segments = groups.flatMap((group) => {
      const subset = customers.filter((c) => c.group === group);
      if (!subset.length) return [];
      const stats = summarize(subset);
      return [{ group, ...stats, share: stats.total / totals.total }];
    });
    return {
      customers,
      segments,
      model: prediction.model,
      k,
      score,
      sampled,
      first,
      last,
      report,
      ...totals,
    };
  }
  return {
    report,
    add,
    finish,
    features,
    get count() {
      return buyers.size;
    },
  };
}
function summarize(rows: Customer[]) {
  let total = 0,
    orders = 0,
    days = 0;
  for (const c of rows) {
    total += c.total;
    orders += c.orders;
    days += c.recency;
  }
  return {
    count: rows.length,
    orders,
    total,
    aov: total / orders,
    days: days / rows.length,
  };
}
export type Result = NonNullable<
  ReturnType<ReturnType<typeof aggregate>["finish"]>
>;
