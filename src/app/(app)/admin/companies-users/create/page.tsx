import type { Metadata } from "next";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { CompanyUserForm } from "../user-form";

export const metadata: Metadata = { title: "Yeni Firma Yetkilisi" };

/** Orijinal /admin/companies-users/create (?company_id= ile firma önseçili) */
export default async function Page({ searchParams }: PageProps<"/admin/companies-users/create">) {
  const user = await requirePerm("companies_users.create");
  const cid = String((await searchParams).company_id ?? "");
  let pre: { id: number; name: string } | null = null;
  if (/^\d+$/.test(cid)) {
    const [c] = await db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.companies)
      .where(and(eq(schema.companies.id, Number(cid)), eq(schema.companies.tenantId, user.tenantId), isNull(schema.companies.deletedAt)));
    pre = c ?? null;
  }
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: "Yeni Yetkili" }]} />
      <CompanyUserForm mode="create" user={null} avatarUrl={null} preCompany={pre} cancelUrl="/admin/companies-users" />
    </>
  );
}
