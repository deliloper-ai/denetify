"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "./select";

/** URL parametresine bağlı filtre açılır listesi */
export function FilterSelect({ name, options, placeholder }: { name: string; options: { value: string | number; label: string }[]; placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <Select className="w-auto min-w-48" value={sp.get(name) ?? ""} placeholder={placeholder} options={options} clearable
      onChange={(v) => {
        const next = new URLSearchParams(sp.toString());
        if (v) next.set(name, v); else next.delete(name);
        next.delete("page");
        router.replace(`${pathname}?${next.toString()}`);
      }} />
  );
}
