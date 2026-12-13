import { requirePerm } from "@/lib/auth/session";
import { bootVerisi } from "@/lib/route-planner";
import { Crumbs } from "@/components/ui/page-header";
import { RoutePlanner } from "./planner";
import "./route-planner.css";

export const metadata = { title: "Yol Planlayıcı" };

/** Orijinal /admin/route-planner — routePlanner({savedLat, savedLon, savedLabel, preferredVehicleId, preferredDriverId, optimization, vehicles, initialStops}) */
export default async function Page() {
  const user = await requirePerm("route_planner.view");
  return <><Crumbs items={[{ label: "Yol Planlayıcı" }]} /><RoutePlanner boot={await bootVerisi(user)} /></>;
}
