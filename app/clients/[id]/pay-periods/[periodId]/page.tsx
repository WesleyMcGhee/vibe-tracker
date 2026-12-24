import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DeleteButton } from "@/components/delete-button";
import { EntryDialog } from "@/components/entry-dialog";
import { ExportPdfButton } from "@/components/export-pdf-button";
import { PayPeriodActions } from "@/components/pay-period-actions";
import { deleteEntry } from "@/app/actions/entries";
import { formatDate, formatDateRange } from "@/lib/format";
import { entryTotal, periodTotals, riderTotal } from "@/lib/invoice";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export default async function PayPeriodPage({
  params,
}: {
  params: Promise<{ id: string; periodId: string }>;
}) {
  const { id, periodId } = await params;

  const [period, settings] = await Promise.all([
    prisma.payPeriod.findUnique({
      where: { id: periodId },
      include: {
        client: true,
        entries: { orderBy: { date: "asc" } },
      },
    }),
    getSettings(),
  ]);

  if (!period || period.clientId !== id) notFound();

  const rate = period.client.rate;
  const range = formatDateRange(period.startDate, period.endDate);
  const totals = periodTotals(period.entries, rate);
  const rows = period.entries.map((entry) => ({
    id: entry.id,
    date: formatDate(entry.date),
    shift: entry.shift,
    riders: entry.riders,
    riderTotal: formatMoney(riderTotal(entry, rate)),
    extras: entry.extras > 0 ? formatMoney(entry.extras) : null,
    notes: entry.notes,
    total: formatMoney(entryTotal(entry, rate)),
    actions: (
      <div className="flex items-center justify-end gap-1">
        <EntryDialog payPeriodId={periodId} clientId={id} entry={entry} />
        <DeleteButton
          name={`entry for ${formatDate(entry.date)}`}
          description="This cannot be undone."
          action={deleteEntry.bind(null, entry.id, periodId, id)}
        />
      </div>
    ),
  }));

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Breadcrumbs
            trail={[
              { label: "Clients", href: "/clients" },
              { label: period.client.name, href: `/clients/${id}` },
            ]}
            current={range}
          />
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{range}</h1>
            <Badge variant={period.status === "active" ? "default" : "secondary"}>
              {period.status}
            </Badge>
          </div>
          <p className="text-muted-foreground text-sm mt-0.5">
            {period.client.name} · {formatMoney(rate)}/rider
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <ExportPdfButton
            clientName={period.client.name}
            rate={rate}
            startDate={period.startDate}
            endDate={period.endDate}
            entries={period.entries}
            settings={settings}
          />
          <EntryDialog payPeriodId={periodId} clientId={id} />
          <PayPeriodActions id={periodId} clientId={id} status={period.status} />
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Entries</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {period.entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No entries yet. Add your first entry above.
            </div>
          ) : (
            <>
              <div className="sm:hidden divide-y">
                {rows.map((row) => (
                  <div key={row.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{row.date}</p>
                        <Badge variant="outline" className="text-xs">{row.shift}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {row.riders} rider{row.riders !== 1 ? "s" : ""} · {row.riderTotal}
                        {row.extras && ` · +${row.extras} extras`}
                      </p>
                      {row.notes && <p className="text-xs text-muted-foreground truncate">{row.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold text-sm">{row.total}</span>
                      {row.actions}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Date</th>
                      <th className="text-center px-4 py-2.5 font-medium text-muted-foreground">Shift</th>
                      <th className="text-center px-4 py-2.5 font-medium text-muted-foreground">Riders</th>
                      <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Rider Total</th>
                      <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Extras</th>
                      <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Notes</th>
                      <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Total</th>
                      <th className="px-2 py-2.5">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className="border-b last:border-0 even:bg-muted/20">
                        <td className="px-4 py-3">{row.date}</td>
                        <td className="px-4 py-3 text-center">
                          <Badge variant="outline" className="text-xs">{row.shift}</Badge>
                        </td>
                        <td className="px-4 py-3 text-center font-medium">{row.riders}</td>
                        <td className="px-4 py-3 text-right">{row.riderTotal}</td>
                        <td className="px-4 py-3 text-right">{row.extras ?? "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground max-w-[180px] truncate">
                          {row.notes || "—"}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{row.total}</td>
                        <td className="px-2 py-3">{row.actions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {period.entries.length > 0 && (
        <div className="flex justify-end">
          <Card className="w-full sm:w-64">
            <CardContent className="py-4 px-5 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Rider charges</span>
                <span>{formatMoney(totals.riders)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Extras</span>
                <span>{formatMoney(totals.extras)}</span>
              </div>
              <div className="border-t pt-1.5 flex justify-between font-semibold">
                <span>Total Due</span>
                <span>{formatMoney(totals.total)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
