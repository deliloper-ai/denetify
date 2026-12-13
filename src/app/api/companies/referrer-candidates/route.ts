import { getCurrentUser } from "@/lib/auth/session";
import { referrerCandidates } from "@/lib/company-create";

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("companies.view")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  return Response.json(await referrerCandidates(u.tenantId, sp.get("is_staff") === "1", (sp.get("search") ?? "").trim()));
}
