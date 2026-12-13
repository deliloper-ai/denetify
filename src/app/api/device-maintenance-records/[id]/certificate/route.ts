import { apiUser } from "@/lib/api-auth";
import { dogrulamaPdf, kayitGetir } from "@/lib/devices";

type Ctx = RouteContext<"/api/device-maintenance-records/[id]/certificate">;
/** Orijinal POST …/certificate → { success, data: { download_url } } */
export async function POST(_req: Request, ctx: Ctx) {
  const { u, r } = await apiUser("devices.view");
  if (!u) return r;
  const id = Number((await ctx.params).id), k = await kayitGetir(u, id);
  if (!k?.verification_data) return Response.json({ success: false, message: "Bu kayıt için doğrulama verisi yok." }, { status: 422 });
  return Response.json({ success: true, data: { download_url: `/api/device-maintenance-records/${id}/certificate` } });
}
export async function GET(_req: Request, ctx: Ctx) {
  const { u, r } = await apiUser("devices.view");
  if (!u) return r;
  const d = await dogrulamaPdf(u, Number((await ctx.params).id));
  if (!d) return Response.json({ success: false, message: "Kayıt bulunamadı." }, { status: 404 });
  return new Response(new Uint8Array(d.pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${d.ad}"` } });
}
