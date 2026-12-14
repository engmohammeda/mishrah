import type { Profile } from "@/db/schema";

export const SCORE_MAX = {
  stability: 25,
  speed: 20,
  fit: 20,
  freshness: 15,
  clarity: 10,
  residents: 10,
} as const;

export type ScoreParts = {
  scoreStability: number;
  scoreSpeed: number;
  scoreFit: number;
  scoreFreshness: number;
  scoreClarity: number;
  scoreResidents: number;
  scoreDeduction: number;
};

export const SCORE_LABELS: Record<keyof typeof SCORE_MAX, string> = {
  stability: "ثبات مقر العمل وعدم اشتراط القيادة",
  speed: "وضوح وسرعة قناة التواصل المباشر",
  fit: "وضوح الدور الوظيفي والمهام",
  freshness: "حداثة نشر الإعلان في المصدر",
  clarity: "اكتمال التفاصيل (الراتب، الدوام، الموقع)",
  residents: "مرونة التقديم والجنسيات",
};

export function totalScore(parts: ScoreParts): number {
  const raw =
    parts.scoreStability +
    parts.scoreSpeed +
    parts.scoreFit +
    parts.scoreFreshness +
    parts.scoreClarity +
    parts.scoreResidents -
    parts.scoreDeduction;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export type ScoreBand = "excellent" | "good" | "fair" | "weak";

export function scoreBand(score: number): ScoreBand {
  if (score >= 80) return "excellent";
  if (score >= 65) return "good";
  if (score >= 45) return "fair";
  return "weak";
}

export const BAND_LABEL: Record<ScoreBand, string> = {
  excellent: "فرصة متميزة",
  good: "فرصة مناسبة",
  fair: "تحتاج استفسار",
  weak: "منخفضة الوضوح",
};

export function freshnessPoints(hoursAgo: number | null): number {
  if (hoursAgo === null || hoursAgo < 0) return 0;
  if (hoursAgo <= 24) return 15;
  if (hoursAgo <= 72) return 12;
  if (hoursAgo <= 24 * 7) return 8;
  if (hoursAgo <= 24 * 30) return 4;
  return 1;
}

export type FreshnessBucket = "24h" | "72h" | "7d" | "older";

export function freshnessBucket(hoursAgo: number | null): FreshnessBucket {
  if (hoursAgo === null) return "older";
  if (hoursAgo <= 24) return "24h";
  if (hoursAgo <= 72) return "72h";
  if (hoursAgo <= 24 * 7) return "7d";
  return "older";
}

export const FRESHNESS_LABEL: Record<FreshnessBucket, string> = {
  "24h": "آخر ٢٤ ساعة",
  "72h": "من ٢٤ إلى ٧٢ ساعة",
  "7d": "خلال أسبوع",
  older: "أقدم من أسبوع",
};

export function riyadhHoursSinceMidnight(now: Date = new Date()): number {
  const riyadh = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return riyadh.getUTCHours() + riyadh.getUTCMinutes() / 60;
}

export function isPostedToday(
  hoursAgo: number | null,
  now: Date = new Date()
): boolean {
  if (hoursAgo === null || hoursAgo < 0) return false;
  return hoursAgo <= Math.floor(riyadhHoursSinceMidnight(now));
}

/**
 * Computes a personalized match percentage (0-100) comparing a job opportunity
 * against the user's optional saved profile without hiding non-matching jobs.
 */
export function computeProfileMatch(
  job: {
    category: string;
    city: string;
    region: string;
    workCities?: string[];
    salarySar: number | null;
    salaryMaxSar?: number | null;
    drivingStatus: string;
    residentsStatus: string;
    title: string;
    description: string;
  },
  profile: Profile | null | undefined
): { percent: number; reasons: string[] } | null {
  if (!profile) return null;
  const hasPrefs =
    (profile.preferredCategories && profile.preferredCategories.length > 0) ||
    Boolean(profile.preferredCity) ||
    (profile.selectedRegions && profile.selectedRegions.length > 0) ||
    Boolean(profile.salaryTarget) ||
    Boolean(profile.jobTitleTarget);

  if (!hasPrefs) return null;

  let points = 40;
  let maxPoints = 40;
  const reasons: string[] = [];

  if (profile.preferredCategories?.length) {
    maxPoints += 25;
    if (profile.preferredCategories.includes(job.category)) {
      points += 25;
      reasons.push("يطابق تخصصاتك المفضلة");
    }
  }

  const targetCities = [
    ...(profile.preferredCity ? [profile.preferredCity] : []),
    ...(profile.selectedRegions ?? []),
  ].filter(Boolean);

  if (targetCities.length) {
    maxPoints += 20;
    const jobLocations = [job.city, job.region, ...(job.workCities ?? [])];
    if (targetCities.some((tc) => jobLocations.includes(tc))) {
      points += 20;
      reasons.push(`في نطاقك الجغرافي (${job.city})`);
    }
  }

  if (profile.salaryTarget && profile.salaryTarget > 0) {
    maxPoints += 15;
    const topSalary = job.salaryMaxSar ?? job.salarySar;
    if (topSalary && topSalary >= profile.salaryTarget) {
      points += 15;
      reasons.push("يلبي راتبك المستهدف");
    } else if (topSalary && topSalary >= profile.salaryTarget * 0.85) {
      points += 9;
    } else if (!topSalary) {
      points += 6;
    }
  }

  if (profile.hideDriving && job.drivingStatus === "required") {
    points = Math.max(10, points - 20);
  } else if (profile.hideDriving && job.drivingStatus !== "required") {
    reasons.push("بدون شرط قيادة");
  }

  if (
    profile.nationality &&
    !/سعودي/i.test(profile.nationality) &&
    job.residentsStatus === "no"
  ) {
    points = Math.max(10, points - 25);
  } else if (job.residentsStatus === "yes") {
    reasons.push("متاح للمقيمين / نقل كفالة");
  }

  const percent = Math.max(15, Math.min(99, Math.round((points / maxPoints) * 100)));
  return { percent, reasons: reasons.slice(0, 3) };
}
