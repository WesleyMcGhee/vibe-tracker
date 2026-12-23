import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function CompaniesLoading() {
  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6">
      <Skeleton className="h-8 w-64" />
      {[...Array(3)].map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-7 w-32 rounded-lg" />
          </CardHeader>
          <CardContent className="space-y-3">
            {[...Array(3)].map((_, j) => (
              <Skeleton key={j} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
