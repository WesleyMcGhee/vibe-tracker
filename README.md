# Invoice Creator

Tracks clients, riders and pay periods, and exports each pay period as a PDF invoice. It also tracks fuel
and lumber loads, with running pay totals.

## Setup

Use the Node version in `.nvmrc`, then run `npm install`. The app needs `DATABASE_URL` in `.env`, plus
`DATABASE_AUTH_TOKEN` for a remote database. It does not start without `DATABASE_URL`.

## Checks

```bash
npm run check                     # types, lint, dead code, copy-paste, and tests of the lint rules
npx playwright install chromium   # once per machine
npm run test:e2e
```

The tests in `e2e/` cover what the app does today. Run them before and after a change. To record a known bug, use `test.fail`, which alerts you once the bug is fixed.

They build the app and run it on port 3100 against a throwaway database in `e2e/.tmp/`, never the one in `.env`. Stop `npm run dev` first, because both write to `.next`. Run `npm run build` before `npm start` afterwards, because the leftover build contains test data.
