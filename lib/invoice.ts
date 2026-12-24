export const SHIFTS = ["AM", "PM", "N/A"] as const;

interface BilledEntry {
  riders: number;
  extras: number;
}

export function riderTotal(entry: BilledEntry, rate: number) {
  return entry.riders * rate;
}

export function entryTotal(entry: BilledEntry, rate: number) {
  return riderTotal(entry, rate) + entry.extras;
}

export function periodTotals(entries: BilledEntry[], rate: number) {
  const riders = entries.reduce((sum, entry) => sum + riderTotal(entry, rate), 0);
  const extras = entries.reduce((sum, entry) => sum + entry.extras, 0);
  return { riders, extras, total: riders + extras };
}
