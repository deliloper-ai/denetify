import { apiUser, yanit } from "@/lib/api-auth";
import { excelOku } from "@/lib/isg-excel";

/** Orijinal POST /api/isg-excel/parse (multipart file) → {success, session} */
export async function POST(req: Request) {
  const { u, r } = await apiUser("isg_katip.import");
  if (!u) return r;
  const fd = await req.formData().catch(() => null);
  const s = await excelOku(u.tenantId, u.id, fd?.get("file") ?? null);
  return yanit({ status: s.durum, json: s.json });
}
