import Link from "next/link";
import { RefreshButton } from "@/components/refresh-button";
import { CustomScanForm, ScanTermForm } from "@/components/scan-form";
import { Icon } from "@/components/icon";
import { Note } from "@/components/ui";
import { getSyncState, serializeSync } from "@/lib/live-sync";
import { getScanTerms } from "@/lib/store";
import { QUERY_GROUPS } from "@/lib/queries-matrix";
import { ksaDateTime, ksaShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<{
    term?: string;
    error?: string;
    examined?: string;
    opened?: string;
    kept?: string;
  }>;
}) {
  const [result, syncRaw, terms] = await Promise.all([
    searchParams,
    getSyncState(),
    getScanTerms(),
  ]);
  const sync = serializeSync(syncRaw);

  const termMap = new Map(terms.map((t) => [t.term, t]));

  return (
    <div className="space-y-6 rise">
      <div className="page-heading">
        <div>
          <div className="pro-kicker">
            <Icon name="compass" size={14} />
            استوديو الجلب الحي ومصفوفة المهن
          </div>
          <h1>ابحث مباشرة في حراج حسب تخصصك ومدينتك</h1>
          <p>
            شغّل بحثًا فوريًا عن أي مسمى وظيفي، أو استخدم مصفوفة المهن المجدولة
            لتمشيط الشواغر والتحقق من صفحاتها واحدةً تلو الأخرى.
          </p>
        </div>
        <Link href="/" className="btn btn-ghost">
          <Icon name="grid" size={15} />
          لوحة الوظائف الموثقة
        </Link>
      </div>

      {result.term && (
        <Note
          tone={result.error ? "gold" : "green"}
          title={result.error ? "تنبيه أثناء البحث" : "اكتملت جولة البحث المباشر"}
        >
          {result.error ??
            `عبارة «${result.term}»: فُحصت ${result.examined ?? 0} نتيجة، وفُتحت ${
              result.opened ?? 0
            } صفحة إعلان، وتوثق ${result.kept ?? 0} شاغر وظيفي نشط.`}
        </Note>
      )}

      <section className="hero">
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <Icon name="globe" size={15} />
            متصل مباشرة بصفحات حراج العامة
          </div>
          <h2>
            جلب حي، <span>وفرز يعزل الضوضاء.</span>
          </h2>
          <p className="hero-description">
            نقرأ قوائم البحث العامة، نستبعد طلبات الباحثين عن عمل وإعلانات البيع،
            نفتح صفحة كل شاغر للتأكد من نشاطه، ثم نفصل موقع العمل عن موقع المعلن.
          </p>
          <div className="hero-actions">
            <RefreshButton label="تشغيل تمشيط موسّع متعدد الأقسام" />
            <Link className="btn btn-ghost" href="/coverage">
              سجل الفحص والتغطية <Icon name="arrow" size={15} />
            </Link>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="detail-block !mb-0">
          <h2>بحث فوري بمسمى الوظيفة والمدينة</h2>
          <p className="mb-4 text-xs leading-7 text-muted">
            اكتب أي وظيفة تبحث عنها (مثل: محاسب، مساح، مهندس مدني، كاشير، باريستا،
            استقبال، حارس أمن) واختر المدينة ليتم جلبها وتوثيقها فورًا.
          </p>
          <CustomScanForm />
        </section>

        <section className="detail-block !mb-0 space-y-3">
          <h2>حالة المزامنة الدورية</h2>
          <p className="text-xs leading-7 text-muted">
            أثناء فتح لوحة النتائج، تعمل مزامنة خفيفة كل ٦٠ ثانية لفحص أحدث
            الشواغر في الأقسام النشطة بالتناوب دون إغراق المصدر بالطلبات.
          </p>
          <div className="chip chip-green">
            آخر مزامنة ناجحة: {ksaDateTime(sync.lastSuccessAt)}
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl bg-sand p-3">
              <span className="label block">إعلانات فُحصت بآخر جولة</span>
              <strong className="text-lg font-bold text-ink">
                {sync.lastExamined.toLocaleString("ar-SA")}
              </strong>
            </div>
            <div className="rounded-xl bg-sand p-3">
              <span className="label block">شواغر جديدة أُضيفت</span>
              <strong className="text-lg font-bold text-forest">
                {sync.lastAdded.toLocaleString("ar-SA")}
              </strong>
            </div>
          </div>
          {sync.lastError && (
            <div className="detail-warning">{sync.lastError}</div>
          )}
        </section>
      </div>

      {/* 7-Group Structured Search Matrix */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-ink">
            مصفوفة المهن المجدولة ({QUERY_GROUPS.length.toLocaleString("ar-SA")}{" "}
            قطاعات رئيسية)
          </h2>
          <p className="text-xs text-muted mt-1">
            اضغط «جلب الآن» أمام أي عبارة لتنفيذ تمشيط مباشر لها وتحديث حصيلتها في
            قاعدة البيانات.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {QUERY_GROUPS.map((group) => (
            <section key={group.no} className="card overflow-hidden">
              <header className="border-b border-line bg-sand/60 px-5 py-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-ink">
                    {group.no}. {group.title}
                  </h3>
                  <span className="chip chip-neutral">
                    {group.terms.length.toLocaleString("ar-SA")} عبارات
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">{group.hint}</p>
              </header>

              <div className="divide-y divide-line/60">
                {group.terms.map((t) => {
                  const row = termMap.get(t);
                  return (
                    <div
                      key={t}
                      className="flex items-center justify-between gap-3 px-5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-ink">«{t}»</span>
                        {row?.lastRunAt ? (
                          <p className="text-[10.5px] text-muted mt-0.5">
                            آخر فحص: {ksaShort(row.lastRunAt)} · فُحص{" "}
                            {row.examined} · بقي{" "}
                            <b className="text-forest">{row.kept}</b>
                          </p>
                        ) : (
                          <p className="text-[10.5px] text-muted mt-0.5">
                            جاهز للجلب المباشر
                          </p>
                        )}
                      </div>
                      <ScanTermForm
                        term={t}
                        groupNo={group.no}
                        executed={Boolean(row?.executed)}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
