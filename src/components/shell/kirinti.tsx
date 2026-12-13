"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { kirintiBul } from "@/lib/kirinti";

/* Sayfalar dinamik kırıntı metnini (teklif no, iş emri no, firma/kişi adı) <KirintiAdi ad="…" /> ile verir. */
const Ctx = createContext<(v: string | null) => void>(() => {});
export function KirintiSaglayici({ children }: { children: (ad: string | null) => React.ReactNode }) {
  const [ad, setAd] = useState<string | null>(null);
  return <Ctx.Provider value={setAd}>{children(ad)}</Ctx.Provider>;
}
export function KirintiAdi({ ad }: { ad: string }) {
  const set = useContext(Ctx);
  useEffect(() => { set(ad); return () => set(null); }, [ad, set]);
  return null;
}

const EV = "M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z";
const OK = "M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z";

export function Kirinti({ ad }: { ad: string | null }) {
  const yol = usePathname();
  if (yol === "/offline-report") return null;
  const k = kirintiBul(yol);
  return (
    <nav className="hidden sm:flex min-w-0" aria-label="Breadcrumb">
      <ol className="flex items-center space-x-2 min-w-0 whitespace-nowrap overflow-hidden">
        <li> <div className="flex items-center"> <Link href="/dashboard" aria-label="Gösterge Paneli" className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"> <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"> <path d={EV}></path> </svg> </Link> </div> </li>
        {k?.ogeler.map(([ok, tag, href, cls, metin, id], i) => {
          const t = metin.startsWith("$ad") ? (ad?.split("\u001f")[Number(metin.slice(3)) || 0] ?? "Yükleniyor...") : metin;
          const h = href.replace(":id", k.id ?? "");
          return (
            <li key={i}> <div className="flex items-center"> <svg className={ok} fill="currentColor" viewBox="0 0 20 20"> <path fillRule="evenodd" d={OK} clipRule="evenodd"></path> </svg> {tag === "a" ? <Link id={id} href={h} className={cls}>{t}</Link> : <span id={id} className={cls}>{t}</span>} </div> </li>
          );
        })}
      </ol>
    </nav>
  );
}
