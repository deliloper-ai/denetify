import "server-only";
import { nit } from "@/lib/nitelik";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { OFFER_STATUS, effectiveStatus } from "@/lib/offer-status";

/** Orijinal sunucu rozeti biçimi: ikon + metin, açık/koyu renk çifti */
export type Badge = { label: string; icon: string; cls: string };
const b = (label: string, icon: string, c: string, dark = 900): Badge => ({ label, icon, cls: `bg-${c}-100 dark:bg-${c}-${dark} text-${c}-800 dark:text-${c}-200` });
const GRAY = (label: string, icon: string): Badge => ({ label, icon, cls: "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300" });

const OFFER_COLOR: Record<string, string> = { draft: "gray", sent: "blue", approved: "green", rejected: "red", expired: "amber" };
const WO: Record<string, Badge> = {
  not_started: { label: "Başlanmadı", icon: "schedule", cls: "bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200" },
  partial: b("Devam Ediyor", "engineering", "blue"), completed: b("Tamamlandı", "check_circle", "green"),
  sent: b("Gönderildi", "mark_email_read", "emerald"), cancelled: b("İptal Edildi", "block", "red"),
};
const RESULT: Record<string, Badge> = { suitable: b("Uygun", "check_circle", "green"), conditional: b("Şartlı Uygun", "warning", "amber"), unsuitable: b("Uygun Değil", "cancel", "red") };

function reportBadges(status: string, result: string, hasAnswers: boolean): { approval: Badge; result: Badge } {
  const approval = status === "completed" ? b("Onaylandı", "verified", "emerald")
    : status === "approver_pending" ? b("Onay Bekliyor", "pending_actions", "orange")
    : status === "inspector_pending" ? b("Muayeneci Onayı", "hourglass_top", "amber")
    : status === "rejected" ? b("Reddedildi", "block", "red") : GRAY("Taslak", "edit");
  const res = status === "completed" ? RESULT[result] ?? GRAY("-", "remove")
    : status === "filling" ? (hasAnswers ? b("Dolduruluyor", "edit_note", "yellow") : b("Taslak Seçildi", "description", "blue"))
    : status === "rejected" ? b("Reddedildi", "block", "red")
    : status === "pending" ? GRAY("Başlangıç", "radio_button_unchecked") : b("Onay Sürecinde", "hourglass_top", "amber");
  return { approval, result: res };
}

const ext = (n: string) => (n.split(".").pop() ?? "").toLowerCase();
const size = (n: number | null) => { const v = n ?? 0; return v < 1024 ? `${v} B` : v < 1048576 ? `${(v / 1024).toFixed(2)} KB` : `${(v / 1048576).toFixed(2)} MB`; };

export async function companyDetail(tenantId: number, id: number) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const T = tenantId, c = schema.companies;
  const [co] = await db.select().from(c).where(and(eq(c.id, id), eq(c.tenantId, T), isNull(c.deletedAt)));
  if (!co) return null;
  const br = schema.companyBranches, u = schema.users, o = schema.offers, w = schema.workOrders, r = schema.reports, f = schema.files;
  const primaryEmail = sql<string | null>`(select e.email from user_emails e where e.user_id = ${nit(u.id)} and e.is_primary limit 1)`;
  const [branches, contacts, offers, wos, reports, files] = await Promise.all([
    db.select().from(br).where(and(eq(br.companyId, id), eq(br.tenantId, T), isNull(br.deletedAt))).orderBy(desc(br.id)),
    db.select({ id: u.id, name: u.name, phone: u.phone, isActive: u.isActive, email: primaryEmail, role: schema.roles.name })
      .from(u).leftJoin(schema.roles, eq(schema.roles.id, u.roleId))
      .where(and(eq(u.companyId, id), eq(u.tenantId, T), isNull(u.deletedAt))).orderBy(desc(u.id)),
    db.select({ id: o.id, no: o.no, status: o.status, validUntil: o.validUntil, offerDate: o.offerDate, createdAt: o.createdAt, subtotal: o.subtotal, branch: br.name, contactId: o.contactUserId, contact: u.name })
      .from(o).leftJoin(br, eq(br.id, o.branchId)).leftJoin(u, eq(u.id, o.contactUserId))
      .where(and(eq(o.companyId, id), eq(o.tenantId, T), isNull(o.deletedAt))).orderBy(desc(o.id)),
    db.select({ id: w.id, no: w.no, status: w.status, openedOn: w.openedOn, branch: br.name, reports: sql<number>`(select count(*)::int from reports x where x.work_order_id = ${nit(w.id)} and x.deleted_at is null)` })
      .from(w).leftJoin(br, eq(br.id, w.branchId)).where(and(eq(w.companyId, id), eq(w.tenantId, T), isNull(w.deletedAt))).orderBy(desc(w.id)),
    db.select({ id: r.id, no: r.no, status: r.status, result: r.result, hasAnswers: sql<boolean>`${r.answers} <> '{}'::jsonb`, product: schema.products.serviceName, woId: w.id, woNo: w.no })
      .from(r).innerJoin(w, eq(w.id, r.workOrderId)).leftJoin(schema.products, eq(schema.products.id, r.productId))
      .where(and(eq(w.companyId, id), eq(r.tenantId, T), isNull(r.deletedAt))).orderBy(desc(r.id)),
    db.select({ id: f.id, name: f.name, original: f.originalName, size: f.size, category: f.category, createdAt: f.createdAt, user: u.name })
      .from(f).leftJoin(u, eq(u.id, f.uploadedBy)).where(and(eq(f.tenantId, T), eq(f.ownerType, "company"), eq(f.ownerId, id), isNull(f.deletedAt))).orderBy(desc(f.id)),
  ]);
  return {
    company: { id: co.id, name: co.name, trade_name: co.tradeTitle || co.name, tax_office: co.taxOffice, tax_number: co.taxNumber, email: co.email, phone: co.phone, address: co.address, website: co.website, is_active: co.isActive },
    branches: branches.map((x) => ({ id: x.id, name: x.name, code: x.code, sgk_registration_no: x.sgkNo, phone: x.phone, email: x.email, city: x.city, district: x.district, postal_code: x.postalCode, address: x.address, is_active: x.isActive, is_headquarters: false })),
    contacts: contacts.map((x) => ({ id: x.id, name: x.name, email: x.email, phone: x.phone, role: x.role, is_active: x.isActive })),
    quotes: offers.map((x) => {
      const st = effectiveStatus(x.status, x.validUntil), m = OFFER_STATUS[st];
      return { id: x.id, offer_number: x.no, status: x.status, branch_name: x.branch ?? "-", company_official: x.contactId && x.contact ? { id: x.contactId, name: x.contact } : null,
        offer_date: formatDate(x.offerDate), created_at: formatDateTime(x.createdAt), total: formatMoney(x.subtotal), badge: { label: m.label, icon: m.icon, cls: b(m.label, m.icon, OFFER_COLOR[st] ?? "gray").cls } };
    }),
    workorders: wos.map((x) => ({ id: x.id, work_order_number: x.no, branch_name: x.branch ?? "-", work_order_date: formatDate(x.openedOn), badge: WO[x.status] ?? GRAY(x.status, "help"), reports_count: x.reports })),
    reports: reports.map((x) => ({ id: x.id, report_number: x.no, product_name: x.product ?? "-", work_order: { id: x.woId, work_order_number: x.woNo }, has_pdf: x.status === "completed", ...reportBadges(x.status, x.result, x.hasAnswers) })),
    files: files.map((x) => ({ id: x.id, name: x.name, file_name: x.original ?? x.name, file_type: ext(x.original ?? x.name), category: x.category ?? "other", formatted_size: size(x.size), user: x.user, created_at: x.createdAt.toISOString() })),
  };
}
export type CompanyDetail = NonNullable<Awaited<ReturnType<typeof companyDetail>>>;
