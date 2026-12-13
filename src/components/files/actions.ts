"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";
import type { ActionState } from "@/lib/action";

const CATS = ["document", "image", "contract", "certificate", "report", "other"];

/** Bir kayda (teklif, firma, iş emri…) dosya ekler */
export async function uploadFiles(ownerType: string, ownerId: number, path: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (user.kind !== "staff") return { error: "Yetkiniz yok." };
  const files = fd.getAll("files").filter(isFile);
  if (!files.length) return { error: "Dosya seçin.", fieldErrors: { files: ["En az bir dosya seçin."] } };
  const category = CATS.includes(String(fd.get("category"))) ? String(fd.get("category")) : "document";
  const description = String(fd.get("description") ?? "").trim() || null;
  try {
    for (const file of files) await storeFile({ tenantId: user.tenantId, file, ownerType, ownerId, category, description, uploadedBy: user.id });
  } catch (e) { return { error: e instanceof Error ? e.message : "Yüklenemedi." }; }
  await audit({ tenantId: user.tenantId, entityType: ownerType, entityId: ownerId, action: "file_uploaded", actorUserId: user.id, meta: { names: files.map((f) => f.name) } });
  revalidatePath(path);
  return { ok: true, message: files.length > 1 ? `${files.length} dosya yüklendi.` : "Dosya yüklendi." };
}

export async function deleteFile(id: number, path: string) {
  const user = await requireUser();
  if (user.kind !== "staff") throw new Error("Yetkiniz yok.");
  const [f] = await db.update(schema.files).set({ deletedAt: new Date() })
    .where(and(eq(schema.files.id, id), eq(schema.files.tenantId, user.tenantId), isNull(schema.files.deletedAt))).returning();
  if (f?.ownerType && f.ownerId) await audit({ tenantId: user.tenantId, entityType: f.ownerType, entityId: f.ownerId, action: "file_deleted", actorUserId: user.id, meta: { names: [f.name] } });
  revalidatePath(path);
}
