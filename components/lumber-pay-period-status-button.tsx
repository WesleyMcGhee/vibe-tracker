"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setLumberPayPeriodStatus } from "@/app/actions/lumber-pay-periods";

export function LumberPayPeriodStatusButton({ id, closed }: { id: string; closed: boolean }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const error = await setLumberPayPeriodStatus(id, closed ? "active" : "closed");
      if (error) toast.error(error);
    });
  }

  return (
    <Button variant="ghost" size="sm" disabled={isPending} onClick={handleClick}>
      {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {closed ? "Reopen" : "Close"}
    </Button>
  );
}
