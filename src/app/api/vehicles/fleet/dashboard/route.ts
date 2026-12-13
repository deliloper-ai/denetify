import { apiUser } from "@/lib/api-auth";
import { filoOzet } from "@/lib/vehicles";

export async function GET() {
  const { u, r } = await apiUser("vehicles.view");
  return u ? Response.json(await filoOzet(u)) : r;
}
