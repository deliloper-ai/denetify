import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Referans Raporu" };

const btn = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200 hidden sm:inline-flex";
const seg = (on: boolean, first: boolean) => `px-3 h-9 inline-flex items-center text-caption font-medium transition-colors${first ? "" : " border-l border-surface-200"} ${on ? "bg-brand-600 text-white" : "bg-surface-0 text-text-secondary hover:bg-surface-100"}`;

/** Orijinal /admin/companies-users/referrals — referans kişisine göre gruplu firma/kişi listesi */
export default async function Page({ searchParams }: PageProps<"/admin/companies-users/referrals">) {
  const user = await requirePerm("companies_users.view");
  const T = user.tenantId;
  const src = String((await searchParams).source ?? "");
  const source = src === "official" || src === "staff" ? src : "";
  const type = source === "official" ? "company_user" : source === "staff" ? "staff" : null;
  const c = schema.companies, u = schema.users;
  const [firms, people] = await Promise.all([
    db.select({ id: c.id, name: c.name, ref: c.referrerUserId, type: c.referrerType }).from(c)
      .where(and(eq(c.tenantId, T), isNull(c.deletedAt), isNotNull(c.referrerUserId), type ? eq(c.referrerType, type) : undefined)),
    db.select({ id: u.id, name: u.name, kind: u.kind, ref: u.referrerUserId, type: u.referrerType }).from(u)
      .where(and(eq(u.tenantId, T), isNull(u.deletedAt), isNotNull(u.referrerUserId), type ? eq(u.referrerType, type) : undefined)),
  ]);
  const ids = [...new Set([...firms, ...people].map((x) => x.ref!))];
  const refs = ids.length ? await db.select({ id: u.id, name: u.name, kind: u.kind, company: schema.companies.name }).from(u)
    .leftJoin(schema.companies, eq(schema.companies.id, u.companyId)).where(and(eq(u.tenantId, T), inArray(u.id, ids))) : [];
  const groups = refs.map((r) => ({ ...r, firms: firms.filter((f) => f.ref === r.id), people: people.filter((p) => p.ref === r.id) }))
    .sort((a, b) => b.firms.length + b.people.length - (a.firms.length + a.people.length) || a.name.localeCompare(b.name, "tr"));

  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Tüm Yetkililer", href: "/admin/companies-users", muted: true }, { label: "Referans Raporu" }]} />
      <div className="space-y-6">
        <div className="mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 min-h-[2.5rem]">
              <div className="flex items-start gap-3 min-w-0">
                <div className="min-w-0">
                  <h1 className="text-h2 font-semibold text-text-primary dark:text-text-primary leading-tight truncate">Referans Raporu</h1>
                  <p className="mt-0.5 text-crm text-text-secondary dark:text-text-secondary">Hangi firmayı ve kişiyi kim getirdi — referans kişisine göre gruplu</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 mt-0.5">
                <Link href="/admin/companies-users" className={btn}><span aria-hidden="true" className="material-icons text-lg leading-none">arrow_back</span><span className="truncate">Yetkililer</span></Link>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="material-icons text-brand-600 dark:text-brand-400 text-[20px]" aria-hidden="true">handshake</span>
              <span className="text-crm text-text-secondary">
                <b className="text-text-primary">{groups.length}</b> referans · <b className="text-text-primary">{firms.length}</b> firma · <b className="text-text-primary">{people.length}</b> kişi
              </span>
            </div>
            <div className="ml-auto inline-flex rounded border border-surface-200 overflow-hidden">
              <Link href="/admin/companies-users/referrals" className={seg(source === "", true)}>Tümü</Link>
              <Link href="/admin/companies-users/referrals?source=official" className={seg(source === "official", false)}>Firma Yetkilisi</Link>
              <Link href="/admin/companies-users/referrals?source=staff" className={seg(source === "staff", false)}>Personel</Link>
            </div>
          </div>
          {groups.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-16 px-6" role="status" aria-live="polite">
              <div className="flex items-center justify-center w-16 h-16 rounded-lg mb-4 bg-surface-100 dark:bg-surface-50">
                <span aria-hidden="true" className="material-icons text-4xl text-text-muted dark:text-text-muted">handshake</span>
              </div>
              <h3 className="text-body font-semibold text-text-primary dark:text-text-primary mb-1 max-w-xs">Referans kaydı yok</h3>
              <p className="text-crm text-text-secondary dark:text-text-secondary max-w-sm leading-relaxed mb-6">Firma kartındaki &apos;Bu Firmayı Kim Getirdi?&apos; ya da kişi kartındaki &apos;Bu Kişiyi Kim Getirdi?&apos; alanını doldurduğunuzda kayıtlar burada gruplanır.</p>
            </div>
          ) : groups.map((g) => (
            <div key={g.id} className="bg-surface-0 border border-surface-200 rounded shadow-sm">
              <div className="px-4 py-3 border-b border-surface-200 flex flex-wrap items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center font-semibold text-sm shadow-sm">{(g.name || "?").charAt(0).toLocaleUpperCase("tr")}</div>
                <div className="min-w-0">
                  <div className="font-semibold text-text-primary truncate">{g.name}</div>
                  <div className="text-caption text-text-muted truncate">{g.kind === "staff" ? "Personel" : `Firma Yetkilisi${g.company ? ` · ${g.company}` : ""}`}</div>
                </div>
                <span className="ml-auto text-crm text-text-secondary"><b className="text-text-primary">{g.firms.length}</b> firma · <b className="text-text-primary">{g.people.length}</b> kişi</span>
              </div>
              <ul className="divide-y divide-surface-200">
                {g.firms.map((f) => (
                  <li key={`f${f.id}`} className="px-4 py-2.5 flex items-center gap-2 text-crm">
                    <span className="material-icons text-[18px] text-brand-600 dark:text-brand-400" aria-hidden="true">business</span>
                    <Link href={`/admin/companies/${f.id}`} className="text-text-primary hover:underline truncate">{f.name}</Link>
                    <span className="ml-auto text-caption text-text-muted">Firma</span>
                  </li>
                ))}
                {g.people.map((p) => (
                  <li key={`p${p.id}`} className="px-4 py-2.5 flex items-center gap-2 text-crm">
                    <span className="material-icons text-[18px] text-text-muted" aria-hidden="true">person</span>
                    <Link href={p.kind === "company" ? `/admin/companies-users/${p.id}` : `/admin/users/${p.id}`} className="text-text-primary hover:underline truncate">{p.name}</Link>
                    <span className="ml-auto text-caption text-text-muted">{p.kind === "company" ? "Firma Yetkilisi" : "Personel"}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
