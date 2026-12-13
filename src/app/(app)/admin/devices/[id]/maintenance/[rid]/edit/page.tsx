import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { cihazGetir, kayitFormVerisi, kayitGetir } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { RecordForm } from "../../record-form";

export const metadata = { title: "Yeni Kayıt" };

/** Orijinal /admin/devices/{id}/maintenance/{rid}/edit */
export default async function Page({ params }: PageProps<"/admin/devices/[id]/maintenance/[rid]/edit">) {
  const user = await requirePerm("devices.maintenance");
  const p = await params;
  const device = await cihazGetir(user, Number(p.id));
  const kayit = await kayitGetir(user, Number(p.rid));
  if (!device || !kayit || kayit.device_id !== device.id) notFound();
  const { personel, referans } = await kayitFormVerisi(user, device.id);
  return (
    <>
      <Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name, href: `/admin/devices/${device.id}` }, { label: "İşlem Geçmişi", href: `/admin/devices/${device.id}/maintenance` }, { label: "Düzenle" }]} />
      <RecordForm device={device} personel={personel} referans={referans} kayit={kayit} ilkTip={kayit.record_type} today={localDate()} />
    </>
  );
}
