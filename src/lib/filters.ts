export type JobFilters = {
  query: string;
  categories: string[];
  region: string;
  city: string;
  period: string;
  minSalary: number;
  genderPolicy: string;
  shiftType: string;
  residentsOpenOnly: boolean;
  hideDriving: boolean;
  salaryOnly: boolean;
  directOnly: boolean;
  workLocationOnly: boolean;
  employmentType: string;
  sort: "newest" | "score" | "salary" | "match";
};

export const DEFAULT_FILTERS: JobFilters = {
  query: "",
  categories: [],
  region: "all",
  city: "all",
  period: "all",
  minSalary: 0,
  genderPolicy: "all",
  shiftType: "all",
  residentsOpenOnly: false,
  hideDriving: false,
  salaryOnly: false,
  directOnly: false,
  workLocationOnly: false,
  employmentType: "all",
  sort: "newest",
};

const VALID_CATEGORIES = new Set([
  "office",
  "sales",
  "cashier",
  "customer_service",
  "technology",
  "technical",
  "restaurant",
  "healthcare",
  "education",
  "security",
  "beauty",
  "labor",
  "driving",
  "other",
]);

export function cleanFilters(raw: unknown): JobFilters {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_FILTERS, categories: [] };
  }
  const r = raw as Record<string, unknown>;
  const text = (key: string, fallback: string, max = 80) =>
    typeof r[key] === "string" ? (r[key] as string).slice(0, max) : fallback;

  const sortVal = String(r.sort ?? "newest");
  const validSort: JobFilters["sort"] =
    sortVal === "score" || sortVal === "salary" || sortVal === "match"
      ? sortVal
      : "newest";

  const minSalaryNum = Number(r.minSalary ?? 0);

  return {
    query: text("query", "", 160),
    categories: Array.isArray(r.categories)
      ? [
          ...new Set(
            r.categories.filter(
              (s): s is string => typeof s === "string" && VALID_CATEGORIES.has(s)
            )
          ),
        ]
      : [],
    region: text("region", "all"),
    city: text("city", "all"),
    period: ["all", "1h", "24h", "3d", "7d", "30d"].includes(String(r.period))
      ? String(r.period)
      : "all",
    minSalary:
      Number.isFinite(minSalaryNum) && minSalaryNum > 0
        ? Math.min(50000, Math.round(minSalaryNum))
        : 0,
    genderPolicy: ["all", "male", "female", "both"].includes(
      String(r.genderPolicy)
    )
      ? String(r.genderPolicy)
      : "all",
    shiftType: ["all", "morning", "evening", "two_shifts", "flexible", "remote"].includes(
      String(r.shiftType)
    )
      ? String(r.shiftType)
      : "all",
    residentsOpenOnly: r.residentsOpenOnly === true,
    hideDriving: r.hideDriving === true,
    salaryOnly: r.salaryOnly === true,
    directOnly: r.directOnly === true,
    workLocationOnly: r.workLocationOnly === true,
    employmentType: text("employmentType", "all"),
    sort: validSort,
  };
}

export const EMPLOYMENT_LABEL: Record<string, string> = {
  FULLTIME: "دوام كامل",
  PARTTIME: "دوام جزئي",
  TEMPORARY: "مؤقت / موسمي",
  CONTRACT: "عقد محدد",
  INTERNSHIP: "تدريب / تمهير",
  OTHER: "دوام مرن",
};

export const SHIFT_LABEL: Record<string, string> = {
  morning: "فترة صباحية",
  evening: "فترة مسائية",
  two_shifts: "فترتان (صباحي ومسائي)",
  flexible: "ورديات مرنة",
  remote: "عمل عن بُعد",
};

export const GENDER_LABEL: Record<string, string> = {
  any: "غير محدد في النص",
  both: "متاح للجنسين",
  male: "للرجال",
  female: "للسيدات",
};

export const EXPERIENCE_LABEL: Record<string, string> = {
  SENIOR: "خبرة متقدمة",
  MID: "خبرة متوسطة",
  JUNIOR: "مبتدئ / حديث تخرج",
  NONE: "بدون خبرة",
  ENTRY: "مبتدئ",
};
