import { imzaSablonlari } from "@/lib/islak-imza";
import { J, profilKullanici, yok } from "../../_ortak";

export async function GET(req: Request) {
  const k = await profilKullanici(); if (!k) return yok();
  const u = new URL(req.url);
  return J(await imzaSablonlari(k.tenantId, (u.searchParams.get("q") ?? "").trim(), Number(u.searchParams.get("page")) || 1));
}
