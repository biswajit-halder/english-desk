/**
 * A mechanical sweep over the chapter files.
 *
 * The grammar fact-check is done by reading; this script catches the
 * mechanical faults that a reader can miss across 57 files — duplicated
 * sections, unbalanced quotes, repeated words, stray punctuation and
 * leftover placeholder markers.
 *
 * Run with: node scripts/audit-content.mjs
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "content");

const files = [];
for (const dir of readdirSync(root)) {
  for (const file of readdirSync(join(root, dir))) {
    if (file.endsWith(".md")) files.push(join(root, dir, file));
  }
}

const problems = [];

for (const file of files) {
  const name = relative(root, file);
  const raw = readFileSync(file, "utf8");
  const body = raw.replace(/^---[\s\S]*?---/, "");

  // duplicated "## " sections inside one chapter
  const headings = [...body.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim().toLowerCase());
  const seen = new Set();
  for (const h of headings) {
    if (seen.has(h)) problems.push(`${name}: duplicate section "${h}"`);
    seen.add(h);
  }

  // unbalanced quotes and brackets in the prose
  const prose = body.replace(/`[^`]*`/g, "");
  const quotes = prose.split('"').length - 1;
  if (quotes % 2 !== 0) problems.push(`${name}: unbalanced double quotes`);
  for (const [open, close] of [
    ["(", ")"],
    ["[", "]"],
  ]) {
    const opened = prose.split(open).length - 1;
    const closed = prose.split(close).length - 1;
    if (opened !== closed) {
      problems.push(`${name}: unbalanced "${open}" (${opened} open, ${closed} close)`);
    }
  }
  const bold = prose.split("**").length - 1;
  if (bold % 2 !== 0) problems.push(`${name}: odd number of "**"`);

  // repeated words and doubled punctuation. "had had" is real English and is
  // used in the perfect-tense examples, so it is allowed.
  const ALLOWED_DOUBLES = new Set(["had had", "that that", "no no"]);
  for (const m of body.matchAll(/\b(\w+)\s+\1\b/gi)) {
    const pair = m[0].trim().toLowerCase();
    if (!ALLOWED_DOUBLES.has(pair)) problems.push(`${name}: repeated word "${pair}"`);
  }
  for (const m of body.matchAll(/,\s*,|\.\s*\.|;;|—\s*—/g)) {
    problems.push(`${name}: doubled punctuation "${m[0].trim()}"`);
  }

  // leftover placeholders
  for (const m of body.matchAll(/TODO|FIXME|TBD|XXX|Lorem/gi)) {
    problems.push(`${name}: placeholder marker "${m[0]}"`);
  }
}

console.log(`audit-content: ${files.length} chapter files scanned`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  x ${p}`);
  process.exit(1);
}
console.log("\nno mechanical problems found");
