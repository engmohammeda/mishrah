import { normalizeAr, stripTags } from "./classify";
import { canonicalCity } from "./geography";

export const HARAJ_BASE = "https://haraj.com.sa";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

export type HarajSearchItem = {
  harajId: string;
  url: string;
  title: string;
  description: string;
  author: string | null;
  city: string | null;
  district: string | null;
  publishedRaw: string | null;
  hoursAgo: number | null;
  publishedAt: Date | null;
  modifiedAt: Date | null;
  advertiserRegion?: string | null;
  offerType?: string | null;
  contractType?: string | null;
  experienceLevel?: string | null;
  qualification?: string | null;
  tags?: string[];
};

export type HarajAdPage = {
  httpStatus: number;
  title: string | null;
  description: string | null;
  publishedRaw: string | null;
  hoursAgo: number | null;
  publishedAt: Date | null;
  modifiedAt: Date | null;
  city: string | null;
  district: string | null;
  author: string | null;
  active: boolean;
  contactAvailable: boolean;
  advertiserRegion?: string | null;
  offerType?: string | null;
  contractType?: string | null;
  experienceLevel?: string | null;
  qualification?: string | null;
  tags?: string[];
};

export function harajSearchUrl(term: string): string {
  return `${HARAJ_BASE}/search/${encodeURIComponent(term)}`;
}

export function harajIdFromUrl(url: string): string | null {
  try {
    const u = new URL(url, HARAJ_BASE);
    return u.protocol === "https:" && /^(www\.)?haraj\.com\.sa$/.test(u.hostname)
      ? u.pathname.match(/^\/(\d{6,})(?:\/|$)/)?.[1] ?? null
      : null;
  } catch {
    return null;
  }
}

function realUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value.replace(/^\/?(\d{6,}\/)/, "/$1"), HARAJ_BASE);
    return harajIdFromUrl(u.href) ? u.href : null;
  } catch {
    return null;
  }
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? stripTags(value) : null;
}

function parseDateValue(value: unknown): Date | null {
  const d =
    typeof value === "number"
      ? new Date(value < 10_000_000_000 ? value * 1000 : value)
      : typeof value === "string"
      ? new Date(value)
      : null;
  return d && Number.isFinite(d.getTime()) && d.getUTCFullYear() >= 2010
    ? d
    : null;
}

export const normalizeCity = canonicalCity;

function record(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

/** Public hydration payload decoder: resolves React stream references safely without eval. */
export function hydratedPosts(html: string): Record<string, unknown>[] {
  const posts: Record<string, unknown>[] = [];
  const seen = new Set<string>();

  for (const match of html.matchAll(
    /streamController\.enqueue\(("(?:[^"\\]|\\.)*")\)/g
  )) {
    let table: unknown[];
    try {
      const value = JSON.parse(JSON.parse(match[1]));
      if (!Array.isArray(value)) continue;
      table = value;
    } catch {
      continue;
    }

    const resolve = (ref: unknown, depth = 0): unknown => {
      if (depth > 9 || typeof ref !== "number" || ref < 0 || ref >= table.length)
        return null;
      const val = table[ref];
      if (!val || typeof val !== "object") return val;
      if (Array.isArray(val)) {
        if (typeof val[0] === "string") return val[0] === "Date" ? val[1] : null;
        return val.slice(0, 100).map((v) => resolve(v, depth + 1));
      }
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(val)) {
        if (!/^_\d+$/.test(key)) continue;
        const name = table[Number(key.slice(1))];
        if (
          typeof name === "string" &&
          !["__proto__", "constructor", "prototype"].includes(name)
        ) {
          out[name] = resolve(value, depth + 1);
        }
      }
      return out;
    };

    for (let index = 0; index < table.length; index++) {
      const node = record(table[index]);
      if (
        !Object.keys(node).some(
          (k) => /^_\d+$/.test(k) && table[Number(k.slice(1))] === "URL"
        )
      ) {
        continue;
      }
      const decoded = record(resolve(index));
      if (
        typeof decoded.URL !== "string" ||
        typeof decoded.title !== "string" ||
        seen.has(decoded.URL)
      ) {
        continue;
      }
      seen.add(decoded.URL);
      posts.push(decoded);
    }
  }
  return posts;
}

function ldAds(html: string): Record<string, unknown>[] {
  const ads: Record<string, unknown>[] = [];
  function visit(v: unknown, depth = 0) {
    if (depth > 10) return;
    if (Array.isArray(v)) v.forEach((x) => visit(x, depth + 1));
    else if (v && typeof v === "object") {
      const r = v as Record<string, unknown>;
      if (typeof r.name === "string" && typeof r.description === "string") {
        ads.push(r);
      }
      Object.values(r).forEach((x) => visit(x, depth + 1));
    }
  }
  for (const block of html.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
  )) {
    try {
      visit(JSON.parse(block[1]));
    } catch {
      /* ignore malformed block */
    }
  }
  return ads;
}

export function parsePublishedTime(raw: string | null): number | null {
  if (!raw) return null;
  const n = normalizeAr(raw);
  if (/اول امس/.test(n)) return 48;
  if (/^امس$/.test(n)) return 24;
  if (/الان|قبل قليل|لحظات|ثوان/.test(n)) return 0;
  if (/يومين/.test(n)) return 48;
  if (/ساعتين/.test(n)) return 2;
  if (/اسبوعين/.test(n)) return 336;
  if (/شهرين/.test(n)) return 1440;
  if (/دقيقتين/.test(n)) return 2 / 60;

  const m = n.match(
    /(?:قبل|منذ)\s*(\d+)?\s*(دقيقه|دقائق|دقايق|ساعات|ساعه|ايام|يوم|اسابيع|اسبوع|اشهر|شهر|سنوات|سنه)/
  );
  if (!m) return null;
  const units: Record<string, number> = {
    دقيقه: 1 / 60,
    دقائق: 1 / 60,
    دقايق: 1 / 60,
    ساعه: 1,
    ساعات: 1,
    يوم: 24,
    ايام: 24,
    اسبوع: 168,
    اسابيع: 168,
    شهر: 720,
    اشهر: 720,
    سنه: 8760,
    سنوات: 8760,
  };
  return Number(m[1] ?? 1) * (units[m[2]] ?? 1);
}

function metadata(post: Record<string, unknown>) {
  const jobs = record(post.jobsInfo);
  return {
    advertiserRegion: canonicalCity(str(post.city)),
    offerType: str(jobs.jobs_OfferType),
    contractType: str(jobs.jobs_ContractType),
    experienceLevel: str(jobs.jobs_ExperienceLevel),
    qualification: str(jobs.jobs_Qualification),
    tags: Array.isArray(post.tags)
      ? post.tags.filter((s): s is string => typeof s === "string")
      : [],
  };
}

function itemFromPost(post: Record<string, unknown>): HarajSearchItem | null {
  const url = realUrl(post.URL);
  if (!url) return null;
  const publishedAt = parseDateValue(post.postDate);
  return {
    harajId: harajIdFromUrl(url)!,
    url,
    title: str(post.title) ?? "إعلان وظيفة",
    description: str(post.bodyTEXT) ?? "",
    author: str(post.authorUsername),
    city: canonicalCity(str(post.geoCity) ?? str(post.city)),
    district: str(post.geoNeighborhood),
    publishedRaw: null,
    hoursAgo: publishedAt
      ? (Date.now() - publishedAt.getTime()) / 3_600_000
      : null,
    publishedAt,
    modifiedAt: parseDateValue(post.updateDate),
    ...metadata(post),
  };
}

export function parseSearchHtml(html: string): HarajSearchItem[] {
  const found = new Map<string, HarajSearchItem>();
  for (const p of hydratedPosts(html)) {
    const item = itemFromPost(p);
    if (item) found.set(item.harajId, item);
  }
  for (const p of ldAds(html)) {
    const url = realUrl(p.url);
    if (!url) continue;
    const id = harajIdFromUrl(url)!;
    if (found.has(id)) continue;
    const offers = record(p.offers);
    const place = record(offers.availableAtOrFrom ?? p.areaServed);
    const seller = record(offers.seller ?? p.provider);
    found.set(id, {
      harajId: id,
      url,
      title: str(p.name) ?? "إعلان وظيفة",
      description: str(p.description) ?? "",
      author: str(seller.name),
      city: canonicalCity(str(place.name)),
      district: null,
      publishedRaw: null,
      hoursAgo: null,
      publishedAt: parseDateValue(p.datePosted ?? p.datePublished),
      modifiedAt: parseDateValue(p.dateModified),
    });
  }
  for (const block of html.split('data-testid="post-item"').slice(1)) {
    const url = realUrl(
      block.match(/data-testid="post-title-link"[^>]*href="([^"]+)"/)?.[1]
    );
    if (!url) continue;
    const item = found.get(harajIdFromUrl(url)!);
    if (!item) continue;
    const raw =
      block.match(
        /dir="rtl"[^>]*>\s*(?:<!-- -->)?\s*(قبل[^<]{0,35}|أول أمس|أمس|الآن)/
      )?.[1] ?? null;
    item.publishedRaw = raw;
    if (!item.publishedAt) item.hoursAgo = parsePublishedTime(raw);
  }
  return [...found.values()];
}

export function parseAdHtml(
  html: string,
  expectedHarajId?: string
): Omit<HarajAdPage, "httpStatus"> {
  const post = hydratedPosts(html).find(
    (p) => harajIdFromUrl(realUrl(p.URL) ?? "") === expectedHarajId
  );
  const ld = ldAds(html).find(
    (p) => harajIdFromUrl(realUrl(p.url) ?? "") === expectedHarajId
  );
  const publishedRaw =
    stripTags(
      html.match(/data-testid="post-time"[^>]*>([\s\S]{0,180}?)<\/span>/)?.[1] ??
        ""
    ) || null;
  const description = str(post?.bodyTEXT ?? ld?.description);
  const publishedAt = parseDateValue(
    post?.postDate ?? ld?.datePosted ?? ld?.datePublished
  );
  const active = Boolean((post || ld) && description && post?.status !== false);

  return {
    title: str(post?.title ?? ld?.name),
    description,
    publishedRaw,
    hoursAgo: publishedAt
      ? (Date.now() - publishedAt.getTime()) / 3_600_000
      : parsePublishedTime(publishedRaw),
    publishedAt,
    modifiedAt: parseDateValue(post?.updateDate ?? ld?.dateModified),
    city: canonicalCity(str(post?.geoCity ?? post?.city)),
    district: str(post?.geoNeighborhood),
    author: str(post?.authorUsername),
    active,
    contactAvailable:
      active && /post-contact|chat-button|للتواصل|تواصل|واتس|@/.test(html),
    ...metadata(post ?? {}),
  };
}

export async function fetchPublicHtml(
  url: string
): Promise<{ html: string; status: number }> {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    u.hostname !== "haraj.com.sa" ||
    u.username ||
    u.password
  ) {
    throw new Error("يسمح بصفحات حراج العامة فقط.");
  }
  const response = await fetch(u, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "ar,en;q=0.8",
      Accept: "text/html",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(14_000),
    redirect: "follow",
  });
  if (new URL(response.url).hostname !== "haraj.com.sa") {
    throw new Error("تحويل غير متوقع خارج حراج");
  }
  return { html: await response.text(), status: response.status };
}

export async function fetchSearchPage(
  term: string
): Promise<HarajSearchItem[]> {
  return fetchListingPage(harajSearchUrl(term));
}

export async function fetchListingPage(
  url: string
): Promise<HarajSearchItem[]> {
  const { html, status } = await fetchPublicHtml(url);
  if (status !== 200) throw new Error(`المصدر أعاد حالة HTTP ${status}`);
  if (
    !html.includes("__reactRouterContext") &&
    !html.includes("application/ld+json")
  ) {
    throw new Error("لم تتوفر البيانات المهيكلة في استجابة المصدر");
  }
  return parseSearchHtml(html);
}

export async function fetchAdPage(url: string): Promise<HarajAdPage> {
  const { html, status } = await fetchPublicHtml(url);
  return {
    ...parseAdHtml(html, harajIdFromUrl(url) ?? undefined),
    httpStatus: status,
  };
}

export type PublicSource = { label: string; url: string };

export async function discoverJobSources(): Promise<{
  items: HarajSearchItem[];
  sources: PublicSource[];
}> {
  const root = `${HARAJ_BASE}/tags/${encodeURIComponent("وظائف")}/`;
  const { html, status } = await fetchPublicHtml(root);
  if (status !== 200) throw new Error(`تعذّر فتح قسم الوظائف: ${status}`);

  const sources = new Map<string, PublicSource>();
  for (const m of html.matchAll(/href="([^"<>]+)"/g)) {
    try {
      const u = new URL(m[1], HARAJ_BASE);
      if (u.hostname !== "haraj.com.sa" || !u.pathname.startsWith("/tags/"))
        continue;
      const label = decodeURIComponent(u.pathname.slice(6)).replace(/\/$/, "");
      if (
        label !== "وظائف" &&
        (label.startsWith("وظائف ") || label.endsWith("_وظائف")) &&
        !/الإمارات|الكويت|البحرين/.test(label)
      ) {
        sources.set(u.href, {
          label: `قسم: ${label.replaceAll("_", " ")}`,
          url: u.href,
        });
      }
    } catch {
      /* ignore malformed href */
    }
  }
  return { items: parseSearchHtml(html), sources: [...sources.values()] };
}
