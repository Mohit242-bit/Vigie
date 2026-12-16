// Fails if anything that looks like an API key is in the working tree (outside git-ignored paths). Run before every push.
import fs from "node:fs";
import path from "node:path";

const PATTERNS: [string, RegExp][] = [
  ["Groq key", /gsk_[A-Za-z0-9]{20,}/], ["Google API key", /AIza[0-9A-Za-z_-]{30,}/], ["OpenRouter key", /sk-or-v1-[0-9a-f]{20,}/],
  ["OpenAI-style key", /sk-[A-Za-z0-9]{32,}/], ["GitHub token", /gh[pousr]_[A-Za-z0-9]{30,}/], ["Private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["Bearer token", /Bearer\s+[A-Za-z0-9._-]{30,}/],
];
const SKIP = new Set(["node_modules", ".next", ".git", ".cache", "coverage", "out"]);
const SKIP_FILES = new Set([".env.local", "package-lock.json", "cities.json"]);
const hits: string[] = [];
function walk(dir: string) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name) || SKIP_FILES.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (/\.(png|jpg|ico|woff2?|zip)$/.test(e.name) || fs.statSync(f).size > 3_000_000) continue;
    const text = fs.readFileSync(f, "utf8");
    for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${f}: looks like a ${name}`);
  }
}
walk(process.cwd());
if (fs.existsSync(".gitignore") && !/^\.env\*/m.test(fs.readFileSync(".gitignore", "utf8"))) hits.push(".gitignore does not ignore .env*");
if (hits.length) { console.error("SECRETS CHECK FAILED\n" + hits.join("\n")); process.exit(1); }
console.log("secrets check passed");
