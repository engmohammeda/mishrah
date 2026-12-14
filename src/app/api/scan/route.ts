import { revalidatePath } from "next/cache";
import { runDirectJobSearch, synchronize } from "@/lib/live-sync";
import { boardSnapshot } from "@/lib/board-snapshot";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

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
  const rawTerm = typeof record.term === "string" ? record.term.trim() : undefined;
  if (rawTerm !== undefined && (rawTerm.length < 2 || rawTerm.length > 160)) {
    return Response.json(
      { error: "عبارة البحث يجب أن تكون بين حرفين و١٦٠ حرفًا" },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  let canceled = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        if (canceled) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          canceled = true;
        }
      };

      try {
        if (rawTerm) {
          send({ type: "start", total: 1 });
          send({
            type: "progress",
            term: rawTerm,
            completed: 0,
            total: 1,
            examined: 0,
            opened: 0,
            kept: 0,
          });
          const res = await runDirectJobSearch({
            term: rawTerm,
            signal: request.signal,
            onProgress: (p) => send({ type: "progress", ...p }),
          });
          const snapshot = await boardSnapshot();
          send({
            type: "done",
            completed: 1,
            total: 1,
            examined: res.summary.examined,
            opened: res.summary.opened,
            kept: res.summary.kept,
            added: res.summary.added ?? 0,
            errors: res.summary.ok ? 0 : 1,
            snapshot,
          });
        } else {
          send({ type: "start", total: 6 });
          const result = await synchronize({
            mode: "deep",
            force: true,
            signal: request.signal,
            onProgress: (p) => send({ type: "progress", ...p }),
          });
          if (result.skipped) {
            send({
              type: "error",
              error: "يوجد تمشيط موسع آخر قيد التنفيذ حاليًا. انتظر لحظات.",
            });
          } else {
            const snapshot = await boardSnapshot();
            send({
              type: "done",
              completed: result.summary?.sources ?? 1,
              total: result.summary?.sources ?? 1,
              examined: result.summary?.examined ?? 0,
              opened: result.summary?.opened ?? 0,
              kept: result.summary?.kept ?? 0,
              added: result.summary?.added ?? 0,
              errors: !result.summary?.ok ? 1 : result.summary.failedPages ?? 0,
              snapshot,
            });
          }
        }
        ["/", "/opportunities", "/saved", "/coverage", "/scan", "/outreach"].forEach(
          (p) => revalidatePath(p)
        );
      } catch (error) {
        send({
          type: "error",
          error: error instanceof Error ? error.message : "تعذّر إكمال البحث",
        });
      } finally {
        if (!canceled) {
          canceled = true;
          controller.close();
        }
      }
    },
    cancel() {
      canceled = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
