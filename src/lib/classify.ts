import { freshnessPoints, totalScore, type ScoreParts } from "./scoring";
import { resolveLocation } from "./geography";

export function normalizeAr(input: string): string {
  return (input ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[\u200e\u200f\u202a-\u202e]/g, "")
    .replace(/[.,،؛:!?()[\]{}<>/\\|_–—\-*#«»]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function stripTags(text: string): string {
  return (text ?? "")
    .replace(/&(?:amp;){1,6}/g, "&")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div)>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|ensp);/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&ndash;|&mdash;/g, "—")
    .replace(/&bull;/g, "•")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&rlm;|&lrm;/g, "")
    .replace(/&hellip;/g, "…")
    .replace(/&#(\d+);/g, (_, n) =>
      Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ""
    )
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type AdAnalysis = {
  category: string;
  isHiring: boolean;
  isSeeker: boolean;
  status: "shortlist" | "review" | "suspicious" | "excluded";
  exclusionKind: string | null;
  exclusionReason: string | null;
  redFlags: string[];
  salaryText: string | null;
  salarySar: number | null;
  salaryMaxSar: number | null;
  schedule: string | null;
  shiftType: string | null;
  genderPolicy: "any" | "male" | "female" | "both";
  tags: string[];
  requirements: string | null;
  computerSkills: string | null;
  employer: string | null;
  contactMethod: string | null;
  contactValue: string | null;
  residentsStatus: "yes" | "no" | "unknown";
  drivingStatus: "none" | "unclear" | "required";
  district: string | null;
  city: string;
  workCity: string | null;
  stabilityNote: string;
  whyFits: string;
  toConfirm: string;
  hiringEvidence: string | null;
  classificationConfidence: number;
  employmentType: string | null;
  experienceLevel: string | null;
  qualification: string | null;
};

export type ClassifyInput = {
  title: string;
  description: string;
  offerType?: string | null;
  tags?: string[];
  contractType?: string | null;
  experienceLevel?: string | null;
  qualification?: string | null;
};

const CATEGORY_RULES: [string, RegExp][] = [
  [
    "driving",
    /(?:^|\s)(?:سائق|سواق|سايق|مناديب|مندوب توصيل|توصيل طلبات|دليفري|كابتن|كباتن)(?:\s|$)|driver|delivery rider/,
  ],
  ["cashier", /كاشير|كاشيره|امين صندوق|محاسب زبائن|cashier/],
  [
    "customer_service",
    /استقبال|خدمه عملاء|خدمه العملاء|كول سنتر|ريسبشن|علاقات عملاء|reception|call center|customer service/,
  ],
  [
    "technology",
    /مبرمج|برمجه|مطور|تقنيه معلومات|دعم فني|مصمم|جرافيك|مونتاج|مواقع|سوشيال ميديا|اداره حسابات|التجاره الالكترونيه|متجر الكتروني|seo|ui ux|developer|it support|graphic/,
  ],
  [
    "technical",
    /(?:^|\s)(?:فني(?:ه|ين)?|مهندس(?:ه|ين)?)(?:\s|$)|مساح|مساحه|حاسب كميات|مراقب معماري|رسام اوتوكاد|نجار|حداد|سباك|كهربائي|ميكانيكي|دهان|بلاط|مبلط|لياسه|المنيوم|لحام|صيانه|تبريد وتكييف|autocad|engineer|technician|surveyor/,
  ],
  [
    "office",
    /مدخل بيانات|ادخال بيانات|سكرتير|سكرتيره|اداري|اداريه|محاسب|محاسبه|مكتب|موارد بشريه|شؤون موظفين|سلاسل امداد|مشتريات|معقب|تعقيب|امين مستودع|امين مخزن|ارشيف|accountant|data entry|hr|admin/,
  ],
  [
    "sales",
    /بائع|بائعه|بائعين|بائعات|بياع|مبيعات|تسويق|معرض|مسوق|مسوقه|متجر|موظف محل|موظفه محل|محل جوالات|محل عطور|محل ملابس|محل ذهب|منسق ورد|منسق زهور|مشرف معرض|مشرف مبيعات|عقاري|وسيط عقاري|sales|retail/,
  ],
  [
    "restaurant",
    /باريستا|ويتر|طباخ|شيف|مباشر|مقدم طعام|مطعم|مطاعم|كافيه|كوفي|مقهي|بارستا|فود ترك|شاورما|مقليات|معلم شاهي|معلم شاي|معلم عصير|معلم فلافل|معلم برجر|معلم عريكه|معلم معصوب|معلم بطاطس|معلم كبده|مشويات|فطائر|بوفيه|قهوجي|بروست|بيتزا|معلم فول|تميس|حلواني|خباز|barista|waiter|chef/,
  ],
  [
    "healthcare",
    /طبيب|طبيبه|تمريض|ممرض|ممرضه|صيدلي|صيدلانيه|بيطري|بصريات|حجامه|علاج طبيعي|اخصائي صحي|مجمع طبي|عياده|مستوصف|اسنان|nurse|doctor|pharmacist/,
  ],
  [
    "education",
    /معلم(?:ه)? (?:لغه|قران|تحفيظ|رياضيات|علوم|فيزياء|كيمياء|انجليزي|حاسب|صفوف|ابتدائي|متوسط|ثانوي|اطفال|تربيه)|مدرس(?:ه)?|مدرب(?:ه)?|مدربين|مركز تدريب|تعليمي|تدريس|حاضنه|رياض اطفال|تحفيظ|اكاديميه|teacher|trainer/,
  ],
  [
    "security",
    /حارس امن|حراس امن|حراسات امنيه|مشرف امن|امن وسلامه|رجل امن|موظف امن|موظفه امن|security guard/,
  ],
  [
    "beauty",
    /حلاق|خياط|خياطه|قصاص|اظافر|مودل|تجميل|كوافير|مشغل نسا|صالون|بديكير|مكياج|ارتست|سبا|مساج|manicure|barber|salon/,
  ],
  [
    "labor",
    /(?:^|\s)(?:عامل|عمال|يوميات|مستودع|مخزن|نظافه|تنظيف|حارس|حراس|حراسه|راعي|مربيه|تحميل وتنزيل|تغليف)(?:\s|$)/,
  ],
];

const DEMAND =
  /(?:^|\s)(?:مطلوب|نبحث عن|يلزمنا|نحتاج|مطلوبين|بحاجه (?:الي|ل))(?:\s|$)|المطلوب\s+(?:موظف|موظفه|عامل|محاسب|كاشير|بائع|مهندس|فني|مساح|شيف|باريستا)|(?:ابي|ابغي|ابغا|ندور|نبي|احتاج|محتاج)\s+(?:موظف|موظفه|عامل|باريستا|كاشير|بائع|شيف|معلم|محاسب|مهندس|فني|مساح|حارس)|ابحث عن (?:موظف|عامل|عمال|شخص|معلم|بائع|محاسب|سائق|مهندس|فني)|ارغب (?:في |ب)(?:موظف|توظيف)|تعلن.{0,60}(?:توفر|وظائف|توظيف|شاغر)|توظيف فوري|اعلان توظيف|شاغر لدينا|وظائف شاغره|فرصه عمل|فرص وظيفيه|شاغر وظيفي|we are hiring|we need|staff required|job vacancy/i;

const SEEK =
  /مطلوب (?:وظيفه|وضيفه|عمل(?: لي)?|شغل لي)|(?:ابحث|ابحت|يبحث|تبحث|باحثه?|ادور|وبحث)\s*(?:عن|علي)?\s*(?:عمل|وظيفه|وضيفه|شغل|فرصه)|(?:ارغب|اريد|ابغي|ابغا|ابغى)\s*(?:في|ب)?\s*(?:وظيفه|عمل)|(?:ابي|عايز|عاوز|ابغا) اشتغل|متاح(?:ه)? للعمل|جاهز(?:ه)? للعمل|سيرتي الذاتيه|اقدم خدماتي|خبرتي في|ابحث عن كفيل|looking for (?:a )?(?:job|work)|seeking employment/;

const PRODUCT =
  /للبيع|للتقبيل|للايجار|تصنيع للغير|نقدم لكم.{0,35}خدمات|نقدم خدمات|مستعدون لتنفيذ|جهاز كاشير|اجهزه كاشير|برنامج كاشير|نظام كاشير|دورات تدريب|مكينه قهوه|مكتب استقدام|نوفر عماله|تاجير عماله|توفير العماله|توفير عماله/;

const ROLE_WORDS =
  /موظف|عامل|عمال|كاشير|بائع|بياع|مبيعات|مسوق|طباخ|شيف|باريستا|سكرتير|محاسب|حارس|مدرس|معلم|ممرض|طبيب|صيدلي|فني|مهندس|مساح|مدير|منسق|مساعد|استقبال|مصمم|مطور|مبرمج|حلاق|خياط|نجار|حداد|سباك|كهربائي|راعي|فريق|خبير|ضابط|منقذ|مربي|متدرب|سائق|سواق|مندوب|ويتر|مقدم طعام|مباشر|مشرف|اخصائي|محلل|معقب|امين|جزار|خباز|حلواني|حراس|barista|chef|staff|developer|cashier|waiter|worker|driver|accountant|engineer/;

const ROLE = new RegExp(
  `(?:^|\\s)(?:ال)?(?:${ROLE_WORDS.source}|مدرب|كابتن|كباتن|تمريض)(?:ين|ون|ات|ه)?(?=\\s|$)`
);

function originalLines(text: string, rule: RegExp, max = 3): string | null {
  const matches = text
    .split(/[\n؛]+/)
    .map((l) => l.trim())
    .filter((l) => l && rule.test(normalizeAr(l)));
  return matches.length ? matches.slice(0, max).join(" • ").slice(0, 650) : null;
}

function getContact(text: string): { method: string; value: string | null } {
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
  if (email) return { method: "إيميل", value: email };

  const d = text
    .replace(/[٠-٩]/g, (n) => String("٠١٢٣٤٥٦٧٨٩".indexOf(n)))
    .replace(/[۰-۹]/g, (n) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(n)));

  const phone = d.match(
    /(?<!\d)(?:\+?966[ -]?5(?:[ -]?\d){8}|05(?:[ -]?\d){8})(?!\d)/
  )?.[0];

  if (phone) {
    const cleaned = phone.replace(/\s+/g, "");
    return {
      method: /واتس|وتس|whatsapp|wa\.me/i.test(text) ? "واتساب" : "اتصال",
      value: cleaned,
    };
  }
  return { method: "تواصل حراج", value: null };
}

function extractSalaryNumbers(text: string): {
  min: number | null;
  max: number | null;
  line: string | null;
} {
  const line = originalLines(
    text,
    /(?:^|\s)(?:الراتب|راتب|رواتب|براتب|الاجر|اجر يومي|اجر شهري|عموله|عمولات|salary)(?:\s|$)|(?:\d{3,5}|[٠-٩]{3,5})\s*(?:ريال|ر س|رس)/,
    2
  );
  if (!line) return { min: null, max: null, line: null };

  const digits = line
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/(?<=\d)[٬,](?=\d{3})/g, "");

  const rangeMatch = digits.match(
    /(?:راتب|الراتب|رواتب|براتب|اجر|يبدا من|من)?[^\d]{0,20}(\d{3,5})\s*(?:الى|إلى|-|–|وحتى|حتى)\s*(\d{3,5})/
  );
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a >= 1000 && a <= 45000 && b >= a && b <= 60000) {
      return { min: a, max: b, line };
    }
  }

  const singleMatch = digits.match(
    /(?:راتب|الراتب|براتب|رواتب|اجر|salary)[^\d]{0,22}(\d{3,5})(?!\d)/i
  );
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (val >= 1000 && val <= 50000) {
      return { min: val, max: null, line };
    }
  }

  const riyalMatch = digits.match(/(\d{4,5})\s*(?:ريال|ر\.س|رس|sar)/i);
  if (riyalMatch) {
    const val = Number(riyalMatch[1]);
    if (val >= 1200 && val <= 50000) {
      return { min: val, max: null, line };
    }
  }

  return { min: null, max: null, line };
}

function extractEmployer(title: string, description: string): string | null {
  const combined = `${title}\n${description}`;
  const match = combined.match(
    /(?:تعلن\s+|لدى\s+|في\s+)?((?:شركة|مؤسسة|مجموعة|مجمع|مركز|مطعم|مطاعم|مقهى|كافيه|معرض|مدارس|مدرسة|أكاديمية|عيادات|مستوصف|صيدلية|مكتب|مصنع)\s+[\u0621-\u064A0-9 ]{2,34})/
  );
  if (!match) return null;
  const candidate = match[1]
    .split(/(?:عن|لتوظيف|تعلن|مطلوب|في حي|بحي|في مدينة|بمدينة|\n|[،.])/)[0]
    ?.trim();
  return candidate && candidate.length >= 5 && candidate.length <= 42
    ? candidate
    : null;
}

function extractTags(allNorm: string, rawTags?: string[]): string[] {
  const found = new Set<string>();
  const checks: [RegExp, string][] = [
    [/توظيف فوري|مباشره فوريه/, "توظيف فوري"],
    [/بدون خبره|لا يشترط خبره|حديث التخرج/, "بدون خبرة"],
    [/نقل كفاله|نقل الكفاله|قابل لنقل/, "نقل كفالة"],
    [/تامين طبي|تأمين طبي/, "تأمين طبي"],
    [/سكن متوفر|يوفر سكن|مع السكن|توفير سكن/, "سكن متوفر"],
    [/مواصلات متوفره|مع المواصلات|بدل مواصلات/, "مواصلات"],
    [/عمولات|عموله|حوافز|بونص/, "عمولات وحوافز"],
    [/دوام جزئي|بارت تايم|part time/, "دوام جزئي"],
    [/عن بعد|عمل مرن|remote/, "عن بعد"],
    [/اكسل|excel|اوفيس|حاسب الي/, "مهارات حاسب / إكسل"],
    [/لغه انجليزيه|انجليزي|english/, "لغة إنجليزية"],
    [/اوتوكاد|autocad|مساحه|توتال ستيشن/, "هندسة / مساحة"],
    [/شهاده صحيه|كرت صحي/, "شهادة صحية"],
  ];
  for (const [rx, label] of checks) {
    if (rx.test(allNorm)) found.add(label);
  }
  if (Array.isArray(rawTags)) {
    for (const tag of rawTags.slice(0, 4)) {
      const clean = tag.replace(/_/g, " ").trim();
      if (
        clean &&
        !["وظائف", "كل الحراج", "حراج"].includes(clean) &&
        clean.length <= 24
      ) {
        found.add(clean);
      }
    }
  }
  return [...found].slice(0, 6);
}

export function analyzeAd(input: ClassifyInput): AdAnalysis {
  const { title, description } = input;
  const t = normalizeAr(title);
  const b = normalizeAr(description);
  const all = `${t} ${b}`;

  const seekTitle = SEEK.test(t);
  const seekBody = SEEK.test(b);
  const demandTitle = DEMAND.test(t);
  const demandBody = DEMAND.test(b);

  const firstPersonSeeking =
    /(?:^|\s)(?:ابحث|ارغب|ادور|احتاج|محتاج|محتاجه|ابي اشتغل|اقدم خدماتي)\s*(?:عن|في)?\s*(?:عمل|وظيفه|فرصه|شغل)/.test(
      b
    );
  const personalTeamSeeking =
    !demandTitle &&
    /محتاجين (?:شغل|عمل)|نحتاج (?:شغل|وظيفه)|(?:احنا|نحن|انا).{0,40}(?:محتاج|ابحث|نبحث).{0,18}(?:شغل|عمل|وظيفه)/.test(
      b
    );
  const isSeeker =
    seekTitle ||
    firstPersonSeeking ||
    personalTeamSeeking ||
    (seekBody && !demandTitle && !demandBody) ||
    (input.offerType === "EMPLOYEE" && !demandTitle);

  const goods =
    /مطلوب (?:مشاريع|مشروع|شريك|تمويل|جوالات|جوال |سياره|معدات|تاشيره)|شريك (?:لمشروع|تمويل)/.test(
      t
    );
  const rentalRequest =
    /(?:احتاج|مطلوب|ابحث عن|ارغب|ابي|اختاج)\s+(?:مطعم|محل|مكتب|ورشه|فود ترك)/.test(
      t
    ) && /ايجار|اجار|استئجار|استاجار|للتقبيل|تقبيل/.test(all);

  const service =
    rentalRequest ||
    /متوفر(?:ه)? تمريض|متوفر(?:ه)? ممرض|متوفر تمريض منزلي|نوفر (?:ممرض|عماله)|توفير ممرض/.test(
      all
    ) ||
    /مقابل تقديم خدمات تجميليه مجانيه|مقابل خدمات تجميليه مجانيه/.test(b) ||
    (PRODUCT.test(all) && !demandTitle) ||
    (!demandTitle && /^(?:برنامج|اجهزه|جهاز|نظام نقاط)/.test(t)) ||
    goods;

  const structuredHiring = input.offerType === "JOB";
  const explicitDemand = (demandTitle || demandBody) && ROLE.test(all);
  const hiring =
    !isSeeker &&
    !service &&
    (explicitDemand || (structuredHiring && ROLE.test(all)));

  let confidence =
    structuredHiring && explicitDemand
      ? 98
      : structuredHiring
      ? 90
      : explicitDemand
      ? 85
      : 30;

  let status: AdAnalysis["status"] = "review";
  let kind: string | null = null;
  let reason: string | null = null;
  const flags: string[] = [];

  if (isSeeker) {
    status = "excluded";
    kind = "seeker";
    reason = "الإعلان يعرض باحثًا عن عمل (سيرة ذاتية)، وليس شاغرًا وظيفيًا.";
    confidence = 98;
  } else if (service) {
    status = "excluded";
    kind = "service";
    reason = "الإعلان يخص بيع منتج أو خدمة أو تأجير عمالة، وليس توظيفًا مباشرًا.";
    confidence = 95;
  } else if (!hiring) {
    status = "excluded";
    kind = "not_hiring";
    reason = "لا يوجد نص واضح يثبت وجود شاغر وظيفي مباشر لدى الجهة.";
    confidence = 30;
  } else if (input.offerType === "EMPLOYEE") {
    status = "review";
    kind = "ambiguous";
    reason = "تصنيف الإعلان في المصدر (باحث عن عمل) يتعارض مع صيغة الطلب؛ يحتاج مراجعة.";
    flags.push(reason);
    confidence = 55;
  }

  const drivingText = all
    .replace(/(?:بدون|لا (?:يشترط|تحتاج|يلزم))\s*(?:رخصه قياده|سياره|قياده)/g, "")
    .replace(/(?:تطبيقات|برامج|طلبات) التوصيل/g, "");
  const driving = drivingText.match(
    /(?:^|\s)(?:سائق(?:ين)?|سواق(?:ين)?|سايق|مندوب(?:ين)?|مناديب|دليفري)(?:\s|$)|رخصه قياده|رخصه ساريه|زيارات (?:العملاء|عملاء)|توصيل (?:طلبات|الطلبات|طرود|موظفين)|(?:يشترط|يمتلك|يملك|لديه|عنده|معه|معاه)\s*(?:وجود\s*)?سياره|delivery driver|driving licen[sc]e/
  );
  if (driving) {
    flags.push(`يتضمن شرط قيادة أو تنقل ميداني: «${driving[0].trim()}».`);
  }

  const category =
    CATEGORY_RULES.find(([, r]) => r.test(t))?.[0] ??
    CATEGORY_RULES.find(([, r]) => r.test(b))?.[0] ??
    "other";

  const compact = all.replace(/\s/g, "");
  const allNations =
    /جميع الجنسيات|كل الجنسيات|سعودي او اجنبي|اجنبي او سعودي|نقل (?:ال)?كفاله|نقل (?:ال)?اقامه|للمقيمين|مقيم قابل للنقل|iqama transfer|all nationalities/.test(
      all
    );
  const saudiOnly =
    !allNations &&
    /سعودي(?:ين|ه|ات)?فقط|فقطسعودي|للسعوديين|للسعوديات|سعوديالجنسيه|سعوديهالجنسيه|موظفسعودي|موظفهسعوديه|يكونسعودي|يشترطسعودي|سعوده/.test(
      compact
    );

  if (saudiOnly) {
    flags.push("يشترط الجنسية السعودية وفق نص الإعلان.");
  } else if (/يفضلسعودي/.test(compact)) {
    flags.push("الأفضلية للسعوديين وفق النص — استفسر عن قبول المقيمين.");
  }

  let genderPolicy: AdAnalysis["genderPolicy"] = "any";
  const bothGenders =
    /للجنسين|للرجال والنساء|رجال ونساء|موظفين وموظفات|شباب وبنات|موظف (?:او |و)?موظفه|موظفه (?:او |و)?موظف/.test(
      all
    );
  const femaleOnly =
    !bothGenders &&
    (/موظفه|موظفات|بائعه|كاشيره|سكرتيره|معلمه|ممرضه|للسيدات|للنساء|نساء فقط|فتيات فقط/.test(
      t
    ) ||
      /للنساء فقط|نساء فقط|سيدات فقط/.test(b));
  const maleOnly =
    !bothGenders &&
    !femaleOnly &&
    /للرجال فقط|رجال فقط|شباب فقط/.test(all);

  if (bothGenders) {
    genderPolicy = "both";
  } else if (femaleOnly) {
    genderPolicy = "female";
    flags.push("الشاغر موجه للسيدات وفق نص الإعلان.");
  } else if (maleOnly) {
    genderPolicy = "male";
  }

  if (
    /(?:مطلوب|يشترط).{0,30}(?:مصري|سوداني|برماوي|باكستاني|هندي|يمني|فلبيني|نيبالي|سوري|اردني)/.test(
      all
    )
  ) {
    flags.push("ذُكرت جنسية محددة في الشروط — راجع التفاصيل.");
  }

  const risk = all.match(
    /رسوم تقديم|رسوم توظيف|رسوم ملف|تامين مالي|ادفع.{0,20}(?:توظيف|وظيفه)|عموله (?:التوظيف|مقابل توظيف)|(?:ارسل|ارسال|مطلوب).{0,20}(?:رمز نفاذ|كود ابشر|كلمه المرور|بيانات الحساب البنكي)/
  );
  if (risk) {
    flags.push(
      `تحذير أمان: طلب مالي أو بيانات حساسة «${risk[0]}» — لا تدفع أي مبالغ ولا تشارك رموز التحقق.`
    );
    if (hiring && status !== "excluded") status = "suspicious";
  }

  const salaryParsed = extractSalaryNumbers(description) ?? extractSalaryNumbers(title);
  const schedule = originalLines(
    description,
    /(?:دوام|ساعات العمل|ساعه عمل|شفت|ورديات|صباحي|مسائي|اجازه|راحه|ايام العمل)/,
    2
  );
  const requirements = originalLines(
    description,
    /(?:يشترط|الشروط|المتطلبات|خبره|مؤهل|شهاده|اجاده|الالتزام|المهارات)/,
    3
  );
  const computerSkills = originalLines(
    description,
    /(?:حاسب|كمبيوتر|اكسل|اوفيس|وورد|محاسبي|برنامج|اوتوكاد|تصميم|excel|word|autocad|erp)/,
    2
  );

  let shiftType: string | null = null;
  if (/عن بعد|remote/.test(all)) shiftType = "remote";
  else if (/شفتين|فترتين|دوامين/.test(all)) shiftType = "two_shifts";
  else if (/صباحي/.test(all) && !/مسائي/.test(all)) shiftType = "morning";
  else if (/مسائي/.test(all) && !/صباحي/.test(all)) shiftType = "evening";
  else if (/مرن|ورديات/.test(all)) shiftType = "flexible";

  let employmentType = input.contractType?.trim() || null;
  if (!employmentType) {
    if (/دوام جزئي|بارت تايم|part time/.test(all)) employmentType = "PARTTIME";
    else if (/مؤقت|موسمي|يوميات/.test(all)) employmentType = "TEMPORARY";
    else if (/تدريب|تمهير|متدرب/.test(all)) employmentType = "INTERNSHIP";
    else if (/دوام كامل|٨ ساعات|8 ساعات|9 ساعات|٩ ساعات|شفت كامل/.test(all))
      employmentType = "FULLTIME";
  }

  const location = resolveLocation({ title, description });
  const contact = getContact(`${title}\n${description}`);
  const residentsStatus: AdAnalysis["residentsStatus"] = saudiOnly
    ? "no"
    : allNations
    ? "yes"
    : "unknown";
  const drivingStatus: AdAnalysis["drivingStatus"] =
    driving || category === "driving"
      ? "required"
      : /بدون قياده|لا يشترط سياره|داخل المعرض|داخل المكتب|داخل الفرع/.test(all)
      ? "none"
      : "unclear";

  const employer = extractEmployer(title, description);
  const tags = extractTags(all, input.tags);
  const hiringMatch = `${title} ${description}`.match(DEMAND)?.[0] ?? null;

  const stabilityNote =
    drivingStatus === "required"
      ? "يتطلب قيادة أو تنقل ميداني؛ راجع طبيعة المهام."
      : location.locationSource === "work_text"
      ? `موقع العمل مذكور في النص (${location.city}${location.district ? ` - حي ${location.district}` : ""}).`
      : "لم يُذكر عنوان الفرع صراحة؛ يلزم تأكيد ثبات مقر العمل.";

  const whyFits = [
    employer ? `الجهة المعلنة: ${employer}` : null,
    salaryParsed.line ? `الراتب المذكور: ${salaryParsed.line}` : null,
    contact.value ? `تواصل مباشر متاح عبر ${contact.method}` : "التواصل عبر رسائل حراج",
  ]
    .filter(Boolean)
    .join(" · ");

  const toConfirm = [
    !salaryParsed.min ? "الراتب الفعلي والبدلات" : null,
    !schedule ? "ساعات الدوام والراحة الأسبوعية" : null,
    location.locationSource !== "work_text" ? "الحي الدقيق لمقر العمل" : null,
    residentsStatus === "unknown" ? "شروط الجنسية ونقل الكفالة" : null,
  ]
    .filter(Boolean)
    .join("، ");

  return {
    category,
    isHiring: hiring,
    isSeeker,
    status: hiring && status === "review" && kind !== "ambiguous" ? "shortlist" : status,
    exclusionKind: kind,
    exclusionReason: reason,
    redFlags: flags,
    salaryText: salaryParsed.line,
    salarySar: salaryParsed.min,
    salaryMaxSar: salaryParsed.max,
    schedule,
    shiftType,
    genderPolicy,
    tags,
    requirements,
    computerSkills,
    employer,
    contactMethod: contact.method,
    contactValue: contact.value,
    residentsStatus,
    drivingStatus,
    district: location.district,
    city: location.city,
    workCity: location.workCity,
    stabilityNote,
    whyFits,
    toConfirm: toConfirm || "تأكيد استمرار توفر الشاغر وموعد المقابلة",
    hiringEvidence: hiringMatch,
    classificationConfidence: confidence,
    employmentType,
    experienceLevel: input.experienceLevel ?? null,
    qualification: input.qualification ?? null,
  };
}

export function computeScore(
  analysis: AdAnalysis,
  meta: {
    hoursAgo: number | null;
    pageOpened: boolean;
    employerNamed: boolean;
    descriptionLength: number;
  }
): ScoreParts & { score: number; deductionNote: string | null } {
  const scoreStability =
    analysis.drivingStatus === "required"
      ? 6
      : analysis.workCity
      ? 25
      : analysis.drivingStatus === "none"
      ? 22
      : 17;

  const scoreSpeed =
    analysis.contactMethod === "واتساب" && analysis.contactValue
      ? 20
      : analysis.contactMethod === "اتصال" && analysis.contactValue
      ? 17
      : analysis.contactMethod === "إيميل" && analysis.contactValue
      ? 14
      : 9;

  const priorityCategories = new Set([
    "office",
    "technical",
    "technology",
    "customer_service",
    "sales",
    "cashier",
    "healthcare",
    "education",
  ]);
  const scoreFit = priorityCategories.has(analysis.category)
    ? 20
    : analysis.category === "driving"
    ? 8
    : 15;

  const scoreFreshness = freshnessPoints(meta.hoursAgo);

  let scoreClarity = 2;
  if (analysis.salaryText) scoreClarity += 3;
  if (analysis.schedule) scoreClarity += 2;
  if (analysis.workCity) scoreClarity += 2;
  if (meta.descriptionLength >= 120 || meta.employerNamed) scoreClarity += 1;
  scoreClarity = Math.min(10, scoreClarity);

  const scoreResidents =
    analysis.residentsStatus === "yes"
      ? 10
      : analysis.residentsStatus === "unknown"
      ? 6
      : 2;

  let scoreDeduction = 0;
  const deductionReasons: string[] = [];
  if (analysis.status === "suspicious") {
    scoreDeduction += 35;
    deductionReasons.push("مؤشر طلب رسوم أو بيانات حساسة");
  }
  if (!meta.pageOpened) {
    scoreDeduction += 12;
    deductionReasons.push("لم يكتمل فتح الصفحة الفردية");
  }
  if (meta.descriptionLength < 45) {
    scoreDeduction += 6;
    deductionReasons.push("نص الإعلان مقتضب جدًا");
  }

  const parts: ScoreParts = {
    scoreStability,
    scoreSpeed,
    scoreFit,
    scoreFreshness,
    scoreClarity,
    scoreResidents,
    scoreDeduction,
  };

  return {
    ...parts,
    score: totalScore(parts),
    deductionNote: deductionReasons.length ? deductionReasons.join(" · ") : null,
  };
}
