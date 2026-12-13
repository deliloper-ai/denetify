import { sayfa } from "@/lib/misafir/sifre";

/** Orijinal GET /auth/reset-password/{token}?email= → Şifre Sıfırla formu (jeton gönderimde denetlenir) */
export async function GET(req: Request, ctx: RouteContext<"/auth/reset-password/[token]">) {
  const { token } = await ctx.params;
  return sayfa("sifirla", { token, email: new URL(req.url).searchParams.get("email") ?? "" });
}
