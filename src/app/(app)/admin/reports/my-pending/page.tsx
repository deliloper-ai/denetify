import { requirePerm } from "@/lib/auth/session";
import { ReportList } from "../list";

export const metadata = { title: "Onay Bekleyenler" };

export default async function Page({ searchParams }: PageProps<"/admin/reports/my-pending">) {
  const user = await requirePerm("reports.view_pending", "reports.approve", "reports.view_own");
  return <ReportList user={user} view="pending" sp={await searchParams} />;
}
