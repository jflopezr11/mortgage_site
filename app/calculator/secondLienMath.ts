// Pure calculation utilities for the Second Lien Calculator.
// Used by SecondLienCalculator.tsx, its charts, and the results email
// (app/api/second-lien-results), so the page and the email always agree.
//
// Terms used throughout:
// - "Second lien" is the category: anything recorded behind the first mortgage.
//   Second mortgage, home equity loan and HELOC are separate products in it.
// - Cash-out refinance and first-lien HELOC replace the first mortgage, so the
//   whole existing balance moves to the new rate.
//
// Yardstick: ADDED COST = interest + fees over the homeowner's timeline, minus
// the interest their current mortgage would have cost anyway. For a home equity
// investment (HEI) it is the payoff minus the cash received, plus fees.
//
// Loan fees are added to the new balance so every option delivers the same cash.
import { monthlyPrincipalAndInterest } from "./mortgageCalculations";

export const PRODUCT_IDS = [
  "secondMortgage",
  "homeEquityLoan",
  "heloc",
  "hei",
  "cashOut",
  "firstLienHeloc",
] as const;
export type ProductId = (typeof PRODUCT_IDS)[number];

export const REPLACES_FIRST_MORTGAGE: Record<ProductId, boolean> = {
  secondMortgage: false,
  homeEquityLoan: false,
  heloc: false,
  hei: false,
  cashOut: true,
  firstLienHeloc: true,
};

/**
 * Planning limits: the most total debt, as a % of home value, each option is
 * assumed to allow. Shown to visitors. Real limits vary by lender, credit and
 * property, so review these whenever guidelines change.
 */
export const MAX_COMBINED_LTV: Record<ProductId, number> = {
  secondMortgage: 85,
  homeEquityLoan: 85,
  heloc: 85,
  hei: 85,
  cashOut: 85,
  firstLienHeloc: 85,
};

export const MAX_TIMELINE_YEARS = 30;
export const VARIABLE_RATE_STRESS_POINTS = 2;
const TIE_MARGIN = 0.05;
const MIN_TIE_DOLLARS = 500;
const HEI_HIGH_GROWTH_POINTS = 3;

export const PRIORITIES = ["cost", "payment", "draw"] as const;
export type Priority = (typeof PRIORITIES)[number];

// --- Form fields -----------------------------------------------------------

type FieldRule = { min: number; max: number; integer?: boolean };

const RATE: FieldRule = { min: 0, max: 30 };
const TERM: FieldRule = { min: 1, max: 40, integer: true };
const FEES: FieldRule = { min: 0, max: 1_000_000 };

export const FIELD_RULES = {
  homeValue: { min: 10_000, max: 100_000_000 },
  mortgageBalance: { min: 0, max: 100_000_000 },
  mortgageRate: RATE,
  mortgageYears: TERM,
  cashNeeded: { min: 1_000, max: 50_000_000 },
  years: { min: 1, max: MAX_TIMELINE_YEARS, integer: true },
  extraMonthly: { min: 0, max: 1_000_000 },
  appreciation: { min: -10, max: 20 },
  secondMortgageRate: RATE,
  secondMortgageTerm: TERM,
  secondMortgageFees: FEES,
  homeEquityLoanRate: RATE,
  homeEquityLoanTerm: TERM,
  homeEquityLoanFees: FEES,
  helocRate: RATE,
  helocDraw: TERM,
  helocRepay: TERM,
  helocFees: FEES,
  heiShare: { min: 0.1, max: 100 },
  heiCap: { min: 0, max: 50 },
  heiTerm: TERM,
  heiFees: FEES,
  cashOutRate: RATE,
  cashOutTerm: TERM,
  cashOutFees: FEES,
  firstLienHelocRate: RATE,
  firstLienHelocDraw: TERM,
  firstLienHelocRepay: TERM,
  firstLienHelocFees: FEES,
} satisfies Record<string, FieldRule>;

export type FieldName = keyof typeof FIELD_RULES;
export const FIELD_NAMES = Object.keys(FIELD_RULES) as FieldName[];
export type SecondLienForm = Record<FieldName, string> & { priority: Priority };

export const EMPTY_FORM: SecondLienForm = {
  ...(Object.fromEntries(FIELD_NAMES.map((name) => [name, ""])) as Record<FieldName, string>),
  priority: "cost",
};

/** The first field turns an option on; the option needs all of them to be compared. */
export const PRODUCT_REQUIRED_FIELDS: Record<ProductId, FieldName[]> = {
  secondMortgage: ["secondMortgageRate", "secondMortgageTerm"],
  homeEquityLoan: ["homeEquityLoanRate", "homeEquityLoanTerm"],
  heloc: ["helocRate", "helocDraw", "helocRepay"],
  hei: ["heiShare", "heiTerm", "appreciation"],
  cashOut: ["cashOutRate", "cashOutTerm"],
  firstLienHeloc: ["firstLienHelocRate", "firstLienHelocDraw", "firstLienHelocRepay"],
};
const PRODUCT_OPTIONAL_FIELDS: Record<ProductId, FieldName[]> = {
  secondMortgage: ["secondMortgageFees"],
  homeEquityLoan: ["homeEquityLoanFees"],
  heloc: ["helocFees"],
  hei: ["heiCap", "heiFees"],
  cashOut: ["cashOutFees"],
  firstLienHeloc: ["firstLienHelocFees"],
};
const SHARED_FIELDS: FieldName[] = [
  "homeValue",
  "mortgageBalance",
  "mortgageRate",
  "mortgageYears",
  "cashNeeded",
  "years",
  "extraMonthly",
  "appreciation",
];

export type FieldError = { code: "required" | "number" | "range" | "integer"; min: number; max: number };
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

export type ProductResult = {
  id: ProductId;
  /** The rate, term and fees the visitor entered, so a saved copy is complete. */
  entered: Partial<Record<FieldName, number>>;
  /** Starting total for every loan on the home, without extra paydown. */
  monthlyPayment: number;
  /** monthlyPayment minus today's mortgage payment. */
  paymentChange: number;
  addedCost: number;
  /** All debt (or HEI payoff) due at the end of the timeline. */
  owedAtEnd: number;
  equityLeft: number;
  equityByYear: number[];
  combinedLtv: number;
  /** Credit lines only: payment on the line when the draw period ends. */
  linePayment?: { start: number; later: number; laterYear: number };
  /** Credit lines only: the same line with a higher rate from day one. */
  stress?: { rate: number; monthlyPayment: number; addedCost: number };
  /** Replacing the first mortgage only: rough first-year rate on just the new cash. */
  rateOnNewCash?: number;
  /** HEI only: added cost if the home stays flat, grows as entered, or grows faster. */
  heiScenarios?: { appreciation: number; addedCost: number }[];
};

export type ProductStatus =
  | { id: ProductId; status: "ok"; result: ProductResult }
  | { id: ProductId; status: "skipped" }
  | { id: ProductId; status: "incomplete"; missing: FieldName[] }
  | { id: ProductId; status: "invalid" }
  | { id: ProductId; status: "overLimit"; combinedLtv: number; limit: number }
  | { id: ProductId; status: "termTooShort"; termYears: number };

export type SecondLienResult = {
  priority: Priority;
  homeValue: number;
  mortgageBalance: number;
  mortgageRate: number;
  cashNeeded: number;
  years: number;
  /** Null when left blank: home value is then held flat. */
  appreciation: number | null;
  currentPayment: number;
  products: ProductStatus[];
  /** Options that fit, cheapest first. */
  byCost: ProductResult[];
  /** Best match for the chosen priority. Null when fewer than two options can be compared. */
  best: ProductResult | null;
  runnerUp: ProductResult | null;
  tooClose: boolean;
  /** The visitor asked for a credit line, but none could be compared. */
  noLineAvailable: boolean;
  /** The runner-up's rate at which it would match the best option on cost. */
  runnerUpBreakEvenRate: number | null;
  /** Closest other timeline where a different option clearly costs least. */
  timelineFlip: { years: number; id: ProductId } | null;
  /** Even the cheapest option costs more than the cash received. */
  costExceedsCash: boolean;
};

export type SecondLienCalculation = {
  errors: FieldErrors;
  result: SecondLienResult | null;
};

// --- Loan simulation -------------------------------------------------------

type Debt = {
  balance: number;
  rate: number;
  /** 0 for a fully amortizing loan; otherwise interest-only months first. */
  interestOnlyMonths: number;
  repayMonths: number;
};

function payment(balance: number, rate: number, months: number): number {
  if (balance <= 0 || months <= 0) return 0;
  const value = monthlyPrincipalAndInterest(balance, rate, months);
  // For a rate a hair above 0% the shared formula divides by a rounded-off 0.
  return Number.isFinite(value) ? value : balance / months;
}

function startingPayment(debt: Debt): number {
  return debt.interestOnlyMonths > 0
    ? (debt.balance * debt.rate) / 1200
    : payment(debt.balance, debt.rate, debt.repayMonths);
}

/** Runs every debt month by month. Extra money goes to the highest rate first. */
function simulate(debts: Debt[], extraMonthly: number, years: number) {
  const state = debts.map((debt) => ({
    ...debt,
    scheduled: debt.interestOnlyMonths > 0 ? 0 : payment(debt.balance, debt.rate, debt.repayMonths),
  }));
  const payoffOrder = [...state].sort((a, b) => b.rate - a.rate);
  const total = () => state.reduce((sum, debt) => sum + debt.balance, 0);

  let interest = 0;
  const owedByYear = [total()];

  for (let month = 1; month <= years * 12; month++) {
    for (const debt of state) {
      if (debt.balance <= 0) continue;
      const monthInterest = (debt.balance * debt.rate) / 1200;
      interest += monthInterest;
      if (debt.interestOnlyMonths > 0 && month === debt.interestOnlyMonths + 1) {
        debt.scheduled = payment(debt.balance, debt.rate, debt.repayMonths);
      }
      const due = month <= debt.interestOnlyMonths ? monthInterest : debt.scheduled;
      debt.balance = Math.max(debt.balance + monthInterest - due, 0);
      if (debt.balance < 0.005) debt.balance = 0;
    }
    let extra = extraMonthly;
    for (const debt of payoffOrder) {
      const paid = Math.min(extra, debt.balance);
      debt.balance -= paid;
      extra -= paid;
    }
    if (month % 12 === 0) owedByYear.push(total());
  }

  return { interest, owedByYear };
}

// --- Options ---------------------------------------------------------------

type Numbers = Record<FieldName, number | null>;
type Base = {
  homeValue: number;
  cashNeeded: number;
  extraMonthly: number;
  growth: number;
  mortgage: Debt;
};

const LOAN_FIELDS: Record<
  Exclude<ProductId, "hei">,
  { rate: FieldName; draw?: FieldName; repay: FieldName; fees: FieldName }
> = {
  secondMortgage: { rate: "secondMortgageRate", repay: "secondMortgageTerm", fees: "secondMortgageFees" },
  homeEquityLoan: { rate: "homeEquityLoanRate", repay: "homeEquityLoanTerm", fees: "homeEquityLoanFees" },
  heloc: { rate: "helocRate", draw: "helocDraw", repay: "helocRepay", fees: "helocFees" },
  cashOut: { rate: "cashOutRate", repay: "cashOutTerm", fees: "cashOutFees" },
  firstLienHeloc: {
    rate: "firstLienHelocRate",
    draw: "firstLienHelocDraw",
    repay: "firstLienHelocRepay",
    fees: "firstLienHelocFees",
  },
};

const homeValueAfter = (base: Base, growth: number, years: number) =>
  base.homeValue * Math.pow(1 + growth / 100, years);

function heiPayoff(base: Base, numbers: Numbers, growth: number, years: number): number {
  if (years === 0) return base.cashNeeded;
  const share = homeValueAfter(base, growth, years) * ((numbers.heiShare as number) / 100);
  if (numbers.heiCap === null) return share;
  return Math.min(share, base.cashNeeded * Math.pow(1 + numbers.heiCap / 1200, years * 12));
}

function newDebt(id: Exclude<ProductId, "hei">, base: Base, numbers: Numbers, rate: number): Debt {
  const fields = LOAN_FIELDS[id];
  const fees = numbers[fields.fees] ?? 0;
  const replaced = REPLACES_FIRST_MORTGAGE[id] ? base.mortgage.balance : 0;
  return {
    balance: base.cashNeeded + fees + replaced,
    rate,
    interestOnlyMonths: fields.draw ? (numbers[fields.draw] as number) * 12 : 0,
    repayMonths: (numbers[fields.repay] as number) * 12,
  };
}

function loanCost(
  id: Exclude<ProductId, "hei">,
  base: Base,
  numbers: Numbers,
  years: number,
  baselineInterest: number,
  rate = numbers[LOAN_FIELDS[id].rate] as number
) {
  const debt = newDebt(id, base, numbers, rate);
  const debts = REPLACES_FIRST_MORTGAGE[id] ? [debt] : [base.mortgage, debt];
  const run = simulate(debts, base.extraMonthly, years);
  return {
    debt,
    owedByYear: run.owedByYear,
    addedCost: run.interest + (numbers[LOAN_FIELDS[id].fees] ?? 0) - baselineInterest,
    monthlyPayment: debts.reduce((sum, item) => sum + startingPayment(item), 0),
  };
}

function heiCost(base: Base, numbers: Numbers, growth: number, years: number): number {
  return heiPayoff(base, numbers, growth, years) - base.cashNeeded + (numbers.heiFees ?? 0);
}

function costOnly(id: ProductId, base: Base, numbers: Numbers, years: number, baselineInterest: number): number {
  return id === "hei"
    ? heiCost(base, numbers, base.growth, years)
    : loanCost(id, base, numbers, years, baselineInterest).addedCost;
}

function buildResult(
  id: ProductId,
  base: Base,
  numbers: Numbers,
  years: number,
  combinedLtv: number,
  baseline: { interest: number; owedByYear: number[] }
): ProductResult {
  const currentPayment = startingPayment(base.mortgage);
  const entered: ProductResult["entered"] = {};
  for (const name of [...PRODUCT_REQUIRED_FIELDS[id], ...PRODUCT_OPTIONAL_FIELDS[id]]) {
    const value = numbers[name];
    if (value !== null) entered[name] = value;
  }
  const withEquity = (owedByYear: number[]) => {
    const equityByYear = owedByYear.map((owed, year) => homeValueAfter(base, base.growth, year) - owed);
    return { equityByYear, owedAtEnd: owedByYear[years], equityLeft: equityByYear[years] };
  };

  if (id === "hei") {
    const owedByYear = baseline.owedByYear.map((owed, year) => owed + heiPayoff(base, numbers, base.growth, year));
    const growthCases = Array.from(new Set([0, base.growth, base.growth + HEI_HIGH_GROWTH_POINTS])).sort((a, b) => a - b);
    return {
      id,
      entered,
      monthlyPayment: currentPayment,
      paymentChange: 0,
      addedCost: heiCost(base, numbers, base.growth, years),
      combinedLtv,
      ...withEquity(owedByYear),
      heiScenarios: growthCases.map((appreciation) => ({
        appreciation,
        addedCost: heiCost(base, numbers, appreciation, years),
      })),
    };
  }

  const fields = LOAN_FIELDS[id];
  const rate = numbers[fields.rate] as number;
  const run = loanCost(id, base, numbers, years, baseline.interest);
  const result: ProductResult = {
    id,
    entered,
    monthlyPayment: run.monthlyPayment,
    paymentChange: run.monthlyPayment - currentPayment,
    addedCost: run.addedCost,
    combinedLtv,
    ...withEquity(run.owedByYear),
  };

  if (fields.draw) {
    const stressRate = rate + VARIABLE_RATE_STRESS_POINTS;
    const stressed = loanCost(id, base, numbers, years, baseline.interest, stressRate);
    result.linePayment = {
      start: startingPayment(run.debt),
      later: payment(run.debt.balance, rate, run.debt.repayMonths),
      laterYear: (numbers[fields.draw] as number) + 1,
    };
    result.stress = { rate: stressRate, monthlyPayment: stressed.monthlyPayment, addedCost: stressed.addedCost };
  }
  if (REPLACES_FIRST_MORTGAGE[id] && base.mortgage.balance > 0) {
    result.rateOnNewCash =
      (run.debt.balance * rate - base.mortgage.balance * base.mortgage.rate) / base.cashNeeded;
  }
  return result;
}

const costMargin = (cost: number) => Math.max(Math.abs(cost) * TIE_MARGIN, MIN_TIE_DOLLARS);

// --- Entry point -----------------------------------------------------------

export function calculateSecondLien(form: Partial<Record<string, unknown>>): SecondLienCalculation {
  const errors: FieldErrors = {};
  const numbers = {} as Numbers;

  for (const name of FIELD_NAMES) {
    const rule: FieldRule = FIELD_RULES[name];
    const value = parseNumber(form[name]);
    numbers[name] = value;
    if (value === null) continue;
    const fail = (code: FieldError["code"]) => {
      errors[name] = { code, min: rule.min, max: rule.max };
      numbers[name] = null;
    };
    if (!Number.isFinite(value)) fail("number");
    else if (value < rule.min || value > rule.max) fail("range");
    else if (rule.integer && !Number.isInteger(value)) fail("integer");
  }

  const required: FieldName[] = ["homeValue", "mortgageBalance", "cashNeeded", "years"];
  // Without a mortgage there is no rate or term to ask for.
  if (numbers.mortgageBalance !== 0) required.push("mortgageRate", "mortgageYears");
  for (const name of required) {
    if (numbers[name] === null && !errors[name]) {
      errors[name] = { code: "required", min: FIELD_RULES[name].min, max: FIELD_RULES[name].max };
    }
  }
  if (SHARED_FIELDS.some((name) => errors[name])) return { errors, result: null };

  const homeValue = numbers.homeValue as number;
  const mortgageBalance = numbers.mortgageBalance as number;
  const cashNeeded = numbers.cashNeeded as number;
  const years = numbers.years as number;
  const priority = PRIORITIES.find((item) => item === form.priority) ?? "cost";
  const base: Base = {
    homeValue,
    cashNeeded,
    extraMonthly: numbers.extraMonthly ?? 0,
    growth: numbers.appreciation ?? 0,
    mortgage: {
      balance: mortgageBalance,
      rate: numbers.mortgageRate ?? 0,
      interestOnlyMonths: 0,
      repayMonths: (numbers.mortgageYears ?? 1) * 12,
    },
  };
  const baseline = simulate([base.mortgage], base.extraMonthly, years);

  const products = PRODUCT_IDS.map((id): ProductStatus => {
    const requiredFields = PRODUCT_REQUIRED_FIELDS[id];
    if ([...requiredFields, ...PRODUCT_OPTIONAL_FIELDS[id]].some((name) => errors[name])) return { id, status: "invalid" };
    if (numbers[requiredFields[0]] === null) return { id, status: "skipped" };
    const missing = requiredFields.filter((name) => numbers[name] === null);
    if (missing.length > 0) return { id, status: "incomplete", missing };

    const newBalance =
      id === "hei" ? cashNeeded : newDebt(id, base, numbers, 0).balance;
    const total = newBalance + (REPLACES_FIRST_MORTGAGE[id] ? 0 : mortgageBalance);
    const combinedLtv = (total / homeValue) * 100;
    const limit = MAX_COMBINED_LTV[id];
    if (combinedLtv > limit + 1e-9) return { id, status: "overLimit", combinedLtv, limit };
    if (id === "hei" && years > (numbers.heiTerm as number)) {
      return { id, status: "termTooShort", termYears: numbers.heiTerm as number };
    }
    return { id, status: "ok", result: buildResult(id, base, numbers, years, combinedLtv, baseline) };
  });

  const fitting = products.flatMap((item) => (item.status === "ok" ? [item.result] : []));
  const byCost = [...fitting].sort((a, b) => a.addedCost - b.addedCost);
  const lines = byCost.filter((item) => item.linePayment);
  const noLineAvailable = priority === "draw" && lines.length === 0;

  let ranked = byCost;
  if (priority === "payment") {
    ranked = [...byCost].sort((a, b) => a.monthlyPayment - b.monthlyPayment || a.addedCost - b.addedCost);
  } else if (priority === "draw" && lines.length > 0) {
    ranked = [...lines, ...byCost.filter((item) => !item.linePayment)];
  }

  const canCompare = fitting.length >= 2;
  const best = canCompare ? ranked[0] : null;
  const runnerUp = canCompare ? ranked[1] : null;

  let tooClose = false;
  let runnerUpBreakEvenRate: number | null = null;
  let timelineFlip: SecondLienResult["timelineFlip"] = null;

  if (best && runnerUp) {
    if (priority === "payment") {
      tooClose = runnerUp.monthlyPayment - best.monthlyPayment <= Math.max(best.monthlyPayment * 0.02, 25);
    } else if (priority === "cost" || runnerUp.linePayment) {
      tooClose = Math.abs(runnerUp.addedCost - best.addedCost) <= costMargin(best.addedCost);
    }

    if (ranked === byCost && !tooClose && runnerUp.id !== "hei") {
      const id = runnerUp.id;
      const costAt = (rate: number) => loanCost(id, base, numbers, years, baseline.interest, rate).addedCost;
      let low = 0;
      let high = numbers[LOAN_FIELDS[id].rate] as number;
      if (costAt(low) < best.addedCost) {
        for (let step = 0; step < 30; step++) {
          const middle = (low + high) / 2;
          if (costAt(middle) > best.addedCost) high = middle;
          else low = middle;
        }
        runnerUpBreakEvenRate = low;
      }
    }

    if (ranked === byCost) {
      for (let distance = 1; distance < MAX_TIMELINE_YEARS && !timelineFlip; distance++) {
        for (const otherYears of [years - distance, years + distance]) {
          if (timelineFlip || otherYears < 1 || otherYears > MAX_TIMELINE_YEARS) continue;
          const interest = simulate([base.mortgage], base.extraMonthly, otherYears).interest;
          const costs = fitting
            .filter((item) => item.id !== "hei" || otherYears <= (numbers.heiTerm as number))
            .map((item) => ({ id: item.id, cost: costOnly(item.id, base, numbers, otherYears, interest) }))
            .sort((a, b) => a.cost - b.cost);
          if (costs.length >= 2 && costs[0].id !== best.id && costs[1].cost - costs[0].cost > costMargin(costs[0].cost)) {
            timelineFlip = { years: otherYears, id: costs[0].id };
          }
        }
      }
    }
  }

  return {
    errors,
    result: {
      priority,
      homeValue,
      mortgageBalance,
      mortgageRate: base.mortgage.rate,
      cashNeeded,
      years,
      appreciation: numbers.appreciation,
      currentPayment: startingPayment(base.mortgage),
      products,
      byCost,
      best,
      runnerUp,
      tooClose,
      noLineAvailable,
      runnerUpBreakEvenRate,
      timelineFlip,
      costExceedsCash: byCost.length > 0 && byCost[0].addedCost > cashNeeded,
    },
  };
}
