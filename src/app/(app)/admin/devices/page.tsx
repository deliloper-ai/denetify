import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { cihazListe } from "@/lib/devices";
import { Crumbs } from "@/components/ui/page-header";
import { DeviceList } from "./list";

export const metadata: Metadata = { title: "Cihazlar" };

/** Orijinal /admin/devices — ilk sayfa sunucuda hazırlanır, sonra /api/devices ile yenilenir */
export default async function Page() {
  const user = await requirePerm("devices.view");
  const initial = await cihazListe(user, { start: "0", length: "25", draw: "1" });
  const can = { create: user.can("devices.create"), update: user.can("devices.update"), del: user.can("devices.delete"), maint: user.can("devices.maintenance"), fleet: user.can("devices.fleet") };
  return <><Crumbs items={[{ label: "Cihazlar" }]} /><DeviceList initial={initial} can={can} /></>;
}
