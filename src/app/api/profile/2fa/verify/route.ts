import { ikiAdimDogrula } from "@/lib/profil";
import { J, govde, profilKullanici, yok } from "../../_ortak";

export async function POST(req: Request) {
  const k = await profilKullanici(); if (!k) return yok();
  const s = await ikiAdimDogrula(k, (await govde(req)).code);
  return J(s.govde, s.durum);
}
