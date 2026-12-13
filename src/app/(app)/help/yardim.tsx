"use client";
/* Orijinal resources/views/help/index (Alpine helpCenter()) birebir. */
import { useRef, useState } from "react";
import { toast } from "sonner";

type Makale = { id: number; title: string; slug: string; content: string; category: string };
type Sayfalama = { current_page: number; last_page: number; per_page: number; total: number; from?: number | null; to?: number | null };

const SECILI = "bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white";
const SECILI_DEGIL = "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50";
const SAYFA_AKTIF = "bg-gray-900 dark:bg-gray-700 text-white border-gray-900 dark:border-gray-700";
const SAYFA = "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 border-gray-300 dark:border-gray-600";

function getCategoryIcon(category: string) {
  const icons: Record<string, string> = { "Firma İşlemleri": "business", "Kullanıcı İşlemleri": "people", "Cihaz Yönetimi": "devices", "Sistem Ayarları": "settings", Genel: "help" };
  return icons[category] || "article";
}
function ozet(content: string) {
  const t = (content || "").replace(/<[^>]*>/g, " ").replace(/[*_`#>]+/g, "").replace(/\s+/g, " ").trim();
  return t.length > 120 ? t.substring(0, 120) + "..." : t;
}

export function YardimMerkezi({ categories, ilk }: { categories: string[]; ilk: { articles: Makale[]; pagination: Sayfalama } }) {
  const [loading, setLoading] = useState(false);
  const [articles, setArticles] = useState<Makale[]>(ilk.articles);
  const [pagination, setPagination] = useState<Sayfalama>(ilk.pagination);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const zaman = useRef<ReturnType<typeof setTimeout> | null>(null);
  const durum = useRef({ searchQuery: "", selectedCategory: "" });

  async function loadArticles(page = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), per_page: String(pagination.per_page) });
      if (durum.current.searchQuery) params.append("search", durum.current.searchQuery);
      if (durum.current.selectedCategory) params.append("category", durum.current.selectedCategory);
      const response = await fetch(`/api/help/articles?${params}`, { headers: { Accept: "application/json" } });
      const result = await response.json();
      if (result.success) { setArticles(result.data.articles); setPagination(result.data.pagination); }
    } catch (error) {
      console.error("Help articles loading error:", error);
      toast.error("Yardım makaleleri yüklenirken bir hata oluştu");
    } finally {
      setLoading(false);
    }
  }
  function onSearchInput(v: string) {
    setSearchQuery(v); durum.current.searchQuery = v;
    if (zaman.current) clearTimeout(zaman.current);
    zaman.current = setTimeout(() => loadArticles(1), 500);
  }
  function selectCategory(category: string) {
    const c = category === durum.current.selectedCategory ? "" : category;
    setSelectedCategory(c); durum.current.selectedCategory = c;
    loadArticles(1);
  }
  function clearFilters() {
    setSearchQuery(""); setSelectedCategory("");
    durum.current = { searchQuery: "", selectedCategory: "" };
    loadArticles(1);
  }
  function goToPage(page: number) {
    if (page >= 1 && page <= pagination.last_page) {
      loadArticles(page);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  const sayfalar = Array.from({ length: pagination.last_page }, (_, i) => i + 1);
  const gizle = (g: boolean) => (g ? { display: "none" } : undefined);

  return (
    <>
      <div>
        <div className="mb-8">
          <div className="max-w-3xl">
            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3"> Yardım &amp; Destek </h1>
            <p className="text-base text-gray-600 dark:text-gray-400 mb-6"> Sık sorulan sorular ve kullanım kılavuzları </p>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none"> <i className="material-icons text-gray-400" aria-hidden="true">search</i> </div>
              <input type="text" value={searchQuery} onChange={(e) => onSearchInput(e.target.value)} className="block w-full pl-12 pr-4 py-3.5 text-base border border-gray-300 dark:border-gray-400 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" placeholder="Sorunuzu veya anahtar kelime yazın..." />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4 sticky top-6">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 px-2">Kategoriler</h3>
              <div className="space-y-1">
                <button onClick={clearFilters} className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${!selectedCategory ? SECILI : SECILI_DEGIL}`}> <i className="material-icons mr-2.5 text-[18px]" aria-hidden="true">all_inclusive</i> <span>Tümü</span> </button>
                {categories.map((category) => (
                  <button key={category} onClick={() => selectCategory(category)} className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${selectedCategory === category ? SECILI : SECILI_DEGIL}`}> <i className="material-icons mr-2.5 text-[18px]" aria-hidden="true">{getCategoryIcon(category)}</i> <span>{category}</span> </button>
                ))}
              </div>
            </div>
          </div>
          <div className="lg:col-span-3">
            <div className="flex justify-center items-center py-12" style={gizle(!loading)}> <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div> </div>
            <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-12 text-center" style={gizle(!(!loading && articles.length === 0))}>
              <i className="material-icons text-gray-400 text-5xl mb-4" aria-hidden="true">search_off</i>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Sonuç Bulunamadı</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto"> Aradığınız kriterlere uygun makale bulunamadı. </p>
              <button onClick={clearFilters} className="inline-flex items-center px-4 py-2 bg-gray-900 dark:bg-gray-700 hover:bg-gray-800 dark:hover:bg-gray-600 text-white text-sm font-medium rounded-lg transition-colors"> Filtreleri Temizle </button>
            </div>
            <div style={gizle(!(!loading && articles.length > 0))}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {articles.map((article) => (
                  <a key={article.id} href={`/help/${article.slug}`} className="group bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 transition-all p-5 block">
                    <div className="flex items-start mb-3">
                      <div className="flex-shrink-0"> <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center"> <i className="material-icons text-gray-600 dark:text-gray-400 text-[20px]" aria-hidden="true">{getCategoryIcon(article.category)}</i> </div> </div>
                      <div className="ml-3 flex-1">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1 line-clamp-2">{article.title}</h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{article.category}</span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2 mb-3">{ozet(article.content)}</p>
                    <div className="flex items-center justify-end text-xs text-gray-500 dark:text-gray-400"> <span className="text-gray-400 dark:text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 transition-colors">→</span> </div>
                  </a>
                ))}
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4" style={gizle(!(pagination.last_page > 1))}>
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-sm text-gray-600 dark:text-gray-400 order-2 sm:order-1"> <span>{`${pagination.from} - ${pagination.to}`}</span> <span> / </span> <span>{pagination.total}</span> </div>
                  <div className="flex items-center gap-2 order-1 sm:order-2">
                    <button onClick={() => goToPage(pagination.current_page - 1)} disabled={pagination.current_page === 1} className="inline-flex items-center justify-center w-9 h-9 text-sm font-medium rounded-md border border-gray-300 dark:border-gray-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"> <i className="material-icons text-[18px]" aria-hidden="true">chevron_left</i> </button>
                    {sayfalar.map((page) => (
                      <button key={page} onClick={() => goToPage(page)} style={gizle(!(page === 1 || page === pagination.last_page || (page >= pagination.current_page - 1 && page <= pagination.current_page + 1)))} className={`inline-flex items-center justify-center w-9 h-9 text-sm font-medium rounded-md border transition-colors ${page === pagination.current_page ? SAYFA_AKTIF : SAYFA}`}>{page}</button>
                    ))}
                    <button onClick={() => goToPage(pagination.current_page + 1)} disabled={pagination.current_page === pagination.last_page} className="inline-flex items-center justify-center w-9 h-9 text-sm font-medium rounded-md border border-gray-300 dark:border-gray-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"> <i className="material-icons text-[18px]" aria-hidden="true">chevron_right</i> </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
