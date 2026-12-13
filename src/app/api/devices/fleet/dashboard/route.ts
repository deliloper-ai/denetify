import { apiUser } from "@/lib/api-auth";
import { filoOzet } from "@/lib/devices";

export async function GET() {
  const { u, r } = await apiUser("devices.fleet", "devices.view");
  return u ? Response.json(await filoOzet(u)) : r;
}
