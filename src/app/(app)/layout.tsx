import { and, count, eq, isNull } from "drizzle-orm";
import { myOpenReports } from "@/lib/report-scope";
import { zilListesi } from "@/lib/bildirim";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { COMPANY_NAV, STAFF_NAV, filterNav } from "@/lib/nav";
import { AppFrame } from "@/components/shell/app-frame";
import { KaydirmaIpucu } from "@/components/shell/kaydirma-ipucu";
import { FormAutosaveKur } from "@/components/shell/form-autosave";
import { endImpersonation, logout } from "@/app/(auth)/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const nav = filterNav(user.kind === "company" ? COMPANY_NAV : STAFF_NAV, user.can);
  const R = schema.reports;
  const [[role], zil, [{ r }], [yon]] = await Promise.all([
    user.roleId ? db.select({ name: schema.roles.name }).from(schema.roles).where(eq(schema.roles.id, user.roleId)) : Promise.resolve([]),
    zilListesi(user),
    // menüdeki Raporlar rozeti: "Benim Raporlarım" sayısı (orijinal ile aynı)
    db.select({ r: count() }).from(R).where(and(eq(R.tenantId, user.tenantId), isNull(R.deletedAt), isNull(R.cancelledAt), myOpenReports(user.id))),
    user.impersonatorId ? db.select({ ad: schema.users.name }).from(schema.users).where(eq(schema.users.id, user.impersonatorId)) : Promise.resolve([]),
  ]);
  return (
    <AppFrame
      nav={nav}
      tenantName={user.tenant.name}
      user={{ name: user.name, email: user.email, roleName: role?.name ?? null }}
      unread={zil.okunmamis}
      bildirimler={zil.bildirimler}
      badges={{ reports: r }}
      impersonating={user.impersonatorId ? { yonetici: yon?.ad ?? null, bitis: user.oturumBitis.getTime() } : null}
      logoutAction={logout}
      endImpersonationAction={endImpersonation}
    >
      <KaydirmaIpucu />
      <FormAutosaveKur userId={String(user.id)} />
      {children}
    </AppFrame>
  );
}
