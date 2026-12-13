import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";

/** Orijinal /api/work-orders/{id}/suggested-emails: firma e-postası "(Firma)" + iş emri yetkilisi "(Yetkili)" */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !(user.can("work_orders.send_reports") || user.can("work_orders.view"))) return Response.json({ success: false, message: "Yetkisiz" }, { status: 403 });
  const id = Number((await ctx.params).id);
  const [w] = await db.select({ company: schema.companies.name, companyEmail: schema.companies.email, contactId: schema.workOrders.contactUserId }).from(schema.workOrders)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.workOrders.companyId))
    .where(and(eq(schema.workOrders.id, id), eq(schema.workOrders.tenantId, user.tenantId), isNull(schema.workOrders.deletedAt)));
  if (!w) return Response.json({ success: false, message: "İş emri bulunamadı." }, { status: 404 });
  const data: { email: string; label: string }[] = [];
  if (w.companyEmail) data.push({ email: w.companyEmail, label: `${w.company} (Firma)` });
  if (w.contactId) {
    const [c] = await db.select({ name: schema.users.name, email: schema.userEmails.email }).from(schema.users)
      .innerJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true))).where(eq(schema.users.id, w.contactId));
    if (c && !data.some((d) => d.email === c.email)) data.push({ email: c.email, label: `${c.name} (Yetkili)` });
  }
  return Response.json({ success: true, data });
}
