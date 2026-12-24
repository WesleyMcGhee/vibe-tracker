export function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Parses `YYYY-MM-DD` as UTC midnight; rejects impossible days such as Feb 31
 * and years before 2000, which catch mistyped years such as 0026.
 */
export function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value)) return null;
  if (date.getUTCFullYear() < 2000) return null;
  return date;
}

/** Rejects blank and partly numeric text such as `12abc`, which `parseFloat` accepts. */
export function parseNumber(value: string) {
  const number = Number(value);
  return value === "" || !Number.isFinite(number) ? null : number;
}
