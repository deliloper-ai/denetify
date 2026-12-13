import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { cihazGetir, kayitListe } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { MaintenanceTimeline } from "./timeline";

export const metadata = { title: "Cihaz İzlenebilirlik Ağacı" };

/** Orijinal /admin/devices/{id}/maintenance (Cihaz İzlenebilirlik Ağacı) */
export default async function Page({ params, searchParams }: PageProps<"/admin/devices/[id]/maintenance">) {
  const user = await requirePerm("devices.view");
  const device = await cihazGetir(user, Number((await params).id));
  if (!device) notFound();
  const t = String((await searchParams).type ?? "");
  const tip = ["maintenance", "verification", "calibration"].includes(t) ? t : "";
  const ilk = await kayitListe(user, { device_id: String(device.id), per_page: "10", page: "1", record_type: tip });
  const lastDates = Object.fromEntries(device.schedules.map((s) => [s.type, s.last_date]));
  return (
    <>
      <Crumbs items={[{ label: "Cihazlar", href: "/admin/devices" }, { label: device.name, href: `/admin/devices/${device.id}` }, { label: "İşlem Geçmişi" }]} />
      <MaintenanceTimeline device={device} lastDates={lastDates} ilk={ilk} initialType={tip} canCertificate={user.can("devices.maintenance")} />
    </>
  );
}
