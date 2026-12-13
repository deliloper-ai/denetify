/* Orijinal window.duzlemFormHata (app.js) birebir: alanın yanına p.dz-field-error, alana is-invalid + aria öznitelikleri.
   Alan bulunamazsa ya da görünmüyorsa kökün başına .dz-form-error-box. */
let hataNo = 0;

export function hataTemizle(kok: HTMLElement | null) {
  kok?.querySelectorAll<HTMLElement>("[data-dz-hata]").forEach((e) => { e.classList.remove("is-invalid"); ["data-dz-hata", "aria-invalid", "data-dz-mesaj", "aria-describedby"].forEach((a) => e.removeAttribute(a)); });
  kok?.querySelectorAll(".dz-field-error, .dz-form-error-box").forEach((e) => e.remove());
}
export function hataGoster(kok: HTMLElement | null, hatalar: Record<string, string[]>, odak = true) {
  if (!kok) return;
  let ilk: HTMLElement | null = null;
  for (const [ad, m] of Object.entries(hatalar)) {
    const el = kok.querySelector<HTMLElement>(`[data-field="${CSS.escape(ad)}"]`) ?? kok.querySelector<HTMLElement>(`#${CSS.escape(ad)}`);
    const id = `dz-err-${++hataNo}`;
    const p = document.createElement("p"); p.className = "dz-field-error text-xs mt-1"; p.id = id; p.setAttribute("aria-live", "polite"); p.textContent = m[0];
    if (!el || !el.offsetParent) { p.className = "dz-form-error-box dz-field-error text-xs mt-1"; kok.prepend(p); continue; }
    el.classList.add("is-invalid"); el.setAttribute("data-dz-hata", "1"); el.setAttribute("aria-invalid", "true"); el.setAttribute("data-dz-mesaj", id); el.setAttribute("aria-describedby", id);
    const ust = el.parentElement!;
    const sarmal = ust.classList.contains("relative") || ust.querySelectorAll("input").length > 1;
    (sarmal ? ust : el).insertAdjacentElement("afterend", p);
    ilk ??= el;
  }
  if (odak && ilk) { ilk.scrollIntoView({ block: "center", behavior: "smooth" }); ilk.focus({ preventScroll: true }); }
}
