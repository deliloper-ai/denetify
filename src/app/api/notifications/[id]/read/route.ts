import { okunduIsaretle } from "@/lib/bildirim";
import { J, bildirimKullanici } from "../../_ortak";

export async function POST(_req: Request, ctx: RouteContext<"/api/notifications/[id]/read">) {
  const u = await bildirimKullanici();
  if (!u) return J({ status: "error", message: "Oturum süresi doldu." }, 401);
  await okunduIsaretle(u, (await ctx.params).id);
  return J({ status: "success" });
}
