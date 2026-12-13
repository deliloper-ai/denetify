import { requirePerm } from "@/lib/auth/session";
import { appealList } from "@/lib/appeals";
import { Crumbs } from "@/components/ui/page-header";
import { AppealsPage } from "./list";
import "./appeals.css";

export const metadata = { title: "Rapor İtirazları" };

/** Orijinal /admin/report-appeals — appealsPage (SSR ilk sayfa: açık itirazlar) */
export default async function Page() {
  const user = await requirePerm("reports.handle_appeal");
  const init = await appealList(user, { status: "open", per_page: "25", page: "1" });
  return <><Crumbs items={[{ label: "Rapor İtirazları" }]} /><AppealsPage init={JSON.parse(JSON.stringify(init))} /></>;
}
