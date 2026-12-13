import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { IsgAyarlar } from "@/components/isg-katip/ayarlar";

export const metadata: Metadata = { title: "İSG Katip Ayarları" };

export default async function Page() {
  await requirePerm("isg_katip.settings");
  return <IsgAyarlar />;
}
