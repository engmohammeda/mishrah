/* Public coarse location engine. Advertiser account location is NEVER promoted to a confirmed workplace. */

function norm(s: string): string {
  return s
    .replace(/[\u064b-\u0652\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u200e\u200f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const REGION_CITIES: Record<string, string[]> = {
  "الرياض": [
    "الرياض",
    "الخرج",
    "الدرعية",
    "الدوادمي",
    "المجمعة",
    "الزلفي",
    "القويعية",
    "شقراء",
    "عفيف",
    "وادي الدواسر",
    "السليل",
    "حريملاء",
    "رماح",
    "حوطة بني تميم",
    "الدلم",
    "المزاحمية",
    "ثادق",
  ],
  "مكة المكرمة": [
    "جدة",
    "مكة",
    "الطائف",
    "رابغ",
    "القنفذة",
    "الليث",
    "خليص",
    "الخرمة",
    "تربة",
    "بحرة",
    "الجموم",
    "الكامل",
  ],
  "المنطقة الشرقية": [
    "الدمام",
    "الخبر",
    "الظهران",
    "الأحساء",
    "الهفوف",
    "المبرز",
    "القطيف",
    "الجبيل",
    "حفر الباطن",
    "الخفجي",
    "بقيق",
    "رأس تنورة",
    "النعيرية",
    "قرية العليا",
    "سيهات",
    "تاروت",
  ],
  "المدينة المنورة": [
    "المدينة المنورة",
    "ينبع",
    "العلا",
    "بدر",
    "خيبر",
    "الحناكية",
    "المهد",
  ],
  "القصيم": [
    "بريدة",
    "عنيزة",
    "الرس",
    "البكيرية",
    "البدائع",
    "المذنب",
    "رياض الخبراء",
    "عيون الجواء",
  ],
  "عسير": [
    "أبها",
    "خميس مشيط",
    "محايل عسير",
    "بيشة",
    "النماص",
    "تنومة",
    "أحد رفيدة",
    "سراة عبيدة",
    "رجال ألمع",
    "ظهران الجنوب",
    "تثليث",
  ],
  "تبوك": ["تبوك", "ضباء", "الوجه", "أملج", "تيماء", "حقل", "نيوم"],
  "حائل": ["حائل", "بقعاء", "الشنان", "الغزالة"],
  "جازان": [
    "جازان",
    "صبيا",
    "أبو عريش",
    "صامطة",
    "بيش",
    "الدرب",
    "فرسان",
    "ضمد",
  ],
  "نجران": ["نجران", "شرورة", "حبونا"],
  "الباحة": ["الباحة", "بلجرشي", "المخواة", "العقيق", "قلوة"],
  "الجوف": ["سكاكا", "القريات", "دومة الجندل", "طبرجل"],
  "الحدود الشمالية": ["عرعر", "رفحاء", "طريف"],
};

const ALIASES: Record<string, string> = {
  "المدينه": "المدينة المنورة",
  "المدينه المنوره": "المدينة المنورة",
  "مكه المكرمه": "مكة",
  "مكه": "مكة",
  "جده": "جدة",
  "جيزان": "جازان",
  "الطايف": "الطائف",
  "حايل": "حائل",
  "محايل": "محايل عسير",
  "حفرالباطن": "حفر الباطن",
  "الشرقيه": "المنطقة الشرقية",
  "شرقيه": "المنطقة الشرقية",
  "الاحساء": "الأحساء",
  "الحسا": "الأحساء",
  "خميس": "خميس مشيط",
  "ابها": "أبها",
  "بريده": "بريدة",
  "عنيزه": "عنيزة",
};

const ALL_CITY_NAMES = [
  ...new Set([
    ...Object.values(REGION_CITIES).flat(),
    ...Object.keys(REGION_CITIES),
    "الدوحة",
    "قطر",
    "دبي",
    "أبوظبي",
    "الكويت",
    "المنامة",
    "البحرين",
    "عمان",
    "مسقط",
  ]),
];

export function canonicalCity(value?: string | null): string | null {
  if (
    !value ||
    !value.trim() ||
    /^(?:غير محدد|غير مذكور|غير محددة|null)$/i.test(value)
  ) {
    return null;
  }
  const n = norm(value);
  return (
    ALIASES[n] ??
    ALL_CITY_NAMES.find((s) => norm(s) === n) ??
    value.trim()
  );
}

export function regionOf(city?: string | null, rawRegion?: string | null): string {
  const c = canonicalCity(city);
  if (c) {
    for (const [region, cities] of Object.entries(REGION_CITIES)) {
      if (region === c || cities.includes(c)) return region;
    }
    if (
      ["الدوحة", "قطر", "دبي", "أبوظبي", "الكويت", "المنامة", "البحرين", "عمان", "مسقط"].includes(
        c
      )
    ) {
      return "خارج السعودية";
    }
  }
  const r = canonicalCity(rawRegion);
  if (r && Object.hasOwn(REGION_CITIES, r)) return r;
  if (r) {
    for (const [region, cities] of Object.entries(REGION_CITIES)) {
      if (cities.includes(r)) return region;
    }
  }
  return "غير محددة";
}

function matchingCities(text: string): string[] {
  const normalized = norm(text)
    .replace(/[*#:،/\-–—()[\].]/g, " ")
    .replace(/\s+/g, " ");
  const candidates = [
    ...ALL_CITY_NAMES.map((name) => ({ key: norm(name), name })),
    ...Object.entries(ALIASES).map(([key, name]) => ({ key, name })),
  ];
  const found = candidates
    .map((c) => ({
      ...c,
      index: normalized.search(new RegExp(`(?:^|\\s|ب)${c.key}(?=\\s|$)`)),
    }))
    .filter(
      (c) =>
        c.index >= 0 &&
        !/(?:حي|شارع|طريق)$/.test(normalized.slice(0, c.index).trim())
    )
    .sort((a, b) => a.index - b.index || b.key.length - a.key.length);
  return [...new Set(found.map((f) => canonicalCity(f.name) ?? f.name))];
}

function firstCity(text: string): string | null {
  return matchingCities(text)[0] ?? null;
}

const KNOWN_DISTRICTS = [
  "العارض",
  "النرجس",
  "الملز",
  "بدر",
  "السويدي",
  "العزيزية",
  "السلام",
  "الملقا",
  "النهضة",
  "الفيحاء",
  "الصفا",
  "الروضة",
  "الورود",
  "السلي",
  "العليا",
  "الشوقية",
  "الشرايع",
  "الفيصلية",
  "المصانع",
  "النزهة",
  "الشفا",
  "اليرموك",
  "ظهرة لبن",
  "أم الحمام الغربي",
  "الملك فهد",
  "الملك عبدالله",
  "الملك عبدالعزيز",
  "سلطانة",
  "الوسام",
  "السامر",
  "النخيل",
  "المروج",
  "الحزم",
  "حطين",
  "قرطبة",
  "القيروان",
  "الياسمين",
  "الصحافة",
  "العقيق",
  "الربيع",
  "الحمراء",
  "الرمال",
  "طويق",
  "المونسية",
  "إشبيليا",
  "الخالدية",
  "السلامة",
  "الحمدانية",
  "النسيم",
  "الريان",
  "العقربية",
  "الراكة",
];

function districtIn(text: string): string | null {
  const n = norm(text);
  const known = [...KNOWN_DISTRICTS]
    .sort((a, b) => b.length - a.length)
    .find((d) =>
      new RegExp(`(?:^|\\s|ب)حي\\s+${norm(d)}(?:\\s|$|[،.,])`).test(n)
    );
  if (known) return known;
  const match = text.match(/(?:^|\s|ب)حي\s+([\u0621-\u064A]{2,24})/);
  return match?.[1] ?? null;
}

export function safeMapUrl(raw: string): string | null {
  try {
    const u = new URL(raw.replace(/[).،؛]+$/g, ""));
    if (u.protocol !== "https:" || u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    const allowed =
      host === "maps.app.goo.gl" ||
      host === "maps.google.com" ||
      (host === "www.google.com" && u.pathname.startsWith("/maps")) ||
      (host === "google.com" && u.pathname.startsWith("/maps")) ||
      (host === "goo.gl" && u.pathname.startsWith("/maps")) ||
      host === "www.openstreetmap.org";
    return allowed ? u.href : null;
  } catch {
    return null;
  }
}

export type LocationData = {
  city: string;
  district: string | null;
  region: string;
  advertiserCity: string | null;
  advertiserDistrict: string | null;
  advertiserRegion: string | null;
  workCity: string | null;
  workCities: string[];
  workDistrict: string | null;
  locationSource: string;
  locationEvidence: string | null;
  locationConflict: boolean;
  publishedMapUrl: string | null;
};

export function resolveLocation(input: {
  title: string;
  description: string;
  advertiserCity?: string | null;
  advertiserDistrict?: string | null;
  advertiserRegion?: string | null;
}): LocationData {
  const advertiserCity = canonicalCity(input.advertiserCity);
  const advertiserDistrict = input.advertiserDistrict?.trim() || null;
  const advertiserRegion = regionOf(advertiserCity, input.advertiserRegion);

  const lines = input.description
    .split(/[\n؛]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const workplace =
    /موقع العمل|مكان العمل|مقر العمل|موقع الوظيف|للعمل\s*(?:في|ب)|العمل\s*(?:في|ب)|الموقع\s*[:：]|الفرع\s*[:：]|📍|مطلوب.{0,65}(?:في|ب)(?:مدينه|منطقه)?\s*[\u0621-\u064a]+/;

  let workCity: string | null = null;
  let evidence: string | null = null;

  for (const line of lines) {
    if (!workplace.test(norm(line))) continue;
    const explicit = norm(line).match(
      /(?:موقع العمل|مكان العمل|مقر العمل|للعمل\s*(?:في|ب)|العمل\s*(?:في|ب)|الموقع\s*[:：]|الفرع\s*[:：])\s*(.*)/
    );
    const c = firstCity(explicit?.[1] ?? line);
    if (c) {
      workCity = c;
      evidence = line.slice(0, 320);
      break;
    }
  }

  if (
    !workCity &&
    /مطلوب|نبحث|يلزم|نحتاج|احتاج|محتاج|وظيفه|وظائف|تعلن|شاغر/.test(
      norm(input.title)
    )
  ) {
    const c = firstCity(input.title);
    if (c) {
      workCity = c;
      evidence = input.title;
    }
  }

  const rawEvidence = norm(evidence ?? "");
  const workplaceSpan =
    rawEvidence.match(
      /(?:موقع العمل|مكان العمل|مقر العمل|للعمل\s*(?:في|ب)|العمل\s*(?:في|ب)|الموقع\s*[:：]|الفرع\s*[:：])\s*(.*)/
    )?.[1] ?? rawEvidence;
  const evidenceSpan =
    workplaceSpan.split(/يشترط|الشروط|الخبره|التواصل|للتواصل/)[0] ?? "";
  const discoveredCities = workCity ? matchingCities(evidenceSpan) : [];
  let workCities = workCity
    ? [...new Set([workCity, ...discoveredCities])]
    : [];

  const locality = rawEvidence.match(/محافظه\s+([^،.]{2,45})/)?.[1];
  const specific = locality ? firstCity(locality) : null;
  if (specific && workCity && regionOf(specific) === regionOf(workCity)) {
    workCity = specific;
    workCities = [specific];
  }

  const workDistrict =
    workCities.length === 1 && evidence
      ? districtIn(evidence) ?? districtIn(input.description)
      : null;

  const conflict =
    !!workCity &&
    !!advertiserCity &&
    !workCities.some((c) => norm(c) === norm(advertiserCity)) &&
    !workCities.includes(advertiserRegion);

  let map: string | null = null;
  for (const link of input.description.match(/https:\/\/[^\s<>"']+/g) ?? []) {
    const safe = safeMapUrl(link);
    if (safe) {
      map = safe;
      break;
    }
  }

  const city =
    workCity ??
    advertiserCity ??
    canonicalCity(input.advertiserRegion) ??
    "غير محددة";
  const district = workCity ? workDistrict : advertiserDistrict;

  return {
    city,
    district,
    region: regionOf(workCity ?? advertiserCity, input.advertiserRegion),
    advertiserCity,
    advertiserDistrict,
    advertiserRegion: advertiserRegion === "غير محددة" ? null : advertiserRegion,
    workCity,
    workCities,
    workDistrict,
    locationSource: workCity
      ? "work_text"
      : advertiserCity || input.advertiserRegion
      ? "advertiser"
      : "unknown",
    locationEvidence: evidence,
    locationConflict: conflict,
    publishedMapUrl: map,
  };
}

export function areaMapSearch(
  city: string,
  district?: string | null
): string | null {
  if (!city || city === "غير محددة") return null;
  const q = [
    district ? `حي ${district}` : null,
    city,
    regionOf(city) === "خارج السعودية" ? null : "السعودية",
  ]
    .filter(Boolean)
    .join("، ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    q
  )}`;
}

export function matchesLocation(
  job: { region: string; city: string; workCities?: string[] },
  region: string,
  city: string
): boolean {
  const sites = job.workCities?.length ? job.workCities : [job.city];
  return (
    (region === "all" ||
      job.region === region ||
      sites.some((c) => regionOf(c) === region)) &&
    (city === "all" || sites.includes(city))
  );
}
