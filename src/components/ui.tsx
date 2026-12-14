import type { ReactNode } from "react";
import { SCORE_LABELS, SCORE_MAX, scoreBand, BAND_LABEL } from "@/lib/scoring";
import { scoreTone } from "@/lib/format";

export function ScoreRing({
  score,
  size = 72,
  label = true,
}: {
  score: number;
  size?: number;
  label?: boolean;
}) {
  const tone = scoreTone(score);
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e6ece8"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span
            className={`text-lg font-bold ${tone.text}`}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {score}
          </span>
        </div>
      </div>
      {label ? (
        <span className="text-[10px] font-medium text-muted">من ١٠٠</span>
      ) : null}
    </div>
  );
}

export function ScoreBars({
  parts,
}: {
  parts: {
    scoreStability: number;
    scoreSpeed: number;
    scoreFit: number;
    scoreFreshness: number;
    scoreClarity: number;
    scoreResidents: number;
    scoreDeduction: number;
  };
}) {
  const rows: { key: keyof typeof SCORE_MAX; value: number }[] = [
    { key: "stability", value: parts.scoreStability },
    { key: "speed", value: parts.scoreSpeed },
    { key: "fit", value: parts.scoreFit },
    { key: "freshness", value: parts.scoreFreshness },
    { key: "clarity", value: parts.scoreClarity },
    { key: "residents", value: parts.scoreResidents },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.key}>
          <div className="mb-1 flex items-center justify-between text-[11.5px]">
            <span className="text-muted">{SCORE_LABELS[row.key]}</span>
            <span
              className="font-semibold text-ink"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {row.value} / {SCORE_MAX[row.key]}
            </span>
          </div>
          <div className="meter">
            <span
              className="bg-emerald"
              style={{
                width: `${Math.round((row.value / SCORE_MAX[row.key]) * 100)}%`,
              }}
            />
          </div>
        </div>
      ))}
      {parts.scoreDeduction > 0 ? (
        <div className="rounded-xl border border-clay/20 bg-clay-soft/60 px-3 py-2 text-[11.5px] leading-6 text-clay">
          خصم {parts.scoreDeduction} نقطة لوجود مؤشرات اشتباه أو نقص بيانات أساسية.
        </div>
      ) : null}
    </div>
  );
}

export function Stat({
  value,
  label,
  hint,
  tone = "default",
}: {
  value: ReactNode;
  label: string;
  hint?: string;
  tone?: "default" | "green" | "gold" | "red" | "sky";
}) {
  const tones: Record<string, string> = {
    default: "text-ink",
    green: "text-emerald",
    gold: "text-[#8a5f14]",
    red: "text-clay",
    sky: "text-sky",
  };

  return (
    <div className="card px-4 py-4">
      <div
        className={`text-2xl font-bold tracking-tight ${tones[tone]}`}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </div>
      <div className="mt-1 text-[12.5px] font-semibold leading-5 text-ink">
        {label}
      </div>
      {hint ? (
        <div className="mt-1 text-[11px] leading-5 text-muted">{hint}</div>
      ) : null}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <div className="mb-1.5 text-[11.5px] font-semibold tracking-wide text-emerald">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[13px] leading-7 text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  const tone = scoreTone(score);
  return (
    <span className={`chip ${tone.chip}`}>
      <span style={{ fontVariantNumeric: "tabular-nums" }}>{score}</span>/١٠٠ ·{" "}
      {BAND_LABEL[scoreBand(score)]}
    </span>
  );
}

export function Note({
  tone = "neutral",
  title,
  children,
}: {
  tone?: "neutral" | "green" | "red" | "gold";
  title?: string;
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: "border-line bg-sand/60 text-ink",
    green: "border-emerald/25 bg-mint/70 text-forest",
    red: "border-clay/25 bg-clay-soft/70 text-clay",
    gold: "border-gold/30 bg-gold-soft/70 text-[#6f4c10]",
  };
  return (
    <div
      className={`rounded-2xl border px-4 py-3.5 text-[12.5px] leading-7 ${tones[tone]}`}
    >
      {title ? <div className="mb-1 font-semibold">{title}</div> : null}
      {children}
    </div>
  );
}
