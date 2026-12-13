import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { nit } from "@/lib/nitelik";
import { schema } from "@/db";

/**
 * "Benim Raporlarım" kapsamı (orijinal ile aynı): bana atanmış ya da iş emrimdeki
 * sahipsiz (havuz) raporlardan henüz tamamlanmamış olanlar. Menü rozeti de bunu sayar.
 */
export function myOpenReports(userId: number) {
  const r = schema.reports;
  return and(
    ne(r.status, "completed"),
    or(eq(r.assignedUserId, userId), and(isNull(r.assignedUserId), sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(r.workOrderId)} and s.user_id = ${userId})`)),
  );
}
