import { revalidatePath } from "next/cache";
import { createSavedSearch, listSavedSearches } from "@/lib/store";
import { cleanFilters } from "@/lib/filters";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await listSavedSearches();
  return Response.json({ savedSearches: items });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const b = body as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return Response.json(
      { error: "اكتب اسمًا واضحًا للبحث المحفوظ (من حرفين إلى ٨٠ حرفًا)" },
      { status: 400 }
    );
  }

  const filters = cleanFilters(b.filters ?? {});
  const harajTerm =
    typeof b.harajTerm === "string" && b.harajTerm.trim()
      ? b.harajTerm.trim()
      : filters.query
      ? `مطلوب ${filters.query}${filters.city !== "all" ? ` ${filters.city}` : ""}`
      : null;

  const created = await createSavedSearch({
    name,
    query: filters.query,
    harajTerm,
    filters: { ...filters },
  });

  revalidatePath("/");
  return Response.json({
    ok: true,
    savedSearch: {
      id: created.id,
      name: created.name,
      query: created.query,
      harajTerm: created.harajTerm,
      filters: created.filters,
      lastRunAt: created.lastRunAt?.toISOString() ?? null,
      lastMatchCount: created.lastMatchCount,
      pinned: created.pinned,
    },
  });
}
