import { getCurrentUser } from "@/lib/auth/session";
import { companiesPage } from "@/lib/companies-list";

export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("companies.view")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json(await companiesPage(u.tenantId, new URL(req.url).searchParams));
}

export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("companies.create")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const { createCompanyJson } = await import("@/lib/company-create");
  return createCompanyJson(u, await req.formData());
}
