import {
  ensureSeeded,
  getCoverage,
  getProfile,
  listOpportunities,
  listSavedSearches,
} from "./store";
import { getSyncState, serializeSync } from "./live-sync";
import { serializeJob } from "./job-view";

export type SavedSearchView = {
  id: number;
  name: string;
  query: string;
  harajTerm: string | null;
  filters: Record<string, unknown>;
  lastRunAt: string | null;
  lastMatchCount: number;
  pinned: boolean;
};

export async function boardSnapshot() {
  await ensureSeeded();
  const [rows, coverage, sync, searches, profile] = await Promise.all([
    listOpportunities(),
    getCoverage(),
    getSyncState(),
    listSavedSearches(),
    getProfile(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    timezone: "Asia/Riyadh",
    count: rows.length,
    coverage: {
      ...coverage,
      lastScanAt: coverage.lastScanAt?.toISOString() ?? null,
    },
    sync: serializeSync(sync),
    savedSearches: searches.map((s) => ({
      id: s.id,
      name: s.name,
      query: s.query,
      harajTerm: s.harajTerm,
      filters: s.filters,
      lastRunAt: s.lastRunAt?.toISOString() ?? null,
      lastMatchCount: s.lastMatchCount,
      pinned: s.pinned,
    })),
    profile,
    opportunities: rows.map(serializeJob),
  };
}
