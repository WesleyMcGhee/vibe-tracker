import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { ClientSettingsForm } from "@/components/client-settings-form";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export default async function ClientSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) notFound();

  return (
    <div className="p-4 sm:p-6 max-w-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
          <Link href="/clients" className="hover:text-foreground">Clients</Link>
          <ChevronRight className="h-3 w-3" />
          <Link href={`/clients/${id}`} className="hover:text-foreground">{client.name}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">Settings</span>
        </div>
        <h1 className="text-2xl font-bold">Client Settings</h1>
      </div>

      <ClientSettingsForm id={id} initialName={client.name} initialRate={client.rate} />
    </div>
  );
}
