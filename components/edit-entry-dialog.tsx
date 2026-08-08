"use client";

import { useState, useTransition } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RiderPicker } from "@/components/rider-picker";
import { updateEntry } from "@/app/actions/entries";
import { Loader2, Pencil } from "lucide-react";

const EXTRAS_OPTIONS = Array.from({ length: 21 }, (_, i) => i * 2.5);

interface EditEntryDialogProps {
  id: string;
  payPeriodId: string;
  clientId: string;
  date: string;
  riders: number;
  shift: string;
  extras: number;
  notes: string | null;
}

export function EditEntryDialog({
  id,
  payPeriodId,
  clientId,
  date,
  riders: initialRiders,
  shift: initialShift,
  extras: initialExtras,
  notes,
}: EditEntryDialogProps) {
  const isPresetExtra = EXTRAS_OPTIONS.some((amount) => amount === initialExtras);

  const [open, setOpen] = useState(false);
  const [riders, setRiders] = useState(initialRiders);
  const [shift, setShift] = useState(initialShift);
  const [extras, setExtras] = useState(isPresetExtra ? initialExtras.toString() : "custom");
  const [customExtras, setCustomExtras] = useState(isPresetExtra ? "" : initialExtras.toString());
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      setRiders(initialRiders);
      setShift(initialShift);
      setExtras(isPresetExtra ? initialExtras.toString() : "custom");
      setCustomExtras(isPresetExtra ? "" : initialExtras.toString());
    }
  }

  function handleSubmit(formData: FormData) {
    formData.set("riders", riders.toString());
    formData.set("shift", shift);
    formData.set("extras", extras === "custom" ? (customExtras || "0") : extras);

    startTransition(async () => {
      await updateEntry(id, payPeriodId, clientId, formData);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" />
        }
      >
        <Pencil className="h-3.5 w-3.5" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Entry</DialogTitle>
        </DialogHeader>
        <form action={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
              name="date"
              type="date"
              required
              defaultValue={date.split("T")[0]}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Riders</Label>
            <RiderPicker value={riders} onChange={setRiders} />
          </div>

          <div className="space-y-1.5">
            <Label>Shift</Label>
            <div className="flex gap-2">
              {["AM", "PM", "N/A"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShift(s)}
                  className={`flex-1 py-2 rounded-md text-sm font-medium border transition-colors ${
                    shift === s
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent border-input"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Extras</Label>
            <Select value={extras} onValueChange={(v) => { setExtras(v ?? "0"); if (v !== "custom") setCustomExtras(""); }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXTRAS_OPTIONS.map((amount) => (
                  <SelectItem key={amount} value={amount.toString()}>
                    ${amount % 1 === 0 ? amount : amount.toFixed(2)}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom...</SelectItem>
              </SelectContent>
            </Select>
            {extras === "custom" && (
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Enter amount"
                value={customExtras}
                onChange={(e) => setCustomExtras(e.target.value)}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Optional notes..."
              className="resize-none"
              rows={2}
              defaultValue={notes ?? ""}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
