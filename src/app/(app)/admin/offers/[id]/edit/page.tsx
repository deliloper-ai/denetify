import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata = { title: "Teklif Düzenle" };
import { requirePerm } from "@/lib/auth/session";
import { loadOffer } from "@/lib/offers";
import { localDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { OfferForm } from "../../form";
import { offerFormData } from "../../form-data";
import { companyContext } from "../../actions";

export default async function Page({ params, searchParams }: PageProps<"/admin/offers/[id]/edit">) {
  const saveAs = (await searchParams).save_as === "1";
  const user = await requirePerm(saveAs ? "offers.duplicate" : "offers.update");
  const id = Number((await params).id);
  const data = await loadOffer({ id, tenantId: user.tenantId });
  if (!data) notFound();
  const [d, ctx] = await Promise.all([offerFormData(user.tenantId), companyContext(data.offer.companyId)]);
  const o = data.offer;
  return (
    <>
      <PageHeader title={saveAs ? "Teklif Kopyala" : "Teklif Düzenle"} icon={saveAs ? "content_copy" : "edit"} description={saveAs ? `${o.no} numaralı tekliften yeni teklif oluşturun` : "Teklif bilgilerini güncelleyin"} back={false} cls={{ card: "bg-surface-0 shadow rounded-lg p-6", h1: "text-2xl font-bold text-text-primary flex items-center" }}
        crumbs={[{ label: "Teklifler", href: "/admin/offers", muted: true }, { label: saveAs ? "Teklif Kopyala" : "Teklif Düzenle" }]}
        actions={<Link href="/admin/offers" className="inline-flex items-center px-4 py-2 border border-surface-200 rounded-lg text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600"><span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>} />
      <OfferForm {...d} saveAs={saveAs} initialCtx={ctx} init={{
        id, companyId: o.companyId, branchId: o.branchId, contactUserId: o.contactUserId,
        offerDate: saveAs ? localDate() : o.offerDate, validUntil: o.validUntil, templateId: o.templateId,
        discountType: o.discountType as "percent" | "amount", discountValue: Number(o.discountValue), transportCost: Number(o.transportCost),
        showVat: o.showVat, notes: o.notes,
        items: data.items.map((i) => ({
          key: String(i.id), productId: i.productId, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths,
          quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice), extraPointPrice: Number(i.extraPointPrice), taxRate: Number(i.taxRate),
        })),
      }} />
    </>
  );
}
