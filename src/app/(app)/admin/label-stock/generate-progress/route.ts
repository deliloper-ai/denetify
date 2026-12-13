import { deny, generateStream, stockUser } from "@/lib/label-stock";

/** Orijinal: POST /admin/label-stock/generate-progress {quantity, name} → SSE, sonunda PDF (base64) */
export async function POST(req: Request) {
  const u = await stockUser();
  return u ? generateStream(req, u) : deny();
}
