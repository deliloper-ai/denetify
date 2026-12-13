import { SendEmailModal } from "./send-email-modal";
import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, gte, ilike, inArray, isNull, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { listParams } from "@/lib/action";
import { OFFER_STATUS, effectiveStatus } from "@/lib/offer-status";
import { formatDate, formatDateTime, formatMoney, localDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { DEmpty, DFh, DTable, DTd, DTh, dBody, dFilterRow, dHead, dRow } from "@/components/ui/data-table";
import { FILTER_INPUT_MD, FILTER_SELECT_MD, SelectFilter, TextFilter } from "@/components/ui/col-filter";
import { RowMenu, type MenuItem } from "@/components/ui/row-menu";
import { deleteOffer, setOfferStatus } from "./actions";

export const metadata: Metadata = { title: "Teklifler" };
const FILTERS = ["no", "company", "contact", "preparer", "from", "to", "status", "min", "max"];

export default async function Page({ searchParams }: PageProps<"/admin/offers">) {
  const user = await requirePerm("offers.view", "offers.view_own");
  const { page, pageSize, offset, s } = listParams(await searchParams);
  const T = user.tenantId, o = schema.offers;
  const contact = alias(schema.users, "contact"), prep = alias(schema.users, "prep");
  const f = Object.fromEntries(FILTERS.map((k) => [k, s(k)])) as Record<string, string | undefined>;
  const today = localDate();
  const where = and(
    eq(o.tenantId, T), isNull(o.deletedAt),
    !user.can("offers.view") ? eq(o.preparedBy, user.id) : undefined,
    f.no ? ilike(o.no, `%${f.no}%`) : undefined, f.company ? ilike(schema.companies.name, `%${f.company}%`) : undefined,
    f.contact ? ilike(contact.name, `%${f.contact}%`) : undefined, f.preparer ? ilike(prep.name, `%${f.preparer}%`) : undefined,
    f.from ? gte(o.offerDate, f.from) : undefined, f.to ? lte(o.offerDate, f.to) : undefined,
    f.status === "expired" ? and(eq(o.status, "sent"), lte(o.validUntil, today)) : f.status === "sent" ? and(eq(o.status, "sent"), gte(o.validUntil, today))
      : f.status ? eq(o.status, f.status as "draft") : undefined,
    f.min ? gte(o.subtotal, f.min) : undefined, f.max ? lte(o.subtotal, f.max) : undefined,
  );
  const base = db.select({ o, company: schema.companies.name, contact: contact.name, preparer: prep.name }).from(o)
    .innerJoin(schema.companies, eq(schema.companies.id, o.companyId)).leftJoin(contact, eq(contact.id, o.contactUserId)).leftJoin(prep, eq(prep.id, o.preparedBy));
  const [rows, [{ total }]] = await Promise.all([
    base.where(where).orderBy(desc(o.id)).limit(pageSize).offset(offset),
    db.select({ total: count() }).from(o).innerJoin(schema.companies, eq(schema.companies.id, o.companyId))
      .leftJoin(contact, eq(contact.id, o.contactUserId)).leftJoin(prep, eq(prep.id, o.preparedBy)).where(where),
  ]);
  const wos = rows.length ? await db.select({ id: schema.workOrders.id, no: schema.workOrders.no, offerId: schema.workOrders.offerId }).from(schema.workOrders)
    .where(and(inArray(schema.workOrders.offerId, rows.map((r) => r.o.id)), isNull(schema.workOrders.deletedAt))) : [];

  const menu = (r: (typeof rows)[number]): MenuItem[] => {
    const id = r.o.id, st = r.o.status;
    const items: MenuItem[] = [
      { href: `/admin/offers/${id}`, icon: "visibility", label: "Görüntüle", iconClass: "text-blue-600" },
      { href: `/admin/offers/${id}/pdf/download`, icon: "picture_as_pdf", label: "PDF İndir", iconClass: "text-red-600", hover: "hover:bg-red-50", target: "_blank" },
      { href: `/admin/offers/${id}/history`, icon: "history", label: "İşlem Geçmişi", iconClass: "text-purple-600", hover: "hover:bg-purple-50" },
    ];
    if (user.can("offers.update")) items.push({ href: `/admin/offers/${id}/edit`, icon: "edit", label: "Düzenle", iconClass: "text-amber-600" });
    if (user.can("offers.duplicate")) items.push({ href: `/admin/offers/${id}/duplicate`, icon: "content_copy", label: "Kopyala", iconClass: "text-orange-600", hover: "hover:bg-orange-50" });
    if (user.can("work_orders.create") && st === "approved") items.push({ href: `/admin/work-orders/create?from_offer_id=${id}`, icon: "assignment_add", label: "İş Emrine Dönüştür", iconClass: "text-green-600", hover: "hover:bg-green-50" });
    // orijinal: başlık (k7) · Mail Gönder (taslak/gönderildi) · Onayla/Reddet (taslak/gönderildi) · Taslağa Al (taslak değilse)
    if (user.can("offers.update") || user.can("offers.send")) items.push({ kind: "divider" }, { kind: "heading", label: "Durum Değiştir" });
    if (user.can("offers.send") && (st === "draft" || st === "sent")) items.push({ kind: "event", event: "offer-send", detail: { id, no: r.o.no, company: r.company }, icon: "email", label: "Mail Gönder", iconClass: "text-blue-600" });
    if (user.can("offers.update")) {
      if (st === "draft" || st === "sent") {
        items.push({ kind: "action", run: setOfferStatus.bind(null, id, "approved"), icon: "check_circle", label: "Onayla", iconClass: "text-green-600", hover: "hover:bg-green-50", success: "Teklif onaylandı." });
        items.push({ kind: "action", run: setOfferStatus.bind(null, id, "rejected"), icon: "cancel", label: "Reddet", iconClass: "text-red-600", hover: "hover:bg-red-50", success: "Teklif reddedildi" });
      }
      if (st !== "draft") items.push({ kind: "action", run: setOfferStatus.bind(null, id, "draft"), icon: "undo", label: "Taslağa Al", iconClass: "text-amber-600", hover: "hover:bg-amber-50", success: "Teklif taslağa alındı",
        confirm: { title: "Teklifi taslağa al", text: "Teklif yeniden düzenlenebilir hâle gelir; müşteriye gönderilmiş onay bağlantıları geçersiz olur. Devam edilsin mi?", ok: "Taslağa Al", cancel: "İptal", tone: "warning" } });
    }
    if (user.can("offers.delete")) items.push({ kind: "divider" }, { kind: "action", run: deleteOffer.bind(null, id), icon: "delete", label: "Sil", danger: true, success: "Teklif başarıyla silindi.",
      confirm: { title: "Teklifi Sil", text: "Bu teklifi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.", ok: "Sil", cancel: "İptal", tone: "danger" } });
    return items;
  };

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Teklifler" icon="request_quote" description="Teklif oluşturun ve yönetin"
        cls={{ wrap: "", card: "bg-surface-0 shadow rounded-lg p-6", row: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4", left: "min-w-0", h1: "text-2xl font-bold text-text-primary flex items-center", right: "shrink-0" }}
        actions={user.can("offers.create") && <Link href="/admin/offers/create" className="hidden sm:inline-flex bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg items-center transition-colors text-sm font-medium"><svg aria-hidden="true" className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg> Yeni Teklif </Link>} />
      <div>
      <DTable filterKeys={FILTERS} pager={{ page, pageSize, total, params: f }}>
        <thead className={dHead}>
          <tr>
            <DTh className="min-w-[130px]">Teklif No</DTh><DTh>Firma</DTh><DTh className="hidden min-w-[150px] lg:table-cell">Yetkili</DTh><DTh className="hidden 2xl:table-cell">Hazırlayan</DTh>
            <DTh className="hidden text-center lg:table-cell">Tarih</DTh><DTh className="text-center">Durum</DTh><DTh className="text-center" sub="KDV dahil">Tutar</DTh>
            <DTh className="sticky right-0 w-16 bg-surface-50 text-right">İşlemler</DTh>
          </tr>
          <tr className={dFilterRow}>
            <DFh><TextFilter cls={FILTER_INPUT_MD} name="no" placeholder="Teklif no" /></DFh><DFh><TextFilter cls={FILTER_INPUT_MD} name="company" placeholder="Firma" /></DFh>
            <DFh className="hidden lg:table-cell"><TextFilter cls={FILTER_INPUT_MD} name="contact" placeholder="Yetkili" /></DFh><DFh className="hidden 2xl:table-cell"><TextFilter cls={FILTER_INPUT_MD} name="preparer" placeholder="Hazırlayan" /></DFh>
            <DFh className="hidden text-center lg:table-cell"><div className="mx-auto grid max-w-[260px] grid-cols-2 gap-1"><TextFilter cls={FILTER_INPUT_MD} type="date" name="from" title="Başlangıç tarihi" /><TextFilter cls={FILTER_INPUT_MD} type="date" name="to" title="Bitiş tarihi" /></div></DFh>
            <DFh><SelectFilter cls={FILTER_SELECT_MD} name="status" className="mx-auto max-w-[145px]" options={Object.entries(OFFER_STATUS).map(([value, v]) => ({ value, label: v.label }))} /></DFh>
            <DFh className="min-w-[170px] text-center"><div className="mx-auto grid max-w-[220px] grid-cols-2 gap-1"><TextFilter cls={FILTER_INPUT_MD} type="number" name="min" placeholder="Min (KDV hariç)" title="KDV hariç tutar" /><TextFilter cls={FILTER_INPUT_MD} type="number" name="max" placeholder="Max (KDV hariç)" title="KDV hariç tutar" /></div></DFh>
            <DFh className="sticky right-0 bg-surface-50" />
          </tr>
        </thead>
        <tbody className={dBody}>
          {rows.length === 0 && <DEmpty cols={8} icon="description" title="Teklif bulunamadı" />}
          {rows.map((r) => {
            const st = OFFER_STATUS[effectiveStatus(r.o.status, r.o.validUntil)];
            const wo = wos.find((w) => w.offerId === r.o.id);
            return (
              <tr key={r.o.id} className={dRow}>
                <DTd className="min-w-[160px]"><div className="flex min-w-0 items-center"><span className="material-icons text-brand-600 dark:text-brand-400 mr-2 text-[20px] flex-shrink-0" aria-hidden="true">description</span>
                  <div className="min-w-0"><div className="text-sm font-medium text-text-primary whitespace-nowrap" title={r.o.no}>{r.o.no}</div></div></div></DTd>
                <DTd><Link href={`/admin/companies/${r.o.companyId}`} className="block truncate text-sm text-brand-600 hover:underline" title={r.company}>{r.company}</Link></DTd>
                <DTd className="hidden lg:table-cell">{r.contact ? <Link href={`/admin/companies-users/${r.o.contactUserId}`} className="block truncate text-sm text-brand-600 hover:underline">{r.contact}</Link> : <span className="text-text-muted">—</span>}</DTd>
                <DTd className="hidden max-w-0 2xl:table-cell">{r.preparer ? <Link href={`/admin/users/${r.o.preparedBy}`} className="block truncate text-sm text-brand-600 hover:underline">{r.preparer}</Link> : "—"}</DTd>
                <DTd className="hidden whitespace-nowrap text-center lg:table-cell"><div className="text-[13px] text-text-primary">{formatDate(r.o.offerDate)}</div><div className="text-[10px] font-bold uppercase text-text-muted">{formatDateTime(r.o.createdAt)}</div></DTd>
                <DTd className="text-center"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${st.cls}`}><span className="material-icons text-[14px]">{st.icon}</span><span>{st.label}</span></span></DTd>
                <DTd className="text-center"><div className="mx-auto max-w-[140px] truncate text-sm font-bold text-brand-600" title={`${formatMoney(r.o.total)} (KDV dahil)`}>{formatMoney(r.o.total)}</div></DTd>
                <DTd className="sticky right-0 z-10 bg-surface-0 text-right"><div className="inline-flex items-center text-left">
                  {wo && <Link href={`/admin/work-orders/${wo.id}`} title="İş emrini aç" className="mr-1 inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-brand-600 hover:bg-surface-100"><span className="material-icons text-base">open_in_new</span><span className="hidden xl:inline">{wo.no}</span></Link>}
                  <RowMenu items={menu(r)} />
                </div></DTd>
              </tr>
            );
          })}
        </tbody>
      </DTable>
      </div>
      <SendEmailModal />
    </div>
  );
}
