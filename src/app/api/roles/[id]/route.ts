import { apiUser, yanit } from "@/lib/api-auth";
import { rolGuncelle, rolSil } from "@/lib/rol-api";

/** Orijinal PUT /api/roles/{id} */
export async function PUT(req: Request, ctx: RouteContext<"/api/roles/[id]">) {
  const { u, r } = await apiUser("roles.update");
  if (!u) return r;
  { const s = await rolGuncelle(u.tenantId, u.id, u.roleId ?? null, Number((await ctx.params).id), await req.json().catch(() => ({}))); return yanit({ status: s.durum, json: s.json }); }
}

/** Orijinal DELETE /api/roles/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/roles/[id]">) {
  const { u, r } = await apiUser("roles.delete");
  if (!u) return r;
  { const s = await rolSil(u.tenantId, u.id, Number((await ctx.params).id)); return yanit({ status: s.durum, json: s.json }); }
}
