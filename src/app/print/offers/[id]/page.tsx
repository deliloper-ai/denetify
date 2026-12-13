import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { loadOffer } from "@/lib/offers";
import { audit } from "@/lib/audit";
import { OfferDocument } from "@/components/offers/offer-document";
import { PrintBar } from "../../print-button";

export const metadata = { title: "Teklif PDF" };

export default async function Page({ params }: PageProps<"/print/offers/[id]">) {
  const user = await requirePerm("offers.view", "offers.view_own");
  const id = Number((await params).id);
  const data = await loadOffer({ id, tenantId: user.tenantId });
  if (!data) notFound();
  await audit({ tenantId: user.tenantId, entityType: "offer", entityId: id, action: "pdf_opened", actorUserId: user.id });
  return (<><PrintBar title={`${data.offer.no} — ${data.company.name}`} /><OfferDocument data={data} /></>);
}
