export function ksaDateTime(date: Date | string | null): string {
  if (!date) return "لم تتم المزامنة بعد";
  const value = typeof date === "string" ? new Date(date) : date;
  if (!Number.isFinite(value.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    calendar: "gregory",
    numberingSystem: "latn",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export function ksaShort(date: Date | string | null): string {
  if (!date) return "—";
  const value = typeof date === "string" ? new Date(date) : date;
  if (!Number.isFinite(value.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-SA", {
    timeZone: "Asia/Riyadh",
    calendar: "gregory",
    numberingSystem: "latn",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

export function formatSalaryRange(
  salarySar: number | null,
  salaryMaxSar?: number | null,
  salaryText?: string | null
): string {
  if (salarySar && salaryMaxSar && salaryMaxSar > salarySar) {
    return `${salarySar.toLocaleString("ar-SA")} – ${salaryMaxSar.toLocaleString("ar-SA")} ر.س`;
  }
  if (salarySar) {
    return `${salarySar.toLocaleString("ar-SA")} ر.س`;
  }
  if (salaryText && salaryText.trim()) {
    return salaryText.trim();
  }
  return "يُحدّد بعد المقابلة";
}

export function scoreTone(score: number): {
  text: string;
  stroke: string;
  chip: string;
  label: string;
} {
  if (score >= 80) {
    return {
      text: "text-emerald",
      stroke: "#13795b",
      chip: "chip-green",
      label: "فرصة متميزة",
    };
  }
  if (score >= 65) {
    return {
      text: "text-[#8a5f14]",
      stroke: "#b98329",
      chip: "chip-gold",
      label: "فرصة مناسبة",
    };
  }
  if (score >= 45) {
    return {
      text: "text-sky",
      stroke: "#2c6d8c",
      chip: "chip-sky",
      label: "تحتاج استفسار",
    };
  }
  return {
    text: "text-clay",
    stroke: "#a33a2a",
    chip: "chip-red",
    label: "بيانات محدودة",
  };
}

export function residentsLabel(status: string): {
  text: string;
  tone: "green" | "red" | "neutral";
} {
  if (status === "yes") {
    return {
      text: "يدعم المقيمين / نقل الكفالة أو جميع الجنسيات",
      tone: "green",
    };
  }
  if (status === "no") {
    return { text: "للسعوديين فقط (وفق نص الإعلان)", tone: "red" };
  }
  return { text: "الجنسية غير مقيدة في النص — يُستفسر عنها", tone: "neutral" };
}

export function drivingLabel(status: string): string {
  if (status === "none") return "مقر ثابت — لا يشترط قيادة أو توصيل";
  if (status === "required") return "يشترط رخصة قيادة أو سيارة أو تنقل ميداني";
  return "لا يظهر شرط قيادة صريح — تأكد من ثبات الفرع";
}
