"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import Link from "next/link";
import { localizedPath, type Locale } from "@/lib/i18n/config";
import EmailResultsForm from "./EmailResultsForm";
import { AddedCostChart, EquityChart } from "./SecondLienCharts";
import {
  EMPTY_FORM,
  PRIORITIES,
  PRODUCT_IDS,
  REPLACES_FIRST_MORTGAGE,
  calculateSecondLien,
  type FieldErrors,
  type FieldName,
  type Priority,
  type ProductId,
  type ProductResult,
  type SecondLienForm,
  type SecondLienResult,
} from "./secondLienMath";
import {
  PRIORITY_LABELS,
  assumptionNotes,
  buildAnswer,
  enteredText,
  errorText,
  fieldCopy,
  formatMoney,
  formatYears,
  limitsNote,
  notices,
  pick,
  productCard,
  productName,
  productNotes,
  statusText,
} from "./secondLienText";

const HOME_FIELDS: FieldName[] = ["homeValue", "mortgageBalance", "mortgageRate", "mortgageYears"];
const GOAL_FIELDS: FieldName[] = ["cashNeeded", "years", "extraMonthly", "appreciation"];
const PRODUCT_FIELDS: Record<ProductId, FieldName[]> = {
  secondMortgage: ["secondMortgageRate", "secondMortgageTerm", "secondMortgageFees"],
  homeEquityLoan: ["homeEquityLoanRate", "homeEquityLoanTerm", "homeEquityLoanFees"],
  heloc: ["helocRate", "helocDraw", "helocRepay", "helocFees"],
  hei: ["heiShare", "heiTerm", "heiCap", "heiFees"],
  cashOut: ["cashOutRate", "cashOutTerm", "cashOutFees"],
  firstLienHeloc: ["firstLienHelocRate", "firstLienHelocDraw", "firstLienHelocRepay", "firstLienHelocFees"],
};

// Prints only the results, and only while this calculator is on screen.
const PRINT_STYLES = `@media print {
  header, footer, .second-lien-no-print { display: none !important; }
  .second-lien-card, .second-lien-print-table tr { break-inside: avoid; }
  .second-lien-print-chart canvas { width: 100% !important; height: auto !important; }
}`;

/** What the visitor has entered, kept by the page while another tab is open. */
export type SecondLienDraft = { form: SecondLienForm; submitted: boolean };

const panelClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
const cardClass = `second-lien-card ${panelClass}`;

export default function SecondLienCalculator({
  locale = "en",
  emailEnabled = false,
  standalone = false,
  draftRef,
}: {
  locale?: Locale;
  emailEnabled?: boolean;
  standalone?: boolean;
  draftRef?: MutableRefObject<SecondLienDraft | null>;
}) {
  const t = (en: string, es: string) => pick(locale, en, es);
  const [form, setForm] = useState<SecondLienForm>(draftRef?.current?.form ?? EMPTY_FORM);
  const [submitted, setSubmitted] = useState(draftRef?.current?.submitted ?? false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (draftRef) draftRef.current = { form, submitted };
  }, [draftRef, form, submitted]);

  const calculation = useMemo(() => calculateSecondLien(form), [form]);
  const errors = submitted ? calculation.errors : {};
  const result = submitted ? calculation.result : null;
  const answer = result ? buildAnswer(result, locale) : null;

  const setField = (name: FieldName, value: string) => setForm((previous) => ({ ...previous, [name]: value }));

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    // Wait for the new state to render, then move to the results or the first problem.
    window.setTimeout(() => {
      const problem = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      const target = calculation.result ? resultsRef.current : problem;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: "smooth", block: calculation.result ? "start" : "center" });
    }, 0);
  };

  const Title = standalone ? "h1" : "h2";
  const fieldProps = { form, errors, locale, onChange: setField };

  const productGroup = (replacesFirst: boolean) =>
    PRODUCT_IDS.filter((id) => REPLACES_FIRST_MORTGAGE[id] === replacesFirst);

  const groupTitle = (replacesFirst: boolean) =>
    replacesFirst
      ? t("First liens: replace your current mortgage", "Primeros gravámenes: reemplazan su hipoteca actual")
      : t("Second liens: keep your current mortgage", "Segundos gravámenes: conservan su hipoteca actual");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 text-slate-900">
      <style>{PRINT_STYLES}</style>

      <div className="text-center">
        <Title className="text-3xl font-bold text-blue-950 sm:text-4xl">{t("Second Lien Calculator", "Calculadora de segundo gravamen")}</Title>
        <p className="mt-2 text-lg text-slate-600">{t("Compare the ways to use your home equity", "Compare las formas de usar el valor acumulado de su vivienda")}</p>
      </div>

      <div className="second-lien-no-print">
        <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:p-6">
          <h3 className="text-lg font-bold text-blue-950">{t("Second lien or second mortgage?", "¿Segundo gravamen o segunda hipoteca?")}</h3>
          <p className="mt-2 leading-7 text-slate-700">
            {t(
              "A second lien is a category: anything recorded against your home behind your first mortgage. A second mortgage is one product in that category. A home equity loan and a HELOC are different products in the same category. All three are second liens, but they are not the same thing.",
              "Un segundo gravamen es una categoría: todo lo que se registra contra su vivienda detrás de su primera hipoteca. Una segunda hipoteca es un producto dentro de esa categoría. Un préstamo sobre el valor acumulado y una HELOC son productos distintos de la misma categoría. Los tres son segundos gravámenes, pero no son lo mismo."
            )}
          </p>
        </section>

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-8 space-y-8">
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-600">{notices.beforeInputs(locale)}</p>

          <fieldset className={cardClass}>
            <legend className="float-left mb-4 w-full text-xl font-bold text-blue-950">{t("1. Your home", "1. Su vivienda")}</legend>
            <div className="clear-both grid gap-5 sm:grid-cols-2">
              {HOME_FIELDS.map((name) => <NumberField key={name} name={name} {...fieldProps} />)}
            </div>
          </fieldset>

          <fieldset className={cardClass}>
            <legend className="float-left mb-4 w-full text-xl font-bold text-blue-950">{t("2. Your goal", "2. Su meta")}</legend>
            <div className="clear-both grid gap-5 sm:grid-cols-2">
              {GOAL_FIELDS.map((name) => <NumberField key={name} name={name} {...fieldProps} />)}
            </div>
            <fieldset className="mt-6">
              <legend className="mb-2 text-sm font-semibold text-slate-800">{t("What matters most to you?", "¿Qué le importa más?")}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {PRIORITIES.map((priority: Priority) => (
                  <label
                    key={priority}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-300 ${form.priority === priority ? "border-blue-800 bg-blue-50 text-blue-950" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}
                  >
                    <input
                      type="radio"
                      name="second-lien-priority"
                      value={priority}
                      checked={form.priority === priority}
                      onChange={() => setForm((previous) => ({ ...previous, priority }))}
                      className="h-4 w-4 flex-none"
                    />
                    {PRIORITY_LABELS[priority][locale === "es" ? 1 : 0]}
                  </label>
                ))}
              </div>
            </fieldset>
          </fieldset>

          <section aria-labelledby="second-lien-options-heading">
            <h3 id="second-lien-options-heading" className="text-xl font-bold text-blue-950">{t("3. The options you want to compare", "3. Las opciones que quiere comparar")}</h3>
            <p className="mt-2 leading-7 text-slate-600">
              {t(
                "Fill in at least two. Leave the rate blank on any option you want to skip. Don't have quotes yet?",
                "Complete al menos dos. Deje en blanco la tasa de cualquier opción que quiera omitir. ¿Aún no tiene cotizaciones?"
              )}{" "}
              <ContactLink locale={locale}>{t("Ask Joshua", "Pregunte a Joshua")}</ContactLink>.
            </p>
            {[false, true].map((replacesFirst) => (
              <div key={String(replacesFirst)} className="mt-6">
                <h4 className="text-base font-bold text-slate-800">{groupTitle(replacesFirst)}</h4>
                <div className="mt-3 grid items-start gap-5 md:grid-cols-2">
                  {productGroup(replacesFirst).map((id) => {
                    const item = submitted ? calculation.result?.products.find((product) => product.id === id) : undefined;
                    const message = item ? statusText(item, locale) : null;
                    return (
                      <fieldset key={id} className={cardClass}>
                        <legend className="float-left w-full text-lg font-bold text-blue-950">{productName(id, locale)}</legend>
                        <p className="clear-both mb-4 text-sm leading-6 text-slate-600">{productCard(id, locale).what}</p>
                        <div className="grid grid-cols-2 gap-4">
                          {PRODUCT_FIELDS[id].map((name) => <NumberField key={name} name={name} {...fieldProps} />)}
                        </div>
                        {message && <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{message}</p>}
                      </fieldset>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          <button type="submit" className="w-full rounded-full bg-blue-900 px-8 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 sm:w-auto">
            {t("Compare my options", "Comparar mis opciones")}
          </button>
          {submitted && !calculation.result && (
            <p role="alert" className="text-sm font-semibold text-red-700">{t("Fix the highlighted fields to see your comparison.", "Corrija los campos marcados para ver su comparación.")}</p>
          )}
        </form>
      </div>

      {result && (
        <div ref={resultsRef} tabIndex={-1} className="mt-12 scroll-mt-24 space-y-8 outline-none">
          <AnswerCard result={result} answer={answer} locale={locale} />

          {result.byCost.length > 0 && (
            <>
              <section className={panelClass}>
                <h3 className="text-xl font-bold text-blue-950">{t("Side by side", "Lado a lado")}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {t(`${formatMoney(result.cashNeeded)} of cash on a ${formatMoney(result.homeValue)} home with ${formatMoney(result.mortgageBalance)} owed, after ${formatYears(result.years, locale)}.`, `${formatMoney(result.cashNeeded)} en efectivo sobre una vivienda de ${formatMoney(result.homeValue)} con ${formatMoney(result.mortgageBalance)} de deuda, después de ${formatYears(result.years, locale)}.`)}{" "}
                  {t("Your mortgage payment today is about", "Su pago hipotecario actual es de unos")} {formatMoney(result.currentPayment)}{t(" a month, before taxes and insurance.", " al mes, antes de impuestos y seguro.")}{" "}
                  {t("A lower cost often comes with a higher payment, because the loan is paid back faster.", "Un menor costo suele venir con un pago más alto, porque el préstamo se paga más rápido.")}
                </p>
                <Comparison result={result} locale={locale} />
                <SkippedOptions result={result} locale={locale} />
              </section>

              <section className={cardClass}>
                <h3 className="text-xl font-bold text-blue-950">{t(`Added cost over ${formatYears(result.years, locale)}`, `Costo adicional durante ${formatYears(result.years, locale)}`)}</h3>
                <p className="mb-5 mt-1 text-sm text-slate-600">{t("Compared with not borrowing at all", "Comparado con no pedir nada prestado")}</p>
                <AddedCostChart items={result.byCost} locale={locale} />
              </section>

              <section className={cardClass}>
                <h3 className="text-xl font-bold text-blue-950">{t("Equity you would have left", "Valor acumulado que le quedaría")}</h3>
                <p className="mb-5 mt-1 text-sm text-slate-600">{t("Your home's value minus everything owed on it", "El valor de su vivienda menos todo lo que debe")}</p>
                <div className="second-lien-print-chart"><EquityChart items={PRODUCT_IDS.flatMap((id) => result.byCost.filter((item) => item.id === id))} locale={locale} /></div>
              </section>

              <section className="text-sm leading-6 text-slate-600">
                <h3 className="font-bold text-slate-800">{t("How this was worked out", "Cómo se calculó")}</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {assumptionNotes(result, locale).map((note) => <li key={note}>{note}</li>)}
                  <li>{limitsNote(locale)}</li>
                </ul>
              </section>

              {answer && (
                <section className={`second-lien-no-print ${cardClass}`}>
                  <h3 className="text-xl font-bold text-blue-950">{t("Keep a copy", "Guarde una copia")}</h3>
                  {emailEnabled && <EmailResultsForm form={form} locale={locale} />}
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <button type="button" onClick={() => window.print()} className="rounded-full border border-solid border-blue-900 bg-white px-6 py-2.5 text-sm font-bold text-blue-900 transition hover:bg-blue-50">
                      {t("Print or save as PDF", "Imprimir o guardar como PDF")}
                    </button>
                    <ContactLink locale={locale}>{t("Talk it over with Joshua", "Hable con Joshua")}</ContactLink>
                  </div>
                </section>
              )}
            </>
          )}

          <div className="border-t border-slate-300 pt-4 text-xs leading-5 text-slate-600">
            <p>{notices.full(locale)}</p>
            <p className="mt-2">{notices.licensing}</p>
          </div>
        </div>
      )}

      <section className="second-lien-no-print mt-14" aria-labelledby="second-lien-learn-heading">
        <h3 id="second-lien-learn-heading" className="text-2xl font-bold text-blue-950">{t("What each option is", "Qué es cada opción")}</h3>
        {[false, true].map((replacesFirst) => (
          <div key={String(replacesFirst)} className="mt-6">
            <h4 className="font-bold text-slate-800">{groupTitle(replacesFirst)}</h4>
            <div className="mt-3 grid gap-5 md:grid-cols-2">
              {productGroup(replacesFirst).map((id) => <LearnCard key={id} id={id} locale={locale} />)}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

function ContactLink({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <Link href={`${localizedPath(locale, "/contact")}?service=mortgage`} className="font-semibold text-blue-800 underline decoration-blue-300 underline-offset-2 hover:text-blue-950">
      {children}
    </Link>
  );
}

function NumberField({
  name,
  form,
  errors,
  locale,
  onChange,
}: {
  name: FieldName;
  form: SecondLienForm;
  errors: FieldErrors;
  locale: Locale;
  onChange: (name: FieldName, value: string) => void;
}) {
  const copy = fieldCopy(name, locale);
  const error = errors[name];
  const id = `second-lien-${name}`;
  const describedBy = [copy.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className="mb-1 text-sm font-semibold leading-5 text-slate-800">{copy.label}</label>
      {copy.hint && <p id={`${id}-hint`} className="mb-1 text-xs leading-5 text-slate-500">{copy.hint}</p>}
      <input
        id={id}
        type="text"
        inputMode={name === "appreciation" ? "text" : "decimal"}
        autoComplete="off"
        maxLength={20}
        value={form[name]}
        placeholder={copy.example}
        onChange={(event) => onChange(name, event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-auto w-full rounded-xl border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-200 ${error ? "border-red-600" : "border-slate-300"}`}
      />
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{errorText(error, locale)}</p>}
    </div>
  );
}

function AnswerCard({ result, answer, locale }: { result: SecondLienResult; answer: ReturnType<typeof buildAnswer>; locale: Locale }) {
  if (!answer) {
    const noneFit = result.byCost.length === 0 && result.products.some((item) => item.status === "overLimit" || item.status === "termTooShort");
    return (
      <section className="second-lien-card rounded-2xl border-2 border-slate-300 bg-white p-6">
        <h3 className="text-2xl font-bold text-blue-950">
          {noneFit
            ? pick(locale, "None of these options may fit right now", "Es posible que ninguna opción aplique por ahora")
            : pick(locale, "Add one more option to compare", "Agregue una opción más para comparar")}
        </h3>
        <p className="mt-2 leading-7 text-slate-700">
          {noneFit
            ? pick(locale, "Try a smaller amount of cash, or wait until you have more equity.", "Pruebe con menos efectivo o espere a tener más valor acumulado.")
            : pick(locale, "At least two options need complete numbers before this can point to an answer.", "Al menos dos opciones necesitan números completos para poder señalar una respuesta.")}
        </p>
        <SkippedOptions result={result} locale={locale} />
      </section>
    );
  }
  return (
    <section className="second-lien-card rounded-2xl border-2 border-blue-900 bg-white p-6 shadow-md sm:p-8">
      <p className="text-sm font-semibold text-blue-800">{answer.label}</p>
      <h3 className="mt-1 text-2xl font-bold text-blue-950 sm:text-3xl">{answer.title}</h3>
      <ul className="mt-4 space-y-2 leading-7 text-slate-700">
        {answer.points.map((point) => <li key={point}>{point}</li>)}
      </ul>
      {answer.cautions.length > 0 && (
        <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-sm font-bold text-amber-950">{pick(locale, "Keep in mind", "Tenga en cuenta")}</p>
          <ul className="mt-1 space-y-1 text-sm leading-6 text-amber-950">
            {answer.cautions.map((caution) => <li key={caution}>{caution}</li>)}
          </ul>
        </div>
      )}
      <p className="mt-5 text-sm font-semibold text-slate-600">{notices.besideAnswer(locale)}</p>
    </section>
  );
}

function SkippedOptions({ result, locale }: { result: SecondLienResult; locale: Locale }) {
  const shown = result.products.filter((item) => item.status !== "ok" && item.status !== "skipped");
  if (shown.length === 0) return null;
  return (
    <ul className="mt-4 space-y-1 text-sm leading-6 text-slate-600">
      {shown.map((item) => (
        <li key={item.id}><span className="font-semibold text-slate-800">{productName(item.id, locale)}:</span> {statusText(item, locale)}</li>
      ))}
    </ul>
  );
}

function Comparison({ result, locale }: { result: SecondLienResult; locale: Locale }) {
  const t = (en: string, es: string) => pick(locale, en, es);
  const change = (item: ProductResult) => {
    const amount = Math.round(item.paymentChange);
    if (amount === 0) return t("same as today", "igual que hoy");
    return amount > 0 ? t(`${formatMoney(amount)} more than today`, `${formatMoney(amount)} más que hoy`) : t(`${formatMoney(-amount)} less than today`, `${formatMoney(-amount)} menos que hoy`);
  };
  const columns: { label: string; value: (item: ProductResult) => string; note?: (item: ProductResult) => string }[] = [
    { label: t("Starting monthly payment", "Pago mensual inicial"), value: (item) => formatMoney(item.monthlyPayment), note: change },
    { label: t("Added cost", "Costo adicional"), value: (item) => formatMoney(item.addedCost) },
    { label: t("Total owed at the end", "Total que debería al final"), value: (item) => formatMoney(item.owedAtEnd) },
    { label: t("Equity left", "Valor acumulado restante"), value: (item) => formatMoney(item.equityLeft) },
  ];
  const keeps = (item: ProductResult) =>
    REPLACES_FIRST_MORTGAGE[item.id] ? t("Replaces your current mortgage", "Reemplaza su hipoteca actual") : t("Keeps your current mortgage", "Conserva su hipoteca actual");

  return (
    <>
      <table className="second-lien-print-table mt-5 hidden w-full border-collapse text-left text-sm md:table">
        <thead>
          <tr className="border-b-2 border-slate-300 align-bottom">
            <th scope="col" className="py-2 pr-3 font-semibold text-slate-600">{t("Option", "Opción")}</th>
            {columns.map((column) => <th key={column.label} scope="col" className="px-3 py-2 text-right font-semibold text-slate-600">{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {result.byCost.map((item) => (
            <tr key={item.id} className="border-b border-slate-200 align-top">
              <th scope="row" className="py-3 pr-3 font-normal">
                <span className="block font-bold text-slate-900">{productName(item.id, locale)}</span>
                <span className="block text-xs leading-5 text-slate-500">{keeps(item)}<br />{enteredText(item, locale)}</span>
              </th>
              {columns.map((column) => (
                <td key={column.label} className="px-3 py-3 text-right tabular-nums">
                  <span className="block font-semibold">{column.value(item)}</span>
                  {column.note && <span className="block text-xs text-slate-500">{column.note(item)}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-5 space-y-4 md:hidden">
        {result.byCost.map((item) => (
          <div key={item.id} className="second-lien-card rounded-xl border border-slate-200 p-4">
            <p className="font-bold text-slate-900">{productName(item.id, locale)}</p>
            <p className="text-xs leading-5 text-slate-500">{keeps(item)}<br />{enteredText(item, locale)}</p>
            <dl className="mt-3 space-y-2 text-sm">
              {columns.map((column) => (
                <div key={column.label} className="flex justify-between gap-3">
                  <dt className="text-slate-600">{column.label}</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {column.value(item)}
                    {column.note && <span className="block text-xs font-normal text-slate-500">{column.note(item)}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      <dl className="mt-5 space-y-3 text-sm leading-6">
        {result.byCost.map((item) => {
          const notes = productNotes(item, locale);
          return notes.length > 0 ? (
            <div key={item.id}>
              <dt className="font-bold text-slate-800">{productName(item.id, locale)}</dt>
              {notes.map((note) => <dd key={note} className="text-slate-600">{note}</dd>)}
            </div>
          ) : null;
        })}
      </dl>
    </>
  );
}

function LearnCard({ id, locale }: { id: ProductId; locale: Locale }) {
  const t = (en: string, es: string) => pick(locale, en, es);
  const card = productCard(id, locale);
  const rows: [string, string][] = [
    [t("How you get the money", "Cómo recibe el dinero"), card.money],
    [t("How you pay it back", "Cómo lo paga"), card.payback],
    [t("Rate", "Tasa"), card.rate],
    [t("Lien position", "Posición del gravamen"), card.position + "."],
    [t("Can suit", "Puede servir para"), card.suits],
    [t("Watch for", "Tenga cuidado con"), card.watch],
  ];
  return (
    <article className={cardClass}>
      <h5 className="text-lg font-bold text-blue-950">{productName(id, locale)}</h5>
      <p className="mt-2 leading-7 text-slate-700">{card.what}</p>
      <dl className="mt-3 space-y-2 text-sm leading-6">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="font-semibold text-slate-800">{label}</dt>
            <dd className="text-slate-600">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
