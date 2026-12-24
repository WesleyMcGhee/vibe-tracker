import { Fragment } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface BreadcrumbsProps {
  trail: { label: string; href: string }[];
  current: string;
}

export function Breadcrumbs({ trail, current }: BreadcrumbsProps) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
      {trail.map(({ label, href }) => (
        <Fragment key={href}>
          <Link href={href} className="hover:text-foreground">{label}</Link>
          <ChevronRight className="h-3 w-3" />
        </Fragment>
      ))}
      <span className="text-foreground">{current}</span>
    </div>
  );
}
