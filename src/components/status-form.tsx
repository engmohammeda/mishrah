"use client";

import type { Opportunity } from "@/db/schema";
import { updateOpportunityAction, verifyAdAction } from "@/app/actions";
import { APPLICATION_STAGES } from "@/lib/policy";
import { SubmitButton } from "./scan-form";

export function StatusForm({ row }: { row: Opportunity }) {
  const isoLocal = row.interviewAt
    ? new Date(row.interviewAt.getTime() - row.interviewAt.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";

  return (
    <div className="space-y-4">
      <form action={updateOpportunityAction} className="space-y-3">
        <input type="hidden" name="id" value={row.id} />

        <div>
          <label
            className="block text-xs font-medium text-muted mb-1"
            htmlFor="applicationStage"
          >
            مرحلة التقديم والمتابعة
          </label>
          <select
            id="applicationStage"
            name="applicationStage"
            defaultValue={row.applicationStage || (row.saved ? "saved" : "none")}
            className="field"
          >
            {APPLICATION_STAGES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="block text-xs font-medium text-muted mb-1"
            htmlFor="interviewAt"
          >
            موعد المقابلة (اختياري)
          </label>
          <input
            type="datetime-local"
            id="interviewAt"
            name="interviewAt"
            defaultValue={isoLocal}
            className="field"
          />
        </div>

        <div>
          <label
            className="block text-xs font-medium text-muted mb-1"
            htmlFor="job-notes"
          >
            ملاحظاتي الشخصية وتفاصيل الاتفاق
          </label>
          <textarea
            name="notes"
            id="job-notes"
            rows={4}
            className="field"
            defaultValue={row.notes ?? ""}
            placeholder="اسم المسؤول، الراتب المعروض، موقع الفرع الدقيق، أو انطباعك بعد الاتصال…"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-muted cursor-pointer">
          <input
            type="checkbox"
            name="contacted"
            defaultChecked={Boolean(row.contactedAt)}
          />
          تواصلت فعليًا مع الجهة المعلنة
        </label>

        <SubmitButton
          className="btn btn-primary w-full"
          pendingLabel="جارٍ الحفظ…"
        >
          حفظ حالة المتابعة والملاحظات
        </SubmitButton>
      </form>

      <form action={verifyAdAction}>
        <input type="hidden" name="id" value={row.id} />
        <SubmitButton
          className="btn btn-ghost w-full"
          pendingLabel="جارٍ التحقق من المصدر…"
        >
          إعادة فحص توفر الإعلان في حراج
        </SubmitButton>
      </form>
    </div>
  );
}
