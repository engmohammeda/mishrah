import { JobsBoard } from "@/components/jobs-board";
import { boardSnapshot } from "@/lib/board-snapshot";
import { cleanFilters } from "@/lib/filters";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    city?: string;
    region?: string;
    category?: string;
    period?: string;
    q?: string;
  }>;
}) {
  const [data, params] = await Promise.all([boardSnapshot(), searchParams]);
  const profile = data.profile;

  const savedPrefs =
    profile?.searchPreferences && Object.keys(profile.searchPreferences).length
      ? profile.searchPreferences
      : {
          categories: profile?.preferredCategories ?? [],
          city: profile?.preferredCity ?? profile?.selectedRegions?.[0] ?? "all",
          hideDriving: profile?.hideDriving ?? false,
          period: "all",
        };

  const filters = cleanFilters({
    ...savedPrefs,
    ...(params.city ? { city: params.city } : {}),
    ...(params.region
      ? { region: params.region, city: params.city ?? "all" }
      : {}),
    ...(params.category
      ? { categories: params.category === "all" ? [] : [params.category] }
      : {}),
    ...(params.period ? { period: params.period } : {}),
    ...(params.q ? { query: params.q } : {}),
  });

  return (
    <JobsBoard
      key={JSON.stringify(params)}
      jobs={data.opportunities}
      stats={data.coverage}
      generatedAt={data.generatedAt}
      initialSync={data.sync}
      initialFilters={filters}
      initialSavedSearches={data.savedSearches}
      profile={profile}
    />
  );
}
