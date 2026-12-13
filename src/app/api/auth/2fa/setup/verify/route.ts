import { ikiAdimKurulumDogrula } from "@/lib/auth/giris-api";
import { ayniKaynak, govde, KAYNAK_HATASI } from "@/lib/auth/misafir-yanit";

export async function POST(req: Request) {
  if (!ayniKaynak(req)) return KAYNAK_HATASI;
  const s = await ikiAdimKurulumDogrula(await govde(req));
  return Response.json(s.json, { status: s.status });
}
