import { eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  opportunities,
  scanRuns,
  scanTerms,
  type NewOpportunity,
  type Opportunity,
} from "@/db/schema";
import { analyzeAd, computeScore } from "./classify";
import {
  discoverJobSources,
  fetchAdPage,
  fetchListingPage,
  fetchSearchPage,
  type HarajAdPage,
  type HarajSearchItem,
  type PublicSource,
} from "./haraj";
import { canonicalCity, resolveLocation } from "./geography";
import { jobFingerprint } from "./job-identity";
import { CLASSIFICATION_VERSION, RECHECK_AFTER_MS } from "./policy";
import { ALL_SOURCES } from "./queries-matrix";

export type ScanSummary = {
  term: string;
  groupNo: number;
  ok: boolean;
  examined: number;
  opened: number;
  kept: number;
  excluded: number;
  durationMs: number;
  error?: string;
  added?: number;
  failedPages?: number;
  sources?: number;
  duplicates?: number;
};

export type ScanProgress = {
  term: string;
  completed: number;
  total: number;
  examined: number;
  opened: number;
  kept?: number;
};

export function buildRow(
  item: HarajSearchItem,
  page: HarajAdPage | null,
  term: string,
  openedAt: Date | null
): NewOpportunity {
  const title = page?.title ?? item.title;
  const description = page?.description ?? item.description;
  const rawTags = page?.tags?.length ? page.tags : item.tags;

  const analysis = analyzeAd({
    title,
    description,
    offerType: page?.offerType ?? item.offerType,
    contractType: page?.contractType ?? item.contractType,
    experienceLevel: page?.experienceLevel ?? item.experienceLevel,
    qualification: page?.qualification ?? item.qualification,
    tags: rawTags,
  });

  const now = new Date();
  const publishedAt = page?.publishedAt ?? item.publishedAt;
  const modified = page?.modifiedAt ?? item.modifiedAt;
  const hours = publishedAt
    ? (now.getTime() - publishedAt.getTime()) / 3_600_000
    : page?.hoursAgo ?? item.hoursAgo;
  const activityAt =
    publishedAt ??
    (hours !== null ? new Date(now.getTime() - hours * 3_600_000) : null);

  const pageOpened =
    !!page && page.httpStatus === 200 && page.active && !!page.description;

  let status = analysis.status;
  let exclusionKind = analysis.exclusionKind;
  let exclusionReason = analysis.exclusionReason;

  if (status !== "excluded") {
    if (page && !pageOpened) {
      status = "excluded";
      exclusionKind =
        page.httpStatus === 404 || page.httpStatus === 410
          ? "deleted"
          : "unverified";
      exclusionReason = "صفحة الإعلان لم تعد تعرض محتوى نشطًا قابلًا للتحقق.";
    } else if (!pageOpened) {
      status = "review";
      exclusionKind = "unverified";
      exclusionReason = "بانتظار فتح صفحة الإعلان للتحقق الكامل.";
    } else if (!activityAt) {
      status = "review";
      exclusionKind = "unknown_time";
      exclusionReason = "وقت النشر غير ظاهر في صفحة المصدر.";
    } else if (exclusionKind !== "ambiguous" && status !== "suspicious") {
      status = "shortlist";
      exclusionKind = null;
      exclusionReason = null;
    }
  }

  const location = resolveLocation({
    title,
    description,
    advertiserCity: page?.city ?? item.city,
    advertiserDistrict: page?.district ?? item.district,
    advertiserRegion: page?.advertiserRegion ?? item.advertiserRegion,
  });

  const author = page?.author ?? item.author;
  const contentKey = jobFingerprint(author, location.city, description);
  const parts = computeScore(analysis, {
    hoursAgo: hours,
    pageOpened,
    employerNamed: Boolean(analysis.employer),
    descriptionLength: description.length,
  });

  return {
    harajId: item.harajId,
    url: item.url,
    title,
    description,
    author,
    employer: analysis.employer,
    ...location,
    category: analysis.category,
    genderPolicy: analysis.genderPolicy,
    shiftType: analysis.shiftType,
    tags: analysis.tags,
    publishedRaw: page?.publishedRaw ?? item.publishedRaw,
    postedHoursAgo: hours === null ? null : Math.max(0, Math.floor(hours)),
    publishedAt,
    activityAt,
    sourceUpdatedAt: modified,
    observedAt: now,
    timeKind: publishedAt
      ? modified && modified.getTime() > publishedAt.getTime() + 60_000
        ? "updated"
        : "published"
      : "relative",
    pageOpened,
    openedAt: pageOpened ? openedAt : null,
    httpStatus: page?.httpStatus ?? null,
    verificationSource: pageOpened ? "public_page" : "public_listing",
    active: pageOpened,
    sourceQuery: term,
    status,
    exclusionKind,
    exclusionReason,
    redFlags: analysis.redFlags,
    salaryText: analysis.salaryText,
    salarySar: analysis.salarySar,
    salaryMaxSar: analysis.salaryMaxSar,
    schedule: analysis.schedule,
    requirements: analysis.requirements,
    computerSkills: analysis.computerSkills,
    contactMethod: analysis.contactMethod,
    contactValue: analysis.contactValue,
    residentsStatus: analysis.residentsStatus,
    drivingStatus: analysis.drivingStatus,
    stabilityNote: analysis.stabilityNote,
    whyFits: analysis.whyFits,
    toConfirm: analysis.toConfirm,
    offerType: page?.offerType ?? item.offerType ?? null,
    employmentType: analysis.employmentType,
    experienceLevel: analysis.experienceLevel,
    qualification: analysis.qualification,
    hiringEvidence: analysis.hiringEvidence,
    classificationConfidence: analysis.classificationConfidence,
    classificationVersion: CLASSIFICATION_VERSION,
    contentKey,
    duplicateOf: null,
    scoreStability: parts.scoreStability,
    scoreSpeed: parts.scoreSpeed,
    scoreFit: parts.scoreFit,
    scoreFreshness: parts.scoreFreshness,
    scoreClarity: parts.scoreClarity,
    scoreResidents: parts.scoreResidents,
    scoreDeduction: parts.scoreDeduction,
    deductionNote: parts.deductionNote,
    score: status === "excluded" ? 0 : parts.score,
    updatedAt: now,
  };
}

async function saveRow(row: NewOpportunity): Promise<boolean> {
  // Never overwrite personal job-seeker tracking state on refresh.
  const {
    harajId,
    saved: _s,
    applicationStage: _st,
    interviewAt: _iv,
    notes: _n,
    contactedAt: _c,
    firstSeenAt: _f,
    ...values
  } = row;
  void harajId;
  void _s;
  void _st;
  void _iv;
  void _n;
  void _c;
  void _f;

  const [existing] = await db
    .select({ id: opportunities.id })
    .from(opportunities)
    .where(eq(opportunities.harajId, row.harajId))
    .limit(1);

  await db
    .insert(opportunities)
    .values(row)
    .onConflictDoUpdate({
      target: opportunities.harajId,
      set: values,
    });

  return !existing;
}

function cachedPage(row: Opportunity): HarajAdPage {
  return {
    httpStatus: 200,
    title: row.title,
    description: row.description,
    publishedRaw: row.publishedRaw,
    hoursAgo: row.activityAt
      ? (Date.now() - row.activityAt.getTime()) / 3_600_000
      : null,
    publishedAt: row.publishedAt,
    modifiedAt: row.sourceUpdatedAt,
    city: row.advertiserCity,
    district: row.advertiserDistrict,
    advertiserRegion: row.advertiserRegion,
    author: row.author,
    active: row.active,
    contactAvailable: true,
    offerType: row.offerType,
    contractType: row.employmentType,
    experienceLevel: row.experienceLevel,
    qualification: row.qualification,
    tags: row.tags,
  };
}

export async function deduplicateOpportunities(): Promise<number> {
  const rows = await db
    .select({
      id: opportunities.id,
      contentKey: opportunities.contentKey,
      publishedAt: opportunities.publishedAt,
      activityAt: opportunities.activityAt,
      duplicateOf: opportunities.duplicateOf,
    })
    .from(opportunities)
    .where(isNotNull(opportunities.contentKey));

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!r.contentKey) continue;
    const list = groups.get(r.contentKey) ?? [];
    list.push(r);
    groups.set(r.contentKey, list);
  }

  let marked = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort(
      (a, b) =>
        (b.publishedAt ?? b.activityAt ?? new Date(0)).getTime() -
          (a.publishedAt ?? a.activityAt ?? new Date(0)).getTime() ||
        b.id - a.id
    );
    const primary = list[0];
    if (primary.duplicateOf !== null) {
      await db
        .update(opportunities)
        .set({ duplicateOf: null })
        .where(eq(opportunities.id, primary.id));
    }
    for (const dup of list.slice(1)) {
      marked++;
      if (dup.duplicateOf !== primary.id) {
        await db
          .update(opportunities)
          .set({ duplicateOf: primary.id })
          .where(eq(opportunities.id, dup.id));
      }
    }
  }
  return marked;
}

async function ingest(
  items: HarajSearchItem[],
  label: string,
  summary: ScanSummary,
  seen: Set<string>,
  signal?: AbortSignal,
  maxToOpen = 18
) {
  const unseen = items.filter((item) => {
    if (seen.has(item.harajId)) return false;
    seen.add(item.harajId);
    return true;
  });

  let openedBudget = 0;

  for (let i = 0; i < unseen.length; i += 4) {
    if (signal?.aborted) {
      throw new Error("أُوقف البحث بناءً على طلبك؛ حُفظ ما اكتمل التحقق منه.");
    }
    await Promise.all(
      unseen.slice(i, i + 4).map(async (item) => {
        summary.examined++;
        const quick = analyzeAd(item);
        const [existing] = await db
          .select()
          .from(opportunities)
          .where(eq(opportunities.harajId, item.harajId))
          .limit(1);

        let page: HarajAdPage | null = null;
        let openedAt: Date | null = null;

        if (quick.status !== "excluded") {
          const freshEnough =
            existing?.pageOpened &&
            existing.verificationSource === "public_page" &&
            existing.classificationVersion === CLASSIFICATION_VERSION &&
            existing.openedAt &&
            Date.now() - existing.openedAt.getTime() < RECHECK_AFTER_MS &&
            (!item.modifiedAt ||
              !existing.sourceUpdatedAt ||
              item.modifiedAt <= existing.sourceUpdatedAt);

          if (freshEnough && existing) {
            page = cachedPage(existing);
            openedAt = existing.openedAt;
          } else if (openedBudget < maxToOpen) {
            openedBudget++;
            try {
              page = await fetchAdPage(item.url);
              if (page.httpStatus === 200 && page.active) {
                openedAt = new Date();
                summary.opened++;
              }
            } catch {
              summary.failedPages = (summary.failedPages ?? 0) + 1;
            }
          }
        }

        const built = buildRow(item, page, label, openedAt);
        const isNew = await saveRow(built);
        if (built.status === "shortlist" || built.status === "suspicious") {
          summary.kept++;
          if (isNew) summary.added = (summary.added ?? 0) + 1;
        } else {
          summary.excluded++;
        }
      })
    );
  }
}

export async function runHarajScan(input: {
  term: string;
  groupNo?: number;
  sourceUrl?: string;
  signal?: AbortSignal;
  onProgress?: (p: ScanProgress) => void;
}): Promise<ScanSummary> {
  const started = Date.now();
  const cleanTerm = input.term.trim();
  const groupNo = input.groupNo ?? 0;

  const [run] = await db
    .insert(scanRuns)
    .values({
      classificationVersion: CLASSIFICATION_VERSION,
      term: cleanTerm,
      groupNo,
      startedAt: new Date(),
    })
    .returning();

  const summary: ScanSummary = {
    term: cleanTerm,
    groupNo,
    ok: false,
    examined: 0,
    opened: 0,
    kept: 0,
    excluded: 0,
    added: 0,
    sources: 1,
    durationMs: 0,
  };

  try {
    input.onProgress?.({
      term: cleanTerm,
      completed: 0,
      total: 1,
      examined: 0,
      opened: 0,
      kept: 0,
    });

    const items = input.sourceUrl
      ? await fetchListingPage(input.sourceUrl)
      : await fetchSearchPage(cleanTerm);

    const seen = new Set<string>();
    await ingest(items, cleanTerm, summary, seen, input.signal, 22);
    summary.duplicates = await deduplicateOpportunities();
    summary.ok = true;

    input.onProgress?.({
      term: cleanTerm,
      completed: 1,
      total: 1,
      examined: summary.examined,
      opened: summary.opened,
      kept: summary.kept,
    });

    await db
      .update(scanTerms)
      .set({
        executed: true,
        lastRunAt: new Date(),
        examined: summary.examined,
        kept: summary.kept,
        excluded: summary.excluded,
      })
      .where(eq(scanTerms.term, cleanTerm));
  } catch (err) {
    summary.error =
      err instanceof Error ? err.message : "تعذّر إكمال الاتصال بالمصدر";
  }

  summary.durationMs = Date.now() - started;
  await db
    .update(scanRuns)
    .set({
      finishedAt: new Date(),
      durationMs: summary.durationMs,
      examined: summary.examined,
      opened: summary.opened,
      kept: summary.kept,
      excluded: summary.excluded,
      error: summary.error ?? null,
    })
    .where(eq(scanRuns.id, run.id));

  return summary;
}

export async function crawlJobsFeed(input: {
  mode?: "quick" | "deep";
  cursor?: number;
  city?: string;
  region?: string;
  signal?: AbortSignal;
  onProgress?: (p: ScanProgress) => void;
} = {}): Promise<ScanSummary> {
  const started = Date.now();
  const mode = input.mode ?? "quick";
  const city = canonicalCity(input.city);
  const label = city
    ? `مزامنة وظائف (${city})`
    : mode === "deep"
    ? "تمشيط موسّع متعدد المصادر"
    : "مزامنة حية لقسم الوظائف";

  const [run] = await db
    .insert(scanRuns)
    .values({
      classificationVersion: CLASSIFICATION_VERSION,
      term: label,
      groupNo: mode === "deep" ? 9 : 8,
      startedAt: new Date(),
    })
    .returning();

  const summary: ScanSummary = {
    term: label,
    groupNo: mode === "deep" ? 9 : 8,
    ok: false,
    examined: 0,
    opened: 0,
    kept: 0,
    excluded: 0,
    added: 0,
    sources: 0,
    durationMs: 0,
  };

  try {
    const seen = new Set<string>();
    const queue: PublicSource[] = [];

    // 1. Discover root /tags/وظائف + dynamic subsections
    let rootItems: HarajSearchItem[] = [];
    try {
      const discovered = await discoverJobSources();
      rootItems = discovered.items;
      if (mode === "deep") {
        queue.push(...discovered.sources.slice(0, 5));
      }
    } catch {
      queue.push({
        label: "قسم: وظائف",
        url: `https://haraj.com.sa/tags/${encodeURIComponent("وظائف")}`,
      });
    }

    // 2. Add targeted city or rotating keyword queries
    if (city && city !== "all") {
      queue.unshift({
        label: `وظائف ${city}`,
        url: `https://haraj.com.sa/search/${encodeURIComponent(`مطلوب موظف ${city}`)}`,
      });
    }

    const cursor = input.cursor ?? 0;
    const count = mode === "deep" ? 5 : 2;
    for (let i = 0; i < count; i++) {
      const entry = ALL_SOURCES[(cursor + i) % ALL_SOURCES.length];
      if (entry) {
        queue.push({
          label: entry.term,
          url:
            entry.sourceUrl ??
            `https://haraj.com.sa/search/${encodeURIComponent(entry.term)}`,
        });
      }
    }

    const total = (rootItems.length ? 1 : 0) + queue.length;
    let completed = 0;

    if (rootItems.length) {
      input.onProgress?.({
        term: "قسم الوظائف العام",
        completed,
        total,
        examined: summary.examined,
        opened: summary.opened,
        kept: summary.kept,
      });
      await ingest(
        rootItems,
        "قسم الوظائف العام",
        summary,
        seen,
        input.signal,
        mode === "deep" ? 16 : 10
      );
      completed++;
      summary.sources = (summary.sources ?? 0) + 1;
    }

    for (const source of queue) {
      if (input.signal?.aborted) break;
      input.onProgress?.({
        term: source.label,
        completed,
        total,
        examined: summary.examined,
        opened: summary.opened,
        kept: summary.kept,
      });
      try {
        const items = await fetchListingPage(source.url);
        await ingest(
          items,
          source.label,
          summary,
          seen,
          input.signal,
          mode === "deep" ? 14 : 8
        );
        summary.sources = (summary.sources ?? 0) + 1;
      } catch {
        summary.failedPages = (summary.failedPages ?? 0) + 1;
      }
      completed++;
    }

    summary.duplicates = await deduplicateOpportunities();
    summary.ok = summary.examined > 0;
    input.onProgress?.({
      term: "اكتمل الفحص والتصنيف",
      completed: total,
      total,
      examined: summary.examined,
      opened: summary.opened,
      kept: summary.kept,
    });
  } catch (err) {
    summary.error =
      err instanceof Error ? err.message : "تعذّر إكمال التمشيط من المصدر";
  }

  summary.durationMs = Date.now() - started;
  await db
    .update(scanRuns)
    .set({
      finishedAt: new Date(),
      durationMs: summary.durationMs,
      examined: summary.examined,
      opened: summary.opened,
      kept: summary.kept,
      excluded: summary.excluded,
      error: summary.error ?? null,
    })
    .where(eq(scanRuns.id, run.id));

  return summary;
}

export async function verifyOpportunity(id: number): Promise<{
  ok: boolean;
  httpStatus?: number;
  active?: boolean;
  error?: string;
}> {
  const [row] = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.id, id))
    .limit(1);
  if (!row) return { ok: false, error: "الإعلان غير موجود في قاعدة البيانات" };

  try {
    const page = await fetchAdPage(row.url);
    const item: HarajSearchItem = {
      harajId: row.harajId,
      url: row.url,
      title: row.title,
      description: row.description,
      author: row.author,
      city: row.advertiserCity ?? row.city,
      district: row.advertiserDistrict ?? row.district,
      publishedRaw: row.publishedRaw,
      hoursAgo: row.postedHoursAgo,
      publishedAt: row.publishedAt,
      modifiedAt: row.sourceUpdatedAt,
      advertiserRegion: row.advertiserRegion,
      offerType: row.offerType,
      contractType: row.employmentType,
      experienceLevel: row.experienceLevel,
      qualification: row.qualification,
      tags: row.tags,
    };

    const updated = buildRow(
      item,
      page,
      row.sourceQuery || "تحقق مباشر",
      page.httpStatus === 200 && page.active ? new Date() : row.openedAt
    );
    await saveRow(updated);
    return {
      ok: true,
      httpStatus: page.httpStatus,
      active: page.httpStatus === 200 && page.active,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "تعذّر الوصول لصفحة المصدر",
    };
  }
}
