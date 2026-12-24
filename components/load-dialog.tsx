"use client";

import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CityInput } from "@/components/city-input";
import { createLoad, updateLoad } from "@/app/actions/loads";
import { LOAD_STATUSES, LOAD_STATUS_LABELS, type LoadStatus, parseLoadStatus } from "@/lib/loads";
import { formatCents } from "@/lib/money";
import { US_STATES } from "@/lib/us-states";

const NEW_COMPANY = "new";
const NO_COMPANY = "none";
const VARIABLE_PAY = "variable";

export interface CompanyOption {
  id: string;
  name: string;
  archived: boolean;
}

export interface PayPeriodOption {
  id: string;
  label: string;
  closed: boolean;
}

export interface EditableLoad {
  id: string;
  lumberCompanyId: string;
  haulingCompanyId: string | null;
  loadReference: string;
  originCity: string;
  originState: string;
  destinationCity: string;
  destinationState: string;
  /** `YYYY-MM-DD` */
  shipDate: string;
  status: string;
  payCents: number;
  lumberPayPeriodId: string | null;
  notes: string | null;
}

interface LoadDialogProps {
  lumberCompanies: CompanyOption[];
  haulingCompanies: CompanyOption[];
  payPeriods: PayPeriodOption[];
  /** Present when editing; absent when adding. */
  load?: EditableLoad;
}

function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

interface PickerProps {
  id: string;
  label: string;
  placeholder: string;
  value: string | null;
  onChange: (value: string | null) => void;
  options: { value: string; label: string }[];
}

function Picker({ id, label, placeholder, value, onChange, options }: PickerProps) {
  return (
    <div className="space-y-1.5 min-w-0">
      <Label htmlFor={id}>{label}</Label>
      <Select items={options} value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const stateOptions = US_STATES.map((state) => ({ value: state, label: state }));
const statusOptions = LOAD_STATUSES.map((status) => ({ value: status, label: LOAD_STATUS_LABELS[status] }));

function companyOptions(companies: CompanyOption[], currentId: string | null | undefined) {
  return [
    ...companies
      .filter((c) => !c.archived || c.id === currentId)
      .map((c) => ({ value: c.id, label: c.name })),
    { value: NEW_COMPANY, label: "Add new company" },
  ];
}

/** Mounted each time the dialog opens, so its state always starts fresh. */
function LoadForm({
  lumberCompanies,
  haulingCompanies,
  payPeriods,
  load,
  onClose,
}: LoadDialogProps & { onClose: () => void }) {
  const [lumberId, setLumberId] = useState<string | null>(load?.lumberCompanyId ?? null);
  const [haulingId, setHaulingId] = useState<string | null>(load?.haulingCompanyId ?? null);
  const [originState, setOriginState] = useState<string | null>(load?.originState ?? null);
  const [destinationState, setDestinationState] = useState<string | null>(load?.destinationState ?? null);
  const [status, setStatus] = useState<LoadStatus>(parseLoadStatus(load?.status ?? "") ?? "open");
  const [periodId, setPeriodId] = useState(load?.lumberPayPeriodId ?? VARIABLE_PAY);
  const [defaultDate] = useState(() => load?.shipDate ?? localToday());
  const [isPending, startTransition] = useTransition();

  const periodOptions = [
    { value: VARIABLE_PAY, label: "Variable pay (no period)" },
    ...payPeriods
      .filter((p) => !p.closed || p.id === load?.lumberPayPeriodId)
      .map((p) => ({ value: p.id, label: p.label })),
  ];

  function handleStatusChange(value: string | null) {
    const next = parseLoadStatus(value ?? "") ?? "open";
    setStatus(next);
    if (next === "open") setHaulingId(null);
  }

  // `onSubmit` instead of `action`, which would clear the fields after a failure.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // A new company sends its name field instead of an id.
    if (lumberId !== NEW_COMPANY) formData.set("lumberCompanyId", lumberId ?? "");
    if (haulingId !== NEW_COMPANY) {
      formData.set("haulingCompanyId", haulingId === NO_COMPANY ? "" : (haulingId ?? ""));
    }
    formData.set("originState", originState ?? "");
    formData.set("destinationState", destinationState ?? "");
    formData.set("status", status);
    formData.set("lumberPayPeriodId", periodId === VARIABLE_PAY ? "" : periodId);
    startTransition(async () => {
      const error = load ? await updateLoad(load.id, formData) : await createLoad(formData);
      if (error) toast.error(error);
      else onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label htmlFor="loadReference">Load Reference</Label>
        <Input id="loadReference" name="loadReference" defaultValue={load?.loadReference} required />
      </div>

      <Picker
        id="lumberCompany"
        label="Lumber Company"
        placeholder="Choose a company"
        value={lumberId}
        onChange={setLumberId}
        options={companyOptions(lumberCompanies, load?.lumberCompanyId)}
      />
      {lumberId === NEW_COMPANY && (
        <div className="space-y-1.5">
          <Label htmlFor="newLumberCompanyName">New Lumber Company Name</Label>
          <Input id="newLumberCompanyName" name="newLumberCompanyName" required />
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="originCity">Origin City</Label>
          <CityInput id="originCity" name="originCity" defaultValue={load?.originCity} onPickState={setOriginState} />
        </div>
        <Picker
          id="originState"
          label="Origin State"
          placeholder="State"
          value={originState}
          onChange={setOriginState}
          options={stateOptions}
        />
        <div className="space-y-1.5">
          <Label htmlFor="destinationCity">Destination City</Label>
          <CityInput id="destinationCity" name="destinationCity" defaultValue={load?.destinationCity} onPickState={setDestinationState} />
        </div>
        <Picker
          id="destinationState"
          label="Destination State"
          placeholder="State"
          value={destinationState}
          onChange={setDestinationState}
          options={stateOptions}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="shipDate">Ship Date</Label>
          <Input id="shipDate" name="shipDate" type="date" defaultValue={defaultDate} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pay">Pay</Label>
          <Input
            id="pay"
            name="pay"
            inputMode="decimal"
            placeholder="0.00"
            defaultValue={load ? formatCents(load.payCents) : ""}
            required
          />
        </div>
      </div>

      <Picker
        id="status"
        label="Status"
        placeholder="Status"
        value={status}
        onChange={handleStatusChange}
        options={statusOptions}
      />

      {status !== "open" && (
        <>
          <Picker
            id="haulingCompany"
            label="Hauling Company"
            placeholder="Choose a company"
            value={haulingId}
            onChange={setHaulingId}
            options={[
              { value: NO_COMPANY, label: "No hauling company" },
              ...companyOptions(haulingCompanies, load?.haulingCompanyId),
            ]}
          />
          {haulingId === NEW_COMPANY && (
            <div className="space-y-1.5">
              <Label htmlFor="newHaulingCompanyName">New Hauling Company Name</Label>
              <Input id="newHaulingCompanyName" name="newHaulingCompanyName" required />
            </div>
          )}
        </>
      )}

      <Picker
        id="payPeriod"
        label="Pay Period"
        placeholder="Pay period"
        value={periodId}
        onChange={(value) => setPeriodId(value ?? VARIABLE_PAY)}
        options={periodOptions}
      />

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          name="notes"
          defaultValue={load?.notes ?? ""}
          placeholder="Optional notes..."
          className="resize-none"
          rows={2}
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}

export function LoadDialog(props: LoadDialogProps) {
  const { load } = props;
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setOpenCount((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {load ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Edit load ${load.loadReference}`} />}
        >
          <Pencil className="h-3.5 w-3.5" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button />}>
          <Plus className="h-4 w-4 mr-1" />
          Add Load
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{load ? "Edit Load" : "Add Load"}</DialogTitle>
        </DialogHeader>
        <LoadForm key={openCount} {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
