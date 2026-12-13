"use server";

import { revalidatePath } from "next/cache";
import { requirePerm } from "@/lib/auth/session";
import type { DeptFilters, DeptInput } from "@/lib/departments";

/** Orijinal GET /api/departments */
export async function listDepartments(start: number, length: number, f: DeptFilters) {
  const user = await requirePerm("departments.view");
  const { deptPage } = await import("@/lib/departments");
  return deptPage(user.tenantId, start, length, f);
}
/** Orijinal GET /api/departments/users?is_staff=1 */
export async function departmentUserSearch(q: string, n: number) {
  const user = await requirePerm("departments.view");
  const { deptUserChoices } = await import("@/lib/departments");
  return (await deptUserChoices(user.tenantId, q, n)).map((r) => ({ id: r.id, name: r.name, email: r.email ?? "" }));
}
/** Orijinal POST /api/departments | PUT /api/departments/{id} */
export async function saveDepartmentJson(id: number | null, x: DeptInput) {
  const user = await requirePerm(id ? "departments.update" : "departments.create");
  const { deptSave } = await import("@/lib/departments");
  const r = await deptSave(user, id, x);
  if (r.status === "success") revalidatePath("/admin/departments");
  return r;
}
/** Orijinal DELETE /api/departments/{id}[?force=1] */
export async function deleteDepartmentJson(id: number, force: boolean) {
  const user = await requirePerm("departments.delete");
  const { deptDelete } = await import("@/lib/departments");
  const r = await deptDelete(user, id, force);
  if (r.status === "success") revalidatePath("/admin/departments");
  return r;
}
