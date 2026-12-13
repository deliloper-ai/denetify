"use server";

import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { nit } from "@/lib/nitelik";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { loadReport } from "@/lib/reports";
import { localDate } from "@/lib/utils";
import type { TemplateSchema } from "@/lib/report-template/types";
import type { Answers } from "@/lib/report-template/evaluate";
import { saveReportForm } from "../(app)/admin/reports/actions";

export type OfflineReport = {
  id: number; no: string; status: string; product: string; company: string; woNo: string; templateName: string | null; templateDesc: string | null;
  schema: TemplateSchema | null; answers: Answers; equipmentSerial: string | null; equipmentLocation: string | null; labelCode: string | null; rejectReason: string | null;
};
export type OfflineSnapshot = { at: string; reports: OfflineReport[]; templates: { id: number; name: string; desc: string | null }[] };

/** "Yenile": bana atanan (ya da iş emrimdeki havuzdaki) açık raporlar + taslaklar cihaza iner */
export async function offlineSnapshot(): Promise<OfflineSnapshot> {
  const user = await requireUser();
  const R = schema.reports;
  const ids = await db.select({ id: R.id }).from(R).where(and(eq(R.tenantId, user.tenantId), isNull(R.deletedAt), isNull(R.cancelledAt),
    inArray(R.status, ["pending", "filling", "rejected"]),
    or(eq(R.assignedUserId, user.id), and(isNull(R.assignedUserId), sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(R.workOrderId)} and s.user_id = ${user.id})`))))
    .orderBy(desc(R.status), desc(R.id));
  const reports: OfflineReport[] = [];
  for (const { id } of ids) {
    const d = await loadReport({ id, tenantId: user.tenantId });
    if (!d) continue;
    reports.push({
      id, no: d.r.no, status: d.r.status, product: d.product, company: d.company.name, woNo: d.wo.no, templateName: d.template?.name ?? null, templateDesc: d.template?.description ?? null,
      schema: d.version?.schema ?? null, answers: d.r.answers, equipmentSerial: d.r.equipmentSerial, equipmentLocation: d.r.equipmentLocation, labelCode: d.labelCode, rejectReason: d.r.rejectReason,
    });
  }
  const t = schema.reportTemplates;
  const templates = await db.select({ id: t.id, name: t.name, desc: t.description }).from(t)
    .where(and(eq(t.tenantId, user.tenantId), isNull(t.deletedAt), eq(t.isActive, true))).orderBy(desc(t.isDefault), asc(t.name));
  return { at: new Date().toISOString(), reports, templates };
}

/** Kuyruktaki bir raporu sunucuya gönderir (Kaydet = taslak, Tamamla = tamamla) */
export async function offlineSync(id: number, p: { answers: Answers; equipmentSerial: string; equipmentLocation: string }, complete: boolean): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) return { error: "Rapor bulunamadı." };
  const r = d.r;
  const fd = new FormData();
  const iso = (x: Date) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  fd.set("intent", complete ? "complete" : "draft"); fd.set("no", r.no); fd.set("answers", JSON.stringify(p.answers));
  fd.set("equipmentSerial", p.equipmentSerial); fd.set("equipmentLocation", p.equipmentLocation); fd.set("findings", r.findings ?? "");
  fd.set("conformityDecider", r.conformityDecider === "user" ? "user" : "system"); if (r.conformityDecider === "user" && r.result !== "pending") fd.set("userResult", r.result);
  fd.set("customConformityText", r.customConformityText ?? ""); fd.set("inspectionAt", iso(r.inspectionAt ?? new Date()));
  fd.set("reportDate", r.reportDate ?? localDate()); fd.set("nextInspectionDate", r.nextInspectionDate ?? localDate(new Date(), 365));
  if (r.approverUserId && r.approverUserId !== user.id) fd.set("approverUserId", String(r.approverUserId));
  d.devices.forEach((x) => fd.append("deviceIds", String(x.id))); d.docs.forEach((x) => fd.append("documentationIds", String(x.id)));
  try {
    const res = await saveReportForm(id, {}, fd);
    return res.error ? { error: res.error } : { ok: true };
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) return { ok: true }; // tamamlanınca rapora yönlendirir: başarı
    throw e;
  }
}
