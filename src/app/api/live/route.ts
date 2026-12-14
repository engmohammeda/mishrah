import {
  getSyncState,
  serializeSync,
  synchronize,
} from "@/lib/live-sync";
import { boardSnapshot } from "@/lib/board-snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  return Response.json(
    { sync: serializeSync(await getSyncState()) },
    { headers: { "Cache-Control": "no-store" } }
  );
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

  const record = body as Record<string, unknown>;
  const city = record.city;
  const region = record.region;
  const force = record.force === true;

  if (region !== undefined && (typeof region !== "string" || region.length > 80)) {
    return Response.json({ error: "المنطقة غير صالحة" }, { status: 400 });
  }
  if (city !== undefined && (typeof city !== "string" || city.length > 80)) {
    return Response.json({ error: "اسم المدينة غير صالح" }, { status: 400 });
  }

  try {
    const result = await synchronize({
      mode: "quick",
      city: city as string | undefined,
      region: region as string | undefined,
      force,
      signal: request.signal,
    });
    const data = await boardSnapshot();
    return Response.json(
      { ...data, skipped: result.skipped, summary: result.summary },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "تعذّر التحديث الآن؛ أعد المحاولة لاحقًا." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
