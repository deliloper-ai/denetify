import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { imzaDurumu } from "@/lib/islak-imza";
import { imzaSayfasi } from "./sablon";
import { IslakImza } from "./islak-imza";

export const metadata: Metadata = { title: "Islak İmzam" };

export default async function Page() {
  const u = await requireUser();
  const ad = u.name.trim().split(/\s+/);
  const bas = (ad.length >= 2 ? ad[0][0] + ad[ad.length - 1][0] : u.name.substring(0, 2)).toLocaleUpperCase("tr-TR");
  return <IslakImza html={imzaSayfasi({ durum: await imzaDurumu({ id: u.id, tenantId: u.tenantId }), bas, kendi: true })} />;
}
