"use client";

import { useRouter } from "next/navigation";

export function MonthSelect({ value, options }: { value: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  return (
    <select value={value} onChange={(e) => router.replace(`/dashboard?kpi_month=${e.target.value}`)}
      className="min-h-[40px] rounded border border-surface-200 bg-surface-0 px-2 py-1.5 text-xs text-text-primary outline-none focus:ring-1 focus:ring-brand-600">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
