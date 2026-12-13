import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { rolSayfaVerisi, tumIzinler } from "@/lib/rol-api";
import { RolSayfa } from "@/components/roller/sayfa";
import { ROL_KOPYA_HTML, ROL_KOPYA_KOK } from "@/components/roller/sablon";

export const metadata: Metadata = { title: "Rol Farklı Kaydet" };

export default async function Page(props: PageProps<"/admin/roles/[id]/save-as">) {
  const u = await requirePerm("roles.create");
  const id = Number((await props.params).id);
  const rol = Number.isInteger(id) ? await rolSayfaVerisi(u.tenantId, id, "form") : null;
  if (!rol) notFound();
  return <RolSayfa ad="kopya" kok={ROL_KOPYA_KOK} html={ROL_KOPYA_HTML} veri={{ rol, id, izinler: (await tumIzinler()).liste }} />;
}
