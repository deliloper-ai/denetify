import { apiUser, yanit } from "@/lib/api-auth";
import { parcaKaydet } from "@/lib/isg-excel";

/** Orijinal POST /api/isg-excel/save-chunk {session, chunk, contracts:[{row}], is_last} → {success, imported, updated, error_items} */
export async function POST(req: Request) {
  const { u, r } = await apiUser("isg_katip.import");
  if (!u) return r;
  const s = await parcaKaydet(u.tenantId, u.id, await req.json().catch(() => ({})));
  return yanit({ status: s.durum, json: s.json });
}
