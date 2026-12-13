import { redirect } from "next/navigation";

/** Orijinalde giriş /auth/login adresinde; eski /login bağlantıları oraya yönlenir. */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : null;
  redirect(next ? `/auth/login?redirect_url=${encodeURIComponent(next)}` : "/auth/login");
}
