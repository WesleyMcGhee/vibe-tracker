import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { NewPayPeriodForm } from "@/components/new-pay-period-form";

export default async function NewPayPeriodPage({ params }: { params: Promise<{ id: string }> }) {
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
          current="New Pay Period"
        />
        <h1 className="text-2xl font-bold">New Pay Period</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pay Period Details</CardTitle>
        </CardHeader>
        <CardContent>
          <NewPayPeriodForm clientId={id} />
        </CardContent>
      </Card>
    </div>
  );
}
