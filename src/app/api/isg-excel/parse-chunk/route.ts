import { apiUser, yanit } from "@/lib/api-auth";
import { parca } from "@/lib/isg-excel";

/** Orijinal GET /api/isg-excel/parse-chunk?session=&chunk= → {success, data:[satırlar]} */
export async function GET(req: Request) {
  const { u, r } = await apiUser("isg_katip.import");
  if (!u) return r;
  const p = new URL(req.url).searchParams;
  const s = parca(u.tenantId, p.get("session") ?? "", Math.max(0, Number(p.get("chunk")) || 0));
  return yanit({ status: s.durum, json: s.json });
}
