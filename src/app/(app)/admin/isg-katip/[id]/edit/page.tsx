import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { sozlesmeGetir, sozlesmeJson } from "@/lib/isg-katip-api";
import { ISG_DUZENLE_HTML } from "@/components/isg-katip/duzenle-sablon";
import { IsgDuzenle } from "@/components/isg-katip/duzenle";

export const metadata: Metadata = { title: "Sözleşme Düzenle" };

const kac = (s: string) => s.replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);

export default async function Page({ params }: PageProps<"/admin/isg-katip/[id]/edit">) {
  const user = await requirePerm("isg_katip.update");
  const r = await sozlesmeGetir(user.tenantId, Number((await params).id));
  if (!r) notFound();
  const html = ISG_DUZENLE_HTML.replace("__ID__", String(r.id)).replace("__NO__", kac(r.contractNo));
  return <IsgDuzenle html={html} contract={sozlesmeJson(r)} baslangic={r.startDate} bitis={r.endDate} />;
}
