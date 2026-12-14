import { randomUUID } from "node:crypto";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { liveSync } from "@/db/schema";
import {
  crawlJobsFeed,
  runHarajScan,
  type ScanProgress,
  type ScanSummary,
} from "./scout";
import { LEASE_MS, SOURCE_COOLDOWN_MS } from "./policy";

export type SyncView = {
  state: string;
  lastStartedAt: string | null;
  lastSuccessAt: string | null;
  lastFinishedAt: string | null;
  nextAllowedAt: string | null;
  lastError: string | null;
  lastAdded: number;
  lastExamined: number;
  sourcesChecked: number;
  intervalSeconds: number;
};

export async function getSyncState() {
  await db.insert(liveSync).values({ id: 1 }).onConflictDoNothing();
  const [state] = await db.select().from(liveSync).where(eq(liveSync.id, 1));
  return state;
}

export function serializeSync(s: typeof liveSync.$inferSelect): SyncView {
  const state =
    s.state === "running" && s.leaseUntil && s.leaseUntil.getTime() < Date.now()
      ? "interrupted"
      : s.state;
  return {
    state,
    lastStartedAt: s.lastStartedAt?.toISOString() ?? null,
    lastSuccessAt: s.lastSuccessAt?.toISOString() ?? null,
    lastFinishedAt: s.lastFinishedAt?.toISOString() ?? null,
    nextAllowedAt: s.nextAllowedAt?.toISOString() ?? null,
    lastError:
      state === "interrupted"
        ? "لم تكتمل المزامنة السابقة؛ سيُعاد التحقق تلقائيًا."
        : s.lastError,
    lastAdded: s.lastAdded,
    lastExamined: s.lastExamined,
    sourcesChecked: s.sourcesChecked,
    intervalSeconds: 60,
  };
}

/**
 * Direct user-initiated live job search: NEVER blocked by background auto-sync cooldowns!
 */
export async function runDirectJobSearch(input: {
  term: string;
  groupNo?: number;
  signal?: AbortSignal;
  onProgress?: (p: ScanProgress) => void;
}): Promise<{ summary: ScanSummary; sync: SyncView }> {
  const summary = await runHarajScan({
    term: input.term,
    groupNo: input.groupNo,
    signal: input.signal,
    onProgress: input.onProgress,
  });

  if (summary.ok) {
    await db
      .update(liveSync)
      .set({
        lastSuccessAt: new Date(),
        lastFinishedAt: new Date(),
        lastAdded: summary.added ?? 0,
        lastExamined: summary.examined,
        lastError: null,
      })
      .where(eq(liveSync.id, 1));
  }

  return {
    summary,
    sync: serializeSync(await getSyncState()),
  };
}

/**
 * Background / feed synchronization with expiring database lease.
 */
export async function synchronize(
  input: {
    mode?: "quick" | "deep";
    city?: string;
    region?: string;
    term?: string;
    force?: boolean;
    signal?: AbortSignal;
    onProgress?: (p: ScanProgress) => void;
  } = {}
): Promise<{ skipped: boolean; summary?: ScanSummary; sync: SyncView }> {
  // If user requested a specific keyword search, execute immediately without lease blocking.
  if (input.term) {
    const res = await runDirectJobSearch({
      term: input.term,
      signal: input.signal,
      onProgress: input.onProgress,
    });
    return { skipped: false, summary: res.summary, sync: res.sync };
  }

  const current = await getSyncState();
  const now = new Date();
  const token = randomUUID();

  const leaseCondition = input.force
    ? and(
        eq(liveSync.id, 1),
        or(isNull(liveSync.leaseUntil), lt(liveSync.leaseUntil, now))
      )
    : and(
        eq(liveSync.id, 1),
        or(isNull(liveSync.leaseUntil), lt(liveSync.leaseUntil, now)),
        or(isNull(liveSync.nextAllowedAt), lt(liveSync.nextAllowedAt, now))
      );

  const [lease] = await db
    .update(liveSync)
    .set({
      state: "running",
      leaseToken: token,
      leaseUntil: new Date(Date.now() + LEASE_MS),
      lastStartedAt: now,
      nextAllowedAt: new Date(Date.now() + SOURCE_COOLDOWN_MS),
    })
    .where(leaseCondition)
    .returning();

  if (!lease) {
    return { skipped: true, sync: serializeSync(await getSyncState()) };
  }

  let summary: ScanSummary | undefined;
  try {
    summary = await crawlJobsFeed({
      mode: input.mode ?? "quick",
      cursor: current.sourceCursor,
      city: input.city,
      region: input.region,
      signal: input.signal,
      onProgress: input.onProgress,
    });

    const failure = !summary.ok;
    const partial = !failure && !!summary.failedPages;

    await db
      .update(liveSync)
      .set({
        state: failure ? "error" : partial ? "partial" : "idle",
        leaseToken: null,
        leaseUntil: null,
        lastFinishedAt: new Date(),
        lastSuccessAt: failure ? current.lastSuccessAt : new Date(),
        lastError:
          summary.error ??
          (partial
            ? `تعذّر فتح ${summary.failedPages} صفحة فرعية؛ حُفظت الوظائف المتحققة بالكامل.`
            : null),
        lastAdded: summary.added ?? 0,
        lastExamined: summary.examined,
        sourcesChecked: summary.sources ?? 0,
        sourceCursor: current.sourceCursor + 2,
        nextAllowedAt: new Date(
          Date.now() + (failure ? 90_000 : SOURCE_COOLDOWN_MS)
        ),
      })
      .where(and(eq(liveSync.id, 1), eq(liveSync.leaseToken, token)));
  } catch (error) {
    await db
      .update(liveSync)
      .set({
        state: "error",
        leaseToken: null,
        leaseUntil: null,
        lastFinishedAt: new Date(),
        lastError:
          error instanceof Error ? error.message : "تعذّر الاتصال بالمصدر",
        nextAllowedAt: new Date(Date.now() + 90_000),
      })
      .where(and(eq(liveSync.id, 1), eq(liveSync.leaseToken, token)));
  }

  return {
    skipped: false,
    summary,
    sync: serializeSync(await getSyncState()),
  };
}
