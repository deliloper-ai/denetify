import { getCurrentUser } from "@/lib/auth/session";
import { lookupLabel } from "@/lib/label-stock";

const norm = (raw: string) => {
  const url = raw.trim().match(/\/(?:scan|e)\/([^/?#\s]+)/i);
  return `DZL-${(url ? url[1] : raw).replace(/[^A-Za-z0-9]/g, "").toUpperCase().replace(/^DZL/, "")}`;
};

/** Orijinal: POST /api/reports/label-lookup {value} → {data:{code,status,report_*}} */
export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  const { value } = (await req.json().catch(() => ({}))) as { value?: string };
  if (!value?.trim()) return Response.json({ message: "Karekod okutun ya da kodu yazın." }, { status: 422 });
  const data = await lookupLabel(u, norm(value));
  if (!data) return Response.json({ message: "Bu karekod sistemde kayıtlı değil." }, { status: 404 });
  return Response.json({ data });
}
