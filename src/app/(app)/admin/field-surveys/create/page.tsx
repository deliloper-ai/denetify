import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { FieldSurvey } from "./field-survey";

export const metadata: Metadata = { title: "Saha Görev Formu" };

/** Orijinal /admin/field-surveys/create: soldan form, sağda canlı PDF önizlemesi; kayıt tutulmaz */
export default async function Page() {
  const user = await requirePerm("field_surveys.view", "field_surveys.create");
  return <><Crumbs items={[{ label: "Saha Görev Formu" }]} /><FieldSurvey currentUser={user.name} /></>;
}
