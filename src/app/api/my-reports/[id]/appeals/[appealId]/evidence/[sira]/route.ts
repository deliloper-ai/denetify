import { apiUser } from "@/lib/api-auth";
import { portalRapor, raporItirazlari } from "@/lib/portal/rapor";
import { readStored } from "@/lib/storage";

/** Orijinal GET /api/my-reports/{id}/appeals/{appealId}/evidence/{sira}: { success, url } döner;
    url aynı adrese ?dosya=1 ile gelir ve dosyayı akıtır (yalnız yetkilinin firmasına ait itiraz) */
export async function GET(req: Request, ctx: RouteContext<"/api/my-reports/[id]/appeals/[appealId]/evidence/[sira]">) {
  const { u, r } = await apiUser("my_reports.view");
  if (!u) return r;
  const p = await ctx.params;
  const row = await portalRapor(u, Number(p.id));
  const k = row ? (await raporItirazlari(u, row.r.id)).find((x) => x.a.id === Number(p.appealId))?.kanitlar.find((x) => x.sira === Number(p.sira)) : undefined;
  if (!k) return Response.json({ success: false, message: "Dosya bulunamadı." }, { status: 404 });
  const url = new URL(req.url);
  if (url.searchParams.get("dosya") !== "1") return Response.json({ success: true, url: `${url.pathname}?dosya=1` });
  const ad = encodeURIComponent(k.ad ?? `kanit-${k.sira}`);
  return new Response(new Uint8Array(await readStored(k.yol)), { headers: { "Content-Type": k.mime ?? "application/octet-stream", "Content-Disposition": `inline; filename*=UTF-8''${ad}`, "X-Content-Type-Options": "nosniff" } });
}
