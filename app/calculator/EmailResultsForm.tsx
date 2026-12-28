"use client";

import { useRef, useState, type FormEvent } from "react";
import { HoneypotField } from "@/components/useCrmForm";
import SmsConsentDisclosure from "@/components/SmsConsentDisclosure";
import type { Locale } from "@/lib/i18n/config";
import type { SecondLienForm } from "./secondLienMath";
import { notices, pick } from "./secondLienText";

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200";

export default function EmailResultsForm({ form, locale }: { form: SecondLienForm; locale: Locale }) {
  const t = (en: string, es: string) => pick(locale, en, es);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed" | "limited">("idle");
  const [smsConsent, setSmsConsent] = useState(false);
  const startedAt = useRef(Date.now());
  const leadSaved = useRef(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const fields = Object.fromEntries(new FormData(event.currentTarget).entries());
    setStatus("sending");
    try {
      const response = await fetch("/api/second-lien-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields, form, locale, elapsedMs: Date.now() - startedAt.current, leadSaved: leadSaved.current }),
      });
      if (response.ok) {
        setStatus("sent");
        window.gtag?.("event", "second_lien_results_emailed", { locale });
        return;
      }
      const body = await response.json().catch(() => null);
      if (body?.leadSaved === true) leadSaved.current = true;
      setStatus(response.status === 429 ? "limited" : "failed");
    } catch {
      setStatus("failed");
    }
  };

  if (status === "sent") {
    return (
      <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4">
        <p className="font-bold text-emerald-900">{t("Your results are on the way", "Sus resultados van en camino")}</p>
        <p className="mt-1 text-sm leading-6 text-slate-700">{t("Check your inbox, and your spam folder if you don't see them.", "Revise su bandeja de entrada y la carpeta de spam si no los ve.")}</p>
      </div>
    );
  }

  const field = (name: string, label: string, type: string, autoComplete: string, required = true) => (
    <div>
      <label htmlFor={`second-lien-email-${name}`} className="text-sm font-semibold text-slate-800">{label}</label>
      <input id={`second-lien-email-${name}`} name={name} type={type} autoComplete={autoComplete} required={required} maxLength={type === "email" ? 320 : 100} className={inputClass} />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="relative mt-4 space-y-4">
      <HoneypotField />
      <p className="text-sm leading-6 text-slate-600">{t("We'll email you this comparison.", "Le enviaremos esta comparación por correo.")} {notices.besideAnswer(locale)}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("firstName", t("First name", "Nombre"), "text", "given-name")}
        {field("lastName", t("Last name", "Apellido"), "text", "family-name")}
        {field("email", t("Email", "Correo electrónico"), "email", "email")}
        {field("phone", t("Phone (optional)", "Teléfono (opcional)"), "tel", "tel", false)}
      </div>
      <SmsConsentDisclosure id="second-lien-sms-consent" checked={smsConsent} onChange={setSmsConsent} locale={locale} />
      <p className="text-sm leading-6 text-slate-700">
        {t(
          "Joshua Lopez will also receive your contact information and the numbers you entered, and may follow up by email. This is not a loan application.",
          "Joshua Lopez también recibirá su información de contacto y los números que ingresó, y puede comunicarse con usted por correo electrónico. Esto no es una solicitud de préstamo."
        )}
      </p>
      {(status === "failed" || status === "limited") && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {status === "limited"
            ? t("You've sent several copies already. Please try again in an hour, or print your results below.", "Ya envió varias copias. Intente de nuevo en una hora o imprima sus resultados abajo.")
            : t("The email didn't go through. Your results are still here. Try again, or print them below.", "El correo no se pudo enviar. Sus resultados siguen aquí. Intente de nuevo o imprímalos abajo.")}
        </p>
      )}
      <button type="submit" disabled={status === "sending"} className="rounded-full bg-blue-900 px-8 py-3 text-sm font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-70">
        {status === "sending" ? t("Sending...", "Enviando...") : t("Email my results", "Enviar mis resultados")}
      </button>
    </form>
  );
}
