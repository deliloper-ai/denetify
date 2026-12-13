import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { companyUserFormData } from "@/lib/user-form";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { Crumbs } from "@/components/ui/page-header";
import { CompanyUserForm } from "../../user-form";

export const metadata: Metadata = { title: "Firma Yetkilisi Düzenle" };

/** Orijinal /admin/companies-users/{id}/edit */
export default async function Page({ params }: PageProps<"/admin/companies-users/[id]/edit">) {
  const user = await requirePerm("companies_users.update");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const u = await companyUserFormData(user.tenantId, id);
  if (!u) notFound();
  const [a] = await db.select({ p: schema.users.avatarPath }).from(schema.users).where(eq(schema.users.id, id));
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: u.name, href: `/admin/companies-users/${id}`, muted: true }, { label: "Düzenle" }]} />
      <CompanyUserForm mode="edit" user={u} avatarUrl={a?.p ? `/files/${a.p}?inline=1` : null} preCompany={null} cancelUrl="/admin/companies-users" />
    </>
  );
}
