import type { Metadata } from "next";
import SecondLienSection from "@/app/calculator/SecondLienSection";
import { localizedAlternates } from "@/lib/i18n/config";
import { resultsEmailEnabled } from "@/lib/resultsEmail";

const TITLE = "Calculadora de segundo gravamen: HELOC, segunda hipoteca o retiro de efectivo | Joshua Lopez";
const DESCRIPTION =
  "Vea cómo una HELOC, un préstamo sobre el valor acumulado, una segunda hipoteca o un refinanciamiento con retiro de efectivo cambiaría su pago hipotecario mensual.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: localizedAlternates("secondLien", "es"),
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: "/es/calculator/second-lien",
    locale: "es_US",
    alternateLocale: "en_US",
  },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function SpanishSecondLienPage() {
  return (
    <div className="pt-12">
      <SecondLienSection locale="es" emailEnabled={resultsEmailEnabled()} standalone />
    </div>
  );
}
