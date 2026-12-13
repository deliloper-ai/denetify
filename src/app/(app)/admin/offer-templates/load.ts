import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

export async function loadTemplate(id: number, tenantId: number) {
  const [t] = await db.select().from(schema.offerTemplates)
    .where(and(eq(schema.offerTemplates.id, id), eq(schema.offerTemplates.tenantId, tenantId), isNull(schema.offerTemplates.deletedAt)));
  if (!t) return null;
  const atts = t.attachmentFileIds.length
    ? await db.select({ id: schema.files.id, name: schema.files.originalName }).from(schema.files).where(inArray(schema.files.id, t.attachmentFileIds))
    : [];
  return { t, attachments: atts.map((a) => ({ id: a.id, name: a.name ?? "dosya" })) };
}
