import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { userPermPageData } from "@/components/permissions/permission-data";
import { StaffPermPage } from "@/components/permissions/staff-perm-page";

export const metadata: Metadata = { title: "Personel Yetkileri" };

/** Orijinal /admin/users/{id}/permissions */
export default async function Page({ params }: PageProps<"/admin/users/[id]/permissions">) {
  const user = await requirePerm("users.manage_permissions");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [u] = await db.select({ u: schema.users, role: schema.roles.name }).from(schema.users).leftJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, user.tenantId), eq(schema.users.kind, "staff"), isNull(schema.users.deletedAt)));
  if (!u) notFound();
  const [em] = await db.select({ e: schema.userEmails.email }).from(schema.userEmails).where(and(eq(schema.userEmails.userId, id), eq(schema.userEmails.isPrimary, true)));
  const d = await userPermPageData(id, u.u.roleId);
  const ad = u.u.name;
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: ad, muted: true }, { label: "Personel Yetkileri" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-6">
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div className="mb-4 sm:mb-0">
                <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i className="material-icons mr-2 text-[40px] leading-none text-brand-600 dark:text-brand-400" aria-hidden="true">vpn_key</i> <span id="user-name">{ad} - Yetkileri</span></h1>
                <p className="text-text-secondary mt-1">Personele özel yetkileri yönetin</p>
              </div>
              <div>
                <Link href="/admin/users" className="inline-flex items-center px-4 py-2 bg-surface-100 hover:bg-surface-200 text-text-secondary rounded transition-colors"><span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön</Link>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
            <div className="flex items-center gap-4">
              <div id="user-avatar" className="w-16 h-16 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center font-bold text-2xl shadow-lg">
                {u.u.avatarPath ? <img loading="lazy" src={`/files/${u.u.avatarPath}?inline=1`} alt={ad} className="w-16 h-16 rounded-full object-cover" /> : ad.split(" ").map((n) => n[0] ?? "").join("").toUpperCase()}
              </div>
              <div className="flex-1">
                <h2 id="user-full-name" className="text-h3 font-semibold text-text-primary">{ad}</h2>
                <p id="user-email" className="text-crm text-text-muted">{em?.e ?? ""}</p>
                <p id="user-role" className="text-crm text-brand-600 dark:text-brand-400 mt-1">{u.role ? `Rol: ${u.role}` : "Rol: Atanmamış"}</p>
              </div>
            </div>
          </div>
        </div>
        <StaffPermPage userId={id} role={d.role} individual={d.individual} effective={d.effective} />
      </div>
    </>
  );
}
