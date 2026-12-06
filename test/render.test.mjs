/**
 * Unit tests for the markdown renderer.
 *
 * Bundles src/render.ts on its own and exercises the parsing rules that the
 * chapter files depend on â€” in particular list nesting, where a bullet that
 * follows an ordered item used to be silently dropped.
 *
 * Run with: node test/render.test.mjs
 */
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const esbuild = require("esbuild");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outfile = join(root, "test", ".render.bundle.mjs");

await esbuild.build({
  entryPoints: [join(root, "src", "render.ts")],
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  outfile,
  logLevel: "warning",
});

const { parseChapter, stripFrontMatter, toPlainText } = await import(
  pathToFileURL(outfile).href
);

let failures = 0;
const checks = [];

function check(name, condition, detail = "") {
  checks.push({ name, ok: !!condition, detail });
  if (!condition) failures += 1;
}

const countOf = (html, needle) => html.split(needle).length - 1;

// --- front matter ----------------------------------------------------------

const withFrontMatter = `---
title: Test
topic: T
---
Body text.
`;
check("front matter is stripped", stripFrontMatter(withFrontMatter) === "Body text.");
check(
  "front matter does not survive into sections",
  parseChapter(withFrontMatter).sections.length === 0,
);

// --- section splitting -----------------------------------------------------

const chapter = parseChapter(`---
title: T
---

Lead paragraph.

## First section

- one
- two

## Quick recall

- recall point

## Exam traps

- trap point
`);

check("lead is separated from sections", chapter.lead.includes("Lead paragraph."));
check("sections are split", chapter.sections.length === 3, String(chapter.sections.length));
check("section titles are read", chapter.sections[0]?.title === "First section");
check("quick recall is flagged", chapter.sections[1]?.kind === "recall");
check("exam traps are flagged", chapter.sections[2]?.kind === "trap");
check("section hues are assigned", chapter.sections.every((s) => typeof s.hue === "number"));

// --- lists -----------------------------------------------------------------

const mixed = parseChapter(`## Mixed lists

1. ordered one
2. ordered two
- bullet one
- bullet two
`);
const mixedHtml = mixed.sections[0]?.html ?? "";
check("ordered items are kept", countOf(mixedHtml, "<li>") === 4, mixedHtml);
check("ordered list is emitted", mixedHtml.includes("<ol>"));
check("bullet list after an ordered list is emitted", mixedHtml.includes("<ul>"));
check(
  "the bullet after the ordered list is not dropped",
  mixedHtml.includes("bullet one") && mixedHtml.includes("bullet two"),
);

const nested = parseChapter(`## Nested lists

- parent
  - child one
  - child two
    - grandchild
- second parent
`);
const nestedHtml = nested.sections[0]?.html ?? "";
check("nested items are kept", countOf(nestedHtml, "<li>") === 5, nestedHtml);
check("child is nested inside the parent", nestedHtml.includes("<ul><li>child one"));
check("grandchild is nested one level deeper", nestedHtml.includes("<ul><li>grandchild"));

const nestedOrdered = parseChapter(`## Nested ordered

1. first
   1. sub first
   2. sub second
2. second
`);
const nestedOrderedHtml = nestedOrdered.sections[0]?.html ?? "";
check(
  "ordered items with nested ordered items are kept",
  countOf(nestedOrderedHtml, "<li>") === 4,
  nestedOrderedHtml,
);

// --- inline formatting -----------------------------------------------------

const inline = parseChapter(`## Inline

Text with **bold** and *italic* and \`code\` and ==marked==.
`);
const inlineHtml = inline.sections[0]?.html ?? "";
check("bold becomes strong", inlineHtml.includes("<strong>bold</strong>"));
check("italic becomes em", inlineHtml.includes("<em>italic</em>"));
check("code becomes a code element", inlineHtml.includes("<code>code</code>"));
check("double equals becomes a highlight", inlineHtml.includes('class="hl"'));

const links = parseChapter(`## Links

Watch [the class](https://www.youtube.com/watch?v=SWXg-IAv_kg).
Or [the short link](https://youtu.be/SWXg-IAv_kg).
An [outside link](https://example.com) must stay plain text.
`);
const linksHtml = links.sections[0]?.html ?? "";
check(
  "youtube links become anchors",
  linksHtml.includes('<a href="https://www.youtube.com/watch?v=SWXg-IAv_kg"'),
);
check(
  "short youtube links become anchors",
  linksHtml.includes('<a href="https://youtu.be/SWXg-IAv_kg"'),
);
check("non-youtube links are not anchored", !linksHtml.includes('<a href="https://example.com"'));

const escaped = parseChapter(`## Escaping

A <script>alert(1)</script> and "quotes".
`);
const escapedHtml = escaped.sections[0]?.html ?? "";
check("html is escaped", !escapedHtml.includes("<script>"));
check("quotes are escaped", escapedHtml.includes(String.fromCharCode(38) + "quot;"));

// --- tables ----------------------------------------------------------------

const table = parseChapter(`## Table

| Committee | Year |
|---|---|
| Balwant Rai Mehta | 1957 |
| Ashok Mehta | 1977 |
`);
const tableHtml = table.sections[0]?.html ?? "";
check("table renders", tableHtml.includes("<table>"));
check("table has a header", tableHtml.includes("<thead>"));
check("table has rows", countOf(tableHtml, "<tr>") === 3, tableHtml);
check("table cells are styled", tableHtml.includes('class="tablewrap"'));

// --- plain text ------------------------------------------------------------

check(
  "plain text strips markdown",
  toPlainText("## Heading\n\n- **bold** item\n") === "Heading bold item",
  toPlainText("## Heading\n\n- **bold** item\n"),
);

// --- report ----------------------------------------------------------------

for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}${c.ok || !c.detail ? "" : `  (${c.detail})`}`);
}
console.log(`\n${checks.length - failures}/${checks.length} checks passed`);

if (failures > 0) process.exit(1);
