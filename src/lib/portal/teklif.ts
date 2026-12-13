import "server-only";
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth/session";
import { firmaIdleri } from "./veri";

/** Yetkilinin firmasına gönderilmiş (taslak olmayan) teklif; başka firmanınki null döner */
export async function portalTeklif(u: NonNullable<CurrentUser>, id: number) {
  const O = schema.offers;
  if (!Number.isFinite(id)) return null;
  const [row] = await db.select({ o: O, firma: schema.companies.name, hazirlayan: schema.users.name }).from(O)
    .innerJoin(schema.companies, eq(schema.companies.id, O.companyId)).leftJoin(schema.users, eq(schema.users.id, O.preparedBy))
    .where(and(eq(O.id, id), eq(O.tenantId, u.tenantId), inArray(O.companyId, await firmaIdleri(u)), isNull(O.deletedAt), ne(O.status, "draft")));
  return row ?? null;
}
