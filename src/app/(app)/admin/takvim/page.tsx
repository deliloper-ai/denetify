import { Crumbs } from "@/components/ui/page-header";
import { requirePerm } from "@/lib/auth/session";
import { TakvimSayfa } from "./takvim";
import "./takvim.css";

export const metadata = { title: "Takvim" };

/** Orijinal /admin/takvim — varsayılan katmanlar sunucudan gelir (cihaz/araç kapalı) */
const VARSAYILAN = ["tatiller", "izinler", "is_emirleri", "etkinlikler", "offer_renewal", "offer_decision", "work_order_due", "next_inspection", "report_pending"];

export default async function Page() {
  const user = await requirePerm("calendar.view");
  return <><Crumbs items={[{ label: "Takvim" }]} /><TakvimSayfa varsayilanKatmanlar={VARSAYILAN} paletYonetebilir={user.can("calendar.manage")} /></>;
}
