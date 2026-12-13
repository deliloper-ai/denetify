import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { teklifBul, trGunSaat, yok } from "@/lib/teklif-api";

/** Orijinal /admin/offers/{id}/gonderimler (gonderimler.js): { data: [{ durum, durum_etiketi, tarih, alicilar, gonderen }] } */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("offers.view", "offers.view_own");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  const rows = await db.select({ d: schema.emailDispatches, by: schema.users.name }).from(schema.emailDispatches).leftJoin(schema.users, eq(schema.users.id, schema.emailDispatches.sentBy))
    .where(and(eq(schema.emailDispatches.tenantId, u.tenantId), eq(schema.emailDispatches.entityType, "offer"), eq(schema.emailDispatches.entityId, o.id)))
    .orderBy(desc(schema.emailDispatches.sentAt));
  return Response.json({ data: rows.map(({ d, by }) => ({ durum: "gonderildi", durum_etiketi: "Gönderildi", tarih: trGunSaat(d.sentAt), alicilar: d.recipients, gonderen: by ?? "Sistem" })) });
}
