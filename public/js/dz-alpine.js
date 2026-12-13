/* DÜZLEM: orijinal Alpine paketini (build/assets/vendor-alpine) yalnız bir kez başlatır.
   Panel kabuğu React olduğundan orijinal alpine-init (kabuk bileşenleri) yüklenmez. */
import { n as Alpine } from "/build/assets/vendor-alpine-yOxE040-.js";
if (!window.Alpine) { window.Alpine = Alpine; Alpine.start(); }
window.__dzAlpineHazir = true;
window.dispatchEvent(new Event("dz-alpine-hazir"));
