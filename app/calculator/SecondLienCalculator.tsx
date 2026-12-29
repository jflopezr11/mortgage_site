"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import Link from "next/link";
import { localizedPath, type Locale } from "@/lib/i18n/config";
import EmailResultsForm from "./EmailResultsForm";
import { HomeBar, PaymentBar, PaymentLegend } from "./SecondLienCharts";
import {
  EXAMPLE_FORM,
  HOME_FIELDS,
  PRODUCT_FIELDS,
  PRODUCT_IDS,
  calculateSecondLien,
  isCreditLine,
  parseNumber,
  type FieldErrors,
  type FieldName,
  type ProductId,
  type SecondLienForm,
  type SecondLienResult,
} from "./secondLienMath";
import {
  buildHighlights,
  changeText,
  equityLoanVsHeloc,
  errorText,
  fieldCopy,
  formatMoney,
  helocExample,
  loanText,
  notices,
  optionNotes,
  optionTerms,
  otherProducts,
  overLimitText,
  paymentHint,
  paymentParts,
  pick,
  productName,
  rateTypeName,
} from "./secondLienText";

// Prints only the results, and only while this calculator is on screen.
const PRINT_STYLES = `@media print {
  header, footer, .second-lien-no-print { display: none !important; }
  .second-lien-card { break-inside: avoid; }
}`;

const MONEY_FIELDS: FieldName[] = ["homeValue", "mortgageBalance", "currentPayment", "cashNeeded", "helocLine"];
const SLIDER_STEP = 5_000;

/** What the visitor has entered, kept by the page while another tab is open. */
export type SecondLienDraft = { form: SecondLienForm };

const panelClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";
// Kept whole when printed. The payment panel is taller than a page, so it isn't one of these.
const cardClass = `second-lien-card ${panelClass}`;
const headingClass = "text-xl font-bold text-blue-950";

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
  const [form, setForm] = useState<SecondLienForm>(draftRef?.current?.form ?? EXAMPLE_FORM);
  const [focused, setFocused] = useState<FieldName | null>(null);
  const [showEmail, setShowEmail] = useState(false);
  const lastResult = useRef<SecondLienResult | null>(null);

  useEffect(() => {
    if (draftRef) draftRef.current = { form };
  }, [draftRef, form]);

  const { errors, result: current } = useMemo(() => calculateSecondLien(form), [form]);
  // While a home field is blank or half typed, keep the last picture on screen, dimmed.
  useEffect(() => {
    if (current) lastResult.current = current;
  }, [current]);
  const result = current ?? lastResult.current;
  const stale = !current;

  const setField = (name: FieldName, value: string) => setForm((previous) => ({ ...previous, [name]: value }));
  const toggleOption = (id: ProductId) =>
    setForm((previous) => ({
      ...previous,
      options: previous.options.includes(id) ? previous.options.filter((item) => item !== id) : [...previous.options, id],
    }));

  const setRateType = (id: ProductId, type: "fixed" | "variable") =>
    setForm((previous) => ({
      ...previous,
      fixedRates: type === "fixed" ? [...previous.fixedRates.filter((item) => item !== id), id] : previous.fixedRates.filter((item) => item !== id),
    }));

  const fieldProps = {
    form,
    // Don't correct people while they are still typing.
    errors: focused ? { ...errors, [focused]: undefined } : errors,
    locale,
    onChange: setField,
    onFocus: setFocused,
    onBlur: (name: FieldName) => {
      setFocused(null);
      const value = parseNumber(form[name]);
      if (MONEY_FIELDS.includes(name) && value !== null && Number.isFinite(value)) {
        setField(name, value.toLocaleString("en-US", { maximumFractionDigits: 2 }));
      }
    },
  };

  const Title = standalone ? "h1" : "h2";
  const hasMortgage = parseNumber(form.mortgageBalance) !== 0;
  const hint = current && focused !== "currentPayment" ? paymentHint(current, locale) : null;
  const sliderMax = result ? Math.floor(result.maxCash / SLIDER_STEP) * SLIDER_STEP : 0;
  const highlights = result ? buildHighlights(result, locale) : [];
  const complete = Boolean(current) && highlights.length > 0;
  const scale = result ? Math.max(result.currentPayment, ...result.options.map((item) => item.totalPayment)) : 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 text-slate-900">
      <style>{PRINT_STYLES}</style>

      <div className="text-center">
        <Title className="text-3xl font-bold text-blue-950 sm:text-4xl">{t("Second Lien Calculator", "Calculadora de segundo gravamen")}</Title>
        <p className="mt-2 text-lg text-slate-600">
          {t("See what using your home equity does to your monthly payment", "Vea cómo cambia su pago mensual al usar el valor acumulado de su vivienda")}
        </p>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <section className={`second-lien-no-print ${cardClass}`} aria-labelledby="second-lien-home-heading">
          <h3 id="second-lien-home-heading" className={headingClass}>{t("Your home", "Su vivienda")}</h3>
          <p className="mt-1 text-sm text-slate-600">{t("These are example numbers. Type yours over them.", "Estos números son un ejemplo. Escriba los suyos.")}</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {HOME_FIELDS.map((name) =>
              hasMortgage || name === "homeValue" || name === "mortgageBalance" ? <NumberField key={name} name={name} {...fieldProps} /> : null
            )}
            {hasMortgage && (
              <div className="col-span-2">
                <NumberField name="currentPayment" {...fieldProps} placeholder={current ? t(`About ${formatMoney(current.estimatedPayment)}`, `Unos ${formatMoney(current.estimatedPayment)}`) : undefined} />
                {hint && <p className="mt-1 text-sm text-amber-800">{hint}</p>}
              </div>
            )}
          </div>
        </section>

        <section className={cardClass} aria-labelledby="second-lien-cash-heading">
          <h3 id="second-lien-cash-heading" className={headingClass}>{t("The cash you need", "El efectivo que necesita")}</h3>
          <div className="second-lien-no-print mt-4">
            <NumberField name="cashNeeded" {...fieldProps} />
            {sliderMax > SLIDER_STEP && (
              <>
                <input
                  type="range"
                  min={SLIDER_STEP}
                  max={sliderMax}
                  step={SLIDER_STEP}
                  value={Math.min(Math.max(result?.cashNeeded ?? SLIDER_STEP, SLIDER_STEP), sliderMax)}
                  onChange={(event) => setField("cashNeeded", Number(event.target.value).toLocaleString("en-US"))}
                  aria-label={t("Cash you need", "Efectivo que necesita")}
                  aria-valuetext={formatMoney(result?.cashNeeded ?? 0)}
                  className="mt-4 h-6 w-full cursor-pointer accent-blue-900"
                />
                <div className="flex justify-between gap-4 text-xs text-slate-500">
                  <span>{formatMoney(SLIDER_STEP)}</span>
                  <span className="text-right">{t("You may be able to borrow up to about", "Podría pedir hasta unos")} {formatMoney(result?.maxCash ?? 0)}</span>
                </div>
              </>
            )}
          </div>
          {result && (
            <div className={`mt-6 transition-opacity ${stale ? "opacity-40" : ""}`}>
              <h4 className="mb-2 text-sm font-semibold text-slate-800">{t(`Your ${formatMoney(result.homeValue)} home`, `Su vivienda de ${formatMoney(result.homeValue)}`)}</h4>
              <HomeBar result={result} locale={locale} />
            </div>
          )}
        </section>
      </div>

      {result?.overLimit && !stale && (
        <p role="status" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">{overLimitText(result, locale)}</p>
      )}

      {result && !result.overLimit && (
        <section className={`mt-6 ${panelClass}`} aria-labelledby="second-lien-payment-heading">
          <h3 id="second-lien-payment-heading" className={headingClass}>{t("Your monthly payment", "Su pago mensual")}</h3>

          <fieldset className="second-lien-no-print mt-3">
            <legend className="text-sm text-slate-600">{t("Choose what to compare", "Elija qué comparar")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRODUCT_IDS.map((id) => {
                const on = form.options.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-400 focus-within:ring-offset-1 ${on ? "border-blue-900 bg-blue-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"}`}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggleOption(id)} className="sr-only" />
                    <span aria-hidden="true">{on ? "✓" : "+"}</span>
                    {productName(id, locale)}
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">{notices.exampleRates(locale)}</p>
          </fieldset>

          {stale && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{t("Finish your home and cash numbers to update this.", "Complete los números de su vivienda y efectivo para actualizar esto.")}</p>}

          <div className={`transition-opacity ${stale ? "opacity-40" : ""}`}>
            {highlights.length > 0 && (
              <dl className={`mt-5 grid gap-3 ${highlights.length > 1 ? "sm:grid-cols-2" : ""}`}>
                {highlights.map((item) => (
                  <div key={item.label} className="rounded-xl bg-blue-50 p-4">
                    <dt className="text-sm text-slate-600">{item.label}</dt>
                    <dd className="mt-0.5 text-lg font-bold text-blue-950">{item.title}</dd>
                    <dd className="text-sm leading-6 text-slate-700">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-6"><PaymentLegend result={result} locale={locale} /></div>

            <ul className="mt-4 divide-y divide-slate-200">
              {result.currentPayment > 0 && (
                <li className="pb-5">
                  <RowHeading name={t("Today", "Hoy")} amount={result.currentPayment} locale={locale} />
                  <PaymentBar result={result} scale={scale} />
                  <p className="mt-1.5 text-sm text-slate-600">{t("Your mortgage, principal and interest", "Su hipoteca, capital e intereses")}</p>
                </li>
              )}
              {PRODUCT_IDS.filter((id) => form.options.includes(id)).map((id) => {
                const item = result.options.find((option) => option.id === id);
                const { rate, repay, line } = PRODUCT_FIELDS[id];
                return (
                  <li key={id} className="second-lien-card py-5">
                    <RowHeading name={productName(id, locale)} amount={item?.totalPayment} note={item && result.currentPayment > 0 ? changeText(item.change, locale) : undefined} locale={locale} />
                    {item && (
                      <>
                        <PaymentBar item={item} result={result} scale={scale} />
                        <p className="mt-1.5 text-sm font-semibold text-slate-800">{paymentParts(item, result, locale)}</p>
                      </>
                    )}
                    <div className="mt-3 grid gap-4 md:grid-cols-[1fr_auto] md:gap-8">
                      <div className="text-sm leading-6 text-slate-600">
                        {item ? (
                          <>
                            <p className="font-semibold text-slate-800">{loanText(item, result, locale)}</p>
                            <p className="hidden print:block">{optionTerms(item, locale)}</p>
                            {optionNotes(item, result, locale).map((note) => <p key={note}>{note}</p>)}
                          </>
                        ) : (
                          <p>{t("Finish this option's numbers to see its payment.", "Complete los números de esta opción para ver su pago.")}</p>
                        )}
                      </div>
                      <div role="group" aria-label={productName(id, locale)} className={`second-lien-no-print grid grid-cols-2 content-start gap-3 md:w-80`}>
                        {[rate, repay].map((name) => <NumberField key={name} name={name} {...fieldProps} />)}
                        {isCreditLine(id) && (
                          <fieldset className="col-span-2">
                            <legend className="mb-1 text-sm font-semibold leading-5 text-slate-800">{t("Type of rate", "Tipo de tasa")}</legend>
                            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 bg-white p-1">
                              {(["variable", "fixed"] as const).map((type) => {
                                const on = form.fixedRates.includes(id) === (type === "fixed");
                                return (
                                  <label key={type} className={`flex cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-400 ${on ? "bg-blue-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                                    <input type="radio" name={`second-lien-${id}-rate-type`} checked={on} onChange={() => setRateType(id, type)} className="sr-only" />
                                    {rateTypeName(type, locale)}
                                  </label>
                                );
                              })}
                            </div>
                          </fieldset>
                        )}
                        {line && <div className="col-span-2"><NumberField name={line} {...fieldProps} placeholder={t("Same as the cash you need", "Igual al efectivo que necesita")} /></div>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            {form.options.length === 0 && <p className="mt-2 text-slate-600">{t("Pick at least one option above.", "Elija al menos una opción arriba.")}</p>}
          </div>

          <p className="mt-2 text-sm font-semibold text-slate-600">{notices.besideAnswer(locale)}</p>
        </section>
      )}

      {complete && (
        <section className={`second-lien-no-print mt-6 ${cardClass}`}>
          <h3 className={headingClass}>{t("Want real numbers for your home?", "¿Quiere números reales para su vivienda?")}</h3>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ContactLink locale={locale}>{t("Talk it over with Joshua", "Hable con Joshua")}</ContactLink>
            {emailEnabled && !showEmail && <PlainButton onClick={() => setShowEmail(true)}>{t("Email me this", "Enviármelo por correo")}</PlainButton>}
            <PlainButton onClick={() => window.print()}>{t("Print or save as PDF", "Imprimir o guardar como PDF")}</PlainButton>
          </div>
          {emailEnabled && showEmail && <EmailResultsForm form={form} locale={locale} />}
        </section>
      )}

      <details className="second-lien-no-print mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <summary className="cursor-pointer text-lg font-bold text-blue-950">{t("What's the difference between these?", "¿Cuál es la diferencia entre estas opciones?")}</summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {equityLoanVsHeloc(locale).map((side) => (
            <section key={side.name} className="rounded-xl bg-blue-50 p-4">
              <h4 className="text-lg font-bold text-blue-950">{side.name}</h4>
              <p className="font-semibold text-slate-800">{side.summary}</p>
              <dl className="mt-3 space-y-2 text-sm leading-6">
                {side.rows.map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-semibold text-slate-800">{label}</dt>
                    <dd className="text-slate-700">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <p className="mt-4 leading-7 text-slate-700">{helocExample(locale)}</p>
        <p className="mt-2 leading-7 text-slate-700">
          {t(
            "Both sit behind your first mortgage, so they're called second liens, and your home secures them.",
            "Ambos quedan detrás de su primera hipoteca, por eso se llaman segundos gravámenes, y su vivienda los garantiza."
          )}
        </p>
        <h4 className="mt-6 font-bold text-blue-950">{t("The other options", "Las otras opciones")}</h4>
        <dl className="mt-2 space-y-4 text-sm leading-6">
          {otherProducts(locale).map((item) => (
            <div key={item.id}>
              <dt className="font-bold text-slate-900">{productName(item.id, locale)}</dt>
              <dd className="text-slate-700">{item.what}</dd>
              <dd className="text-slate-600"><span className="font-semibold">{t("Watch for:", "Tenga cuidado:")}</span> {item.watch}</dd>
            </div>
          ))}
        </dl>
      </details>

      <div className="mt-8 border-t border-slate-300 pt-4 text-xs leading-5 text-slate-600">
        <p>{notices.full(locale)}</p>
        <p className="mt-2">{notices.licensing}</p>
      </div>
    </div>
  );
}

function RowHeading({ name, amount, note, locale }: { name: string; amount?: number; note?: string; locale: Locale }) {
  return (
    <div className="mb-1.5 flex items-end justify-between gap-3">
      <h4 className="font-bold text-slate-900">{name}</h4>
      {amount !== undefined && (
        <p className="text-right">
          <span className="text-xl font-bold tabular-nums text-slate-900">{formatMoney(amount)}</span>
          <span className="text-sm text-slate-600">{pick(locale, "/mo", "/mes")}</span>
          {note && <span className="block text-sm text-slate-600">{note}</span>}
        </p>
      )}
    </div>
  );
}

function ContactLink({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <Link href={`${localizedPath(locale, "/contact")}?service=mortgage`} className="rounded-full border border-blue-900 bg-blue-900 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800">
      {children}
    </Link>
  );
}

function PlainButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full border border-solid border-blue-900 bg-white px-6 py-2.5 text-sm font-bold text-blue-900 transition hover:bg-blue-50">
      {children}
    </button>
  );
}

function NumberField({
  name,
  form,
  errors,
  locale,
  placeholder,
  onChange,
  onFocus,
  onBlur,
}: {
  name: FieldName;
  form: SecondLienForm;
  errors: FieldErrors;
  locale: Locale;
  placeholder?: string;
  onChange: (name: FieldName, value: string) => void;
  onFocus: (name: FieldName) => void;
  onBlur: (name: FieldName) => void;
}) {
  const copy = fieldCopy(name, locale);
  const error = errors[name];
  const id = `second-lien-${name}`;
  const describedBy = [copy.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className="mb-1 text-sm font-semibold leading-5 text-slate-800">{copy.label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        maxLength={20}
        value={form[name]}
        placeholder={placeholder}
        onChange={(event) => onChange(name, event.target.value)}
        onFocus={() => onFocus(name)}
        onBlur={() => onBlur(name)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-auto w-full rounded-xl border bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-blue-700 focus:ring-2 focus:ring-blue-200 ${error ? "border-red-600" : "border-slate-300"}`}
      />
      {copy.hint && <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-slate-500">{copy.hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{errorText(error, locale)}</p>}
    </div>
  );
}
