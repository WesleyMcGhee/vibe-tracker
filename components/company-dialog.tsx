"use client";

import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type CompanyType, createCompany, updateCompany } from "@/app/actions/companies";

interface CompanyDialogProps {
  type: CompanyType;
  /** Present when editing; absent when adding. */
  company?: { id: string; name: string; notes: string | null };
}

export function CompanyDialog({ type, company }: CompanyDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const noun = type === "lumber" ? "Lumber Company" : "Hauling Company";
  const title = company ? `Edit ${noun}` : `Add ${noun}`;

  // `onSubmit` instead of `action`, which would clear the fields after a failure.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("type", type);
    startTransition(async () => {
      const error = company
        ? await updateCompany(company.id, formData)
        : await createCompany(formData);
      if (error) toast.error(error);
      else setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant={company ? "ghost" : "default"} />}>
        {!company && <Plus className="h-4 w-4 mr-1" />}
        {company ? "Edit" : title}
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Company Name</Label>
            <Input id="name" name="name" defaultValue={company?.name} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              defaultValue={company?.notes ?? ""}
              placeholder="Optional notes..."
              className="resize-none"
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
