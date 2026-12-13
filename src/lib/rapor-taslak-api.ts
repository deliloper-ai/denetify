import "server-only";
/* Orijinal /api/report-templates liste / durum / silme uçları (datatables biçimi). */
import { and, count, desc, eq, ilike, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { INSPECTION_TYPES } from "@/lib/report-template/presets";

const RT = schema.reportTemplates;
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;
/** orijinal "dd.mm.yyyy HH:ii" (İstanbul saati) */
const tarih = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
};

export async function raporTaslakListe(T: number, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0), length = Math.min(100, Math.max(1, Number(q.length) || 25));
  const s = (q["search[value]"] ?? "").trim();
  const taban = and(eq(RT.tenantId, T), isNull(RT.deletedAt));
  const k = and(taban, s ? ilike(RT.name, benzer(s)) : undefined, q.is_active === "1" || q.is_active === "0" ? eq(RT.isActive, q.is_active === "1") : undefined);
  const [[{ t }], [{ f }], rows, cihaz, dok] = await Promise.all([
    db.select({ t: count() }).from(RT).where(taban),
    db.select({ f: count() }).from(RT).where(k),
    db.select().from(RT).where(k).orderBy(desc(RT.createdAt), desc(RT.id)).limit(length).offset(start),
    db.select().from(schema.reportTemplateDevices),
    db.select().from(schema.reportTemplateDocumentations),
  ]);
  return {
    success: 1, status: "success",
    data: rows.map((r) => ({
      id: r.id, name: r.name, inspection_type: (INSPECTION_TYPES as Record<string, string>)[r.inspectionType] ?? r.inspectionType, description: r.description,
      report_form_document_no: r.formNo, control_form_document_no: r.controlFormNo,
      excel_template_path: null, has_excel_template: !!r.excelFileId, image_path: null, has_image: !!r.iconFileId, kapak_path: null, has_kapak: !!r.coverFileId,
      compatible_devices: cihaz.filter((x) => x.templateId === r.id).map((x) => x.deviceId),
      compatible_documentations: dok.filter((x) => x.templateId === r.id).map((x) => x.documentationId),
      is_active: r.isActive, is_default: r.isDefault, created_at: tarih(r.createdAt), updated_at: tarih(r.updatedAt), user: null,
    })),
    recordsTotal: Number(t), recordsFiltered: Number(f), draw: Number(q.draw) || 0,
  };
}

const bul = async (T: number, id: number) => (await db.select().from(RT).where(and(eq(RT.id, id), eq(RT.tenantId, T), isNull(RT.deletedAt))))[0];

export async function raporTaslakDurum(T: number, userId: number, id: number) {
  const r = await bul(T, id);
  if (!r) return { durum: 404, json: { status: "error", message: "Taslak bulunamadı." } };
  await db.update(RT).set({ isActive: !r.isActive }).where(eq(RT.id, id));
  await audit({ tenantId: T, entityType: "report_template", entityId: id, action: r.isActive ? "deactivated" : "activated", actorUserId: userId });
  return { durum: 200, json: { status: "success", message: "Durum güncellendi", data: { is_active: !r.isActive } } };
}

export async function raporTaslakSil(T: number, userId: number, id: number) {
  const r = await bul(T, id);
  if (!r) return { durum: 404, json: { status: "error", message: "Taslak bulunamadı." } };
  await db.update(RT).set({ deletedAt: new Date() }).where(eq(RT.id, id));
  await audit({ tenantId: T, entityType: "report_template", entityId: id, action: "deleted", actorUserId: userId });
  return { durum: 200, json: { status: "success", message: "Taslak silindi" } };
}

export async function raporTaslakExcel(T: number, id: number) {
  const r = await bul(T, id);
  return r?.excelFileId ?? null;
}
