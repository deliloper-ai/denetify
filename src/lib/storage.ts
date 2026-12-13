import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { db, schema } from "@/db";

const ROOT = path.resolve(process.env.STORAGE_DIR ?? "storage");
export const MAX_UPLOAD = 20 * 1024 * 1024;

export type StoredFileInput = {
  tenantId: number; file: File; ownerType?: string; ownerId?: number; category?: string;
  description?: string | null; name?: string | null; isPublic?: boolean; uploadedBy?: number;
};

/** Dosyayı diske yazar, files tablosuna kaydeder ve id döner */
export async function storeFile(i: StoredFileInput) {
  if (i.file.size > MAX_UPLOAD) throw new Error("Dosya 20 MB'tan büyük olamaz.");
  const ext = path.extname(i.file.name).toLowerCase().replace(/[^.a-z0-9]/g, "");
  const rel = path.join(String(i.tenantId), new Date().toISOString().slice(0, 7), `${randomUUID()}${ext}`);
  await mkdir(path.dirname(path.join(ROOT, rel)), { recursive: true });
  await writeFile(path.join(ROOT, rel), Buffer.from(await i.file.arrayBuffer()));
  const [row] = await db.insert(schema.files).values({
    tenantId: i.tenantId, ownerType: i.ownerType, ownerId: i.ownerId, name: i.name || i.file.name, originalName: i.file.name,
    storagePath: rel, mime: i.file.type || "application/octet-stream", size: i.file.size, category: i.category ?? "document",
    description: i.description ?? null, isPublic: i.isPublic ?? false, uploadedBy: i.uploadedBy,
  }).returning();
  return row;
}

/** Ham baytları (PDF üretimi vb.) kaydeder */
export async function storeBuffer(tenantId: number, buf: Buffer, name: string, mime: string, meta: { ownerType?: string; ownerId?: number; category?: string } = {}) {
  const file = new File([new Uint8Array(buf)], name, { type: mime });
  return storeFile({ tenantId, file, ...meta });
}

export async function readStored(rel: string) {
  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Geçersiz yol");
  return readFile(full);
}

/** FormData'dan gelen boş olmayan dosya mı? */
export const isFile = (v: FormDataEntryValue | null): v is File => typeof v === "object" && v !== null && "size" in v && v.size > 0;
