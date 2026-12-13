"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** ?from=&to= tarih aralığı filtresi */
export function DateRange() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    n.delete("page");
    router.replace(`${pathname}?${n}`);
  };
  return (
    <div className="flex items-center gap-1">
      <input type="date" aria-label="Başlangıç" className="input w-auto" value={sp.get("from") ?? ""} onChange={(e) => set("from", e.target.value)} />
      <span className="text-muted">–</span>
      <input type="date" aria-label="Bitiş" className="input w-auto" value={sp.get("to") ?? ""} onChange={(e) => set("to", e.target.value)} />
    </div>
  );
}
