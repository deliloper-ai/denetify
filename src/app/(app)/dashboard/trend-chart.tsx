"use client";

import { useEffect, useRef } from "react";
import { BarController, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from "chart.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Legend, Tooltip);

/** Son 6 ay trend grafiği — orijinaldeki Chart.js ayarlarıyla */
export function TrendChart({ labels, offers, wos, reports }: { labels: string[]; offers: number[]; wos: number[]; reports: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const tick = { color: "rgb(107, 114, 128)", font: { size: 11 } };
    const c = new Chart(ref.current, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Teklif", data: offers, backgroundColor: "rgba(59, 130, 246, 0.7)", borderColor: "rgb(37, 99, 235)", borderWidth: 1, borderRadius: 4 },
          { label: "İş Emri", data: wos, backgroundColor: "rgba(16, 185, 129, 0.7)", borderColor: "rgb(5, 150, 105)", borderWidth: 1, borderRadius: 4 },
          { label: "Rapor", data: reports, backgroundColor: "rgba(245, 158, 11, 0.7)", borderColor: "rgb(217, 119, 6)", borderWidth: 1, borderRadius: 4 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { font: { size: 11 }, color: "rgb(107, 114, 128)", padding: 12, boxWidth: 12 } }, tooltip: { mode: "index", intersect: false } },
        scales: { x: { grid: { display: false }, ticks: tick }, y: { beginAtZero: true, grid: { color: "rgba(229, 231, 235, 0.8)" }, ticks: { ...tick, precision: 0 } } },
      },
    });
    return () => c.destroy();
  }, [labels, offers, wos, reports]);
  const empty = [...offers, ...wos, ...reports].every((n) => n === 0);
  return (<>
    <div className={empty ? "hidden" : "relative"} style={{ height: 220 }}><canvas ref={ref} /></div>
    <p className={empty ? "py-8 text-center text-sm text-text-muted" : "hidden"}>Son 6 ayda kayıt yok</p>
  </>);
}
