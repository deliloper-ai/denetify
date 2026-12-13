import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { FilesTable } from "./files-table";

export async function fileRows(tenantId: number, ownerType: string, ownerId: number) {
  return db.select({ id: schema.files.id, name: schema.files.name, mime: schema.files.mime, size: schema.files.size, category: schema.files.category,
    description: schema.files.description, createdAt: schema.files.createdAt, by: schema.users.name }).from(schema.files)
    .leftJoin(schema.users, eq(schema.users.id, schema.files.uploadedBy))
    .where(and(eq(schema.files.tenantId, tenantId), eq(schema.files.ownerType, ownerType), eq(schema.files.ownerId, ownerId), isNull(schema.files.deletedAt)))
    .orderBy(desc(schema.files.id));
}

/** Orijinal "Dosyalar" sekmesi: kategori filtresi, arama, yükleme */
export async function FilesTab({ tenantId, ownerType, ownerId, path, emptyText, rows }: {
  tenantId: number; ownerType: string; ownerId: number; path: string; emptyText: string; rows?: Awaited<ReturnType<typeof fileRows>>;
}) {
  const list = rows ?? await fileRows(tenantId, ownerType, ownerId);
  return <FilesTable ownerType={ownerType} ownerId={ownerId} path={path} emptyText={emptyText}
    rows={list.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))} />;
}
