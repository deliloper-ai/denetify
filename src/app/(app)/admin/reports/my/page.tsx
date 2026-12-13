import { requirePerm } from "@/lib/auth/session";
import { ReportList } from "../list";

export const metadata = { title: "Benim Raporlarım" };

export default async function Page({ searchParams }: PageProps<"/admin/reports/my">) {
  const user = await requirePerm("reports.view_own", "reports.view");
  return <ReportList user={user} view="my" sp={await searchParams} />;
}
