/**
 * Builds src/content.generated.ts from the markdown chapters in src/content/*.
 *
 * Each subject gets its own folder (start-here, grammar, ...). Each chapter is one
 * .md file with a small YAML-ish front matter block:
 *
 *   ---
 *   title: The Constituent Assembly
 *   topic: Making of the Constitution
 *   topicSlug: making-of-the-constitution
 *   topicOrder: 1
 *   order: 2
 *   articles: Preamble to Part I
 *   note: The body that wrote the Constitution
 *   ---
 *
 *   (markdown body follows)
 *
 * The generator turns that into a typed module so the Worker never has to
 * parse front matter at runtime. Filenames are prefixed with a sort number so
 * the file order in a folder is predictable; the slug drops the prefix.
 *
 * Run with: npm run gen
 */
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = join(root, "src", "content");
const outFile = join(root, "src", "content.generated.ts");

const SUBJECT_ORDER = ["start-here", "grammar", "error-detection", "passage-drills", "practice"];

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

function parseFrontMatter(text, file) {
  const match = FRONT_MATTER.exec(text);
  if (!match) {
    throw new Error(`${file}: missing front matter block`);
  }
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    meta[key] = value;
  }
  for (const required of ["title", "topic", "topicSlug", "topicOrder", "order"]) {
    if (meta[required] === undefined) {
      throw new Error(`${file}: front matter is missing "${required}"`);
    }
  }
  return { meta, body: text.slice(match[0].length).trim() };
}

function toNumber(value, file, field) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new Error(`${file}: "${field}" must be a number, got "${value}"`);
  }
  return n;
}

if (!existsSync(contentRoot)) {
  throw new Error(`content directory not found: ${contentRoot}`);
}

const subjectDirs = readdirSync(contentRoot)
  .map((name) => ({ name, path: join(contentRoot, name) }))
  .filter((entry) => statSync(entry.path).isDirectory() && entry.path !== "reference")
  .sort((a, b) => {
    const ai = SUBJECT_ORDER.indexOf(a.name);
    const bi = SUBJECT_ORDER.indexOf(b.name);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a.name.localeCompare(b.name);
  });

const chapters = [];
for (const subject of subjectDirs) {
  const files = readdirSync(subject.path)
    .filter((f) => f.endsWith(".md"))
    .sort();
  for (const file of files) {
    const raw = readFileSync(join(subject.path, file), "utf8");
    const { meta, body } = parseFrontMatter(raw, file);
    const slug = file.replace(/\.md$/, "").replace(/^\d+-/, "");
    chapters.push({
      subject: subject.name,
      slug,
      title: meta.title,
      topic: meta.topic,
      topicSlug: meta.topicSlug,
      topicOrder: toNumber(meta.topicOrder, file, "topicOrder"),
      topicNote: meta.topicNote ?? "",
      order: toNumber(meta.order, file, "order"),
      articles: meta.articles ?? "",
      note: meta.note ?? "",
      body,
      file,
    });
  }
}

// A topic description only needs to be written once; the first chapter that
// supplies one wins and the rest inherit it. Topics are per subject.
const topicNotes = new Map();
for (const chapter of chapters) {
  const key = `${chapter.subject}/${chapter.topicSlug}`;
  if (chapter.topicNote && !topicNotes.has(key)) {
    topicNotes.set(key, chapter.topicNote);
  }
}
for (const chapter of chapters) {
  chapter.topicNote = topicNotes.get(`${chapter.subject}/${chapter.topicSlug}`) ?? "";
}

const seen = new Set();
for (const chapter of chapters) {
  const key = `${chapter.subject}/${chapter.slug}`;
  if (seen.has(key)) {
    throw new Error(`duplicate slug: ${key}`);
  }
  seen.add(key);
}

const subjectIndex = (name) => {
  const i = SUBJECT_ORDER.indexOf(name);
  return i === -1 ? 99 : i;
};
chapters.sort(
  (a, b) =>
    subjectIndex(a.subject) - subjectIndex(b.subject) ||
    a.topicOrder - b.topicOrder ||
    a.order - b.order ||
    a.title.localeCompare(b.title),
);

const imports = chapters
  .map((c, i) => `import md${i} from "./content/${c.subject}/${c.file}";`)
  .join("\n");

const entries = chapters
  .map((c, i) => {
    const meta = {
      subject: c.subject,
      slug: c.slug,
      title: c.title,
      topic: c.topic,
      topicSlug: c.topicSlug,
      topicOrder: c.topicOrder,
      topicNote: c.topicNote,
      order: c.order,
      articles: c.articles,
      note: c.note,
    };
    const flat = JSON.stringify(meta);
    return `  { ...${flat}, md: md${i} },`;
  })
  .join("\n");

const output = `// AUTO-GENERATED by scripts/gen-content.mjs — do not edit by hand.
// Re-run \`npm run gen\` after adding or editing a chapter file.

${imports}

export interface ChapterMeta {
  subject: string;
  slug: string;
  title: string;
  topic: string;
  topicSlug: string;
  topicOrder: number;
  topicNote: string;
  order: number;
  articles: string;
  note: string;
}

export interface Chapter extends ChapterMeta {
  md: string;
}

export const CHAPTERS: Chapter[] = [
${entries}
];
`;

writeFileSync(outFile, output, "utf8");

const topics = new Set(chapters.map((c) => `${c.subject}/${c.topicSlug}`));
const subjects = new Set(chapters.map((c) => c.subject));
console.log(
  `gen-content: ${chapters.length} chapters across ${topics.size} topics in ${subjects.size} subjects -> ${outFile}`,
);
