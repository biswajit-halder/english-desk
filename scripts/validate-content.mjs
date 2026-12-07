/**
 * Validates the chapter files.
 *
 * The chapters are written by several authors, so this checks that every one
 * of them follows the same rules: required front matter, a Quick recall
 * section, sane section counts, no duplicated slugs, and no numbering baked
 * into the section headings.
 *
 * Each subject folder under src/content is validated separately, and the
 * syllabus numbering is checked per subject.
 *
 * Run with: node scripts/validate-content.mjs
 */
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = join(root, "src", "content");

const REQUIRED = ["title", "topic", "topicSlug", "topicOrder", "order"];
const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/**
 * Expected chapter numbering per subject. The numeric prefix is the source of
 * truth for completeness; slugs are checked separately for duplication. Extra
 * chapters beyond the expected count are allowed, but every number from 01 to
 * the expected count must exist.
 */
const EXPECTED_COUNT = {
  "start-here": 6,
  grammar: 39,
  "error-detection": 2,
  "passage-drills": 4,
  practice: 6,
};

const problems = [];
const warnings = [];

if (!existsSync(contentRoot)) {
  throw new Error(`content directory not found: ${contentRoot}`);
}

const subjectDirs = readdirSync(contentRoot)
  .map((name) => ({ name, path: join(contentRoot, name) }))
  .filter((entry) => statSync(entry.path).isDirectory());

for (const subject of subjectDirs) {
  const expected = EXPECTED_COUNT[subject.name] ?? null;
  const files = readdirSync(subject.path)
    .filter((f) => f.endsWith(".md"))
    .sort();

  const seenSlugs = new Set();
  const seenTopics = new Map();
  const seenNumbers = new Set();

  for (const file of files) {
    const raw = readFileSync(join(subject.path, file), "utf8");
    const match = FRONT_MATTER.exec(raw);
    if (!match) {
      problems.push(`${subject.name}/${file}: missing front matter block`);
      continue;
    }

    const meta = {};
    for (const line of match[1].split(/\r?\n/)) {
      if (!line.trim()) continue;
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }

    for (const key of REQUIRED) {
      if (!meta[key]) problems.push(`${subject.name}/${file}: front matter missing "${key}"`);
    }
    if (meta.topicOrder !== undefined && !Number.isFinite(Number(meta.topicOrder))) {
      problems.push(`${subject.name}/${file}: topicOrder is not a number`);
    }
    if (meta.order !== undefined && !Number.isFinite(Number(meta.order))) {
      problems.push(`${subject.name}/${file}: order is not a number`);
    }

    const slug = file.replace(/\.md$/, "").replace(/^\d+-/, "");
    if (seenSlugs.has(slug)) problems.push(`${subject.name}/${file}: duplicate slug "${slug}"`);
    seenSlugs.add(slug);

    const numberPrefix = /^\d+-/.exec(file)?.[0].replace(/-$/, "");
    if (numberPrefix) {
      if (seenNumbers.has(numberPrefix)) {
        problems.push(`${subject.name}/${file}: duplicate chapter number ${numberPrefix}`);
      }
      seenNumbers.add(numberPrefix);
    } else {
      problems.push(
        `${subject.name}/${file}: filename must start with a chapter number, e.g. 23-the-governor.md`,
      );
    }

    const topicSlug = meta.topicSlug;
    if (topicSlug) {
      const existing = seenTopics.get(topicSlug);
      if (existing && existing.title !== meta.topic) {
        problems.push(
          `${subject.name}/${file}: topic "${topicSlug}" has conflicting titles`,
        );
      }
      seenTopics.set(topicSlug, { title: meta.topic, note: meta.topicNote });
    }

    const body = raw.slice(match[0].length);
    const headings = [...body.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());

    if (headings.length === 0) {
      problems.push(`${subject.name}/${file}: no "##" sections found`);
    }
    if (headings.length < 4) {
      warnings.push(`${subject.name}/${file}: only ${headings.length} sections`);
    }
    if (headings.length > 14) {
      warnings.push(`${subject.name}/${file}: ${headings.length} sections is more than expected`);
    }

    const recall = headings.filter((h) => h.toLowerCase() === "quick recall");
    if (recall.length !== 1) {
      problems.push(
        `${subject.name}/${file}: expected exactly one "## Quick recall" section, found ${recall.length}`,
      );
    }

    for (const heading of headings) {
      if (/^\d+[.)]\s/.test(heading)) {
        problems.push(
          `${subject.name}/${file}: section heading is numbered ("${heading}") — the page adds the number`,
        );
      }
    }

    // A table needs a separator row, otherwise it renders as plain paragraphs.
    const bodyLines = body.split(/\r?\n/);
    const hasTable = bodyLines.some((l) => /^\s*\|/.test(l));
    const hasSeparator = bodyLines.some(
      (l) => /^\s*\|[\s:|-]*-[\s:|-]*\|?\s*$/.test(l) && l.includes("-"),
    );
    if (hasTable && !hasSeparator) {
      problems.push(`${subject.name}/${file}: a table is missing its "|---|---|" separator row`);
    }

    if (body.trim().length < 1200) {
      warnings.push(`${subject.name}/${file}: body is only ${body.trim().length} characters`);
    }
  }

  console.log(
    `validate-content: ${subject.name} — ${files.length} chapter files, ${seenTopics.size} topics`,
  );

  if (expected) {
    const missingNumbers = [];
    for (let n = 1; n <= expected; n += 1) {
      const prefix = String(n).padStart(2, "0");
      if (!seenNumbers.has(prefix)) missingNumbers.push(prefix);
    }
    if (missingNumbers.length) {
      problems.push(
        `${subject.name}: missing ${missingNumbers.length} of ${expected} chapters: ${missingNumbers.join(", ")}`,
      );
    }
  }
}

if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  for (const w of warnings) console.log(`  ! ${w}`);
}
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  x ${p}`);
  process.exit(1);
}
console.log("\nall chapters look good");
