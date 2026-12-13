"use client";
import { useTekKur } from "@/components/vanilla/tek-kur";
import { VanillaKureseller } from "@/components/vanilla/kureseller";
import { OT_DUZEN_HTML, OT_EDITOR_JS, OT_ZENGIN_JS } from "./duzen-sablon";

const betik = (src: string, modul = false) => new Promise<void>((ok, hata) => {
  const s = document.createElement("script");
  s.src = src; if (modul) s.type = "module";
  s.onload = () => ok(); s.onerror = () => hata(new Error(src));
  document.head.appendChild(s);
});
const satirIci = (kod: string) => { const s = document.createElement("script"); s.textContent = kod; document.head.appendChild(s); };

export type OtDuzenVeri = { baslik: string; mode: "create" | "edit" | "save-as"; id: number | null; form: unknown; ekler: unknown[]; imza: boolean; varsayilan: boolean };

/** Orijinal Teklif Taslağı oluştur/düzenle/kopyala: Blade gövdesi + zengin editör + Quill + offer-tema + templateEditor (Alpine). */
export function TeklifTaslakDuzen({ v }: { v: OtDuzenVeri }) {
  const ref = useTekKur(async (el) => {
    const js = OT_EDITOR_JS.replace("{{MODE}}", JSON.stringify(v.mode)).replace("{{ID}}", JSON.stringify(v.id)).replace("{{FORM}}", () => JSON.stringify(v.form))
      .replace("{{EKLER}}", () => JSON.stringify(v.ekler)).replace("{{DONUS}}", "true").replace("{{IMZA}}", String(v.imza)).replace("{{VARSAYILAN}}", String(v.varsayilan));
    await betik("/build/assets/quill-editor-BSyyeKsD.js", true);
    satirIci(OT_ZENGIN_JS);
    if (!(window as { duzlemTemalarimKur?: unknown }).duzlemTemalarimKur) await betik("/js/pages/offer-tema.js");
    satirIci(js);
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    el.innerHTML = OT_DUZEN_HTML.replace("{{BASLIK}}", esc(v.baslik));
    const w = window as { Alpine?: { initTree: (e: Element) => void } };
    if (w.Alpine) w.Alpine.initTree(el); else await betik("/js/dz-alpine.js", true);
  });
  return (
    <>
      <link rel="stylesheet" href="/build/assets/quill-editor-DL3tw-D-.css" precedence="default" />
      <div ref={ref} data-dz-vanilla="" suppressHydrationWarning />
      <VanillaKureseller />
    </>
  );
}
