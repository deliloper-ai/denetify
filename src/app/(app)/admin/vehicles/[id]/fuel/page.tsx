import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { aracGetir, yakitlar } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { localDate } from "@/lib/utils";
import { YakitPaneli } from "../kayit-paneli";

export const metadata = { title: "Araç Yakıt Kayıtları" };

export default async function Page({ params }: PageProps<"/admin/vehicles/[id]/fuel">) {
  const user = await requirePerm("vehicles.fuel.view");
  const v = await aracGetir(user, Number((await params).id));
  if (!v) notFound();
  return <><Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: v.plate_number, href: `/admin/vehicles/${v.id}` }, { label: "Yakıt" }]} /><YakitPaneli arac={v} yakitlar={await yakitlar(user, v.id)} today={localDate()} canEdit={user.can("vehicles.fuel.manage")} /></>;
}
