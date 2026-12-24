const MAX_CENTS = 100_000_000; // $1,000,000

/** Turns typed dollars into cents by reading the digits, so no float rounding. */
export function parseCents(text: string) {
  const match = /^\$?(\d+|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const [, dollars, fraction = ""] = match;
  const cents = Number(dollars.replaceAll(",", "") + fraction.padEnd(2, "0"));
  return cents <= MAX_CENTS ? cents : null;
}

export function formatCents(cents: number) {
  const fraction = String(cents % 100).padStart(2, "0");
  return `$${Math.floor(cents / 100).toLocaleString("en-US")}.${fraction}`;
}

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  trailingZeroDisplay: "stripIfInteger",
});

/** For amounts stored as dollars: `$20`, `$12.30`. Lumber pay is stored in cents and uses `formatCents`. */
export function formatMoney(amount: number) {
  return dollars.format(amount);
}
