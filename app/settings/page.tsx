import { getSettings } from "@/lib/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/settings-form";

export default async function SettingsPage() {
  const settings = await getSettings();

  return (
    <div className="p-4 sm:p-6 max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configure your business info that appears on invoices
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice Header</CardTitle>
        </CardHeader>
        <CardContent>
          <SettingsForm settings={settings} />
        </CardContent>
      </Card>

      <Card className="bg-muted/40">
        <CardContent className="py-4 px-5">
          <p className="text-xs text-muted-foreground">
            These details appear at the top of every PDF invoice you export.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
