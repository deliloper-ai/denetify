import { apiUser, yanit } from "@/lib/api-auth";
import { urunGetir, urunJson, urunKaydet, urunSil } from "@/lib/urun-api";

const no = async (ctx: RouteContext<"/api/products/[id]">) => Number((await ctx.params).id);

/** Orijinal GET /api/products/{id} */
export async function GET(_req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const { u, r } = await apiUser("products.view");
  if (!u) return r;
  const x = await urunGetir(u.tenantId, await no(ctx));
  return x ? Response.json({ status: "success", data: urunJson(x.p, { id: x.d.id, name: x.d.name }) }) : Response.json({ status: "error", message: "Ürün/Hizmet bulunamadı" }, { status: 404 });
}

/** Orijinal PUT /api/products/{id} */
export async function PUT(req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const { u, r } = await apiUser("products.update");
  if (!u) return r;
  const g = await req.json().catch(() => ({}));
  const s = await urunKaydet(u.tenantId, u.id, await no(ctx), g && typeof g === "object" ? g : {});
  return yanit({ status: s.durum, json: s.json });
}

/** Orijinal DELETE /api/products/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const { u, r } = await apiUser("products.delete");
  if (!u) return r;
  const s = await urunSil(u.tenantId, u.id, await no(ctx));
  return yanit({ status: s.durum, json: s.json });
}
