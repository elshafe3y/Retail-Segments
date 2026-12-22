import type { Group, Report } from "./engine";
export type T = (english: string, arabic: string) => string;
export const names: Record<Group, [string, string]> = {
  champions: ["Champions", "الأبطال"],
  loyal: ["Loyal", "الأوفياء"],
  potential: ["Potential", "الواعدون"],
  risk: ["At risk", "معرّضون للفقد"],
  sleep: ["Hibernating", "الخاملون"],
  lost: ["Lost", "المنقطعون"],
};
export const tips: Record<Group, [string, string]> = {
  champions: [
    "Thank them personally and offer early access to a new collection.",
    "اشكرهم برسالة شخصية وامنحهم أولوية الوصول إلى المنتجات الجديدة.",
  ],
  loyal: [
    "Invite them to a loyalty programme with a reward on their next order.",
    "ادعهم لبرنامج ولاء مع مكافأة على الطلب القادم.",
  ],
  potential: [
    "Recommend best-sellers related to their last order and offer free shipping.",
    "اقترح منتجات رائجة تكمل طلبهم السابق مع شحن مجاني.",
  ],
  risk: [
    "Send a personal check-in with a time-limited welcome-back voucher.",
    "اسأل عن تجربتهم وأرسل لهم قسيمة عودة محدودة المدة.",
  ],
  sleep: [
    "Show what’s new in their favourite category with a simple reminder.",
    "ذكّرهم بالمنتجات الجديدة في فئتهم المفضلة.",
  ],
  lost: [
    "Try one win-back offer. Pause outreach if they don’t respond.",
    "جرّب عرض عودة واحدًا وتوقف عن المراسلة إذا لم يستجيبوا.",
  ],
};
export const reasons: Record<Group, [string, string]> = {
  champions: [
    "Recent repeat buyers who rank highly in both orders and spending.",
    "عملاء اشتروا مؤخرًا وتكررت طلباتهم وارتفع إنفاقهم.",
  ],
  loyal: [
    "Repeat buyers with above-average order or spending ranks who are still active.",
    "عملاء نشطون تكررت مشترياتهم ويحتلون مرتبة متقدمة في عدد الطلبات أو الإنفاق.",
  ],
  potential: [
    "Active buyers still building a repeat purchase history.",
    "عملاء نشطون لا تزال علاقتهم بالمتجر في بدايتها.",
  ],
  risk: [
    "Previously strong order or spending ranks, with a long gap since purchase.",
    "سجل مشتريات أو إنفاق قوي مع غياب طويل منذ آخر طلب.",
  ],
  sleep: [
    "Buyers who have gone quiet with limited previous activity.",
    "عملاء قلّ نشاطهم بعد عدد محدود من المشتريات.",
  ],
  lost: [
    "Among the longest inactive, without a strong repeat purchase history.",
    "من أطول العملاء غيابًا دون سجل قوي من الطلبات المتكررة.",
  ],
};
export const colors: Record<Group, string> = {
  champions: "#9373ec",
  loyal: "#fe632e",
  potential: "#42b99b",
  risk: "#ecac23",
  sleep: "#f59497",
  lost: "#808598",
};
export function tier(t: T, j: number, k: number) {
  if (k === 1) return t("Single group", "مجموعة واحدة");
  if (j === 0) return t("Low-Value Customers", "عملاء منخفضو القيمة");
  if (j === k - 1) return t("High-Value Customers", "عملاء مرتفعو القيمة");
  return t("Mid-value tier", "شريحة متوسطة القيمة") + " " + (j + 1) + " / " + k;
}
export const issues: Record<keyof Report, [string, string]> = {
  empty: ["Empty rows", "صفوف فارغة"],
  duplicate: ["Exact duplicates", "صفوف مكررة"],
  missing: ["Missing customer or order ID", "معرّف العميل أو الطلب مفقود"],
  returns: ["Returns or cancellations", "مرتجعات أو طلبات ملغاة"],
  date: ["Invalid dates", "تواريخ غير صالحة"],
  invalid: [
    "Missing, zero or invalid values",
    "قيم مفقودة أو صفرية أو غير صالحة",
  ],
  broken: ["Malformed rows", "صفوف بتنسيق خاطئ"],
  accepted: ["Valid purchases", "مشتريات صالحة"],
};
export function format(t: T) {
  const locale = t("en-GB", "ar-EG-u-nu-latn");
  const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
    .format;
  const money = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format;
  const date = (day: number) =>
    new Date(day * 86400000).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return { num, money, date };
}
