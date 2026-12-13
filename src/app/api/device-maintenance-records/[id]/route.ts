import { apiUser, yanit } from "@/lib/api-auth";
import { kayitGetir, kayitKaydet, kayitSil } from "@/lib/devices";

type Ctx = RouteContext<"/api/device-maintenance-records/[id]">;
export async function GET(_req: Request, ctx: Ctx) {
  const { u, r } = await apiUser("devices.view");
  if (!u) return r;
  const k = await kayitGetir(u, Number((await ctx.params).id));
  return k ? Response.json({ success: true, data: k }) : Response.json({ success: false, message: "Kayıt bulunamadı." }, { status: 404 });
}
/** Orijinal: POST + _method=PUT ile güncelleme */
export async function POST(req: Request, ctx: Ctx) {
  const { u, r } = await apiUser("devices.maintenance");
  return u ? yanit(await kayitKaydet(u, Number((await ctx.params).id), await req.formData())) : r;
}
export const PUT = POST;
export async function DELETE(_req: Request, ctx: Ctx) {
  const { u, r } = await apiUser("devices.maintenance");
  return u ? yanit(await kayitSil(u, Number((await ctx.params).id))) : r;
}
