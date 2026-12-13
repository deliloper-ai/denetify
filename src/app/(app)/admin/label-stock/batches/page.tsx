import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { BatchesClient } from "./batches-client";

export const metadata: Metadata = { title: "Baskılarım | Karekod Stoğu" };

/** Orijinal /admin/label-stock/batches "Baskılarım" */
export default async function Page() {
  await requirePerm("reports.label_stock");
  return <><Crumbs items={[{ label: "Karekod Stoğu", href: "/admin/label-stock" }, { label: "Baskılarım" }]} /><BatchesClient /></>;
}
