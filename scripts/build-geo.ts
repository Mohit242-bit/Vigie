// Builds data/geo/cities.json + countries.json from GeoNames (CC BY 4.0). Run: npm run geo:build
import fs from "node:fs";
import path from "node:path";
import AdmZip from "adm-zip";

const KEEP = new Set(["IN", "FR", "US", "GB", "DE", "SG", "AE", "NL", "ES", "IT", "CA"]);
const BASE = "https://download.geonames.org/export/dump";
const out = (f: string) => path.join(process.cwd(), "data/geo", f);
const asciiOnly = (s: string) => /^[\x20-\x7e]+$/.test(s);

async function get(url: string): Promise<Buffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function main() {
  const zip = new AdmZip(await get(`${BASE}/cities15000.zip`));
  const citiesTxt = zip.readAsText("cities15000.txt");
  const admin1 = new Map<string, string>();
  for (const line of (await get(`${BASE}/admin1CodesASCII.txt`)).toString("utf8").split("\n")) {
    const [code, name] = line.split("\t");
    if (code && name) admin1.set(code, name);
  }
  const rows = citiesTxt.split("\n").filter(Boolean).map((l) => l.split("\t"));
  const cities = rows
    .filter((c) => KEEP.has(c[8]))
    .map((c) => {
      const alt = [...new Set(c[3].split(",").filter((a) => a && asciiOnly(a) && a !== c[1] && a !== c[2]))].slice(0, 8);
      return { n: c[1], a: c[2], alt, c: c[8], s: admin1.get(`${c[8]}.${c[10]}`) ?? "", la: Number(c[4]), lo: Number(c[5]), p: Number(c[14]) };
    })
    .sort((a, b) => b.p - a.p);
  fs.writeFileSync(out("cities.json"), JSON.stringify(cities));

  const countries: Record<string, string> = {};
  for (const line of (await get(`${BASE}/countryInfo.txt`)).toString("utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const cols = line.split("\t");
    if (cols[0] && cols[4]) countries[cols[4].toLowerCase()] = cols[0];
  }
  const aliases = JSON.parse(fs.readFileSync(out("aliases.json"), "utf8")).countries as Record<string, string>;
  Object.assign(countries, aliases);
  fs.writeFileSync(out("countries.json"), JSON.stringify(countries));
  console.log(`cities: ${cities.length}, countries: ${Object.keys(countries).length}`);
  const b = cities.find((c) => c.n === "Bengaluru");
  console.log("Bengaluru:", b);
}
main().catch((e) => { console.error(e); process.exit(1); });
