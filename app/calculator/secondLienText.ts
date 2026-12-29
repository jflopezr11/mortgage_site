// English/Spanish wording for the Second Lien Calculator, shared by the page
// and the results email so both say the same thing.
import type { Locale } from "@/lib/i18n/config";
import { MAX_COMBINED_LTV, TYPICAL_MIN_DRAW_PERCENT, type FieldError, type FieldName, type OptionResult, type ProductId, type SecondLienResult } from "./secondLienMath";

export const pick = (locale: Locale, en: string, es: string) => (locale === "es" ? es : en);

export const formatMoney = (value: number) =>
  (Number.isFinite(value) ? Math.round(value) || 0 : 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

export const formatPercent = (value: number, digits = 3) =>
  `${(Number.isFinite(value) ? value : 0).toLocaleString("en-US", { maximumFractionDigits: digits })}%`;

export const formatYears = (years: number, locale: Locale) =>
  locale === "es" ? `${years} ${years === 1 ? "año" : "años"}` : `${years} ${years === 1 ? "year" : "years"}`;

const NAMES: Record<ProductId, [string, string]> = {
  heloc: ["HELOC", "HELOC"],
  homeEquityLoan: ["Home equity loan", "Préstamo sobre el valor acumulado"],
  secondMortgage: ["Second mortgage", "Segunda hipoteca"],
  cashOut: ["Cash-out refinance", "Refinanciamiento con retiro de efectivo"],
  firstLienHeloc: ["First-lien HELOC", "HELOC en primer gravamen"],
};
export const productName = (id: ProductId, locale: Locale) => NAMES[id][locale === "es" ? 1 : 0];

/** Product name for the middle of a sentence. */
const productInSentence = (id: ProductId, locale: Locale) => {
  const name = productName(id, locale);
  return name.startsWith("HELOC") ? name : name.charAt(0).toLowerCase() + name.slice(1);
};

const joinNames = (items: OptionResult[], locale: Locale) =>
  items
    .map((item, index) => (index === 0 ? productName(item.id, locale) : productInSentence(item.id, locale)))
    .join(pick(locale, " or ", " o "));

// --- Notices ---------------------------------------------------------------

export const notices = {
  exampleRates: (locale: Locale) =>
    pick(
      locale,
      "The rates below are examples, not offers or quotes. Change them to match what you've been quoted.",
      "Las tasas de abajo son ejemplos, no ofertas ni cotizaciones. Cámbielas por las que le hayan cotizado."
    ),
  besideAnswer: (locale: Locale) =>
    pick(
      locale,
      "Estimate only, based on the numbers shown. Not a pre-approval, loan offer, or commitment to lend.",
      "Solo es un estimado basado en los números que se muestran. No es una preaprobación, oferta de préstamo ni compromiso de prestar."
    ),
  full: (locale: Locale) =>
    pick(
      locale,
      `This is an educational estimate based only on the numbers shown. It is not a Loan Estimate, pre-approval, approval, application, offer, or commitment to lend. Payments are principal and interest only. Taxes, insurance, closing costs, and tax effects are not included. HELOC payments cover only the cash you take now. Some HELOCs have a fixed rate and some have a variable rate that can change. The borrowing limit shown assumes total debt of up to ${MAX_COMBINED_LTV}% of your home's value. Actual rates, fees, terms, limits, and eligibility will differ and depend on credit, income, property, and lender guidelines.`,
      `Este es un estimado educativo basado únicamente en los números que se muestran. No es una Estimación de Préstamo, preaprobación, aprobación, solicitud, oferta ni compromiso de prestar. Los pagos incluyen solo capital e intereses. No incluyen impuestos, seguros, costos de cierre ni efectos fiscales. Los pagos de una HELOC cubren solo el efectivo que retira ahora. Algunas HELOC tienen tasa fija y otras una tasa variable que puede cambiar. El límite que se muestra supone una deuda total de hasta el ${MAX_COMBINED_LTV}% del valor de su vivienda. Las tasas, costos, términos, límites y requisitos reales variarán y dependen del crédito, los ingresos, la propiedad y las reglas del prestamista.`
    ),
  licensing: "Joshua Lopez, NMLS #2230624 | Got Mortgage Solutions, a dba of Limestone Investments, Inc., NMLS #2448495",
};

// --- Form ------------------------------------------------------------------

export function fieldCopy(name: FieldName, locale: Locale): { label: string; hint?: string } {
  const t = (en: string, es: string) => pick(locale, en, es);
  const rate = { label: t("Rate (%)", "Tasa (%)") };
  const term = { label: t("Years to repay", "Años para pagar") };
  const copy: Record<FieldName, { label: string; hint?: string }> = {
    homeValue: { label: t("Home value ($)", "Valor de la vivienda ($)") },
    mortgageBalance: { label: t("Mortgage balance ($)", "Saldo de su hipoteca ($)") },
    mortgageRate: { label: t("Mortgage rate (%)", "Tasa de su hipoteca (%)") },
    mortgageYears: { label: t("Years left", "Años restantes") },
    currentPayment: {
      label: t("Monthly payment today ($, optional)", "Pago mensual actual ($, opcional)"),
      hint: t("Principal and interest only. Leave it blank and we'll estimate it.", "Solo capital e intereses. Déjelo en blanco y lo estimamos."),
    },
    cashNeeded: { label: t("How much cash do you need? ($)", "¿Cuánto efectivo necesita? ($)") },
    helocRate: rate,
    helocRepay: term,
    helocLine: {
      label: t("Credit line ($, optional)", "Línea de crédito ($, opcional)"),
      hint: t("Open a bigger line than you need today, and pay only on what you use.", "Abra una línea mayor de lo que necesita hoy y pague solo por lo que use."),
    },
    homeEquityLoanRate: rate,
    homeEquityLoanTerm: term,
    secondMortgageRate: rate,
    secondMortgageTerm: term,
    cashOutRate: rate,
    cashOutTerm: term,
    firstLienHelocRate: rate,
    firstLienHelocRepay: term,
  };
  return copy[name];
}

export function errorText(error: FieldError, locale: Locale): string {
  const min = error.min.toLocaleString("en-US");
  const max = error.max.toLocaleString("en-US");
  switch (error.code) {
    case "required":
      return pick(locale, "Please fill this in.", "Complete este campo.");
    case "number":
      return pick(locale, "Enter a number, like 7.25 or 400,000.", "Escriba un número, como 7.25 o 400,000.");
    case "integer":
      return pick(locale, "Use whole years.", "Use años completos.");
    case "range":
      return pick(locale, `Enter a number from ${min} to ${max}.`, `Escriba un número entre ${min} y ${max}.`);
    case "lineTooSmall":
      return pick(locale, `This should be at least the ${formatMoney(error.min)} you need.`, `Debe ser al menos los ${formatMoney(error.min)} que necesita.`);
    case "lineTooLarge":
      return pick(locale, `That may be more than you can borrow. The most would be about ${formatMoney(error.max)}.`, `Eso puede ser más de lo que puede pedir. El máximo sería de unos ${formatMoney(error.max)}.`);
    case "paymentTooLow":
      return pick(locale, "That's too low to pay off this mortgage. Check the payment, or leave it blank.", "Es muy bajo para pagar esta hipoteca. Revise el pago o déjelo en blanco.");
  }
}

/** A typed payment far above the estimate usually has taxes and insurance in it. */
export const paymentHint = (result: SecondLienResult, locale: Locale): string | null =>
  result.currentPayment > result.estimatedPayment * 1.15
    ? pick(
        locale,
        `We'd estimate about ${formatMoney(result.estimatedPayment)}. If yours includes taxes and insurance, leave those out.`,
        `Nuestro estimado es de unos ${formatMoney(result.estimatedPayment)}. Si el suyo incluye impuestos y seguro, no los cuente.`
      )
    : null;

// --- Results ---------------------------------------------------------------

export const overLimitText = (result: SecondLienResult, locale: Locale) =>
  result.maxCash >= 1000
    ? pick(
        locale,
        `That may be more than you can borrow. With total debt capped at ${MAX_COMBINED_LTV}% of your home's value, the most would be about ${formatMoney(result.maxCash)}.`,
        `Eso puede ser más de lo que puede pedir. Con una deuda total de hasta el ${MAX_COMBINED_LTV}% del valor de su vivienda, el máximo sería de unos ${formatMoney(result.maxCash)}.`
      )
    : pick(
        locale,
        `You may not have enough equity to borrow right now. This assumes total debt of up to ${MAX_COMBINED_LTV}% of your home's value.`,
        `Es posible que aún no tenga suficiente valor acumulado para pedir prestado. Esto supone una deuda total de hasta el ${MAX_COMBINED_LTV}% del valor de su vivienda.`
      );

export function changeText(change: number, locale: Locale): string {
  const amount = Math.round(change);
  if (amount === 0) return pick(locale, "same as today", "igual que hoy");
  return amount > 0
    ? pick(locale, `${formatMoney(amount)} more than today`, `${formatMoney(amount)} más que hoy`)
    : pick(locale, `${formatMoney(-amount)} less than today`, `${formatMoney(-amount)} menos que hoy`);
}

export const rateTypeName = (type: "fixed" | "variable", locale: Locale) =>
  type === "fixed" ? pick(locale, "Fixed", "Fija") : pick(locale, "Variable", "Variable");

const rateWithType = (item: OptionResult, locale: Locale) =>
  item.rateType ? `${formatPercent(item.rate)} ${rateTypeName(item.rateType, locale).toLowerCase()}` : formatPercent(item.rate);

/** The rate and term behind a result, e.g. "8% for 20 years". */
export const optionTerms = (item: OptionResult, locale: Locale) =>
  `${rateWithType(item, locale)} ${pick(locale, "for", "por")} ${formatYears(item.repayYears, locale)}`;

/** What the total payment is made of, e.g. "$1,779 mortgage + $667 HELOC". */
export function paymentParts(item: OptionResult, result: SecondLienResult, locale: Locale): string {
  if (item.replacesMortgage || result.currentPayment === 0) return pick(locale, "One payment", "Un solo pago");
  return `${formatMoney(result.currentPayment)} ${pick(locale, "mortgage", "hipoteca")} + ${formatMoney(item.loanPayment)} ${productInSentence(item.id, locale)}`;
}

/** The loan's size, in one sentence. */
export function loanText(item: OptionResult, result: SecondLienResult, locale: Locale): string {
  const loan = formatMoney(item.loanAmount);
  if (item.creditLine) {
    const line = formatMoney(item.creditLine);
    const start = pick(locale, `A ${line} credit line, using ${loan} now.`, `Una línea de crédito de ${line}, usando ${loan} ahora.`);
    return result.mortgageBalance === 0
      ? start
      : `${start} ${pick(locale, `Your ${formatMoney(result.mortgageBalance)} mortgage stays as it is.`, `Su hipoteca de ${formatMoney(result.mortgageBalance)} queda igual.`)}`;
  }
  if (result.mortgageBalance === 0) return pick(locale, `A ${loan} loan, and your only one.`, `Un préstamo de ${loan}, y el único que tendría.`);
  const balance = formatMoney(result.mortgageBalance);
  return item.replacesMortgage
    ? pick(
        locale,
        `One new ${loan} loan. It pays off your ${balance} mortgage and gives you ${formatMoney(result.cashNeeded)}.`,
        `Un nuevo préstamo de ${loan}. Paga su hipoteca de ${balance} y le da ${formatMoney(result.cashNeeded)}.`
      )
    : pick(
        locale,
        `A ${loan} loan. Your ${balance} mortgage stays as it is.`,
        `Un préstamo de ${loan}. Su hipoteca de ${balance} queda igual.`
      );
}

export function optionNotes(item: OptionResult, result: SecondLienResult, locale: Locale): string[] {
  const t = (en: string, es: string) => pick(locale, en, es);
  const notes: string[] = [];
  if (item.replacesMortgage && result.mortgageBalance > 0 && item.rate > result.mortgageRate) {
    notes.push(
      t(
        `You give up your ${formatPercent(result.mortgageRate)} rate. Everything you owe moves to ${formatPercent(item.rate)}.`,
        `Pierde su tasa de ${formatPercent(result.mortgageRate)}. Todo lo que debe pasa a ${formatPercent(item.rate)}.`
      )
    );
  }
  if (item.creditLine) {
    const rest = formatMoney(item.creditLine - item.loanAmount);
    notes.push(
      t(
        `The other ${rest} stays available during the draw period, often 5 years. You don't make payments on it until you use it.`,
        `Los otros ${rest} quedan disponibles durante el período de retiro, a menudo 5 años. No paga por ellos hasta que los use.`
      )
    );
    const minimum = (item.creditLine * TYPICAL_MIN_DRAW_PERCENT) / 100;
    if (item.loanAmount < minimum) {
      notes.push(
        t(
          `Some lenders ask you to take at least ${TYPICAL_MIN_DRAW_PERCENT}% up front. On this line that would be ${formatMoney(minimum)}.`,
          `Algunos prestamistas piden retirar al menos el ${TYPICAL_MIN_DRAW_PERCENT}% al inicio. En esta línea serían ${formatMoney(minimum)}.`
        )
      );
    }
  }
  if (item.rateType === "fixed") {
    notes.push(t(`Fixed rate. It stays at ${formatPercent(item.rate)}.`, `Tasa fija. Se mantiene en ${formatPercent(item.rate)}.`));
  }
  if (item.higherRate) {
    notes.push(
      t(
        `Variable rate. It can change. At ${formatPercent(item.higherRate.rate)}, your total would start at ${formatMoney(item.higherRate.totalPayment)}.`,
        `Tasa variable. Puede cambiar. Con ${formatPercent(item.higherRate.rate)}, su total empezaría en ${formatMoney(item.higherRate.totalPayment)}.`
      )
    );
  }
  notes.push(interestText(item, locale));
  return notes;
}

function interestText(item: OptionResult, locale: Locale): string {
  const years = formatYears(item.repayYears, locale);
  const amount = formatMoney(Math.abs(item.extraInterest));
  // A variable rate or a second draw would change this total.
  const same = item.rateType === "variable" ? pick(locale, " and the rate stays the same", " y la tasa no cambia") : "";
  return item.extraInterest >= 0
    ? pick(locale, `About ${amount} in extra interest if you keep it all ${years}${same}.`, `Unos ${amount} en intereses adicionales si lo conserva los ${years}${same}.`)
    : pick(locale, `About ${amount} less interest than your mortgage today, if you keep it all ${years}${same}.`, `Unos ${amount} menos en intereses que su hipoteca actual, si lo conserva los ${years}${same}.`);
}

export type Highlight = { label: string; title: string; detail: string };

/** The one or two things worth reading first. */
export function buildHighlights(result: SecondLienResult, locale: Locale): Highlight[] {
  if (result.overLimit || result.options.length === 0) return [];
  const t = (en: string, es: string) => pick(locale, en, es);
  const lowest = result.lowestPayment[0];
  const least = result.leastInterest[0];
  const highlights: Highlight[] = [
    {
      label: result.options.length > 1 ? t("Lowest payment to start", "El pago inicial más bajo") : t("Your payment to start", "Su pago inicial"),
      title: joinNames(result.lowestPayment, locale),
      detail: t(
        `${formatMoney(lowest.totalPayment)} a month in total, ${changeText(lowest.change, locale)}.`,
        `${formatMoney(lowest.totalPayment)} al mes en total, ${changeText(lowest.change, locale)}.`
      ),
    },
  ];
  if (result.options.length > 1) {
    highlights.push({
      label: t("Least interest over the full term", "Menos intereses en todo el plazo"),
      title: joinNames(result.leastInterest, locale),
      detail: interestText(least, locale),
    });
  }
  return highlights;
}

/** Home equity loan and HELOC, side by side: the two people mix up most. */
export function equityLoanVsHeloc(locale: Locale): { name: string; summary: string; rows: [string, string][] }[] {
  const t = (en: string, es: string) => pick(locale, en, es);
  const money = t("How you get the money", "Cómo recibe el dinero");
  const rate = t("Rate", "Tasa");
  const pay = t("Payments", "Pagos");
  const watch = t("Watch for", "Tenga cuidado con");
  return [
    {
      name: productName("homeEquityLoan", locale),
      summary: t("A lump sum with a fixed payment.", "Una suma única con un pago fijo."),
      rows: [
        [money, t("All at once, one time.", "Todo de una vez, una sola vez.")],
        [rate, t("Fixed.", "Fija.")],
        [pay, t("The same amount every month.", "La misma cantidad cada mes.")],
        [watch, t("If you need more later, you'd have to apply for a new loan.", "Si necesita más después, tendría que solicitar un nuevo préstamo.")],
      ],
    },
    {
      name: productName("heloc", locale),
      summary: t("Money when you need it, a lot like a credit card.", "Dinero cuando lo necesita, muy parecido a una tarjeta de crédito."),
      rows: [
        [money, t("As you need it, during the draw period. That's often the first 5 years. Some lenders ask you to take a minimum amount up front.", "Según lo necesite, durante el período de retiro. A menudo son los primeros 5 años. Algunos prestamistas piden retirar una cantidad mínima al inicio.")],
        [rate, t("Fixed or variable, depending on the HELOC.", "Fija o variable, según la HELOC.")],
        [pay, t("Based on what you've used, not on the whole line.", "Según lo que haya usado, no sobre toda la línea.")],
        [watch, t("Your payment goes up when you use more. With a variable rate, it can also go up when rates rise.", "Su pago sube cuando usa más. Con una tasa variable, también puede subir cuando suben las tasas.")],
      ],
    },
  ];
}

export const helocExample = (locale: Locale) =>
  pick(
    locale,
    "For example: you need $50,000 today and qualify for a $150,000 HELOC. You could open the full line, use $50,000 now, and have the other $100,000 there if something comes up during the draw period.",
    "Por ejemplo: necesita $50,000 hoy y califica para una HELOC de $150,000. Podría abrir la línea completa, usar $50,000 ahora y tener los otros $100,000 disponibles si surge algo durante el período de retiro."
  );

/** The other options, in one plain line each, with the main thing to watch for. */
export function otherProducts(locale: Locale): { id: ProductId; what: string; watch: string }[] {
  const t = (en: string, es: string) => pick(locale, en, es);
  return [
    {
      id: "secondMortgage",
      what: t("A separate loan on top of the mortgage you already have. All at once, with set payments.", "Un préstamo aparte, además de la hipoteca que ya tiene. Todo de una vez, con pagos establecidos."),
      watch: t("It adds a second payment every month, and your home secures it.", "Agrega un segundo pago cada mes, y su vivienda lo garantiza."),
    },
    {
      id: "cashOut",
      what: t("One new, bigger mortgage. It pays off your current one, and you keep the difference.", "Una nueva hipoteca más grande. Paga la actual y usted se queda con la diferencia."),
      watch: t("If your current rate is low, you give it up on everything you owe.", "Si su tasa actual es baja, la pierde sobre todo lo que debe."),
    },
    {
      id: "firstLienHeloc",
      what: t("A HELOC that takes the place of your current mortgage. The rate can be fixed or variable.", "Una HELOC que toma el lugar de su hipoteca actual. La tasa puede ser fija o variable."),
      watch: t("With a variable rate, an increase hits everything you owe, not just the new cash.", "Con una tasa variable, un aumento afecta todo lo que debe, no solo el efectivo nuevo."),
    },
  ];
}
