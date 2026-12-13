import { requirePerm } from "@/lib/auth/session";
import { ReportList } from "./list";

export const metadata = { title: "Tüm Raporlar" };

export default async function Page({ searchParams }: PageProps<"/admin/reports">) {
  const user = await requirePerm("reports.view", "reports.view_own");
  return <ReportList user={user} view="all" sp={await searchParams} />;
}
