import { redirect } from "next/navigation";

/** Orijinal adres: /admin/offers/{id}/duplicate → farklı kaydet formu */
export default async function Page({ params }: PageProps<"/admin/offers/[id]/duplicate">) {
  redirect(`/admin/offers/${(await params).id}/edit?save_as=1`);
}
