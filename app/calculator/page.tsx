import type { Metadata } from 'next';
import { client } from '@/lib/sanityClient';
import { howItWorksQuery } from '@/lib/queries';
import CalculatorTabs from './CalculatorTabs';
import { localizedAlternates } from '@/lib/i18n/config';
import { resultsEmailEnabled } from '@/lib/resultsEmail';

const TITLE = "Mortgage Calculator | Joshua Lopez";
const DESCRIPTION =
  "Estimate monthly mortgage payments based on loan amount, interest rate, and loan term, and compare rent versus own or FHA versus conventional scenarios.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["mortgage calculator", "home loan", "loan payments", "mortgage estimate"],
  alternates: localizedAlternates("calculator", "en"),
  openGraph: {
    type: "website",
    title: TITLE,
    description: DESCRIPTION,
    url: "/calculator",
    locale: "en_US",
    alternateLocale: "es_US",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

// The explainer text is optional: if Sanity is unreachable, the calculators
// still load without it.
async function fetchHowItWorks(slug: string) {
  try {
    return await client.fetch(howItWorksQuery, { slug });
  } catch {
    console.error(`Could not load calculator explainer: ${slug}`);
    return null;
  }
}

export default async function CalculatorPage() {
  const [rentVsOwnContent, fhaVsConventionalContent] = await Promise.all([
    fetchHowItWorks("rent-vs-own-info"),
    fetchHowItWorks("fha-vs-conventional-info"),
  ]);

  return (
    <div className="flex flex-col items-center mt-10">
      <CalculatorTabs
        locale="en"
        emailEnabled={resultsEmailEnabled()}
        howItWorksContent={{
          rent: rentVsOwnContent,
          comparison: fhaVsConventionalContent,
        }}
      />
    </div>
  );
}

