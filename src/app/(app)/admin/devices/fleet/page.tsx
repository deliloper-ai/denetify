import { requirePerm } from "@/lib/auth/session";
import { filoOzet } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { FleetDashboard } from "./dashboard";

export const metadata = { title: "Olay Takip Yönetimi" };

/** Orijinal /admin/devices/fleet */
export default async function Page() {
  const user = await requirePerm("devices.fleet");
  return <><Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: "Olay Takip Yönetimi" }]} /><FleetDashboard ilk={await filoOzet(user)} /></>;
}
