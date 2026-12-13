import { getCurrentUser } from "@/lib/auth/session";
import { OTURUM_YOK } from "@/lib/auth/misafir-yanit";

export async function GET() {
  const u = await getCurrentUser();
  if (!u) return Response.json(OTURUM_YOK, { status: 401 });
  return Response.json({ success: true, data: { user: { id: u.id, name: u.name, email: u.email, kind: u.kind, company_id: u.companyId } } });
}
