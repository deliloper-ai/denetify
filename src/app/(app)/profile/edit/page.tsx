import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { profilVerisi } from "@/lib/profil";
import { ProfilDuzenle } from "./profil";

export const metadata: Metadata = { title: "Profilim" };

export default async function Page() {
  const u = await requireUser();
  return <ProfilDuzenle v={await profilVerisi({ id: u.id, tenantId: u.tenantId })} />;
}
