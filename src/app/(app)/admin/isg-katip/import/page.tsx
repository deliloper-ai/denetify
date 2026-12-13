import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { IsgAktar } from "@/components/isg-katip/aktar";

export const metadata: Metadata = { title: "İSG Katip Excel İçe Aktar" };

export default async function Page() {
  await requirePerm("isg_katip.import");
  return <IsgAktar />;
}
