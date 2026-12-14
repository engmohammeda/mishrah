"use client";

import { useState } from "react";
import { APPLICATION_STAGES, type ApplicationStage } from "@/lib/policy";
import { Icon } from "./icon";

export function SaveJobButton({
  id,
  initialSaved,
  initialStage = "none",
}: {
  id: number;
  initialSaved: boolean;
  initialStage?: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [stage, setStage] = useState<ApplicationStage>(
    (APPLICATION_STAGES.some((s) => s.value === initialStage)
      ? initialStage
      : initialSaved
      ? "saved"
      : "none") as ApplicationStage
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function updateStage(nextStage: ApplicationStage) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`/api/opportunities/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationStage: nextStage,
          saved: nextStage !== "none",
        }),
      });
      if (!r.ok) throw new Error();
      setStage(nextStage);
      setSaved(nextStage !== "none");
    } catch {
      setError("تعذّر تحديث الحالة؛ حاول مجددًا.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => updateStage(saved ? "none" : "saved")}
        disabled={busy}
        aria-pressed={saved}
        className={`btn w-full ${saved ? "btn-primary" : "btn-ghost"}`}
      >
        <Icon name={saved ? "check" : "bookmark"} size={16} />
        {busy
          ? "جارٍ الحفظ…"
          : saved
          ? "محفوظة في متتبع طلباتي"
          : "حفظ الوظيفة للمتابعة"}
      </button>

      <div>
        <label className="label mb-1 block" htmlFor={`stage-select-${id}`}>
          مرحلة التقديم الحالية
        </label>
        <select
          id={`stage-select-${id}`}
          value={stage}
          disabled={busy}
          onChange={(e) => updateStage(e.target.value as ApplicationStage)}
          className="field text-xs"
        >
          {APPLICATION_STAGES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p className="text-xs text-clay" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
