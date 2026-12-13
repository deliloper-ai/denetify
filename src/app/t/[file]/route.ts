import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auditOnce as audit } from "@/lib/audit";

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/** E-posta açılma pikseli: /t/{takipKodu}.gif */
export async function GET(_: Request, ctx: RouteContext<"/t/[file]">) {
  const token = (await ctx.params).file.replace(/\.gif$/, "");
  const [d] = await db.select().from(schema.emailDispatches).where(eq(schema.emailDispatches.trackingToken, token));
  if (d) await audit({ tenantId: d.tenantId, entityType: d.entityType, entityId: d.entityId, action: "email_opened", actorType: "customer", meta: { dispatchId: d.id } }).catch(() => {});
  return new Response(new Uint8Array(GIF), { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store" } });
}
