import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { loadOffer } from "@/lib/offers";
import { OFFER_STATUS, effectiveStatus } from "@/lib/offer-status";
import { formatDate } from "@/lib/utils";
import { Crumbs } from "@/components/ui/page-header";
import { History, historyRows } from "@/components/history";

export async function generateMetadata({ params }: PageProps<"/admin/offers/[id]/history">) {
  const user = await requirePerm("offers.view", "offers.view_own");
  const d = await loadOffer({ id: Number((await params).id), tenantId: user.tenantId });
  return { title: d ? `İşlem Geçmişi | ${d.offer.no}` : "İşlem Geçmişi" };
}
const tl = (n: number) => `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} TL`;
const Row = ({ k, v, trunc }: { k: string; v: React.ReactNode; trunc?: boolean }) => (
  <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-text-muted">{k}</dt><dd className={trunc ? "max-w-[55%] truncate text-right font-semibold text-text-primary" : "font-semibold text-text-primary"}>{v}</dd></div>);

export default async function Page({ params }: PageProps<"/admin/offers/[id]/history">) {
  const user = await requirePerm("offers.view", "offers.view_own");
  const id = Number((await params).id);
  const data = await loadOffer({ id, tenantId: user.tenantId });
  if (!data || (!user.can("offers.view") && data.offer.preparedBy !== user.id)) notFound();
  const { offer: o, company, totals } = data;
  const st = OFFER_STATUS[effectiveStatus(o.status, o.validUntil)];
  const rows = await historyRows(user.tenantId, "offer", id);
  const n = (a: string) => rows.filter((r) => r.log.action === a).reduce((s, r) => s + r.times, 0);
  const stats: [string, string, string, number, boolean?][] = [
    ["send", "text-blue-500", "Gönderim", n("email_sent")], ["drafts", "text-amber-600", "E-posta açıldı", n("email_opened"), true],
    ["ads_click", "text-emerald-500", "Bağlantı tıklandı", n("link_clicked")], ["visibility", "text-emerald-500", "Görüntülendi", n("viewed")],
    ["download", "text-indigo-500", "İndirildi", n("downloaded")],
  ];
  const card = "rounded border border-surface-200 bg-surface-0 p-6 shadow-sm";
  return (
    <div className="space-y-6 pb-10">
      <Crumbs items={[{ label: "Teklifler", href: "/admin/offers", muted: true }, { label: o.no, href: `/admin/offers/${id}` }, { label: "İşlem Geçmişi" }]} />
      <div className="rounded border border-surface-200 bg-surface-0 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow"><span className="material-icons text-[26px]">timeline</span></div>
            <div className="min-w-0"><h1 className="truncate text-xl font-semibold text-text-primary">İşlem Geçmişi</h1><p className="truncate text-sm text-text-muted">{o.no} · {company.name}</p></div>
          </div>
          <Link href={`/admin/offers/${id}`} className="inline-flex flex-shrink-0 items-center gap-1.5 rounded border border-surface-200 bg-surface-0 px-4 py-2 text-sm font-medium text-text-secondary hover:bg-surface-50"><span className="material-icons text-base">arrow_back</span> Teklife Dön</Link>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <div className={card}>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary"><span className="material-icons text-base text-blue-600">info</span> Teklif Özeti</h3>
            <div className="mb-4"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${st.cls}`}>{st.label}</span></div>
            <dl className="divide-y divide-surface-200 text-sm">
              <Row k="Teklif No" v={o.no} /><Row k="Firma" v={company.name} trunc /><Row k="Yetkili" v={data.contactName ?? "—"} trunc />
              <Row k="KDV hariç tutar" v={tl(totals.subtotal)} /><Row k="Genel toplam" v={tl(totals.total)} />
              <Row k="Teklif Tarihi" v={formatDate(o.offerDate)} /><Row k="Hazırlayan" v={data.preparerName ?? "—"} trunc />
            </dl>
          </div>
          <div className={card}>
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-text-primary"><span className="material-icons text-base text-emerald-600">insights</span> Müşteri Etkileşimi</h3>
            <dl className="space-y-2.5 text-sm">{stats.map(([ic, c, l, v, approx]) => (
              <div key={l} className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-text-muted"><span className={`material-icons text-[16px] ${c}`}>{ic}</span>{l}{approx && <span className="text-[10px]">(yaklaşık)</span>}</dt>
                <dd className="font-semibold text-text-primary">{v}</dd></div>))}</dl>
          </div>
        </div>
        <div className="lg:col-span-2">
          <div className={card}>
            <h3 className="mb-6 flex items-center gap-2 text-sm font-semibold text-text-primary"><span className="material-icons text-base text-slate-600">history</span> İşlem Akışı <span className="ml-auto text-xs font-normal text-text-muted">{rows.length} kayıt</span></h3>
            <History bare tenantId={user.tenantId} entityType="offer" entityId={id} rows={rows} />
            <div className="mt-5 border-t border-surface-200 pt-4">
              <p className="text-[11px] leading-relaxed text-text-muted"><span className="material-icons align-middle text-[13px]">info</span> <strong>Bağlantıya tıklandı</strong>, <strong>görüntülendi</strong>, <strong>indirildi</strong>, <strong>onaylandı/reddedildi</strong> kayıtları kesindir — sunucuya gelen gerçek isteklerdir. <strong>E-posta açıldı</strong> ise yaklaşıktır. Karar verirken tıklama kaydına güvenin.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
