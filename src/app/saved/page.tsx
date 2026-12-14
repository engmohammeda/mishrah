import { JobsBoard } from "@/components/jobs-board";
import { boardSnapshot } from "@/lib/board-snapshot";
import { cleanFilters } from "@/lib/filters";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const data = await boardSnapshot();
  return (
    <JobsBoard
      jobs={data.opportunities}
      stats={data.coverage}
      generatedAt={data.generatedAt}
      initialSync={data.sync}
      initialFilters={cleanFilters({ period: "all" })}
      initialSavedSearches={data.savedSearches}
      profile={data.profile}
      savedOnly
    />
  );
}
