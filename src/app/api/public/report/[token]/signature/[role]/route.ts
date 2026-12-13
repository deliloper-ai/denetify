import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readStored } from "@/lib/storage";

/** Raporun imza görseli: yalnız imzalanmış (tamamlanmış/onaylanmış) raporlar için */
export async function GET(_: Request, ctx: RouteContext<"/api/public/report/[token]/signature/[role]">) {
  const { token, role } = await ctx.params;
  const [r] = await db.select().from(schema.reports).where(eq(schema.reports.publicToken, token));
  if (!r || r.deletedAt) return new Response(null, { status: 404 });
  const uid = role === "approver" ? (r.approvedAt ? r.approverUserId : null) : (r.completedAt || r.inspectorApprovedAt ? r.assignedUserId : null);
  if (!uid) return new Response(null, { status: 404 });
  const [u] = await db.select({ p: schema.users.signaturePath }).from(schema.users).where(eq(schema.users.id, uid));
  if (!u?.p) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readStored(u.p)), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=600" } });
}
