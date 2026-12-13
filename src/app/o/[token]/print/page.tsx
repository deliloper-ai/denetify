import { notFound } from "next/navigation";
import { loadOffer } from "@/lib/offers";
import { auditOnce as audit } from "@/lib/audit";
import { OfferDocument } from "@/components/offers/offer-document";
import { PrintBar } from "@/app/print/print-button";

export const metadata = { title: "Fiyat Teklifi", robots: { index: false } };

export default async function Page({ params }: PageProps<"/o/[token]/print">) {
  const data = await loadOffer({ token: (await params).token });
  if (!data) notFound();
  await audit({ tenantId: data.offer.tenantId, entityType: "offer", entityId: data.offer.id, action: "downloaded", actorType: "customer" });
  return (<div className="min-h-screen bg-neutral-300 pb-10 print:bg-white"><PrintBar title={data.offer.no} /><OfferDocument data={data} /></div>);
}
