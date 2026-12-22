import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { T } from "./language";

const inbox = import.meta.env.VITE_CONTACT_EMAIL?.trim();
type PaidPlan = "Pro" | "Business";

function Contact({
  plan,
  t,
  close,
}: {
  plan: PaidPlan;
  t: T;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [email, setEmail] = useState("");
  const [request, setRequest] = useState("");
  const [copied, setCopied] = useState(false);
  const subject = "Segmenta " + plan + " — " + t("Waitlist", "قائمة الانتظار");
  const message = [subject, email, request.trim()].join("\n");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      className="panel contact"
      ref={dialog}
      onClose={close}
      aria-labelledby="contact-title"
    >
      <div className="row">
        <h3 id="contact-title">
          {t("Join the waitlist", "انضم لقائمة الانتظار")} · {plan}
        </h3>
        <button
          aria-label={t("Close", "إغلاق")}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </div>
      <p>
        {t(
          "Request early access. No payment or purchase commitment.",
          "اطلب الوصول المبكر دون دفع أو التزام بالشراء.",
        )}
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (inbox) {
            location.href =
              "mailto:" +
              inbox +
              "?subject=" +
              encodeURIComponent(subject) +
              "&body=" +
              encodeURIComponent(message);
            return;
          }
          try {
            await navigator.clipboard.writeText(message);
            setCopied(true);
          } catch {
            dialog.current?.querySelector("textarea")?.select();
          }
        }}
      >
        <label>
          {t("Work email", "البريد الإلكتروني للعمل")}
          <input
            type="email"
            dir="ltr"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setCopied(false);
            }}
          />
        </label>
        <label>
          {t("What does your store need?", "ماذا يحتاج متجرك؟")}
          <input
            maxLength={300}
            value={request}
            onChange={(event) => {
              setRequest(event.target.value);
              setCopied(false);
            }}
          />
        </label>
        {!inbox && (
          <textarea
            readOnly
            aria-label={t("Request", "الطلب")}
            value={message}
          />
        )}
        <p role="status">
          {inbox
            ? t(
                "Send the draft in your email app to complete your request.",
                "أرسل المسودة من تطبيق بريدك لإتمام الطلب.",
              )
            : copied
              ? t(
                  "Copied. Share this with your Segmenta contact to request a place.",
                  "تم النسخ. أرسل الطلب إلى ممثل Segmenta للانضمام.",
                )
              : t(
                  "Email signup isn’t open yet. Copy your request to share with your Segmenta contact.",
                  "التسجيل بالبريد غير متاح بعد. انسخ الطلب وشاركه مع ممثل Segmenta.",
                )}
        </p>
        <button className="primary wide">
          {inbox
            ? t("Open email draft", "افتح مسودة البريد")
            : t("Copy request", "نسخ الطلب")}
        </button>
      </form>
    </dialog>
  );
}

export default function Pricing({
  t,
  start,
  standalone = false,
}: {
  t: T;
  start: () => void;
  standalone?: boolean;
}) {
  const [selected, select] = useState<PaidPlan>();
  const Heading = standalone ? "h1" : "h2";
  const plans = [
    {
      name: "Free",
      price: 0,
      audience: t("For independent shops", "للمتاجر المستقلة"),
      features: [
        t("1 file per month", "ملف واحد شهريًا"),
        t("Up to 1,000 customers", "حتى 1,000 عميل"),
        t("CSV and PDF with watermark", "CSV وPDF بعلامة مائية"),
      ],
    },
    {
      name: "Pro",
      price: 30,
      audience: t("For growing stores", "للمتاجر النامية"),
      features: [
        t("More files each month", "ملفات أكثر شهريًا"),
        t("Up to 50,000 customers", "حتى 50,000 عميل"),
        t("CSV and PDF without watermark", "CSV وPDF دون علامة مائية"),
        t("Saved segments", "شرائح محفوظة"),
      ],
    },
    {
      name: "Business",
      price: 90,
      audience: t("For retail chains and agencies", "لسلاسل التجزئة والوكالات"),
      features: [
        t("Everything in Pro", "كل مزايا Pro"),
        t("Higher file and customer limits", "حدود أعلى للملفات والعملاء"),
        t("Team seats", "مقاعد لأعضاء الفريق"),
        t("API access", "وصول إلى واجهة API"),
      ],
    },
  ] as const;
  return (
    <section className="frame strip pricing">
      <div className="eyebrow">
        <i />
        {t("Example pricing", "أسعار توضيحية")}
      </div>
      <Heading>
        {t("Start with a single file", "ابدأ بملف واحد")}
        <span>.</span>
      </Heading>
      <p>
        {t(
          "Pro is $30 a month and Business is $90 a month; both are on the waitlist for now.",
          "Pro بـ30 دولارًا شهريًا وBusiness بـ90 دولارًا شهريًا، وكلاهما في قائمة الانتظار حاليًا.",
        )}
      </p>
      <div className="three">
        {plans.map(({ name, price, audience, features }) => (
          <article className="panel plan" key={name}>
            <h3>{name === "Free" ? t("Free", "مجاني") : name}</h3>
            <p>{audience}</p>
            <strong className="cost">
              <bdi dir="ltr">${price}</bdi>
              {price > 0 && <> <small>{t("/ month", "شهريًا")}</small></>}
            </strong>
            <ul>
              {features.map((feature) => (
                <li key={feature}>
                  <Check size={17} />
                  {feature}
                </li>
              ))}
            </ul>
            {name !== "Free" && (
              <button
                className={name === "Pro" ? "primary" : "secondary"}
                onClick={() => select(name)}
              >
                {t("Join waitlist", "قائمة الانتظار")} · {name}
              </button>
            )}
          </article>
        ))}
      </div>
      {selected && (
        <Contact plan={selected} close={() => select(undefined)} t={t} />
      )}
    </section>
  );
}
