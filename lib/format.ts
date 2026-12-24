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

/** The stored day as `YYYY-MM-DD`, for date inputs and file names. */
export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Today as `YYYY-MM-DD` where the user is. Call it in the browser: the server is in UTC. */
export function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
