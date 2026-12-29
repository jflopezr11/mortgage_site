// Builds the "email my results" message for the Second Lien Calculator.
// Every value comes from numbers the server recalculated. Nothing the visitor
// typed as text (including their name) is included, so the form can't be used
// to send someone else a custom message.
import type { Locale } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";
import type { SecondLienResult } from "./secondLienMath";
import {
  buildHighlights,
  changeText,
  formatMoney,
  formatPercent,
  loanText,
  notices,
  optionNotes,
  optionTerms,
  paymentParts,
  pick,
  productName,
} from "./secondLienText";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildResultsEmail(result: SecondLienResult, locale: Locale): { subject: string; html: string; text: string } | null {
  const highlights = buildHighlights(result, locale);
  if (highlights.length === 0) return null;
  const t = (en: string, es: string) => pick(locale, en, es);
  const link = `${SITE_URL}${locale === "es" ? "/es" : ""}/calculator/second-lien`;
  const title = t("Your Second Lien Calculator results", "Sus resultados de la Calculadora de segundo gravamen");
  const requested = t(
    "You asked for this copy at joshualopezloans.com. If you didn't, you can ignore it.",
    "Usted pidió esta copia en joshualopezloans.com. Si no fue usted, puede ignorarla."
  );

  const inputs: [string, string][] = [
    [t("Home value", "Valor de la vivienda"), formatMoney(result.homeValue)],
    [
      t("Current mortgage", "Hipoteca actual"),
      result.mortgageBalance === 0 ? t("None", "Ninguna") : `${formatMoney(result.mortgageBalance)}, ${formatPercent(result.mortgageRate, 3)}`,
    ],
    [t("Cash needed", "Efectivo que necesita"), formatMoney(result.cashNeeded)],
    [t("Total you would owe", "Total que debería"), formatMoney(result.totalDebt)],
    [t("Equity you keep", "Valor que conserva"), formatMoney(result.equityLeft)],
    [t("Monthly payment today", "Pago mensual actual"), formatMoney(result.currentPayment)],
  ];
  const paymentLabel = t("Starting monthly payment", "Pago mensual inicial");
  const options = result.options.map((item) => ({
    name: productName(item.id, locale),
    terms: optionTerms(item, locale),
    payment: formatMoney(item.totalPayment),
    lines: [`${paymentParts(item, result, locale)} (${changeText(item.change, locale)})`, loanText(item, result, locale), ...optionNotes(item, result, locale)],
  }));

  const line = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#475569;font-size:14px">${escapeHtml(label)}</td><td style="padding:4px 0;font-size:14px;font-weight:600;text-align:right">${escapeHtml(value)}</td></tr>`;
  const paragraph = (value: string, style = "") => `<p style="margin:0 0 8px;font-size:15px;line-height:1.55;${style}">${escapeHtml(value)}</p>`;
  const heading = (value: string) => `<h2 style="margin:26px 0 8px;font-size:17px;color:#172554">${escapeHtml(value)}</h2>`;

  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:#f1f5f9;padding:20px">
<div style="max-width:600px;margin:0 auto;background:#ffffff;padding:24px;border-radius:12px;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<h1 style="margin:0 0 6px;font-size:21px;color:#172554">${escapeHtml(title)}</h1>
${paragraph(notices.besideAnswer(locale), "font-weight:600;color:#475569;font-size:13px")}
<div style="border:2px solid #1e3a8a;border-radius:10px;padding:16px;margin-top:16px">
${highlights
  .map(
    (item) => `${paragraph(item.label, "color:#1e40af;font-size:13px;font-weight:600;margin-bottom:2px")}
<div style="font-size:19px;font-weight:700;color:#172554;margin-bottom:2px">${escapeHtml(item.title)}</div>
${paragraph(item.detail, "margin-bottom:12px")}`
  )
  .join("")}</div>
${heading(t("Your home", "Su vivienda"))}
<table role="presentation" style="width:100%;border-collapse:collapse">${inputs.map(([label, value]) => line(label, value)).join("")}</table>
${heading(t("Your options", "Sus opciones"))}
${options
  .map(
    (option) => `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:10px">
<div style="font-weight:700;font-size:16px;margin-bottom:2px">${escapeHtml(option.name)}</div>
${paragraph(option.terms, "font-size:13px;color:#475569;margin-bottom:6px")}
<table role="presentation" style="width:100%;border-collapse:collapse">${line(paymentLabel, option.payment)}</table>
${option.lines.map((note) => paragraph(note, "font-size:13px;color:#475569;margin:4px 0 0")).join("")}</div>`
  )
  .join("")}
<p style="margin:22px 0"><a href="${link}" style="color:#1e40af;font-weight:600">${escapeHtml(t("Try different numbers", "Pruebe con otros números"))}</a></p>
<div style="border-top:1px solid #cbd5e1;padding-top:14px">
${[notices.full(locale), notices.licensing, requested].map((note) => paragraph(note, "font-size:12px;color:#64748b")).join("")}
</div></div></body></html>`;

  const text = [
    title,
    notices.besideAnswer(locale),
    "",
    ...highlights.map((item) => `${item.label}: ${item.title}. ${item.detail}`),
    "",
    ...inputs.map(([label, value]) => `${label}: ${value}`),
    ...options.flatMap((option) => ["", `${option.name} (${option.terms})`, `  ${paymentLabel}: ${option.payment}`, ...option.lines.map((note) => `  ${note}`)]),
    "",
    link,
    "",
    notices.full(locale),
    notices.licensing,
    requested,
  ].join("\n");

  return { subject: `${title} (${t("estimate only", "solo un estimado")})`, html, text };
}
