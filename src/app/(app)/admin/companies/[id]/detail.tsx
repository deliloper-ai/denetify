"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { CompanyDetail, Badge } from "@/lib/company-detail";
import { TR_DISTRICTS } from "@/lib/tr-districts";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { trKatla } from "@/components/ui/aranabilir";
import { fileDelete, fileUpload, quoteDelete, quoteStatus } from "./actions";

/* Orijinal heroicons yolları (companies/show.blade) */
const P = {
  building: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  clock: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
  edit: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  back: "M10 19l-7-7m0 0l7-7m-7 7h18",
  pin1: "M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z",
  pin2: "M15 11a3 3 0 11-6 0 3 3 0 016 0z",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  clip: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01",
  chart: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  folder: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z",
  dots: "M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z",
  eye1: "M15 12a3 3 0 11-6 0 3 3 0 016 0z",
  eye2: "M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z",
  key: "M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z",
  spin: "M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z",
  x: "M6 18L18 6M6 6l12 12",
};
const Svg = ({ d, cls }: { d: string[]; cls: string }) => (
  <svg aria-hidden="true" className={cls} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    {d.map((x) => <path key={x} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={x} />)}
  </svg>
);

type Tab = "info" | "branches" | "contacts" | "quotes" | "workorders" | "reports" | "files";
const TABS: [Tab, string, string[], string | null][] = [
  ["info", "Firma Bilgileri", [P.building], null], ["branches", "Şubeler", [P.pin1, P.pin2], "branchesCount"], ["contacts", "Yetkili", [P.user], "contactsCount"],
  ["quotes", "Teklif", [P.doc], "quotesCount"], ["workorders", "İş Emri", [P.clip], "workordersCount"], ["reports", "Rapor", [P.chart], "reportsCount"], ["files", "Dosya", [P.folder], "filesCount"],
];

const hdrBtn = "inline-flex items-center px-4 py-2 border border-surface-200 rounded-md shadow-sm text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100";
const sel = "px-3 py-1.5 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm";
const searchCls = "w-full pl-10 pr-4 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600 text-sm";
const addBtn = "shrink-0 inline-flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors";
const pgBtn = "px-3 py-1.5 text-sm border border-surface-200 rounded-md bg-surface-0 text-text-secondary hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors";
const thA = "px-4 lg:px-6 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-300 uppercase tracking-wider";
const thB = "px-6 py-3 text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider";
const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-sm font-medium text-text-secondary mb-1";
const menuItem = "flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors text-left";
const qItem = "w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 transition-colors text-left";

const Pill = ({ b }: { b: Badge }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${b.cls}`}><span className="material-icons text-[14px]">{b.icon}</span><span>{b.label}</span></span>
);

/** Orijinal window.duzlemMenuKonumla: menü düğmenin altına (sığmazsa üstüne) sabitlenir */
function RowMenu({ label = "İşlemler", btnCls, icon, w = "w-44", rounded = "rounded-md", td = "text-right whitespace-nowrap text-sm font-medium", children }: {
  label?: string; btnCls: string; icon: React.ReactNode; w?: string; rounded?: string; children: (close: () => void) => React.ReactNode;
  /** orijinalde menü hücrenin içinde olduğundan hücrenin yazı hizası/kaydırma ayarını miras alır */
  td?: string;
}) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => setPos(null);
  useLayoutEffect(() => {
    if (!pos || !menu.current || !btn.current) return;
    const r = btn.current.getBoundingClientRect(), h = menu.current.offsetHeight;
    if (r.bottom + 4 + h > window.innerHeight && r.top - 4 - h > 0 && pos.top !== r.top - 4 - h) setPos({ top: r.top - 4 - h, right: pos.right });
  }, [pos]);
  useEffect(() => {
    if (!pos) return;
    const out = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("click", out); document.addEventListener("keydown", esc); window.addEventListener("scroll", close, true); window.addEventListener("resize", close);
    return () => { document.removeEventListener("click", out); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [pos]);
  return (
    <div className="relative dropdown-container dz-adm-inline-block">
      <button ref={btn} aria-label={label} aria-haspopup="menu" aria-expanded={!!pos} type="button" className={btnCls}
        onClick={() => { if (pos) return close(); const r = btn.current!.getBoundingClientRect(); setPos({ top: r.bottom + 4, right: window.innerWidth - r.right }); }}>
        {icon}
      </button>
      {pos && createPortal(
        <div ref={menu} role="menu" style={{ position: "fixed", top: pos.top, right: pos.right }} className={`dropdown-menu z-[9999] ${w} ${rounded} bg-surface-0 shadow-xl border border-surface-200 ${td}`}>
          <div className="py-1">{children(close)}</div>
        </div>, document.body)}
    </div>
  );
}

/** Orijinal sekme listeleri: arama + sayfa başına kayıt + sayfalama (istemci tarafında) */
function usePaged<T>(rows: T[], text: (r: T) => string, filter?: (r: T) => boolean) {
  const [q, setQ] = useState("");
  const [per, setPer] = useState(25);
  const [page, setPage] = useState(1);
  const list = useMemo(() => {
    const k = trKatla(q.trim());
    return rows.filter((r) => (!filter || filter(r)) && (!k || trKatla(text(r)).includes(k)));
  }, [rows, q, text, filter]);
  const pages = Math.max(1, Math.ceil(list.length / per));
  const cur = Math.min(page, pages);
  const start = list.length ? (cur - 1) * per + 1 : 0, end = Math.min(cur * per, list.length);
  return { q, setQ: (v: string) => { setQ(v); setPage(1); }, per, setPer: (v: number) => { setPer(v); setPage(1); }, page: cur, setPage, pages, total: list.length,
    rows: list.slice((cur - 1) * per, cur * per), info: `${list.length} kayıttan ${start} - ${end} arası gösteriliyor`, start, end };
}

function Toolbar({ id, label, per, setPer, q, setQ, placeholder, extra, action }: {
  id: string; label: string; per: number; setPer: (n: number) => void; q: string; setQ: (s: string) => void; placeholder: string; extra?: React.ReactNode; action: React.ReactNode;
}) {
  return (
    <div className="px-4 md:px-6 py-4 border-b border-surface-200">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <span>Göster:</span>
            <select id={`${id}PerPage`} aria-label={`Sayfa başına ${label}`} value={per} onChange={(e) => setPer(Number(e.target.value))} className={sel}>
              {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <span>kayıt</span>
          </label>
          {extra}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <span aria-hidden="true" className="material-icons absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 dark:text-gray-400 text-base">search</span>
            <input type="search" aria-label={`${label[0]!.toLocaleUpperCase("tr")}${label.slice(1)} ara`} autoComplete="off" placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} className={searchCls} />
          </div>
          {action}
        </div>
      </div>
    </div>
  );
}

function Pager({ id, info, page, pages, setPage }: { id: string; info: string; page: number; pages: number; setPage: (n: number) => void }) {
  return (
    <div className="px-4 md:px-6 py-4 border-t border-surface-200">
      <div className="flex items-center justify-between">
        <div className="text-sm text-text-secondary"><span id={`${id}Info`}>{info}</span></div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={pgBtn}>Önceki</button>
          <span className="text-sm text-text-secondary">Sayfa {page} / {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={pgBtn}>Sonraki</button>
        </div>
      </div>
    </div>
  );
}

/** İş emri / rapor sekmelerinin numaralı sayfalaması (orijinal renderPageNumbers) */
function NumPager({ total, per, page, setPage }: { total: number; per: number; page: number; setPage: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per));
  let s = Math.max(1, page - 2); const e = Math.min(pages, s + 4); if (e - s < 4) s = Math.max(1, e - 4);
  const b = "px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-gray-700 dark:text-gray-200 text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-600";
  return (
    <div className="px-4 sm:px-6 py-4 border-t border-surface-200 bg-gray-50/30 dark:bg-gray-800/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <span className="text-sm text-text-secondary">{total > 0 ? `${total} kayıttan ${(page - 1) * per + 1} - ${Math.min(page * per, total)} arası gösteriliyor` : "0 kayıt"}</span>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={b}>Önceki</button>
        <div className="flex items-center gap-1">
          {pages > 1 && Array.from({ length: e - s + 1 }, (_, i) => s + i).map((p) => (
            <button key={p} type="button" onClick={() => setPage(p)} className={`px-3 py-1.5 text-sm rounded-md border ${p === page ? "bg-blue-600 text-white border-blue-600" : "bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-surface-200 hover:bg-gray-50 dark:hover:bg-gray-600"}`}>{p}</button>
          ))}
        </div>
        <button type="button" disabled={page >= pages || total === 0} onClick={() => setPage(page + 1)} className={b}>Sonraki</button>
      </div>
    </div>
  );
}

const Empty = ({ d, title, text, children }: { d: string[]; title: string; text: string; children?: React.ReactNode }) => (
  <div className="px-6 py-12 text-center">
    <Svg d={d} cls="mx-auto h-12 w-12 text-gray-500 dark:text-gray-400" />
    <h3 className="mt-2 text-sm font-medium text-text-primary">{title}</h3>
    <p className="mt-1 text-sm text-text-muted">{text}</p>
    {children}
  </div>
);
const Empty2 = ({ icon, title, text }: { icon: string; title: string; text: string }) => (
  <div className="px-6 py-12 text-center">
    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-100 dark:bg-gray-700 mb-3"><span aria-hidden="true" className="material-icons text-3xl text-gray-400 dark:text-gray-400">{icon}</span></div>
    <h3 className="text-sm font-medium text-text-primary">{title}</h3>
    <p className="text-xs text-text-muted mt-1">{text}</p>
  </div>
);

const dots = <span aria-hidden="true" className="material-icons text-gray-600 dark:text-gray-300">more_vert</span>;
const dotBtn = "dropdown-toggle inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors";
const CATS: Record<string, string> = { documents: "Döküman", images: "Resim", contracts: "Sözleşme", certificates: "Sertifika", reports: "Rapor", other: "Diğer" };
const fileIcon = (t: string) => ["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(t) ? ["image", "text-green-600 dark:text-green-400"]
  : t === "pdf" ? ["picture_as_pdf", "text-red-600 dark:text-red-400"]
  : ["doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt"].includes(t) ? ["description", "text-blue-600 dark:text-blue-400"] : ["insert_drive_file", "text-gray-600 dark:text-gray-300"];
const initialsOf = (n: string) => n.split(" ").map((x) => x[0] ?? "").join("").toLocaleUpperCase("tr").substring(0, 2);

type Branch = CompanyDetail["branches"][number];
type Ask = { title: string; text: string; ok: string; cancel?: string; run: () => void };

export function CompanyDetailView({ d, initialTab }: { d: CompanyDetail; initialTab: string }) {
  const router = useRouter();
  const c = d.company;
  const [tab, setTab] = useState<Tab>(TABS.some((t) => t[0] === initialTab) ? (initialTab as Tab) : "info");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [branchModal, setBranchModal] = useState<Branch | "new" | null>(null);
  const [fileModal, setFileModal] = useState(false);
  const [quoteFilter, setQuoteFilter] = useState("");
  const [fileCat, setFileCat] = useState("");
  const [woPage, setWoPage] = useState(1);
  const [rpPage, setRpPage] = useState(1);
  // Orijinal companyTabs: etkin sekme adres çubuğunda #sekme olarak tutulur
  useEffect(() => {
    // replaceState(null, …) Next yönlendiricisine de bildirilir; böylece router.refresh() eski #sekmeyi geri yazmaz
    const read = () => { const h = window.location.hash.slice(1); if (TABS.some((t) => t[0] === h)) { setTab(h as Tab); history.replaceState(null, "", `#${h}`); } };
    queueMicrotask(read);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const switchTab = (k: Tab) => { setTab(k); history.replaceState(null, "", `#${k}`); };

  const br = usePaged(d.branches, (b) => [b.name, b.code, b.city, b.district, b.phone, b.email, b.address].join(" "));
  const ct = usePaged(d.contacts, (x) => [x.name, x.email, x.phone].join(" "));
  const qf = useMemo(() => (x: CompanyDetail["quotes"][number]) => !quoteFilter || x.status === quoteFilter, [quoteFilter]);
  const qt = usePaged(d.quotes, (x) => [x.offer_number, x.branch_name, x.company_official?.name].join(" "), qf);
  const ff = useMemo(() => (x: CompanyDetail["files"][number]) => !fileCat || x.category === fileCat, [fileCat]);
  const fl = usePaged(d.files, (x) => [x.name, x.file_name].join(" "), ff);

  const counts: Record<string, number> = { branchesCount: d.branches.length, contactsCount: d.contacts.length, quotesCount: d.quotes.length, workordersCount: d.workorders.length, reportsCount: d.reports.length, filesCount: d.files.length };

  const delBranch = (id: number) => setAsk({ title: "Silinsin mi?", text: "Bu şubeyi silmek istediğinizden emin misiniz?", ok: "Onayla", run: () => sil(id, false) });
  const sil = async (id: number, zorla: boolean) => {
    try {
      const r = await fetch(`/api/branches/${id}${zorla ? "?force=1" : ""}`, { method: "DELETE", headers: { Accept: "application/json" } });
      const j = await r.json();
      if (r.ok && (j.success || j.status === "success")) { toast.success("Şube başarıyla silindi"); router.refresh(); }
      else if (j.requires_confirmation && !zorla) setAsk({ title: "Şubeye bağlı kullanıcı var", text: j.message, ok: "Onayla", run: () => sil(id, true) });
      else toast.error(j.message || "Şube silinirken hata oluştu");
    } catch { toast.error("Şube silinirken hata oluştu"); }
  };
  const QMSG: Record<string, string> = { draft: "Teklif taslağa alındı", sent: "Teklif gönderildi olarak işaretlendi", approved: "Teklif onaylandı! 🎉", rejected: "Teklif reddedildi", expired: "Teklif süresi doldu olarak işaretlendi" };
  const chQuote = async (id: number, s: "draft" | "sent" | "approved" | "rejected" | "expired") => {
    const r = await quoteStatus(id, s).catch(() => null);
    if (r?.success) { toast.success(QMSG[s] ?? "Teklif durumu güncellendi!"); router.refresh(); } else toast.error(r?.message || "Durum güncellenirken bir hata oluştu.");
  };
  const delQuote = (id: number) => setAsk({ title: "Silinsin mi?", text: "Bu teklifi silmek istediğinizden emin misiniz?", ok: "Onayla", run: async () => {
    const r = await quoteDelete(id).catch(() => null);
    if (r?.success) { toast.success("Teklif başarıyla silindi"); router.refresh(); } else toast.error(r?.message || "Teklif silinirken hata oluştu");
  } });
  const delFile = (id: number) => setAsk({ title: "Dosyayı Sil", text: "Bu dosyayı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.", ok: "Sil", cancel: "Vazgeç", run: async () => {
    const r = await fileDelete(id).catch(() => null);
    if (r?.success) { toast.success("Dosya başarıyla silindi"); router.refresh(); } else toast.error("Hata: " + (r?.message || "Silme başarısız"));
  } });
  const download = (f: CompanyDetail["files"][number]) => {
    const a = document.createElement("a"); a.href = `/files/${f.id}`; a.download = f.file_name; document.body.appendChild(a); a.click(); a.remove();
  };

  const woRows = d.workorders.slice((woPage - 1) * 25, woPage * 25);
  const rpRows = d.reports.slice((rpPage - 1) * 25, rpPage * 25);

  return (
    <div className="space-y-6">
      <div>
        <div className="bg-surface-0 shadow rounded-lg p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 mb-4 sm:mb-0">
              <div id="companyLogoContainer" className="w-16 h-16 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center shadow-lg overflow-hidden flex-shrink-0">
                <Svg d={[P.building]} cls="w-8 h-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-text-primary" id="companyName">{c.name}</h1>
                <p className="mt-1 text-sm text-text-muted">Firma detayları ve şube yönetimi</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/companies/${c.id}/audit`} className={hdrBtn}><Svg d={[P.clock]} cls="w-4 h-4 mr-2" /> İşlem Geçmişi</Link>
              <Link href={`/admin/companies/${c.id}/edit`} className={hdrBtn}><Svg d={[P.edit]} cls="w-4 h-4 mr-2" /> Düzenle</Link>
              <Link href="/admin/companies" className={hdrBtn}><Svg d={[P.back]} cls="w-4 h-4 mr-2" /> Geri Dön</Link>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="bg-surface-0 shadow rounded-lg">
          <div className="border-b border-surface-200">
            <nav className="flex -mb-px overflow-x-auto scrollbar-hide" role="tablist" aria-label="Firma sekmeleri">
              {TABS.map(([k, label, icon, cnt]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => switchTab(k)}
                  className={`flex-shrink-0 py-4 px-4 text-center border-b-2 font-medium text-sm whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600 ${tab === k ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-text-muted hover:text-text-primary hover:border-gray-300 dark:hover:border-gray-600"}`}>
                  <Svg d={icon} cls="w-5 h-5 inline-block mr-2" /> {label}
                  {cnt && <>{" "}<span id={cnt} className="ml-2 px-2 py-0.5 text-xs font-semibold rounded-full bg-surface-100 text-text-secondary">{counts[cnt]}</span></>}
                </button>
              ))}
            </nav>
          </div>
          <div className="p-4 sm:p-6">
            {tab === "info" && (
              <div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-text-primary border-b pb-2">Genel Bilgiler</h3>
                    {([["Firma Adı", c.name], ["Ticari Ünvan", c.trade_name], ["Vergi Dairesi", c.tax_office], ["Vergi Numarası", c.tax_number]] as const).map(([l, v]) => (
                      <div key={l}><label className="block text-sm font-medium text-text-muted">{l}</label><p className="mt-1 text-sm text-text-primary">{v || "-"}</p></div>
                    ))}
                    <div>
                      <label className="block text-sm font-medium text-text-muted">Durum</label>
                      <p className="mt-1">
                        <span id="statusBadge" className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${c.is_active ? "bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100" : "bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100"}`}>{c.is_active ? "Aktif" : "Pasif"}</span>
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-text-primary border-b pb-2">İletişim Bilgileri</h3>
                    {([["Firma E-postası", c.email], ["Firma Telefonu", c.phone], ["Adres", c.address], ["Website", c.website]] as const).map(([l, v]) => (
                      <div key={l}><label className="block text-sm font-medium text-text-muted">{l}</label><p className="mt-1 text-sm text-text-primary">{v || "-"}</p></div>
                    ))}
                  </div>
                </div>
                <div className="mt-6">
                  <h3 className="text-lg font-semibold text-text-primary border-b pb-2 mb-4">Firma Kullanıcıları</h3>
                  <div id="usersContainer" className="space-y-2">
                    {d.contacts.length === 0 && <p className="text-sm text-text-muted">Bu firmaya bağlı kullanıcı bulunmuyor.</p>}
                    {d.contacts.map((u) => (
                      <div key={u.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <div className="flex items-center flex-1 min-w-0">
                          <div className="flex-shrink-0"><div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center font-semibold text-sm">{initialsOf(u.name)}</div></div>
                          <div className="ml-4 flex-1 min-w-0">
                            <div className="text-sm font-medium text-text-primary truncate">{u.name}</div>
                            <div className="text-sm text-text-muted truncate">{u.email || "-"}</div>
                          </div>
                          <span className={`ml-2 px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${u.is_active ? "bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100" : "bg-red-100 text-red-800 dark:bg-red-800 dark:text-red-100"}`}>{u.is_active ? "Aktif" : "Pasif"}</span>
                        </div>
                        <div className="relative ml-3">
                          <RowMenu td="text-left" w="w-48" rounded="rounded-md ring-1 ring-black ring-opacity-5 !border-0 !shadow-lg" btnCls="inline-flex items-center justify-center w-8 h-8 text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors dropdown-toggle"
                            icon={<svg aria-hidden="true" className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d={P.dots} /></svg>}>
                            {() => ([
                              [`/admin/companies-users/${u.id}`, "Görüntüle", [P.eye1, P.eye2], "text-blue-600 dark:text-blue-400"],
                              [`/admin/companies-users/${u.id}/edit`, "Düzenle", [P.edit], "text-yellow-600 dark:text-yellow-400"],
                              [`/admin/companies-users/${u.id}/permissions`, "İzinler", [P.key], "text-purple-600 dark:text-purple-400"],
                            ] as const).map(([h, l, ic, cl]) => (
                              <Link key={h} href={h} className="flex items-center px-4 py-2 text-sm text-text-secondary hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"><Svg d={[...ic]} cls={`w-4 h-4 mr-3 ${cl}`} /> {l}</Link>
                            ))}
                          </RowMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "branches" && (<div>
              <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
                <Toolbar id="branches" label="şube" per={br.per} setPer={br.setPer} q={br.q} setQ={br.setQ} placeholder="Şube ara..."
                  action={<button type="button" onClick={() => setBranchModal("new")} className={addBtn}><span aria-hidden="true" className="material-icons text-base mr-2">add</span> Yeni Şube</button>} />
                <div className="overflow-x-auto dz-adm-ovy-visible">
                  <table className="min-w-full divide-y divide-surface-200">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>
                        <th scope="col" className={`${thA} text-left`}>Şube</th>
                        <th scope="col" className={`${thA} text-left hidden lg:table-cell`}>SGK Sicil</th>
                        <th scope="col" className={`${thA} text-left hidden md:table-cell`}>İletişim</th>
                        <th scope="col" className={`${thA} text-left hidden xl:table-cell`}>Konum</th>
                        <th scope="col" className={`${thA} text-center`}>Durum</th>
                        <th scope="col" className={`${thA} text-right`}>İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-surface-200 dz-adm-pos-rel">
                      {br.rows.map((b) => {
                        const loc = [b.district, b.city].filter(Boolean).join(" / ") || "-";
                        return (
                          <tr key={b.id} className="hover:bg-blue-50/40 dark:hover:bg-gray-700/40 transition-colors dz-adm-pos-rel">
                            <td className="px-4 lg:px-6 py-3">
                              <div className="flex items-start gap-3">
                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${b.is_headquarters ? "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400" : "bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"}`}>
                                  <span aria-hidden="true" className="material-icons text-[20px]">{b.is_headquarters ? "apartment" : "store"}</span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-semibold text-text-primary">{b.name || "-"}</span>
                                    {b.is_headquarters
                                      ? <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">MERKEZ</span>
                                      : <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">ALT ŞUBE</span>}
                                  </div>
                                  {b.code && <div className="text-[11px] text-text-muted font-mono mt-0.5">Kod: {b.code}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 lg:px-6 py-3 hidden lg:table-cell">
                              {b.sgk_registration_no ? <span className="font-mono text-[12px] text-text-secondary">{b.sgk_registration_no}</span> : <span className="text-gray-500 dark:text-gray-400">-</span>}
                            </td>
                            <td className="px-4 lg:px-6 py-3 hidden md:table-cell">
                              <div className="space-y-0.5 text-[12px]">
                                {b.phone && <div className="flex items-center gap-1 text-text-secondary"><span aria-hidden="true" className="material-icons text-[13px] text-gray-500 dark:text-gray-400">phone</span>{b.phone}</div>}
                                {b.email && <div className="flex items-center gap-1 text-text-secondary"><span aria-hidden="true" className="material-icons text-[13px] text-gray-500 dark:text-gray-400">email</span><span className="truncate max-w-[180px]" title={b.email}>{b.email}</span></div>}
                                {!b.phone && !b.email && <span className="text-gray-500 dark:text-gray-400">-</span>}
                              </div>
                            </td>
                            <td className="px-4 lg:px-6 py-3 hidden xl:table-cell">
                              <div className="text-[12px] text-text-secondary">{loc}</div>
                              {b.address && <div className="text-[10px] text-text-muted truncate max-w-[200px]" title={b.address}>{b.address}</div>}
                            </td>
                            <td className="px-4 lg:px-6 py-3 text-center">
                              {b.is_active
                                ? <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"><span className="w-1.5 h-1.5 rounded-full bg-green-500" />Aktif</span>
                                : <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />Pasif</span>}
                            </td>
                            <td className="px-4 lg:px-6 py-3 text-right">
                              <RowMenu td="text-right" rounded="rounded-lg" btnCls="dropdown-toggle inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-text-muted transition-colors" icon={<span aria-hidden="true" className="material-icons text-[20px]">more_vert</span>}>
                                {(close) => (<>
                                  <button type="button" onClick={() => { close(); setBranchModal(b); }} className={menuItem}><span aria-hidden="true" className="material-icons text-base text-amber-600 dark:text-amber-400">edit</span>Düzenle</button>
                                  <div className="border-t border-gray-100 dark:border-gray-700 my-0.5" />
                                  <button type="button" onClick={() => { close(); delBranch(b.id); }} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-left"><span aria-hidden="true" className="material-icons text-base">delete</span>Sil</button>
                                </>)}
                              </RowMenu>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {br.total === 0 && <Empty d={[P.pin1, P.pin2]} title="Şube bulunamadı" text="Henüz şube eklenmemiş veya arama kriterlerinize uygun şube bulunamadı." />}
                <Pager id="branches" info={br.info} page={br.page} pages={br.pages} setPage={br.setPage} />
              </div>
            </div>)}

            {tab === "contacts" && (<div>
              <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
                <Toolbar id="contacts" label="yetkili" per={ct.per} setPer={ct.setPer} q={ct.q} setQ={ct.setQ} placeholder="Yetkili ara..."
                  action={<Link href={`/admin/companies-users/create?company_id=${c.id}`} className={addBtn}><span aria-hidden="true" className="material-icons text-base mr-2">add</span> Yeni Yetkili</Link>} />
                <div className="overflow-x-auto dz-adm-ovy-visible">
                  <table className="min-w-full divide-y divide-surface-200">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>{["Yetkili", "E-posta", "Telefon", "Rol", "Durum"].map((h) => <th key={h} scope="col" className={`${thB} text-left`}>{h}</th>)}<th scope="col" className={`${thB} text-right`}>İşlemler</th></tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-surface-200 dz-adm-pos-rel">
                      {ct.rows.map((u) => (
                        <tr key={u.id} className="hover:bg-surface-100/50 transition-colors dz-adm-pos-rel">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center font-semibold text-sm shadow-sm">{initialsOf(u.name)}</div>
                              <div className="ml-3"><div className="text-sm font-medium text-text-primary">{u.name}</div></div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{u.email || "-"}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{u.phone || "-"}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {u.role ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">{u.role}</span> : <span className="text-xs text-text-muted">Rol Yok</span>}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {u.is_active ? <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Aktif</span> : <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">Pasif</span>}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <RowMenu btnCls={dotBtn} icon={dots}>
                              {() => ([
                                [`/admin/companies-users/${u.id}`, "Görüntüle", "visibility", "text-blue-600 dark:text-blue-400", "hover:bg-blue-50"],
                                [`/admin/companies-users/${u.id}/edit`, "Düzenle", "edit", "text-indigo-600 dark:text-indigo-400", "hover:bg-blue-50"],
                                [`/admin/companies-users/${u.id}/permissions`, "Yetkiler", "vpn_key", "text-purple-600 dark:text-purple-400", "hover:bg-purple-50"],
                              ] as const).map(([h, l, ic, cl, hv]) => (
                                <Link key={h} href={h} className={`flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 ${hv} dark:hover:bg-gray-700 transition-colors`}><span aria-hidden="true" className={`material-icons text-base ${cl}`}>{ic}</span><span>{l}</span></Link>
                              ))}
                            </RowMenu>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {ct.total === 0 && <Empty d={[P.user]} title="Yetkili bulunamadı" text="Henüz yetkili eklenmemiş veya arama kriterlerinize uygun yetkili bulunamadı." />}
                <Pager id="contacts" info={ct.info} page={ct.page} pages={ct.pages} setPage={ct.setPage} />
              </div>
            </div>)}

            {tab === "quotes" && (<div>
              <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
                <Toolbar id="quotes" label="teklif" per={qt.per} setPer={qt.setPer} q={qt.q} setQ={qt.setQ} placeholder="Teklif ara..."
                  extra={
                    <select id="quotesStatusFilter" aria-label="Teklif durumuna göre süz" value={quoteFilter} onChange={(e) => { setQuoteFilter(e.target.value); qt.setPage(1); }} className={sel}>
                      <option value="">Tüm Durumlar</option><option value="draft">Taslak</option><option value="sent">Gönderildi</option><option value="approved">Onaylandı</option><option value="rejected">Reddedildi</option><option value="expired">Süresi Doldu</option>
                    </select>}
                  action={<Link href={`/admin/offers/create?company_id=${c.id}`} className={addBtn}><span aria-hidden="true" className="material-icons text-base mr-2">add</span> Yeni Teklif</Link>} />
                <div className="overflow-x-auto dz-adm-ovy-visible">
                  <table className="min-w-full divide-y divide-surface-200">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>{["Teklif No", "Şube", "Yetkili", "Tarih", "Tutar", "Durum"].map((h) => <th key={h} scope="col" className={`${thB} text-left`}>{h}</th>)}<th scope="col" className={`${thB} text-right`}>İşlemler</th></tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-surface-200 dz-adm-pos-rel">
                      {qt.rows.map((x) => (
                        <tr key={x.id} className="hover:bg-surface-100/50 transition-colors dz-adm-pos-rel">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <span aria-hidden="true" className="material-icons text-blue-600 dark:text-blue-400 mr-2 text-[20px]">description</span>
                              <div>
                                <div className="text-sm font-medium text-text-primary">{x.offer_number}</div>
                                {x.branch_name !== "-" && <div className="text-xs text-text-muted">{x.branch_name}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{x.branch_name || "-"}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {x.company_official ? <Link href={`/admin/companies-users/${x.company_official.id}`} className="text-sm text-blue-600 dark:text-blue-400 hover:underline">{x.company_official.name}</Link> : <div className="text-sm text-text-secondary">-</div>}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-text-primary">{x.offer_date}</div><div className="text-xs text-text-muted">{x.created_at}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm font-bold text-blue-600 dark:text-blue-400">{x.total}</div></td>
                          <td className="px-6 py-4 whitespace-nowrap"><Pill b={x.badge} /></td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <RowMenu btnCls={dotBtn} icon={dots}>
                              {(close) => (<>
                                <Link href={`/admin/offers/${x.id}`} className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"><span aria-hidden="true" className="material-icons text-base text-blue-600 dark:text-blue-400">visibility</span><span>Görüntüle</span></Link>
                                <Link href={`/admin/offers/${x.id}/edit`} className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"><span aria-hidden="true" className="material-icons text-base text-green-600 dark:text-green-400">edit</span><span>Düzenle</span></Link>
                                <Link href={`/admin/offers/${x.id}/duplicate`} className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-orange-50 dark:hover:bg-gray-700 transition-colors"><span aria-hidden="true" className="material-icons text-base text-orange-600 dark:text-orange-400">content_copy</span><span>Kopyala</span></Link>
                                <div className="border-t border-surface-200 my-0.5" />
                                <div className="px-3 py-1 text-xs font-semibold text-text-muted uppercase">Durum Değiştir</div>
                                {x.status !== "draft" && <button type="button" onClick={() => { close(); chQuote(x.id, "draft"); }} className={`${qItem} hover:bg-surface-100`}><span aria-hidden="true" className="material-icons text-base text-gray-600 dark:text-gray-300">edit_note</span><span>Taslak Yap</span></button>}
                                {x.status !== "sent" && <button type="button" onClick={() => { close(); chQuote(x.id, "sent"); }} className={`${qItem} hover:bg-blue-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-blue-600 dark:text-blue-400">email</span><span>Mail Gönder</span></button>}
                                {x.status !== "approved" && <button type="button" onClick={() => { close(); chQuote(x.id, "approved"); }} className={`${qItem} hover:bg-green-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-green-600 dark:text-green-400">check_circle</span><span>Onayla</span></button>}
                                {x.status !== "rejected" && <button type="button" onClick={() => { close(); chQuote(x.id, "rejected"); }} className={`${qItem} hover:bg-red-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-red-600 dark:text-red-400">cancel</span><span>Reddet</span></button>}
                                {x.status !== "expired" && <button type="button" onClick={() => { close(); chQuote(x.id, "expired"); }} className={`${qItem} hover:bg-orange-50 dark:hover:bg-gray-700`}><span aria-hidden="true" className="material-icons text-base text-orange-600 dark:text-orange-400">schedule</span><span>Süresi Doldu İşaretle</span></button>}
                                <div className="border-t border-surface-200 my-0.5" />
                                <button type="button" onClick={() => { close(); delQuote(x.id); }} className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left"><span aria-hidden="true" className="material-icons text-base">delete</span><span>Sil</span></button>
                              </>)}
                            </RowMenu>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {qt.total === 0 && <Empty d={[P.doc]} title="Teklif bulunamadı" text="Henüz teklif eklenmemiş veya arama kriterlerinize uygun teklif bulunamadı." />}
                <Pager id="quotes" info={qt.info} page={qt.page} pages={qt.pages} setPage={qt.setPage} />
              </div>
            </div>)}

            {tab === "workorders" && (<div>
              <div className="bg-surface-0 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-surface-200 text-[13px]">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th scope="col" className={`${thA} text-left`}>İş Emri No</th>
                        <th scope="col" className={`${thA} text-left hidden md:table-cell`}>Şube</th>
                        <th scope="col" className={`${thA} text-center`}>Tarih</th>
                        <th scope="col" className={`${thA} text-center`}>Durum</th>
                        <th scope="col" className={`${thA} text-center hidden lg:table-cell`}>Rapor</th>
                        <th scope="col" className={`${thA} text-right`}>İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-gray-100 dark:divide-gray-700/60">
                      {woRows.map((w) => (
                        <tr key={w.id} className="hover:bg-surface-100/50 transition-colors">
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span aria-hidden="true" className="material-icons text-blue-600 dark:text-blue-400 text-[18px]">assignment</span>
                              <Link href={`/admin/work-orders/${w.id}`} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">{w.work_order_number || "-"}</Link>
                            </div>
                          </td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap hidden md:table-cell"><div className="text-sm text-text-primary">{w.branch_name || "-"}</div></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-center"><div className="text-sm text-text-primary">{w.work_order_date || "-"}</div></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-center"><Pill b={w.badge} /></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-center hidden lg:table-cell">
                            {w.reports_count > 0 ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200">{w.reports_count} rapor</span> : <span className="text-xs text-gray-400 dark:text-gray-400">-</span>}
                          </td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-right text-sm font-medium">
                            <Link href={`/admin/work-orders/${w.id}`} className="inline-flex items-center justify-center w-8 h-8 rounded-full text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700" title="Görüntüle"><span aria-hidden="true" className="material-icons text-[18px]">visibility</span></Link>{" "}
                            <Link href={`/admin/work-orders/${w.id}/edit`} className="inline-flex items-center justify-center w-8 h-8 rounded-full text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-gray-700" title="Düzenle"><span aria-hidden="true" className="material-icons text-[18px]">edit</span></Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {d.workorders.length === 0 && <Empty2 icon="assignment" title="İş emri bulunamadı" text="Bu firmaya bağlı henüz iş emri yok." />}
                <NumPager total={d.workorders.length} per={25} page={woPage} setPage={setWoPage} />
              </div>
            </div>)}

            {tab === "reports" && (<div>
              <div className="bg-surface-0 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-surface-200 text-[13px]">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        <th scope="col" className={`${thA} text-left`}>Rapor No</th>
                        <th scope="col" className={`${thA} text-left hidden md:table-cell`}>Ürün/Hizmet</th>
                        <th scope="col" className={`${thA} text-left hidden lg:table-cell`}>İş Emri</th>
                        <th scope="col" className={`${thA} text-center`}>Onay</th>
                        <th scope="col" className={`${thA} text-center hidden xl:table-cell`}>Sonuç</th>
                        <th scope="col" className={`${thA} text-right`}>İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-gray-100 dark:divide-gray-700/60">
                      {rpRows.map((r) => (
                        <tr key={r.id} className="hover:bg-surface-100/50 transition-colors">
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span aria-hidden="true" className="material-icons text-purple-600 dark:text-purple-400 text-[18px]">description</span>
                              <Link href={`/admin/reports/${r.id}`} className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">{r.report_number || "-"}</Link>
                            </div>
                          </td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap hidden md:table-cell"><div className="text-sm text-text-primary">{r.product_name}</div></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap hidden lg:table-cell"><Link href={`/admin/work-orders/${r.work_order.id}`} className="text-sm text-blue-600 dark:text-blue-400 hover:underline">{r.work_order.work_order_number || "-"}</Link></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-center"><Pill b={r.approval} /></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-center hidden xl:table-cell"><Pill b={r.result} /></td>
                          <td className="px-4 lg:px-6 py-3 whitespace-nowrap text-right text-sm font-medium">
                            <Link href={`/admin/reports/${r.id}`} className="inline-flex items-center justify-center w-8 h-8 rounded-full text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700" title="Görüntüle"><span aria-hidden="true" className="material-icons text-[18px]">visibility</span></Link>{" "}
                            {r.has_pdf && <a href={`/admin/reports/${r.id}/download-pdf`} className="inline-flex items-center justify-center w-8 h-8 rounded-full text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-gray-700" title="PDF İndir"><span aria-hidden="true" className="material-icons text-[18px]">picture_as_pdf</span></a>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {d.reports.length === 0 && <Empty2 icon="description" title="Rapor bulunamadı" text="Bu firmaya bağlı henüz rapor yok." />}
                <NumPager total={d.reports.length} per={25} page={rpPage} setPage={setRpPage} />
              </div>
            </div>)}

            {tab === "files" && (<div>
              <div className="bg-surface-0 shadow rounded-lg dz-adm-ov-visible">
                <Toolbar id="files" label="dosya" per={fl.per} setPer={fl.setPer} q={fl.q} setQ={fl.setQ} placeholder="Dosya ara..."
                  extra={
                    <select id="filesCategoryFilter" aria-label="Dosya kategorisine göre süz" value={fileCat} onChange={(e) => { setFileCat(e.target.value); fl.setPage(1); }} className={sel}>
                      <option value="">Tüm Kategoriler</option>
                      {Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>}
                  action={<button type="button" onClick={() => setFileModal(true)} className={addBtn}><span aria-hidden="true" className="material-icons text-base mr-2">upload</span> Dosya Yükle</button>} />
                <div className="overflow-x-auto dz-adm-ovy-visible">
                  <table className="min-w-full divide-y divide-surface-200">
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>{["Dosya", "Kategori", "Boyut", "Yükleyen", "Tarih"].map((h) => <th key={h} scope="col" className={`${thB} text-left`}>{h}</th>)}<th scope="col" className={`${thB} text-right`}>İşlemler</th></tr>
                    </thead>
                    <tbody className="bg-surface-0 divide-y divide-surface-200 dz-adm-pos-rel">
                      {fl.rows.map((f) => {
                        const [ic, col] = fileIcon(f.file_type);
                        return (
                          <tr key={f.id} className="hover:bg-surface-100">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <span aria-hidden="true" className={`material-icons ${col} text-2xl mr-3`}>{ic}</span>
                                <div><div className="text-sm font-medium text-text-primary">{f.name}</div><div className="text-sm text-text-muted">{f.file_name}</div></div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-text-primary">{CATS[f.category] ?? f.category ?? "-"}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-text-primary">{f.formatted_size}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-text-primary">{f.user ?? "-"}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-text-primary">{new Date(f.created_at).toLocaleDateString("tr-TR")}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <RowMenu btnCls={dotBtn} icon={dots}>
                                {(close) => (<>
                                  <a href={`/files/${f.id}?inline=1`} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"><span aria-hidden="true" className="material-icons text-base text-blue-600 dark:text-blue-400">visibility</span> Görüntüle</a>
                                  <button type="button" onClick={() => { close(); download(f); }} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors text-left"><span aria-hidden="true" className="material-icons text-base text-green-600 dark:text-green-400">download</span> İndir</button>
                                  <button type="button" onClick={() => { close(); delFile(f.id); }} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left"><span aria-hidden="true" className="material-icons text-base text-red-600 dark:text-red-400">delete</span> Sil</button>
                                </>)}
                              </RowMenu>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {fl.total === 0 ? (
                  <Empty d={[P.folder]} title="Dosya yok" text="Bu firmaya ait henüz dosya yüklenmemiş.">
                    <div className="mt-6">
                      <button type="button" onClick={() => setFileModal(true)} className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-brand-600 hover:bg-brand-700"><span aria-hidden="true" className="material-icons text-base mr-2">upload</span> İlk dosyayı yükle</button>
                    </div>
                  </Empty>
                ) : (
                  <div className="px-6 py-4 border-t border-surface-200">
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-text-secondary"><span>{fl.start}-{fl.end} / {fl.total} kayıt</span></div>
                      <div className="flex items-center space-x-2">
                        <button type="button" disabled={fl.page <= 1} onClick={() => fl.setPage(fl.page - 1)} className="px-3 py-1 text-sm bg-surface-0 border border-surface-200 rounded-md text-text-muted hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed">Önceki</button>
                        <span className="px-3 py-1 text-sm text-text-secondary">Sayfa {fl.page} / {fl.pages}</span>
                        <button type="button" disabled={fl.page >= fl.pages} onClick={() => fl.setPage(fl.page + 1)} className="px-3 py-1 text-sm bg-surface-0 border border-surface-200 rounded-md text-text-muted hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed">Sonraki</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>)}
          </div>
        </div>
      </div>

      {branchModal && <BranchModal companyId={c.id} branch={branchModal === "new" ? null : branchModal} onClose={() => setBranchModal(null)} onSaved={() => { setBranchModal(null); router.refresh(); }} />}
      {fileModal && <FileModal companyId={c.id} onClose={() => setFileModal(false)} onSaved={() => { setFileModal(false); router.refresh(); }} />}
      <AlertDialog open={!!ask} tone="danger" title={ask?.title ?? ""} text={ask?.text} ok={ask?.ok ?? "Onayla"} cancel={ask?.cancel ?? "İptal"}
        onOk={() => { const a = ask!; setAsk(null); a.run(); }} onCancel={() => setAsk(null)} />
    </div>
  );
}

/** Orijinal #branchModal — yeni/düzenle (POST/PUT /api/branches) */
function BranchModal({ companyId, branch, onClose, onSaved }: { companyId: number; branch: Branch | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: branch?.name ?? "", code: branch?.code ?? "", sgk: branch?.sgk_registration_no ?? "", phone: branch?.phone ?? "", email: branch?.email ?? "",
    city: branch?.city ?? "", district: branch?.district ?? "", postal: branch?.postal_code ?? "", address: branch?.address ?? "", active: branch ? branch.is_active : true,
  });
  const [geo, setGeo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const districts = f.city ? TR_DISTRICTS[f.city] ?? [] : [];

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", esc); };
  }, [onClose]);

  // Orijinal geocodeBranchLocation: il + ilçe seçilince Nominatim'den koordinat
  const geocode = async (city: string, district: string) => {
    if (!city || !district) { setGeo(null); return; }
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(`${district} ${city}`)}`);
      const j = await r.json();
      setGeo(j?.length ? `${parseFloat(j[0].lat).toFixed(8)}, ${parseFloat(j[0].lon).toFixed(8)}` : null);
    } catch { /* konum bulunamadı */ }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const [lat, lon] = geo ? geo.split(", ").map(Number) : [null, null];
    const body = { company_id: companyId, name: f.name.trim(), code: f.code.trim() || null, sgk_registration_no: f.sgk.trim() || null, phone: f.phone.trim() || null, email: f.email.trim() || null,
      address: f.address.trim() || null, city: f.city || null, district: f.district || null, postal_code: f.postal.trim() || null, latitude: lat, longitude: lon, is_active: f.active ? 1 : 0 };
    try {
      const r = await fetch(branch ? `/api/branches/${branch.id}` : "/api/branches", { method: branch ? "PUT" : "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.status === "success") { toast.success(branch ? "Şube başarıyla güncellendi" : "Şube başarıyla oluşturuldu"); onSaved(); }
      else toast.error(j.message || "Şube kaydedilirken hata oluştu");
    } catch { toast.error("Şube kaydedilirken hata oluştu"); } finally { setBusy(false); }
  };

  return createPortal(
    <div id="branchModal" className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="branchModalTitle">
      <div className="flex items-start justify-center min-h-screen p-4 pt-16 pb-10">
        <div className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative w-full max-w-3xl bg-surface-0 rounded-xl shadow-2xl border border-gray-200/70 dark:border-gray-700">
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-200">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center shrink-0"><span aria-hidden="true" className="material-icons text-blue-600 dark:text-blue-400">store</span></div>
              <div className="min-w-0">
                <h3 id="branchModalTitle" className="text-lg font-semibold text-text-primary">{branch ? "Şube Düzenle" : "Yeni Şube"}</h3>
                <p className="text-xs text-text-muted mt-0.5">Firmanıza yeni bir şube ekleyin</p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700" aria-label="Kapat"><Svg d={[P.x]} cls="h-5 w-5" /></button>
          </div>
          <form id="branchForm" onSubmit={submit} className="px-6 py-5 space-y-6 max-h-[70vh] overflow-y-auto">
            {/* orijinalde ilk çocuk gizli #branchId olduğundan (Tailwind v3 space-y) ilk bölüm de üst boşluk alır */}
            <section className="mt-6">
              <h4 className="text-sm font-semibold text-text-primary mb-3 pb-2 border-b border-surface-200 flex items-center gap-2"><span aria-hidden="true" className="material-icons text-base text-blue-600 dark:text-blue-400">info</span> Genel Bilgiler</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <label htmlFor="branch_name" className={lbl}>Şube Adı <span aria-hidden="true" className="text-red-500 dark:text-red-400">*</span></label>
                  <input type="text" id="branch_name" autoFocus required maxLength={255} autoComplete="off" value={f.name} onChange={(e) => set("name", e.target.value)} className={inp} placeholder="Örn: İstanbul Şubesi, Merkez" />
                </div>
                <div>
                  <label htmlFor="branch_code" className={lbl}>Şube Kodu</label>
                  <input type="text" id="branch_code" maxLength={50} autoComplete="off" value={f.code} onChange={(e) => set("code", e.target.value)} className={`${inp} font-mono`} placeholder="IST001" />
                </div>
                <div>
                  <label htmlFor="branch_sgk_registration_no" className={lbl}>SGK Sicil No</label>
                  <input type="text" id="branch_sgk_registration_no" maxLength={50} autoComplete="off" value={f.sgk} onChange={(e) => set("sgk", e.target.value)} className={inp} placeholder="Şubeye ait SGK sicil no" />
                  <p className="text-[11px] text-text-muted mt-1">Bu şube ayrı bir SGK işyeri olarak kayıtlıysa.</p>
                </div>
                <div>
                  <label htmlFor="branch_phone" className={lbl}>Telefon</label>
                  <input inputMode="tel" type="tel" id="branch_phone" maxLength={20} autoComplete="off" value={f.phone} onChange={(e) => set("phone", e.target.value)} className={inp} placeholder="0212 123 45 67" />
                </div>
                <div>
                  <label htmlFor="branch_email" className={lbl}>E-posta</label>
                  <input autoCapitalize="none" spellCheck={false} type="email" id="branch_email" maxLength={255} autoComplete="off" value={f.email} onChange={(e) => set("email", e.target.value)} className={inp} placeholder="sube@firma.com" />
                </div>
              </div>
            </section>
            <section>
              <h4 className="text-sm font-semibold text-text-primary mb-3 pb-2 border-b border-surface-200 flex items-center gap-2"><span aria-hidden="true" className="material-icons text-base text-blue-600 dark:text-blue-400">place</span> Konum</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="branch_city" className={lbl}>İl</label>
                  <select id="branch_city" value={f.city} onChange={(e) => { const v = e.target.value; setF((p) => ({ ...p, city: v, district: "" })); setGeo(null); }} className={inp}>
                    <option value="">Seçiniz</option>
                    {f.city && !TR_DISTRICTS[f.city] && <option value={f.city}>{f.city}</option>}
                    {Object.keys(TR_DISTRICTS).map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="branch_district" className={lbl}>İlçe</label>
                  <select id="branch_district" value={f.district} disabled={!f.city} onChange={(e) => { set("district", e.target.value); geocode(f.city, e.target.value); }} className={`${inp} disabled:opacity-50 disabled:cursor-not-allowed`}>
                    <option value="">{f.city ? "Seçiniz" : "Önce il seçiniz"}</option>
                    {f.district && !districts.includes(f.district) && <option value={f.district}>{f.district}</option>}
                    {districts.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="branch_postal_code" className={lbl}>Posta Kodu</label>
                  <input type="text" id="branch_postal_code" maxLength={10} autoComplete="off" value={f.postal} onChange={(e) => set("postal", e.target.value)} className={inp} placeholder="34000" />
                </div>
                <div className="md:col-span-3">
                  <label htmlFor="branch_address" className={lbl}>Adres</label>
                  <textarea id="branch_address" rows={2} maxLength={500} autoComplete="off" value={f.address} onChange={(e) => set("address", e.target.value)} className={inp} placeholder="Detaylı adres (sokak, bina no, vb.)" />
                </div>
                <div className="md:col-span-3">
                  {geo && (
                    <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-md px-3 py-2">
                      <span aria-hidden="true" className="material-icons text-[16px]">my_location</span>
                      <span>Konum tespit edildi: <strong>{geo}</strong></span>
                    </div>
                  )}
                </div>
              </div>
            </section>
            <section>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" id="branch_is_active" checked={f.active} onChange={(e) => set("active", e.target.checked)} className="rounded border-surface-200 text-blue-600 dark:text-blue-400 shadow-sm focus:border-blue-500 focus:ring-blue-500" />
                <span className="text-sm font-medium text-text-secondary">Şube aktif olarak işaretlensin</span>
              </label>
            </section>
          </form>
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-surface-200 bg-gray-50/50 dark:bg-gray-800/40 rounded-b-xl">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-text-secondary bg-surface-0 border border-surface-200 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors">İptal</button>
            <button type="submit" form="branchForm" disabled={busy} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-md transition-colors">
              <span aria-hidden="true" className="material-icons text-[18px]">save</span><span>{branch ? "Değişiklikleri Kaydet" : "Şubeyi Oluştur"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>, document.body);
}

/** Orijinal #fileUploadModal (POST /api/files) */
function FileModal({ companyId, onClose, onSaved }: { companyId: number; onClose: () => void; onSaved: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [cat, setCat] = useState("documents");
  const [pub, setPub] = useState(false);
  const [err, setErr] = useState<{ file?: string; name?: string }>({});
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) { toast.warning("Dosya boyutu 50MB'dan küçük olmalıdır.", { description: "Uyarı" }); if (input.current) input.current.value = ""; return; }
    setFile(f); setErr((e) => ({ ...e, file: undefined }));
    if (!name) setName(f.name.replace(/\.[^/.]+$/, ""));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // orijinal genel zorunlu alan denetimi (required) sayfa betiğinden önce çalışır: yalnız alan altı ileti, bildirim yok
    if (!name) { setErr({ name: "Bu alan zorunludur." }); nameRef.current?.focus(); return; }
    if (!file) { toast.error("Lütfen bir dosya seçin"); setErr({ file: "Lütfen bir dosya seçin." }); return; }
    if (!name.trim()) { toast.error("Lütfen dosya adı girin"); setErr({ name: "Lütfen dosya adı girin." }); nameRef.current?.focus(); return; }
    const fd = new FormData();
    fd.append("file", file); fd.append("name", name); fd.append("description", desc); fd.append("category", cat); fd.append("is_public", pub ? "1" : "0"); fd.append("company_id", String(companyId));
    const r = await fileUpload(fd).catch((x: unknown) => ({ success: false, message: x instanceof Error ? x.message : "Yükleme başarısız", errors: undefined }));
    if (r.success) { toast.success("Dosya başarıyla yüklendi!"); onSaved(); }
    else { toast.error("Hata: " + (r.message || "Yükleme başarısız")); if (r.errors) setErr({ file: r.errors.file?.[0], name: r.errors.name?.[0] }); }
  };
  const fc = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";

  return createPortal(
    <div id="fileUploadModal" className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 px-4" role="dialog" aria-modal="true" aria-labelledby="fileUploadModalTitle">
      <div className="relative top-20 mx-auto p-5 border border-surface-200 w-full max-w-2xl shadow-lg rounded-md bg-surface-0">
        <div className="flex justify-between items-center mb-4">
          <h3 id="fileUploadModalTitle" className="text-lg font-semibold text-text-primary">Dosya Yükle</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="p-1 rounded-md text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-600"><Svg d={[P.x]} cls="h-6 w-6" /></button>
        </div>
        <form id="fileUploadForm" onSubmit={submit} noValidate className="space-y-4">
          <div>
            <label htmlFor="fileInput" className="block text-sm font-medium text-text-secondary mb-2">Dosya <span aria-hidden="true" className="text-red-500 dark:text-red-400">*</span></label>
            <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
              className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed rounded-md hover:border-blue-500 transition-colors ${err.file ? "border-red-500" : drag ? "border-blue-500" : "border-surface-200"}`}>
              <div className="space-y-1 text-center">
                <span aria-hidden="true" className="material-icons text-4xl text-gray-500 dark:text-gray-400">cloud_upload</span>
                <div className="flex text-sm text-text-secondary justify-center">
                  <label htmlFor="fileInput" className="relative cursor-pointer bg-surface-0 rounded-md font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 focus-within:outline-none">
                    <span>Dosya seçin</span>
                    <input ref={input} id="fileInput" name="file" type="file" className="sr-only" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.jpg,.jpeg,.png" onChange={(e) => pick(e.target.files?.[0])} />
                  </label>
                  <p className="pl-1">veya sürükleyip bırakın</p>
                </div>
                <p className="text-xs text-text-muted">PDF, Word, Excel, PowerPoint, TXT, JPG, PNG (Max. 50MB)</p>
                {file && (
                  <div className="mt-2">
                    <div className="flex items-center justify-center text-sm text-text-secondary">
                      <span aria-hidden="true" className="material-icons text-base mr-1">attach_file</span>
                      <span>{file.name}</span>
                      <button type="button" aria-label="Seçilen dosyayı kaldır" onClick={() => { setFile(null); if (input.current) input.current.value = ""; }} className="ml-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"><span aria-hidden="true" className="material-icons text-base">close</span></button>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {err.file && <p className="text-xs text-red-500 dark:text-red-400 mt-1 error-message" role="alert">{err.file}</p>}
          </div>
          <div>
            <label htmlFor="fileName" className="block text-sm font-medium text-text-secondary mb-2">Dosya Adı <span aria-hidden="true" className="text-red-500 dark:text-red-400">*</span></label>
            <input ref={nameRef} type="text" id="fileName" required autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); setErr((x) => ({ ...x, name: undefined })); }} placeholder="Dosya için açıklayıcı bir ad girin" className={`${fc}${err.name ? " is-invalid" : ""}`} aria-invalid={err.name ? true : undefined} />
            {err.name && <p className="dz-field-error text-xs mt-1" aria-live="polite">{err.name}</p>}
          </div>
          <div>
            <label htmlFor="fileDescription" className="block text-sm font-medium text-text-secondary mb-2">Açıklama</label>
            <textarea id="fileDescription" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Dosya hakkında kısa açıklama (opsiyonel)" className={fc} />
          </div>
          <div>
            <label htmlFor="fileCategory" className="block text-sm font-medium text-text-secondary mb-2">Kategori</label>
            <select id="fileCategory" value={cat} onChange={(e) => setCat(e.target.value)} className={fc}>
              {Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center">
              <input type="checkbox" id="fileIsPublic" checked={pub} onChange={(e) => setPub(e.target.checked)} className="rounded border-gray-300 dark:border-gray-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500" />
              <span className="ml-2 text-sm text-text-secondary">Herkese açık</span>
            </label>
          </div>
          <div className="flex justify-end space-x-3 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-surface-200 rounded-md text-sm font-medium text-text-secondary hover:bg-surface-100">İptal</button>
            <button type="submit" className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700">Yükle</button>
          </div>
        </form>
      </div>
    </div>, document.body);
}
