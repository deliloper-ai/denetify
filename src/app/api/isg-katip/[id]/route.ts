import { apiUser } from "@/lib/api-auth";
import { sozlesmeGuncelle, sozlesmeSil } from "@/lib/isg-katip-api";

/** Orijinal DELETE /api/isg-katip/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/isg-katip/[id]">) {
  const { u, r } = await apiUser("isg_katip.delete");
  if (!u) return r;
  return (await sozlesmeSil(u.tenantId, u.id, Number((await ctx.params).id)))
    ? Response.json({ success: true, message: "Sözleşme silindi" })
    : Response.json({ success: false, message: "Sözleşme bulunamadı." }, { status: 404 });
}

/** Orijinal PUT /api/isg-katip/{id} */
export async function PUT(req: Request, ctx: RouteContext<"/api/isg-katip/[id]">) {
  const { u, r } = await apiUser("isg_katip.update");
  if (!u) return r;
  const g = await req.json().catch(() => ({}));
  const s = await sozlesmeGuncelle(u.tenantId, u.id, Number((await ctx.params).id), g && typeof g === "object" ? g : {});
  return Response.json(s.json, { status: s.durum });
}
