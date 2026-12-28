import type { Metadata } from "next";
import SecondLienSection from "../SecondLienSection";
import { localizedAlternates } from "@/lib/i18n/config";
import { resultsEmailEnabled } from "@/lib/resultsEmail";

const TITLE = "Second Lien Calculator: Second Mortgage, HELOC, HEI or Cash-Out | Joshua Lopez";
const DESCRIPTION =
  "Compare a second mortgage, home equity loan, HELOC, home equity investment, cash-out refinance and first-lien HELOC using your own numbers.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: localizedAlternates("secondLien", "en"),
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: "/calculator/second-lien",
    locale: "en_US",
    alternateLocale: "es_US",
  },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function SecondLienPage() {
  return (
    <div className="pt-12">
      <SecondLienSection locale="en" emailEnabled={resultsEmailEnabled()} standalone />
    </div>
  );
}
