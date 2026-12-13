import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readStored } from "@/lib/storage";

export async function GET(_: Request, ctx: RouteContext<"/r/[token]/pdf">) {
  const { token } = await ctx.params;
  const [r] = await db.select().from(schema.reports).where(eq(schema.reports.publicToken, token));
  if (!r || r.deletedAt || r.status !== "completed" || !r.externalPdfFileId) return new Response(null, { status: 404 });
  const [f] = await db.select().from(schema.files).where(eq(schema.files.id, r.externalPdfFileId));
  if (!f) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readStored(f.storagePath)), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${r.no}.pdf"` } });
}
