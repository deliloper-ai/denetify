import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { aracListe } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { VehicleList } from "./list";

export const metadata: Metadata = { title: "Araçlar" };

/** Orijinal /admin/vehicles */
export default async function Page() {
  const user = await requirePerm("vehicles.view");
  return <><Crumbs items={[{ label: "Araçlar" }]} /><VehicleList initial={await aracListe(user, { start: "0", length: "25", draw: "1" })} /></>;
}
