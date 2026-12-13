import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { DokumanSayfa } from "@/components/dokumanlar/sayfa";
import { DOK_LISTE_HTML, DOK_LISTE_KOK } from "@/components/dokumanlar/sablon";

export const metadata: Metadata = { title: "Dokümantasyonlar" };

export default async function Page() {
  await requirePerm("documentations.view");
  return <DokumanSayfa ad="liste" kok={DOK_LISTE_KOK} html={DOK_LISTE_HTML} />;
}
