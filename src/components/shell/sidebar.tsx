"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useState, useSyncExternalStore } from "react";
import type { NavGroup, NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

const subscribe = (cb: () => void) => {
  window.addEventListener("menu-order", cb);
  return () => window.removeEventListener("menu-order", cb);
};
const ORDER_KEY = "menu-order";
/** Orijinalde bu öğeler text-gray-600 ile çizilir */
const MUTED = new Set(["Takvim", "İzinler & Tatil", "Cihazlar", "Araçlar", "İSG Katip", "Rapor İtirazları", "Yol Planlayıcı", "Departmanlar", "Ürün & Hizmetlerim", "Dokümantasyonlar"]);
const isActive = (p: string, href: string) => p === href || (href !== "/dashboard" && p.startsWith(href + "/"));

export function Sidebar({ nav, user, badges, mobileOpen, onClose }: {
  nav: NavGroup[]; user: { name: string; email: string | null }; badges: { reports: number }; mobileOpen: boolean; onClose: () => void;
}) {
  const pathname = usePathname();
  // "Menüyü Düzenle": üst menü öğeleri sürükle-bırak ile sıralanır (tarayıcıda saklanır)
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const orderRaw = useSyncExternalStore(subscribe, () => localStorage.getItem(ORDER_KEY) ?? "[]", () => "[]");
  const order: string[] = JSON.parse(orderRaw);
  const sortItems = (items: NavItem[]) => [...items].sort((a, b) => { const ia = order.indexOf(a.label), ib = order.indexOf(b.label); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  const moveBefore = (items: NavItem[], from: string, to: string) => {
    const labels = sortItems(items).map((i) => i.label).filter((l) => l !== from);
    labels.splice(labels.indexOf(to), 0, from);
    localStorage.setItem(ORDER_KEY, JSON.stringify(labels)); window.dispatchEvent(new Event("menu-order"));
  };
  // açık alt menüler: aktif olan kendiliğinden açılır, kullanıcı ayrıca açıp kapatabilir
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const childActive = (i: NavItem) => !!i.children?.some((c) => isActive(pathname, c.href.split("?")[0]));
  const open = (i: NavItem) => toggled[i.label] ?? childActive(i);

  const CHEV = "M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z";
  const items = nav.flatMap((g) => sortItems(g.items).map((item, idx) => ({ item, group: idx === 0 ? g.label : undefined })));
  const renderItem = (item: NavItem) => {
    const hasKids = !!item.children?.length;
    const active = !hasKids && isActive(pathname, item.href);
    const badge = item.badge ? badges[item.badge] : 0;
    const base = "group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors duration-150";
    const tone = active ? "bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200" : cn(MUTED.has(item.label) ? "text-gray-600" : "text-gray-700", "dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white");
    const wrap = (el: React.ReactNode) => (
      <div key={item.label} draggable={editing} onDragStart={() => setDragging(item.label)} onDragEnd={() => setDragging(null)}
        onDragOver={(e) => editing && dragging && dragging !== item.label && e.preventDefault()}
        onDrop={() => { const g = nav.find((x) => x.items.some((i) => i.label === item.label)); if (dragging && g) moveBefore(g.items, dragging, item.label); }}
        className={cn(editing && "cursor-grab rounded-md border border-dashed border-gray-300", editing && dragging === item.label && "opacity-50")}>{el}</div>
    );
    if (!hasKids) {
      const link = <Link href={item.href} onClick={onClose} className={cn(base, tone)} aria-current={active ? "page" : undefined}><i className="material-icons mr-3 text-[20px]" aria-hidden="true">{item.icon}</i>{item.label}{badge > 0 && <span className="sidebar-badge sidebar-badge--red">{badge}</span>}</Link>;
      return editing ? wrap(link) : <Fragment key={item.label}>{link}</Fragment>;
    }
    return wrap(
      <>
        <button type="button" className={cn("w-full", base, "text-gray-700 hover:bg-gray-100 hover:text-gray-900")} onClick={() => setToggled((t) => ({ ...t, [item.label]: !open(item) }))}>
          <i className="material-icons mr-3 text-[20px]">{item.icon}</i>{item.label}
          {badge > 0 && !open(item) && <span className="sidebar-badge sidebar-badge--red mr-1">{badge}</span>}
          <svg className={cn("ml-auto w-4 h-4 transition-transform duration-200", open(item) && "rotate-90")} fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d={CHEV} clipRule="evenodd" /></svg>
        </button>
        {open(item) && (
          <div className="ml-6 space-y-1">
            {item.children!.map((c) => {
              // orijinal: düzenleme sayfası (/x/{id}/edit) ilk alt menüyü ("Tüm ...") seçili gösterir
              const a = pathname === c.href || (c.href !== item.children![0].href && isActive(pathname, c.href)) || (c.href === item.children![0].href && new RegExp(`^${c.href}/\\d+/edit$`).test(pathname));
              const b = c.badge ? badges[c.badge] : 0;
              return (
                <Link key={c.href + c.label} href={c.href} onClick={onClose} target={c.href === "/offline-report" ? "_blank" : undefined}
                  className={cn(base, a ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900")}>
                  <i className="material-icons mr-2 text-[14px] leading-none">{c.icon}</i>{c.label}{b > 0 && <span className="sidebar-badge sidebar-badge--blue">{b}</span>}
                </Link>
              );
            })}
          </div>
        )}
      </>,
    );
  };

  const panel = (
    <div className="flex flex-col w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center"><Link href="/dashboard"><span className="text-xl font-bold text-gray-900 dark:text-white"><Logo /></span></Link></div>
        <button type="button" onClick={onClose} aria-label="Menüyü kapat" className="lg:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100"><span className="material-icons">close</span></button>
      </div>
      <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
        <nav className={cn("sidebar-nav flex-1 px-4 py-4 space-y-2", editing && "is-editing")}>
          {items.map(({ item, group }) => group
            ? <div key={"g" + item.label} className="space-y-1"><h3 className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{group}</h3>{renderItem(item)}</div>
            : renderItem(item))}
        </nav>
        <div className="p-4 border-t border-gray-200 dark:border-border">
          <button type="button" title="Menü sıralamasını sürükle-bırak ile düzenle" onClick={() => setEditing((e) => !e)} className="sidebar-reorder-toggle w-full mb-3 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-100 rounded transition-colors">
            <span className="material-icons text-[16px]">{editing ? "check" : "drag_indicator"}</span><span>{editing ? "Bitti" : "Menüyü Düzenle"}</span>
          </button>
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center"><svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg></div>
            <div className="flex-1 min-w-0"><p className="text-sm font-medium text-gray-900 truncate dark:text-fg">{user.name}</p><p className="text-xs text-gray-500 truncate">{user.email}</p></div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 flex lg:hidden"><div className="fixed inset-0 bg-gray-600/75" onClick={onClose} /><div className="relative flex flex-col w-64 h-full bg-white shadow-xl">{panel}</div></div>}
      <div className="hidden lg:flex lg:flex-shrink-0">{panel}</div>
    </>
  );
}
