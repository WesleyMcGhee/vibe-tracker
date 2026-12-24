import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { ClientSettingsForm } from "@/components/client-settings-form";
import { Breadcrumbs } from "@/components/breadcrumbs";

export default async function ClientSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const client = await prisma.client.findUnique({ where: { id } });
  if (!client) notFound();

  return (
    <div className="p-4 sm:p-6 max-w-xl mx-auto space-y-6">
      <div>
        <Breadcrumbs
          trail={[
            { label: "Clients", href: "/clients" },
            { label: client.name, href: `/clients/${id}` },
          ]}
          current="Settings"
        />
        <h1 className="text-2xl font-bold">Client Settings</h1>
      </div>

      <ClientSettingsForm id={id} initialName={client.name} initialRate={client.rate} />
    </div>
  );
}
