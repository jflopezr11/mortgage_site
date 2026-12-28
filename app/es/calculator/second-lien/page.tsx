import type { Metadata } from "next";
import SecondLienSection from "@/app/calculator/SecondLienSection";
import { localizedAlternates } from "@/lib/i18n/config";
import { resultsEmailEnabled } from "@/lib/resultsEmail";

const TITLE = "Calculadora de segundo gravamen: segunda hipoteca, HELOC, HEI o retiro de efectivo | Joshua Lopez";
const DESCRIPTION =
  "Compare una segunda hipoteca, un préstamo sobre el valor acumulado, una HELOC, una HEI, un refinanciamiento con retiro de efectivo y una HELOC en primer gravamen con sus propios números.";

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
