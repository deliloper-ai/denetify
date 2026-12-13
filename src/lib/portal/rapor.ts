import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { CurrentUser } from "@/lib/auth/session";
import { firmaIdleri } from "./veri";

type U = NonNullable<CurrentUser>;
const R = schema.reports, A = schema.reportAppeals;

/** Firmaya açık (onaylı, iptal/silinmemiş) rapor; değilse null */
export async function portalRapor(u: U, id: number) {
  if (!Number.isFinite(id)) return null;
  const [row] = await db.select({ r: R, firma: schema.companies.name, hizmet: schema.products.serviceName, dolduran: schema.users.name }).from(R)
    .innerJoin(schema.companies, eq(schema.companies.id, R.companyId)).innerJoin(schema.products, eq(schema.products.id, R.productId))
    .leftJoin(schema.users, eq(schema.users.id, R.assignedUserId))
    .where(and(eq(R.id, id), eq(R.tenantId, u.tenantId), inArray(R.companyId, await firmaIdleri(u)), isNull(R.deletedAt), isNull(R.cancelledAt), eq(R.status, "completed")));
  return row ?? null;
}

export async function raporItirazlari(u: U, raporId: number) {
  const rows = await db.select().from(A).where(and(eq(A.tenantId, u.tenantId), eq(A.reportId, raporId))).orderBy(asc(A.id));
  if (!rows.length) return [];
  const dosyalar = await db.select({ id: schema.files.id, sahip: schema.files.ownerId, ad: schema.files.originalName, yol: schema.files.storagePath, mime: schema.files.mime }).from(schema.files)
    .where(and(eq(schema.files.tenantId, u.tenantId), eq(schema.files.ownerType, "report_appeal"), inArray(schema.files.ownerId, rows.map((x) => x.id)), isNull(schema.files.deletedAt)))
    .orderBy(asc(schema.files.id));
  return rows.map((a) => ({ a, kanitlar: dosyalar.filter((d) => d.sahip === a.id).map((d, i) => ({ ...d, sira: i + 1 })) }));
}

/** İtiraz yalnız uygun değil / şartlı uygun sonuçta ve açık itiraz yokken açılabilir */
export const itirazAcilabilir = (sonuc: string, itirazlar: { a: { status: string } }[]) =>
  (sonuc === "unsuitable" || sonuc === "conditional") && !itirazlar.some((x) => x.a.status === "open" || x.a.status === "revision_pending");
