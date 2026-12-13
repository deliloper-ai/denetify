import { imzaSil, imzaYukle } from "@/lib/islak-imza";
import { J, profilKullanici, yok } from "../_ortak";

export async function POST(req: Request) {
  const k = await profilKullanici(); if (!k) return yok();
  const fd = await req.formData().catch(() => null);
  if (!fd) return J({ success: false, message: "Geçersiz istek." }, 400);
  const s = await imzaYukle(k, fd);
  return J(s.govde, s.durum);
}

export async function DELETE() {
  const k = await profilKullanici(); if (!k) return yok();
  const s = await imzaSil(k);
  return J(s.govde, s.durum);
}
