import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { VehicleForm } from "../form";

export const metadata = { title: "Yeni Araç" };

/** Orijinal /admin/vehicles/create */
export default async function Page() {
  await requirePerm("vehicles.create");
  return <><Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: "Yeni Araç" }]} /><VehicleForm maxYil={new Date().getFullYear() + 1} /></>;
}
