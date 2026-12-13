import { deny, printStream, stockUser } from "@/lib/label-stock";

/** Orijinal: GET /admin/label-stock/print-progress?batch_id= → SSE (EventSource), partiyi yeniden basar */
export async function GET(req: Request) {
  const u = await stockUser();
  return u ? printStream(req, u) : deny();
}
