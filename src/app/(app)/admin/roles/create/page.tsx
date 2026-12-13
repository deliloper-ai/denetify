import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { tumIzinler } from "@/lib/rol-api";
import { RolSayfa } from "@/components/roller/sayfa";
import { ROL_OLUSTUR_HTML, ROL_OLUSTUR_KOK } from "@/components/roller/sablon";

export const metadata: Metadata = { title: "Yeni Rol Ekle" };

export default async function Page() {
  await requirePerm("roles.create");
  return <RolSayfa ad="olustur" kok={ROL_OLUSTUR_KOK} html={ROL_OLUSTUR_HTML} veri={{ izinler: (await tumIzinler()).liste }} />;
}
