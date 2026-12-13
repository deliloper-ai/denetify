"use server";

import { redirect } from "next/navigation";
import { destroySession } from "@/lib/auth/session";

export async function logout() {
  await destroySession();
  redirect("/auth/login");
}

export async function endImpersonation() {
  const { stopImpersonation } = await import("@/lib/auth/impersonation");
  await stopImpersonation();
  redirect("/admin/companies-users");
}
