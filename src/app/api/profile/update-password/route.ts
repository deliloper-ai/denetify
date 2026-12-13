import { sifreGuncelle } from "@/lib/profil";
import { J, govde, profilKullanici, yok } from "../_ortak";

export async function PUT(req: Request) {
  const k = await profilKullanici(); if (!k) return yok();
  const s = await sifreGuncelle(k, await govde(req));
  return J(s.govde, s.durum);
}
