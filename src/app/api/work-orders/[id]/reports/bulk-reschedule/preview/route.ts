import { topluYanit } from "../ortak";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return topluYanit(req, ctx.params, false);
}
