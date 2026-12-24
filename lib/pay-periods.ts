export const DURATIONS = [
  { value: "1_week", label: "1 Week" },
  { value: "2_weeks", label: "2 Weeks" },
  { value: "1_month", label: "1 Month" },
];

/** The last day of a period that starts on `start`, or null for an unknown duration. */
export function periodEnd(start: Date, duration: string) {
  const [year, month, day] = [start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()];
  switch (duration) {
    case "1_week":
      return new Date(Date.UTC(year, month, day + 6));
    case "2_weeks":
      return new Date(Date.UTC(year, month, day + 13));
    case "1_month": {
      // Jan 31 has no matching day in February, so the period stops at the end of that month.
      const endOfNextMonth = Date.UTC(year, month + 2, 0);
      return new Date(Math.min(Date.UTC(year, month + 1, day - 1), endOfNextMonth));
    }
    default:
      return null;
  }
}
