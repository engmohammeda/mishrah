"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Profile } from "@/db/schema";
import {
  CATEGORY_META,
  ageText,
  contactHref,
  type JobView,
} from "@/lib/job-view";
import {
  cleanFilters,
  DEFAULT_FILTERS,
  EMPLOYMENT_LABEL,
  GENDER_LABEL,
  SHIFT_LABEL,
  type JobFilters,
} from "@/lib/filters";
import {
  areaMapSearch,
  matchesLocation,
  REGION_CITIES,
  regionOf,
} from "@/lib/geography";
import { normalizeAr } from "@/lib/classify";
import {
  APPLICATION_STAGES,
  FRESHNESS_OPTIONS,
  STAGE_MAP,
  withinHours,
  type ApplicationStage,
} from "@/lib/policy";
import { POPULAR_JOB_SEARCHES } from "@/lib/queries-matrix";
import { formatSalaryRange } from "@/lib/format";
import { computeProfileMatch } from "@/lib/scoring";
import { buildPersonalizedMessage } from "@/lib/messages";
import type { SyncView } from "@/lib/live-sync";
import type { SavedSearchView } from "@/lib/board-snapshot";
import { Icon, type IconName } from "./icon";
import { useLiveJobs, type BoardStats } from "./use-live-jobs";
import { QuickPreviewDrawer } from "./quick-preview-drawer";

export type { BoardStats } from "./use-live-jobs";

const ar = (n: number) => n.toLocaleString("ar-SA");

const formatTime = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("ar-SA", {
        timeZone: "Asia/Riyadh",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(iso))
    : "لم تتم المزامنة بعد";

const EMPTY_SYNC: SyncView = {
  state: "idle",
  lastStartedAt: null,
  lastSuccessAt: null,
  lastFinishedAt: null,
  nextAllowedAt: null,
  lastError: null,
  lastAdded: 0,
  lastExamined: 0,
  sourcesChecked: 0,
  intervalSeconds: 60,
};

export function JobsBoard({
  jobs,
  stats,
  generatedAt,
  savedOnly = false,
  initialCategory = "all",
  initialCity = "all",
  initialHideDriving = false,
  initialSync,
  initialFilters,
  initialSavedSearches = [],
  profile = null,
}: {
  jobs: JobView[];
  stats: BoardStats;
  generatedAt: string;
  savedOnly?: boolean;
  initialCategory?: string;
  initialCity?: string;
  initialHideDriving?: boolean;
  initialSync?: SyncView;
  initialFilters?: JobFilters;
  initialSavedSearches?: SavedSearchView[];
  profile?: Profile | null;
}) {
  const [filters, setFilters] = useState<JobFilters>(() =>
    cleanFilters(
      initialFilters ?? {
        ...DEFAULT_FILTERS,
        categories: initialCategory !== "all" ? [initialCategory] : [],
        city: initialCity,
        hideDriving: initialHideDriving,
        period: "all",
      }
    )
  );
  const [view, setView] = useState<"grid" | "list">("grid");
  const [mobileFilters, setMobileFilters] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<number[]>([]);
  const [savingFilters, setSavingFilters] = useState(false);
  const [previewJobId, setPreviewJobId] = useState<number | null>(null);
  const [pipelineStage, setPipelineStage] = useState<string>("all");
  const [savedSearches, setSavedSearches] =
    useState<SavedSearchView[]>(initialSavedSearches);
  const [showSaveSearchModal, setShowSaveSearchModal] = useState(false);
  const [newSearchName, setNewSearchName] = useState("");
  const [creatingSearch, setCreatingSearch] = useState(false);

  const live = useLiveJobs(
    {
      jobs,
      stats,
      sync: initialSync ?? EMPTY_SYNC,
      now: Date.parse(generatedAt),
    },
    filters.city,
    filters.region
  );

  const minute = Math.floor(live.now / 60_000) * 60_000;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const baseRows = useMemo(
    () =>
      live.jobs.filter((r) => {
        if (!savedOnly) return true;
        const isTracked = r.saved || (r.applicationStage && r.applicationStage !== "none");
        if (!isTracked) return false;
        if (pipelineStage === "all") return true;
        const effectiveStage =
          r.applicationStage && r.applicationStage !== "none"
            ? r.applicationStage
            : "saved";
        return effectiveStage === pipelineStage;
      }),
    [live.jobs, savedOnly, pipelineStage]
  );

  const stageCounts = useMemo(() => {
    const tracked = live.jobs.filter(
      (r) => r.saved || (r.applicationStage && r.applicationStage !== "none")
    );
    const counts: Record<string, number> = { all: tracked.length };
    for (const s of APPLICATION_STAGES) {
      if (s.value !== "none") counts[s.value] = 0;
    }
    for (const r of tracked) {
      const st =
        r.applicationStage && r.applicationStage !== "none"
          ? r.applicationStage
          : "saved";
      counts[st] = (counts[st] ?? 0) + 1;
    }
    return counts;
  }, [live.jobs]);

  const hourLimit =
    FRESHNESS_OPTIONS.find((o) => o.value === filters.period)?.hours ??
    Infinity;

  const filteredWithoutCategory = useMemo(
    () =>
      baseRows.filter((r) => {
        if (!withinHours(r.publishedAt ?? r.activityAt, hourLimit, minute))
          return false;
        if (!matchesLocation(r, filters.region, filters.city)) return false;
        if (filters.hideDriving && r.drivingStatus === "required") return false;
        if (filters.salaryOnly && !r.salaryText && !r.salarySar) return false;
        if (
          filters.minSalary > 0 &&
          (r.salaryMaxSar ?? r.salarySar ?? 0) < filters.minSalary
        )
          return false;
        if (filters.directOnly && !r.contactValue) return false;
        if (filters.workLocationOnly && r.locationSource !== "work_text")
          return false;
        if (filters.residentsOpenOnly && r.residentsStatus === "no")
          return false;
        if (
          filters.employmentType !== "all" &&
          r.employmentType !== filters.employmentType
        )
          return false;
        if (filters.shiftType !== "all" && r.shiftType !== filters.shiftType)
          return false;
        if (
          filters.genderPolicy !== "all" &&
          r.genderPolicy !== "any" &&
          r.genderPolicy !== "both" &&
          r.genderPolicy !== filters.genderPolicy
        )
          return false;
        if (filters.query.trim()) {
          const hay = normalizeAr(
            `${r.title} ${r.description} ${r.city} ${r.district ?? ""} ${
              r.employer ?? ""
            } ${r.author ?? ""} ${r.tags.join(" ")}`
          );
          const words = normalizeAr(filters.query)
            .split(" ")
            .filter((w) => w.length >= 2);
          if (words.length && !words.every((w) => hay.includes(w))) {
            return false;
          }
        }
        return true;
      }),
    [baseRows, filters, hourLimit, minute]
  );

  const visible = useMemo(() => {
    const subset = filteredWithoutCategory.filter(
      (r) =>
        !filters.categories.length || filters.categories.includes(r.category)
    );
    return subset.sort((a, b) => {
      if (filters.sort === "salary") {
        return (
          (b.salaryMaxSar ?? b.salarySar ?? -1) -
          (a.salaryMaxSar ?? a.salarySar ?? -1)
        );
      }
      if (filters.sort === "score") {
        return b.score - a.score;
      }
      if (filters.sort === "match") {
        const ma = computeProfileMatch(a, profile)?.percent ?? a.score;
        const mb = computeProfileMatch(b, profile)?.percent ?? b.score;
        return mb - ma;
      }
      return (
        new Date(b.publishedAt ?? b.activityAt ?? 0).getTime() -
          new Date(a.publishedAt ?? a.activityAt ?? 0).getTime() ||
        b.id - a.id
      );
    });
  }, [filteredWithoutCategory, filters, profile]);

  const cities = useMemo(
    () =>
      [
        ...new Set(
          live.jobs
            .filter((r) => matchesLocation(r, filters.region, "all"))
            .flatMap((r) => (r.workCities.length ? r.workCities : [r.city]))
            .filter(
              (c) =>
                c &&
                c !== "غير محددة" &&
                (filters.region === "all" || regionOf(c) === filters.region)
            )
        ),
      ].sort((a, b) => a.localeCompare(b, "ar")),
    [live.jobs, filters.region]
  );

  const regions = useMemo(
    () => [
      ...new Set([
        ...Object.keys(REGION_CITIES),
        ...live.jobs
          .flatMap((r) =>
            r.workCities.length
              ? r.workCities.map((c) => regionOf(c))
              : [r.region]
          )
          .filter((reg) => reg && reg !== "غير محددة"),
      ]),
    ],
    [live.jobs]
  );

  const categoryCounts = useMemo(() => {
    const c: Record<string, number> = { all: filteredWithoutCategory.length };
    for (const row of filteredWithoutCategory) {
      c[row.category] = (c[row.category] ?? 0) + 1;
    }
    return c;
  }, [filteredWithoutCategory]);

  const previewJob = useMemo(
    () => live.jobs.find((j) => j.id === previewJobId) ?? null,
    [live.jobs, previewJobId]
  );

  function patch(values: Partial<JobFilters>) {
    setFilters((f) => ({ ...f, ...values }));
  }

  function toggleCategory(category: string) {
    patch({
      categories: filters.categories.includes(category)
        ? filters.categories.filter((c) => c !== category)
        : [...filters.categories, category],
    });
  }

  function reset() {
    setFilters({ ...DEFAULT_FILTERS, categories: [], period: "all" });
  }

  async function saveWanted() {
    setSavingFilters(true);
    try {
      const r = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters }),
      });
      if (!r.ok) throw new Error();
      setNotice("حُفظت إعدادات البحث كإعداد افتراضي لزياراتك القادمة.");
    } catch {
      setNotice("تعذّر حفظ الإعدادات؛ حاول مرة أخرى.");
    } finally {
      setSavingFilters(false);
    }
  }

  async function handleSaveSearchPreset(e: React.FormEvent) {
    e.preventDefault();
    if (newSearchName.trim().length < 2) return;
    setCreatingSearch(true);
    try {
      const r = await fetch("/api/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSearchName.trim(),
          filters,
          harajTerm: filters.query
            ? `مطلوب ${filters.query}${
                filters.city !== "all" ? ` ${filters.city}` : ""
              }`
            : undefined,
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.savedSearch) throw new Error();
      setSavedSearches((prev) => [data.savedSearch, ...prev]);
      setNewSearchName("");
      setShowSaveSearchModal(false);
      setNotice(`تم حفظ البحث «${data.savedSearch.name}» في شريط الوصول السريع.`);
    } catch {
      setNotice("تعذّر حفظ البحث السريع.");
    } finally {
      setCreatingSearch(false);
    }
  }

  async function handleDeleteSavedSearch(id: number) {
    setSavedSearches((prev) => prev.filter((s) => s.id !== id));
    await fetch(`/api/saved-searches/${id}`, { method: "DELETE" }).catch(
      () => null
    );
  }

  async function toggleSaveJob(job: JobView) {
    if (busy.includes(job.id)) return;
    setBusy((v) => [...v, job.id]);
    const nextSaved = !job.saved;
    const nextStage: ApplicationStage = nextSaved ? "saved" : "none";
    live.patchJob(job.id, { saved: nextSaved, applicationStage: nextStage });

    try {
      const response = await fetch(`/api/opportunities/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: nextSaved, applicationStage: nextStage }),
      });
      if (!response.ok) throw new Error();
      setNotice(
        nextSaved
          ? "أُضيفت الوظيفة إلى متتبع طلباتك."
          : "أُزيلت الوظيفة من المحفوظات."
      );
    } catch {
      live.patchJob(job.id, {
        saved: job.saved,
        applicationStage: (job.applicationStage || "none") as ApplicationStage,
      });
      setNotice("لم يُحفظ التغيير؛ حاول مجددًا.");
    } finally {
      setBusy((v) => v.filter((id) => id !== job.id));
    }
  }

  async function triggerLiveHarajSearch(customTerm?: string) {
    const term =
      customTerm ??
      (filters.query.trim()
        ? filters.query.trim()
        : filters.categories.length === 1
        ? CATEGORY_META[filters.categories[0]]?.label.split(" ")[0] ?? "وظائف"
        : "وظائف شاغرة");

    const res = await live.searchHarajLive(term);
    setNotice(res.message);
  }

  const stateText: Record<string, string> = {
    live: "المتابعة الحية نشطة",
    refreshing: "جارٍ فحص وتوثيق الإعلانات من حراج…",
    paused: "التحديث التلقائي متوقف مؤقتًا",
    offline: "الاتصال بالإنترنت منقطع",
    error: "تعذّرت آخر مزامنة",
    waiting: "مزامنة جارية في الخلفية",
    partial: "تحديث جزئي — حُفظت الصفحات المتحققة",
    stale: "جاهز لتحديث البيانات من المصدر",
  };

  const activeFilterCount =
    filters.categories.length +
    (filters.region !== "all" ? 1 : 0) +
    (filters.city !== "all" ? 1 : 0) +
    (filters.period !== "all" ? 1 : 0) +
    (filters.minSalary > 0 ? 1 : 0) +
    (filters.genderPolicy !== "all" ? 1 : 0) +
    (filters.shiftType !== "all" ? 1 : 0) +
    [
      filters.hideDriving,
      filters.salaryOnly,
      filters.directOnly,
      filters.workLocationOnly,
      filters.residentsOpenOnly,
      filters.query !== "",
      filters.employmentType !== "all",
    ].filter(Boolean).length;

  return (
    <div className="pro-board rise">
      {/* Header */}
      <div className="page-heading pro-heading">
        <div>
          <div className="pro-kicker">
            <Icon name="spark" size={14} />
            مِشراح برو · محرك البحث الذكي عن الوظائف في السعودية
          </div>
          <h1>
            {savedOnly
              ? "متتبع طلباتي والوظائف المحفوظة"
              : "ابحث عن وظيفتك القادمة بوضوح وموثوقية"}
          </h1>
          <p>
            {savedOnly
              ? "نظّم الفرص التي حفظتها، تابع مراحل التقديم والمقابلات، واحتفظ بملاحظاتك في مكان واحد."
              : "نعزل سير الباحثين عن عمل والخدمات التجارية، ونفصل موقع العمل الفعلي عن موقع المعلن، مع بحث حي مباشر في حراج."}
          </p>
        </div>

        <div className="heading-actions">
          <Link href="/scan" className="btn btn-ghost">
            <Icon name="compass" size={16} />
            مصفوفة البحث الشامل
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => live.refresh(true)}
            disabled={live.loading || live.liveSearch.active}
          >
            <Icon
              name="refresh"
              size={16}
              className={live.loading ? "spin" : ""}
            />
            {live.loading ? "جارٍ التحديث…" : "تحديث الوظائف الآن"}
          </button>
        </div>
      </div>

      {/* HERO JOB SEARCH COMMAND CENTER (Main Board) */}
      {!savedOnly && (
        <section
          className="search-command-card"
          aria-label="شريط البحث الذكي عن الوظائف"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void triggerLiveHarajSearch();
            }}
            className="search-command-grid"
          >
            <div className="search-command-input-wrap">
              <Icon name="search" size={20} className="text-emerald" />
              <input
                type="search"
                value={filters.query}
                onChange={(e) => patch({ query: e.target.value })}
                placeholder="ابحث بالمسمى الوظيفي أو المهارة (مثل: محاسب، مساح، كاشير، باريستا، مصمم، استقبال)…"
                aria-label="ابحث عن وظيفة"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={() => patch({ query: "" })}
                  className="clear-search-btn"
                  aria-label="مسح نص البحث"
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>

            <div className="search-command-city">
              <Icon name="pin" size={16} className="text-muted" />
              <select
                value={filters.city}
                onChange={(e) =>
                  patch({
                    city: e.target.value,
                    region:
                      e.target.value === "all"
                        ? filters.region
                        : regionOf(e.target.value) !== "غير محددة"
                        ? regionOf(e.target.value)
                        : filters.region,
                  })
                }
                aria-label="اختر المدينة"
              >
                <option value="all">جميع المدن ({ar(live.jobs.length)})</option>
                {[
                  ...new Set([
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
                    ...cities,
                  ]),
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={live.liveSearch.active}
              className="btn btn-primary search-command-submit"
              title="يبحث مباشرة في صفحات حراج الحية ويفحص الإعلانات الجديدة لعبارتك"
            >
              <Icon
                name={live.liveSearch.active ? "refresh" : "globe"}
                size={16}
                className={live.liveSearch.active ? "spin" : ""}
              />
              {live.liveSearch.active
                ? "جارٍ الجلب من حراج…"
                : "جلب حي من حراج"}
            </button>
          </form>

          {/* Live Search Streaming Bar */}
          {live.liveSearch.active && (
            <div className="mt-3 rounded-xl border border-emerald/30 bg-mint/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-forest">
              <div className="flex items-center gap-2.5">
                <Icon name="refresh" size={15} className="spin" />
                <span>
                  يجري الآن البحث المباشر في حراج عن{" "}
                  <strong>«{live.liveSearch.term}»</strong> — فُحص{" "}
                  <b>{ar(live.liveSearch.examined)}</b> إعلانًا، وفُتحت{" "}
                  <b>{ar(live.liveSearch.opened)}</b> صفحة، وتوثق{" "}
                  <b>{ar(live.liveSearch.kept)}</b> شاغر…
                </span>
              </div>
              <button
                type="button"
                onClick={live.cancelLiveSearch}
                className="text-clay font-semibold hover:underline"
              >
                إيقاف
              </button>
            </div>
          )}

          {/* Quick Popular Role Chips */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted ml-1">
              بحث سريع:
            </span>
            {POPULAR_JOB_SEARCHES.map((item) => {
              const isSelected =
                filters.query === item.term.replace(/^مطلوب\s+/, "") ||
                (item.category &&
                  filters.categories.length === 1 &&
                  filters.categories[0] === item.category);
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    if (item.category) {
                      patch({
                        categories: [item.category],
                        query: "",
                      });
                    } else {
                      patch({
                        query: "بدون خبرة",
                        categories: [],
                      });
                    }
                  }}
                  className={`quick-search-pill ${isSelected ? "active" : ""}`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Saved Searches Strip */}
          <div className="mt-3 pt-3 border-t border-line/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-muted inline-flex items-center gap-1 ml-1">
                <Icon name="bookmark" size={13} />
                عمليات بحثي المحفوظة:
              </span>
              {savedSearches.map((s) => (
                <div key={s.id} className="saved-search-chip">
                  <button
                    type="button"
                    onClick={() => setFilters(cleanFilters(s.filters))}
                    className="saved-search-apply"
                    title="تطبيق فلاتر هذا البحث"
                  >
                    {s.name}
                  </button>
                  {s.harajTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters(cleanFilters(s.filters));
                        void triggerLiveHarajSearch(s.harajTerm!);
                      }}
                      className="saved-search-sync"
                      title={`تحديث حي من حراج: ${s.harajTerm}`}
                      aria-label={`تحديث ${s.name} من حراج`}
                    >
                      <Icon name="refresh" size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedSearch(s.id)}
                    className="saved-search-del"
                    title="حذف البحث المحفوظ"
                    aria-label={`حذف ${s.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowSaveSearchModal(!showSaveSearchModal)}
              className="text-xs font-semibold text-emerald hover:underline inline-flex items-center gap-1"
            >
              <Icon name="plus" size={14} />
              حفظ البحث الحالي
            </button>
          </div>

          {showSaveSearchModal && (
            <form
              onSubmit={handleSaveSearchPreset}
              className="mt-3 rounded-xl border border-emerald/25 bg-sand/70 p-3 flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={newSearchName}
                onChange={(e) => setNewSearchName(e.target.value)}
                placeholder="اسم البحث المحفوظ (مثال: وظائف محاسبة بالرياض بدون قيادة)"
                className="field flex-1 min-w-[220px] !py-1.5 text-xs"
                required
                minLength={2}
              />
              <button
                type="submit"
                disabled={creatingSearch}
                className="btn btn-primary btn-sm"
              >
                {creatingSearch ? "جارٍ الحفظ…" : "تثبيت في الشريط"}
              </button>
              <button
                type="button"
                onClick={() => setShowSaveSearchModal(false)}
                className="btn btn-ghost btn-sm"
              >
                إلغاء
              </button>
            </form>
          )}
        </section>
      )}

      {/* PIPELINE TRACKER STAGES (When on /saved) */}
      {savedOnly && (
        <section
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 mb-5"
          aria-label="مراحل التقديم على الوظائف"
        >
          {[
            { value: "all", label: "جميع المحفوظات" },
            ...APPLICATION_STAGES.filter((s) => s.value !== "none"),
          ].map((stage) => {
            const active = pipelineStage === stage.value;
            return (
              <button
                key={stage.value}
                type="button"
                onClick={() => setPipelineStage(stage.value)}
                className={`rounded-2xl border p-3.5 text-right transition-all ${
                  active
                    ? "border-forest bg-mint/70 shadow-xs"
                    : "border-line bg-white hover:border-emerald/35"
                }`}
              >
                <div
                  className="text-xl font-bold text-ink"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {ar(stageCounts[stage.value] ?? 0)}
                </div>
                <div className="mt-1 text-xs font-medium text-muted">
                  {stage.label}
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Live Sync Status Bar */}
      <section
        className={`live-monitor ${
          ["error", "offline", "partial"].includes(live.status)
            ? "has-warning"
            : ""
        }`}
        aria-label="حالة التحديث المباشر"
      >
        <div className="live-monitor-main">
          <span
            className={`monitor-icon ${
              live.status === "refreshing" ? "spin" : ""
            }`}
          >
            <Icon
              name={
                live.status === "refreshing"
                  ? "refresh"
                  : live.status === "error" || live.status === "offline"
                  ? "info"
                  : "globe"
              }
              size={20}
            />
          </span>
          <div>
            <div className="monitor-title">
              <span className={`connection-dot ${live.status}`} />
              <strong>{stateText[live.status]}</strong>
              <span className="monitor-badge">مزامنة كل ٦٠ ثانية</span>
            </div>
            <p>
              آخر مزامنة ناجحة:{" "}
              <time>{formatTime(live.sync.lastSuccessAt)}</time>{" "}
              <span>· بتوقيت الرياض · إجمالي الشواغر الموثقة: {ar(live.jobs.length)}</span>
            </p>
          </div>
        </div>

        <div className="live-monitor-controls">
          {live.pendingCount > 0 && (
            <button
              type="button"
              onClick={live.applyPending}
              className="btn btn-primary btn-sm"
            >
              إظهار {ar(live.pendingCount)} وظيفة جديدة
            </button>
          )}
          <span className="countdown">
            {live.enabled ? (
              <>
                الفحص القادم{" "}
                <b dir="ltr">
                  {String(Math.floor(live.seconds / 60)).padStart(2, "0")}:
                  {String(live.seconds % 60).padStart(2, "0")}
                </b>
              </>
            ) : (
              "التحديث اليدوي متاح"
            )}
          </span>
          <span className="monitor-divider" />
          <label className="auto-refresh">
            <span>تحديث تلقائي</span>
            <button
              type="button"
              role="switch"
              aria-checked={live.enabled}
              aria-label="التحديث التلقائي"
              className={`toggle-switch ${live.enabled ? "on" : ""}`}
              onClick={() => live.setEnabled(!live.enabled)}
            >
              <span />
            </button>
          </label>
        </div>
      </section>

      {(live.error || live.sync.state === "partial") && (
        <div className="live-error" role="status">
          <Icon name="info" size={15} />
          <span>{live.error ?? live.sync.lastError}</span>
        </div>
      )}

      {/* Quality Interactive Metrics */}
      {!savedOnly && (
        <section className="quality-metrics" aria-label="مؤشرات جودة الوظائف">
          <QualityMetric
            icon="briefcase"
            tone="green"
            number={live.stats.visible}
            label="شاغر وظيفي موثّق"
            hint={`${ar(live.stats.last24)} منها خلال آخر ٢٤ ساعة`}
            active={filters.period === "all" && !filters.salaryOnly}
            onClick={() => patch({ period: "all", salaryOnly: false })}
          />
          <QualityMetric
            icon="wallet"
            tone="blue"
            number={live.stats.withSalary}
            label="وظيفة براتب معلن"
            hint="اضغط لحصر الوظائف المحددة الراتب"
            active={filters.salaryOnly}
            onClick={() => patch({ salaryOnly: !filters.salaryOnly })}
          />
          <QualityMetric
            icon="pin"
            tone="purple"
            number={live.stats.explicitLocations}
            label="موقع عمل صريح بالنص"
            hint="مفصول عن موقع حساب المعلن"
            active={filters.workLocationOnly}
            onClick={() => patch({ workLocationOnly: !filters.workLocationOnly })}
          />
          <QualityMetric
            icon="message"
            tone="peach"
            number={live.stats.directContact}
            label="تواصل مباشر (واتساب/جوال)"
            hint="تقديم فوري دون وسيط"
            active={filters.directOnly}
            onClick={() => patch({ directOnly: !filters.directOnly })}
          />
        </section>
      )}

      {/* Main Split Layout: Smart Sidebar Filters + Results */}
      <div className="pro-results-layout">
        <aside
          className={`smart-filter ${mobileFilters ? "is-open" : ""}`}
          aria-label="فلاتر حصر الوظائف"
        >
          <div className="smart-filter-head">
            <span className="inline-flex items-center gap-2 font-bold text-ink">
              <Icon name="sliders" size={16} />
              تخصيص دقيق للبحث
            </span>
            <div className="flex items-center gap-2">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="text-xs text-emerald hover:underline"
                >
                  إعادة ضبط ({ar(activeFilterCount)})
                </button>
              )}
              <button
                type="button"
                className="close-mobile-filters"
                onClick={() => setMobileFilters(false)}
                aria-label="إغلاق الفلاتر"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          </div>

          <div className="smart-filter-content">
            <FilterSelect
              label="الفترة الزمنية للنشر"
              icon="clock"
              value={filters.period}
              onChange={(value) => patch({ period: value })}
            >
              {FRESHNESS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="المنطقة الإدارية"
              icon="globe"
              value={filters.region}
              onChange={(value) => patch({ region: value, city: "all" })}
            >
              <option value="all">جميع مناطق المملكة</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="المدينة"
              icon="pin"
              value={filters.city}
              onChange={(value) => patch({ city: value })}
            >
              <option value="all">كل المدن المتاحة</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              {filters.city !== "all" && !cities.includes(filters.city) && (
                <option value={filters.city}>{filters.city}</option>
              )}
            </FilterSelect>

            <FilterSelect
              label="الحد الأدنى للراتب الشهري"
              icon="wallet"
              value={String(filters.minSalary)}
              onChange={(value) => patch({ minSalary: Number(value) || 0 })}
            >
              <option value="0">بدون حد أدنى (يشمل غير المعلن)</option>
              <option value="3000">٣,٠٠٠ ر.س فأكثر</option>
              <option value="4000">٤,٠٠٠ ر.س فأكثر</option>
              <option value="5000">٥,٠٠٠ ر.س فأكثر</option>
              <option value="6500">٦,٥٠٠ ر.س فأكثر</option>
              <option value="8000">٨,٠٠٠ ر.س فأكثر</option>
            </FilterSelect>

            <FilterSelect
              label="نوع الدوام"
              icon="briefcase"
              value={filters.employmentType}
              onChange={(value) => patch({ employmentType: value })}
            >
              <option value="all">جميع أنواع الدوام</option>
              {Object.entries(EMPLOYMENT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="فترة العمل / الوردية"
              icon="calendar"
              value={filters.shiftType}
              onChange={(value) => patch({ shiftType: value })}
            >
              <option value="all">جميع الفترات</option>
              {Object.entries(SHIFT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </FilterSelect>

            <FilterSelect
              label="الفئة (الرجال / السيدات)"
              icon="users"
              value={filters.genderPolicy}
              onChange={(value) => patch({ genderPolicy: value })}
            >
              <option value="all">الكل</option>
              <option value="male">متاح للرجال</option>
              <option value="female">متاح للسيدات</option>
              <option value="both">للجنسين صراحةً</option>
            </FilterSelect>

            <div className="space-y-2 pt-2 border-t border-line">
              <span className="label block">شروط إضافية سريعة</span>

              <FilterCheck
                checked={filters.hideDriving}
                onChange={(v) => patch({ hideDriving: v })}
                label="استبعاد وظائف القيادة والتوصيل"
              />
              <FilterCheck
                checked={filters.salaryOnly}
                onChange={(v) => patch({ salaryOnly: v })}
                label="إظهار الوظائف المذكور راتبها فقط"
              />
              <FilterCheck
                checked={filters.directOnly}
                onChange={(v) => patch({ directOnly: v })}
                label="تواصل مباشر (واتساب / جوال / إيميل)"
              />
              <FilterCheck
                checked={filters.workLocationOnly}
                onChange={(v) => patch({ workLocationOnly: v })}
                label="موقع عمل مؤكد داخل النص فقط"
              />
              <FilterCheck
                checked={filters.residentsOpenOnly}
                onChange={(v) => patch({ residentsOpenOnly: v })}
                label="إخفاء الشواغر المشترطة للسعوديين فقط"
              />
            </div>

            <button
              type="button"
              onClick={saveWanted}
              disabled={savingFilters}
              className="btn btn-ghost w-full mt-2 text-xs"
            >
              <Icon name="check" size={14} />
              {savingFilters ? "جارٍ الحفظ…" : "تثبيت كإعدادات افتراضية"}
            </button>
          </div>
        </aside>

        {/* Main Results Column */}
        <div className="results-column">
          {/* Category Horizontal Bar */}
          <div className="category-bar">
            <div className="category-tabs" role="tablist" aria-label="التخصصات الوظيفية">
              <button
                type="button"
                role="tab"
                aria-selected={filters.categories.length === 0}
                onClick={() => patch({ categories: [] })}
                className={`category-tab ${
                  filters.categories.length === 0 ? "active" : ""
                }`}
              >
                <Icon name="grid" size={14} />
                <span>الكل</span>
                <b>{ar(categoryCounts.all ?? 0)}</b>
              </button>

              {Object.entries(CATEGORY_META)
                .filter(([key]) => key !== "all")
                .map(([key, meta]) => {
                  const count = categoryCounts[key] ?? 0;
                  const active = filters.categories.includes(key);
                  if (count === 0 && !active) return null;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => toggleCategory(key)}
                      className={`category-tab ${active ? "active" : ""}`}
                    >
                      <Icon name={meta.icon} size={14} />
                      <span>{meta.label}</span>
                      <b>{ar(count)}</b>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Results Toolbar */}
          <div className="results-toolbar">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileFilters(true)}
                className="mobile-filter-trigger btn btn-ghost btn-sm"
              >
                <Icon name="filter" size={14} />
                الفلاتر {activeFilterCount > 0 ? `(${ar(activeFilterCount)})` : ""}
              </button>

              <p className="text-xs text-muted">
                يعرض <strong className="text-ink">{ar(visible.length)}</strong> من
                أصل {ar(baseRows.length)} فرصة وظيفية موثقة
                {filters.city !== "all" ? ` في ${filters.city}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-jobs" className="text-[11px] text-muted">
                الترتيب:
              </label>
              <select
                id="sort-jobs"
                value={filters.sort}
                onChange={(e) =>
                  patch({ sort: e.target.value as JobFilters["sort"] })
                }
                className="rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-emerald"
              >
                <option value="newest">الأحدث نشرًا</option>
                <option value="score">الأعلى تقييمًا (من ١٠٠)</option>
                <option value="salary">الأعلى راتبًا</option>
                <option value="match">الأقرب لملفي الشخصي</option>
              </select>

              <div className="view-toggle" role="group" aria-label="طريقة العرض">
                <button
                  type="button"
                  onClick={() => setView("grid")}
                  className={view === "grid" ? "active" : ""}
                  aria-label="عرض شبكي"
                >
                  <Icon name="grid" size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setView("list")}
                  className={view === "list" ? "active" : ""}
                  aria-label="عرض قائمة"
                >
                  <Icon name="list" size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Job Cards Grid / Empty State */}
          {visible.length > 0 ? (
            <div className={`jobs-grid ${view === "list" ? "list-view" : ""}`}>
              {visible.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  now={live.now}
                  profile={profile}
                  busy={busy.includes(job.id)}
                  onSave={() => toggleSaveJob(job)}
                  onPreview={() => setPreviewJobId(job.id)}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state card p-8 text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-mint text-forest">
                <Icon name="search" size={24} />
              </div>
              <h3 className="text-base font-bold text-ink mb-2">
                {savedOnly
                  ? "لا توجد وظائف محفوظة في هذه المرحلة بعد"
                  : "لا توجد نتائج مطابقة للفلاتر الحالية في الذاكرة المحلية"}
              </h3>
              <p className="mx-auto max-w-md text-xs leading-7 text-muted mb-4">
                {savedOnly
                  ? "تصفّح لوحة البحث الرئيسية واحفظ الوظائف التي تهمك لتتبع مراحل التقديم والمقابلات هنا."
                  : filters.query
                  ? `يمكنك البحث مباشرة الآن في صفحات حراج الحية عن «${filters.query}» لجلب أحدث الإعلانات وفحصها فورًا.`
                  : "جرّب توسيع الفلاتر أو تشغيل جلب حي من حراج لتحديث الشواغر."}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                {!savedOnly && (
                  <button
                    type="button"
                    onClick={() => triggerLiveHarajSearch()}
                    disabled={live.liveSearch.active}
                    className="btn btn-primary"
                  >
                    <Icon name="globe" size={16} />
                    ابحث مباشرة في حراج الآن
                    {filters.query ? ` عن «${filters.query}»` : ""}
                  </button>
                )}
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={reset}
                    className="btn btn-ghost"
                  >
                    إعادة ضبط جميع الفلاتر
                  </button>
                )}
                {savedOnly && (
                  <Link href="/" className="btn btn-primary">
                    الانتقال للبحث عن وظائف
                  </Link>
                )}
              </div>
            </div>
          )}

          {visible.length > 0 && (
            <div className="method-note">
              <Icon name="shield" size={18} />
              <span>
                <b>منهجية التوثيق في مِشراح:</b> كل بطاقة ظاهرة أعلاه تم فتح صفحتها
                الفردية في حراج والتحقق من أنها إعلان توظيف نشط (وليست سيرة باحث عن
                عمل أو بيع خدمة)، مع فصل موقع العمل الفعلي عن موقع المعلن.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Quick Preview & Instant Apply Drawer */}
      <QuickPreviewDrawer
        job={previewJob}
        profile={profile}
        onClose={() => setPreviewJobId(null)}
        onStageChange={(id, patchData) => live.patchJob(id, patchData)}
      />

      {/* Toast Notification */}
      {notice && (
        <div className="toast no-print" role="status">
          <Icon name="check" size={16} />
          <span>{notice}</span>
          <button
            type="button"
            className="toast-close"
            onClick={() => setNotice("")}
            aria-label="إغلاق"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function QualityMetric({
  icon,
  tone,
  number,
  label,
  hint,
  active,
  onClick,
}: {
  icon: IconName;
  tone: "green" | "blue" | "purple" | "peach";
  number: number;
  label: string;
  hint: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`metric-card text-right ${active ? "is-active" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`job-category-icon tone-${tone}`}>
          <Icon name={icon} size={19} />
        </span>
        <strong
          className="text-2xl font-bold text-ink"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {ar(number)}
        </strong>
      </div>
      <div className="mt-2.5 text-xs font-bold text-ink">{label}</div>
      <div className="mt-0.5 text-[11px] text-muted">{hint}</div>
    </button>
  );
}

function FilterSelect({
  label,
  icon,
  value,
  onChange,
  children,
}: {
  label: string;
  icon: IconName;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="filter-group">
      <label className="label mb-1.5 flex items-center gap-1.5">
        <Icon name={icon} size={13} />
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field !py-2 text-xs"
      >
        {children}
      </select>
    </div>
  );
}

function FilterCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2.5 text-xs text-ink cursor-pointer py-1 select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-line accent-forest"
      />
      <span>{label}</span>
    </label>
  );
}

function JobCard({
  job,
  now,
  profile,
  onSave,
  onPreview,
  busy,
}: {
  job: JobView;
  now: number;
  profile?: Profile | null;
  onSave: () => void;
  onPreview: () => void;
  busy: boolean;
}) {
  const meta = CATEGORY_META[job.category] ?? CATEGORY_META.other;
  const isNew = withinHours(job.publishedAt ?? job.activityAt, 3, now);
  const explicit = job.locationSource === "work_text";
  const map = job.publishedMapUrl ?? areaMapSearch(job.city, job.district);
  const match = computeProfileMatch(job, profile);
  const stageKey = (
    job.applicationStage && job.applicationStage !== "none"
      ? job.applicationStage
      : job.saved
      ? "saved"
      : "none"
  ) as ApplicationStage;
  const stageInfo = STAGE_MAP[stageKey];

  const summary = job.description
    .replace(/^نوع العرض:.*$/gm, "")
    .replace(/^المستوى المهني:.*$/gm, "")
    .replace(/\(\s*رقم الجوال[^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const quickWhatsApp =
    job.contactMethod === "واتساب" && job.contactValue && job.status !== "suspicious"
      ? contactHref(job, buildPersonalizedMessage(job, profile))
      : null;

  return (
    <article
      className={`job-card pro-job-card ${isNew ? "is-new" : ""}`}
      data-job-id={job.id}
    >
      {/* Top Meta Row */}
      <div className="job-topline">
        <span className={`job-category-icon tone-${meta.tone}`}>
          <Icon name={meta.icon} size={20} />
        </span>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="job-age">
            <Icon name="clock" size={12} />
            {ageText(job.publishedAt ?? job.activityAt, now)}
          </span>
          {isNew && <span className="fresh-badge">جديد</span>}
          <span
            className={`score-pill ${
              job.score >= 80
                ? "excellent"
                : job.score >= 65
                ? "good"
                : "fair"
            }`}
            title="درجة جودة ووضوح الإعلان من ١٠٠"
          >
            {ar(job.score)}/١٠٠
          </span>
          {match && match.percent >= 70 && (
            <span
              className="chip chip-green !py-0.5 !text-[10px]"
              title={match.reasons.join(" · ")}
            >
              مطابقة {ar(match.percent)}٪
            </span>
          )}
        </div>

        <button
          type="button"
          className={`save-job ${stageKey !== "none" ? "saved" : ""}`}
          onClick={onSave}
          disabled={busy}
          aria-label={
            stageKey !== "none" ? `إلغاء حفظ ${job.title}` : `حفظ ${job.title}`
          }
          aria-pressed={stageKey !== "none"}
          title={stageKey !== "none" ? stageInfo.label : "حفظ في متتبع طلباتي"}
        >
          <Icon name="bookmark" size={17} />
        </button>
      </div>

      {/* Employer & Hiring Verification */}
      <div className="job-employer">
        <span className="truncate">
          {job.employer ?? `المعلن: ${job.author ?? "حساب موثق بحراج"}`}
        </span>
        <span
          className="intent-indicator"
          title={job.hiringEvidence ?? "شاغر توظيف متحقق"}
        >
          <Icon name="check" size={11} />
          شاغر توظيف
        </span>
      </div>

      {/* Title */}
      <h3 className="job-title">
        <button
          type="button"
          onClick={onPreview}
          className="text-right hover:text-forest transition-colors"
        >
          {job.title}
        </button>
      </h3>

      {/* Location Verification Box */}
      <div className={`job-place ${explicit ? "explicit" : "advertiser"}`}>
        <span className="job-place-icon">
          <Icon name="pin" size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <strong className="truncate block">
            {job.workCities.length > 1 ? job.workCities.join(" · ") : job.city}
            {job.district ? `، حي ${job.district}` : ""}
          </strong>
          <small>
            {explicit
              ? "موقع العمل الفعلي · مستخرج من النص"
              : job.locationSource === "advertiser"
              ? "موقع حساب المعلن · تأكد من الفرع"
              : "الموقع يحتاج تأكيد"}
          </small>
        </div>
        {map && (
          <a
            href={map}
            target="_blank"
            rel="noopener noreferrer nofollow"
            title="عرض النطاق الجغرافي على الخريطة"
            aria-label={`خريطة ${job.city}`}
            className="text-muted hover:text-forest p-1"
          >
            <Icon name="external" size={13} />
          </a>
        )}
      </div>

      {job.locationConflict && (
        <div className="location-conflict-note">
          <Icon name="info" size={12} />
          <span>
            حساب المعلن في {job.advertiserCity}؛ ومقر العمل في{" "}
            {job.workCities.join("، ") || job.workCity}.
          </span>
        </div>
      )}

      {/* Smart Tags */}
      <div className="job-tags">
        <span className="job-tag">{meta.label}</span>
        {job.employmentType && (
          <span className="job-tag">
            {EMPLOYMENT_LABEL[job.employmentType] ?? job.employmentType}
          </span>
        )}
        {job.shiftType && SHIFT_LABEL[job.shiftType] && (
          <span className="job-tag">{SHIFT_LABEL[job.shiftType]}</span>
        )}
        {job.genderPolicy !== "any" && GENDER_LABEL[job.genderPolicy] && (
          <span className="job-tag">{GENDER_LABEL[job.genderPolicy]}</span>
        )}
        {job.residentsStatus === "yes" && (
          <span className="job-tag green">يقبل المقيمين / نقل كفالة</span>
        )}
        {job.residentsStatus === "no" && (
          <span className="job-tag amber">سعوديون فقط</span>
        )}
        {job.drivingStatus === "required" && (
          <span className="job-tag amber">يتطلب قيادة</span>
        )}
        {stageKey !== "none" && (
          <span className="job-tag green">★ {stageInfo.shortLabel}</span>
        )}
      </div>

      {job.status === "suspicious" && (
        <div className="job-alert">
          تحذير أمان: لا تدفع رسومًا ولا تشارك رموز تحقق سرية.
        </div>
      )}

      {/* Snippet */}
      <p className="job-summary">{summary}</p>

      {/* Salary Strip */}
      <div
        className={`job-salary ${
          !job.salaryText && !job.salarySar ? "not-specified" : ""
        }`}
      >
        <span className="salary-caption">
          <Icon name="wallet" size={14} /> الراتب
        </span>
        <span className="salary-literal">
          {formatSalaryRange(job.salarySar, job.salaryMaxSar, job.salaryText)}
        </span>
      </div>

      {/* Card Actions Footer */}
      <div className="job-bottom">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPreview}
            className="job-preview-btn"
          >
            <Icon name="eye" size={14} />
            معاينة وتقديم
          </button>

          {quickWhatsApp && (
            <a
              href={quickWhatsApp}
              target="_blank"
              rel="noopener noreferrer"
              className="job-whatsapp-btn"
              title="مراسلة فورية عبر واتساب بنص تقديم جاهز"
            >
              <Icon name="message" size={13} />
              واتساب
            </a>
          )}
        </div>

        <Link href={`/opportunities/${job.id}`} className="job-link">
          التفاصيل <Icon name="arrow" size={13} />
        </Link>
      </div>
    </article>
  );
}
