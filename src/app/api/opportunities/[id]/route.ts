import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { opportunities } from "@/db/schema";
import { getOpportunity } from "@/lib/store";
import { serializeJob } from "@/lib/job-view";
import { APPLICATION_STAGES, type ApplicationStage } from "@/lib/policy";

const VALID_STAGES = new Set<string>(APPLICATION_STAGES.map((s) => s.value));

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = Number((await params).id);
  const row = await getOpportunity(id);
  if (!row) {
    return Response.json({ error: "الإعلان غير موجود" }, { status: 404 });
  }
  return Response.json({ opportunity: serializeJob(row) });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
    return Response.json({ error: "رقم الإعلان غير صحيح" }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return Response.json({ error: "طلب غير صالح" }, { status: 400 });
    }
    body = raw as Record<string, unknown>;
  } catch {
    return Response.json({ error: "طلب غير صالح" }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.id, id))
    .limit(1);
  if (!existing) {
    return Response.json({ error: "الإعلان غير موجود" }, { status: 404 });
  }

  const values: Partial<typeof opportunities.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (typeof body.saved === "boolean") {
    values.saved = body.saved;
    if (body.saved && existing.applicationStage === "none") {
      values.applicationStage = "saved";
    } else if (!body.saved && existing.applicationStage === "saved") {
      values.applicationStage = "none";
    }
  }

  if (
    typeof body.applicationStage === "string" &&
    VALID_STAGES.has(body.applicationStage)
  ) {
    const stage = body.applicationStage as ApplicationStage;
    values.applicationStage = stage;
    values.saved = stage !== "none";
    if (stage === "applied" && !existing.contactedAt) {
      values.contactedAt = new Date();
    }
  }

  if (typeof body.contacted === "boolean") {
    values.contactedAt = body.contacted ? new Date() : null;
    if (body.contacted && existing.applicationStage === "none") {
      values.applicationStage = "applied";
      values.saved = true;
    }
  }

  if (typeof body.notes === "string") {
    values.notes = body.notes.trim().slice(0, 5000) || null;
  }

  if (body.interviewAt === null) {
    values.interviewAt = null;
  } else if (typeof body.interviewAt === "string" && body.interviewAt.trim()) {
    const d = new Date(body.interviewAt);
    if (Number.isFinite(d.getTime())) {
      values.interviewAt = d;
      values.applicationStage = "interview";
      values.saved = true;
    }
  }

  const [updated] = await db
    .update(opportunities)
    .set(values)
    .where(eq(opportunities.id, id))
    .returning();

  ["/", "/opportunities", "/saved", "/outreach", `/opportunities/${id}`].forEach(
    (p) => revalidatePath(p)
  );

  return Response.json({ ok: true, opportunity: serializeJob(updated) });
}
