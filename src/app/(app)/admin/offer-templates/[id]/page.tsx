import { notFound } from "next/navigation";

/** Orijinalde taslak detay sayfası yok (/admin/offer-templates/{id} → 404); düzenle ve farklı kaydet kullanılır. */
export default function Page() {
  notFound();
}
