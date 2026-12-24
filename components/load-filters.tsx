"use client";

import { type FormEvent, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CompanyOption, PayPeriodOption } from "@/components/load-dialog";
import {
  hasLoadFilters,
  LOAD_STATUSES,
  LOAD_STATUS_LABELS,
  type LoadFilters,
  loadFiltersHref,
  NO_LOAD_FILTERS,
  parseLoadStatus,
  VARIABLE_PERIOD,
} from "@/lib/loads";

const ALL = "all";
const SEARCH_DELAY_MS = 300;

interface FilterSelectProps {
  id: string;
  label: string;
  allLabel: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

function FilterSelect({ id, label, allLabel, value, onChange, options }: FilterSelectProps) {
  const items = [{ value: ALL, label: allLabel }, ...options];
  // An id from an old link may no longer exist. Name it instead of showing the raw id.
  if (value && !items.some((item) => item.value === value)) items.push({ value, label: "Unknown" });

  return (
    <div className="space-y-1.5 min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select
        items={items}
        value={value || ALL}
        onValueChange={(next) => onChange(next === null || next === ALL ? "" : next)}
      >
        <SelectTrigger id={id} className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface LoadFilterBarProps {
  /** The filters in the URL. */
  filters: LoadFilters;
  lumberCompanies: CompanyOption[];
  haulingCompanies: CompanyOption[];
  payPeriods: PayPeriodOption[];
}

export function LoadFilterBar({ filters, lumberCompanies, haulingCompanies, payPeriods }: LoadFilterBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Where the URL is heading, so a second change keeps the first while it loads.
  const [target, setTarget] = useOptimistic(filters);
  const [text, setText] = useState(filters.q);
  const [sentQ, setSentQ] = useState(filters.q);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The URL changed from outside this component, such as by the sidebar link.
  if (!isPending && filters.q !== sentQ) {
    setSentQ(filters.q);
    setText(filters.q);
  }

  function apply(next: LoadFilters) {
    clearTimeout(timer.current);
    timer.current = undefined;
    setSentQ(next.q);
    startTransition(() => {
      setTarget(next);
      router.replace(loadFiltersHref(next), { scroll: false });
    });
  }

  // Every change carries the typed text, including a search that is still waiting.
  function change(patch: Partial<LoadFilters>) {
    apply({ ...target, q: text.trim(), ...patch });
  }

  function handleType(value: string) {
    setText(value);
    clearTimeout(timer.current);
    // Submitting runs the latest render's handler, so a filter picked meanwhile is kept.
    timer.current = setTimeout(() => form.current?.requestSubmit(), SEARCH_DELAY_MS);
  }

  // A click elsewhere takes focus first, so a waiting search runs before the click's navigation.
  function handleBlur() {
    if (timer.current !== undefined) change({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    change({});
  }

  function clear() {
    setText("");
    apply(NO_LOAD_FILTERS);
  }

  const companyOptions = (companies: CompanyOption[]) =>
    companies.map((c) => ({ value: c.id, label: c.name }));

  return (
    <form ref={form} onSubmit={handleSubmit} role="search" className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="loadSearch">Search</Label>
        <Input
          id="loadSearch"
          type="search"
          placeholder="Load reference or city"
          value={text}
          onChange={(event) => handleType(event.target.value)}
          onBlur={handleBlur}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <FilterSelect
          id="filterLumber"
          label="Lumber Company"
          allLabel="All lumber companies"
          value={target.lumber}
          onChange={(lumber) => change({ lumber })}
          options={companyOptions(lumberCompanies)}
        />
        <FilterSelect
          id="filterHauler"
          label="Hauling Company"
          allLabel="All haulers"
          value={target.hauler}
          onChange={(hauler) => change({ hauler })}
          options={companyOptions(haulingCompanies)}
        />
        <FilterSelect
          id="filterPeriod"
          label="Pay Period"
          allLabel="All pay periods"
          value={target.period}
          onChange={(period) => change({ period })}
          options={[
            { value: VARIABLE_PERIOD, label: "Variable pay" },
            ...payPeriods.map((p) => ({ value: p.id, label: p.label })),
          ]}
        />
        <FilterSelect
          id="filterStatus"
          label="Status"
          allLabel="All statuses"
          value={target.status}
          onChange={(status) => change({ status: parseLoadStatus(status) ?? "" })}
          options={LOAD_STATUSES.map((status) => ({ value: status, label: LOAD_STATUS_LABELS[status] }))}
        />
      </div>

      {hasLoadFilters(target) && (
        <Button type="button" variant="outline" size="sm" onClick={clear}>
          Clear filters
        </Button>
      )}
    </form>
  );
}
