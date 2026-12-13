"use client";
import { useEffect, useRef, useState } from "react";

/** Orijinal portal (taklit) oturumu şeridi. Orijinaldeki "diğer sekmeleriniz kendi hesabınızda" ibaresi yok:
    bizde portal oturumu çerezle tutulur, tüm sekmeleri etkiler (orijinal sekme başına ?portal= kullanır).
    Şerit: sayfanın en üstünde, kalan süre + "Kendi Hesabıma Dön".
    Etkileşimde (tıklama/tuş/kaydırma) en çok 6 dakikada bir /api/portal-sessions/ping ile oturum uzatılır; 204 gelirse sayfa yenilenir. */
export function TaklitSeridi({ ad, yonetici, bitis, cikis }: { ad: string; yonetici: string | null; bitis: number; cikis: () => Promise<void> }) {
  const [son, setSon] = useState(bitis);
  const [simdi, setSimdi] = useState(() => Date.now());
  const vurus = useRef(0);
  useEffect(() => {
    document.body.classList.add("imp-aktif");
    const t = setInterval(() => setSimdi(Date.now()), 15000);
    vurus.current = Date.now();
    const canliTut = (zorla: boolean) => {
      if (!zorla && Date.now() - vurus.current < 360_000) return;
      vurus.current = Date.now();
      fetch("/api/portal-sessions/ping", { method: "POST", credentials: "same-origin", headers: { "X-Requested-With": "XMLHttpRequest" } })
        .then(async (r) => { if (r.status === 204) { window.location.reload(); return; } const j = await r.json().catch(() => null); if (j?.bitis) setSon(j.bitis * 1000); })
        .catch(() => {});
    };
    const olay = () => canliTut(false);
    const gorunur = () => { if (document.visibilityState === "visible") canliTut(true); };
    (["click", "keydown", "scroll", "pointerdown"] as const).forEach((o) => window.addEventListener(o, olay, { passive: true }));
    document.addEventListener("visibilitychange", gorunur);
    return () => {
      clearInterval(t); document.body.classList.remove("imp-aktif");
      (["click", "keydown", "scroll", "pointerdown"] as const).forEach((o) => window.removeEventListener(o, olay));
      document.removeEventListener("visibilitychange", gorunur);
    };
  }, []);
  const sn = Math.max(0, Math.floor((son - simdi) / 1000)), dk = Math.floor(sn / 60);
  return (
    <div className="imp-bar" role="status" aria-live="polite">
      <div className="imp-sol">
        <span className="imp-nokta" aria-hidden="true"></span>
        <span className="imp-etiket">Taklit oturumu</span>
        <span className="imp-ayrac" aria-hidden="true"></span>
        <span className="imp-ad">{ad}</span>
        <span className="imp-meta">adına görüntülüyorsunuz · {yonetici ?? "Yönetici"} olarak girdiniz</span>
      </div>
      <div className="imp-sag">
        <span className="imp-sure" id="imp-kalan" suppressHydrationWarning>{dk > 0 ? `${dk} dk kaldı` : `${sn} sn kaldı`}</span>
        <form action={cikis}>
          <button type="submit" className="imp-cikis"><span className="material-icons">logout</span><span>Kendi Hesabıma Dön</span></button>
        </form>
      </div>
    </div>
  );
}
