import { requirePerm } from "@/lib/auth/session";
import { TeklifTaslakDuzen } from "@/components/teklif-taslak/duzenleyici";
import { otDuzenVerisi } from "@/lib/teklif-taslak-sayfa";

export const metadata = { title: "Teklif Taslağı Düzenle" };

/** Orijinal /admin/offer-templates/[id]/edit (Blade + templateEditor) */
export default async function Page(props: PageProps<"/admin/offer-templates/[id]/edit">) {
  const u = await requirePerm("offer_templates.update");
  return <TeklifTaslakDuzen v={await otDuzenVerisi(u.tenantId, "edit", (await props.params).id)} />;
}
