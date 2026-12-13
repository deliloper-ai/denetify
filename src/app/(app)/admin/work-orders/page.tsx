import type { Metadata } from "next";
import { WorkOrderList } from "./list";

export const metadata: Metadata = { title: "İş Emirleri" };
export default async function Page({ searchParams }: PageProps<"/admin/work-orders">) {
  return <WorkOrderList mine={false} sp={await searchParams} />;
}
