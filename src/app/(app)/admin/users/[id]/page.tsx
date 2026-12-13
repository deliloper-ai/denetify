import type { Metadata } from "next";
import { KirintiAdi } from "@/components/shell/kirinti";
import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { rolePermissionKeys, userOverrides } from "@/components/permissions/permission-data";
import { yillikHak } from "@/lib/leave-balance";
import { AdjustBalanceButton, StaffQuickActions } from "./detail";

export const metadata: Metadata = { title: "Personel Detayı" };

const trZaman = (d: Date) => d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
const TYPE_LABEL: Record<string, string> = { main: "Birincil", work: "İş", personal: "Kişisel", billing: "Fatura" };
const TYPE_COLOR: Record<string, string> = {
  main: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200", work: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  personal: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", billing: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
};

const hizmetYili = (hire: string) => Math.floor((Date.now() - new Date(hire).getTime()) / (365.25 * 24 * 60 * 60 * 1000));

/** Orijinal /admin/users/{id} — Personel Detayı */
export default async function Page({ params }: PageProps<"/admin/users/[id]">) {
  const user = await requirePerm("users.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const T = user.tenantId;
  const [r] = await db.select({ u: schema.users, role: schema.roles.name, company: schema.companies.name }).from(schema.users)
    .leftJoin(schema.roles, eq(schema.roles.id, schema.users.roleId)).leftJoin(schema.companies, eq(schema.companies.id, schema.users.companyId))
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), isNull(schema.users.deletedAt)));
  if (!r) notFound();
  const u = r.u;
  const emails = await db.select().from(schema.userEmails).where(eq(schema.userEmails.userId, id)).orderBy(asc(schema.userEmails.id));
  const verified = emails.some((e) => e.isPrimary && e.verifiedAt);
  const roleKeys = await rolePermissionKeys(u.roleId);
  const ov = await userOverrides(id);
  const eff = new Set(roleKeys); ov.forEach((o) => (o.type === "grant" ? eff.add(o.key) : eff.delete(o.key)));
  const parts = u.name.split(" ");
  const initials = (parts.length > 1 ? parts[0].charAt(0) + parts[parts.length - 1].charAt(0) : parts[0].charAt(0)).toUpperCase();
  const tc = user.can("users.view_sensitive") ? u.nationalId : null;
  let hire = "-", ent = "Tarih tanımlı değil";
  if (u.hireDate) {
    const [y, m, d] = u.hireDate.slice(0, 10).split("-");
    hire = `${d}.${m}.${y}`;
    const years = hizmetYili(u.hireDate);
    ent = `${yillikHak(years)} gün/yıl · ${years} yıl hizmet`;
  }
  const box = "p-4 bg-surface-50 rounded border border-surface-200";
  const k = "block text-caption text-text-muted uppercase tracking-wide";
  const v = "mt-1 text-crm font-medium text-text-primary";
  const h3 = "text-h3 font-semibold text-text-primary mb-4 flex items-center";
  const badge = (id: string, ok: boolean, a: string, b: string, bad = "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200") =>
    <span id={id} className={`px-2 py-1 text-xs font-semibold rounded-full ${ok ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : bad}`}>{ok ? a : b}</span>;
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: u.name, href: `/admin/users/${id}`, muted: true }, { label: "Personel Detayı" }]} />
      <KirintiAdi ad={u.name} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-6">
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div className="mb-4 sm:mb-0">
                <h1 className="text-h2 font-semibold text-text-primary flex items-center"><i aria-hidden="true" className="material-icons mr-2 text-[40px] leading-none text-brand-600 dark:text-brand-400">person</i> <span id="page-title">Personel Detayı</span></h1>
                <p className="text-text-secondary mt-1">Personel bilgilerini görüntüleyin</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/admin/users" className="inline-flex items-center px-4 py-2 bg-surface-100 hover:bg-surface-200 text-text-secondary rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span aria-hidden="true" className="material-icons text-base mr-2">arrow_back</span> Geri Dön</Link>
                <Link id="edit-btn" href={`/admin/users/${id}/edit`} className="inline-flex items-center px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"><span aria-hidden="true" className="material-icons text-base mr-2">edit</span> Düzenle</Link>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm overflow-hidden">
            <div className="p-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 space-y-4">
                  <div className="flex flex-col items-center p-4 bg-surface-50 rounded border border-surface-200">
                    <div id="avatar-preview" className="w-32 h-32 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center font-bold text-4xl shadow-lg"
                      style={u.avatarPath ? { backgroundImage: `url(/files/${u.avatarPath}?inline=1)`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
                      <span id="avatar-initials" style={u.avatarPath ? { display: "none" } : undefined}>{initials}</span>
                    </div>
                    <h2 id="user-name" className="mt-4 break-words max-w-full text-h3 font-semibold text-text-primary text-center">{u.name}</h2>
                  </div>
                  <div className="p-4 bg-surface-50 rounded border border-surface-200 space-y-3">
                    <h3 className="text-crm font-semibold text-text-primary flex items-center"><span aria-hidden="true" className="material-icons text-base mr-2 text-brand-600 dark:text-brand-400">info</span> Durum Bilgileri</h3>
                    <div className="flex items-center justify-between"><span className="text-crm text-text-secondary">Durum:</span>{badge("status-badge", u.isActive, "Aktif", "Pasif")}</div>
                    <div className="flex items-center justify-between"><span className="text-crm text-text-secondary">E-posta Doğrulama:</span>{badge("email-verified-badge", verified, "Doğrulandı", "Doğrulanmadı", "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200")}</div>
                    <div className="flex items-center justify-between"><span className="text-crm text-text-secondary">Son Giriş:</span><span id="last-login" className="text-crm text-text-primary">{u.lastLoginAt ? trZaman(u.lastLoginAt) : "Hiç giriş yapmadı"}</span></div>
                    <div className="flex items-center justify-between"><span className="text-crm text-text-secondary">2FA Durumu:</span>
                      <span id="tfa-status-badge" className={`text-xs font-medium px-2 py-0.5 rounded-full ${u.totpEnabled ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300" : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"}`}>{u.totpEnabled ? "Aktif" : "Pasif"}</span></div>
                  </div>
                  <StaffQuickActions id={id} name={u.name} active={u.isActive} />
                </div>
                <div className="lg:col-span-2 space-y-6">
                  <div>
                    <h3 className={h3}><span aria-hidden="true" className="material-icons text-base mr-2">badge</span> Temel Bilgiler</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className={box}><span className={k}>Ad Soyad</span><p id="display-name" className={`${v} break-words`}>{u.name || "-"}</p></div>
                      <div className={box}><span className={k}>Telefon</span><p id="display-phone" className={v}>{u.phone || "-"}</p></div>
                      <div className={box}><span className={k}>Rol</span><p id="display-role" className={v}>{r.role ?? "Atanmamış"}</p></div>
                      <div className={box}><span className={k}>Firma</span><p id="display-company" className={v}>{r.company ?? "Atanmamış"}</p></div>
                      <div className={box}><span className={k}>TC Kimlik No</span><p id="display-tc-number" className="mt-1 text-crm font-medium font-mono text-text-primary">{tc || "-"}</p></div>
                      <div className={box}><span className={k}>Kayıt Belge No</span><p id="display-registration-number" className="mt-1 text-crm font-medium font-mono text-text-primary">{u.ministryRegNo || "-"}</p></div>
                      <div className={box}><span className={k}>İşe Giriş Tarihi</span><p id="display-hire-date" className={v}>{hire}</p></div>
                      <div className="p-4 bg-brand-50 dark:bg-brand-900/30 rounded border border-brand-500/30">
                        <span className="block text-caption text-brand-700 dark:text-brand-400 uppercase tracking-wide">Toplam İzin Bakiyesi</span>
                        <p id="display-leave-entitlement" className="mt-1 text-crm font-medium text-brand-700 dark:text-brand-400">{ent}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <Link href={`/admin/users/${id}/leaves`} className="inline-flex items-center gap-1 text-caption text-brand-600 dark:text-brand-400 hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><span className="material-icons text-[14px]" aria-hidden="true">beach_access</span> İzin Geçmişi</Link>
                          <AdjustBalanceButton id={id} />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 className={h3}><span aria-hidden="true" className="material-icons text-base mr-2">email</span> E-posta Adresleri</h3>
                    <div id="emails-container" className="space-y-2">
                      {emails.length === 0 ? <p className="text-sm text-gray-500 dark:text-gray-400">E-posta adresi yok</p> : emails.map((e) => (
                        <div key={e.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <span aria-hidden="true" className="material-icons text-gray-500 dark:text-gray-400 text-base">email</span>
                            <div>
                              <p className="text-sm font-medium text-gray-900 dark:text-white break-all">{e.email}</p>
                              <div className="flex gap-2 mt-1">
                                <span className={`text-xs px-2 py-0.5 rounded-full ${TYPE_COLOR[e.type] ?? "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"}`}>{TYPE_LABEL[e.type] ?? e.type}</span>
                                {e.isPrimary && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">Ana</span>}
                                {/* orijinal e-posta kayıtlarında is_verified alanı gönderilmez → hep "Doğrulanmadı" */}
                                <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Doğrulanmadı</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className={h3}><span aria-hidden="true" className="material-icons text-base mr-2">schedule</span> Zaman Bilgileri</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className={box}><span className={k}>Oluşturulma Tarihi</span><p id="created-at" className={v}>{trZaman(u.createdAt)}</p></div>
                      <div className={box}><span className={k}>Son Güncelleme</span><p id="updated-at" className={v}>{trZaman(u.updatedAt)}</p></div>
                    </div>
                  </div>
                  <div>
                    <h3 className={h3}><span aria-hidden="true" className="material-icons text-base mr-2">verified_user</span> Yetki Özeti</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 bg-brand-50 dark:bg-brand-900/30 rounded border border-brand-500/30"><div className="flex items-center justify-between"><span className="text-crm text-brand-700 dark:text-brand-400">Rol Yetkileri</span><span id="role-permissions-count" className="text-2xl font-bold text-brand-700 dark:text-brand-400">{roleKeys.length}</span></div></div>
                      <div className="p-4 bg-success-50 rounded border border-success-500/30"><div className="flex items-center justify-between"><span className="text-crm text-success-700">Bireysel Yetkileri</span><span id="individual-permissions-count" className="text-2xl font-bold text-success-700">{ov.length}</span></div></div>
                      <div className="p-4 bg-surface-50 rounded border border-surface-200"><div className="flex items-center justify-between"><span className="text-crm text-text-secondary">Toplam Yetki</span><span id="effective-permissions-count" className="text-2xl font-bold text-text-primary">{eff.size}</span></div></div>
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
