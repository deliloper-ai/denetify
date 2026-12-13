import type { NextRequest } from "next/server";
import { gecmis } from "@/lib/bildirim";
import { J, bildirimKullanici } from "../_ortak";

export async function GET(req: NextRequest) {
  const u = await bildirimKullanici();
  if (!u) return J({ status: "error", message: "Oturum süresi doldu." }, 401);
  const q = req.nextUrl.searchParams;
  const f = q.get("filter") ?? "all";
  return J(await gecmis(u, Number(q.get("page")) || 1, ["all", "unread", "read"].includes(f) ? f : "all"));
}
