import cities from "@/lib/data/cities.json";

export interface CityMatch {
  city: string;
  state: string;
}

/** Ignores case, accents, periods and extra spaces. */
function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f.]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const index = Object.entries(cities).flatMap(([state, names]) =>
  names.map((city) => ({ city, state, key: normalize(city) }))
);

/** 0 is the whole name, 1 the start of it, 2 the start of a later word. */
function rank(key: string, query: string) {
  if (key === query) return 0;
  if (key.startsWith(query)) return 1;
  return key.includes(` ${query}`) || key.includes(`-${query}`) ? 2 : null;
}

function match(name: string, statePrefix: string, limit: number): CityMatch[] {
  if (name.length < 2) return [];
  return index
    .flatMap((entry) => {
      const tier = entry.state.toLowerCase().startsWith(statePrefix) ? rank(entry.key, name) : null;
      return tier === null ? [] : [{ ...entry, tier }];
    })
    .sort((a, b) => a.tier - b.tier || a.key.localeCompare(b.key) || a.state.localeCompare(b.state))
    .slice(0, limit)
    .map(({ city, state }) => ({ city, state }));
}

export function searchCities(query: string, limit = 20): CityMatch[] {
  const text = normalize(query);
  const comma = text.indexOf(",");
  if (comma >= 0) {
    return match(text.slice(0, comma).trim(), text.slice(comma + 1).trim(), limit);
  }
  // "neosho mo" narrows by state. "fond du la" finds nothing that way, so it stays a name.
  const spaced = /^(.+) ([a-z]{2})$/.exec(text);
  const narrowed = spaced ? match(spaced[1], spaced[2], limit) : [];
  return narrowed.length ? narrowed : match(text, "", limit);
}
