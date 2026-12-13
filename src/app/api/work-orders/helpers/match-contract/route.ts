import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { gecerliSozlesme } from "@/lib/hizli-is-emri";

/** Orijinal POST /api/work-orders/helpers/match-contract: personelin firma ile devam eden İSG Katip sözleşmesi */
export async function POST(req: Request) {
  const { u, r } = await apiUser("work_orders.create", "work_orders.update");
  if (r) return r;
  const b = (await req.json().catch(() => ({}))) as { company_id?: number; personnel_id?: number };
  const kisi = Number(b.personnel_id), firma = Number(b.company_id);
  const [p] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, kisi));
  if (!p || !firma) return Response.json({ success: false, message: "Geçersiz istek." }, { status: 422 });
  const no = await gecerliSozlesme(u.tenantId, kisi, firma);
  return Response.json({ success: true, data: no ? { contract_id: no, status: "ok", message: null }
    : { contract_id: null, status: "not_found", message: `${p.name} için geçerli (devam eden) bir İSG Katip sözleşmesi bulunamadı.` } });
}
