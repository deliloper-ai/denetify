/* Orijinal window.duzlemAranabilirSecim.kur(select, { uzak }) — vanilla sürüm (islak-imza.js şablon seçimi için).
   İşaretleme React <Aranabilir> ile aynı: gizli select + .dz-ars (giriş + liste + durum). */
import { trKatla } from "@/components/ui/aranabilir";

type Oge = { deger: string; ad: string };
type Uzak = (q: string, sayfa: number) => Promise<{ items: Oge[]; dahaVar: boolean }>;
let sayac = 0;

export function kur(sel: HTMLSelectElement & { __aranabilir?: boolean }, o: { uzak?: Uzak } = {}) {
  if (sel.__aranabilir) return;
  sel.__aranabilir = true;
  const no = ++sayac;
  const etiket = sel.id ? document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(sel.id)}"]`) : null;
  if (etiket && !etiket.id) etiket.id = `dz-ars-etiket-${no}`;
  sel.classList.add("dz-ars-gizli"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");

  const kutu = document.createElement("div"); kutu.className = "dz-ars";
  const giris = document.createElement("input");
  Object.assign(giris, { className: "dz-ars-giris", type: "text", autocomplete: "off", spellcheck: false, placeholder: sel.dataset.aranabilirYer || "" });
  giris.setAttribute("role", "combobox"); giris.setAttribute("aria-autocomplete", "list"); giris.setAttribute("aria-expanded", "false");
  giris.setAttribute("aria-controls", `dz-ars-liste-${no}`); giris.setAttribute("autocapitalize", "off");
  if (etiket) giris.setAttribute("aria-labelledby", etiket.id);
  if (sel.id) giris.id = `${sel.id}-ara`;
  const liste = document.createElement("ul"); liste.className = "dz-ars-liste hidden"; liste.id = `dz-ars-liste-${no}`; liste.setAttribute("role", "listbox");
  const sr = document.createElement("span"); sr.className = "dz-ars-sr"; sr.setAttribute("role", "status"); sr.setAttribute("aria-live", "polite");
  kutu.append(giris, liste, sr);
  sel.insertAdjacentElement("afterend", kutu);

  let ogeler: Oge[] = [], aktif = 0, acik = false, istekNo = 0;
  const yerel = (): Oge[] => Array.from(sel.options).map((x) => ({ deger: x.value, ad: x.text }));
  const secili = () => sel.options[sel.selectedIndex]?.text ?? "";
  const yaz = () => { if (!acik) giris.value = secili(); };
  const ciz = () => {
    liste.textContent = "";
    if (!ogeler.length) { const li = document.createElement("li"); li.className = "dz-ars-bos"; li.textContent = "Sonuç bulunamadı"; liste.append(li); }
    ogeler.forEach((x, i) => {
      const li = document.createElement("li");
      li.className = "dz-ars-secenek" + (x.deger === sel.value ? " dz-ars-gecerli" : ""); li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(i === aktif)); li.textContent = x.ad;
      li.addEventListener("mouseenter", () => { aktif = i; ciz(); });
      li.addEventListener("mousedown", (e) => { e.preventDefault(); sec(x); });
      liste.append(li);
    });
    sr.textContent = acik ? `${ogeler.length} sonuç` : "";
  };
  const doldur = async (q: string) => {
    const n = ++istekNo;
    if (o.uzak) { try { const r = await o.uzak(q, 1); if (n === istekNo) ogeler = r.items; } catch { if (n === istekNo) ogeler = []; } }
    else ogeler = q ? yerel().filter((x) => trKatla(x.ad).includes(trKatla(q))) : yerel();
    if (n === istekNo) { aktif = 0; ciz(); }
  };
  const ac = () => { if (acik) return; acik = true; liste.classList.remove("hidden"); giris.setAttribute("aria-expanded", "true"); void doldur(""); };
  const kapat = () => { acik = false; liste.classList.add("hidden"); giris.setAttribute("aria-expanded", "false"); sr.textContent = ""; yaz(); };
  const sec = (x: Oge) => {
    if (!Array.from(sel.options).some((op) => op.value === x.deger)) { const op = document.createElement("option"); op.value = x.deger; op.textContent = x.ad; sel.append(op); }
    sel.value = x.deger; kapat(); sel.dispatchEvent(new Event("change", { bubbles: true }));
  };
  kutu.addEventListener("click", () => { ac(); giris.focus(); });
  giris.addEventListener("focus", ac);
  giris.addEventListener("input", () => { ac(); void doldur(giris.value.trim()); });
  giris.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); ac(); aktif = Math.min(ogeler.length - 1, aktif + 1); ciz(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); aktif = Math.max(0, aktif - 1); ciz(); }
    else if (e.key === "Enter" && acik) { e.preventDefault(); if (ogeler[aktif]) sec(ogeler[aktif]); }
    else if (e.key === "Escape") kapat();
  });
  document.addEventListener("mousedown", (e) => { if (acik && !kutu.contains(e.target as Node)) kapat(); });
  // Seçenekler sonradan (önizleme/şablon listesi) eklenince görünen metni güncelle
  new MutationObserver(yaz).observe(sel, { childList: true });
  sel.addEventListener("change", yaz);
  yaz();
}
