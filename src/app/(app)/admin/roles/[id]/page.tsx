import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { rolSayfaVerisi, tumIzinler } from "@/lib/rol-api";
import { RolSayfa } from "@/components/roller/sayfa";
import { ROL_DETAY_HTML, ROL_DETAY_KOK } from "@/components/roller/sablon";

export const metadata: Metadata = { title: "Rol Detayı" };

export default async function Page(props: PageProps<"/admin/roles/[id]">) {
  const u = await requirePerm("roles.view");
  const id = Number((await props.params).id);
  const rol = Number.isInteger(id) ? await rolSayfaVerisi(u.tenantId, id, "detay") : null;
  if (!rol) notFound();
  return <RolSayfa ad="detay" kok={ROL_DETAY_KOK} html={ROL_DETAY_HTML} veri={{ rol, id, izinler: (await tumIzinler()).liste }} />;
}
