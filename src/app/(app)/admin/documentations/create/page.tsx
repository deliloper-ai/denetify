import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { DokumanSayfa } from "@/components/dokumanlar/sayfa";
import { DOK_OLUSTUR_HTML, DOK_OLUSTUR_KOK } from "@/components/dokumanlar/sablon";

export const metadata: Metadata = { title: "Yeni Dokümantasyon" };

export default async function Page() {
  await requirePerm("documentations.create");
  return <DokumanSayfa ad="olustur" kok={DOK_OLUSTUR_KOK} html={DOK_OLUSTUR_HTML} />;
}
