import { requirePerm } from "@/lib/auth/session";
import { TeklifTaslakDuzen } from "@/components/teklif-taslak/duzenleyici";
import { otDuzenVerisi } from "@/lib/teklif-taslak-sayfa";

export const metadata = { title: "Teklif Taslağı Kopyala" };

/** Orijinal /admin/offer-templates/[id]/save-as (Blade + templateEditor) */
export default async function Page(props: PageProps<"/admin/offer-templates/[id]/save-as">) {
  const u = await requirePerm("offer_templates.create");
  return <TeklifTaslakDuzen v={await otDuzenVerisi(u.tenantId, "save-as", (await props.params).id)} />;
}
