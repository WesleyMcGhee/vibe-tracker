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
import { Loader2, MoreVertical, Settings, Trash2 } from "lucide-react";
import { deleteClient } from "@/app/actions/clients";
import Link from "next/link";

interface ClientKebabMenuProps {
  clientId: string;
  clientName: string;
}

export function ClientKebabMenu({ clientId, clientName }: ClientKebabMenuProps) {
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    if (!confirm("Delete this client and all their data?")) return;
    startTransition(async () => {
      const error = await deleteClient(clientId);
      if (error) toast.error(error);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Actions for ${clientName}`} disabled={isPending} />}
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem render={<Link href={`/clients/${clientId}/settings`} />}>
          <Settings className="h-4 w-4" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive flex items-center gap-2"
          disabled={isPending}
          onClick={handleDelete}
        >
          <Trash2 className="h-4 w-4" />
          Delete Client
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
