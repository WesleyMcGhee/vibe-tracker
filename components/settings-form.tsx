"use client";

import { type FormEvent, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSettings } from "@/app/actions/settings";
import type { Settings } from "@/lib/settings";

const FIELDS = [
  { key: "businessName", label: "Business Name", type: "text", placeholder: "My Ride Service" },
  { key: "businessAddress", label: "Address", type: "text", placeholder: "123 Main St, City, ST 00000" },
  { key: "businessPhone", label: "Phone", type: "text", placeholder: "(555) 000-0000" },
  { key: "businessEmail", label: "Email", type: "email", placeholder: "you@example.com" },
] as const;

export function SettingsForm({ settings }: { settings: Settings }) {
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const error = await saveSettings(formData);
      if (error) toast.error(error);
      else toast.success("Settings saved");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {FIELDS.map(({ key, label, type, placeholder }) => (
        <div key={key} className="space-y-1.5">
          <Label htmlFor={key}>{label}</Label>
          <Input id={key} name={key} type={type} defaultValue={settings[key]} placeholder={placeholder} />
        </div>
      ))}
      <Button type="submit" disabled={isPending}>
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {isPending ? "Saving..." : "Save Settings"}
      </Button>
    </form>
  );
}
