import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function ClientSettingsLoading() {
  return (
    <div className="p-4 sm:p-6 max-w-xl mx-auto space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-52" />
        <Skeleton className="h-8 w-36" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-14" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-full" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-9 w-full" />
          </div>
          <Skeleton className="h-8 w-28 rounded-lg" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-24" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </CardContent>
      </Card>
    </div>
  );
}
