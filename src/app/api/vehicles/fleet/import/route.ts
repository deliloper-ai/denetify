import { apiUser, yanit } from "@/lib/api-auth";
import { filoIceAktar } from "@/lib/vehicles";

export async function POST(req: Request) {
  const { u, r } = await apiUser("vehicles.import");
  return u ? yanit(await filoIceAktar(u, await req.formData())) : r;
}
