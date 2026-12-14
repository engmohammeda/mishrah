"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { JobView } from "@/lib/job-view";
import type { SyncView } from "@/lib/live-sync";
import type { Coverage } from "@/lib/store";
import type { ApplicationStage } from "@/lib/policy";

export type BoardStats = Omit<Coverage, "lastScanAt"> & {
  lastScanAt: string | null;
};

type Snapshot = {
  opportunities: JobView[];
  coverage: BoardStats;
  sync: SyncView;
  generatedAt: string;
  error?: string;
};

export type LiveSearchProgress = {
  active: boolean;
  term: string;
  examined: number;
  opened: number;
  kept: number;
};

export function useLiveJobs(
  initial: {
    jobs: JobView[];
    stats: BoardStats;
    sync: SyncView;
    now: number;
  },
  city: string,
  region = "all"
) {
  const [jobs, setJobs] = useState(initial.jobs);
  const [stats, setStats] = useState(initial.stats);
  const [sync, setSync] = useState(initial.sync);
  const [pending, setPending] = useState<JobView[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [visible, setVisible] = useState(true);
  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextAt, setNextAt] = useState(
    initial.jobs.length === 0 ? initial.now + 800 : initial.now + 45_000
  );
  const [now, setNow] = useState(initial.now);
  const [liveSearch, setLiveSearch] = useState<LiveSearchProgress>({
    active: false,
    term: "",
    examined: 0,
    opened: 0,
    kept: 0,
  });

  const controller = useRef<AbortController | null>(null);
  const searchController = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  const latestJobs = useRef(initial.jobs);
  const failureCount = useRef(0);
  const cityRef = useRef(city);
  const regionRef = useRef(region);
  const localOverrides = useRef(new Map<number, Partial<JobView>>());

  useEffect(() => {
    cityRef.current = city;
    regionRef.current = region;
  }, [city, region]);

  useEffect(() => {
    latestJobs.current = jobs;
  }, [jobs]);

  const applyOverrides = useCallback((rows: JobView[]) => {
    return rows.map((j) => {
      const ov = localOverrides.current.get(j.id);
      return ov ? { ...j, ...ov } : j;
    });
  }, []);

  const refresh = useCallback(
    async (manual = false) => {
      if (controller.current) return;
      const ac = new AbortController();
      controller.current = ac;
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/live", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            city: cityRef.current === "all" ? undefined : cityRef.current,
            region: regionRef.current === "all" ? undefined : regionRef.current,
            force: manual,
          }),
          signal: ac.signal,
          cache: "no-store",
        });

        const data = (await response.json()) as Snapshot;
        if (!response.ok) {
          throw new Error(data.error ?? "تعذّر الاتصال بالمصدر");
        }
        if (!Array.isArray(data.opportunities) || !data.sync) {
          throw new Error("استجابة غير مكتملة من المصدر");
        }
        if (!mounted.current) return;

        const incoming = applyOverrides(data.opportunities);
        setStats(data.coverage);
        setSync(data.sync);
        setNow(Date.now());

        if (data.sync.state === "error" || data.sync.state === "interrupted") {
          throw new Error(
            data.sync.lastError ?? "تعذّر التحديث؛ النتائج السابقة محفوظة."
          );
        }

        const known = new Set(latestJobs.current.map((j) => j.id));
        const newCount = incoming.filter((j) => !known.has(j.id)).length;

        if (manual || known.size === 0) {
          setJobs(incoming);
          latestJobs.current = incoming;
          setPending(null);
        } else {
          setJobs(incoming.filter((j) => known.has(j.id)));
          setPending(newCount ? incoming : null);
        }

        failureCount.current = 0;
        const allowed = data.sync.nextAllowedAt
          ? Date.parse(data.sync.nextAllowedAt)
          : 0;
        setNextAt(
          Math.max(
            Date.now() + (data.sync.state === "running" ? 20_000 : 60_000),
            allowed
          )
        );
      } catch (e) {
        if (ac.signal.aborted) return;
        if (mounted.current) {
          setError(e instanceof Error ? e.message : "تعذّر التحديث");
          failureCount.current++;
          setNextAt(
            Date.now() +
              Math.min(240_000, 60_000 * 2 ** Math.min(failureCount.current, 2))
          );
        }
      } finally {
        controller.current = null;
        if (mounted.current) setLoading(false);
      }
    },
    [applyOverrides]
  );

  const searchHarajLive = useCallback(
    async (rawTerm: string): Promise<{ ok: boolean; kept: number; examined: number; message: string }> => {
      const cleaned = rawTerm.trim();
      if (cleaned.length < 2) {
        return { ok: false, kept: 0, examined: 0, message: "اكتب كلمة بحث واضحة أولًا." };
      }

      searchController.current?.abort();
      const ac = new AbortController();
      searchController.current = ac;

      const effectiveTerm =
        !/مطلوب|وظائف|شاغر|قسم:/.test(cleaned)
          ? `مطلوب ${cleaned}${
              cityRef.current !== "all" && !cleaned.includes(cityRef.current)
                ? ` ${cityRef.current}`
                : ""
            }`
          : cleaned;

      setLiveSearch({
        active: true,
        term: effectiveTerm,
        examined: 0,
        opened: 0,
        kept: 0,
      });
      setError(null);

      try {
        const res = await fetch("/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ term: effectiveTerm }),
          signal: ac.signal,
        });
        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          throw new Error(
            (data as { error?: string }).error ?? "تعذّر بدء البحث المباشر"
          );
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalKept = 0;
        let finalExamined = 0;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.trim()) continue;
            const event = JSON.parse(line);
            if (event.type === "progress" && mounted.current) {
              setLiveSearch((prev) => ({
                ...prev,
                examined: event.examined ?? prev.examined,
                opened: event.opened ?? prev.opened,
                kept: event.kept ?? prev.kept,
              }));
            }
            if (event.type === "error") {
              throw new Error(event.error);
            }
            if (event.type === "done") {
              finalKept = event.kept ?? 0;
              finalExamined = event.examined ?? 0;
              if (event.snapshot && mounted.current) {
                const snap = event.snapshot as Snapshot;
                const merged = applyOverrides(snap.opportunities);
                setJobs(merged);
                latestJobs.current = merged;
                setStats(snap.coverage);
                setSync(snap.sync);
                setPending(null);
                setNow(Date.now());
              }
            }
          }
        }

        return {
          ok: true,
          kept: finalKept,
          examined: finalExamined,
          message: `اكتمل البحث الحي في حراج عن «${effectiveTerm}»: فُحص ${finalExamined} إعلانًا وتوثقت ${finalKept} وظيفة نشطة.`,
        };
      } catch (e) {
        if (ac.signal.aborted) {
          return {
            ok: false,
            kept: 0,
            examined: 0,
            message: "تم إيقاف البحث المباشر.",
          };
        }
        const msg = e instanceof Error ? e.message : "تعذّر إكمال البحث المباشر";
        if (mounted.current) setError(msg);
        return { ok: false, kept: 0, examined: 0, message: msg };
      } finally {
        searchController.current = null;
        if (mounted.current) {
          setLiveSearch((prev) => ({ ...prev, active: false }));
        }
      }
    },
    [applyOverrides]
  );

  const cancelLiveSearch = useCallback(() => {
    searchController.current?.abort();
  }, []);

  useEffect(() => {
    mounted.current = true;
    setVisible(!document.hidden);
    setOnline(navigator.onLine);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const visibility = () => {
      const value = !document.hidden;
      setVisible(value);
      if (value && navigator.onLine) setNextAt((prev) => Math.min(prev, Date.now() + 2000));
    };
    const connection = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) setNextAt(Date.now() + 1000);
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      mounted.current = false;
      clearInterval(tick);
      controller.current?.abort();
      searchController.current?.abort();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);

  useEffect(() => {
    if (enabled && visible && online && !loading && !liveSearch.active && now >= nextAt) {
      void refresh(false);
    }
  }, [enabled, visible, online, loading, liveSearch.active, now, nextAt, refresh]);

  const applyPending = () => {
    if (pending) {
      setJobs(pending);
      latestJobs.current = pending;
      setPending(null);
    }
  };

  const patchJob = (
    id: number,
    patch: {
      saved?: boolean;
      applicationStage?: ApplicationStage;
      notes?: string | null;
      interviewAt?: string | null;
      contactedAt?: string | null;
    }
  ) => {
    const prev = localOverrides.current.get(id) ?? {};
    localOverrides.current.set(id, { ...prev, ...patch });
    setJobs((rows) => rows.map((j) => (j.id === id ? { ...j, ...patch } : j)));
    setPending((rows) =>
      rows ? rows.map((j) => (j.id === id ? { ...j, ...patch } : j)) : null
    );
  };

  const count = pending?.filter((j) => !jobs.some((r) => r.id === j.id)).length ?? 0;
  const stale = !sync.lastSuccessAt || now - Date.parse(sync.lastSuccessAt) > 240_000;
  const status = !online
    ? "offline"
    : !enabled || !visible
    ? "paused"
    : loading || liveSearch.active
    ? "refreshing"
    : error
    ? "error"
    : sync.state === "running"
    ? "waiting"
    : sync.state === "partial"
    ? "partial"
    : stale
    ? "stale"
    : "live";

  return {
    jobs,
    stats,
    sync,
    pendingCount: count,
    applyPending,
    patchJob,
    enabled,
    setEnabled,
    loading,
    error,
    status,
    now,
    seconds: Math.max(0, Math.ceil((nextAt - now) / 1000)),
    refresh,
    liveSearch,
    searchHarajLive,
    cancelLiveSearch,
  };
}
