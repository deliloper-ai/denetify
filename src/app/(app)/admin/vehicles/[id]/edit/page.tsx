import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { aracGetir } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { VehicleForm } from "../../form";

export const metadata = { title: "Araç Düzenle" };

export default async function Page({ params }: PageProps<"/admin/vehicles/[id]/edit">) {
  const user = await requirePerm("vehicles.update");
  const arac = await aracGetir(user, Number((await params).id));
  if (!arac) notFound();
  return <><Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: arac.plate_number, href: `/admin/vehicles/${arac.id}` }, { label: "Düzenle" }]} /><VehicleForm arac={arac} maxYil={new Date().getFullYear() + 1} /></>;
}
