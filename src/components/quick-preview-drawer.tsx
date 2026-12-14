"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Profile } from "@/db/schema";
import { CATEGORY_META, ageText, contactHref, type JobView } from "@/lib/job-view";
import { APPLICATION_STAGES, type ApplicationStage } from "@/lib/policy";
import { EMPLOYMENT_LABEL, GENDER_LABEL, SHIFT_LABEL } from "@/lib/filters";
import { drivingLabel, formatSalaryRange, residentsLabel } from "@/lib/format";
import { buildPersonalizedMessage } from "@/lib/messages";
import { ScoreBars, ScoreRing } from "./ui";
import { CopyButton } from "./copy-button";
import { Icon } from "./icon";

export function QuickPreviewDrawer({
  job,
  profile,
  onClose,
  onStageChange,
}: {
  job: JobView | null;
  profile?: Profile | null;
  onClose: () => void;
  onStageChange: (
    id: number,
    patch: {
      saved?: boolean;
      applicationStage?: ApplicationStage;
      notes?: string | null;
    }
  ) => void;
}) {
  const [messageText, setMessageText] = useState("");
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);

  useEffect(() => {
    if (!job) return;
    setMessageText(buildPersonalizedMessage(job, profile));
    setNotes(job.notes ?? "");
    setNotesSaved(false);
  }, [job, profile]);

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [job, onClose]);

  if (!job) return null;

  const meta = CATEGORY_META[job.category] ?? CATEGORY_META.other;
  const resInfo = residentsLabel(job.residentsStatus);
  const currentStage = (
    APPLICATION_STAGES.some((s) => s.value === job.applicationStage)
      ? job.applicationStage
      : job.saved
      ? "saved"
      : "none"
  ) as ApplicationStage;

  const directHref = contactHref(job, messageText);

  async function handleStageSelect(nextStage: ApplicationStage) {
    if (!job) return;
    setUpdatingStage(true);
    onStageChange(job.id, {
      applicationStage: nextStage,
      saved: nextStage !== "none",
    });
    try {
      await fetch(`/api/opportunities/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationStage: nextStage,
          saved: nextStage !== "none",
        }),
      });
    } finally {
      setUpdatingStage(false);
    }
  }

  async function handleSaveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (!job) return;
    setSavingNotes(true);
    setNotesSaved(false);
    try {
      const res = await fetch(`/api/opportunities/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        onStageChange(job.id, { notes });
        setNotesSaved(true);
      }
    } finally {
      setSavingNotes(false);
    }
  }

  return (
    <div
      className="drawer-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة وظيفة: ${job.title}`}
    >
      <button
        type="button"
        className="drawer-backdrop"
        onClick={onClose}
        aria-label="إغلاق المعاينة"
      />

      <div className="drawer-panel">
        <header className="drawer-header">
          <div className="flex items-center gap-2.5">
            <span className={`job-category-icon tone-${meta.tone}`}>
              <Icon name={meta.icon} size={20} />
            </span>
            <div>
              <span className="text-[11px] font-semibold text-emerald">
                {meta.label}
              </span>
              <p className="text-[11px] text-muted">
                {ageText(job.publishedAt ?? job.activityAt)} · رقم الإعلان{" "}
                <span dir="ltr">#{job.harajId}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/opportunities/${job.id}`}
              className="btn btn-ghost btn-sm"
            >
              صفحة مستقلة
              <Icon name="external" size={13} />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="icon-button"
              aria-label="إغلاق"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </header>

        <div className="drawer-body space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold leading-8 text-ink">
                {job.title}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {job.employer
                  ? `الجهة المستخرجة: ${job.employer}`
                  : `حساب المعلن: ${job.author ?? "غير ظاهر"}`}
              </p>
            </div>
            <ScoreRing score={job.score} size={64} />
          </div>

          {/* Action & Pipeline Stage Bar */}
          <div className="rounded-2xl border border-emerald/25 bg-mint/45 p-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {job.status !== "suspicious" && job.contactValue ? (
                <a
                  href={directHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (currentStage === "none" || currentStage === "saved") {
                      void handleStageSelect("applied");
                    }
                  }}
                  className="btn btn-primary flex-1"
                >
                  <Icon
                    name={
                      job.contactMethod === "واتساب"
                        ? "message"
                        : job.contactMethod === "إيميل"
                        ? "mail"
                        : "phone"
                    }
                    size={16}
                  />
                  {job.contactMethod === "واتساب"
                    ? "تقديم فوري عبر واتساب"
                    : `${job.contactMethod}: ${job.contactValue}`}
                </a>
              ) : null}

              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="btn btn-ghost flex-1"
              >
                <Icon name="external" size={15} />
                فتح الإعلان في حراج
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-emerald/15">
              <span className="text-xs font-medium text-forest">
                حالة متابعتك للوظيفة:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {APPLICATION_STAGES.filter((s) => s.value !== "archived").map(
                  (s) => (
                    <button
                      key={s.value}
                      type="button"
                      disabled={updatingStage}
                      onClick={() => handleStageSelect(s.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        currentStage === s.value
                          ? "bg-forest text-white border-forest"
                          : "bg-white text-ink border-line hover:border-emerald/40"
                      }`}
                    >
                      {s.shortLabel}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {job.status === "suspicious" && (
            <div className="safety-warning">
              <strong>تحذير أمان مهم:</strong> رصد النظام عبارات قد تشير لطلب رسوم
              أو بيانات حساسة. لا تدفع أي مبالغ مالية ولا تشارك رموز نفاذ أو أبشر.
            </div>
          )}

          {/* Key Facts Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line bg-sand/50 p-3">
              <span className="label block mb-1">الراتب المعلن</span>
              <strong className="text-xs font-semibold text-forest">
                {formatSalaryRange(job.salarySar, job.salaryMaxSar, job.salaryText)}
              </strong>
            </div>

            <div className="rounded-xl border border-line bg-sand/50 p-3">
              <span className="label block mb-1">موقع العمل الفعلي</span>
              <strong className="text-xs font-semibold text-ink">
                {job.workCities.length > 1
                  ? job.workCities.join(" · ")
                  : job.city}
                {job.district ? `، حي ${job.district}` : ""}
              </strong>
              <small className="block text-[10px] text-muted mt-0.5">
                {job.locationSource === "work_text"
                  ? "مؤكد من نص الإعلان"
                  : "موقع حساب المعلن (يحتاج تأكيد)"}
              </small>
            </div>

            <div className="rounded-xl border border-line bg-sand/50 p-3">
              <span className="label block mb-1">نوع الدوام والوردية</span>
              <strong className="text-xs font-semibold text-ink">
                {job.employmentType
                  ? EMPLOYMENT_LABEL[job.employmentType] ?? job.employmentType
                  : "يُحدّد في التفاصيل"}
                {job.shiftType ? ` · ${SHIFT_LABEL[job.shiftType] ?? ""}` : ""}
              </strong>
            </div>

            <div className="rounded-xl border border-line bg-sand/50 p-3">
              <span className="label block mb-1">الجنسيات والفئة</span>
              <strong className="text-xs font-semibold text-ink">
                {resInfo.text.split("—")[0]}
              </strong>
              <small className="block text-[10px] text-muted mt-0.5">
                {GENDER_LABEL[job.genderPolicy] ?? "غير محدد"} ·{" "}
                {drivingLabel(job.drivingStatus).split("—")[0]}
              </small>
            </div>
          </div>

          {job.locationConflict && (
            <div className="detail-warning">
              <strong>انتبه لاختلاف الموقع:</strong> حساب المعلن مسجل في (
              {job.advertiserCity}) بينما موقع العمل المذكور في النص هو (
              {job.workCities.join("، ") || job.workCity}).
            </div>
          )}

          {/* Full Ad Text */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <h3 className="text-xs font-bold text-ink mb-2.5 flex items-center justify-between">
              <span>نص الإعلان الكامل في المصدر</span>
              <span className="chip chip-green">تم فتح الصفحة والتحقق</span>
            </h3>
            <p className="prose-ad">{job.description}</p>

            {job.tags.length > 0 && (
              <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-1.5">
                {job.tags.map((tag) => (
                  <span key={tag} className="chip chip-neutral">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {job.redFlags.length > 0 && (
            <section className="rounded-2xl border border-gold/30 bg-gold-soft/50 p-4 space-y-1.5">
              <h3 className="text-xs font-bold text-[#7c5816]">
                نقاط انتبه لها قبل التواصل:
              </h3>
              <ul className="space-y-1 text-xs text-[#6f4c10]">
                {job.redFlags.map((flag) => (
                  <li key={flag}>• {flag}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Customizable Outreach Message */}
          <section className="rounded-2xl border border-line bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-ink">
                رسالة تقديم مقترحة (قابلة للتعديل)
              </h3>
              <CopyButton text={messageText} label="نسخ الرسالة" />
            </div>
            <textarea
              rows={4}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="field text-xs leading-6"
            />
          </section>

          {/* Personal Notes */}
          <form
            onSubmit={handleSaveNotes}
            className="rounded-2xl border border-line bg-white p-4 space-y-3"
          >
            <h3 className="text-xs font-bold text-ink">
              ملاحظاتي الخاصة حول هذه الوظيفة
            </h3>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="سجّل اسم مسؤول التوظيف، الراتب المتفق عليه، أو موعد المقابلة…"
              className="field text-xs"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-emerald">
                {notesSaved ? "✓ حُفظت ملاحظاتك في قاعدة البيانات" : ""}
              </span>
              <button
                type="submit"
                disabled={savingNotes}
                className="btn btn-ghost btn-sm"
              >
                {savingNotes ? "جارٍ الحفظ…" : "حفظ الملاحظة"}
              </button>
            </div>
          </form>

          {/* Score Breakdown */}
          <section className="rounded-2xl border border-line bg-white p-4">
            <h3 className="text-xs font-bold text-ink mb-3">
              تفصيل درجة التقييم ({job.score} من ١٠٠)
            </h3>
            <ScoreBars parts={job} />
          </section>
        </div>
      </div>
    </div>
  );
}
