import { getCurrentUser } from "@/lib/auth/session";
import { branchesPage, saveBranchJson } from "@/lib/branches";

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("branches.view")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json(await branchesPage(u.tenantId, new URL(req.url).searchParams));
}

export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("branches.create")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return saveBranchJson(u, null, await req.json().catch(() => ({})));
}
