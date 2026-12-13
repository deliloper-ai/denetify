import type { Metadata } from "next";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { userPermPageData } from "@/components/permissions/permission-data";
import { UserPermPage } from "@/components/permissions/user-perm-page";

export const metadata: Metadata = { title: "Yetkili İzinleri" };

/** Orijinal /admin/companies-users/{id}/permissions */
export default async function Page({ params }: PageProps<"/admin/companies-users/[id]/permissions">) {
  const user = await requirePerm("companies_users.permissions");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [u] = await db.select({ u: schema.users, role: schema.roles.name }).from(schema.users).leftJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, user.tenantId), eq(schema.users.kind, "company"), isNull(schema.users.deletedAt)));
  if (!u) notFound();
  const [em] = await db.select({ e: schema.userEmails.email }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, id), eq(schema.userEmails.isPrimary, true)));
  const d = await userPermPageData(id, u.u.roleId);
  const ad = u.u.name;
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: ad, href: `/admin/companies-users/${id}`, muted: true }, { label: "Yetkili İzinleri" }]} />
      <div className="space-y-6">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <OrigHeader title="Yetkili İzinleri" description="Yetkiliye özel izinleri yönetin" back="/admin/companies-users" />
        </div>
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-surface-0 shadow rounded-lg p-6">
            <div className="flex items-center gap-4">
              <div id="user-avatar" className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-bold text-2xl shadow-lg">
                {u.u.avatarPath ? <img loading="lazy" src={`/files/${u.u.avatarPath}?inline=1`} alt={ad} className="w-16 h-16 rounded-full object-cover" /> : ad.split(" ").filter(Boolean).map((n) => n[0]).join("").toUpperCase()}
              </div>
              <div className="flex-1">
                <h2 id="user-full-name" className="text-xl font-semibold text-text-primary">{ad}</h2>
                <p id="user-email" className="text-sm text-text-muted">{em?.e ?? ""}</p>
                <p id="user-role" className="text-sm text-brand-600 dark:text-brand-400 mt-1">{u.role ? `Rol: ${u.role}` : "Rol: Atanmamış"}</p>
              </div>
            </div>
          </div>
        </div>
        <UserPermPage userId={id} role={d.role} individual={d.individual} effective={d.effective} />
      </div>
    </>
  );
}
