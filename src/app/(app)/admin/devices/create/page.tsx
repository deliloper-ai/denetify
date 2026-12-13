import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { DeviceForm } from "../form";

export const metadata = { title: "Yeni Cihaz" };

/** Orijinal /admin/devices/create */
export default async function Page() {
  await requirePerm("devices.create");
  return <><Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: "Yeni Cihaz" }]} /><DeviceForm mode="create" today={localDate()} /></>;
}
