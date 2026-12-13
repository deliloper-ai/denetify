import { getCurrentUser } from "@/lib/auth/session";
import { ayarGuncelle, firmaAra, geocode, hata, isEmriDuraklari, manuelRota, osrm, planGetir, planKaydet, planListe, planPaylas, planPdf, planSil } from "@/lib/route-planner";

/* Orijinal /api/route-planner/* uç noktaları (route-planner.js ile aynı yollar ve yanıt biçimi). */

type Ctx = RouteContext<"/api/route-planner/[[...yol]]">;
const json = (r: { status: number; json: unknown }) => Response.json(r.json, { status: r.status });

async function giris(izin: string) {
  const u = await getCurrentUser();
  if (!u) return { r: json(hata("Oturum süresi doldu.", 401)) };
  if (!u.can("route_planner.view") || (izin && !u.can(izin))) return { r: json(hata("Bu işlem için yetkiniz yok.", 403)) };
  return { u };
}
const govde = async (req: Request) => ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;

export async function GET(req: Request, ctx: Ctx) {
  const yol = (await ctx.params).yol ?? [], q = Object.fromEntries(new URL(req.url).searchParams);
  const { u, r } = await giris("");
  if (!u) return r;
  if (!yol.length) return json(await isEmriDuraklari(u, q));
  if (yol[0] === "geocode" && yol.length === 1) return json(await geocode(q.q));
  if (yol[0] === "companies" && yol[1] === "search") return json(await firmaAra(u, q));
  if (yol[0] === "plans") {
    if (yol.length === 1) return Response.json(await planListe(u, q));
    const id = Number(yol[1]);
    if (yol.length === 2) { const p = await planGetir(u, id); return p ? Response.json({ status: "success", data: p }) : json(hata("Aradığınız sayfa bulunamadı.", 404)); }
    if (yol[2] === "share") { if (!u.can("route_planner.share")) return json(hata("Bu işlem için yetkiniz yok.", 403)); return json(await planPaylas(u, id)); }
    if (yol[2] === "pdf") {
      if (!u.can("route_planner.export_pdf")) return json(hata("Bu işlem için yetkiniz yok.", 403));
      const d = await planPdf(u, id);
      if (!d) return json(hata("Plan bulunamadı.", 404));
      return new Response(new Uint8Array(d.pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${d.ad}"` } });
    }
  }
  return json(hata("Aradığınız sayfa bulunamadı.", 404));
}

export async function POST(req: Request, ctx: Ctx) {
  const yol = (await ctx.params).yol ?? [];
  if (yol[0] === "manual") { const { u, r } = await giris("route_planner.calculate"); return u ? json(await manuelRota(u, await govde(req))) : r; }
  if (yol[0] === "osrm") { const { u, r } = await giris(""); return u ? json(await osrm(await govde(req))) : r; }
  if (yol[0] === "plans" && yol.length === 1) { const { u, r } = await giris("route_planner.save"); return u ? json(await planKaydet(u, await govde(req))) : r; }
  if (yol[0] === "plans" && yol[2] === "export-pdf") {
    const { u, r } = await giris("route_planner.export_pdf");
    if (!u) return r;
    const p = await planGetir(u, Number(yol[1]));
    return p ? Response.json({ status: "success", data: { download_url: `/api/route-planner/plans/${p.id}/pdf` } }) : json(hata("Plan bulunamadı.", 404));
  }
  return json(hata("Aradığınız sayfa bulunamadı.", 404));
}

export async function PATCH(req: Request, ctx: Ctx) {
  const yol = (await ctx.params).yol ?? [];
  if (yol[0] !== "settings") return json(hata("Aradığınız sayfa bulunamadı.", 404));
  const { u, r } = await giris("");
  return u ? json(await ayarGuncelle(u, await govde(req))) : r;
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const yol = (await ctx.params).yol ?? [];
  if (yol[0] !== "plans" || yol.length !== 2) return json(hata("Aradığınız sayfa bulunamadı.", 404));
  const { u, r } = await giris("route_planner.delete");
  return u ? json(await planSil(u, Number(yol[1]))) : r;
}
