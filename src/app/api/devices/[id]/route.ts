import { apiUser, yanit } from "@/lib/api-auth";
import { cihazGetir, cihazKaydet, cihazSil } from "@/lib/devices";

/** Orijinal GET / POST (_method=POST güncelleme) / DELETE /api/devices/{id} */
export async function GET(_req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  const { u, r } = await apiUser("devices.view");
  if (!u) return r;
  const d = await cihazGetir(u, Number((await ctx.params).id));
  return d ? Response.json({ success: true, data: d }) : Response.json({ success: false, message: "Cihaz bulunamadı." }, { status: 404 });
}
export async function POST(req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  const { u, r } = await apiUser("devices.update");
  return u ? yanit(await cihazKaydet(u, Number((await ctx.params).id), await req.formData())) : r;
}
export const PUT = POST;
export async function DELETE(_req: Request, ctx: RouteContext<"/api/devices/[id]">) {
  const { u, r } = await apiUser("devices.delete");
  return u ? yanit(await cihazSil(u, Number((await ctx.params).id))) : r;
}
