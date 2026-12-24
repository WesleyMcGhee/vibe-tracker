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
import { RiderPicker } from "@/components/rider-picker";
import { createEntry, updateEntry } from "@/app/actions/entries";
import { formatDate, isoDate, localToday } from "@/lib/format";
import { SHIFTS } from "@/lib/invoice";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

const EXTRAS_OPTIONS = Array.from({ length: 21 }, (_, i) => i * 2.5);
const CUSTOM = "custom";

interface EntryDialogProps {
  payPeriodId: string;
  clientId: string;
  /** Present when editing; absent when adding. */
  entry?: {
    id: string;
    date: Date;
    riders: number;
    shift: string;
    extras: number;
    notes: string | null;
  };
}

/** Mounted each time the dialog opens, so its state always starts fresh. */
function EntryForm({ payPeriodId, clientId, entry, onClose }: EntryDialogProps & { onClose: () => void }) {
  const savedExtras = entry?.extras ?? 0;
  const isPreset = EXTRAS_OPTIONS.includes(savedExtras);
  const [riders, setRiders] = useState(entry?.riders ?? 1);
  const [shift, setShift] = useState(entry?.shift ?? "AM");
  const [extras, setExtras] = useState(isPreset ? String(savedExtras) : CUSTOM);
  const [customExtras, setCustomExtras] = useState(isPreset ? "" : String(savedExtras));
  const [defaultDate] = useState(() => (entry ? isoDate(entry.date) : localToday()));
  const [isPending, startTransition] = useTransition();
  const submitLabel = entry ? "Save Changes" : "Add Entry";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("riders", String(riders));
    formData.set("shift", shift);
    formData.set("extras", extras === CUSTOM ? customExtras : extras);
    startTransition(async () => {
      const error = entry
        ? await updateEntry(entry.id, payPeriodId, clientId, formData)
        : await createEntry(payPeriodId, clientId, formData);
      if (error) toast.error(error);
      else onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      <div className="space-y-1.5">
        <Label htmlFor="date">Date</Label>
        <Input id="date" name="date" type="date" required defaultValue={defaultDate} />
      </div>

      <div className="space-y-1.5">
        <Label>Riders</Label>
        <RiderPicker value={riders} onChange={setRiders} />
      </div>

      <div className="space-y-1.5">
        <Label>Shift</Label>
        <div className="flex gap-2">
          {SHIFTS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setShift(option)}
              className={cn(
                "flex-1 py-2 rounded-md text-sm font-medium border transition-colors",
                shift === option
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-accent border-input"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Extras</Label>
        <Select value={extras} onValueChange={(value) => setExtras(value ?? "0")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EXTRAS_OPTIONS.map((amount) => (
              <SelectItem key={amount} value={String(amount)}>
                {formatMoney(amount)}
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM}>Custom...</SelectItem>
          </SelectContent>
        </Select>
        {extras === CUSTOM && (
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Enter amount"
            value={customExtras}
            onChange={(event) => setCustomExtras(event.target.value)}
          />
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          name="notes"
          defaultValue={entry?.notes ?? ""}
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
          {isPending ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}

export function EntryDialog(props: EntryDialogProps) {
  const { entry } = props;
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setOpenCount((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {entry ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`Edit entry for ${formatDate(entry.date)}`} />}
        >
          <Pencil className="h-3.5 w-3.5" />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button size="sm" />}>
          <Plus className="h-4 w-4 mr-1" />
          Add Entry
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{entry ? "Edit Entry" : "Add Entry"}</DialogTitle>
        </DialogHeader>
        <EntryForm key={openCount} {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
