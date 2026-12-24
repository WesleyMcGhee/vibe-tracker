import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import {
  hasLoadFilters,
  LOAD_STATUS_LABELS,
  loadTotals,
  type LoadSearchParams,
  loadWhere,
  matchesSearch,
  parseLoadFilters,
  parseLoadStatus,
} from "@/lib/loads";
import { formatCents } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DeleteLoadButton } from "@/components/delete-load-button";
import { LoadFilterBar } from "@/components/load-filters";
import { type CompanyOption, LoadDialog, type PayPeriodOption } from "@/components/load-dialog";

// Render per request, so builds never query these tables.
export const dynamic = "force-dynamic";

function TotalCard({ title, cents, detail }: { title: string; cents: number; detail?: string }) {
  return (
    <section aria-label={title}>
      <Card className="h-full">
        <CardContent className="py-4 px-5">
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="text-xl font-semibold mt-1">{formatCents(cents)}</p>
          {detail && <p className="text-xs text-muted-foreground mt-1">{detail}</p>}
        </CardContent>
      </Card>
    </section>
  );
}

export default async function LoadsPage({ searchParams }: { searchParams: Promise<LoadSearchParams> }) {
  const filters = parseLoadFilters(await searchParams);
  const [candidates, loadCount, companies, periods] = await Promise.all([
    prisma.lumberLoad.findMany({
      where: loadWhere(filters),
      include: { lumberCompany: true, haulingCompany: true, lumberPayPeriod: true },
      orderBy: [{ shipDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.lumberLoad.count(),
    prisma.company.findMany({ orderBy: { name: "asc" } }),
    prisma.lumberPayPeriod.findMany({ orderBy: { startDate: "desc" } }),
  ]);

  const loads = candidates.filter((load) => matchesSearch(load, filters.q));
  const totals = loadTotals(loads);
  const options = (type: string): CompanyOption[] =>
    companies
      .filter((c) => c.type === type)
      .map((c) => ({ id: c.id, name: c.name, archived: c.archivedAt !== null }));
  const pickers = {
    lumberCompanies: options("lumber"),
    haulingCompanies: options("hauling"),
    payPeriods: periods.map(
      (p): PayPeriodOption => ({ id: p.id, label: p.label, closed: p.status === "closed" })
    ),
  };

  const rows = loads.map((load) => {
    const status = parseLoadStatus(load.status);
    const canceled = status === "canceled";
    return {
      id: load.id,
      reference: load.loadReference,
      lumberCompany: load.lumberCompany.name,
      haulingCompany: load.haulingCompany?.name ?? "—",
      route: `${load.originCity}, ${load.originState} → ${load.destinationCity}, ${load.destinationState}`,
      date: formatDate(load.shipDate),
      pay: formatCents(load.payCents),
      payClass: canceled ? "font-normal line-through text-muted-foreground" : "font-semibold",
      payLabel: load.lumberPayPeriod?.label ?? "Variable",
      status: status ? LOAD_STATUS_LABELS[status] : load.status,
      actions: (
        <div className="flex items-center justify-end gap-1">
          <LoadDialog
            {...pickers}
            load={{
              id: load.id,
              lumberCompanyId: load.lumberCompanyId,
              haulingCompanyId: load.haulingCompanyId,
              loadReference: load.loadReference,
              originCity: load.originCity,
              originState: load.originState,
              destinationCity: load.destinationCity,
              destinationState: load.destinationState,
              shipDate: load.shipDate.toISOString().slice(0, 10),
              status: load.status,
              payCents: load.payCents,
              lumberPayPeriodId: load.lumberPayPeriodId,
              notes: load.notes,
            }}
          />
          <DeleteLoadButton id={load.id} loadReference={load.loadReference} />
        </div>
      ),
    };
  });

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold">Lumber Loads</h1>
        <LoadDialog {...pickers} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <TotalCard title="Pay Period Total" cents={totals.periodCents} />
        <TotalCard title="Variable Pay Total" cents={totals.variableCents} />
        <TotalCard
          title="Combined Total"
          cents={totals.combinedCents}
          detail={`${totals.count} ${totals.count === 1 ? "load" : "loads"}`}
        />
      </div>

      {loadCount > 0 && <LoadFilterBar filters={filters} {...pickers} />}

      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {loadCount > 0 && hasLoadFilters(filters)
                ? "No loads match these filters."
                : "No loads yet. Add your first load above."}
            </div>
          ) : (
            <>
              <ul className="xl:hidden divide-y">
                {rows.map((row) => (
                  <li key={row.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium text-sm">{row.reference}</p>
                        <p className="text-xs">{row.route}</p>
                        <p className="text-xs text-muted-foreground">
                          {row.date} · {row.lumberCompany} · {row.haulingCompany}
                        </p>
                      </div>
                      <span className={`text-sm shrink-0 ${row.payClass}`}>{row.pay}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="secondary">{row.payLabel}</Badge>
                        <Badge variant="outline">{row.status}</Badge>
                      </div>
                      {row.actions}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden xl:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">Lumber Company</th>
                      <th className="px-4 py-2.5 font-medium">Load</th>
                      <th className="px-4 py-2.5 font-medium">Route</th>
                      <th className="px-4 py-2.5 font-medium">Hauling Company</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium text-right">Pay</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-2 py-2.5">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className="border-b last:border-0 even:bg-muted/20">
                        <td className="px-4 py-3">{row.lumberCompany}</td>
                        <td className="px-4 py-3">{row.reference}</td>
                        <td className="px-4 py-3">{row.route}</td>
                        <td className="px-4 py-3">{row.haulingCompany}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{row.date}</td>
                        <td className="px-4 py-3 text-right space-y-1">
                          <p className={row.payClass}>{row.pay}</p>
                          <Badge variant="secondary">{row.payLabel}</Badge>
                        </td>
                        <td className="px-4 py-3">{row.status}</td>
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
    </div>
  );
}
