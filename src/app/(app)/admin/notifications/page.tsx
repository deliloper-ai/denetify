import { requireUser } from "@/lib/auth/session";
import { BildirimGecmisi } from "./gecmis";

export const metadata = { title: "Bildirimler" };

export default async function Page() {
  await requireUser();
  return <BildirimGecmisi />;
}
