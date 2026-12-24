# Invoice Creator (repo: vibe-tracker)

Next.js 15.3 App Router, React 19, Prisma 7 on libSQL, Tailwind 4, shadcn on Base UI.

## Live data

`.env` points at the live database. Never run `next dev`, `next start` or any Prisma database
command with it. `npm run test:e2e` builds its own database in `e2e/.tmp/`. Use that.

## Copy these

- Server action: `app/actions/loads.ts`. Return an error string, never throw.
- Form dialog: `components/company-dialog.tsx`. Show errors with `toast.error`.
- Dates: `lib/format.ts`. Money: `lib/money.ts`. Invoice totals: `lib/invoice.ts`. Form fields: `lib/form-data.ts`.

## What enforces the rules

| Rule | Enforced by |
|---|---|
| Dates, money, invoice totals and form fields go through their `lib/` helper | `helperSyntax` in `eslint.config.mjs` |
| Actions return errors, and callers show them | `serverActionSyntax` and `eslint-rules/index.mjs` |
| No file, export or package that nothing uses | `knip` |
| No copy-pasted blocks over about 25 lines (110 tokens) | `jscpd` |
| Pages show current data, dates are right in US timezones, tables line up | `e2e/` |

When a mistake shows up twice, add a rule for it, and add the mistake to `eslint-rules/config.test.mjs`.

## Before you finish

- Run `npm run check` and `npm run test:e2e`.
- Do not add reports or plans to the repo. Put them in the pull request.
