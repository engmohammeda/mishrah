import Link from "next/link";
import { ensureSeeded, getProfile } from "@/lib/store";
import { saveProfileAction } from "@/app/actions";
import { SubmitButton } from "@/components/scan-form";
import { Note, SectionHeading } from "@/components/ui";
import { ksaDateTime } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/queries-matrix";
import { REGION_CITIES } from "@/lib/geography";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await ensureSeeded();
  const [profile, query] = await Promise.all([getProfile(), searchParams]);
  const categories = profile?.preferredCategories ?? [
    "office",
    "technical",
    "sales",
  ];
  const allCities = Object.values(REGION_CITIES).flat();

  return (
    <div className="space-y-5 rise">
      <SectionHeading
        eyebrow="ملفي المهني وتفضيلات المطابقة"
        title="اضبط بوصلتك الوظيفية — بلا افتراضات مسبقة"
        description="بياناتك هنا تُحفظ محليًا في قاعدة بياناتك الخاصة لحساب «نسبة المطابقة» على البطاقات وتخصيص رسائل التقديم عبر واتساب، دون أن تحجب عنك أي وظائف أخرى."
        action={
          <Link href="/" className="btn btn-ghost btn-sm">
            العودة للبحث عن وظائف ↗
          </Link>
        }
      />

      {query.saved ? (
        <Note tone="green">
          ✓ تم حفظ ملفك المهني وتفضيلات المطابقة بنجاح. ستظهر نسبة المطابقة على
          الوظائف المتوافقة.
        </Note>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <form action={saveProfileAction} className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fullName" className="label mb-1 block">
                الاسم الكريم (اختياري — لرسائل التقديم)
              </label>
              <input
                id="fullName"
                name="fullName"
                defaultValue={profile?.fullName ?? ""}
                placeholder="مثال: محمد أحمد"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="jobTitleTarget" className="label mb-1 block">
                المسمى الوظيفي المستهدف
              </label>
              <input
                id="jobTitleTarget"
                name="jobTitleTarget"
                defaultValue={profile?.jobTitleTarget ?? ""}
                placeholder="مثال: محاسب / مساح / مشرف مبيعات"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="preferredCity" className="label mb-1 block">
                المدينة المفضلة للعمل
              </label>
              <select
                id="preferredCity"
                name="preferredCity"
                defaultValue={profile?.preferredCity ?? ""}
                className="field"
              >
                <option value="">كل المدن (بدون تفضيل محدد)</option>
                {allCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="district" className="label mb-1 block">
                الحي السكني الحالي (اختياري)
              </label>
              <input
                id="district"
                name="district"
                defaultValue={profile?.district ?? ""}
                placeholder="مثال: النرجس، الملز، الصفا، العليا…"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="salaryTarget" className="label mb-1 block">
                الراتب الشهري المستهدف (ر.س)
              </label>
              <input
                id="salaryTarget"
                name="salaryTarget"
                type="number"
                min={0}
                step={250}
                defaultValue={profile?.salaryTarget ?? ""}
                placeholder="مثال: 5000"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="yearsExperience" className="label mb-1 block">
                سنوات الخبرة العملية
              </label>
              <input
                id="yearsExperience"
                name="yearsExperience"
                type="number"
                min={0}
                max={40}
                defaultValue={profile?.yearsExperience ?? ""}
                placeholder="مثال: 3"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="nationality" className="label mb-1 block">
                الجنسية (اختياري — لفحص شرط السعودة/المقيمين)
              </label>
              <input
                id="nationality"
                name="nationality"
                defaultValue={profile?.nationality ?? ""}
                placeholder="مثال: سعودي / يمني / مصري / سوداني…"
                className="field"
              />
            </div>

            <div>
              <label htmlFor="iqamaTransferable" className="label mb-1 block">
                قابلية نقل الكفالة (للمقيمين)
              </label>
              <select
                id="iqamaTransferable"
                name="iqamaTransferable"
                defaultValue={profile?.iqamaTransferable ?? "unknown"}
                className="field"
              >
                <option value="unknown">غير منطبق / غير محدد</option>
                <option value="yes">نعم — إقامة سارية قابلة للنقل</option>
                <option value="no">لا — أبحث عن عمل بعقد مرن/أجير</option>
              </select>
            </div>

            <div>
              <label htmlFor="excelLevel" className="label mb-1 block">
                مستوى إجادة الحاسب وExcel
              </label>
              <select
                id="excelLevel"
                name="excelLevel"
                defaultValue={profile?.excelLevel ?? ""}
                className="field"
              >
                <option value="">غير محدد</option>
                <option value="متقدم">متقدم (معادلات وتقارير)</option>
                <option value="متوسط">متوسط (إدخال وتنسيق جداول)</option>
                <option value="مبتدئ">مبتدئ / أساسيات</option>
              </select>
            </div>

            <div>
              <label htmlFor="englishLevel" className="label mb-1 block">
                مستوى اللغة الإنجليزية
              </label>
              <select
                id="englishLevel"
                name="englishLevel"
                defaultValue={profile?.englishLevel ?? ""}
                className="field"
              >
                <option value="">غير محدد</option>
                <option value="ممتاز">ممتاز تحدثًا وكتابة</option>
                <option value="جيد">جيد للتعامل اليومي</option>
                <option value="أساسي">مبادئ أساسية</option>
              </select>
            </div>
          </div>

          <div>
            <span className="label mb-2 block">
              القطاعات والتخصصات المفضلة (لحساب نسبة المطابقة)
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Object.entries(CATEGORY_LABEL)
                .filter(([k]) => k !== "other")
                .map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 rounded-xl border border-line bg-sand/40 px-3 py-2 text-xs cursor-pointer hover:border-emerald/40"
                  >
                    <input
                      type="checkbox"
                      name="preferredCategories"
                      value={key}
                      defaultChecked={categories.includes(key)}
                      className="accent-forest"
                    />
                    <span>{label}</span>
                  </label>
                ))}
            </div>
          </div>

          <div>
            <label htmlFor="skillsText" className="label mb-1 block">
              أبرز المهارات والشهادات (افصل بينها بفاصلة)
            </label>
            <input
              id="skillsText"
              name="skillsText"
              defaultValue={(profile?.skills ?? []).join("، ")}
              placeholder="مثال: AutoCAD، مساحة أرضية، محاسبة، خدمة عملاء، إدارة مخزون"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="experienceNote" className="label mb-1 block">
              نبذة مهنية مختصرة (تُدمج اختياريًا في رسائل التقديم)
            </label>
            <textarea
              id="experienceNote"
              name="experienceNote"
              rows={3}
              defaultValue={profile?.experienceNote ?? ""}
              placeholder="اكتب سطرًا يلخص خبرتك العملية وجاهزيتك للمباشرة…"
              className="field"
            />
          </div>

          <div className="flex flex-wrap gap-5 pt-2 border-t border-line">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                name="hideDriving"
                defaultChecked={profile?.hideDriving ?? false}
                className="accent-forest"
              />
              <span>أفضّل وظائف بمقر ثابت دون شرط قيادة أو توصيل</span>
            </label>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                name="acceptRetail"
                defaultChecked={profile?.acceptRetail ?? true}
                className="accent-forest"
              />
              <span>أقبل العمل في قطاع المعارض والتجزئة</span>
            </label>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                name="acceptRestaurant"
                defaultChecked={profile?.acceptRestaurant ?? true}
                className="accent-forest"
              />
              <span>أقبل العمل في قطاع الضيافة والمقاهي</span>
            </label>
          </div>

          <SubmitButton
            className="btn btn-primary w-full sm:w-auto"
            pendingLabel="جارٍ حفظ الملف المهني…"
          >
            حفظ الملف وتفعيل المطابقة الذكية
          </SubmitButton>
        </form>

        <aside className="space-y-4">
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-bold text-ink">
              كيف يستفيد بحثك من هذا الملف؟
            </h2>
            <ul className="space-y-2.5 text-xs leading-7 text-muted">
              <li>
                • <strong className="text-ink">مؤشر المطابقة (٪):</strong> يظهر
                تلقائيًا على بطاقات الوظائف التي توافق تخصصك ومدينتك وراتبك
                المستهدف.
              </li>
              <li>
                • <strong className="text-ink">ترتيب «الأقرب لملفي»:</strong>{" "}
                يمكنك فرز جميع الوظائف في الصفحة الرئيسية بحسب مدى ملاءمتها لك.
              </li>
              <li>
                • <strong className="text-ink">رسائل واتساب مخصصة:</strong> عند
                الضغط على «معاينة وتقديم»، تُجهّز رسالة تقديم مهذبة تتضمن مسماك
                المهني تلقائيًا.
              </li>
            </ul>
            {profile?.updatedAt && (
              <p className="pt-2 border-t border-line text-[11px] text-muted">
                آخر تحديث للملف: {ksaDateTime(profile.updatedAt)}
              </p>
            )}
          </section>

          <Note tone="gold" title="خصوصية كاملة">
            تُحفظ هذه البيانات في قاعدة بيانات التطبيق الخاصة بك فقط، ولا تُرسل
            لأي طرف خارجي.
          </Note>
        </aside>
      </div>
    </div>
  );
}
