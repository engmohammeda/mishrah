import type { Opportunity } from "@/db/schema";
import type { IconName } from "@/components/icon";

export type JobView = Omit<
  Opportunity,
  | "firstSeenAt"
  | "updatedAt"
  | "openedAt"
  | "contactedAt"
  | "interviewAt"
  | "observedAt"
  | "activityAt"
  | "publishedAt"
  | "sourceUpdatedAt"
> & {
  firstSeenAt: string;
  updatedAt: string;
  openedAt: string | null;
  contactedAt: string | null;
  interviewAt: string | null;
  observedAt: string;
  activityAt: string | null;
  publishedAt: string | null;
  sourceUpdatedAt: string | null;
};

export function serializeJob(row: Opportunity): JobView {
  return {
    ...row,
    firstSeenAt: row.firstSeenAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    openedAt: row.openedAt?.toISOString() ?? null,
    contactedAt: row.contactedAt?.toISOString() ?? null,
    interviewAt: row.interviewAt?.toISOString() ?? null,
    observedAt: row.observedAt.toISOString(),
    activityAt: row.activityAt?.toISOString() ?? null,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    sourceUpdatedAt: row.sourceUpdatedAt?.toISOString() ?? null,
  };
}

export const CATEGORY_META: Record<
  string,
  { label: string; icon: IconName; tone: "green" | "blue" | "purple" | "peach" }
> = {
  all: { label: "جميع الوظائف", icon: "grid", tone: "green" },
  office: { label: "مكتبي وإداري ومحاسبة", icon: "laptop", tone: "purple" },
  technical: { label: "هندسة ومساحة وفنيون", icon: "wrench", tone: "blue" },
  technology: { label: "تقنية وتصميم", icon: "compass", tone: "blue" },
  sales: { label: "مبيعات وتجزئة", icon: "bag", tone: "green" },
  cashier: { label: "كاشير", icon: "wallet", tone: "green" },
  customer_service: {
    label: "استقبال وخدمة عملاء",
    icon: "headset",
    tone: "blue",
  },
  restaurant: { label: "مطاعم ومقاهٍ", icon: "coffee", tone: "peach" },
  healthcare: { label: "طب وتمريض وصيدلة", icon: "shield", tone: "green" },
  education: { label: "تعليم وتدريب", icon: "users", tone: "purple" },
  security: { label: "أمن وسلامة", icon: "shield", tone: "blue" },
  beauty: { label: "أزياء وتجميل", icon: "spark", tone: "peach" },
  labor: { label: "مستودعات وتشغيل", icon: "layers", tone: "peach" },
  driving: { label: "قيادة وتوصيل", icon: "car", tone: "blue" },
  other: { label: "وظائف متنوعة", icon: "briefcase", tone: "purple" },
};

export function ageText(iso: string | null, now = Date.now()): string {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "وقت غير مؤكد";
  const min = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  const ar = (n: number) => n.toLocaleString("ar-SA");
  if (min < 1) return "الآن";
  if (min < 60) return `منذ ${ar(min)} دقيقة`;
  const h = Math.floor(min / 60);
  if (h < 24)
    return h === 1 ? "منذ ساعة" : h === 2 ? "منذ ساعتين" : `منذ ${ar(h)} ساعة`;
  const d = Math.floor(h / 24);
  return d === 1 ? "منذ يوم" : d === 2 ? "منذ يومين" : `منذ ${ar(d)} أيام`;
}

export function contactHref(
  job: Pick<JobView, "contactMethod" | "contactValue" | "url" | "title">,
  prefilledMessage?: string
): string {
  const v = job.contactValue;
  if (!v) return job.url;
  if (job.contactMethod === "إيميل") {
    const subject = encodeURIComponent(`التقديم على شاغر: ${job.title}`);
    const body = prefilledMessage
      ? `&body=${encodeURIComponent(prefilledMessage)}`
      : "";
    return `mailto:${v}?subject=${subject}${body}`;
  }
  if (job.contactMethod === "واتساب") {
    let p = v.replace(/\D/g, "");
    if (p.startsWith("05")) p = `966${p.slice(1)}`;
    else if (p.startsWith("5") && p.length === 9) p = `966${p}`;
    const textParam = prefilledMessage
      ? `?text=${encodeURIComponent(prefilledMessage)}`
      : "";
    return `https://wa.me/${p}${textParam}`;
  }
  return `tel:${v.replace(/[^\d+]/g, "")}`;
}
