// Pure calculation utilities for the Second Lien Calculator.
// Used by SecondLienCalculator.tsx and the results email
// (app/api/second-lien-results), so the page and the email always agree.
//
// Two kinds of option:
// - Second liens (HELOC, home equity loan, second mortgage) sit next to the
//   current mortgage. The new loan is only the cash needed.
// - First liens (cash-out refinance, first-lien HELOC) replace the current
//   mortgage. The new loan is the old balance plus the cash needed.
import { monthlyPrincipalAndInterest } from "./mortgageCalculations";

export const PRODUCT_IDS = ["heloc", "homeEquityLoan", "secondMortgage", "cashOut", "firstLienHeloc"] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

export const REPLACES_FIRST_MORTGAGE: Record<ProductId, boolean> = {
  heloc: false,
  homeEquityLoan: false,
  secondMortgage: false,
  cashOut: true,
  firstLienHeloc: true,
};

/**
 * Planning limit: the most total debt, as a % of home value. Shown to visitors.
 * Real limits vary by lender, credit and property.
 */
export const MAX_COMBINED_LTV = 85;
export const VARIABLE_RATE_STRESS_POINTS = 2;
/** Many lenders ask for at least this much of a credit line up front. Varies by lender. */
export const TYPICAL_MIN_DRAW_PERCENT = 20;
const MAX_PAYOFF_MONTHS = 40 * 12;

// --- Form fields -----------------------------------------------------------

type FieldRule = { min: number; max: number; integer?: boolean };

const RATE: FieldRule = { min: 0, max: 30 };
const TERM: FieldRule = { min: 1, max: 40, integer: true };

export const FIELD_RULES = {
  homeValue: { min: 10_000, max: 100_000_000 },
  mortgageBalance: { min: 0, max: 100_000_000 },
  mortgageRate: RATE,
  mortgageYears: TERM,
  currentPayment: { min: 1, max: 1_000_000 },
  cashNeeded: { min: 1_000, max: 50_000_000 },
  helocRate: RATE,
  helocRepay: TERM,
  helocLine: { min: 1_000, max: 50_000_000 },
  homeEquityLoanRate: RATE,
  homeEquityLoanTerm: TERM,
  secondMortgageRate: RATE,
  secondMortgageTerm: TERM,
  cashOutRate: RATE,
  cashOutTerm: TERM,
  firstLienHelocRate: RATE,
  firstLienHelocRepay: TERM,
} satisfies Record<string, FieldRule>;

export type FieldName = keyof typeof FIELD_RULES;
export const FIELD_NAMES = Object.keys(FIELD_RULES) as FieldName[];
export type SecondLienForm = Record<FieldName, string> & {
  options: ProductId[];
  /** Credit lines with a fixed rate. Any credit line not listed has a variable rate. */
  fixedRates: ProductId[];
};

export const PRODUCT_FIELDS: Record<ProductId, { rate: FieldName; repay: FieldName; line?: FieldName }> = {
  heloc: { rate: "helocRate", repay: "helocRepay", line: "helocLine" },
  homeEquityLoan: { rate: "homeEquityLoanRate", repay: "homeEquityLoanTerm" },
  secondMortgage: { rate: "secondMortgageRate", repay: "secondMortgageTerm" },
  cashOut: { rate: "cashOutRate", repay: "cashOutTerm" },
  firstLienHeloc: { rate: "firstLienHelocRate", repay: "firstLienHelocRepay" },
};

export const isCreditLine = (id: ProductId) => id === "heloc" || id === "firstLienHeloc";

export const HOME_FIELDS = ["homeValue", "mortgageBalance", "mortgageRate", "mortgageYears"] as const satisfies readonly FieldName[];

/**
 * Example numbers, so the page shows a finished picture before anyone types.
 * The rates are examples near December 2026 national averages, and the page
 * labels them as examples. Update them here when the market moves.
 */
export const EXAMPLE_FORM: SecondLienForm = {
  homeValue: "800,000",
  mortgageBalance: "300,000",
  mortgageRate: "3.75",
  mortgageYears: "20",
  currentPayment: "",
  cashNeeded: "100,000",
  helocRate: "8",
  helocRepay: "20",
  helocLine: "",
  homeEquityLoanRate: "8.5",
  homeEquityLoanTerm: "20",
  secondMortgageRate: "8.5",
  secondMortgageTerm: "20",
  cashOutRate: "7.25",
  cashOutTerm: "30",
  firstLienHelocRate: "8",
  firstLienHelocRepay: "30",
  options: ["heloc", "homeEquityLoan", "cashOut"],
  fixedRates: [],
};

export type FieldError = { code: "required" | "number" | "range" | "integer" | "paymentTooLow" | "lineTooSmall" | "lineTooLarge"; min: number; max: number };
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

/**
 * Accepts "400,000", "$400,000", "7.25%" and decimal commas such as "7,25" or "0,125".
 * Returns null when blank, NaN when not a number.
 */
export function parseNumber(value: unknown): number | null {
  if (typeof value !== "string") return value === undefined || value === null ? null : NaN;
  // One comma followed by one or two digits, or after a lone zero, is a decimal
  // point. Any other comma separates thousands.
  const compact = value.replace(/[$%\s]/g, "");
  const decimalComma = /^-?(\d*,\d{1,2}|0?,\d+)$/.test(compact);
  const cleaned = decimalComma ? compact.replace(",", ".") : compact.replace(/,/g, "");
  if (cleaned === "") return value.trim() === "" ? null : NaN;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : NaN;
}

// --- Results ---------------------------------------------------------------

export type OptionResult = {
  id: ProductId;
  replacesMortgage: boolean;
  rate: number;
  /** Credit lines only: they come with either kind of rate. */
  rateType: "fixed" | "variable" | null;
  repayYears: number;
  /** What is borrowed on day one: the cash, plus the old balance if it replaces the mortgage. */
  loanAmount: number;
  /** HELOC only: a credit line bigger than the cash taken now. The rest costs nothing until it is used. */
  creditLine: number | null;
  /** Payment on this loan alone, principal and interest from the first month. */
  loanPayment: number;
  /** Starting payment on everything owed on the home. */
  totalPayment: number;
  /** totalPayment minus today's payment. */
  change: number;
  /** Variable rates only: the starting total if the rate were higher. */
  higherRate: { rate: number; totalPayment: number } | null;
  /** Interest to the end of the loan, minus what the current mortgage would cost anyway. */
  extraInterest: number;
};

export type SecondLienResult = {
  homeValue: number;
  mortgageBalance: number;
  mortgageRate: number;
  cashNeeded: number;
  currentPayment: number;
  estimatedPayment: number;
  totalDebt: number;
  equityLeft: number;
  /** Most cash that fits under MAX_COMBINED_LTV. */
  maxCash: number;
  overLimit: boolean;
  options: OptionResult[];
  /** Every option tied for first. Empty when there is nothing to show. */
  lowestPayment: OptionResult[];
  leastInterest: OptionResult[];
};

export type SecondLienCalculation = { errors: FieldErrors; result: SecondLienResult | null };

function payment(balance: number, rate: number, months: number): number {
  if (balance <= 0) return 0;
  const value = monthlyPrincipalAndInterest(balance, rate, months);
  // For a rate a hair above 0% the shared formula divides by a rounded-off 0.
  return Number.isFinite(value) ? value : balance / months;
}

/** Months to pay off a balance with a set payment. Infinity when it never gets there. */
function payoffMonths(balance: number, rate: number, monthly: number): number {
  if (balance <= 0) return 0;
  const monthlyRate = rate / 1200;
  if (monthlyRate < 1e-9) return balance / monthly;
  const interest = balance * monthlyRate;
  return monthly <= interest ? Infinity : -Math.log(1 - interest / monthly) / Math.log(1 + monthlyRate);
}

const tiedForLowest = (options: OptionResult[], value: (item: OptionResult) => number) => {
  const lowest = Math.min(...options.map(value));
  return options.filter((item) => value(item) - lowest < 1);
};

export function calculateSecondLien(form: Partial<Record<string, unknown>>): SecondLienCalculation {
  const errors: FieldErrors = {};
  const numbers = {} as Record<FieldName, number | null>;
  const chosen = Array.isArray(form.options) ? form.options : [];
  const fixedRates = Array.isArray(form.fixedRates) ? form.fixedRates : [];
  const selected = PRODUCT_IDS.filter((id) => chosen.includes(id));

  const fail = (name: FieldName, code: FieldError["code"]) => {
    errors[name] = { code, min: FIELD_RULES[name].min, max: FIELD_RULES[name].max };
    numbers[name] = null;
  };
  const read = (name: FieldName, required: boolean) => {
    const rule: FieldRule = FIELD_RULES[name];
    const value = parseNumber(form[name]);
    numbers[name] = value;
    if (value === null) {
      if (required) fail(name, "required");
    } else if (!Number.isFinite(value)) fail(name, "number");
    else if (value < rule.min || value > rule.max) fail(name, "range");
    else if (rule.integer && !Number.isInteger(value)) fail(name, "integer");
  };

  read("homeValue", true);
  read("mortgageBalance", true);
  read("cashNeeded", true);
  // Without a mortgage there is no rate, term or payment to ask for.
  const hasMortgage = numbers.mortgageBalance !== 0;
  if (hasMortgage) {
    read("mortgageRate", true);
    read("mortgageYears", true);
    read("currentPayment", false);
  }
  const homeReady = Object.keys(errors).length === 0;
  for (const id of selected) {
    const { rate, repay, line } = PRODUCT_FIELDS[id];
    read(rate, true);
    read(repay, true);
    if (line) read(line, false);
  }
  if (!homeReady) return { errors, result: null };

  const homeValue = numbers.homeValue as number;
  const mortgageBalance = numbers.mortgageBalance as number;
  const cashNeeded = numbers.cashNeeded as number;
  const mortgageRate = hasMortgage ? (numbers.mortgageRate as number) : 0;
  const estimatedPayment = hasMortgage ? payment(mortgageBalance, mortgageRate, (numbers.mortgageYears as number) * 12) : 0;
  const currentPayment = hasMortgage ? numbers.currentPayment ?? estimatedPayment : 0;

  // With the visitor's own payment, the payoff date follows from that payment.
  const mortgageMonths = payoffMonths(mortgageBalance, mortgageRate, currentPayment);
  if (mortgageMonths > MAX_PAYOFF_MONTHS + 0.01) {
    fail("currentPayment", "paymentTooLow");
    return { errors, result: null };
  }
  const mortgageInterest = currentPayment * mortgageMonths - mortgageBalance;

  const maxCash = Math.max((homeValue * MAX_COMBINED_LTV) / 100 - mortgageBalance, 0);
  const helocLine = numbers.helocLine ?? null;
  if (helocLine !== null && helocLine < cashNeeded) {
    errors.helocLine = { code: "lineTooSmall", min: cashNeeded, max: maxCash };
  } else if (helocLine !== null && helocLine > maxCash + 0.5) {
    errors.helocLine = { code: "lineTooLarge", min: cashNeeded, max: maxCash };
  }

  const options = selected.flatMap((id): OptionResult[] => {
    const fields = PRODUCT_FIELDS[id];
    const rate = numbers[fields.rate];
    const repayYears = numbers[fields.repay];
    if (rate === null || repayYears === null || (fields.line && errors[fields.line])) return [];

    const replacesMortgage = REPLACES_FIRST_MORTGAGE[id];
    const loanAmount = cashNeeded + (replacesMortgage ? mortgageBalance : 0);
    const kept = replacesMortgage ? 0 : currentPayment;
    const paymentAt = (atRate: number) => payment(loanAmount, atRate, repayYears * 12);
    const loanPayment = paymentAt(rate);
    const loanInterest = loanPayment * repayYears * 12 - loanAmount;
    const rateType = !isCreditLine(id) ? null : fixedRates.includes(id) ? "fixed" : "variable";
    const higher = rate + VARIABLE_RATE_STRESS_POINTS;

    return [{
      id,
      replacesMortgage,
      rate,
      rateType,
      repayYears,
      loanAmount,
      creditLine: fields.line && helocLine !== null && helocLine > cashNeeded ? helocLine : null,
      loanPayment,
      totalPayment: kept + loanPayment,
      change: kept + loanPayment - currentPayment,
      higherRate: rateType === "variable" ? { rate: higher, totalPayment: kept + paymentAt(higher) } : null,
      extraInterest: loanInterest - (replacesMortgage ? mortgageInterest : 0),
    }];
  });

  const totalDebt = mortgageBalance + cashNeeded;
  return {
    errors,
    result: {
      homeValue,
      mortgageBalance,
      mortgageRate,
      cashNeeded,
      currentPayment,
      estimatedPayment,
      totalDebt,
      equityLeft: homeValue - totalDebt,
      maxCash,
      overLimit: (totalDebt / homeValue) * 100 > MAX_COMBINED_LTV + 1e-9,
      options,
      lowestPayment: options.length ? tiedForLowest(options, (item) => item.totalPayment) : [],
      leastInterest: options.length ? tiedForLowest(options, (item) => item.extraInterest) : [],
    },
  };
}
