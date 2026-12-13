import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { RolSayfa } from "@/components/roller/sayfa";
import { ROL_LISTE_HTML, ROL_LISTE_KOK } from "@/components/roller/sablon";

export const metadata: Metadata = { title: "Yetki İşlemleri" };

export default async function Page() {
  await requirePerm("roles.view");
  return <RolSayfa ad="liste" kok={ROL_LISTE_KOK} html={ROL_LISTE_HTML} />;
}
