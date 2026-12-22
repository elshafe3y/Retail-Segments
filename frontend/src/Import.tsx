import { useRef, useState } from "react";
import {
  UploadCloud,
  FileSpreadsheet,
  Play,
  ArrowRight,
  ArrowLeft,
  Download,
  AlertCircle,
} from "lucide-react";
import {
  fields,
  valid,
  type Field,
  type DateOrder,
  type Mapping,
  type Report,
} from "./engine";
import type { Job, Reply } from "./worker";
import { issues, type T } from "./language";
import { Privacy } from "./Home";
export type Preview = Extract<Reply, { type: "preview" }> & {
  order?: DateOrder;
};
export type Failure = Extract<Reply, { type: "error" }>;
export function Cleaning({ report, t }: { report: Report; t: T }) {
  return (
    <div className="cleaning">
      {(Object.keys(issues) as (keyof Report)[]).map(
        (k) =>
          report[k] > 0 && (
            <span key={k}>
              {t(...issues[k])} <b>{report[k]}</b>
            </span>
          ),
      )}
    </div>
  );
}
const labels: Record<Field, [string, string]> = {
  id: ["Customer ID", "معرّف العميل"],
  date: ["Order date", "تاريخ الطلب"],
  invoice: ["Order ID", "رقم الطلب"],
  qty: ["Quantity", "الكمية"],
  price: ["Unit price", "سعر الوحدة"],
  amount: ["Line amount", "إجمالي السطر"],
};
function Alert({ failure, t }: { failure: Failure; t: T }) {
  const errors = {
    size: t(
      "The CSV exceeds 4.5 MB. Remove unused columns or shorten the date range.",
      "حجم الملف يتجاوز 4.5 ميغابايت. احذف الأعمدة غير المستخدمة أو قلّل الفترة الزمنية.",
    ),
    empty: t(
      "No data found. Include column headers and at least one purchase.",
      "الملف فارغ. أضف أسماء الأعمدة وعملية شراء واحدة على الأقل.",
    ),
    format: t(
      "Choose a CSV with column headers, separated by commas, semicolons or tabs.",
      "اختر ملف CSV بعناوين أعمدة مفصولة بفاصلة أو فاصلة منقوطة أو علامة جدولة.",
    ),
    read: t(
      "Couldn’t read the data. Try again or save your CSV with UTF-8 encoding.",
      "تعذّرت قراءة البيانات. حاول مجددًا أو احفظ ملف CSV بترميز UTF-8.",
    ),
    noSales: t(
      "No valid purchases. Check the columns, date format and positive amounts.",
      "لا توجد مشتريات صالحة. تأكد من الأعمدة وصيغة التاريخ ووجود مبالغ موجبة.",
    ),
    model: t(
      "The segmentation model is unreachable. Check that the server is running, then try again.",
      "تعذّر الوصول إلى نموذج التحليل. تأكد من تشغيل الخادم ثم حاول مجددًا.",
    ),
  };
  return (
    <div role="alert" className="alert">
      <AlertCircle size={18} />
      <div>
        {errors[failure.error]}{" "}
        {failure.report && <Cleaning report={failure.report} t={t} />}
      </div>
    </div>
  );
}
function MappingForm({
  t,
  preview,
  file,
  run,
}: {
  t: T;
  preview: Preview;
  file: File;
  run: (job: Job) => void;
}) {
  const { headers, example } = preview;
  const [m, set] = useState(preview.mapping);
  const [order, changeOrder] = useState<DateOrder>(preview.order ?? "DMY");
  function select(f: Field, col: number) {
    const next = { ...m, [f]: col };
    if (f === "amount" && col >= 0) next.price = -1;
    if (f === "price" && col >= 0) next.amount = -1;
    set(next);
  }
  const missing = fields.filter(
    (f) =>
      m[f] < 0 &&
      (["id", "date", "invoice"].includes(f) || (f === "qty" && m.amount < 0)),
  );
  function warning(m: Mapping) {
    if (missing.length)
      return (
        t("Map the required fields — ", "حدّد الأعمدة المطلوبة — ") +
        missing.map((f) => t(...labels[f])).join(", ")
      );
    if (m.amount < 0 && m.price < 0)
      return t(
        "Select unit price or line amount.",
        "حدّد سعر الوحدة أو إجمالي السطر.",
      );
    return t("Use each column only once.", "اختر كل عمود مرة واحدة فقط.");
  }
  return (
    <>
      <div className="file">
        <FileSpreadsheet />
        <bdi>{file.name}</bdi>
      </div>
      <p>
        {t(
          "Match each field to a column. Choose either unit price with quantity or a line amount.",
          "طابق الحقول بالأعمدة. اختر سعر الوحدة مع الكمية أو إجمالي السطر.",
        )}
      </p>
      <div className="maps">
        {fields.map((f) => (
          <label key={f}>
            {t(...labels[f])}
            <select
              value={m[f]}
              onChange={(e) => select(f, Number(e.target.value))}
            >
              <option value={-1}>{t("Not mapped", "غير محدد")}</option>
              {headers.map((h, i) => (
                <option value={i} key={i}>
                  {i + 1} · {h}
                </option>
              ))}
            </select>
            <small dir="auto">{example[m[f]] || "—"}</small>
          </label>
        ))}
      </div>
      <label>
        {t("Date order", "ترتيب التاريخ")}
        <select
          value={order}
          onChange={(e) => changeOrder(e.target.value as DateOrder)}
        >
          <option value="DMY">
            {t("Day / month / year", "يوم / شهر / سنة")}
          </option>
          <option value="MDY">
            {t("Month / day / year", "شهر / يوم / سنة")}
          </option>
        </select>
      </label>
      <p className="hint">
        {t(
          "ISO dates work with both settings. Use one currency and a decimal point. Returns and cancelled orders are excluded.",
          "تُقبل تواريخ ISO مع الخيارين. استخدم عملة واحدة ونقطة عشرية. تُستبعد المرتجعات والطلبات الملغاة.",
        )}
        {m.amount >= 0 &&
          m.qty < 0 &&
          t(" Each row counts as one unit.", " يُحسب كل سطر كوحدة واحدة.")}
      </p>
      {!valid(m) && (
        <div role="alert" className="alert">
          {warning(m)}
        </div>
      )}
      <button
        className="primary wide"
        disabled={!valid(m)}
        onClick={() => run({ file, mapping: m, order })}
      >
        {t("Analyze customers", "تحليل العملاء")}
        <ArrowRight className="flip" />
      </button>
    </>
  );
}
export default function Import({
  t,
  run,
  file,
  preview,
  failure,
  back,
}: {
  t: T;
  run: (job: Job) => void;
  file?: File;
  preview?: Preview;
  failure?: Failure;
  back: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <main className="narrow">
      <button className="back" onClick={back}>
        <ArrowLeft className="flip" />
        {preview ? t("Change file", "تغيير الملف") : t("Home", "الرئيسية")}
      </button>
      <section className="panel importer">
        <h1>
          {preview
            ? t("Check your columns", "راجع الأعمدة")
            : t("Import your sales", "استورد مبيعاتك")}
        </h1>
        {failure && <Alert failure={failure} t={t} />}
        {preview && file ? (
          <MappingForm t={t} run={run} preview={preview} file={file} />
        ) : (
          <>
            <p>
              {t(
                "Use a CSV with customer ID, order ID, date and either a line amount or quantity and unit price.",
                "اختر ملف CSV يحتوي على معرّف العميل ورقم الطلب والتاريخ وإجمالي السطر أو الكمية وسعر الوحدة.",
              )}
            </p>
            <input
              hidden
              ref={input}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) run({ file: f });
                e.target.value = "";
              }}
            />
            <button
              className={"drop " + (drag ? "drag" : "")}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files[0];
                if (f) run({ file: f });
              }}
            >
              <UploadCloud size={36} />
              <strong>{t("Drop your CSV here", "أفلت ملف CSV هنا")}</strong>
              <span>
                {t(
                  "or choose a file · 4.5 MB max",
                  "أو اختر ملفًا · حتى 4.5 ميغابايت",
                )}
              </span>
            </button>
            <div className="row">
              <button onClick={() => run({})}>
                <Play className="play" />
                {t("Try demo data", "جرّب بيانات المثال")}
              </button>
              <a href="/demo.csv" download>
                <Download size={16} />
                {t("Sample CSV", "ملف نموذجي")}
              </a>
            </div>
          </>
        )}
      </section>
      <Privacy t={t} />
    </main>
  );
}
