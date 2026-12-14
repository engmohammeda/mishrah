"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { runScanAction } from "@/app/actions";
import { POPULAR_JOB_SEARCHES } from "@/lib/queries-matrix";
import { REGION_CITIES } from "@/lib/geography";
import { Icon } from "./icon";

export function SubmitButton({
  children,
  pendingLabel = "جارٍ التنفيذ…",
  className = "btn btn-primary btn-sm",
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function ScanTermForm({
  term,
  groupNo,
  executed,
}: {
  term: string;
  groupNo: number;
  executed: boolean;
}) {
  return (
    <form action={runScanAction} className="flex items-center gap-2">
      <input type="hidden" name="term" value={term} />
      <input type="hidden" name="groupNo" value={groupNo} />
      <SubmitButton
        className={`btn btn-sm ${executed ? "btn-ghost" : "btn-primary"}`}
        pendingLabel="يجري الجلب…"
      >
        <Icon name="search" size={13} />
        {executed ? "تحديث" : "جلب الآن"}
      </SubmitButton>
    </form>
  );
}

export function CustomScanForm() {
  const router = useRouter();
  const [roleTerm, setRoleTerm] = useState("");
  const [city, setCity] = useState("");
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [stats, setStats] = useState<{
    examined: number;
    opened: number;
    kept: number;
  } | null>(null);

  const majorCities = [
    "الرياض",
    "جدة",
    "الدمام",
    "الخبر",
    "مكة",
    "المدينة المنورة",
    "الطائف",
    "بريدة",
    "أبها",
    "خميس مشيط",
    "تبوك",
    "الجبيل",
    "الأحساء",
    "ينبع",
    "حائل",
    "جازان",
  ];

  async function handleLiveSearch(e: React.FormEvent) {
    e.preventDefault();
    const base = roleTerm.trim();
    if (base.length < 2) return;
    const composed = [
      !/مطلوب|وظائف|شاغر/.test(base) ? `مطلوب ${base}` : base,
      city,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    setRunning(true);
    setStatusMsg(`جارٍ البحث المباشر في حراج عن «${composed}»…`);
    setStats(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term: composed }),
      });
      if (!response.ok || !response.body) {
        throw new Error("تعذّر بدء البحث المباشر");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "progress") {
            setStats({
              examined: ev.examined ?? 0,
              opened: ev.opened ?? 0,
              kept: ev.kept ?? 0,
            });
          }
          if (ev.type === "error") throw new Error(ev.error);
          if (ev.type === "done") {
            setStats({
              examined: ev.examined ?? 0,
              opened: ev.opened ?? 0,
              kept: ev.kept ?? 0,
            });
            setStatusMsg(
              `اكتمل البحث عن «${composed}»: فُحص ${ev.examined ?? 0} إعلانًا، وحُفظت ${
                ev.kept ?? 0
              } وظيفة موثقة جاهزة للتصفح!`
            );
          }
        }
      }
      router.refresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "حدث خطأ أثناء الاتصال بالمصدر"
      );
    } finally {
      setRunning(false);
    }
  }

  void REGION_CITIES;

  return (
    <div className="space-y-4">
      <form onSubmit={handleLiveSearch} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1.6fr_1fr]">
          <div>
            <label htmlFor="custom-role" className="label mb-1 block">
              المسمى الوظيفي أو التخصص المطلوب
            </label>
            <input
              id="custom-role"
              value={roleTerm}
              onChange={(e) => setRoleTerm(e.target.value)}
              placeholder="مثال: محاسب، مهندس مدني، مساح، كاشير، باريستا، مصمم…"
              className="field"
              required
              minLength={2}
            />
          </div>
          <div>
            <label htmlFor="custom-city" className="label mb-1 block">
              المدينة (اختياري)
            </label>
            <select
              id="custom-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="field"
            >
              <option value="">جميع مدن المملكة</option>
              {majorCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-[11px] text-muted self-center ml-1">
            اقتراحات سريعة:
          </span>
          {POPULAR_JOB_SEARCHES.slice(0, 6).map((item) => (
            <button
              key={item.term}
              type="button"
              onClick={() =>
                setRoleTerm(item.term.replace(/^مطلوب\s+/, ""))
              }
              className="chip chip-neutral hover:border-emerald/40 hover:text-forest transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={running || roleTerm.trim().length < 2}
            className="btn btn-primary"
          >
            <Icon name={running ? "refresh" : "search"} size={16} className={running ? "spin" : ""} />
            {running ? "جارٍ البحث والتحقق من الصفحات…" : "ابحث مباشرة في حراج الآن"}
          </button>

          {stats && (
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/?q=${encodeURIComponent(roleTerm.trim())}${
                    city ? `&city=${encodeURIComponent(city)}` : ""
                  }`
                )
              }
              className="btn btn-ghost"
            >
              عرض النتائج في اللوحة
              <Icon name="arrow" size={14} />
            </button>
          )}
        </div>
      </form>

      {statusMsg && (
        <div className="rounded-xl border border-emerald/25 bg-mint/60 p-3.5 text-xs text-forest space-y-1.5">
          <p className="font-medium">{statusMsg}</p>
          {stats && (
            <p className="text-[11px] text-muted">
              إحصاءات الجولة: فُحص {stats.examined} إعلانًا · فُتحت {stats.opened} صفحة ·
              توثقت {stats.kept} فرصة توظيف حقيقية.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
