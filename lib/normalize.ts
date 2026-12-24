/** Ignores case, accents, periods and extra spaces. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f.]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
