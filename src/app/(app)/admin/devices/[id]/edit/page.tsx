import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { DeviceForm } from "../../form";
import { formCihazi } from "../../load";

export const metadata = { title: "Cihaz Düzenle" };

/** Orijinal /admin/devices/{id}/edit */
export default async function Page({ params }: PageProps<"/admin/devices/[id]/edit">) {
  const user = await requirePerm("devices.update");
  const { device, periyot } = await formCihazi(user, Number((await params).id));
  return <><Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name, href: `/admin/devices/${device.id}` }, { label: "Düzenle" }]} /><DeviceForm mode="edit" device={device} periyot={periyot} today={localDate()} /></>;
}
