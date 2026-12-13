import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadReport } from "@/lib/reports";
import { auditOnce } from "@/lib/audit";
import { formatDate } from "@/lib/utils";
import { RAPOR_DOGRULAMA_HTML } from "@/lib/misafir/rapor-dogrulama-sablon";

/* Orijinal /r/{token}: misafir "Rapor Doğrulama" sayfası (bağımsız HTML + web-public CSS, birebir) */
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Kart = [kutu: string, ikon: string, ikonRenk: string, baslik: string, aciklama: string, serit: string, seritIkon: string, seritMetin: string];
function sonucKarti(k: Kart) {
  const [kutu, ikon, renk, baslik, aciklama, serit, sIkon, sMetin] = k;
  return `<section class="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden"> <div class="p-6 flex items-start gap-4"> <div class="w-14 h-14 rounded-lg ${kutu} flex items-center justify-center flex-shrink-0"> <span class="material-icons ${renk} text-[28px]" aria-hidden="true">${ikon}</span> </div> <div class="flex-1 min-w-0"> <h1 class="text-xl font-bold text-gray-900 leading-tight">${baslik}</h1> <p class="text-sm text-gray-600 mt-1.5 leading-relaxed">${aciklama}</p> </div> </div> <div class="${serit.split("|")[0]} px-6 py-3 flex items-center gap-2 ${serit.split("|")[1]}"> <span class="material-icons text-[16px]" aria-hidden="true">${sIkon}</span> <span class="text-sm font-medium">${sMetin}</span> </div> </section>`;
}
const ONAYLI = "bg-blue-50 border-t border-blue-100|text-blue-700";
const SONUC: Record<string, Kart> = {
  suitable: ["bg-green-100", "check_circle", "text-green-600", "Kullanıma Uygun", "Bu rapor onaylanmış ve geçerlidir.", ONAYLI, "task_alt", "Doğrulanmış ve onaylanmış rapor"],
  conditional: ["bg-amber-100", "warning", "text-amber-600", "Şartlı Uygun", "Bu rapor onaylanmış ve geçerlidir.", ONAYLI, "task_alt", "Doğrulanmış ve onaylanmış rapor"],
  unsuitable: ["bg-red-100", "cancel", "text-red-600", "Kullanıma Uygun Değil", "Bu rapor onaylanmış ve geçerlidir.", ONAYLI, "task_alt", "Doğrulanmış ve onaylanmış rapor"],
};
const BEKLIYOR: Kart = ["bg-amber-100", "hourglass_top", "text-amber-600", "Onay Bekliyor", "Bu rapor henüz onaylanmamıştır.", "bg-amber-50 border-t border-amber-100|text-amber-700", "info", "Rapor onay sürecinde"];

export async function GET(_: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const d = await loadReport({ token });
  if (!d || d.r.cancelledAt) return new Response("Bulunamadı", { status: 404 });
  const [t] = await db.select({ name: schema.tenants.name }).from(schema.tenants).where(eq(schema.tenants.id, d.r.tenantId));
  const tamam = d.r.status === "completed";
  if (tamam) await auditOnce({ tenantId: d.r.tenantId, entityType: "report", entityId: d.r.id, action: "viewed", actorType: "customer", actorLabel: "Misafir bağlantısı" });
  const kontrol = d.r.inspectionAt ?? d.r.reportDate;
  const parca: Record<string, string> = {
    __TOKEN__: esc(token), __FIRMA__: esc(t?.name ?? ""), __NO__: esc(d.r.no), __MUSTERI__: esc(d.company.name),
    __IL__: d.company.city ? `<p class="text-xs text-gray-500">${esc(d.company.city)}</p>` : "",
    __KONU__: esc(d.product), __KONTROL__: kontrol ? formatDate(kontrol) : "-", __SONRAKI__: d.r.nextInspectionDate ? formatDate(d.r.nextInspectionDate) : "-",
    __PERSONEL__: esc(d.assignee?.name ?? "-"), __YIL__: String(new Date().getFullYear()),
    __SONUC__: sonucKarti(tamam ? SONUC[d.r.result] ?? SONUC.suitable : BEKLIYOR),
  };
  const html = RAPOR_DOGRULAMA_HTML.replace(/__[A-Z]+__/g, (k) => parca[k] ?? k);
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow, noarchive", "Cache-Control": "no-store" } });
}
