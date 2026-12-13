import { requirePerm } from "@/lib/auth/session";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { OfferForm } from "../form";
import { offerFormData } from "../form-data";

export const metadata = { title: "Yeni Teklif" };

export default async function Page({ searchParams }: PageProps<"/admin/offers/create">) {
  const user = await requirePerm("offers.create");
  const company = Number((await searchParams).company) || undefined;
  const d = await offerFormData(user.tenantId);
  return (
    <>
      <PageHeader title="Yeni Teklif Oluştur" icon="add_circle" description="Müşteri ve ürün bilgilerini girerek teklif oluşturun" back={false} cls={{ card: "bg-surface-0 shadow rounded-lg p-6", h1: "text-2xl font-bold text-text-primary flex items-center" }}
        crumbs={[{ label: "Teklifler", href: "/admin/offers", muted: true }, { label: "Yeni Teklif" }]} actions={<BackBtn />} />
      <OfferForm {...d} presetCompany={company} />
    </>
  );
}

const BackBtn = () => <Link href="/admin/offers" className="inline-flex items-center px-4 py-2 border border-surface-200 rounded-lg text-sm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600"><span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>;
