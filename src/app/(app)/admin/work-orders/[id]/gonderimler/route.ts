import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";

const tarih = (d: Date) => new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(d).replace(",", "");

/** Orijinal /admin/work-orders/{id}/gonderimler (gonderimler.js): { data: [{ durum, durum_etiketi, tarih, alicilar, gonderen }] } */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !(user.can("work_orders.view") || user.can("work_orders.view_own"))) return Response.json({ message: "Yetkisiz" }, { status: 403 });
  const id = Number((await ctx.params).id);
  const rows = await db.select({ d: schema.emailDispatches, by: schema.users.name }).from(schema.emailDispatches).leftJoin(schema.users, eq(schema.users.id, schema.emailDispatches.sentBy))
    .where(and(eq(schema.emailDispatches.tenantId, user.tenantId), eq(schema.emailDispatches.entityType, "work_order"), eq(schema.emailDispatches.entityId, id)))
    .orderBy(desc(schema.emailDispatches.sentAt));
  return Response.json({ data: rows.map(({ d, by }) => ({ durum: "gonderildi", durum_etiketi: "Gönderildi", tarih: tarih(d.sentAt), alicilar: d.recipients, gonderen: by ?? "Sistem" })) });
}
