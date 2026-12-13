import { apiUser, sorgu } from "@/lib/api-auth";
import { departmanAra } from "@/lib/devices";

/** Orijinal GET /api/departments?search=&per_page= (cihaz zimmeti seçimi) */
export async function GET(req: Request) {
  const { u, r } = await apiUser();
  return u ? Response.json(await departmanAra(u, sorgu(req))) : r;
}
