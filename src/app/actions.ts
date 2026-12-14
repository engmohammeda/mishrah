"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { opportunities } from "@/db/schema";
import { verifyOpportunity } from "@/lib/scout";
import { runDirectJobSearch } from "@/lib/live-sync";
import { getProfile, saveProfile } from "@/lib/store";
import { APPLICATION_STAGES, type ApplicationStage } from "@/lib/policy";

const PATHS = ["/", "/opportunities", "/scan", "/coverage", "/outreach", "/saved"];
const VALID_STAGES = new Set<string>(APPLICATION_STAGES.map((s) => s.value));

function refreshAll() {
  PATHS.forEach((path) => revalidatePath(path));
}

export async function runScanAction(formData: FormData): Promise<void> {
  const term = String(formData.get("term") ?? "")
    .trim()
    .slice(0, 160);
  const groupNo = Number(formData.get("groupNo") ?? 0) || 0;
  if (!term) redirect("/scan?error=empty");

  const { summary } = await runDirectJobSearch({ term, groupNo });
  refreshAll();

  const params = new URLSearchParams({
    term,
    examined: String(summary.examined),
    opened: String(summary.opened),
    kept: String(summary.kept),
    excluded: String(summary.excluded),
    ...(summary.ok ? {} : { error: summary.error ?? "تعذّر إكمال البحث" }),
  });
  redirect(`/scan?${params.toString()}`);
}

export async function verifyAdAction(formData: FormData): Promise<void> {
  const id = Number(formData.get("id") ?? 0);
  if (!id) redirect("/opportunities");
  const result = await verifyOpportunity(id);
  refreshAll();
  revalidatePath(`/opportunities/${id}`);
  const params = result.ok
    ? `verified=1&status=${result.httpStatus ?? ""}&active=${result.active ? "1" : "0"}`
    : `verifyError=${encodeURIComponent(result.error ?? "تعذّر التحقق")}`;
  redirect(`/opportunities/${id}?${params}`);
}

export async function updateOpportunityAction(
  formData: FormData
): Promise<void> {
  const id = Number(formData.get("id") ?? 0);
  if (!id) redirect("/opportunities");

  const notes = String(formData.get("notes") ?? "")
    .trim()
    .slice(0, 5000);
  const contacted = formData.get("contacted") === "on";
  const stageRaw = String(formData.get("applicationStage") ?? "");
  const interviewRaw = String(formData.get("interviewAt") ?? "").trim();

  const stage: ApplicationStage = VALID_STAGES.has(stageRaw)
    ? (stageRaw as ApplicationStage)
    : contacted
    ? "applied"
    : "saved";

  const interviewDate =
    interviewRaw && Number.isFinite(Date.parse(interviewRaw))
      ? new Date(interviewRaw)
      : null;

  await db
    .update(opportunities)
    .set({
      notes: notes || null,
      contactedAt:
        contacted || stage === "applied" || stage === "interview" || stage === "offer"
          ? new Date()
          : null,
      applicationStage: interviewDate ? "interview" : stage,
      saved: stage !== "none",
      interviewAt: interviewDate,
      updatedAt: new Date(),
    })
    .where(eq(opportunities.id, id));

  refreshAll();
  revalidatePath(`/opportunities/${id}`);
  redirect(`/opportunities/${id}?saved=1`);
}

export async function saveProfileAction(formData: FormData): Promise<void> {
  const current = await getProfile();
  const categories = formData.getAll("preferredCategories").map(String);
  const salaryRaw = String(formData.get("salaryTarget") ?? "").trim();
  const yearsRaw = String(formData.get("yearsExperience") ?? "").trim();
  const transfer = String(formData.get("iqamaTransferable") ?? "unknown");
  const skillsRaw = String(formData.get("skillsText") ?? "")
    .split(/[،,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 15);

  const preferredCity =
    String(formData.get("preferredCity") ?? "").trim() || null;

  await saveProfile({
    fullName: String(formData.get("fullName") ?? "").trim() || null,
    jobTitleTarget:
      String(formData.get("jobTitleTarget") ?? "").trim() || null,
    nationality: String(formData.get("nationality") ?? "").trim() || null,
    preferredCity,
    district: String(formData.get("district") ?? "").trim() || null,
    iqamaTransferable: ["yes", "no", "unknown"].includes(transfer)
      ? transfer
      : "unknown",
    yearsExperience: yearsRaw ? Number(yearsRaw) || 0 : null,
    experienceNote:
      String(formData.get("experienceNote") ?? "").trim() || null,
    englishLevel: String(formData.get("englishLevel") ?? "").trim() || null,
    excelLevel: String(formData.get("excelLevel") ?? "").trim() || null,
    skills: skillsRaw,
    preferredCategories: categories,
    selectedRegions: preferredCity
      ? [preferredCity]
      : current?.selectedRegions ?? [],
    hideDriving: formData.get("hideDriving") === "on",
    acceptRetail: formData.get("acceptRetail") === "on",
    acceptRestaurant: formData.get("acceptRestaurant") === "on",
    salaryTarget: salaryRaw ? Number(salaryRaw) || null : null,
  });

  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath("/outreach");
  redirect("/profile?saved=1");
}
