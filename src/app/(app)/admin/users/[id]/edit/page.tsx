import type { Metadata } from "next";
import { KirintiAdi } from "@/components/shell/kirinti";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { staffUserFormData } from "@/lib/user-form";
import { Crumbs } from "@/components/ui/page-header";
import { StaffFormView } from "../../staff-form-page";

export const metadata: Metadata = { title: "Personel Düzenle" };

/** Orijinal /admin/users/{id}/edit */
export default async function Page({ params }: PageProps<"/admin/users/[id]/edit">) {
  const user = await requirePerm("users.update");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const hassas = user.can("users.view_sensitive");
  const u = await staffUserFormData(user.tenantId, id, hassas);
  if (!u) notFound();
  const [a] = await db.select({ p: schema.users.avatarPath }).from(schema.users).where(eq(schema.users.id, id));
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: u.name, href: `/admin/users/${id}`, muted: true }, { label: "Düzenle" }]} />
      <KirintiAdi ad={u.name} />
      <StaffFormView T={user.tenantId} mode="edit" user={u} avatarUrl={a?.p ? `/files/${a.p}?inline=1` : null} isSelf={id === user.id} hassas={hassas} />
    </>
  );
}
