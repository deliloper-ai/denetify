import { apiUser, yanit } from "@/lib/api-auth";
import { okumaDurumu } from "@/lib/isg-excel";

/** Orijinal GET /api/isg-excel/parse-status?session= → {success, durum, okunan, tahmini_toplam, toplam, parca_sayisi, yeni, guncellenecek} */
export async function GET(req: Request) {
  const { u, r } = await apiUser("isg_katip.import");
  if (!u) return r;
  const s = okumaDurumu(u.tenantId, new URL(req.url).searchParams.get("session") ?? "");
  return yanit({ status: s.durum, json: s.json });
}
