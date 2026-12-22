import { useRef, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Globe2, Moon, Sun, LoaderCircle } from "lucide-react";
import type { Result } from "./engine";
import type { Job, Reply } from "./worker";
import type { T } from "./language";
import Import, { type Preview, type Failure } from "./Import";
import Home from "./Home";
import Dashboard from "./Dashboard";
import { guestSession, type Session } from "./session";
import Pricing from "./Pricing";
import "./style.css";

function App({ session }: { session: Session }) {
  const [arabic, language] = useState(false);
  // Light by default, as in the team's original design; the moon button switches to dark.
  const [dark, theme] = useState(false);
  const [pricing, setPricing] = useState(location.hash === "#pricing");
  useEffect(() => {
    function navigate() {
      setPricing(location.hash === "#pricing");
      if (location.hash === "#pricing") window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [screen, show] = useState<"home" | "import" | "results">("home");
  const [progress, loading] = useState<number | null>(null);
  const [preview, inspect] = useState<Preview>();
  const [file, choose] = useState<File>();
  const [isDemo, setDemo] = useState(false);
  const [failure, fail] = useState<Failure>();
  const [data, finish] = useState<Result>();
  const worker = useRef<Worker | null>(null);
  const t: T = (en, ar) => (arabic ? ar : en);
  useEffect(() => {
    document.documentElement.lang = arabic ? "ar" : "en";
    document.documentElement.dir = arabic ? "rtl" : "ltr";
    document.title = arabic
      ? "Segmenta — تحليل شرائح العملاء"
      : "Segmenta — Customer segmentation";
  }, [arabic]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    loading(null);
  }
  function reset(next: "home" | "import") {
    cancel();
    if (location.hash)
      history.replaceState(null, "", location.pathname + location.search);
    setPricing(false);
    show(next);
    inspect(undefined);
    choose(undefined);
    fail(undefined);
    finish(undefined);
    window.scrollTo(0, 0);
  }
  function run(job: Job) {
    cancel();
    fail(undefined);
    choose(job.file);
    loading(0);
    window.scrollTo(0, 0);
    if (!job.mapping) inspect(undefined);
    else if (preview)
      inspect({ ...preview, mapping: job.mapping, order: job.order });
    if (job.file && !/\.csv$/i.test(job.file.name)) {
      fail({ type: "error", error: "format" });
      show("import");
      loading(null);
      return;
    }
    function error() {
      cancel();
      show("import");
      fail({ type: "error", error: "read" });
    }
    try {
      const w = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = w;
      w.onerror = error;
      w.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (worker.current !== w) return;
        if (data.type === "progress") return loading(data.progress);
        cancel();
        if (data.type === "done") {
          finish(data.result);
          setDemo(!job.file);
          choose(undefined);
          show("results");
          inspect(undefined);
          return;
        }
        show("import");
        if (data.type === "preview") inspect(data);
        else fail(data);
      };
      w.postMessage(job);
    } catch {
      error();
    }
  }
  const start = () => reset("import"),
    demo = () => run({});
  const home = screen === "home" && progress === null && !pricing;
  return (
    <>
      <header>
        <div className="frame row">
          <button className="brand" dir="ltr" onClick={() => reset("home")}>
            <img src="/mark.svg" alt="" />
            Segmenta
          </button>
          {home && (
            <nav>
              <a href="#how">{t("How it works", "كيف يعمل")}</a>
              <button onClick={demo}>{t("Live demo", "مثال تفاعلي")}</button>
              <a href="#pricing">{t("Pricing", "الأسعار")}</a>
            </nav>
          )}
          <div className="tools">
            <button className="language" onClick={() => language(!arabic)}>
              <Globe2 />
              {t("العربية", "English")}
            </button>
            <button
              className="theme"
              aria-label={
                dark
                  ? t("Light mode", "الوضع الفاتح")
                  : t("Dark mode", "الوضع الداكن")
              }
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      {pricing ? (
        <main>
          <Pricing t={t} start={start} standalone />
        </main>
      ) : progress !== null ? (
        <main className="busy" role="status">
          <LoaderCircle />
          <h2>
            {progress === 95
              ? t("Finding customer groups…", "جارٍ تحديد الشرائح…")
              : t("Reading transactions…", "جارٍ قراءة المعاملات…")}
          </h2>
          <progress max={100} value={progress || undefined} />
          <button onClick={cancel}>{t("Cancel", "إلغاء")}</button>
        </main>
      ) : home ? (
        <Home t={t} start={start} demo={demo} />
      ) : screen === "import" ? (
        <Import
          file={file}
          preview={preview}
          failure={failure}
          t={t}
          run={run}
          back={() => reset(preview ? "import" : "home")}
        />
      ) : (
        data && (
          <Dashboard
            data={data}
            t={t}
            start={start}
            demo={isDemo}
            session={session}
          />
        )
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <App session={guestSession} />,
);
