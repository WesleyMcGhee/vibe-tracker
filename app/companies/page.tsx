import { prisma } from "@/lib/prisma";
import { formatDateRange } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CompanyDialog } from "@/components/company-dialog";
import { CompanyArchiveButton } from "@/components/company-archive-button";
import { LumberPayPeriodDialog } from "@/components/lumber-pay-period-dialog";
import { LumberPayPeriodStatusButton } from "@/components/lumber-pay-period-status-button";
import type { CompanyType } from "@/app/actions/companies";

// Render per request, so builds never query these tables.
export const dynamic = "force-dynamic";

interface Company {
  id: string;
  name: string;
  notes: string | null;
  archivedAt: Date | null;
}

function CompanyCard({ title, type, companies }: { title: string; type: CompanyType; companies: Company[] }) {
  return (
    <section aria-label={title}>
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">{title}</CardTitle>
          <CompanyDialog type={type} />
        </CardHeader>
        <CardContent className="p-0">
          {companies.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No companies yet.</div>
          ) : (
            <ul className="divide-y">
              {companies.map((company) => (
                <li key={company.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex items-center gap-2 font-medium text-sm">
                      <span className="truncate">{company.name}</span>
                      {company.archivedAt && <Badge variant="secondary">Archived</Badge>}
                    </p>
                    {company.notes && (
                      <p className="text-xs text-muted-foreground truncate">{company.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <CompanyDialog type={type} company={company} />
                    <CompanyArchiveButton id={company.id} archived={company.archivedAt !== null} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

export default async function CompaniesPage() {
  const [companies, periods] = await Promise.all([
    prisma.company.findMany({ orderBy: { name: "asc" } }),
    prisma.lumberPayPeriod.findMany({ orderBy: { startDate: "desc" } }),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Companies &amp; Pay Periods</h1>

      <CompanyCard
        title="Lumber Companies"
        type="lumber"
        companies={companies.filter((c) => c.type === "lumber")}
      />
      <CompanyCard
        title="Hauling Companies"
        type="hauling"
        companies={companies.filter((c) => c.type === "hauling")}
      />

      <section aria-label="Lumber Pay Periods">
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">Lumber Pay Periods</CardTitle>
            <LumberPayPeriodDialog />
          </CardHeader>
          <CardContent className="p-0">
            {periods.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">No pay periods yet.</div>
            ) : (
              <ul className="divide-y">
                {periods.map((period) => (
                  <li key={period.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="flex items-center gap-2 font-medium text-sm">
                        <span className="truncate">{period.label}</span>
                        {period.status === "closed" && <Badge variant="secondary">Closed</Badge>}
                      </p>
                      {period.label !== formatDateRange(period.startDate, period.endDate) && (
                        <p className="text-xs text-muted-foreground">
                          {formatDateRange(period.startDate, period.endDate)}
                        </p>
                      )}
                    </div>
                    <LumberPayPeriodStatusButton id={period.id} closed={period.status === "closed"} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
