import "server-only";
import { cookies } from "next/headers";

/** Yönlendirmeden sonra istemcide gösterilecek bildirim bırakır */
export async function flash(message: string, type: "success" | "error" | "info" | "warning" = "success") {
  (await cookies()).set("flash", encodeURIComponent(JSON.stringify({ type, message })), { path: "/", maxAge: 30, httpOnly: false, sameSite: "lax" });
}
