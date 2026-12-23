/** Dates are stored as UTC midnight, so they are formatted in UTC. */
export function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateRange(start: Date, end: Date) {
  return `${formatDate(start)} – ${formatDate(end)}`;
}
