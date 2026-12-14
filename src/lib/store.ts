import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  opportunities,
  profiles,
  savedSearches,
  scanRuns,
  scanTerms,
  type Opportunity,
  type Profile,
  type SavedSearch,
  type ScanRun,
  type ScanTerm,
} from "@/db/schema";
import { ALL_TERMS } from "@/lib/queries-matrix";
import { regionOf } from "@/lib/geography";
import { CLASSIFICATION_VERSION, withinHours } from "@/lib/policy";

const DEFAULT_SAVED_SEARCHES = [
  {
    name: "مكتبي وإداري · الرياض",
    query: "",
    harajTerm: "مطلوب موظف اداري الرياض",
    filters: {
      categories: ["office"],
      region: "الرياض",
      city: "الرياض",
      hideDriving: true,
      period: "all",
    },
  },
  {
    name: "هندسة ومساحة وفنيون",
    query: "",
    harajTerm: "مطلوب مساح مهندس",
    filters: {
      categories: ["technical"],
      region: "all",
      city: "all",
      period: "all",
    },
  },
  {
    name: "مبيعات وكاشير براتب معلن",
    query: "",
    harajTerm: "مطلوب كاشير مبيعات",
    filters: {
      categories: ["sales", "cashier"],
      salaryOnly: true,
      hideDriving: true,
      period: "all",
    },
  },
  {
    name: "تقنية وتصميم ودعم فني",
    query: "",
    harajTerm: "مطلوب مصمم مبرمج دعم فني",
    filters: {
      categories: ["technology"],
      region: "all",
      city: "all",
      period: "all",
    },
  },
];

export async function ensureSeeded(): Promise<void> {
  if (ALL_TERMS.length) {
    await db
      .insert(scanTerms)
      .values(ALL_TERMS.map((t) => ({ term: t.term, groupNo: t.groupNo })))
      .onConflictDoNothing();
  }

  const existingSearches = await db.select({ id: savedSearches.id }).from(savedSearches).limit(1);
  if (existingSearches.length === 0) {
    await db.insert(savedSearches).values(DEFAULT_SAVED_SEARCHES);
  }
}

export function inWindow(row: Opportunity, now = new Date()): boolean {
  return withinHours(row.publishedAt ?? row.activityAt, 24, now.getTime());
}

export function isVisible(row: Opportunity): boolean {
  return (
    row.classificationVersion === CLASSIFICATION_VERSION &&
    row.verificationSource === "public_page" &&
    row.pageOpened &&
    row.active &&
    ["shortlist", "suspicious"].includes(row.status) &&
    Boolean(row.publishedAt ?? row.activityAt) &&
    (row.publishedAt ?? row.activityAt)!.getTime() <= Date.now() + 120_000
  );
}

export async function listOpportunities(filters?: {
  category?: string;
  band?: string;
  status?: string;
  saved?: boolean;
}): Promise<Opportunity[]> {
  const all = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.classificationVersion, CLASSIFICATION_VERSION))
    .orderBy(desc(opportunities.publishedAt));

  if (filters?.status === "audit") return all;
  if (filters?.status === "excluded")
    return all.filter((r) => r.status === "excluded");

  const savedKeys = new Set(
    all.filter((r) => (r.saved || r.applicationStage !== "none") && r.contentKey).map((r) => r.contentKey)
  );

  let rows = all
    .filter((r) => isVisible(r) && !r.duplicateOf)
    .map((r) =>
      !r.saved && r.contentKey && savedKeys.has(r.contentKey)
        ? { ...r, saved: true }
        : r
    );

  if (filters?.status && filters.status !== "all") {
    rows = rows.filter((r) => r.status === filters.status);
  }
  if (filters?.category && filters.category !== "all") {
    rows = rows.filter((r) => r.category === filters.category);
  }
  if (filters?.saved) {
    rows = rows.filter((r) => r.saved || r.applicationStage !== "none");
  }

  return rows.sort(
    (a, b) =>
      (b.publishedAt ?? b.activityAt)!.getTime() -
        (a.publishedAt ?? a.activityAt)!.getTime() || b.id - a.id
  );
}

export async function getOpportunity(id: number): Promise<Opportunity | null> {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return null;
  const [row] = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.id, id))
    .limit(1);
  if (!row) return null;
  if (!row.saved && row.contentKey) {
    const related = await db
      .select({ saved: opportunities.saved })
      .from(opportunities)
      .where(eq(opportunities.contentKey, row.contentKey));
    if (related.some((r) => r.saved)) return { ...row, saved: true };
  }
  return row;
}

export type Coverage = {
  total: number;
  opened: number;
  shortlist: number;
  review: number;
  suspicious: number;
  excluded: number;
  last24: number;
  last72: number;
  last7d: number;
  older: number;
  avgScore: number;
  withSalary: number;
  directContact: number;
  exclusionsByKind: { kind: string; count: number }[];
  categories: { category: string; count: number }[];
  lastScanAt: Date | null;
  scanCount: number;
  failedRuns: number;
  termsCount: number;
  confirmedPublished: number;
  relativeTime: number;
  drivingExcluded: number;
  savedCount: number;
  appliedCount: number;
  visible: number;
  duplicates: number;
  explicitLocations: number;
  advertiserLocations: number;
  locationConflicts: number;
  unverified: number;
  regionCount: number;
};

export async function getCoverage(): Promise<Coverage> {
  const [rows, runs, terms] = await Promise.all([
    db
      .select()
      .from(opportunities)
      .where(eq(opportunities.classificationVersion, CLASSIFICATION_VERSION)),
    db
      .select()
      .from(scanRuns)
      .where(eq(scanRuns.classificationVersion, CLASSIFICATION_VERSION))
      .orderBy(desc(scanRuns.startedAt)),
    db.select().from(scanTerms),
  ]);

  const visibleRows = rows.filter((r) => isVisible(r) && !r.duplicateOf);
  const now = Date.now();

  const exclusionsMap = new Map<string, number>();
  for (const r of rows) {
    if (r.exclusionKind) {
      exclusionsMap.set(
        r.exclusionKind,
        (exclusionsMap.get(r.exclusionKind) ?? 0) + 1
      );
    }
  }

  const catMap = new Map<string, number>();
  for (const r of visibleRows) {
    catMap.set(r.category, (catMap.get(r.category) ?? 0) + 1);
  }

  const regionsSet = new Set<string>();
  for (const r of visibleRows) {
    if (r.workCities?.length) {
      r.workCities.forEach((c) => {
        const reg = regionOf(c);
        if (reg !== "غير محددة") regionsSet.add(reg);
      });
    } else if (r.region && r.region !== "غير محددة") {
      regionsSet.add(r.region);
    }
  }

  const avgScore = visibleRows.length
    ? Math.round(
        visibleRows.reduce((acc, r) => acc + r.score, 0) / visibleRows.length
      )
    : 0;

  return {
    total: rows.length,
    opened: rows.filter(
      (r) => r.pageOpened && r.verificationSource === "public_page"
    ).length,
    shortlist: rows.filter((r) => r.status === "shortlist").length,
    review: rows.filter((r) => r.status === "review").length,
    suspicious: visibleRows.filter((r) => r.status === "suspicious").length,
    excluded: rows.filter((r) => r.status === "excluded").length,
    last24: visibleRows.filter((r) =>
      withinHours(r.publishedAt ?? r.activityAt, 24, now)
    ).length,
    last72: visibleRows.filter((r) =>
      withinHours(r.publishedAt ?? r.activityAt, 72, now)
    ).length,
    last7d: visibleRows.filter((r) =>
      withinHours(r.publishedAt ?? r.activityAt, 168, now)
    ).length,
    older: visibleRows.filter(
      (r) => !withinHours(r.publishedAt ?? r.activityAt, 168, now)
    ).length,
    avgScore,
    withSalary: visibleRows.filter((r) => Boolean(r.salaryText || r.salarySar))
      .length,
    directContact: visibleRows.filter((r) => Boolean(r.contactValue)).length,
    exclusionsByKind: [...exclusionsMap.entries()]
      .map(([kind, count]) => ({ kind, count }))
      .sort((a, b) => b.count - a.count),
    categories: [...catMap.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    lastScanAt: runs[0]?.startedAt ?? null,
    scanCount: runs.length,
    failedRuns: runs.filter((r) => Boolean(r.error)).length,
    termsCount: terms.length,
    confirmedPublished: visibleRows.filter((r) => Boolean(r.publishedAt)).length,
    relativeTime: visibleRows.filter((r) => !r.publishedAt && Boolean(r.activityAt))
      .length,
    drivingExcluded: visibleRows.filter((r) => r.drivingStatus === "required")
      .length,
    savedCount: visibleRows.filter(
      (r) => r.saved || r.applicationStage !== "none"
    ).length,
    appliedCount: visibleRows.filter((r) =>
      ["applied", "interview", "offer"].includes(r.applicationStage)
    ).length,
    visible: visibleRows.length,
    duplicates: rows.filter((r) => r.duplicateOf !== null).length,
    explicitLocations: visibleRows.filter(
      (r) => r.locationSource === "work_text"
    ).length,
    advertiserLocations: visibleRows.filter(
      (r) => r.locationSource === "advertiser"
    ).length,
    locationConflicts: visibleRows.filter((r) => r.locationConflict).length,
    unverified: rows.filter((r) => !r.pageOpened).length,
    regionCount: regionsSet.size,
  };
}

export async function getRecentRuns(limit = 50): Promise<ScanRun[]> {
  return db
    .select()
    .from(scanRuns)
    .where(eq(scanRuns.classificationVersion, CLASSIFICATION_VERSION))
    .orderBy(desc(scanRuns.startedAt))
    .limit(limit);
}

export async function getScanTerms(): Promise<ScanTerm[]> {
  await ensureSeeded();
  return db.select().from(scanTerms).orderBy(scanTerms.groupNo, scanTerms.id);
}

export async function getProfile(): Promise<Profile | null> {
  const [row] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, 1))
    .limit(1);
  return row ?? null;
}

export async function saveProfile(
  values: Partial<typeof profiles.$inferInsert>
): Promise<Profile> {
  const current = await getProfile();
  const payload: typeof profiles.$inferInsert = {
    id: 1,
    fullName: values.fullName !== undefined ? values.fullName : current?.fullName ?? null,
    jobTitleTarget:
      values.jobTitleTarget !== undefined
        ? values.jobTitleTarget
        : current?.jobTitleTarget ?? null,
    nationality:
      values.nationality !== undefined
        ? values.nationality
        : current?.nationality ?? null,
    preferredCity:
      values.preferredCity !== undefined
        ? values.preferredCity
        : current?.preferredCity ?? null,
    district:
      values.district !== undefined ? values.district : current?.district ?? null,
    iqamaTransferable:
      values.iqamaTransferable !== undefined
        ? values.iqamaTransferable
        : current?.iqamaTransferable ?? "unknown",
    yearsExperience:
      values.yearsExperience !== undefined
        ? values.yearsExperience
        : current?.yearsExperience ?? null,
    experienceNote:
      values.experienceNote !== undefined
        ? values.experienceNote
        : current?.experienceNote ?? null,
    englishLevel:
      values.englishLevel !== undefined
        ? values.englishLevel
        : current?.englishLevel ?? null,
    excelLevel:
      values.excelLevel !== undefined
        ? values.excelLevel
        : current?.excelLevel ?? null,
    skills: values.skills !== undefined ? values.skills : current?.skills ?? [],
    preferredCategories:
      values.preferredCategories !== undefined
        ? values.preferredCategories
        : current?.preferredCategories ?? [],
    selectedRegions:
      values.selectedRegions !== undefined
        ? values.selectedRegions
        : current?.selectedRegions ?? [],
    hideDriving:
      values.hideDriving !== undefined
        ? values.hideDriving
        : current?.hideDriving ?? false,
    searchPreferences:
      values.searchPreferences !== undefined
        ? values.searchPreferences
        : current?.searchPreferences ?? {},
    acceptRetail:
      values.acceptRetail !== undefined
        ? values.acceptRetail
        : current?.acceptRetail ?? true,
    acceptRestaurant:
      values.acceptRestaurant !== undefined
        ? values.acceptRestaurant
        : current?.acceptRestaurant ?? true,
    salaryTarget:
      values.salaryTarget !== undefined
        ? values.salaryTarget
        : current?.salaryTarget ?? null,
    updatedAt: new Date(),
  };

  const [saved] = await db
    .insert(profiles)
    .values(payload)
    .onConflictDoUpdate({
      target: profiles.id,
      set: payload,
    })
    .returning();
  return saved;
}

export async function listSavedSearches(): Promise<SavedSearch[]> {
  await ensureSeeded();
  return db
    .select()
    .from(savedSearches)
    .orderBy(desc(savedSearches.pinned), desc(savedSearches.createdAt));
}

export async function createSavedSearch(input: {
  name: string;
  query?: string;
  harajTerm?: string | null;
  filters?: Record<string, unknown>;
}): Promise<SavedSearch> {
  const [created] = await db
    .insert(savedSearches)
    .values({
      name: input.name.trim().slice(0, 80),
      query: (input.query ?? "").trim().slice(0, 120),
      harajTerm: input.harajTerm?.trim().slice(0, 120) || null,
      filters: input.filters ?? {},
      pinned: true,
    })
    .returning();
  return created;
}

export async function deleteSavedSearch(id: number): Promise<void> {
  if (!Number.isSafeInteger(id) || id < 1) return;
  await db.delete(savedSearches).where(eq(savedSearches.id, id));
}
