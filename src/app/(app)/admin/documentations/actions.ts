"use server";

import { flash } from "@/lib/flash";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit, diff } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";
import { checkbox, opt, req } from "@/lib/zod";

const Schema = z.object({
  name: req("Ad zorunludur."),
  type: z.enum(["standard", "instruction", "procedure", "other"], { error: "Tip seçin." }),
  description: opt(),
  isActive: checkbox(),
});

export async function saveDocumentation(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id ? "documentations.update" : "documentations.create");
  const p = parseForm(Schema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const file = fd.get("file");
  let fileId: number | undefined;
  if (isFile(file)) {
    try { fileId = (await storeFile({ tenantId: T, file, ownerType: "documentation", category: "document", uploadedBy: user.id })).id; }
    catch (e) { return { error: (e as Error).message }; }
  }
  if (id) {
    const [before] = await db.select().from(schema.documentations).where(and(eq(schema.documentations.id, id), eq(schema.documentations.tenantId, T)));
    if (!before) return { error: "Kayıt bulunamadı." };
    const data = { ...p.data, ...(fileId ? { fileId } : {}) };
    await db.update(schema.documentations).set(data).where(eq(schema.documentations.id, id));
    const d = diff(before, data);
    if (d.changed.length) await audit({ tenantId: T, entityType: "documentation", entityId: id, action: "updated", actorUserId: user.id, before: d.before, after: d.after });
  } else {
    const [r] = await db.insert(schema.documentations).values({ ...p.data, fileId, tenantId: T }).returning({ id: schema.documentations.id });
    id = r.id;
    await audit({ tenantId: T, entityType: "documentation", entityId: r.id, action: "created", actorUserId: user.id, after: p.data });
  }
  if (fileId) await db.update(schema.files).set({ ownerId: id }).where(eq(schema.files.id, fileId));
  revalidatePath("/admin/documentations");
  await flash("Kaydedildi.");
  redirect(`/admin/documentations/${id}`);
}

export async function deleteDocumentation(id: number) {
  const user = await requirePerm("documentations.delete");
  await db.update(schema.documentations).set({ deletedAt: new Date() }).where(and(eq(schema.documentations.id, id), eq(schema.documentations.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "documentation", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/documentations");
  await flash("Silindi.");
  redirect("/admin/documentations");
}
