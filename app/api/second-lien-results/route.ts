import { NextResponse, type NextRequest } from "next/server";
import type { Locale } from "@/lib/i18n/config";
import { EXAMPLE_FORM, FIELD_NAMES, HOME_FIELDS, PRODUCT_FIELDS, PRODUCT_IDS, calculateSecondLien, parseNumber } from "@/app/calculator/secondLienMath";
import { buildHighlights, formatMoney, productName } from "@/app/calculator/secondLienText";
import { buildResultsEmail } from "@/app/calculator/secondLienEmail";

// Emails a visitor their Second Lien Calculator results (Resend) and saves them
// as a lead in the CRM. The form is hidden unless RESEND_API_KEY and
// RESULTS_FROM_EMAIL are set. RESULTS_REPLY_TO is optional.

const HONEYPOT_FIELD = "website"; // must match components/useCrmForm.tsx
const MIN_FILL_MS = 2500; // same spam rule as app/api/website-leads
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_VISITOR = 10;
const MAX_PER_ADDRESS = 3;

// Kept in memory per server instance, so this slows abuse down rather than
// guaranteeing an exact limit. The email provider's own daily cap is the backstop.
const recentSends = new Map<string, number[]>();

function overLimit(key: string, limit: number): boolean {
  const now = Date.now();
  if (recentSends.size > 5000) recentSends.clear();
  const recent = (recentSends.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= limit) {
    recentSends.set(key, recent);
    return true;
  }
  recentSends.set(key, [...recent, now]);
  return false;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const cleanText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, maxLength) : "";

async function sendEmail(to: string, message: { subject: string; html: string; text: string }): Promise<boolean> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESULTS_FROM_EMAIL,
        to: [to],
        ...message,
        ...(process.env.RESULTS_REPLY_TO ? { reply_to: process.env.RESULTS_REPLY_TO } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error(`Calculator results email failed: provider returned ${response.status}`);
    return response.ok;
  } catch (error) {
    console.error("Calculator results email failed:", error instanceof Error ? error.name : "Unknown error");
    return false;
  }
}

async function saveLead(lead: { full_name: string; email: string; phone: string; message: string }): Promise<boolean> {
  const crmUrl = process.env.CRM_URL;
  const token = process.env.WEBSITE_INTAKE_TOKEN;
  if (!crmUrl || !token) {
    console.error("Calculator lead not saved: CRM is not configured");
    return false;
  }
  try {
    const response = await fetch(`${crmUrl.replace(/\/$/, "")}/api/intake/website`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(lead),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error(`Calculator lead not saved: CRM returned ${response.status}`);
    return response.ok;
  } catch (error) {
    console.error("Calculator lead not saved:", error instanceof Error ? error.name : "Unknown error");
    return false;
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESULTS_FROM_EMAIL) {
    return NextResponse.json({ error: "Email unavailable" }, { status: 503 });
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (body.length > 20000) return NextResponse.json({ error: "Submission too large" }, { status: 413 });
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!isRecord(payload) || !isRecord(payload.fields) || !isRecord(payload.form)) {
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }
  const { fields, form, elapsedMs, leadSaved } = payload;
  const locale: Locale = payload.locale === "es" ? "es" : "en";

  // Bots get a fake success so they move on.
  if (cleanText(fields[HONEYPOT_FIELD], 200) || typeof elapsedMs !== "number" || elapsedMs < MIN_FILL_MS) {
    console.warn("Dropped likely spam on second-lien-calculator form");
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const firstName = cleanText(fields.firstName, 100);
  const lastName = cleanText(fields.lastName, 100);
  const email = cleanText(fields.email, 320);
  const phone = cleanText(fields.phone, 50);
  if (!firstName || !lastName || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    return NextResponse.json({ error: "Name and valid email required" }, { status: 400 });
  }

  const { errors, result } = calculateSecondLien(form);
  const message = result && buildResultsEmail(result, locale);
  if (!result || !message) {
    return NextResponse.json({ error: "Not enough numbers to compare" }, { status: 400 });
  }

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (overLimit(`visitor:${visitor}`, MAX_PER_VISITOR) || overLimit(`address:${email.toLowerCase()}`, MAX_PER_ADDRESS)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const usedExampleHome = [...HOME_FIELDS, "cashNeeded" as const].every((name) => parseNumber(form[name]) === parseNumber(EXAMPLE_FORM[name]));
  const compared = new Set(result.options.map((item) => item.id));
  const unusedFields = new Set<string>(PRODUCT_IDS.filter((id) => !compared.has(id)).flatMap((id) => Object.values(PRODUCT_FIELDS[id])));
  const leadLines: [string, string][] = [
    ["Form", "second-lien-calculator"],
    ["mortgageHelpType", "home-equity"],
    ...buildHighlights(result, "en").map((item): [string, string] => [item.label, `${item.title}. ${item.detail}`]),
    ["optionsCompared", result.options.map((item) => productName(item.id, "en")).join(", ")],
    ...result.options.flatMap((item): [string, string][] => (item.rateType ? [[`${item.id}RateType`, item.rateType]] : [])),
    ["currentPaymentUsed", formatMoney(result.currentPayment)],
    // The page opens with example numbers, so say when they were never changed.
    ...(usedExampleHome ? [["note", "Home numbers are the calculator's example. The visitor did not change them."] as [string, string]] : []),
    ...FIELD_NAMES.flatMap((name): [string, string][] => {
      if (unusedFields.has(name)) return [];
      const value = errors[name] ? null : parseNumber(form[name]);
      return value === null ? [] : [[name, value.toLocaleString("en-US", { maximumFractionDigits: 4 })]];
    }),
    ["smsConsent", fields.smsConsent === "Checked" ? "Checked" : "Not checked"],
    ["smsConsentDisclosureVersion", cleanText(fields.smsConsentDisclosureVersion, 60)],
    ["preferredLanguage", locale],
    ["locale", locale === "es" ? "es-US" : "en-US"],
    ["sourceRoute", locale === "es" ? "/es/calculator/second-lien" : "/calculator/second-lien"],
  ];

  // On a retry after a failed email, the lead is already in the CRM.
  const [emailed, saved] = await Promise.all([
    sendEmail(email, message),
    leadSaved === true
      ? true
      : saveLead({
          full_name: `${firstName} ${lastName}`,
          email,
          phone,
          message: leadLines.filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join("\n"),
        }),
  ]);

  return emailed
    ? NextResponse.json({ ok: true }, { status: 201 })
    : NextResponse.json({ error: "Email failed", leadSaved: saved }, { status: 502 });
}
