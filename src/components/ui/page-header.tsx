"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { STAFF_NAV, COMPANY_NAV, flatNav } from "@/lib/nav";

const NAV = flatNav([...STAFF_NAV, ...COMPANY_NAV]);
const noop = () => () => {};

/** Sayfa adresinden menü ikonunu bulur (alt sayfalarda en uzun eşleşen) */
const navHit = (path: string) => NAV.filter((i) => path === i.href || path.startsWith(i.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
function iconFor(path: string) {
  if (/\/(create|new)$/.test(path)) return "add_circle";
  if (/\/edit$/.test(path)) return "edit";
  return navHit(path)?.icon ?? "description";
}

/** Üst bardaki konum (breadcrumb) — PageHeader kullanmayan sayfalar için de */
export function Crumbs({ items }: { items?: { label: string; href?: string; muted?: boolean }[] }) {
  const path = usePathname();
  const target = useSyncExternalStore(noop, () => document.getElementById("topbar-crumbs"), () => null);
  const trail = items?.length ? items : [{ label: navHit(path)?.label ?? "" }];
  if (!target) return null;
  const CHEV = "M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z";
  return createPortal(
    <>
      {trail.map((c, i) => (
        <li key={i}><div className="flex items-center">
          <svg aria-hidden="true" className="w-5 h-5 text-gray-500 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d={CHEV} clipRule="evenodd" /></svg>
          {c.href && i < trail.length - 1 ? <Link href={c.href} className={c.muted ? "ml-2 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 hover:text-text-secondary dark:hover:text-gray-200" : "ml-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline"}>{c.label}</Link> : <span className="ml-2 text-sm font-medium text-text-secondary">{c.label}</span>}
        </div></li>
      ))}
    </>, target);
}

/** Orijinal başlık kartı sınıfları (en yaygın kalıp: iş emri / rol / rapor taslağı sayfaları). Sayfa farklıysa `cls` ile ezilir. */
export type HeadCls = { wrap?: string; card?: string; row?: string; left?: string; h1?: string; icon?: string; desc?: string; right?: string };
const HEAD: Required<HeadCls> = {
  wrap: "mb-6",
  card: "bg-surface-0 border border-surface-200 shadow-sm rounded p-6",
  row: "flex flex-col sm:flex-row sm:items-center sm:justify-between",
  left: "mb-4 sm:mb-0",
  h1: "text-h2 font-semibold text-text-primary flex items-center",
  icon: "material-icons mr-2 text-[40px] leading-none",
  desc: "text-text-secondary mt-1",
  right: "",
};

/**
 * Orijinal DÜZLEM sayfa başlığı: kart içinde büyük ikon + başlık + açıklama, sağda işlemler.
 * Konum (breadcrumb) üst bardaki alana taşınır. Alt sayfalarda orijinaldeki gri "Geri Dön" düğmesi eklenir.
 */
export function PageHeader({ title, description, actions, crumbs, icon, back, cls }: {
  title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; crumbs?: { label: string; href?: string; muted?: boolean }[]; icon?: string | false; back?: string | false; cls?: HeadCls;
}) {
  const path = usePathname();
  const parent = back === false ? null : back ?? [...(crumbs ?? [])].reverse().find((c) => c.href && c.href !== path)?.href ?? null;
  const trail = crumbs?.length ? crumbs : [{ label: navHit(path)?.label ?? String(title) }];
  const c = { ...HEAD, ...cls };
  const ikon = icon === false ? null : icon ?? iconFor(path);
  return (
    <>
      <Crumbs items={trail} />
      <div className={c.wrap || undefined}>
        <div className={c.card || undefined}>
          <div className={c.row}>
            <div className={c.left || undefined}>
              <h1 className={c.h1}> {ikon && <i className={c.icon} aria-hidden="true">{ikon}</i>} {title} </h1>
              {description && <p className={c.desc}>{description}</p>}
            </div>
            {(actions || parent) && (
              <div className={c.right || undefined}>
                {actions}
                {parent && <Link href={parent} className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"> <span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
