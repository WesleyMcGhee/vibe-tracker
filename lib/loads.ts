import type { Prisma } from "./generated/prisma/client";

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

/** The period filter's value for loads that have no pay period. */
export const VARIABLE_PERIOD = "variable";

/** An empty string means that filter is off. */
export interface LoadFilters {
  lumber: string;
  hauler: string;
  period: string;
  status: LoadStatus | "";
  q: string;
}

export const NO_LOAD_FILTERS: LoadFilters = { lumber: "", hauler: "", period: "", status: "", q: "" };

export type LoadSearchParams = Partial<Record<keyof LoadFilters, string | string[]>>;

/** A repeated parameter counts once, with its first value. */
export function parseLoadFilters(params: LoadSearchParams): LoadFilters {
  const first = (value: string | string[] = "") => (Array.isArray(value) ? (value[0] ?? "") : value);
  return {
    lumber: first(params.lumber),
    hauler: first(params.hauler),
    period: first(params.period),
    status: parseLoadStatus(first(params.status)) ?? "",
    q: first(params.q).trim(),
  };
}

export function loadFiltersHref(filters: LoadFilters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ""));
  return params.size === 0 ? "/loads" : `/loads?${params.toString()}`;
}

export function hasLoadFilters(filters: LoadFilters) {
  return Object.values(filters).some((value) => value !== "");
}

/** Every filter except `q`, which `matchesSearch` applies. */
export function loadWhere({ lumber, hauler, period, status }: LoadFilters): Prisma.LumberLoadWhereInput {
  return {
    lumberCompanyId: lumber || undefined,
    haulingCompanyId: hauler || undefined,
    lumberPayPeriodId: period === VARIABLE_PERIOD ? null : period || undefined,
    status: status || undefined,
  };
}

interface SearchedLoad {
  loadReference: string;
  originCity: string;
  originState: string;
  destinationCity: string;
  destinationState: string;
}

const lowerAscii = (text: string) => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

/**
 * Runs in JavaScript because Prisma's `contains` leaves `%` and `_` as wildcards
 * on SQLite and offers no way to escape them.
 */
export function matchesSearch(load: SearchedLoad, q: string) {
  const needle = lowerAscii(q);
  const contains = (text: string, part: string) => lowerAscii(text).includes(part);
  const cityState = /^(.+?)\s*,\s*([a-z]{2})$/.exec(needle);
  const places = [
    [load.originCity, load.originState],
    [load.destinationCity, load.destinationState],
  ];
  return (
    contains(load.loadReference, needle) ||
    places.some(
      ([city, state]) =>
        contains(city, needle) ||
        (cityState !== null && contains(city, cityState[1]) && lowerAscii(state) === cityState[2])
    )
  );
}
