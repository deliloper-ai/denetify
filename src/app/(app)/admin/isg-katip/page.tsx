import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { IsgListe } from "@/components/isg-katip/liste";

export const metadata: Metadata = { title: "İSG Katip" };

export default async function Page() {
  await requirePerm("isg_katip.view");
  return <IsgListe />;
}
