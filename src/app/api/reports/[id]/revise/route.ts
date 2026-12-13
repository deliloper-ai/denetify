import { apiUser } from "@/lib/api-auth";
import { revize } from "@/lib/rapor-form-api";

/** Orijinal PATCH /api/reports/{id}/revise {gerekce} */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.create", "reports.update", "reports.revise");
  return "r" in a ? a.r : revize(a.u, Number((await ctx.params).id), req);
}
