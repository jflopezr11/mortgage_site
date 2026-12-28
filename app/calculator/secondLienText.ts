// English/Spanish wording for the Second Lien Calculator, shared by the page
// and the results email so both say the same thing.
import type { Locale } from "@/lib/i18n/config";
import {
  MAX_COMBINED_LTV,
  VARIABLE_RATE_STRESS_POINTS,
  type FieldError,
  type FieldName,
  type Priority,
  type ProductId,
  type ProductResult,
  type ProductStatus,
  type SecondLienResult,
} from "./secondLienMath";

export const pick = (locale: Locale, en: string, es: string) => (locale === "es" ? es : en);

export const formatMoney = (value: number) =>
  (Number.isFinite(value) ? Math.round(value) || 0 : 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

export const formatPercent = (value: number, digits = 2) =>
  `${(Number.isFinite(value) ? value : 0).toLocaleString("en-US", { maximumFractionDigits: digits })}%`;

export const formatYears = (years: number, locale: Locale) =>
  locale === "es" ? `${years} ${years === 1 ? "año" : "años"}` : `${years} ${years === 1 ? "year" : "years"}`;

const NAMES: Record<ProductId, [string, string]> = {
  secondMortgage: ["Second mortgage", "Segunda hipoteca"],
  homeEquityLoan: ["Home equity loan", "Préstamo sobre el valor acumulado"],
  heloc: ["HELOC", "HELOC"],
  hei: ["Home equity investment (HEI)", "Inversión en el valor de la vivienda (HEI)"],
  cashOut: ["Cash-out refinance", "Refinanciamiento con retiro de efectivo"],
  firstLienHeloc: ["First-lien HELOC", "HELOC en primer gravamen"],
};
export const productName = (id: ProductId, locale: Locale) => NAMES[id][locale === "es" ? 1 : 0];

/** Product name for the middle of a sentence. */
export const productInSentence = (id: ProductId, locale: Locale) => {
  const name = productName(id, locale);
  return name.startsWith("HELOC") ? name : name.charAt(0).toLowerCase() + name.slice(1);
};

/** The rate, term and fees behind a result, e.g. "8.25% for 20 years, $2,000 fees". */
export function enteredText({ id, entered }: ProductResult, locale: Locale): string {
  const t = (en: string, es: string) => pick(locale, en, es);
  const value = (name: FieldName) => entered[name] ?? 0;
  const years = (name: FieldName) => formatYears(value(name), locale);
  const fees = (name: FieldName) => t(`${formatMoney(value(name))} fees`, `${formatMoney(value(name))} de costos`);
  const loan = (rate: FieldName, term: FieldName, fee: FieldName) =>
    `${formatPercent(value(rate), 3)} ${t("for", "por")} ${years(term)}, ${fees(fee)}`;
  const line = (rate: FieldName, draw: FieldName, repay: FieldName, fee: FieldName) =>
    `${formatPercent(value(rate), 3)}, ${years(draw)} ${t("to draw", "para retirar")}, ${years(repay)} ${t("to repay", "para pagar")}, ${fees(fee)}`;
  switch (id) {
    case "secondMortgage":
      return loan("secondMortgageRate", "secondMortgageTerm", "secondMortgageFees");
    case "homeEquityLoan":
      return loan("homeEquityLoanRate", "homeEquityLoanTerm", "homeEquityLoanFees");
    case "cashOut":
      return loan("cashOutRate", "cashOutTerm", "cashOutFees");
    case "heloc":
      return line("helocRate", "helocDraw", "helocRepay", "helocFees");
    case "firstLienHeloc":
      return line("firstLienHelocRate", "firstLienHelocDraw", "firstLienHelocRepay", "firstLienHelocFees");
    case "hei":
      return [
        t(`${formatPercent(value("heiShare"))} of future value`, `${formatPercent(value("heiShare"))} del valor futuro`),
        t(`due within ${years("heiTerm")}`, `se liquida en ${years("heiTerm")}`),
        entered.heiCap === undefined ? "" : t(`${formatPercent(entered.heiCap)} yearly cap`, `límite anual de ${formatPercent(entered.heiCap)}`),
        fees("heiFees"),
      ].filter(Boolean).join(", ");
  }
}

export const PRIORITY_LABELS: Record<Priority, [string, string]> = {
  cost: ["Lowest total cost", "El menor costo total"],
  payment: ["Lowest monthly payment", "El menor pago mensual"],
  draw: ["Draw money as I need it", "Retirar dinero según lo necesite"],
};

// --- Notices ---------------------------------------------------------------

export const notices = {
  beforeInputs: (locale: Locale) =>
    pick(
      locale,
      "For education only. Every result is based on the numbers you enter. This is not a loan application or a rate quote.",
      "Solo con fines educativos. Cada resultado se basa en los números que usted ingrese. No es una solicitud de préstamo ni una cotización de tasa."
    ),
  besideAnswer: (locale: Locale) =>
    pick(
      locale,
      "Estimate only, based on your numbers. Not a pre-approval, loan offer, or commitment to lend.",
      "Solo es un estimado basado en sus números. No es una preaprobación, oferta de préstamo ni compromiso de prestar."
    ),
  full: (locale: Locale) =>
    pick(
      locale,
      "This is an educational estimate based only on the numbers entered. It is not a Loan Estimate, pre-approval, approval, application, offer, or commitment to lend. Actual rates, fees, terms, home values, and eligibility will differ and depend on credit, income, property, and lender or investor guidelines. It does not include taxes, insurance, tax effects, or an income or credit review. A home equity investment is not a loan, and what you owe depends on your home's future value.",
      "Este es un estimado educativo basado únicamente en los números ingresados. No es una Estimación de Préstamo, preaprobación, aprobación, solicitud, oferta ni compromiso de prestar. Las tasas, costos, términos, valores de vivienda y requisitos reales variarán y dependen del crédito, los ingresos, la propiedad y las reglas del prestamista o inversionista. No incluye impuestos, seguros, efectos fiscales ni una revisión de ingresos o crédito. Una inversión en el valor de la vivienda no es un préstamo, y lo que usted deba depende del valor futuro de su vivienda."
    ),
  licensing: "Joshua Lopez, NMLS #2230624 | Got Mortgage Solutions, a dba of Limestone Investments, Inc., NMLS #2448495",
};

export const assumptionNotes = (result: SecondLienResult, locale: Locale): string[] => [
  pick(
    locale,
    `Added cost means interest and fees over ${formatYears(result.years, locale)}, minus the interest your current mortgage would cost anyway. For an HEI, it is what you would owe minus the cash you received, plus fees.`,
    `El costo adicional es el interés y los costos durante ${formatYears(result.years, locale)}, menos el interés que su hipoteca actual costaría de todos modos. Para una HEI, es lo que usted debería menos el efectivo que recibió, más los costos.`
  ),
  pick(
    locale,
    "Loan fees are added to the new balance. Any fee left blank is counted as $0. Credit lines assume you take all the cash on day one and pay only interest until the draw period ends.",
    "Los costos del préstamo se suman al nuevo saldo. Los costos en blanco se cuentan como $0. Las líneas de crédito suponen que usted retira todo el efectivo el primer día y paga solo intereses hasta que termina el período de retiro."
  ),
  result.appreciation === null
    ? pick(locale, "Your home's value is assumed to stay the same.", "Se supone que el valor de su vivienda no cambia.")
    : pick(
        locale,
        `Your home's value is assumed to change ${formatPercent(result.appreciation)} a year.`,
        `Se supone que el valor de su vivienda cambia ${formatPercent(result.appreciation)} al año.`
      ),
];

// --- Form ------------------------------------------------------------------

export type FieldCopy = { label: string; hint?: string; example?: string };

export function fieldCopy(name: FieldName, locale: Locale): FieldCopy {
  const t = (en: string, es: string) => pick(locale, en, es);
  const example = (value: string) => t(`e.g. ${value}`, `ej. ${value}`);
  const rateHint = t("From your lender or loan officer", "De su prestamista u oficial de préstamos");
  const rate = { label: t("Rate (%)", "Tasa (%)"), hint: rateHint };
  const term = { label: t("Years to repay", "Años para pagar"), example: example("20") };
  const draw = {
    label: t("Draw period (years)", "Período de retiro (años)"),
    hint: t("When you can take money out", "Cuando puede retirar dinero"),
    example: example("10"),
  };
  const repay = {
    label: t("Repayment period (years)", "Período de pago (años)"),
    hint: t("After the draw period ends", "Después del período de retiro"),
    example: example("20"),
  };
  const fees = { label: t("Fees ($, optional)", "Costos ($, opcional)"), hint: t("Closing and lender fees", "Costos de cierre y del prestamista") };

  const copy: Record<FieldName, FieldCopy> = {
    homeValue: { label: t("Home value ($)", "Valor de la vivienda ($)"), hint: t("Your best estimate is fine", "Su mejor estimado está bien"), example: example("800,000") },
    mortgageBalance: { label: t("Current mortgage balance ($)", "Saldo de su hipoteca actual ($)"), hint: t("On your mortgage statement. Enter 0 if paid off", "En su estado de cuenta. Escriba 0 si ya la pagó"), example: example("400,000") },
    mortgageRate: { label: t("Current mortgage rate (%)", "Tasa de su hipoteca actual (%)"), hint: t("On your mortgage statement", "En su estado de cuenta hipotecario"), example: example("3.25") },
    mortgageYears: { label: t("Years left on your mortgage", "Años restantes de su hipoteca"), hint: t("Whole years", "Años completos"), example: example("25") },
    cashNeeded: { label: t("Cash you need ($)", "Efectivo que necesita ($)"), example: example("100,000") },
    years: { label: t("Years until you sell, refinance, or pay it off", "Años hasta vender, refinanciar o pagarlo"), hint: t("This changes the answer more than most people expect", "Esto cambia la respuesta más de lo que muchos esperan"), example: example("10") },
    extraMonthly: { label: t("Extra you could pay monthly ($, optional)", "Extra que podría pagar al mes ($, opcional)"), hint: t("Applied the same way to every option", "Se aplica igual a todas las opciones"), example: example("250") },
    appreciation: { label: t("Yearly change in home value (%)", "Cambio anual del valor de la vivienda (%)"), hint: t("Your guess. Needed to compare an HEI", "Su estimado. Necesario para comparar una HEI"), example: example("3") },
    secondMortgageRate: rate,
    secondMortgageTerm: term,
    secondMortgageFees: fees,
    homeEquityLoanRate: rate,
    homeEquityLoanTerm: term,
    homeEquityLoanFees: fees,
    helocRate: rate,
    helocDraw: draw,
    helocRepay: repay,
    helocFees: fees,
    heiShare: { label: t("Share of future home value (%)", "Parte del valor futuro de la vivienda (%)"), hint: t("On the investor's offer. Use the share of total value, not only of the growth", "En la oferta del inversionista. Use la parte del valor total, no solo del aumento") },
    heiCap: { label: t("Yearly cost cap (%, optional)", "Límite de costo anual (%, opcional)"), hint: t("The most it can cost per year, if the offer has one", "Lo máximo que puede costar al año, si la oferta lo incluye") },
    heiTerm: { label: t("Must be paid off within (years)", "Debe liquidarse en (años)"), hint: t("On the investor's offer", "En la oferta del inversionista"), example: example("10") },
    heiFees: fees,
    cashOutRate: { label: t("New mortgage rate (%)", "Tasa de la nueva hipoteca (%)"), hint: rateHint },
    cashOutTerm: { ...term, example: example("30") },
    cashOutFees: fees,
    firstLienHelocRate: rate,
    firstLienHelocDraw: draw,
    firstLienHelocRepay: repay,
    firstLienHelocFees: fees,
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
  }
}

export function statusText(item: ProductStatus, locale: Locale): string | null {
  switch (item.status) {
    case "ok":
      return null;
    case "skipped":
      return item.id === "hei"
        ? pick(locale, "Enter the investor's share to compare this.", "Ingrese la parte del inversionista para comparar esta opción.")
        : pick(locale, "Enter a rate to compare this.", "Ingrese una tasa para comparar esta opción.");
    case "incomplete": {
      const missing = item.missing.map((name) => fieldCopy(name, locale).label).join(", ");
      return pick(locale, `Still needed: ${missing}.`, `Falta: ${missing}.`);
    }
    case "invalid":
      return pick(locale, "Fix the highlighted number to compare this.", "Corrija el número marcado para comparar esta opción.");
    case "overLimit":
      return pick(
        locale,
        `May not fit: total debt would be ${formatPercent(item.combinedLtv, 0)} of your home's value. This calculator assumes a limit of ${item.limit}%.`,
        `Es posible que no aplique: la deuda total sería ${formatPercent(item.combinedLtv, 0)} del valor de su vivienda. Esta calculadora supone un límite de ${item.limit}%.`
      );
    case "termTooShort":
      return pick(
        locale,
        `May not fit: it must be paid off within ${formatYears(item.termYears, locale)}, sooner than your timeline.`,
        `Es posible que no aplique: debe liquidarse en ${formatYears(item.termYears, locale)}, antes de su plazo.`
      );
  }
}

// --- Answer ----------------------------------------------------------------

export type Answer = { label: string; title: string; points: string[]; cautions: string[] };

function reasonFor(best: ProductResult, result: SecondLienResult, locale: Locale): string {
  const cash = formatMoney(result.cashNeeded);
  const oldRate = formatPercent(result.mortgageRate);
  if (result.priority === "payment") {
    return best.id === "hei"
      ? pick(locale, "It has no monthly payment. You settle up later with a share of your home's value.", "No tiene pago mensual. Usted liquida después con una parte del valor de su vivienda.")
      : pick(locale, `Your mortgage payments would start at about ${formatMoney(best.monthlyPayment)} a month in total.`, `Sus pagos hipotecarios empezarían en unos ${formatMoney(best.monthlyPayment)} al mes en total.`);
  }
  if (result.priority === "draw" && best.linePayment) {
    return pick(locale, "It is a credit line, so you can take money as you need it and pay interest only on what you use.", "Es una línea de crédito: puede retirar dinero según lo necesite y pagar intereses solo sobre lo que use.");
  }
  if (best.id === "hei") {
    return pick(locale, "With the home value change you entered, the investor's share comes out lower than the interest and fees on your other options.", "Con el cambio de valor que ingresó, la parte del inversionista resulta menor que los intereses y costos de sus otras opciones.");
  }
  if (best.rateOnNewCash !== undefined) {
    const newRate = best.entered[best.id === "cashOut" ? "cashOutRate" : "firstLienHelocRate"] ?? 0;
    if (newRate < result.mortgageRate) {
      return pick(locale, `It replaces your ${oldRate} mortgage with a ${formatPercent(newRate)} one, so the lower rate applies to everything you owe, not just the new cash.`, `Reemplaza su hipoteca de ${oldRate} por una de ${formatPercent(newRate)}, así que la tasa más baja se aplica a todo lo que debe, no solo al efectivo nuevo.`);
    }
    return pick(locale, `It replaces your ${oldRate} mortgage. Even with a new rate on your whole balance, it had the lowest added cost of the options you entered.`, `Reemplaza su hipoteca de ${oldRate}. Aun con una nueva tasa sobre todo su saldo, tuvo el menor costo adicional entre las opciones que ingresó.`);
  }
  if (result.mortgageBalance === 0) {
    return pick(locale, "It had the lowest interest and fees of the options you entered.", "Tuvo los menores intereses y costos entre las opciones que ingresó.");
  }
  return pick(locale, `It leaves your ${oldRate} mortgage alone, so only the new ${cash} is charged the new rate.`, `Deja intacta su hipoteca de ${oldRate}, así que solo los nuevos ${cash} pagan la nueva tasa.`);
}

export function buildAnswer(result: SecondLienResult, locale: Locale): Answer | null {
  const { best, runnerUp } = result;
  if (!best || !runnerUp) return null;
  const t = (en: string, es: string) => pick(locale, en, es);
  const span = formatYears(result.years, locale);
  const bestName = productName(best.id, locale);
  const nextName = productInSentence(runnerUp.id, locale);
  const cheapest = result.byCost[0];
  const points: string[] = [];
  const cautions: string[] = [];

  const label = result.noLineAvailable
    ? t("No credit line to compare yet. Lowest estimated cost, based on your numbers", "Aún no hay una línea de crédito para comparar. Menor costo estimado, según sus números")
    : result.priority === "payment"
      ? t("Lowest estimated starting payment, based on your numbers", "Menor pago inicial estimado, según sus números")
      : result.priority === "draw"
        ? t("Best match for drawing money as you need it, based on your numbers", "La que mejor se ajusta para retirar dinero según lo necesite, según sus números")
        : t("Lowest estimated cost, based on your numbers", "Menor costo estimado, según sus números");

  if (result.tooClose) {
    points.push(
      t(
        "These two are close enough that a small change in rate or fees could flip them. Compare real offers on both.",
        "Estas dos están tan cerca que un pequeño cambio en la tasa o los costos podría invertirlas. Compare ofertas reales de ambas."
      )
    );
  }
  points.push(`${result.tooClose ? `${bestName}: ` : ""}${reasonFor(best, result, locale)}`);

  if (result.priority === "payment") {
    points.push(t(`Next lowest payment: ${nextName}, at about ${formatMoney(runnerUp.monthlyPayment)} a month in total.`, `Siguiente pago más bajo: ${nextName}, con unos ${formatMoney(runnerUp.monthlyPayment)} al mes en total.`));
  } else {
    const gap = runnerUp.addedCost - best.addedCost;
    points.push(
      gap >= 0
        ? t(`Next: ${nextName}, at about ${formatMoney(gap)} more over ${span}.`, `Siguiente: ${nextName}, con unos ${formatMoney(gap)} más durante ${span}.`)
        : t(`Next: ${nextName}. It costs about ${formatMoney(-gap)} less over ${span}, but it is not a credit line.`, `Siguiente: ${nextName}. Cuesta unos ${formatMoney(-gap)} menos durante ${span}, pero no es una línea de crédito.`)
    );
  }

  if (cheapest.id !== best.id && !(result.priority === "draw" && cheapest.id === runnerUp.id)) {
    const more = formatMoney(best.addedCost - cheapest.addedCost);
    cautions.push(
      t(
        `This is not your lowest-cost option. Over ${span} it costs about ${more} more than the ${productInSentence(cheapest.id, locale)}.`,
        `Esta no es su opción de menor costo. Durante ${span} cuesta unos ${more} más que: ${productInSentence(cheapest.id, locale)}.`
      )
    );
  }

  // What would change the answer.
  if (result.runnerUpBreakEvenRate !== null) {
    points.push(t(`What would change this: a ${nextName} rate of about ${formatPercent(result.runnerUpBreakEvenRate)} or lower.`, `Qué cambiaría esto: una tasa de ${formatPercent(result.runnerUpBreakEvenRate)} o menos para: ${nextName}.`));
  }
  if (result.timelineFlip) {
    points.push(t(`Your timeline matters: at ${formatYears(result.timelineFlip.years, locale)}, the ${productInSentence(result.timelineFlip.id, locale)} would cost less.`, `Su plazo importa: con ${formatYears(result.timelineFlip.years, locale)}, costaría menos: ${productInSentence(result.timelineFlip.id, locale)}.`));
  }
  if (best.stress) {
    cautions.push(
      t(
        `Credit line rates usually change. If this one were ${VARIABLE_RATE_STRESS_POINTS} points higher, your total payment would start near ${formatMoney(best.stress.monthlyPayment)} and the added cost would be about ${formatMoney(best.stress.addedCost)}.`,
        `Las tasas de las líneas de crédito suelen cambiar. Si esta fuera ${VARIABLE_RATE_STRESS_POINTS} puntos más alta, su pago total empezaría cerca de ${formatMoney(best.stress.monthlyPayment)} y el costo adicional sería de unos ${formatMoney(best.stress.addedCost)}.`
      )
    );
  }
  if (best.heiScenarios) {
    const last = best.heiScenarios[best.heiScenarios.length - 1];
    cautions.push(
      t(
        `The cost depends on your home. If it grew ${formatPercent(last.appreciation)} a year, the added cost would be about ${formatMoney(last.addedCost)}.`,
        `El costo depende de su vivienda. Si aumentara ${formatPercent(last.appreciation)} al año, el costo adicional sería de unos ${formatMoney(last.addedCost)}.`
      )
    );
  }
  if (result.costExceedsCash) {
    cautions.push(
      t(
        `Even the lowest-cost option would cost more than the ${formatMoney(result.cashNeeded)} you receive. Waiting, borrowing less, or paying it off sooner may be better.`,
        `Aun la opción de menor costo costaría más que los ${formatMoney(result.cashNeeded)} que recibe. Esperar, pedir menos o pagarlo antes puede ser mejor.`
      )
    );
  }

  return {
    label,
    title: result.tooClose ? t(`Too close to call: ${bestName} or ${nextName}`, `Muy parejo: ${bestName} o ${nextName}`) : bestName,
    points,
    cautions,
  };
}

// --- Product details -------------------------------------------------------

export function productNotes(item: ProductResult, locale: Locale): string[] {
  const t = (en: string, es: string) => pick(locale, en, es);
  const notes: string[] = [];
  if (item.linePayment) {
    notes.push(
      t(
        `In year ${item.linePayment.laterYear}, the credit line payment goes from about ${formatMoney(item.linePayment.start)} to about ${formatMoney(item.linePayment.later)} a month, if nothing extra is paid.`,
        `En el año ${item.linePayment.laterYear}, el pago de la línea pasa de unos ${formatMoney(item.linePayment.start)} a unos ${formatMoney(item.linePayment.later)} al mes, si no se paga nada extra.`
      )
    );
  }
  if (item.stress) {
    notes.push(
      t(
        `If the rate were ${VARIABLE_RATE_STRESS_POINTS} points higher: about ${formatMoney(item.stress.addedCost)} added cost.`,
        `Si la tasa fuera ${VARIABLE_RATE_STRESS_POINTS} puntos más alta: unos ${formatMoney(item.stress.addedCost)} de costo adicional.`
      )
    );
  }
  if (item.rateOnNewCash !== undefined) {
    notes.push(
      t(
        `Because your old balance gets the new rate too, the new cash really costs about ${formatPercent(item.rateOnNewCash, 1)} in the first year.`,
        `Como su saldo anterior también recibe la nueva tasa, el efectivo nuevo cuesta en realidad cerca de ${formatPercent(item.rateOnNewCash, 1)} el primer año.`
      )
    );
  }
  if (item.heiScenarios) {
    const cases = item.heiScenarios.map((entry) => `${formatPercent(entry.appreciation)}: ${formatMoney(entry.addedCost)}`).join("; ");
    notes.push(t(`Added cost by yearly home value change: ${cases}.`, `Costo adicional según el cambio anual del valor: ${cases}.`));
  }
  return notes;
}

export type ProductCard = { what: string; money: string; payback: string; rate: string; position: string; suits: string; watch: string };

export function productCard(id: ProductId, locale: Locale): ProductCard {
  const t = (en: string, es: string) => pick(locale, en, es);
  const second = t("Second lien: sits behind your current mortgage", "Segundo gravamen: queda detrás de su hipoteca actual");
  const first = t("First lien: replaces your current mortgage", "Primer gravamen: reemplaza su hipoteca actual");
  const cards: Record<ProductId, ProductCard> = {
    secondMortgage: {
      what: t("A separate loan on top of the mortgage you already have.", "Un préstamo aparte, además de la hipoteca que ya tiene."),
      money: t("All at once, in a lump sum.", "Todo de una vez, en un solo pago."),
      payback: t("Set payments until a set payoff date.", "Pagos establecidos hasta una fecha final."),
      rate: t("Usually fixed.", "Normalmente fija."),
      position: second,
      suits: t("One known cost, when you want to keep your current mortgage.", "Un gasto definido, cuando quiere conservar su hipoteca actual."),
      watch: t("It adds a second payment every month, and your home secures it.", "Agrega un segundo pago cada mes, y su vivienda lo garantiza."),
    },
    homeEquityLoan: {
      what: t("Its own product, not another name for a second mortgage. The underwriting and terms are different.", "Es un producto propio, no otro nombre para una segunda hipoteca. La evaluación y los términos son diferentes."),
      money: t("All at once, in a lump sum.", "Todo de una vez, en un solo pago."),
      payback: t("Set payments until a set payoff date.", "Pagos establecidos hasta una fecha final."),
      rate: t("Usually fixed.", "Normalmente fija."),
      position: second,
      suits: t("One known cost. Ask Joshua which one your situation fits: this or a second mortgage.", "Un gasto definido. Pregunte a Joshua cuál se ajusta a su situación: este o una segunda hipoteca."),
      watch: t("It adds a second payment every month, and your home secures it.", "Agrega un segundo pago cada mes, y su vivienda lo garantiza."),
    },
    heloc: {
      what: t("A credit line secured by your home. It is not a second mortgage.", "Una línea de crédito garantizada por su vivienda. No es una segunda hipoteca."),
      money: t("As you need it. Draw, repay, and draw again.", "Según lo necesite. Retire, pague y vuelva a retirar."),
      payback: t("Often interest only at first, then full payments.", "A menudo solo intereses al principio y luego pagos completos."),
      rate: t("Usually variable, so it can go up or down.", "Normalmente variable: puede subir o bajar."),
      position: second,
      suits: t("Costs that come in stages, or a safety cushion.", "Gastos por etapas o un fondo de reserva."),
      watch: t("Payments can jump when the draw period ends or rates rise.", "Los pagos pueden subir mucho cuando termina el período de retiro o suben las tasas."),
    },
    hei: {
      what: t("Not a loan. An investor gives you cash now for a share of your home's future value.", "No es un préstamo. Un inversionista le da efectivo ahora por una parte del valor futuro de su vivienda."),
      money: t("All at once, in a lump sum.", "Todo de una vez, en un solo pago."),
      payback: t("No monthly payment. You settle all at once when you sell, refinance, or the term ends.", "Sin pago mensual. Liquida todo de una vez al vender, refinanciar o terminar el plazo."),
      rate: t("No interest rate. The cost depends on your home's value.", "Sin tasa de interés. El costo depende del valor de su vivienda."),
      position: t("Usually secured behind your current mortgage. It depends on the contract", "Normalmente queda detrás de su hipoteca actual. Depende del contrato"),
      suits: t("Someone who can't take on another monthly payment.", "Alguien que no puede asumir otro pago mensual."),
      watch: t("This is a complex product. If your home gains value, it can cost far more than a loan. You may have to sell or refinance to settle it.", "Es un producto complejo. Si su vivienda sube de valor, puede costar mucho más que un préstamo. Quizá tenga que vender o refinanciar para liquidarlo."),
    },
    cashOut: {
      what: t("One new, bigger mortgage. It pays off your current one, and you keep the difference.", "Una nueva hipoteca más grande. Paga la actual y usted se queda con la diferencia."),
      money: t("All at once, in a lump sum.", "Todo de una vez, en un solo pago."),
      payback: t("One monthly payment on the whole new balance.", "Un solo pago mensual sobre todo el nuevo saldo."),
      rate: t("Usually fixed.", "Normalmente fija."),
      position: first,
      suits: t("Someone whose current rate is near or above today's rates.", "Alguien cuya tasa actual está cerca o por encima de las tasas de hoy."),
      watch: t("If your current rate is low, you give it up on everything you owe.", "Si su tasa actual es baja, la pierde sobre todo lo que debe."),
    },
    firstLienHeloc: {
      what: t("A credit line that takes the place of your current mortgage.", "Una línea de crédito que toma el lugar de su hipoteca actual."),
      money: t("As you need it. Draw, repay, and draw again.", "Según lo necesite. Retire, pague y vuelva a retirar."),
      payback: t("Often interest only at first, then full payments.", "A menudo solo intereses al principio y luego pagos completos."),
      rate: t("Usually variable, on your whole balance.", "Normalmente variable, sobre todo su saldo."),
      position: first,
      suits: t("Someone with money left over each month who wants to pay down fast and still reach the funds.", "Alguien a quien le sobra dinero cada mes y quiere pagar rápido sin perder acceso a los fondos."),
      watch: t("A rate increase hits everything you owe, not just the new cash.", "Un aumento de tasa afecta todo lo que debe, no solo el efectivo nuevo."),
    },
  };
  return cards[id];
}

export const limitsNote = (locale: Locale) => {
  const list = (Object.keys(MAX_COMBINED_LTV) as ProductId[])
    .map((id) => `${productName(id, locale)} ${MAX_COMBINED_LTV[id]}%`)
    .join(", ");
  return pick(
    locale,
    `Planning limits used here for total debt compared with home value: ${list}. Real limits vary.`,
    `Límites usados aquí para la deuda total frente al valor de la vivienda: ${list}. Los límites reales varían.`
  );
};
