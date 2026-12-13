import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { RaporTaslakListe } from "@/components/rapor-taslak/liste";

export const metadata: Metadata = { title: "Rapor Taslakları" };

export default async function Page() {
  await requirePerm("report_templates.view");
  return <RaporTaslakListe />;
}
