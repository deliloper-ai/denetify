import { requirePerm } from "@/lib/auth/session";
import { filoOzet } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { VehicleFleet } from "./dashboard";

export const metadata = { title: "Filo Yönetimi" };

/** Orijinal /admin/vehicles/fleet */
export default async function Page() {
  const user = await requirePerm("vehicles.view");
  return <><Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: "Filo Yönetimi" }]} /><VehicleFleet ilk={await filoOzet(user)} /></>;
}
