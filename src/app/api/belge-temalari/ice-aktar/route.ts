import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
export async function POST(req: Request) {
  const { u, r } = await apiUser("offer_templates.update", "report_templates.update"); if (!u) return r;
  return yanit(await D.temaIceAktar(u, await req.formData().catch(() => null)));
}
