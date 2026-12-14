import { matchesLocation } from "@/lib/geography";
import { boardSnapshot } from "@/lib/board-snapshot";
import { normalizeAr } from "@/lib/classify";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const data = await boardSnapshot();
  const params = new URL(request.url).searchParams;
  let rows = data.opportunities;

  if (params.get("saved") === "true") {
    rows = rows.filter((r) => r.saved || r.applicationStage !== "none");
  }
  const stage = params.get("stage");
  if (stage && stage !== "all") {
    rows = rows.filter((r) => r.applicationStage === stage);
  }
  const c = params.get("category");
  if (c && c !== "all") {
    rows = rows.filter((r) => r.category === c);
  }
  const city = params.get("city");
  const region = params.get("region");
  if (city || region) {
    rows = rows.filter((r) =>
      matchesLocation(r, region ?? "all", city ?? "all")
    );
  }
  const q = params.get("q");
  if (q && q.trim()) {
    const nq = normalizeAr(q);
    rows = rows.filter((r) =>
      normalizeAr(
        `${r.title} ${r.description} ${r.city} ${r.district ?? ""} ${r.employer ?? ""}`
      ).includes(nq)
    );
  }

  return Response.json(
    { ...data, count: rows.length, opportunities: rows },
    { headers: { "Cache-Control": "no-store" } }
  );
}
