import { revalidatePath } from "next/cache";
import { deleteSavedSearch } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return Response.json({ error: "معرّف غير صالح" }, { status: 400 });
  }
  await deleteSavedSearch(id);
  revalidatePath("/");
  return Response.json({ ok: true });
}
