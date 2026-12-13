import { requirePerm } from "@/lib/auth/session";
import { TeklifTaslakDuzen } from "@/components/teklif-taslak/duzenleyici";
import { otDuzenVerisi } from "@/lib/teklif-taslak-sayfa";

export const metadata = { title: "Yeni Teklif Taslağı" };

/** Orijinal /admin/offer-templates/create (Blade + templateEditor) */
export default async function Page() {
  const u = await requirePerm("offer_templates.create");
  return <TeklifTaslakDuzen v={await otDuzenVerisi(u.tenantId, "create")} />;
}
