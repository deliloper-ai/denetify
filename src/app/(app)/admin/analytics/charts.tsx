"use client";

/* Orijinal analiz sayfası satır içi betiği (trend çizgisi, uygunluk halkası, sektör/il yatay çubukları) birebir ayarlarla */
import { useEffect, useRef } from "react";
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from "chart.js";

Chart.register(LineController, LineElement, PointElement, Filler, DoughnutController, ArcElement, BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip);

const renkler = () => {
  const koyu = document.documentElement.classList.contains("dark");
  return { yazi: koyu ? "rgb(156, 163, 175)" : "rgb(107, 114, 128)", izgara: koyu ? "rgba(75, 85, 99, 0.3)" : "rgba(229, 231, 235, 0.8)" };
};

export function TrendGrafik({ trend }: { trend: { labels: string[]; offers: number[]; work_orders: number[]; reports: number[] } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const { yazi, izgara } = renkler();
    const c = new Chart(ref.current, {
      type: "line",
      data: {
        labels: trend.labels,
        datasets: [
          { label: "Teklif", data: trend.offers, borderColor: "#3b82f6", backgroundColor: "rgba(59,130,246,.08)", tension: 0.3, fill: true },
          { label: "İş Emri", data: trend.work_orders, borderColor: "#10b981", backgroundColor: "rgba(16,185,129,.08)", tension: 0.3, fill: true },
          { label: "Rapor", data: trend.reports, borderColor: "#f59e0b", backgroundColor: "rgba(245,158,11,.08)", tension: 0.3, fill: true },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "bottom", labels: { boxWidth: 12, font: { size: 11 }, color: yazi } } },
        scales: { y: { beginAtZero: true, ticks: { precision: 0, color: yazi }, grid: { color: izgara } }, x: { ticks: { color: yazi }, grid: { color: izgara } } },
      },
    });
    return () => c.destroy();
  }, [trend]);
  return <canvas id="analytics-trend" ref={ref} role="img" aria-label="Son 12 ay teklif, iş emri ve rapor trendi" />;
}

export function SonucGrafik({ data, decided }: { data: number[]; decided: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || decided <= 0) return;
    const c = new Chart(ref.current, {
      type: "doughnut",
      data: { labels: ["Uygun", "Şartlı Uygun", "Uygun Değil"], datasets: [{ data, backgroundColor: ["#10b981", "#f59e0b", "#ef4444"], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "62%", plugins: { legend: { display: false } } },
    });
    return () => c.destroy();
  }, [data, decided]);
  return <canvas id="analytics-results" ref={ref} role="img" aria-label="Uygunluk dağılımı grafiği" />;
}

export function KirilimGrafik({ id, labels, data, renk, aria }: { id: string; labels: string[]; data: number[]; renk: string; aria: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || !labels.length) return;
    const { yazi, izgara } = renkler();
    const c = new Chart(ref.current, {
      type: "bar",
      data: { labels, datasets: [{ data, backgroundColor: renk, borderWidth: 0, borderRadius: 3 }] },
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (x) => x.parsed.x + " rapor" } } },
        scales: { x: { beginAtZero: true, ticks: { precision: 0, color: yazi }, grid: { color: izgara } }, y: { ticks: { font: { size: 10 }, autoSkip: false, color: yazi }, grid: { color: izgara } } },
      },
    });
    return () => c.destroy();
  }, [labels, data, renk]);
  return <canvas id={id} ref={ref} role="img" aria-label={aria} />;
}
