export const LOAD_STATUSES = ["open", "assigned", "completed", "canceled"] as const;

export type LoadStatus = (typeof LOAD_STATUSES)[number];

export const LOAD_STATUS_LABELS: Record<LoadStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  completed: "Completed",
  canceled: "Canceled",
};

export function parseLoadStatus(value: string) {
  return LOAD_STATUSES.find((status) => status === value) ?? null;
}

interface TotaledLoad {
  status: string;
  payCents: number;
  lumberPayPeriodId: string | null;
}

/** Canceled loads count toward nothing. A load without a pay period is variable pay. */
export function loadTotals(loads: TotaledLoad[]) {
  const totals = { periodCents: 0, variableCents: 0, combinedCents: 0, count: 0 };
  for (const load of loads) {
    if (load.status === "canceled") continue;
    if (load.lumberPayPeriodId) totals.periodCents += load.payCents;
    else totals.variableCents += load.payCents;
    totals.combinedCents += load.payCents;
    totals.count += 1;
  }
  return totals;
}
