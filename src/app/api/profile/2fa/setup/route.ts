import { ikiAdimKur } from "@/lib/profil";
import { J, profilKullanici, yok } from "../../_ortak";

export async function POST() {
  const k = await profilKullanici(); if (!k) return yok();
  const s = await ikiAdimKur(k, k.email);
  return J(s.govde, s.durum);
}
