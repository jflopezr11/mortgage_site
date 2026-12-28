"use client";

import { Component, type MutableRefObject, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { localizedPath, type Locale } from "@/lib/i18n/config";
import type { SecondLienDraft } from "./SecondLienCalculator";

// Loaded on demand and wrapped in its own error boundary: if anything in this
// calculator fails, only this section shows a message and the page keeps working.
const SecondLienCalculator = dynamic(() => import("./SecondLienCalculator"), {
  loading: () => <div className="min-h-[24rem]" aria-busy="true" />,
});

class SectionErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function SecondLienSection({
  locale = "en",
  emailEnabled = false,
  standalone = false,
  draftRef,
}: {
  locale?: Locale;
  emailEnabled?: boolean;
  /** True on the calculator's own page, where its title is the page heading. */
  standalone?: boolean;
  /** Lets the tabbed page keep the visitor's entries while another tab is open. */
  draftRef?: MutableRefObject<SecondLienDraft | null>;
}) {
  const es = locale === "es";
  return (
    <SectionErrorBoundary
      fallback={
        <div role="alert" className="mx-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-700">
          <p>{es ? "Esta calculadora no se pudo cargar. Actualice la página para intentarlo de nuevo." : "This calculator couldn't load. Refresh the page to try again."}</p>
          <Link href={`${localizedPath(locale, "/contact")}?service=mortgage`} className="mt-3 inline-block font-semibold text-blue-800 underline">
            {es ? "O pida ayuda a Joshua" : "Or ask Joshua for help"}
          </Link>
        </div>
      }
    >
      <SecondLienCalculator locale={locale} emailEnabled={emailEnabled} standalone={standalone} draftRef={draftRef} />
    </SectionErrorBoundary>
  );
}
