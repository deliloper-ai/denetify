import { apiUser } from "@/lib/api-auth";
import { kapasite } from "@/lib/rapor-form-api";

/** Orijinal POST /api/reports/{id}/capacity-preview {inspection_date, filled_data} */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.create", "reports.update");
  return "r" in a ? a.r : kapasite(a.u, Number((await ctx.params).id), req);
}
