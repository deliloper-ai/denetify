import { apiUser, sorgu } from "@/lib/api-auth";
import { personelAra } from "@/lib/devices";

/** Orijinal GET /api/departments/users?search=&per_page= */
export async function GET(req: Request) {
  const { u, r } = await apiUser();
  return u ? Response.json(await personelAra(u, sorgu(req))) : r;
}
