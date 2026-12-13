import { apiUser } from "@/lib/api-auth";
import * as A from "@/lib/hizli-etiket/api";
const yetki = () => apiUser("reports.labels");
const k = async (req: Request, ctx: RouteContext<"/admin/reports/quick-label/kutuphane/[id]">) => { const { u, r } = await yetki(); return u ? A.kutuphane(u, req, Number((await ctx.params).id)) : r; };
export const PATCH = k;
export const DELETE = k;
