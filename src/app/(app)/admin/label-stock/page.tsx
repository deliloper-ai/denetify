import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { StockClient } from "./stock-client";

export const metadata: Metadata = { title: "Stoklarım | Karekod Stoğu" };

/** Orijinal /admin/label-stock "Stoklarım": liste JSON ucundan (/admin/label-stock/data) istemcide yüklenir */
export default async function Page() {
  await requirePerm("reports.label_stock");
  return <><Crumbs items={[{ label: "Karekod Stoğu", href: "/admin/label-stock" }, { label: "Stoklarım" }]} /><StockClient /></>;
}
