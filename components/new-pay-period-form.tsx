"use client";

import { type FormEvent, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createPayPeriod } from "@/app/actions/pay-periods";
import { localToday } from "@/lib/format";
import { DURATIONS } from "@/lib/pay-periods";

/** Runs when the input mounts in the browser, because the server's today can be a different day. */
function fillToday(input: HTMLInputElement | null) {
  if (input && !input.value) input.value = localToday();
}

export function NewPayPeriodForm({ clientId }: { clientId: string }) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const error = await createPayPeriod(clientId, formData);
      if (error) toast.error(error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="startDate">Start Date</Label>
        <Input ref={fillToday} id="startDate" name="startDate" type="date" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="duration">Duration</Label>
        <Select name="duration" items={DURATIONS} defaultValue="2_weeks">
          <SelectTrigger id="duration">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DURATIONS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex gap-2 pt-2">
        <Button variant="outline" render={<Link href={`/clients/${clientId}`} />}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPending ? "Creating..." : "Create Pay Period"}
        </Button>
      </div>
    </form>
  );
}
