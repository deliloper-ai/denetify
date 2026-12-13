import { getCurrentUser } from "@/lib/auth/session";
import { deleteBranchJson, saveBranchJson } from "@/lib/branches";

export async function PUT(req: Request, ctx: RouteContext<"/api/branches/[id]">) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("branches.update")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return saveBranchJson(u, Number((await ctx.params).id) || -1, await req.json().catch(() => ({})));
}

export async function DELETE(_: Request, ctx: RouteContext<"/api/branches/[id]">) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("branches.delete")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return deleteBranchJson(u, Number((await ctx.params).id) || -1);
}
