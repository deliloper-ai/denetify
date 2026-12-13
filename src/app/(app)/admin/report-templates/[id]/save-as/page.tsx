import EditPage from "../edit/page";

/** Orijinal /admin/report-templates/{id}/save-as: düzenleyici "Farklı Kaydet" kipinde. */
export const metadata = { title: "Rapor Taslağı Farklı Kaydet" };

export default async function Page(props: PageProps<"/admin/report-templates/[id]/save-as">) {
  return EditPage({ params: props.params, searchParams: Promise.resolve({ save_as: "1" }) });
}
