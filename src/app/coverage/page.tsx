import Link from "next/link";
import { getCoverage, getRecentRuns } from "@/lib/store";
import { getSyncState, serializeSync } from "@/lib/live-sync";
import { CATEGORY_META } from "@/lib/job-view";
import { EXCLUSION_LABEL } from "@/lib/queries-matrix";
import { ksaDateTime, ksaShort } from "@/lib/format";
import { Icon } from "@/components/icon";
import { RefreshButton } from "@/components/refresh-button";
import { Note, Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CoveragePage() {
  const [c, runs, s] = await Promise.all([
    getCoverage(),
    getRecentRuns(80),
    getSyncState(),
  ]);
  const sync = serializeSync(s);

  return (
    <div className="space-y-6 rise">
      <div className="page-heading">
        <div>
          <div className="pro-kicker">
            <Icon name="chart" size={14} />
            سجل التدقيق والشفافية
          </div>
          <h1>إحصاءات الفرز والتغطية الموثقة</h1>
          <p>
            أرقام حقيقية من قاعدة البيانات: كم إعلانًا فُحص، كم سيرة باحث عن عمل
            عُزلت، وكم شاغرًا وظيفيًا فُتحت صفحته بنجاح.
          </p>
        </div>
        <RefreshButton label="تشغيل تمشيط موسّع" />
      </div>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <span className="sync-state-chip">
            <Icon name="refresh" size={14} />
            {sync.state === "running"
              ? "مزامنة جارية حاليًا"
              : sync.state === "error"
              ? "تعذّرت آخر محاولة"
              : sync.state === "partial"
              ? "تحديث جزئي مكتمل"
              : "النظام متصل وجاهز"}
          </span>
          <p className="text-xs text-muted mt-2.5">
            آخر مزامنة ناجحة: {ksaDateTime(sync.lastSuccessAt)} · بتوقيت الرياض
          </p>
          {sync.lastError && (
            <p className="mt-2 text-xs text-clay">{sync.lastError}</p>
          )}
        </div>
        <Link href="/" className="btn btn-ghost">
          استعراض الوظائف الموثقة <Icon name="arrow" size={15} />
        </Link>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          value={c.total.toLocaleString("ar-SA")}
          label="إجمالي إعلانات فُحصت"
          hint="من قوائم وأقسام حراج العامة"
        />
        <Stat
          value={c.opened.toLocaleString("ar-SA")}
          label="صفحة إعلان فُتحت وتوثقت"
          hint="تحقق فعلي من نشاط الصفحة"
          tone="sky"
        />
        <Stat
          value={c.visible.toLocaleString("ar-SA")}
          label="شاغر وظيفي معروض حاليًا"
          hint={`متوسط درجة الجودة: ${c.avgScore}/١٠٠`}
          tone="green"
        />
        <Stat
          value={c.excluded.toLocaleString("ar-SA")}
          label="إعلان مستبعد (ضوضاء)"
          hint={`${c.duplicates} إعلان مكرر جُمّع`}
          tone="gold"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="detail-block !mb-0">
          <h2>تفصيل أسباب الاستبعاد الآلي</h2>
          {c.exclusionsByKind.length ? (
            c.exclusionsByKind.map((r) => (
              <div
                key={r.kind}
                className="flex justify-between items-center gap-3 py-2.5 border-b border-line text-xs"
              >
                <span className="text-ink">
                  {EXCLUSION_LABEL[r.kind] ?? r.kind}
                </span>
                <span className="chip chip-neutral">
                  {r.count.toLocaleString("ar-SA")}
                </span>
              </div>
            ))
          ) : (
            <p className="text-xs text-muted">لا توجد استبعادات مسجلة بعد.</p>
          )}
          <p className="mt-4 text-xs leading-7 text-muted">
            مبدأ الحياد: لا نستبعد أي وظيفة بسبب المدينة أو الجنسية أو المؤهل؛
            يقتصر الاستبعاد الآلي على إعلانات الباحثين عن عمل والمنتجات التجارية
            والصفحات المحذوفة.
          </p>
        </section>

        <section className="detail-block !mb-0">
          <h2>دقة تحديد موقع العمل</h2>
          <div className="space-y-3.5">
            {[
              {
                label: "موقع عمل مستخرج صراحةً من نص الإعلان",
                count: c.explicitLocations,
              },
              {
                label: "موقع حساب المعلن كبديل تقريبي",
                count: c.advertiserLocations,
              },
              {
                label: "حالات تعارض بين مدينة العمل ومدينة المعلن",
                count: c.locationConflicts,
              },
              {
                label: "عدد المناطق الإدارية المغطاة حاليًا",
                count: c.regionCount,
              },
            ].map((r) => (
              <div
                key={r.label}
                className="flex justify-between items-center text-xs border-b border-line pb-3"
              >
                <span className="text-ink">{r.label}</span>
                <b className="font-bold text-forest">
                  {r.count.toLocaleString("ar-SA")}
                </b>
              </div>
            ))}
          </div>
          <div className="detail-warning mt-4">
            <Icon name="pin" size={15} />
            <span>
              لا ننقل حي حساب المعلن إلى مدينة عمل مختلفة أبدًا؛ الأولوية دائمًا
              لموقع الفرع أو المدينة المذكورة في نص الشاغر.
            </span>
          </div>
        </section>
      </div>

      {/* Category Distribution */}
      <section className="detail-block !mb-0">
        <h2>توزيع الشواغر النشطة حسب التخصص المهني</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {c.categories.map((r) => (
            <div key={r.category}>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-ink">
                  {CATEGORY_META[r.category]?.label ?? r.category}
                </span>
                <span className="font-bold text-forest">
                  {r.count.toLocaleString("ar-SA")}
                </span>
              </div>
              <div className="meter">
                <span
                  className="bg-emerald"
                  style={{
                    width: `${Math.max(
                      6,
                      (r.count / Math.max(1, c.visible)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Audit Log Table */}
      <section className="card overflow-hidden">
        <header className="p-5 border-b border-line">
          <h2 className="font-bold text-sm text-ink">
            سجل عمليات الجلب والفحص المباشر ({runs.length.toLocaleString("ar-SA")})
          </h2>
          <p className="text-xs text-muted mt-1">
            توثيق زمني لكل عملية بحث أو مزامنة مع المصدر ونتائجها الفعلية.
          </p>
        </header>

        <div className="overflow-x-auto">
          <table className="table-clean">
            <thead>
              <tr>
                <th>عبارة البحث / المصدر</th>
                <th>التوقيت</th>
                <th>المدة</th>
                <th>فُحص</th>
                <th>فُتحت صفحته</th>
                <th>شاغر مقبول</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <td className="text-xs font-semibold text-ink">{r.term}</td>
                  <td className="text-xs whitespace-nowrap text-muted">
                    {ksaShort(r.startedAt)}
                  </td>
                  <td className="text-xs text-muted">
                    {r.durationMs
                      ? `${(r.durationMs / 1000).toFixed(1)} ث`
                      : "—"}
                  </td>
                  <td className="text-xs">{r.examined}</td>
                  <td className="text-xs">{r.opened}</td>
                  <td className="text-xs font-bold text-forest">{r.kept}</td>
                  <td>
                    <span
                      className={`chip ${
                        r.error
                          ? "chip-gold"
                          : r.finishedAt
                          ? "chip-green"
                          : "chip-neutral"
                      }`}
                    >
                      {r.error
                        ? "جزئي / تنبيه"
                        : r.finishedAt
                        ? "مكتمل"
                        : "جارٍ"}
                    </span>
                    {r.error && (
                      <p className="mt-1 text-[10.5px] text-clay">{r.error}</p>
                    )}
                  </td>
                </tr>
              ))}
              {!runs.length && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-6">
                    لم تُسجّل جولات فحص بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Note tone="green" title="تاريخ النشر الأصلي مقابل التحديث">
        يحتفظ مِشراح بتاريخ النشر الأصلي منفصلًا عن وقت التعديل؛ فلا يتصدر إعلان
        قديم أُعيد رفعه قائمة «الأحدث نشرًا» على حساب الشواغر الجديدة.
      </Note>
    </div>
  );
}
