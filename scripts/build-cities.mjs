// Usage: node scripts/build-cities.mjs <2025_Gaz_place_national.txt>
// Source (unzip first):
// https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_place_national.zip
import { readFileSync, writeFileSync } from "node:fs";
import { US_STATES } from "../lib/us-states.ts";

/** Places whose Census name isn't what people write. `null` drops a county with no city name. */
const OVERRIDES = {
  "CA|El Paso de Robles (Paso Robles) city": "Paso Robles",
  "CA|San Buenaventura (Ventura) city": "Ventura",
  "CT|Milford city (balance)": "Milford",
  "GA|Athens-Clarke County unified government (balance)": "Athens",
  "GA|Augusta-Richmond County consolidated government (balance)": "Augusta",
  "GA|Cusseta-Chattahoochee County unified government": "Cusseta",
  "GA|Echols County consolidated government": null,
  "GA|Georgetown-Quitman County unified government": "Georgetown",
  "GA|Macon-Bibb County": "Macon",
  "GA|Webster County unified government": null,
  "HI|Urban Honolulu CDP": "Honolulu",
  "ID|Boise City city": "Boise",
  "IN|Indianapolis city (balance)": "Indianapolis",
  "KS|Greeley County unified government (balance)": null,
  "KY|Lexington-Fayette urban county": "Lexington",
  "KY|Louisville/Jefferson County metro government (balance)": "Louisville",
  "MT|Anaconda-Deer Lodge County": "Anaconda",
  "MT|Butte-Silver Bow (balance)": "Butte",
  "TN|Hartsville/Trousdale County": "Hartsville",
  "TN|Lynchburg, Moore County metropolitan government": "Lynchburg",
  "TN|Nashville-Davidson metropolitan government (balance)": "Nashville",
};

const TYPE_WORD = / (city and borough|city|town|village|borough|CDP|municipality|corporation)$/;
/** Case matters: "Carson City" is a name, "Abbeville city" still has its type word. */
const LEFTOVER = / (city|town|village|borough|CDP|municipality|corporation|government|county)$|\(balance\)/;

const source = process.argv[2];
if (!source) throw new Error("Pass the path to the Gazetteer places file.");

const [header, ...rows] = readFileSync(source, "utf8").trim().split("\n").map((line) => line.split("|"));
const column = (name) => {
  const index = header.indexOf(name);
  if (index < 0) throw new Error(`The file has no ${name} column.`);
  return index;
};
const [stateAt, nameAt, lsadAt] = ["USPS", "NAME", "LSAD"].map(column);

const byState = new Map([...US_STATES].sort().map((state) => [state, new Set()]));
const unused = new Set(Object.keys(OVERRIDES));

for (const row of rows) {
  const names = byState.get(row[stateAt]);
  if (!names) continue;
  const key = `${row[stateAt]}|${row[nameAt]}`;
  let name;
  if (unused.delete(key)) name = OVERRIDES[key];
  // LSAD 00 has no type word, so "Carson City" keeps its "City".
  else {
    name = row[lsadAt] === "00" ? row[nameAt] : row[nameAt].replace(TYPE_WORD, "");
    // A bracket holds an old or alternate name: "Bath (Berkeley Springs)".
    name = name.replace(/ \([^)]*\)/g, "");
  }
  if (name === null) continue;
  if (LEFTOVER.test(name)) throw new Error(`Type word left in "${name}" (${key}, LSAD ${row[lsadAt]}).`);
  if (/[()]/.test(name)) throw new Error(`Bracket left in "${name}" (${key}).`);
  names.add(name);
}

if (unused.size) throw new Error(`Overrides that match no place: ${[...unused].join(", ")}`);

const cities = {};
for (const [state, names] of byState) {
  if (!names.size) throw new Error(`No cities for ${state}.`);
  cities[state] = [...names].sort((a, b) => a.localeCompare(b, "en"));
}
writeFileSync(new URL("../lib/data/cities.json", import.meta.url), `${JSON.stringify(cities)}\n`);
process.stdout.write(`Wrote ${Object.values(cities).flat().length} cities.\n`);
