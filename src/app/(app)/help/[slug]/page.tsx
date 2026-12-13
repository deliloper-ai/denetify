import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { cache } from "react";
import { KirintiAdi } from "@/components/shell/kirinti";
import { requireUser } from "@/lib/auth/session";
import { makaleGoruntule } from "@/lib/yardim";

/* Orijinal resources/views/help/show birebir: içerik e() + nl2br ile düz metin (markdown işlenmez). */
const makale = cache(async (slug: string) => {
  const u = await requireUser();
  return makaleGoruntule(u.tenantId, decodeURIComponent(slug));
});

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const m = await makale((await params).slug);
  return { title: m?.title ?? "Yardım & Destek" };
}

const kac = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]!);
const nl2br = (s: string) => s.replace(/(\r\n|\n\r|\n|\r)/g, "<br />$1");

export default async function Page({ params }: PageProps<"/help/[slug]">) {
  const m = await makale((await params).slug);
  if (!m) notFound();
  return (
    <>
      <KirintiAdi ad={`${m.category}\u001f${m.title}`} />
      <div className="mx-auto">
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="p-6 sm:p-8 border-b border-gray-200 dark:border-gray-700">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white mb-4 break-words">{m.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              <span className="inline-flex items-center"> <i className="material-icons text-[16px] mr-1">folder</i> {m.category} </span>
              <span className="inline-flex items-center"> <i className="material-icons text-[16px] mr-1">visibility</i> {m.views} görüntülenme </span>
              <span className="inline-flex items-center"> <i className="material-icons text-[16px] mr-1">schedule</i> {m.zaman} </span>
            </div>
          </div>
          <div className="p-6 sm:p-8">
            <div className="text-gray-800 dark:text-gray-200 leading-relaxed text-lg max-w-none break-words" dangerouslySetInnerHTML={{ __html: "\n" + nl2br(kac(m.bodyMd)) + "\n" }} />
            {m.tags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
                <div className="flex flex-wrap gap-2">
                  {m.tags.map((t, i) => (
                    <span key={i} className="inline-flex items-center px-3 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"> <i className="material-icons text-[14px] mr-1">tag</i> {t} </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="mt-6">
          <Link href="/help" className="inline-flex items-center text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"> <i className="material-icons text-[18px] mr-1">arrow_back</i> Yardım Merkezine Dön </Link>
        </div>
      </div>
    </>
  );
}
