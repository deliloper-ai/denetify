import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { readStored } from "@/lib/storage";

/** Oturumlu dosya indirme. ?inline=1 tarayıcıda açar. */
export async function GET(req: Request, ctx: RouteContext<"/files/[id]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Yetkisiz", { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Bulunamadı", { status: 404 });
  const [f] = await db.select().from(schema.files)
    .where(and(eq(schema.files.id, id), eq(schema.files.tenantId, user.tenantId), isNull(schema.files.deletedAt)));
  if (!f) return new Response("Bulunamadı", { status: 404 });
  // firma yetkilisi yalnız kendi firmasına ait ya da herkese açık dosyaları indirebilir
  if (user.kind === "company" && !f.isPublic && !(f.ownerType === "company" && f.ownerId === user.companyId))
    return new Response("Yetkisiz", { status: 403 });
  const buf = await readStored(f.storagePath);
  const inline = new URL(req.url).searchParams.get("inline") === "1";
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": f.mime ?? "application/octet-stream",
      "Content-Length": String(buf.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.originalName ?? f.name)}`,
      "Cache-Control": "private, max-age=0",
    },
  });
}
