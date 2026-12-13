import type { Metadata } from "next";
import { WorkOrderList } from "../list";

export const metadata: Metadata = { title: "Benim İş Emirlerim" };
export default async function Page({ searchParams }: PageProps<"/admin/work-orders/my">) {
  return <WorkOrderList mine sp={await searchParams} />;
}
