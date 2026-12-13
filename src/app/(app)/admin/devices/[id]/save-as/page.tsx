import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { DeviceForm } from "../../form";
import { formCihazi } from "../../load";

export const metadata = { title: "Cihaz Kopyala" };

/** Orijinal /admin/devices/{id}/save-as (Farklı Kaydet → yeni cihaz) */
export default async function Page({ params }: PageProps<"/admin/devices/[id]/save-as">) {
  const user = await requirePerm("devices.create");
  const { device, periyot } = await formCihazi(user, Number((await params).id));
  return <><Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name, href: `/admin/devices/${device.id}` }, { label: "Kopyala" }]} /><DeviceForm mode="save-as" device={device} periyot={periyot} today={localDate()} /></>;
}
