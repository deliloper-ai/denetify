import type { Metadata } from "next";
import { and, asc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { rolePermissionKeys, userOverrides } from "@/components/permissions/permission-data";
import { HizliIslemler, PanelErisimi } from "./detail";

export const metadata: Metadata = { title: "Yetkili Detayı" };

const trZaman = (d: Date) => d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
const TYPE_LABEL: Record<string, string> = { main: "Birincil", work: "İş", personal: "Kişisel", billing: "Fatura" };
const TYPE_COLOR: Record<string, string> = {
  main: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200", work: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  personal: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", billing: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
};

/** Orijinal /admin/companies-users/{id} — Yetkili Detayı */
export default async function Page({ params }: PageProps<"/admin/companies-users/[id]">) {
  const user = await requirePerm("companies_users.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const T = user.tenantId;
  const [u] = await db.select({ u: schema.users, role: schema.roles.name }).from(schema.users).leftJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, T), eq(schema.users.kind, "company"), isNull(schema.users.deletedAt)));
  if (!u) notFound();
  const cu = u.u;
  const emails = await db.select().from(schema.userEmails).where(eq(schema.userEmails.userId, id)).orderBy(asc(schema.userEmails.id));
  const primary = emails.find((e) => e.isPrimary) ?? emails[0];
  // Orijinalde ana adres users.email'de durur; "E-posta Adresleri" yalnız ek adresleri listeler
  const extra = emails.filter((e) => e !== primary);
  const firmalar = await db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.userCompanies)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.userCompanies.companyId)).where(eq(schema.userCompanies.userId, id));
  const ana = firmalar.find((f) => f.id === cu.companyId)?.name ?? "";
  const firmaAd = [ana, ...firmalar.map((f) => f.name).filter((n) => n !== ana)].filter(Boolean);
  const roleKeys = await rolePermissionKeys(cu.roleId);
  const ov = await userOverrides(id);
  const eff = new Set(roleKeys); ov.forEach((o) => (o.type === "grant" ? eff.add(o.key) : eff.delete(o.key)));
  const parts = cu.name.split(" ");
  const initials = (parts.length > 1 ? parts[0].charAt(0) + parts[parts.length - 1].charAt(0) : parts[0].charAt(0)).toLocaleUpperCase("tr");
  const box = "p-4 bg-surface-50 rounded-lg";
  const k = "block text-xs text-text-muted uppercase tracking-wide";
  const v = "mt-1 text-sm font-medium text-text-primary";
  const h3 = "text-lg font-semibold text-text-primary mb-4 flex items-center";
  const verified = !!primary?.verifiedAt;
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: cu.name, href: `/admin/companies-users/${id}`, muted: true }, { label: "Yetkili Detayı" }]} />
          <div className="space-y-6">
            <div className="mx-auto px-4 sm:px-6 lg:px-8">
              <OrigHeader title="Yetkili Detayı" description="Yetkili bilgilerini görüntüleyin" back="/admin/companies-users" action={{ href: `/admin/companies-users/${id}/edit`, label: "Düzenle", icon: "edit" }} />
            </div>
            <div className="mx-auto px-4 sm:px-6 lg:px-8">
              <div className="bg-surface-0 shadow rounded-lg overflow-hidden">
                <div className="p-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-1 space-y-4">
                      <div className="flex flex-col items-center p-4 bg-surface-50 rounded-lg">
                        <div id="avatar-preview" className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center font-bold text-4xl shadow-lg"
                          style={cu.avatarPath ? { backgroundImage: `url(/files/${cu.avatarPath}?inline=1)`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
                          <span id="avatar-initials" style={cu.avatarPath ? { display: "none" } : undefined}>{initials}</span>
                        </div>
                        <h2 id="user-name" className="mt-4 text-xl font-bold text-text-primary text-center">{cu.name}</h2>
                      </div>
                      <div className="p-4 bg-surface-50 rounded-lg space-y-3">
                        <h3 className="text-sm font-semibold text-text-primary flex items-center"><span className="material-icons text-base mr-2" aria-hidden="true">info</span> Durum Bilgileri</h3>
                        <PanelErisimi id={id} name={cu.name} active={cu.isActive && cu.panelAccess} />
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-text-secondary">E-posta Doğrulama:</span>
                          <span id="email-verified-badge" className={`px-2 py-1 text-xs font-semibold rounded-full ${verified ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"}`}>{verified ? "Doğrulandı" : "Doğrulanmadı"}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-text-secondary">Son Giriş:</span>
                          <span id="last-login" className="text-sm text-text-primary">{cu.lastLoginAt ? trZaman(cu.lastLoginAt) : "Hiç giriş yapmadı"}</span>
                        </div>
                      </div>
                      <HizliIslemler id={id} name={cu.name} />
                    </div>
                    <div className="lg:col-span-2 space-y-6">
                      <div>
                        <h3 className={h3}><span className="material-icons text-base mr-2" aria-hidden="true">badge</span> Temel Bilgiler</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className={box}><span className={k}>Ad Soyad</span><p id="display-name" className={v}>{cu.name || "-"}</p></div>
                          <div className={box}><span className={k}>Telefon</span><p id="display-phone" className={v}>{cu.phone || "-"}</p></div>
                          <div className={box}><span className={k}>Rol</span><p id="display-role" className={v}>{u.role ?? "Atanmamış"}</p></div>
                          <div className={box}><span className={k}>Firma</span><p id="display-company" className={v}>{firmaAd.length ? firmaAd.join(", ") : "Atanmamış"}</p></div>
                        </div>
                      </div>
                      <div>
                        <h3 className={h3}><span className="material-icons text-base mr-2" aria-hidden="true">email</span> E-posta Adresleri</h3>
                        <div id="emails-container" className="space-y-2">
                          {extra.length === 0 ? <p className="text-sm text-text-muted">E-posta adresi yok</p> : extra.map((e) => (
                            <div key={e.id} className="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
                              <div className="flex items-center gap-3">
                                <span className="material-icons text-gray-500 dark:text-gray-400 text-base">email</span>
                                <div>
                                  <p className="text-sm font-medium text-text-primary">{e.email}</p>
                                  <div className="flex gap-2 mt-1">
                                    <span className={`text-xs px-2 py-0.5 rounded-full ${TYPE_COLOR[e.type] ?? "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>{TYPE_LABEL[e.type] ?? e.type}</span>
                                    {e.isPrimary && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">Ana</span>}
                                    {e.verifiedAt ? <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Doğrulandı</span>
                                      : <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Doğrulanmadı</span>}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h3 className={h3}><span className="material-icons text-base mr-2" aria-hidden="true">schedule</span> Zaman Bilgileri</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className={box}><span className={k}>Oluşturulma Tarihi</span><p id="created-at" className={v}>{trZaman(cu.createdAt)}</p></div>
                          <div className={box}><span className={k}>Son Güncelleme</span><p id="updated-at" className={v}>{trZaman(cu.updatedAt)}</p></div>
                        </div>
                      </div>
                      <div>
                        <h3 className={h3}><span className="material-icons text-base mr-2" aria-hidden="true">verified_user</span> İzin Özeti</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800"><div className="flex items-center justify-between"><span className="text-sm text-blue-600 dark:text-blue-400">Rol İzinleri</span><span id="role-permissions-count" className="text-2xl font-bold text-blue-600 dark:text-blue-400">{roleKeys.length}</span></div></div>
                          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800"><div className="flex items-center justify-between"><span className="text-sm text-green-600 dark:text-green-400">Bireysel İzinler</span><span id="individual-permissions-count" className="text-2xl font-bold text-green-600 dark:text-green-400">{ov.length}</span></div></div>
                          <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800"><div className="flex items-center justify-between"><span className="text-sm text-purple-600 dark:text-purple-400">Toplam İzin</span><span id="effective-permissions-count" className="text-2xl font-bold text-purple-600 dark:text-purple-400">{eff.size}</span></div></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
    </>
  );
}
