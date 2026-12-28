"use client";

import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import type { Locale } from "@/lib/i18n/config";
import { REPLACES_FIRST_MORTGAGE, type ProductId, type ProductResult } from "./secondLienMath";
import { formatMoney, pick, productName } from "./secondLienText";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

// One color per product, so a product keeps its color no matter which others are shown.
const PRODUCT_COLORS: Record<ProductId, string> = {
  secondMortgage: "#257de0",
  homeEquityLoan: "#f47230",
  heloc: "#00b894",
  hei: "#f2a600",
  cashOut: "#ee7fac",
  firstLienHeloc: "#008a17",
};

const SECOND_LIEN_COLOR = "#257de0";
const FIRST_LIEN_COLOR = "#f47230";

/** Added cost per option, cheapest first. Plain HTML so it also prints cleanly. */
export function AddedCostChart({ items, locale }: { items: ProductResult[]; locale: Locale }) {
  const largest = Math.max(...items.map((item) => Math.abs(item.addedCost)), 1);
  const hasSecond = items.some((item) => !REPLACES_FIRST_MORTGAGE[item.id]);
  const hasFirst = items.some((item) => REPLACES_FIRST_MORTGAGE[item.id]);
  const legend: [boolean, string, string][] = [
    [hasSecond, SECOND_LIEN_COLOR, pick(locale, "Keeps your current mortgage", "Conserva su hipoteca actual")],
    [hasFirst, FIRST_LIEN_COLOR, pick(locale, "Replaces your current mortgage", "Reemplaza su hipoteca actual")],
  ];

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
        {legend.map(([shown, color, label]) =>
          shown ? (
            <li key={label} className="flex items-center gap-2">
              <span aria-hidden="true" className="h-3 w-3 flex-none rounded-sm" style={{ backgroundColor: color, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }} />
              {label}
            </li>
          ) : null
        )}
      </ul>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold text-slate-800">{productName(item.id, locale)}</span>
              <span className="font-bold tabular-nums text-slate-900">{formatMoney(item.addedCost)}</span>
            </div>
            <div aria-hidden="true" className="mt-1 h-3">
              <div
                className="h-3 rounded-r"
                style={{
                  width: `${Math.max((Math.max(item.addedCost, 0) / largest) * 100, 0.5)}%`,
                  backgroundColor: REPLACES_FIRST_MORTGAGE[item.id] ? FIRST_LIEN_COLOR : SECOND_LIEN_COLOR,
                  WebkitPrintColorAdjust: "exact",
                  printColorAdjust: "exact",
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Home value minus everything owed on it, year by year. */
export function EquityChart({ items, locale }: { items: ProductResult[]; locale: Locale }) {
  const years = items[0]?.equityByYear.length ?? 0;
  const data = {
    labels: Array.from({ length: years }, (_, year) => (year === 0 ? pick(locale, "Today", "Hoy") : `${pick(locale, "Year", "Año")} ${year}`)),
    datasets: items.map((item) => ({
      label: productName(item.id, locale),
      data: item.equityByYear.map((value) => Math.round(value)),
      borderColor: PRODUCT_COLORS[item.id],
      backgroundColor: PRODUCT_COLORS[item.id],
      borderWidth: 2,
      pointRadius: years > 12 ? 0 : 3,
      pointHoverRadius: 6,
      tension: 0,
    })),
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index" as const, intersect: false },
    plugins: {
      legend: { position: "bottom" as const, labels: { usePointStyle: true, boxHeight: 8 } },
      tooltip: {
        callbacks: {
          label: (context: { dataset: { label?: string }; parsed: { y: number } }) =>
            `${context.dataset.label ?? ""}: ${formatMoney(context.parsed.y)}`,
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
      y: {
        grid: { color: "#e2e8f0" },
        ticks: { callback: (value: number | string) => formatMoney(Number(value)) },
      },
    },
  };

  return (
    <div
      className="h-80 sm:h-96"
      role="img"
      aria-label={pick(locale, "Line chart of home equity left each year for every option. The end values are in the comparison above.", "Gráfica del valor acumulado restante cada año por opción. Los valores finales están en la comparación anterior.")}
    >
      <Line data={data} options={options} />
    </div>
  );
}
