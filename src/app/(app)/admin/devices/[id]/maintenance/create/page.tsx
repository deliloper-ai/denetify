import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { cihazGetir, kayitFormVerisi } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { RecordForm } from "../record-form";

export const metadata = { title: "Yeni Kayıt" };

/** Orijinal /admin/devices/{id}/maintenance/create (?schedule_id= / ?type=) */
export default async function Page({ params, searchParams }: PageProps<"/admin/devices/[id]/maintenance/create">) {
  const user = await requirePerm("devices.maintenance");
  const device = await cihazGetir(user, Number((await params).id));
  if (!device) notFound();
  const sp = await searchParams;
  const { personel, referans } = await kayitFormVerisi(user, device.id);
  return (
    <>
      <Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name, href: `/admin/devices/${device.id}` }, { label: "Yeni İşlem Kaydı" }]} />
      <RecordForm device={device} personel={personel} referans={referans} kayit={null} ilkTip={String(sp.schedule_id ?? sp.type ?? "")} today={localDate()} />
    </>
  );
}
