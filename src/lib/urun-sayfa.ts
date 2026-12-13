import "server-only";
import { notFound } from "next/navigation";
import { departmanJson, urunGetir, urunJson } from "@/lib/urun-api";

const kac = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Detay/düzenle/farklı kaydet: ürün + gömülü productData (tam departman) + şablon yer tutucuları */
export async function urunSayfaVerisi(T: number, idStr: string, html: string) {
  const id = Number(idStr);
  const x = Number.isInteger(id) ? await urunGetir(T, id) : null;
  if (!x) notFound();
  const veri = urunJson(x.p, departmanJson(x.d));
  const dolu = html.replaceAll("__ID__", String(id)).replace("__DEP__", kac(JSON.stringify([{ id: x.d.id, name: x.d.name }])));
  return { id, veri, html: dolu };
}
