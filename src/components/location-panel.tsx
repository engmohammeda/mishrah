import { areaMapSearch } from "@/lib/geography";
import type { JobView } from "@/lib/job-view";
import { Icon } from "./icon";

type LocationJob = Pick<
  JobView,
  | "locationSource"
  | "locationEvidence"
  | "locationConflict"
  | "workCity"
  | "workCities"
  | "workDistrict"
  | "advertiserCity"
  | "advertiserDistrict"
  | "advertiserRegion"
  | "city"
  | "district"
  | "region"
  | "publishedMapUrl"
>;

export function LocationPanel({ job }: { job: LocationJob }) {
  const map = job.publishedMapUrl ?? areaMapSearch(job.city, job.district);

  return (
    <section className="detail-block location-detail">
      <div className="location-detail-heading">
        <span className="location-detail-icon">
          <Icon name="pin" size={22} />
        </span>
        <div>
          <h2>التحقق من موقع العمل الفعلي</h2>
          <p>نفصل بدقة بين موقع العمل في النص وموقع تسجيل حساب المعلن.</p>
        </div>
      </div>

      <div
        className={`location-main ${
          job.locationSource === "work_text" ? "confirmed" : "approximate"
        }`}
      >
        <span className="location-type">
          <Icon
            name={job.locationSource === "work_text" ? "check" : "info"}
            size={13}
          />
          {job.locationSource === "work_text"
            ? "موقع عمل مؤكد من نص الإعلان"
            : job.locationSource === "advertiser"
            ? "موقع المعلن فقط — يحتاج تأكيد مقر العمل"
            : "لم يُذكر موقع محدد في النص"}
        </span>
        <h3>
          {job.workCities.length > 1 ? job.workCities.join(" · ") : job.city}
          {job.district ? `، حي ${job.district}` : ""}
        </h3>
        <p>{job.region}</p>
      </div>

      {job.workCities.length > 1 && (
        <div className="multi-location-links">
          {job.workCities.map((city) => (
            <a
              key={city}
              href={areaMapSearch(city)!}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              <Icon name="pin" size={13} />
              {city}
              <Icon name="external" size={11} />
            </a>
          ))}
        </div>
      )}

      <dl className="location-comparison">
        <div>
          <dt>موقع العمل في نص الإعلان</dt>
          <dd>
            {job.workCity
              ? [
                  job.workCities.join("، ") || job.workCity,
                  job.workDistrict ? `حي ${job.workDistrict}` : null,
                ]
                  .filter(Boolean)
                  .join("، ")
              : "غير مذكور صراحةً"}
          </dd>
        </div>
        <div>
          <dt>موقع المعلن في حراج</dt>
          <dd>
            {[
              job.advertiserCity,
              job.advertiserDistrict ? `حي ${job.advertiserDistrict}` : null,
            ]
              .filter(Boolean)
              .join("، ") ||
              job.advertiserRegion ||
              "غير متاح"}
          </dd>
        </div>
      </dl>

      {job.locationEvidence && (
        <blockquote className="location-evidence">
          <small>النص المستخرج من الإعلان</small>«{job.locationEvidence}»
        </blockquote>
      )}

      {job.locationConflict && (
        <div className="detail-warning">
          <Icon name="info" size={15} /> يختلف موقع العمل المذكور في النص عن
          مدينة المعلن. نعتمد موقع العمل الفعلي في البحث والفلترة.
        </div>
      )}

      {map && (
        <a
          href={map}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="location-map-link"
        >
          <Icon name="globe" size={17} />
          {job.publishedMapUrl
            ? "فتح رابط الخريطة المنشور في الإعلان"
            : `استعراض موقع ${job.city} على خرائط Google`}
          <Icon name="external" size={14} />
        </a>
      )}

      <p className="location-disclaimer">
        {job.publishedMapUrl
          ? "الرابط مرفق من المعلن نفسه؛ تحقق من اسم المنشأة الرسمي قبل التوجه للمقابلة."
          : "رابط الخريطة يعرض النطاق التقريبي للمدينة أو الحي وليس عنوان المبنى الدقيق."}
      </p>
    </section>
  );
}
