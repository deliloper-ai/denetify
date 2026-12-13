import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { rolSayfaVerisi, tumIzinler } from "@/lib/rol-api";
import { RolSayfa } from "@/components/roller/sayfa";
import { ROL_DUZENLE_HTML, ROL_DUZENLE_KOK } from "@/components/roller/sablon";

export const metadata: Metadata = { title: "Rol Düzenle" };

export default async function Page(props: PageProps<"/admin/roles/[id]/edit">) {
  const u = await requirePerm("roles.update");
  const id = Number((await props.params).id);
  const rol = Number.isInteger(id) ? await rolSayfaVerisi(u.tenantId, id, "form") : null;
  if (!rol) notFound();
  return <RolSayfa ad="duzenle" kok={ROL_DUZENLE_KOK} html={ROL_DUZENLE_HTML} veri={{ rol, id, izinler: (await tumIzinler()).liste }} />;
}
