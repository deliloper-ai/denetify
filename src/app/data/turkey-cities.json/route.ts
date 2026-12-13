import { TR_DISTRICTS } from "@/lib/tr-districts";

/** Orijinal /data/turkey-cities.json (il → ilçe listesi; rota planlayıcı manuel konum modalı) */
export const dynamic = "force-static";
export function GET() {
  return Response.json(TR_DISTRICTS, { headers: { "Cache-Control": "public, max-age=86400" } });
}
