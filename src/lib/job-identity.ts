import { createHash } from "node:crypto";
import { normalizeAr } from "./classify";

/** Only same-author, same-city, near-exact long text. Preserves distinct employers. */
export function jobFingerprint(
  author: string | null,
  city: string,
  description: string
): string | null {
  const normalized = normalizeAr(description)
    .replace(/رقم الجوال يظهر عند الضغط علي زر تواصل/g, "")
    .trim();
  if (!author || normalized.length < 60) return null;
  return createHash("sha256")
    .update(`${normalizeAr(author)}|${city}|${normalized}`)
    .digest("hex");
}
