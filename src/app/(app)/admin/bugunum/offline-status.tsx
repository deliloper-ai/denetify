"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

const sub = (cb: () => void) => { window.addEventListener("online", cb); window.addEventListener("offline", cb); return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); }; };
const btn = "inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 transition-colors";

function Row({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <dt className="flex items-center gap-2 text-sm text-text-secondary dark:text-gray-400"><i className="material-icons text-[20px]">{icon}</i>{label}</dt>
    {children}
  </div>
);
}

type Durum = { ready: number; pending: number; last: string | null; hata: string };
const BOS: Durum = { ready: 0, pending: 0, last: null, hata: "" };

/** Orijinal bugunum betiği gibi: çevrimdışı uygulamanın IndexedDB'si (OfflineReportDB) — yoksa oluşturmadan okur */
function oku(): Promise<Durum> {
  return new Promise((ok) => {
    if (!("indexedDB" in window)) return ok({ ...BOS, hata: "Bu tarayıcıda çevrimdışı çalışma kullanılamıyor." });
    let yeni = false;
    let req: IDBOpenDBRequest;
    try { req = indexedDB.open("OfflineReportDB"); } catch { return ok({ ...BOS, hata: "Durum okunamadı." }); }
    req.onupgradeneeded = (e) => { yeni = true; (e.target as IDBOpenDBRequest).transaction?.abort(); };
    req.onerror = (e) => { e.preventDefault(); ok(yeni ? BOS : { ...BOS, hata: "Durum okunamadı." }); };
    req.onsuccess = () => {
      const db = req.result;
      const say = (st: string) => new Promise<number>((r, h) => {
        if (!db.objectStoreNames.contains(st)) return r(0);
        const q = db.transaction(st, "readonly").objectStore(st).count(); q.onsuccess = () => r(q.result); q.onerror = () => h(q.error);
      });
      const son = new Promise<string | null>((r) => {
        if (!db.objectStoreNames.contains("meta")) return r(null);
        const q = db.transaction("meta", "readonly").objectStore("meta").get("lastSync"); q.onsuccess = () => r(q.result ? q.result.value : null); q.onerror = () => r(null);
      });
      Promise.all([say("reports"), say("pendingSync"), son]).then(([ready, pending, last]) => ok({ ready, pending, last, hata: "" }))
        .catch(() => ok({ ...BOS, hata: "Durum okunamadı." })).finally(() => db.close());
    };
  });
}
const tarih = (t: string | null) => { if (!t) return "Henüz yapılmadı"; const d = new Date(t); return isNaN(d.getTime()) ? "Henüz yapılmadı" : d.toLocaleString("tr-TR"); };

/** Çevrimdışı ve gönderim durumu kartı (orijinal düzen) */
export function OfflineStatus() {
  const online = useSyncExternalStore(sub, () => navigator.onLine, () => true);
  const [d, setD] = useState<Durum>(BOS);
  useEffect(() => {
    let canli = true;
    const yenile = () => { if (!document.hidden) oku().then((x) => { if (canli) setD(x); }); };
    yenile();
    document.addEventListener("visibilitychange", yenile);
    return () => { canli = false; document.removeEventListener("visibilitychange", yenile); };
  }, []);
  const { ready, pending, last } = d;
  return (
    <section className="rounded-xl border border-surface-200 bg-surface-0 p-4 shadow-sm">
      <h2 className="mb-3 text-base font-semibold text-text-primary dark:text-white">Çevrimdışı ve gönderim durumu</h2>
      <dl className="divide-y divide-surface-200">
        <Row icon={online ? "cloud_done" : "cloud_off"} label="Bağlantı">
          <dd className="flex items-center gap-1.5 text-sm font-semibold text-text-primary dark:text-white"><span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-500" : "bg-red-500"}`} /><span>{online ? "Çevrimiçi" : "Çevrimdışı"}</span></dd>
        </Row>
        <Row icon="download" label="Cihazda hazır rapor"><dd className="text-sm font-semibold tabular-nums text-text-primary dark:text-white">{ready}</dd></Row>
        <Row icon="cloud_upload" label="Gönderilmeyi bekleyen"><dd className="text-sm font-semibold tabular-nums text-text-primary dark:text-white">{pending}</dd></Row>
        <Row icon="schedule" label="Son eşitleme"><dd className="break-words text-right text-sm font-semibold text-text-primary dark:text-white">{tarih(last)}</dd></Row>
      </dl>
      <p id="bg-cd-hata" className={`mt-2 ${d.hata ? "" : "hidden "}text-sm text-red-700 dark:text-red-300`} role="alert">{d.hata}</p>
      <div className="mt-3 flex flex-col gap-2">
        {pending > 0 && online && <Link href="/offline-report" className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}><i className="material-icons text-[18px]">cloud_upload</i>Bekleyenleri gönder</Link>}
        <Link href="/offline-report" className={`${btn} border border-gray-300 text-text-primary hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700`}>Çevrimdışı raporu aç</Link>
      </div>
    </section>
  );
}
