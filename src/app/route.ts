import { frontSun } from "@/lib/front/sun";

/** Ana adres: duzlem.io tanıtım sitesinin ana sayfası (birebir ayna). Panel /admin altında. */
export async function GET() {
  return (await frontSun("/")) ?? new Response("Ön yüz aynası bulunamadı: python3 -I scripts/front-ayna.py", { status: 503 });
}
