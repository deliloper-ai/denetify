import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UFUser } from "@/lib/user-form";
import { CompanyUserForm } from "../companies-users/user-form";
import { staffDepartmentSearch, submitStaffUserForm } from "./actions";

/** Orijinal resources/views/admin/users/_form (formType "user") — oluştur/düzenle ortak */
export async function StaffFormView({ T, mode, user, avatarUrl, isSelf, hassas }: { T: number; mode: "create" | "edit"; user: UFUser | null; avatarUrl: string | null; isSelf: boolean; hassas: boolean }) {
  const roles = await db.select({ id: schema.roles.id, name: schema.roles.name }).from(schema.roles).where(eq(schema.roles.tenantId, T)).orderBy(asc(schema.roles.name));
  return (
    <CompanyUserForm mode={mode} user={user} avatarUrl={avatarUrl} preCompany={null} cancelUrl="/admin/users"
      staff={{ submit: submitStaffUserForm, departments: staffDepartmentSearch, roles, isSelf, hassasGorebilir: hassas }} />
  );
}
