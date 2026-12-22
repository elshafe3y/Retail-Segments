import { useMemo, useState, Fragment } from "react";
import {
  ArrowUpDown,
  ArrowRight,
  ChartScatter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FilePlus2,
  Printer,
  Search,
  Users,
} from "lucide-react";
import type { Customer, Group, Result } from "./engine";
import { Cleaning } from "./Import";
import { colors, format, names, reasons, tips, tier, type T } from "./language";
import { download } from "./export";
import type { Session } from "./session";
type Props = { data: Result; t: T };

function Dot({ g }: { g: Group }) {
  return <i className="dot" style={{ background: colors[g] }} />;
}
function Scatter({ data, t }: Props) {
  const { num } = format(t);
  const { dots, maxX, maxY } = useMemo(() => {
    let maxX = 1,
      maxY = 1;
    for (const c of data.customers) {
      maxX = Math.max(maxX, c.recency);
      maxY = Math.max(maxY, c.total);
    }
    const stride = Math.ceil(data.count / 700);
    return {
      dots: data.customers.filter((_, i) => i % stride === 0),
      maxX,
      maxY,
    };
  }, [data]);
  const tick = new Intl.NumberFormat(t("en", "ar-EG-u-nu-latn"), {
    notation: "compact",
  }).format;
  return (
    <article className="panel graph">
      <h3>
        <ChartScatter />
        {t("Spend vs. days since purchase", "الإنفاق مقابل أيام الغياب")}
      </h3>
      <p>
        {t(
          "Spend on a log scale · larger dots mean more orders",
          "الإنفاق بمقياس لوغاريتمي · النقاط الأكبر تعني طلبات أكثر",
        )}
        {dots.length < data.count && t(" · sample", " · عيّنة")}
      </p>
      <svg
        viewBox="0 0 440 202"
        className="plot"
        role="img"
        aria-label={t(
          "Recency and spending by segment",
          "الغياب والإنفاق حسب الشريحة",
        )}
        direction="ltr"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((n) => (
          <g key={n}>
            <path
              d={`M64 ${166 - 150 * n}H422`}
              stroke="currentColor"
              opacity=".16"
              strokeDasharray="4 4"
            />
            <text y={170 - 150 * n} x="53" textAnchor="end">
              {tick(Math.expm1(Math.log1p(maxY) * n))}
            </text>
            <text y="193" x={64 + n * 358} textAnchor="middle">
              {num(Math.round(maxX * n))}
            </text>
          </g>
        ))}
        {dots.map((c) => (
          <circle
            key={c.id}
            cx={64 + (358 * c.recency) / maxX}
            cy={166 - (150 * Math.log1p(c.total)) / Math.log1p(maxY)}
            fill={colors[c.group]}
            r={Math.min(10, 3 + Math.sqrt(c.orders))}
            fillOpacity=".83"
            stroke="var(--card)"
            strokeWidth=".8"
          >
            <title>
              {c.id} · {t(...names[c.group])} · {num(c.total)}
            </title>
          </circle>
        ))}
      </svg>
    </article>
  );
}
function Insights({
  data,
  t,
  filter,
}: Props & { filter: (group: Group) => void }) {
  const { num, money } = format(t);
  const [revenue, setRevenue] = useState(false);
  return (
    <>
      <div className="graphs">
        <article className="panel graph">
          <div className="row">
            <h3>
              <Users />
              {t("Segment mix", "توزيع الشرائح")}
            </h3>
            <div className="switch">
              {[t("Size", "الحجم"), t("Revenue", "الإيراد")].map((s, i) => (
                <button
                  key={i}
                  aria-pressed={revenue === !!i}
                  onClick={() => setRevenue(!!i)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="bars">
            {data.segments.map((s) => (
              <button key={s.group} onClick={() => filter(s.group)}>
                <span>{t(...names[s.group])}</span>
                <i>
                  <i
                    style={{
                      width:
                        100 * (revenue ? s.share : s.count / data.count) + "%",
                      background: colors[s.group],
                    }}
                  />
                </i>
                <b>{revenue ? num(100 * s.share) + "%" : num(s.count)}</b>
              </button>
            ))}
          </div>
        </article>
        <Scatter t={t} data={data} />
      </div>
      <section className="strategy">
        <h2>{t("Segment playbook", "خطط الشرائح")}</h2>
        <div className="three">
          {data.segments.map((s) => (
            <article className="panel cohort" key={s.group}>
              <h3>
                <Dot g={s.group} />
                {t(...names[s.group])}
                <span>{num(s.count)}</span>
              </h3>
              <div className="numbers">
                {[
                  [t("Revenue", "حصة الإيراد"), num(s.share * 100) + "%"],
                  [t("Avg. order", "متوسط الطلب"), money(s.aov)],
                  [t("Days away", "أيام الغياب"), num(s.days)],
                ].map(([key, val]) => (
                  <div key={key}>
                    <small>{key}</small>
                    <strong>{val}</strong>
                  </div>
                ))}
              </div>
              <p>{t(...tips[s.group])}</p>
              <button onClick={() => filter(s.group)}>
                {t("View customers", "عرض العملاء")}
                <ArrowRight className="flip" />
              </button>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
function Explanation({ c, data, t }: { c: Customer } & Props) {
  const s = data.segments.find((g) => g.group === c.group)!;
  const { num, money } = format(t);
  const [life, setLife] = useState("");
  return (
    <div className="explain">
      <h3>
        {t(...names[c.group])} · <bdi>{c.id}</bdi>
      </h3>
      <p>{t(...reasons[c.group])}</p>
      <div className="numbers">
        {[
          [t("Days away", "أيام الغياب"), num(c.recency), num(s.days)],
          [t("Orders", "الطلبات"), num(c.orders), num(s.orders / s.count)],
          [t("Spend", "الإنفاق"), money(c.total), money(s.total / s.count)],
        ].map(([key, v, avg]) => (
          <div key={key}>
            <small>{key}</small>
            <strong>{v}</strong>
            <small>
              {t("Segment avg.", "متوسط الشريحة")} {avg}
            </small>
          </div>
        ))}
      </div>
      <p>
        {t("Inactivity risk", "خطر الانقطاع")} <b>{c.risk}/100</b> ·{" "}
        {t(
          "Relative rank by days away, not a churn probability.",
          "ترتيب نسبي للغياب وليس احتمالًا لترك المتجر.",
        )}
      </p>
      <p>{t(...tips[c.group])}</p>
      <label>
        {t(
          "Estimate lifetime revenue (CLV) · enter assumed lifetime in months",
          "تقدير قيمة العميل طوال العلاقة · أدخل مدة العلاقة المفترضة بالأشهر",
        )}
        <input
          type="number"
          min="1"
          step="1"
          value={life}
          onChange={(e) => setLife(e.target.value)}
        />
      </label>
      {Number.isSafeInteger(+life) && +life > 0 && (
        <p>
          {t("Estimated CLV", "القيمة التقديرية")}{" "}
          <b>
            {money(
              (((c.total / (data.last - data.first + 1)) * 365.25) / 12) *
                Number(life),
            )}
          </b>{" "}
          ·{" "}
          {t(
            "Assumes the same daily spend as the full file period.",
            "بافتراض ثبات الإنفاق اليومي المحسوب على كامل فترة الملف.",
          )}
        </p>
      )}
    </div>
  );
}
type Sort = "id" | "orders" | "total" | "recency" | "aov" | "risk";
const limit = 12;
export default function Dashboard({
  data,
  t,
  start,
  demo,
  session,
}: Props & { start: () => void; demo: boolean; session: Session }) {
  const { num, money, date } = format(t);
  const [group, setGroup] = useState<Group | "">("");
  const [level, setLevel] = useState("");
  const [query, search] = useState("");
  const [page, go] = useState(0);
  const [sort, order] = useState<Sort>("total");
  const [asc, direction] = useState(false);
  const [expanded, expand] = useState("");
  function reset() {
    go(0);
    expand("");
  }
  function filter(g: Group) {
    reset();
    setGroup(g);
    search("");
    setLevel("");
    document.getElementById("customers")?.scrollIntoView();
  }
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const collator = new Intl.Collator(undefined, { numeric: true });
    return data.customers
      .filter(
        (c) =>
          (!group || c.group === group) &&
          (!level || c.tier === Number(level)) &&
          c.id.toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          (asc ? 1 : -1) *
          (sort === "id" ? collator.compare(a.id, b.id) : a[sort] - b[sort]),
      );
  }, [data, group, level, query, sort, asc]);
  const tiers = useMemo(() => {
    const counts = Array<number>(data.k).fill(0);
    for (const c of data.customers) counts[c.tier]++;
    return counts;
  }, [data]);
  const columns: Record<Sort, string> = {
    id: t("Customer ID", "معرّف العميل"),
    orders: t("Orders", "الطلبات"),
    total: t("Spend", "الإنفاق"),
    recency: t("Days away", "أيام الغياب"),
    aov: t("Avg. order", "متوسط الطلب"),
    risk: t("Risk / 100", "الخطر من 100"),
  };
  const exportButton = session.entitlements.csv && (
    <button
      className="primary"
      disabled={!rows.length}
      onClick={() => download(rows, data.k, t, session.plan === "free")}
    >
      <Download />
      {t("Export CSV", "تصدير CSV")} ({num(rows.length)})
    </button>
  );
  const skipped =
    Object.values(data.report).reduce((a, b) => a + b, 0) -
    data.report.accepted;
  return (
    <main className="frame dashboard" data-plan={session.plan}>
      <div className="row heading">
        <div>
          <div className="eyebrow">
            <i />
            {demo
              ? t("Demo data · GBP", "بيانات تجريبية · جنيه إسترليني")
              : t("Your CSV · original currency", "ملفك · العملة الأصلية")}
          </div>
          <h1>{t("Customer overview", "نظرة على عملائك")}</h1>
          <p>
            {date(data.first)} — {date(data.last)}
          </p>
        </div>
        <div className="actions">
          <button className="secondary" onClick={start}>
            <FilePlus2 />
            {t("New file", "ملف جديد")}
          </button>
          {session.entitlements.print && (
            <button className="secondary" onClick={() => window.print()}>
              <Printer />
              {t("Print report", "طباعة التقرير")}
            </button>
          )}
          {exportButton}
        </div>
      </div>
      <p className="model-line" role="status">
        {data.model ? (
          <>
            {t("Model", "النموذج")} ·{" "}
            <bdi>
              {data.model.name} v{data.model.version}
            </bdi>
          </>
        ) : (
          <strong>
            {t(
              "Local estimate · Model unavailable",
              "تقدير محلي · تعذّر الاتصال بالنموذج",
            )}{" "}
            · K-Means
          </strong>
        )}
        {" · "}
        <bdi>K = {data.k}</bdi>
        {" · "}
        {data.model
          ? t("Test silhouette", "معامل الفصل للاختبار")
          : t("Local silhouette", "معامل الفصل المحلي")}{" "}
        {data.score?.toFixed(3) ?? "—"}
      </p>
      {session.plan === "free" && (
        <p className="allowance">
          {t(
            "Exports include a Segmenta Free watermark.",
            "تحمل الصادرات علامة Segmenta Free.",
          )}{" "}
          <a className="upgrade" href="#pricing">
            {t("Upgrade", "ترقية الخطة")}
          </a>
        </p>
      )}
      <details className="quality" open={skipped > 0 && !demo}>
        <summary>
          {num(data.report.accepted)} {t("purchase rows", "سطر شراء")} ·{" "}
          {num(skipped)} {t("excluded", "مستبعد")}
        </summary>
        <Cleaning report={data.report} t={t} />
        <p>
          {t(
            "Review your file and date order if unexpected rows were excluded. Cancelled invoices start with C.",
            "راجع الملف وترتيب التاريخ إذا استُبعدت صفوف بالخطأ. تبدأ الفواتير الملغاة بحرف C.",
          )}
        </p>
      </details>
      <div className="panel totals">
        {[
          [t("Customers", "العملاء"), num(data.count)],
          [t("Revenue", "الإيراد"), money(data.total)],
          [t("Orders", "الطلبات"), num(data.orders)],
          [t("Average order", "متوسط الطلب"), money(data.aov)],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <section className="panel model">
        <h3>{t("Purchase value tiers", "فئات قيمة المشتريات")} · K-Means</h3>
        <div className="cleaning">
          {tiers.map((n, j) => (
            <span key={j}>
              {tier(t, j, data.k)} <b>{num(n)}</b>
            </span>
          ))}
        </div>
        <p>
          {data.score === null
            ? t(
                "Too few distinct purchase patterns for a reliable split.",
                "لا توجد أنماط شراء مختلفة كافية للتقسيم.",
              )
            : t(
                "Grouped by spend, quantity, orders and average order value.",
                "حسب الإنفاق والكمية وعدد الطلبات ومتوسط قيمتها.",
              ) +
              " · " +
              num(data.sampled) +
              " " +
              t("customers used for fitting", "عميل في عينة التدريب")}
        </p>
        {demo && (
          <details className="benchmark">
            <summary>
              {t(
                "Compare with the full Online Retail dataset",
                "قارن بمجموعة بيانات Online Retail الكاملة",
              )}
            </summary>
            <p>
              {t(
                "The original model used 4,338 customers and selected two tiers. High-Value Customers accounted for 89% of revenue. Its test silhouette was 0.420.",
                "اختار النموذج الأصلي فئتين من بين 4,338 عميلًا. شكّل العملاء مرتفعو القيمة 89% من الإيراد، وسجّل معامل الفصل على بيانات الاختبار 0.420.",
              )}
            </p>
          </details>
        )}
      </section>
      <Insights t={t} data={data} filter={filter} />
      <section id="customers">
        <div className="row">
          <h2>{t("Customers", "العملاء")}</h2>
          {exportButton}
        </div>
        <p>
          {t(
            "Select a customer to compare recency, frequency and spend with their segment. Days away are measured from the last date in this file.",
            "اختر عميلًا لمقارنة غيابه وعدد طلباته وإنفاقه مع شريحته. تُحسب أيام الغياب من آخر تاريخ في الملف.",
          )}
        </p>
        <div className="filters">
          <label>
            <Search size={17} />
            <input
              aria-label={columns.id}
              placeholder={t("Search customer ID", "ابحث بمعرّف العميل")}
              value={query}
              onChange={(e) => {
                reset();
                search(e.target.value);
              }}
            />
          </label>
          <select
            aria-label={t("Segment", "الشريحة")}
            value={group}
            onChange={(e) => {
              reset();
              setGroup(e.target.value as Group | "");
            }}
          >
            <option value="">{t("All segments", "كل الشرائح")}</option>
            {data.segments.map((s) => (
              <option key={s.group} value={s.group}>
                {t(...names[s.group])}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Value tier", "فئة القيمة")}
            value={level}
            onChange={(e) => {
              reset();
              setLevel(e.target.value);
            }}
          >
            <option value="">{t("All value tiers", "كل فئات القيمة")}</option>
            {tiers.map((_, i) => (
              <option key={i} value={i}>
                {tier(t, i, data.k)}
              </option>
            ))}
          </select>
        </div>
        <div className="mobile-sort">
          <select
            aria-label={t("Sort by", "ترتيب حسب")}
            value={sort}
            onChange={(e) => {
              reset();
              order(e.target.value as Sort);
            }}
          >
            {Object.entries(columns).map(([k, v]) => (
              <option value={k} key={k}>
                {t("Sort by", "ترتيب حسب")} · {v}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              reset();
              direction(!asc);
            }}
          >
            {asc ? t("Ascending ↑", "تصاعدي ↑") : t("Descending ↓", "تنازلي ↓")}
          </button>
        </div>
        <div className="panel table">
          <table>
            <thead>
              <tr>
                {(
                  [
                    "id",
                    "group",
                    "tier",
                    "recency",
                    "orders",
                    "total",
                    "aov",
                    "risk",
                  ] as const
                ).map((k) =>
                  k === "group" || k === "tier" ? (
                    <th key={k}>
                      {k === "tier"
                        ? t("Value tier", "فئة القيمة")
                        : t("Segment", "الشريحة")}
                    </th>
                  ) : (
                    <th
                      key={k}
                      aria-sort={
                        sort === k ? (asc ? "ascending" : "descending") : "none"
                      }
                    >
                      <button
                        onClick={() => {
                          reset();
                          order(k);
                          direction(sort === k ? !asc : false);
                        }}
                      >
                        {columns[k]}
                        {sort === k ? (
                          asc ? (
                            " ↑"
                          ) : (
                            " ↓"
                          )
                        ) : (
                          <ArrowUpDown size={13} />
                        )}
                      </button>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * limit, (page + 1) * limit).map((c) => (
                <Fragment key={c.id}>
                  <tr
                    className="person"
                    onClick={() => expand(expanded === c.id ? "" : c.id)}
                  >
                    <td>
                      <button aria-expanded={expanded === c.id}>
                        <ChevronDown size={14} />
                        <bdi>{c.id}</bdi>
                      </button>
                    </td>
                    <td>
                      <Dot g={c.group} />
                      {t(...names[c.group])}
                    </td>
                    <td>{tier(t, c.tier, data.k)}</td>
                    <td data-label={columns.recency}>{num(c.recency)}</td>
                    <td data-label={columns.orders}>{num(c.orders)}</td>
                    <td data-label={columns.total}>{money(c.total)}</td>
                    <td data-label={columns.aov}>{money(c.aov)}</td>
                    <td data-label={columns.risk}>{c.risk}</td>
                  </tr>
                  {expanded === c.id && (
                    <tr>
                      <td colSpan={8} className="detail">
                        <Explanation c={c} data={data} t={t} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length ? (
          <p role="status">
            {t(
              "No matches. Try another ID or clear the filters.",
              "لا توجد نتائج. جرّب معرّفًا آخر أو أزِل عوامل التصفية.",
            )}
          </p>
        ) : (
          <div className="pager">
            <button
              aria-label={t("Previous", "السابق")}
              disabled={!page}
              onClick={() => go(page - 1)}
            >
              <ChevronLeft className="flip" />
            </button>
            {page + 1} / {Math.ceil(rows.length / limit)}
            <button
              aria-label={t("Next", "التالي")}
              disabled={(page + 1) * limit >= rows.length}
              onClick={() => go(page + 1)}
            >
              <ChevronRight className="flip" />
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
