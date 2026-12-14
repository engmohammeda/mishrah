export const CLASSIFICATION_VERSION = 4;
export const LIVE_INTERVAL_MS = 60_000;
export const SOURCE_COOLDOWN_MS = 35_000;
export const RECHECK_AFTER_MS = 6 * 60 * 60_000;
export const LEASE_MS = 8 * 60_000;

export const FRESHNESS_OPTIONS = [
  { value: "all", label: "كل الوظائف المتاحة", hours: Infinity },
  { value: "1h", label: "آخر ساعة", hours: 1 },
  { value: "24h", label: "آخر ٢٤ ساعة", hours: 24 },
  { value: "3d", label: "آخر ٣ أيام", hours: 72 },
  { value: "7d", label: "آخر أسبوع", hours: 168 },
  { value: "30d", label: "آخر ٣٠ يومًا", hours: 720 },
] as const;

export type ApplicationStage =
  | "none"
  | "saved"
  | "applied"
  | "interview"
  | "offer"
  | "archived";

export const APPLICATION_STAGES: {
  value: ApplicationStage;
  label: string;
  shortLabel: string;
  tone: "neutral" | "green" | "sky" | "gold" | "red";
}[] = [
  { value: "none", label: "غير محفوظة", shortLabel: "حفظ", tone: "neutral" },
  { value: "saved", label: "محفوظة للمراجعة", shortLabel: "للمراجعة", tone: "sky" },
  { value: "applied", label: "تم التواصل / التقديم", shortLabel: "تم التقديم", tone: "green" },
  { value: "interview", label: "مقابلة مجدولة", shortLabel: "مقابلة", tone: "gold" },
  { value: "offer", label: "عرض وظيفي", shortLabel: "عرض وظيفي", tone: "green" },
  { value: "archived", label: "مؤرشفة / لم تناسبني", shortLabel: "أرشيف", tone: "neutral" },
];

export const STAGE_MAP: Record<
  ApplicationStage,
  (typeof APPLICATION_STAGES)[number]
> = Object.fromEntries(
  APPLICATION_STAGES.map((s) => [s.value, s])
) as Record<ApplicationStage, (typeof APPLICATION_STAGES)[number]>;

export function withinHours(
  time: Date | string | null,
  hours: number,
  now = Date.now()
): boolean {
  if (hours === Infinity) return true;
  if (!time) return false;
  const value = new Date(time).getTime();
  return (
    Number.isFinite(value) &&
    value <= now + 120_000 &&
    now - value <= hours * 3_600_000
  );
}
