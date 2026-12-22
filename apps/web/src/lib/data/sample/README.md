# Sample data

Placeholder content used until the public content API exists (SRD phase 2).
The copy comes from the Stitch exports and the SRD's initial lists; names,
quotes, prices and contact details are **samples, not real data**.

The program catalogue is no longer here: it is seeded into the API
(`apps/api/src/database/seed-data/`) and the site reads it from
`GET /api/programs`. `category-notes.ts` keeps the text lines shown with a
category until site content moves to the API too.

Only `../content.ts` imports these files. When the API endpoints exist,
replace the loader bodies there and delete this folder.
