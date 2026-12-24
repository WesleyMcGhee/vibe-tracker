"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Loader2, MoreVertical, Archive, ArchiveRestore, Trash2 } from "lucide-react";
import { deletePayPeriod, setPayPeriodArchived } from "@/app/actions/pay-periods";

interface PayPeriodActionsProps {
  id: string;
  clientId: string;
  status: string;
}

export function PayPeriodActions({ id, clientId, status }: PayPeriodActionsProps) {
  const [isPending, startTransition] = useTransition();
  const isActive = status === "active";

  function handleArchive() {
    startTransition(async () => {
      const error = await setPayPeriodArchived(id, clientId, isActive);
      if (error) toast.error(error);
    });
  }

  function handleDelete() {
    if (!confirm("Delete this pay period and all entries?")) return;
    startTransition(async () => {
      const error = await deletePayPeriod(id, clientId);
      if (error) toast.error(error);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Pay period actions" disabled={isPending} />}
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="flex items-center gap-2" onClick={handleArchive}>
          {isActive ? <Archive className="h-4 w-4" /> : <ArchiveRestore className="h-4 w-4" />}
          {isActive ? "Archive" : "Restore"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive flex items-center gap-2"
          onClick={handleDelete}
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
