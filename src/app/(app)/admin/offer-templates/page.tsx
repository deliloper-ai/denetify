import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { TeklifTaslakListe } from "@/components/teklif-taslak/liste";

export const metadata: Metadata = { title: "Teklif Taslakları" };

export default async function Page() {
  await requirePerm("offer_templates.view");
  return <TeklifTaslakListe />;
}
