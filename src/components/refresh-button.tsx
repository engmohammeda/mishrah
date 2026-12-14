"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icon";

type Progress = {
  completed: number;
  total: number;
  term: string;
  examined: number;
  opened: number;
  kept?: number;
};

export function RefreshButton({
  label = "جلب وظائف جديدة",
  className = "btn btn-primary",
  term,
}: {
  label?: string;
  className?: string;
  term?: string;
}) {
  const router = useRouter();
  const controller = useRef<AbortController | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress>({
    completed: 0,
    total: 0,
    term: "",
    examined: 0,
    opened: 0,
    kept: 0,
  });
  const [message, setMessage] = useState("");

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(""), 7500);
    return () => clearTimeout(id);
  }, [message]);

  async function run() {
    setRunning(true);
    setMessage("");
    setProgress({
      completed: 0,
      total: 1,
      term: term ? `البحث عن «${term}»…` : "الاتصال بقسم الوظائف في حراج…",
      examined: 0,
      opened: 0,
      kept: 0,
    });
    const abort = new AbortController();
    controller.current = abort;

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(term ? { term } : {}),
        signal: abort.signal,
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "تعذّر بدء البحث المباشر");
      }
      if (!response.body) throw new Error("لم تصل بيانات البث المباشر");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      let finished = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (event.type === "start")
            setProgress((p) => ({ ...p, total: event.total }));
          if (event.type === "progress")
            setProgress((p) => ({ ...p, ...event }));
          if (event.type === "error") throw new Error(event.error);
          if (event.type === "done") {
            finished = true;
            setMessage(
              `اكتمل الفحص: قُرئ ${event.examined ?? 0} إعلانًا، وتوثقت ${
                event.kept ?? 0
              } فرصة وظيفية نشطة.`
            );
          }
        }
      }
      if (!finished) {
        throw new Error("انقطع البث قبل اكتمال الجولة؛ حُفظ ما تم التحقق منه.");
      }
    } catch (e) {
      setMessage(
        e instanceof Error && e.name === "AbortError"
          ? "أُوقف البحث؛ احتُفظ بالنتائج التي تم التحقق منها."
          : e instanceof Error
          ? e.message
          : "تعذّر إكمال التحديث؛ حاول مجددًا."
      );
    } finally {
      setRunning(false);
      controller.current = null;
      router.refresh();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={run}
        disabled={running}
        className={className}
      >
        <Icon name="refresh" size={16} className={running ? "spin" : ""} />
        {running ? "جارٍ الجلب والتحقق…" : label}
      </button>

      {running && (
        <div className="scan-float no-print" role="status">
          <div className="scan-progress-head">
            <span>
              <Icon name="refresh" size={14} className="spin" /> فحص مباشر من
              حراج
            </span>
            <button type="button" onClick={() => controller.current?.abort()}>
              إيقاف
            </button>
          </div>
          <p>«{progress.term}»</p>
          <div className="meter">
            <span
              style={{
                width: `${
                  progress.total
                    ? Math.max(8, (progress.completed / progress.total) * 100)
                    : 10
                }%`,
              }}
            />
          </div>
          <div className="scan-float-stats">
            <span>
              {progress.examined} إعلانًا فُحص · {progress.opened} صفحة فُتحت
            </span>
            <span>{progress.kept ?? 0} شاغر موثّق</span>
          </div>
          <small>تُستبعد إعلانات الباحثين عن عمل والخدمات تلقائيًا.</small>
        </div>
      )}

      {message && (
        <div className="toast no-print" role="status">
          <Icon name="info" size={17} />
          <span>{message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="إغلاق الإشعار"
            onClick={() => setMessage("")}
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      )}
    </>
  );
}
