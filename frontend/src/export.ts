import Papa from "papaparse";
import type { Customer } from "./engine";
import { names, tier, type T } from "./language.ts";
export function csv(rows: Customer[], k: number, t: T, watermark = true) {
  return (
    "\uFEFF" +
    Papa.unparse(
      [
        [
          t("Customer ID", "معرّف العميل"),
          t("Segment", "الشريحة"),
          t("Value tier", "فئة القيمة"),
          t("Recency (days)", "الغياب بالأيام"),
          t("TotalOrders", "عدد الطلبات"),
          t("TotalSpent", "الإنفاق"),
          t("TotalQuantity", "الكمية"),
          t("AvgOrderValue", "متوسط الطلب"),
          t("Inactivity rank (0-100)", "رتبة الغياب من 100"),
          ...(watermark ? [t("Export plan", "خطة التصدير")] : []),
        ],
        ...rows.map((c) => [
          c.id,
          t(...names[c.group]),
          tier(t, c.tier, k),
          c.recency,
          c.orders,
          c.total.toFixed(2),
          c.quantity,
          c.aov.toFixed(2),
          c.risk,
          ...(watermark ? ["Segmenta Free"] : []),
        ]),
      ],
      { escapeFormulae: true },
    )
  );
}
export function download(
  rows: Customer[],
  k: number,
  t: T,
  watermark: boolean,
) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv(rows, k, t, watermark)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "segmenta-customers.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
