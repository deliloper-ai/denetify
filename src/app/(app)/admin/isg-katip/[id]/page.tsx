import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { sozlesmeGetir, sozlesmeJson } from "@/lib/isg-katip-api";
import { ISG_DETAY_HTML, ISG_IS_EMRI_DUGME } from "@/components/isg-katip/detay-sablon";
import { IsgDetay } from "@/components/isg-katip/detay";

export const metadata: Metadata = { title: "Sözleşme Detayı" };

export default async function Page({ params }: PageProps<"/admin/isg-katip/[id]">) {
  const user = await requirePerm("isg_katip.view");
  const r = await sozlesmeGetir(user.tenantId, Number((await params).id));
  if (!r) notFound();
  const html = ISG_DETAY_HTML.replace("__ID__", String(r.id))
    .replace("__IS_EMRI__", r.status === "ongoing" ? ISG_IS_EMRI_DUGME.replace("__SOZLESME_NO__", encodeURIComponent(r.contractNo)) : "");
  return <IsgDetay html={html} contract={sozlesmeJson(r)} />;
}
