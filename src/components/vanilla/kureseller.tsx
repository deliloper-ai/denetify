"use client";
/* Orijinal vanilla sayfa betiklerinin beklediği küreseller: toastr, confirmDialog, confirmDelete (global-confirm.js)
   duzlemMenuKonumla ve duzlemFormHata (app.js). Uygulamanın kendi bileşenlerine (sonner, AlertDialog) bağlanır. */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { hataGoster, hataTemizle } from "@/lib/istemci/form-hata";

type Onay = { title?: string; message?: string; type?: string; confirmText?: string; cancelText?: string; onConfirm?: () => void; onCancel?: () => void };
type Pencere = Window & Record<string, unknown>;

/* Orijinal düzen başlığındaki satır içi betik: window.escapeHtml / esc / escapeUrl (sayfa betikleri modül yüklenirken hazır bulmalı). */
if (typeof window !== "undefined") {
  const w = window as unknown as Pencere;
  const HARITA: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  const escapeHtml = (d: unknown) => (d === null || d === undefined ? "" : String(d).replace(/[&<>"'`]/g, (k) => HARITA[k]));
  w.escapeHtml ??= escapeHtml;
  if (typeof w.esc === "undefined") w.esc = w.escapeHtml;
  w.escapeUrl ??= (d: unknown) => {
    const s = String(d ?? "").trim();
    if (s === "") return "";
    return /^(https?:|mailto:|tel:|data:image\/(png|jpe?g|gif|webp);base64,|\/|\.\/|#)/i.test(s) ? escapeHtml(s) : "";
  };
}

/** app.js Oe(): menüyü düğmenin altına (sığmazsa üstüne) sabit konumlar; boşluk 4, kenar 8 */
export function duzlemMenuKonumla(e: HTMLElement, t: HTMLElement, n: { bosluk?: number; kenar?: number; hizala?: "sag" | "sol" } = {}) {
  if (!e || !t) return;
  const r = n.bosluk ?? 4, i = n.kenar ?? 8, a = n.hizala ?? "sag", o = t.classList.contains("hidden"), s = t.style.visibility;
  if (o) { t.style.visibility = "hidden"; t.classList.remove("hidden"); }
  t.style.position = "fixed"; t.style.maxHeight = ""; t.style.overflowY = ""; t.style.right = ""; t.style.bottom = "";
  const c = e.getBoundingClientRect(), l = t.offsetWidth, d = window.innerHeight - i * 2;
  let u = t.offsetHeight;
  if (u > d) { t.style.maxHeight = d + "px"; t.style.overflowY = "auto"; u = d; }
  const f = window.innerHeight - c.bottom, p = c.top;
  let m = f >= u + r ? c.bottom + r : p >= u + r ? c.top - u - r : f >= p ? c.bottom + r : c.top - u - r;
  m = Math.max(i, Math.min(m, window.innerHeight - u - i));
  let h = a === "sol" ? c.left : c.right - l;
  h = Math.max(i, Math.min(h, window.innerWidth - l - i));
  t.style.top = Math.round(m) + "px"; t.style.left = Math.round(h) + "px";
  if (o) { t.classList.add("hidden"); t.style.visibility = s; }
}

export function VanillaKureseller() {
  const [onay, setOnay] = useState<Onay | null>(null);
  useEffect(() => {
    const w = window as unknown as Pencere;
    // orijinal toastr(mesaj, başlık): başlık varsa kalın başlık + mesaj
    const t = (f: (a: string, o?: { description?: string }) => unknown) => (m: string, b?: string) => (b ? f(b, { description: m }) : f(m));
    w.toastr ??= { success: t(toast.success), error: t(toast.error), info: t(toast.info), warning: t(toast.warning) };
    w.confirmDialog = (o: Onay) => setOnay(o);
    // global-confirm.js confirmSuccess: yeşil onay penceresi (portal teklif onayı)
    w.confirmSuccess = (o: Onay) => setOnay({ ...o, type: "success" });
    w.confirmDelete = (o: Onay) => setOnay({ title: o.title || "Silmek istediğinize emin misiniz?", message: o.message || "Bu işlem geri alınamaz.", type: "danger", confirmText: o.confirmText || "Sil", cancelText: o.cancelText || "İptal", onConfirm: o.onConfirm, onCancel: o.onCancel });
    w.duzlemMenuKonumla = duzlemMenuKonumla;
    // orijinal global-confirm.js confirmAsync: onay penceresini Promise<boolean> olarak açar
    w.confirmAsync = (o: Onay) => new Promise<boolean>((r) => setOnay({ ...o, onConfirm: () => r(true), onCancel: () => r(false) }));
    w.duzlemFormHata ??= {
      goster: (kok: HTMLElement, hatalar: Record<string, string[]>, o: { toast?: boolean; odak?: boolean } = {}) => { hataGoster(kok, hatalar, o.odak !== false); if (o.toast !== false) toast.error("Lütfen işaretli alanları düzeltin."); },
      temizle: (kok: HTMLElement) => hataTemizle(kok),
      // bizde 422 hataları küresel fetch kancasıyla otomatik işaretlenmez; sayfa betikleri kendileri gösterir
      otomatik: false,
    };
  }, []);
  return (
    <AlertDialog open={!!onay} tone={onay?.type === "danger" ? "danger" : onay?.type === "success" ? "success" : "warning"} title={onay?.title ?? ""} text={onay?.message ?? ""} ok={onay?.confirmText ?? "Onayla"} cancel={onay?.cancelText ?? "İptal"}
      onOk={() => { const f = onay?.onConfirm; setOnay(null); f?.(); }} onCancel={() => { const f = onay?.onCancel; setOnay(null); f?.(); }} />
  );
}
