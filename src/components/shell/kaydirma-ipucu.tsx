"use client";

import { useEffect } from "react";

/* Orijinal /build/assets/kaydirma-ipucu-*.js birebir karşılığı: [data-kaydirma-ipucu] yatay kaydırma alanlarına
   solma gölgeleri (ve data-kaydirma-oklar varsa ok düğmeleri) ekler. React dinamik render ettiği için DOM değişimleri izlenir. */

type Ogeler = { sol: HTMLSpanElement; sag: HTMLSpanElement; okSol?: HTMLButtonElement; okSag?: HTMLButtonElement };

function ok(e: HTMLElement, t: HTMLElement, n: "sol" | "sag") {
  const r = document.createElement("button");
  r.type = "button"; r.tabIndex = -1; r.className = `duzlem-kaydirma-ok duzlem-kaydirma-ok--${n}`;
  r.setAttribute("aria-label", n === "sol" ? "Sola kaydır" : "Sağa kaydır");
  r.innerHTML = `<span class="material-icons" aria-hidden="true">${n === "sol" ? "chevron_left" : "chevron_right"}</span>`;
  r.addEventListener("click", () => { const t2 = Math.max(120, Math.round(e.clientWidth * 0.7)); e.scrollBy({ left: n === "sol" ? -t2 : t2, behavior: "smooth" }); });
  t.appendChild(r);
  return r;
}
function ogeler(e: HTMLElement): Ogeler | null {
  const n = e.parentElement;
  if (!n) return null;
  if (getComputedStyle(n).position === "static") n.style.position = "relative";
  const r = (k: string) => { const t = document.createElement("span"); t.className = `duzlem-kaydirma-solma duzlem-kaydirma-solma--${k}`; t.setAttribute("aria-hidden", "true"); n.appendChild(t); return t; };
  const i: Ogeler = { sol: r("sol"), sag: r("sag") };
  if (e.hasAttribute("data-kaydirma-oklar")) { i.okSol = ok(e, n, "sol"); i.okSag = ok(e, n, "sag"); }
  return i;
}
function teker(e: HTMLElement) {
  e.addEventListener("wheel", (t) => {
    if (Math.abs(t.deltaY) <= Math.abs(t.deltaX) || t.ctrlKey) return;
    const n = e.scrollWidth - e.clientWidth;
    if (n <= 0) return;
    const r = Math.min(n, Math.max(0, e.scrollLeft + t.deltaY));
    if (r !== e.scrollLeft) { t.preventDefault(); e.scrollTo({ left: r, behavior: "instant" }); }
  }, { passive: false });
}
function kur(t: HTMLElement) {
  if (t.dataset.kaydirmaIpucuKurulu === "1") return;
  t.dataset.kaydirmaIpucuKurulu = "1";
  const r = ogeler(t);
  if (!r) return;
  const i = () => {
    const e = t.scrollWidth - t.clientWidth - t.scrollLeft;
    r.sol.classList.toggle("is-gorunur", t.scrollLeft > 4); r.sag.classList.toggle("is-gorunur", e > 4);
    t.classList.toggle("is-sol-gizli", t.scrollLeft > 4);
    r.okSol?.classList.toggle("is-gorunur", t.scrollLeft > 4); r.okSag?.classList.toggle("is-gorunur", e > 4);
  };
  if (r.okSol) teker(t);
  t.addEventListener("scroll", i, { passive: true });
  window.addEventListener("resize", i);
  if (typeof ResizeObserver !== "undefined") { const e = new ResizeObserver(i); e.observe(t); if (t.firstElementChild) e.observe(t.firstElementChild); }
  i();
}
export const kaydirmaIpucuKur = () => document.querySelectorAll<HTMLElement>("[data-kaydirma-ipucu]").forEach(kur);

export function KaydirmaIpucu() {
  useEffect(() => {
    kaydirmaIpucuKur();
    let bekle = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(bekle); bekle = requestAnimationFrame(kaydirmaIpucuKur); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(bekle); };
  }, []);
  return null;
}
