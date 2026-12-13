import { Crumbs } from "@/components/ui/page-header";
import { requirePerm } from "@/lib/auth/session";
import { leaveBalance } from "@/lib/leave-balance";
import { izinYetki, leaveRequests, leaveTypes, personelListesi, tabSayilari } from "@/lib/leaves";
import { BAYRAM_YILLARI, tatilHaritasi } from "@/lib/tatiller";
import { localDate } from "@/lib/utils";
import { LeaveHub, type HubSSR } from "./hub";
import "./leaves.css";

export const metadata = { title: "İzinler" };

/** Orijinal /admin/leaves — leaveHub (SSR: türler, taleplerim, bakiye, sekme sayıları, personel, tatiller) */
export default async function Page() {
  const user = await requirePerm("leaves.view_own", "leaves.manage");
  const can = izinYetki(user);
  const bugun = localDate();
  const bas = new Date(Date.parse(bugun + "T00:00:00Z") - 60 * 864e5).toISOString().slice(0, 10);
  const ssr = {
    types: await leaveTypes(user.tenantId, true),
    mine: await leaveRequests(user, { user_id: String(user.id), per_page: "100" }),
    balance: await leaveBalance(user.tenantId, user.id),
    tabCounts: await tabSayilari(user),
    currentUserId: user.id,
    staff: can.canCreateForOthers ? await personelListesi(user.tenantId) : [],
    tatiller: tatilHaritasi(bas, `${Math.max(...BAYRAM_YILLARI)}-12-31`),
    bayramYillari: BAYRAM_YILLARI,
  } as unknown as HubSSR;
  return <><Crumbs items={[{ label: "İzinler" }]} /><LeaveHub can={{ default: can.canManage || can.canApprove ? "pending" : "mine", ...can }} ssr={ssr} /></>;
}
