import { requirePerm } from "@/lib/auth/session";
import { ayarlarHepsi } from "@/lib/system-settings";
import { Ayarlar } from "./ayarlar";

export const metadata = { title: "Sistem Ayarları" };

export default async function Page() {
  const u = await requirePerm("settings.view");
  return <Ayarlar allSettings={await ayarlarHepsi(u.tenantId)} />;
}
