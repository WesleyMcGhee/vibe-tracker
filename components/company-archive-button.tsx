"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setCompanyArchived } from "@/app/actions/companies";

export function CompanyArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const error = await setCompanyArchived(id, !archived);
      if (error) toast.error(error);
    });
  }

  return (
    <Button variant="ghost" size="sm" disabled={isPending} onClick={handleClick}>
      {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {archived ? "Unarchive" : "Archive"}
    </Button>
  );
}
