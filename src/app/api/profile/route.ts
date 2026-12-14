import { revalidatePath } from "next/cache";
import { getProfile, saveProfile } from "@/lib/store";
import { cleanFilters } from "@/lib/filters";

export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getProfile();
  return Response.json({ profile });
}

export async function PATCH(request: Request) {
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
  if (b.hideDriving !== undefined && typeof b.hideDriving !== "boolean") {
    return Response.json({ error: "حالة القيادة غير صالحة" }, { status: 400 });
  }

  const current = await getProfile();
  const filters = cleanFilters(
    b.filters ?? {
      categories: b.preferredCategories ?? current?.preferredCategories,
      city: Array.isArray(b.selectedRegions) ? b.selectedRegions[0] : undefined,
      hideDriving: b.hideDriving ?? current?.hideDriving,
    }
  );

  const profile = await saveProfile({
    preferredCategories: filters.categories,
    selectedRegions:
      filters.city !== "all"
        ? [filters.city]
        : filters.region !== "all"
        ? [filters.region]
        : current?.selectedRegions ?? [],
    hideDriving: filters.hideDriving,
    searchPreferences: { ...filters },
  });

  revalidatePath("/");
  revalidatePath("/profile");
  return Response.json({ ok: true, filters, profile });
}
