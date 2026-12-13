import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readStored } from "@/lib/storage";

/** Yalnız herkese açık işaretli dosyalar (logo vb.) */
export async function GET(_: Request, ctx: RouteContext<"/api/public/file/[id]">) {
  const id = Number((await ctx.params).id);
  const [f] = await db.select().from(schema.files).where(and(eq(schema.files.id, id), eq(schema.files.isPublic, true)));
  if (!f) return new Response("Bulunamadı", { status: 404 });
  return new Response(new Uint8Array(await readStored(f.storagePath)), { headers: { "Content-Type": f.mime ?? "application/octet-stream", "Cache-Control": "public, max-age=3600" } });
}
