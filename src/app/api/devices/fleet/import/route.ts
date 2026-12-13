import { apiUser, yanit } from "@/lib/api-auth";
import { filoIceAktar } from "@/lib/devices";

export async function POST(req: Request) {
  const { u, r } = await apiUser("devices.import", "devices.create");
  return u ? yanit(await filoIceAktar(u, await req.formData())) : r;
}
