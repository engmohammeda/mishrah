import Link from "next/link";
import { notFound } from "next/navigation";
import { getOpportunity, getProfile, isVisible } from "@/lib/store";
import {
  drivingLabel,
  formatSalaryRange,
  ksaDateTime,
  residentsLabel,
} from "@/lib/format";
import {
  CATEGORY_META,
  ageText,
  contactHref,
  serializeJob,
} from "@/lib/job-view";
import { CLASSIFICATION_VERSION } from "@/lib/policy";
import {
  EMPLOYMENT_LABEL,
  EXPERIENCE_LABEL,
  GENDER_LABEL,
  SHIFT_LABEL,
} from "@/lib/filters";
import { buildPersonalizedMessage } from "@/lib/messages";
import { computeProfileMatch } from "@/lib/scoring";
import { Icon } from "@/components/icon";
import { SaveJobButton } from "@/components/job-controls";
import { CopyButton } from "@/components/copy-button";
import { StatusForm } from "@/components/status-form";
import { ScoreBadge, ScoreBars, ScoreRing } from "@/components/ui";
import { LocationPanel } from "@/components/location-panel";

export const dynamic = "force-dynamic";

export default async function JobDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [p, query, profile] = await Promise.all([
    params,
    searchParams,
    getProfile(),
  ]);
  const row = await getOpportunity(Number(p.id));
  if (!row) notFound();

  if (
    !row.pageOpened ||
    row.verificationSource !== "public_page" ||
    row.classificationVersion !== CLASSIFICATION_VERSION
  ) {
    return (
      <div className="details-shell rise">
        <Link href="/" className="btn btn-ghost btn-sm">
          <Icon name="arrow" size={15} />
          العودة إلى البحث عن وظائف
        </Link>
        <section className="detail-block mt-5">
          <h1 className="text-xl font-bold mb-3">
            يحتاج هذا الإعلان إلى إعادة تحقق مباشر
          </h1>
          <p className="text-sm leading-8 text-muted">
            لم تُفتح صفحة هذا الإعلان بعد وفق معيار التحقق الحالي. يمكنك إعادة
            فحصه مباشرة من المصدر للتأكد من استمرار نشاط الشاغر.
          </p>
          <div className="mt-5 max-w-md">
            <StatusForm row={row} />
          </div>
        </section>
      </div>
    );
  }

  const meta = CATEGORY_META[row.category] ?? CATEGORY_META.other;
  const eligible = isVisible(row);
  const canContact = eligible && row.active && row.status !== "suspicious";
  const message = buildPersonalizedMessage(
    { title: row.title, city: row.city, category: row.category },
    profile
  );
  const job = serializeJob(row);
  const resLabel = residentsLabel(row.residentsStatus);
  const match = computeProfileMatch(row, profile);
  const directLink = contactHref(job, message);

  return (
    <div className="details-shell rise">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-emerald hover:underline"
        >
          <Icon name="arrow" size={16} />
          العودة إلى لوحة البحث عن وظائف
        </Link>
        <span className="text-xs text-muted">
          معرّف المصدر: <b dir="ltr">#{row.harajId}</b> · تم التحقق:{" "}
          {ksaDateTime(row.openedAt)}
        </span>
      </div>

      {query.saved && (
        <div className="mt-4 chip chip-green">
          ✓ حُفظت حالة التقديم وملاحظاتك بنجاح.
        </div>
      )}
      {query.verified && (
        <div
          className={`mt-4 chip ${
            query.active === "1" ? "chip-green" : "chip-gold"
          }`}
        >
          {query.active === "1"
            ? "✓ تم التحقق من صفحة الإعلان في حراج وما زال نشطًا."
            : "تنبيه: لم تعد الصفحة تعرض إعلانًا نشطًا في المصدر."}
        </div>
      )}
      {query.verifyError && (
        <div className="safety-warning mt-4" role="alert">
          تعذّر التحقق الآن: {query.verifyError}
        </div>
      )}
      {!eligible && (
        <div className="detail-warning mt-4">
          <Icon name="info" size={16} />
          <span>
            هذا الإعلان خارج قائمة الشواغر النشطة حاليًا.{" "}
            {row.exclusionReason ?? "تأكّد من حالة الإعلان في المصدر."}
          </span>
        </div>
      )}
      {row.duplicateOf && (
        <div className="detail-warning mt-4">
          <Icon name="copy" size={16} />
          <span>
            جُمّع هذا الإعلان مع نسخة أحدث من نفس المعلن.{" "}
            <Link
              href={`/opportunities/${row.duplicateOf}`}
              className="link-quiet"
            >
              عرض النسخة الأحدث
            </Link>
          </span>
        </div>
      )}

      {/* Hero Header */}
      <section className="detail-hero">
        <div className="flex items-start gap-4">
          <span
            className={`job-category-icon tone-${meta.tone}`}
            style={{ width: 54, height: 54, borderRadius: 15 }}
          >
            <Icon name={meta.icon} size={26} />
          </span>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip chip-green">{meta.label}</span>
              <ScoreBadge score={row.score} />
              {match && (
                <span className="chip chip-sky">
                  مطابقة لملفك: {match.percent.toLocaleString("ar-SA")}٪
                </span>
              )}
            </div>

            <h1>{row.title}</h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="pin" size={14} />
                {row.workCities.length > 1
                  ? row.workCities.join(" · ")
                  : row.city}
                {row.district ? `، حي ${row.district}` : ""}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="clock" size={14} />
                {ageText(job.publishedAt ?? job.activityAt)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="user" size={14} />
                {row.employer ?? `المعلن: ${row.author ?? "غير ظاهر"}`}
              </span>
            </div>
          </div>
        </div>

        <ScoreRing score={row.score} size={76} />
      </section>

      {row.status === "suspicious" && (
        <div className="safety-warning mb-5" role="alert">
          <strong>تحذير أمان:</strong> رصد النظام عبارات قد ترتبط بطلب مبالغ
          مالية أو بيانات حساسة. لا تحوّل أي رسوم توظيف ولا تشارك رموز نفاذ أو
          أبشر.
        </div>
      )}

      {/* Two Column Details */}
      <div className="detail-columns">
        <div>
          {/* Structured Job Attributes */}
          <section className="detail-block">
            <h2>ملخص الشروط والبيانات المستخرجة</h2>
            <dl className="detail-fields">
              <div className="detail-field">
                <dt>الراتب المعلن</dt>
                <dd className="!font-bold !text-forest">
                  {formatSalaryRange(
                    row.salarySar,
                    row.salaryMaxSar,
                    row.salaryText
                  )}
                </dd>
              </div>
              <div className="detail-field">
                <dt>نوع الدوام والوردية</dt>
                <dd>
                  {row.employmentType
                    ? EMPLOYMENT_LABEL[row.employmentType] ?? row.employmentType
                    : "غير محدد في الحقول"}
                  {row.shiftType ? ` · ${SHIFT_LABEL[row.shiftType] ?? ""}` : ""}
                  {row.schedule ? ` (${row.schedule})` : ""}
                </dd>
              </div>
              <div className="detail-field">
                <dt>قبول الجنسيات / نقل الكفالة</dt>
                <dd>{resLabel.text}</dd>
              </div>
              <div className="detail-field">
                <dt>شرط القيادة أو السيارة</dt>
                <dd>{drivingLabel(row.drivingStatus)}</dd>
              </div>
              <div className="detail-field">
                <dt>الفئة والمستوى المهني</dt>
                <dd>
                  {GENDER_LABEL[row.genderPolicy] ?? "غير محدد"}
                  {row.experienceLevel
                    ? ` · ${
                        EXPERIENCE_LABEL[row.experienceLevel] ??
                        row.experienceLevel
                      }`
                    : ""}
                  {row.qualification ? ` · المؤهل: ${row.qualification}` : ""}
                </dd>
              </div>
              <div className="detail-field">
                <dt>قناة التواصل المباشر</dt>
                <dd>
                  {row.contactValue
                    ? `${row.contactMethod}: ${row.contactValue}`
                    : "عبر الرسائل والمحادثة في صفحة حراج"}
                </dd>
              </div>
            </dl>

            {row.requirements && (
              <div className="mt-4 pt-4 border-t border-line">
                <span className="label block mb-1">الشروط المذكورة في النص</span>
                <p className="text-xs leading-7 text-ink">{row.requirements}</p>
              </div>
            )}

            {row.computerSkills && (
              <div className="mt-3 pt-3 border-t border-line">
                <span className="label block mb-1">المهارات التقنية والبرامج</span>
                <p className="text-xs leading-7 text-ink">
                  {row.computerSkills}
                </p>
              </div>
            )}

            {row.toConfirm && (
              <div className="mt-4 rounded-xl bg-sand p-3.5 text-xs leading-7 text-ink">
                <strong className="text-forest">اسأل عنه عند التواصل: </strong>
                {row.toConfirm}
              </div>
            )}
          </section>

          {/* Full Original Ad Text */}
          <section className="detail-block">
            <div className="flex items-center justify-between mb-3">
              <h2 className="!mb-0">نص الإعلان الكامل كما ورد في حراج</h2>
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="btn btn-ghost btn-sm"
              >
                صفحة المصدر الأصلية
                <Icon name="external" size={13} />
              </a>
            </div>
            <p className="prose-ad">{row.description}</p>

            {row.tags.length > 0 && (
              <div className="mt-4 pt-4 border-t border-line flex flex-wrap gap-1.5">
                {row.tags.map((t) => (
                  <span key={t} className="chip chip-neutral">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Location Verification */}
          <LocationPanel job={job} />

          {/* Ready Outreach Message */}
          <section className="detail-block">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="!mb-0">رسالة تقديم مخصصة لهذا الشاغر</h2>
              <CopyButton text={message} label="نسخ نص الرسالة" />
            </div>
            <p className="prose-ad rounded-xl bg-sand p-4 !text-xs">{message}</p>
          </section>
        </div>

        {/* Right Sticky Action Column */}
        <aside className="space-y-4">
          <section className="detail-block !mb-0 space-y-3">
            <h2>التقديم وحفظ الوظيفة</h2>
            {canContact && row.contactValue ? (
              <a
                href={directLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary w-full"
              >
                <Icon
                  name={
                    row.contactMethod === "واتساب"
                      ? "message"
                      : row.contactMethod === "إيميل"
                      ? "mail"
                      : "phone"
                  }
                  size={17}
                />
                {row.contactMethod === "واتساب"
                  ? "مراسلة فورية عبر واتساب"
                  : `${row.contactMethod}: ${row.contactValue}`}
              </a>
            ) : null}

            <a
              href={row.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="btn btn-ghost w-full"
            >
              <Icon name="external" size={16} />
              فتح الإعلان في حراج للتواصل
            </a>

            <div className="pt-2 border-t border-line">
              <SaveJobButton
                id={row.id}
                initialSaved={row.saved}
                initialStage={row.applicationStage}
              />
            </div>
          </section>

          {row.redFlags.length > 0 && (
            <section className="detail-block !mb-0">
              <h2>تنبيهات الفحص الآلي</h2>
              <ul className="space-y-2 text-xs leading-6 text-[#7d5615]">
                {row.redFlags.map((f) => (
                  <li key={f} className="rounded-lg bg-gold-soft/70 px-3 py-2">
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="detail-block !mb-0">
            <h2>تفصيل التقييم ({row.score} / ١٠٠)</h2>
            <ScoreBars parts={row} />
          </section>

          <section className="detail-block !mb-0">
            <h2>متابعة التقديم والملاحظات</h2>
            <StatusForm row={row} />
          </section>
        </aside>
      </div>
    </div>
  );
}
