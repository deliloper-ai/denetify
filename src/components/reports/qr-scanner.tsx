"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** Orijinal DuzlemQrScanner modalı (dz-qr-*) — aynı işaretleme, aynı metinler */
type Result = { close?: boolean; message?: string; kind?: "err" | "ok" | "info" } | void;
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

function makeDetector(): Detector | null {
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  try { return BD ? new BD({ formats: ["qr_code"] }) : null; } catch { return null; }
}

export function QrScannerModal({ open, title, hint, onClose, onResult }: {
  open: boolean; title: string; hint: string; onClose: () => void; onResult: (value: string) => Promise<Result>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const busy = useRef(false);
  const [cam, setCam] = useState<"wait" | "on" | "off">("wait");
  const [noCam, setNoCam] = useState("");
  const [msg, setMsg] = useState<{ kind: string; text: string } | null>(null);
  const [manual, setManual] = useState("");

  const stop = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, []);

  const handle = useCallback(async (value: string) => {
    if (busy.current) return;
    busy.current = true; setMsg(null);
    try {
      const r = (await onResult(value)) ?? {};
      if (r.close) { stop(); onClose(); return; }
      if (r.message) setMsg({ kind: r.kind ?? "err", text: r.message });
    } catch (e) { setMsg({ kind: "err", text: e instanceof Error && e.message ? e.message : "Beklenmeyen bir hata oluştu." }); }
    busy.current = false;
  }, [onResult, onClose, stop]);

  useEffect(() => {
    if (!open) return;
    let alive = true, timer = 0;
    const det = makeDetector();
    const off = (t: string) => { if (alive) { setCam("off"); setNoCam(t); } };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return off("Bu tarayıcı canlı kamerayı desteklemiyor. Aşağıdan fotoğraf seçebilir veya kodu yazabilirsiniz.");
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s; setCam("on");
        const v = video.current!; v.srcObject = s; await v.play().catch(() => {});
        const loop = async () => {
          if (!alive) return;
          if (det && !busy.current && v.readyState >= 2) { try { const c = await det.detect(v); if (c[0]?.rawValue) await handle(c[0].rawValue); } catch {} }
          timer = window.setTimeout(loop, 250);
        };
        loop();
      } catch (e) {
        off((e as Error)?.name === "NotAllowedError" ? "Kamera izni verilmedi. Fotoğraf seçebilir veya etiketin altındaki kodu yazabilirsiniz." : "Kamera açılamadı. Fotoğraf seçebilir veya etiketin altındaki kodu yazabilirsiniz.");
      }
    })();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    return () => { alive = false; clearTimeout(timer); document.removeEventListener("keydown", esc); stop(); setCam("wait"); setMsg(null); setManual(""); busy.current = false; };
  }, [open, handle, onClose, stop]);

  async function scanFile(f?: File) {
    if (!f) return;
    setMsg({ kind: "info", text: "Fotoğraf okunuyor..." });
    try {
      const det = makeDetector();
      if (!det) throw new Error("detector");
      const bmp = await createImageBitmap(f);
      const c = await det.detect(bmp);
      if (c[0]?.rawValue) { setMsg(null); await handle(c[0].rawValue); }
      else setMsg({ kind: "err", text: "Fotoğrafta karekod bulunamadı. Daha yakın ve net bir fotoğraf deneyin ya da kodu elle yazın." });
    } catch { setMsg({ kind: "err", text: "Fotoğraf okunamadı. Kodu elle yazabilirsiniz." }); }
  }
  function submitManual() {
    const v = manual.trim();
    if (!v) { setMsg({ kind: "err", text: "Kod girin." }); return; }
    busy.current = false; handle(v);
  }

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="dz-qr-ov" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dz-qr-box" role="dialog" aria-modal="true">
        <div className="dz-qr-hd"><h3>{title}</h3><button type="button" className="dz-qr-x" aria-label="Kapat" onClick={onClose}>×</button></div>
        <div className="dz-qr-bd">
          <p className="dz-qr-hint">{hint}</p>
          <div className="dz-qr-stage">
            <video ref={video} playsInline muted autoPlay style={{ display: cam === "on" ? "block" : "none" }} />
            <div className="dz-qr-frame" style={{ display: cam === "on" ? "block" : "none" }} />
            <div className="dz-qr-nocam" style={{ display: cam === "off" ? "block" : "none" }}>{noCam}</div>
          </div>
          <div className="dz-qr-row"><button type="button" className="dz-qr-btn dz-qr-btn-2 dz-qr-gal" onClick={() => file.current?.click()}>Galeriden / Fotoğraf</button></div>
          <div className="dz-qr-or">veya kodu yazın</div>
          <div className="dz-qr-man">
            <input type="text" {...{ inputMode: "latin" as "text" }} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="DZL-K7M2QX" maxLength={12}
              value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submitManual(); } }} />
            <button type="button" className="dz-qr-btn dz-qr-btn-1 dz-qr-go" style={{ flex: "0 0 auto", padding: "11px 18px" }} onClick={submitManual}>Bul</button>
          </div>
          <div className={msg ? `dz-qr-msg on ${msg.kind}` : "dz-qr-msg"}>{msg?.text}</div>
          <input ref={file} type="file" accept="image/*" capture="environment" className="dz-qr-file" hidden onChange={(e) => { scanFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </div>
    </div>, document.body);
}

/** Raporda zaten karekod varken çıkan seçim penceresi (orijinal chooseLabelAction) */
export function LabelActionDialog({ codes, onPick }: { codes: string[] | null; onPick: (act: "replace" | "add" | null) => void }) {
  if (!codes || typeof document === "undefined") return null;
  const opt = "w-full text-left px-4 py-3 rounded-lg border border-surface-200 hover:border-brand-400 hover:bg-surface-50 transition-colors";
  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4" onClick={(e) => { if (e.target === e.currentTarget) onPick(null); }}>
      <div className="bg-surface-0 rounded-xl shadow-xl border border-surface-200 w-full max-w-md p-5">
        <h3 className="text-base font-semibold text-text-primary flex items-center gap-2 mb-1"><span className="material-icons text-amber-500 text-[20px] dark:text-amber-400" aria-hidden="true">qr_code_2</span>Bu raporda zaten karekod var</h3>
        <p className="text-sm text-text-muted mb-4">Bağlı karekod(lar): <span className="font-mono font-semibold text-text-primary">{codes.join(", ")}</span>. Ne yapmak istersiniz?</p>
        <div className="space-y-2">
          <button type="button" className={opt} onClick={() => onPick("replace")}><div className="text-sm font-semibold text-text-primary">Değiştir</div><div className="text-xs text-text-muted">Eski karekod(lar) kaldırılır (boş stoğa döner), yenisi bağlanır.</div></button>
          <button type="button" className={opt} onClick={() => onPick("add")}><div className="text-sm font-semibold text-text-primary">Yine de Ekle</div><div className="text-xs text-text-muted">Rapor birden fazla karekod taşır (ör. eskisi yıprandı, yeniden basıldı).</div></button>
          <button type="button" className="w-full px-4 py-2.5 rounded-lg text-sm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 transition-colors" onClick={() => onPick(null)}>Vazgeç</button>
        </div>
      </div>
    </div>, document.body);
}
