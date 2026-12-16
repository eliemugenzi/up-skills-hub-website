# Sample data

Placeholder content used until the public content API exists (SRD phase 2).
The copy comes from the Stitch exports and the SRD's initial lists; names,
quotes, prices and contact details are **samples, not real data**.

`courses.json` (programs 1–41) and `internship.json` (program 42) are the
program catalogue from the Professional Course & Career Guide (November 2026):
numbers, names, categories, fees and durations are real. The texts of the
programs listed in `sampleTexts` are samples until the guide's texts arrive.
`programCatalogueSchema` in `@up-skills-hub/shared` checks the catalogue.

Only `../content.ts` imports these files. When the API endpoints exist,
replace the loader bodies there and delete this folder.
