import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { aracGetir, kayitlar } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { KayitPaneli } from "../kayit-paneli";

export const metadata = { title: "Araç Kayıtları" };

export default async function Page({ params }: PageProps<"/admin/vehicles/[id]/logs">) {
  const user = await requirePerm("vehicles.logs", "vehicles.view");
  const v = await aracGetir(user, Number((await params).id));
  if (!v) notFound();
  return <><Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: v.plate_number, href: `/admin/vehicles/${v.id}` }, { label: "Kayıtlar" }]} /><KayitPaneli arac={v} kayitlar={await kayitlar(user, v.id)} today={localDate()} canEdit={user.can("vehicles.logs")} /></>;
}
