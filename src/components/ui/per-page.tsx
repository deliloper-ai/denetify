"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function PerPage({ value }: { value: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <select aria-label="Sayfa başına kayıt" className="input h-7 w-auto px-2 text-xs" value={value}
      onChange={(e) => { const n = new URLSearchParams(sp.toString()); n.set("per", e.target.value); n.delete("page"); router.replace(`${pathname}?${n}`); }}>
      {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / sayfa</option>)}
    </select>
  );
}
