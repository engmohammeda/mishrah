import Link from "next/link";
import { getProfile, listOpportunities } from "@/lib/store";
import {
  CATEGORY_META,
  ageText,
  contactHref,
  serializeJob,
} from "@/lib/job-view";
import {
  CASHIER_MESSAGE,
  OFFICE_MESSAGE,
  PRE_INTERVIEW_QUESTIONS,
  SAFETY_RULES,
  TECHNICAL_MESSAGE,
  WHATSAPP_GENERAL,
  buildPersonalizedMessage,
} from "@/lib/messages";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icon";

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const [rows, profile] = await Promise.all([
    listOpportunities(),
    getProfile(),
  ]);

  const tracked = rows.filter(
    (r) =>
      (r.saved || r.applicationStage !== "none") && r.status !== "suspicious"
  );
  const plan = (
    tracked.length
      ? tracked
      : rows.filter((r) => r.status !== "suspicious").sort((a, b) => b.score - a.score)
  ).slice(0, 8);

  const templates = [
    {
      n: "01",
      title: "رسالة تقديم عامة ومباشرة",
      hint: "مناسبة لأغلب الشواغر للاستفسار المهذب وطلب المقابلة",
      text: WHATSAPP_GENERAL,
      icon: "message" as const,
    },
    {
      n: "02",
      title: "المكتبي والمحاسبة والتقنية",
      hint: "تُبرز الإلمام بالحاسب وExcel وتنظيم البيانات والمستندات",
      text: OFFICE_MESSAGE,
      icon: "laptop" as const,
    },
    {
      n: "03",
      title: "الهندسة والمساحة والفنيون",
      hint: "مخصصة للمكاتب الهندسية والمشاريع وقراءة المخططات",
      text: TECHNICAL_MESSAGE,
      icon: "wrench" as const,
    },
    {
      n: "04",
      title: "المبيعات والكاشير وخدمة العملاء",
      hint: "تركّز على الانضباط بالورديات وحسن التعامل مع العملاء",
      text: CASHIER_MESSAGE,
      icon: "bag" as const,
    },
  ];

  return (
    <div className="space-y-6 rise">
      <div className="page-heading">
        <div>
          <div className="pro-kicker">
            <Icon name="message" size={14} />
            مركز التواصل الذكي والأمان الوظيفي
          </div>
          <h1>حوّل الشاغر المناسب إلى مقابلة عمل ناجحة</h1>
          <p>
            قائمة أولويات جاهزة للتواصل السريع عبر واتساب، مع قوالب رسائل احترافية
            وقائمة تحقق قبل التوجه للمقابلة.
          </p>
        </div>
        <Link href="/saved" className="btn btn-ghost">
          <Icon name="bookmark" size={16} />
          متتبع طلباتي
        </Link>
      </div>

      {/* Priority Action Queue */}
      <section className="card overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-ink">
              قائمة الترشيح السريع للتقديم الآن
            </h2>
            <p className="mt-1 text-xs text-muted">
              {tracked.length
                ? "مرتبة من الوظائف التي حفظتها في متتبع طلباتك."
                : "أعلى الشواغر الموثقة تقييمًا حاليًا — احفظ أي وظيفة لتظهر هنا أولًا."}
            </p>
          </div>
          <span className="chip chip-green">
            أنت تراجع الرسالة وترسلها بنفسك
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="table-clean">
            <thead>
              <tr>
                <th>#</th>
                <th>المسمى الوظيفي</th>
                <th>المدينة</th>
                <th>النشر</th>
                <th>قناة التواصل</th>
                <th>إجراء فوري</th>
              </tr>
            </thead>
            <tbody>
              {plan.length ? (
                plan.map((r, i) => {
                  const view = serializeJob(r);
                  const msg = buildPersonalizedMessage(
                    { title: r.title, city: r.city, category: r.category },
                    profile
                  );
                  const href = contactHref(view, msg);

                  return (
                    <tr key={r.id}>
                      <td>
                        <span className="chip chip-neutral">{i + 1}</span>
                      </td>
                      <td>
                        <Link
                          href={`/opportunities/${r.id}`}
                          className="font-bold text-forest hover:underline"
                        >
                          {r.title}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {CATEGORY_META[r.category]?.label ?? "وظيفة"} · تقييم{" "}
                          {r.score}/١٠٠
                        </p>
                      </td>
                      <td className="text-xs font-medium">{r.city}</td>
                      <td className="whitespace-nowrap text-xs text-muted">
                        {ageText(
                          (r.publishedAt ?? r.activityAt)?.toISOString() ?? null
                        )}
                      </td>
                      <td className="text-xs">
                        {r.contactValue
                          ? `${r.contactMethod}: ${r.contactValue}`
                          : "رسائل حراج"}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          {r.contactMethod === "واتساب" && r.contactValue ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="job-whatsapp-btn"
                            >
                              <Icon name="message" size={13} />
                              واتساب جاهز
                            </a>
                          ) : null}
                          <Link
                            href={`/opportunities/${r.id}`}
                            className="job-link"
                          >
                            التفاصيل
                            <Icon name="arrow" size={12} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-8">
                    لا توجد شواغر حالية بعد. ابدأ جلبًا مباشرًا من صفحة البحث.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Message Templates */}
      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((m) => (
          <section className="card flex flex-col p-5" key={m.n}>
            <div className="mb-3 flex items-center justify-between">
              <span className="job-category-icon tone-green">
                <Icon name={m.icon} size={20} />
              </span>
              <span className="text-xs font-bold text-muted">{m.n}</span>
            </div>
            <h2 className="text-sm font-bold text-ink">{m.title}</h2>
            <p className="mt-1 text-xs leading-6 text-muted">{m.hint}</p>
            <p className="prose-ad my-4 flex-1 rounded-xl bg-sand p-4 !text-xs">
              {m.text}
            </p>
            <CopyButton
              text={m.text}
              label="نسخ القالب"
              className="btn btn-primary w-full"
            />
          </section>
        ))}
      </div>

      {/* Pre-Interview & Safety */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="detail-block !mb-0">
          <h2>أسئلة أساسية قبل التوجه للمقابلة</h2>
          <ol className="space-y-3">
            {PRE_INTERVIEW_QUESTIONS.map((q, i) => (
              <li
                key={q}
                className="flex gap-3 text-xs leading-7 text-ink"
              >
                <span className="shrink-0 font-bold text-forest">
                  {i + 1}.
                </span>
                {q}
              </li>
            ))}
          </ol>
        </section>

        <section id="safety" className="detail-block !mb-0 scroll-mt-20">
          <h2 className="flex items-center gap-2 text-clay">
            <Icon name="shield" size={20} />
            قواعد الأمان الذهبية للباحث عن عمل
          </h2>
          <ul className="space-y-3">
            {SAFETY_RULES.map((rule) => (
              <li
                key={rule}
                className="flex gap-3 text-xs leading-7 text-ink"
              >
                <span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-clay" />
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
