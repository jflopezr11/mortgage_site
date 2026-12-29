# Spanish legal and mortgage translation review

The Spanish copy is implemented and functional. Before production release, a qualified California mortgage/compliance reviewer should confirm:

- `app/privacy-policy/page.tsx`: the complete Spanish privacy-policy translation, California privacy terminology, and the August 18, 2026 effective date.
- `components/SmsConsentDisclosure.tsx`: Spanish TCPA/automated-call and SMS consent language, including STOP/HELP wording.
- `app/es/loan/page.tsx`: the LendingPad English-only handoff and the statement that Spanish help is available without completing an application.
- Calculator disclosures in `app/calculator` and `components/RentVsOwnCalculator.tsx`: Spanish translations of Loan Estimate, preapproval, mortgage-insurance, DTI, and underwriting language.
- `app/calculator/secondLienText.ts`, `app/calculator/SecondLienCalculator.tsx`, and `app/calculator/EmailResultsForm.tsx`: Second Lien Calculator product descriptions, example rates (`EXAMPLE_FORM` in `app/calculator/secondLienMath.ts`) and their "not offers or quotes" notice, borrowing limit, estimate and not-a-pre-approval notices, and follow-up disclosure, in English and Spanish. The same wording is used in the results email (`app/calculator/secondLienEmail.ts`).
- `components/OpenHouseLandingContent.tsx`: Spanish lead-form and SMS language for the open-house campaign.

This file is a review queue, not a substitute for legal advice or approval.
