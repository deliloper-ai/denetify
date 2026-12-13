import { OFFLINE_HTML } from "@/lib/offline/sayfa";

/** Orijinal Çevrimdışı Rapor uygulaması (PWA kabuğu; veriler /api/reports/offline-* uçlarından) */
export function GET() {
  return new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-cache, private" } });
}
