"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function CopyButton({
  text,
  label = "نسخ الرسالة",
  className = "btn btn-ghost btn-sm",
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 2500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={className}
      aria-live="polite"
    >
      <Icon name={state === "copied" ? "check" : "copy"} size={15} />
      {state === "copied"
        ? "تم نسخ النص"
        : state === "error"
        ? "تعذّر النسخ التلقائي"
        : label}
    </button>
  );
}
