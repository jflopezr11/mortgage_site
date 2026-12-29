import type { Locale } from "@/lib/i18n/config";
import type { OptionResult, SecondLienResult } from "./secondLienMath";
import { formatMoney, formatPercent, pick } from "./secondLienText";

// Plain HTML bars, so they print cleanly and update as the visitor types.
// One color per meaning, the same in both pictures.
const MORTGAGE = "#2563eb";
const NEW_LOAN = "#e8590c";
const REPLACEMENT = "#0d9488";
const EQUITY = "#e2e8f0";

const fill = (color: string) => ({ backgroundColor: color, WebkitPrintColorAdjust: "exact" as const, printColorAdjust: "exact" as const });

function Swatch({ color }: { color: string }) {
  return <span aria-hidden="true" className="h-3 w-3 flex-none rounded-sm" style={fill(color)} />;
}

/** The whole home as one bar: what is owed now, the new cash, and what is left. */
export function HomeBar({ result, locale }: { result: SecondLienResult; locale: Locale }) {
  const parts: [string, number, string][] = [
    [MORTGAGE, result.mortgageBalance, pick(locale, "You owe now", "Debe ahora")],
    [NEW_LOAN, result.cashNeeded, pick(locale, "New cash", "Efectivo nuevo")],
    [EQUITY, Math.max(result.equityLeft, 0), pick(locale, "Equity you keep", "Valor que conserva")],
  ];
  return (
    <div>
      <div aria-hidden="true" className="flex h-12 gap-0.5 overflow-hidden rounded-lg">
        {parts.map(([color, value, label]) =>
          value > 0 ? <div key={label} className="h-full min-w-[3px] transition-[flex-grow] duration-300 motion-reduce:transition-none" style={{ ...fill(color), flexGrow: value, flexBasis: 0 }} /> : null
        )}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {parts.map(([color, value, label]) => (
          <div key={label}>
            <dt className="flex items-start gap-1.5 text-xs leading-4 text-slate-600"><Swatch color={color} />{label}</dt>
            <dd className="mt-1 text-base font-bold tabular-nums text-slate-900 sm:text-lg">{formatMoney(value)}</dd>
            <dd className="text-xs tabular-nums text-slate-500">{formatPercent((value / result.homeValue) * 100, 1)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function PaymentLegend({ result, locale }: { result: SecondLienResult; locale: Locale }) {
  const items: [boolean, string, string][] = [
    [result.currentPayment > 0, MORTGAGE, pick(locale, "Mortgage you have now", "La hipoteca que tiene ahora")],
    [result.options.some((item) => !item.replacesMortgage), NEW_LOAN, pick(locale, "New loan added", "Préstamo nuevo que se agrega")],
    [result.options.some((item) => item.replacesMortgage), REPLACEMENT, pick(locale, "New loan that replaces your mortgage", "Préstamo nuevo que reemplaza su hipoteca")],
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
      {items.map(([shown, color, label]) => (shown ? <li key={label} className="flex items-center gap-2"><Swatch color={color} />{label}</li> : null))}
    </ul>
  );
}

/** One payment bar. Without an option it shows today's payment. `scale` is the largest payment on screen. */
export function PaymentBar({ item, result, scale }: { item?: OptionResult; result: SecondLienResult; scale: number }) {
  const today = result.currentPayment;
  const parts: [string, number][] = !item
    ? [[MORTGAGE, today]]
    : item.replacesMortgage
      ? [[REPLACEMENT, item.loanPayment]]
      : [[MORTGAGE, today], [NEW_LOAN, item.loanPayment]];
  return (
    <div aria-hidden="true" className="flex h-7 gap-0.5">
      {parts.map(([color, value], index) =>
        value > 0 ? (
          <div
            key={color}
            className={`h-full transition-[width] duration-300 motion-reduce:transition-none ${index === parts.length - 1 ? "rounded-r" : ""}`}
            style={{ ...fill(color), width: `${(value / Math.max(scale, 1)) * 100}%` }}
          />
        ) : null
      )}
    </div>
  );
}
