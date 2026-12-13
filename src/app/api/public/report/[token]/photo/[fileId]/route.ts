import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readStored } from "@/lib/storage";

/** Misafir rapor görünümündeki fotoğraflar: dosya o rapora ait olmalı */
export async function GET(_: Request, ctx: RouteContext<"/api/public/report/[token]/photo/[fileId]">) {
  const { token, fileId } = await ctx.params;
  const [r] = await db.select({ id: schema.reports.id }).from(schema.reports).where(eq(schema.reports.publicToken, token));
  if (!r) return new Response(null, { status: 404 });
  const [f] = await db.select().from(schema.files).where(and(eq(schema.files.id, Number(fileId)), eq(schema.files.ownerType, "report"), eq(schema.files.ownerId, r.id)));
  if (!f) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await readStored(f.storagePath)), { headers: { "Content-Type": f.mime ?? "application/octet-stream", "Cache-Control": "private, max-age=600" } });
}
