"use client";

import { type FormEvent, useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RateInput } from "@/components/rate-input";
import { updateClient, deleteClient } from "@/app/actions/clients";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ClientSettingsFormProps {
  id: string;
  initialName: string;
  initialRate: number;
}

export function ClientSettingsForm({ id, initialName, initialRate }: ClientSettingsFormProps) {
  const [name, setName] = useState(initialName);
  const [rate, setRate] = useState(initialRate.toString());
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData();
    formData.set("name", name);
    formData.set("rate", rate);
    startTransition(async () => {
      const error = await updateClient(id, formData);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success("Client updated");
    });
  }

  function handleDelete() {
    if (!confirm("Delete this client and all data? This cannot be undone.")) return;
    startDelete(async () => {
      const error = await deleteClient(id);
      if (error) toast.error(error);
    });
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Client Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <RateInput value={rate} onChange={setRate} />
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            Permanently delete this client and all their pay periods.
          </p>
          <Button variant="destructive" disabled={isDeleting} onClick={handleDelete}>
            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isDeleting ? "Deleting..." : "Delete Client"}
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
