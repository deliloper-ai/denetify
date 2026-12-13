import Link from "next/link";

/** Orijinal gri "Geri Dön" düğmesi */
export const BackBtn = ({ href }: { href: string }) => <Link href={href} className="inline-flex items-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"><span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>;

/** Düzenleme sayfasındaki açık renkli "Geri Dön" */
export const BackBtnLight = ({ href }: { href: string }) => <Link href={href} className="inline-flex items-center px-4 py-2 bg-surface-200 hover:bg-surface-200 text-text-primary rounded transition-colors"><span className="material-icons text-base mr-2" aria-hidden="true">arrow_back</span> Geri Dön </Link>;
