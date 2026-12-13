import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { StaffFormView } from "../staff-form-page";

export const metadata: Metadata = { title: "Yeni Personel" };

/** Orijinal /admin/users/create */
export default async function Page() {
  const user = await requirePerm("users.create");
  return (
    <>
      <Crumbs items={[{ label: "Personeller", href: "/admin/users", muted: true }, { label: "Yeni Personel" }]} />
      <StaffFormView T={user.tenantId} mode="create" user={null} avatarUrl={null} isSelf={false} hassas={user.can("users.view_sensitive")} />
    </>
  );
}
