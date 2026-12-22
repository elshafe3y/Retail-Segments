import {
  ArrowRight,
  Play,
  Upload,
  LockKeyhole,
  FileSpreadsheet,
  ChartPie,
  Send,
} from "lucide-react";
import Pricing from "./Pricing";
import Donut from "./Donut";
import type { T } from "./language";
export function Privacy({ t }: { t: T }) {
  return (
    <p className="privacy">
      <LockKeyhole size={15} />
      {t(
        "Only purchase totals, quantities and order counts go to the model. IDs stay in your browser. We don’t store purchase data.",
        "نرسل للنموذج إجمالي الإنفاق والكميات وعدد الطلبات فقط. تبقى المعرّفات في متصفحك ولا نحفظ بيانات الشراء.",
      )}
    </p>
  );
}
export default function Home({
  t,
  start,
  demo,
}: {
  t: T;
  start: () => void;
  demo: () => void;
}) {
  const steps = [
    {
      Icon: FileSpreadsheet,
      title: t("Import your sales", "استورد مبيعاتك"),
      body: t(
        "Drop in a CSV from your store. Check the suggested columns and correct any mismatches.",
        "أضف ملف CSV من متجرك وراجع الأعمدة المقترحة وعدّل ما يلزم.",
      ),
    },
    {
      Icon: ChartPie,
      title: t("See who’s buying", "تعرّف على المشترين"),
      body: t(
        "See how recently customers bought, how often they return and how much they spend.",
        "اكتشف متى اشترى كل عميل آخر مرة، وكم مرة يعود وكم ينفق.",
      ),
    },
    {
      Icon: Send,
      title: t("Choose the next offer", "اختر العرض التالي"),
      body: t(
        "Pick a recommended offer for each segment and export the right audience for your campaign.",
        "اختر عرضًا مقترحًا لكل شريحة وصدّر قائمة العملاء المناسبة لحملتك.",
      ),
    },
  ];
  return (
    <main>
      <section className="frame hero">
        <div className="hero-text">
          <div className="eyebrow">
            <i />
            {t("Customer segmentation", "تحليل شرائح العملاء")}
          </div>
          <h1>
            {t("Know your", "افهم")}
            <br />
            {t("customers", "عملاءك")}
            <span>.</span>
          </h1>
          <p>
            {t(
              "Turn your sales CSV into clear customer segments. Find your best buyers, spot who’s slipping away, and know what offer to send next.",
              "حوّل ملف مبيعاتك إلى شرائح واضحة. تعرّف على أفضل عملائك، واكتشف من قد تخسره، واختر العرض المناسب لكل فئة.",
            )}
          </p>
          <div className="actions">
            <button className="primary" onClick={start}>
              <Upload />
              {t("Upload CSV", "رفع ملف CSV")}
            </button>
            <button className="secondary" onClick={demo}>
              <Play className="play" />
              {t("Try live demo", "جرّب المثال")}
            </button>
          </div>
          <Privacy t={t} />
        </div>
        <Donut t={t} />
      </section>
      <section className="strip" id="how">
        <div className="frame">
          <div className="eyebrow">
            <i />
            {t("How it works", "كيف يعمل")}
          </div>
          <h2>
            {t("From file to first campaign", "من الملف إلى أول حملة")}
            <span>.</span>
          </h2>
          <div className="three">
            {steps.map(({ Icon, title, body }, i) => (
              <article className="step" key={i}>
                <div className="row">
                  <span className="tile">
                    <Icon />
                  </span>
                  <b>0{i + 1}</b>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <Pricing t={t} start={start} />
      <footer>
        <div className="frame row">
          <strong>Segmenta</strong>
          <button onClick={() => window.scrollTo({ top: 0 })}>
            {t("Back to top", "العودة للأعلى")}
            <ArrowRight style={{ transform: "rotate(-90deg)" }} />
          </button>
        </div>
      </footer>
    </main>
  );
}
