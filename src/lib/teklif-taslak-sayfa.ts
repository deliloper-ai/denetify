import "server-only";
import { notFound } from "next/navigation";
import { ekler, formVerisi, taslakBul, type Tasarim } from "@/lib/teklif-taslak-duzen";
import type { OtDuzenVeri } from "@/components/teklif-taslak/duzenleyici";

const BASLIK = { create: "Yeni Teklif Taslağı", edit: "Teklif Taslağı Düzenle", "save-as": "Teklif Taslağı Kopyala" } as const;

/** Orijinal create / edit / save-as sayfalarının sunucu değerleri */
export async function otDuzenVerisi(T: number, mode: OtDuzenVeri["mode"], idHam?: string): Promise<OtDuzenVeri> {
  const s = mode === "create" ? null : await taslakBul(T, Number(idHam));
  if (mode !== "create" && !s) notFound();
  const form = formVerisi(s) as Record<string, unknown>;
  return { baslik: BASLIK[mode], mode, id: s?.id ?? null, form, ekler: await ekler(T, s), imza: !!(s && (s.design as Tasarim)?.imza_gorseli), varsayilan: mode === "create" };
}
