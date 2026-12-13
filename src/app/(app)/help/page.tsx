import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { kategoriler, makaleler } from "@/lib/yardim";
import { YardimMerkezi } from "./yardim";

export const metadata: Metadata = { title: "Yardım & Destek" };

export default async function Page() {
  const u = await requireUser();
  const [categories, ilk] = await Promise.all([kategoriler(u.tenantId), makaleler(u.tenantId, { page: 1, per_page: 12 })]);
  return <YardimMerkezi categories={categories} ilk={ilk} />;
}
