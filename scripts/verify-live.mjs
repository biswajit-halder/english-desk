/**
 * Live verification of the deployed Pages site.
 *
 * Reads the generated content manifest to derive every expected route (per
 * subject), then requests each one against the live URL and checks the status,
 * the title and the presence of the chapter body markers.
 *
 * Run with: node scripts/verify-live.mjs [baseUrl]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "https://english-desk-ssc.pages.dev").replace(/\/$/, "");

const manifestSrc = readFileSync(join(root, "src", "content.generated.ts"), "utf8");

/** Pull the chapter records out of the generated manifest. */
const chapters = [];
const recordRe = /\{ \.\.\.(\{.*?\}), md: md\d+ \}/g;
let match;
while ((match = recordRe.exec(manifestSrc)) !== null) {
  try {
    chapters.push(JSON.parse(match[1]));
  } catch {
    /* skip malformed record */
  }
}

/** Derive the subjects and the distinct topic list per subject, ordered. */
const subjectSet = new Set(chapters.map((c) => c.subject || "grammar"));
const topicMap = new Map();
for (const c of chapters) {
  const key = `${c.subject}/${c.topicSlug}`;
  if (!topicMap.has(key)) {
    topicMap.set(key, {
      subject: c.subject,
      slug: c.topicSlug,
      title: c.topic,
      order: c.topicOrder,
    });
  }
}
const topics = [...topicMap.values()].sort(
  (a, b) => a.subject.localeCompare(b.subject) || a.order - b.order,
);

const results = [];
let failures = 0;

async function probe(path, expect, extra, init) {
  const url = BASE + path;
  try {
    const res = await fetch(url, { redirect: "follow", ...(init || {}) });
    const text = await res.text();
    const problems = [];
    if (res.status !== expect) problems.push(`status ${res.status} != ${expect}`);
    if (extra) {
      for (const [label, needle] of extra) {
        if (!text.includes(needle)) problems.push(`missing ${label}`);
      }
    }
    if (problems.length === 0) {
      results.push({ ok: true, path });
    } else {
      failures += 1;
      results.push({ ok: false, path, why: problems.join("; ") });
    }
  } catch (err) {
    failures += 1;
    results.push({ ok: false, path, why: `fetch failed: ${err.message}` });
  }
}

/** Probe that must find a string and must NOT find another one. */
async function probeAbsent(path, forbidden) {
  const url = BASE + path;
  try {
    const res = await fetch(url, { redirect: "follow" });
    const text = await res.text();
    if (text.includes(forbidden)) {
      failures += 1;
      results.push({ ok: false, path, why: `still contains ${forbidden}` });
    } else {
      results.push({ ok: true, path });
    }
  } catch (err) {
    failures += 1;
    results.push({ ok: false, path, why: `fetch failed: ${err.message}` });
  }
}

// --- static and structural routes -------------------------------------------

await probe("/", 200, [["title", "<title>English Desk"]]);
await probe("/", 200, [
  ["brand", "ENGLISH<b>DESK</b>"],
  ["brand mark", 'class="brand-mark">E<'],
  ["tag pill", "SSC CGL · ENGLISH"],
]);
await probeAbsent("/", "GK<b>DESK</b>");
await probe("/", 200, [
  ["mint/slate fonts", "Atkinson+Hyperlegible"],
  ["theme toggle", "Switch to slate theme"],
  ["scroll to top", 'id="to-top"'],
]);
await probeAbsent("/", "Charter,");
for (const subject of subjectSet) {
  await probe(`/${subject}`, 200, [["subject index", subject]]);
}
await probe("/robots.txt", 200, [["sitemap", "/sitemap.xml"]]);
await probe("/sitemap.xml", 200, [["urlset", "<urlset"]]);
await probe("/search?q=reflexive", 200, [["results", "<mark>"]]);
await probe("/search?q=zzzznotathing", 200, [["empty state", "No matches"]]);
await probe("/api/progress", 200, [["revised", "revised"]], { headers: { "x-device-id": "verify-live-device" } });
await probe("/grammar/pronouns", 200, [
  ["practice card", "Practice videos"],
  ["practice link", "watch?v=Y5s9vhZYJtc"],
  ["in-site drills", "Mixed error drills"],
]);
await probe("/practice", 200, [["practice subject", "Error Spotting"]]);
await probe("/practice/error-spotting/error-spotting-agreement-and-tense", 200, [
  ["worked answers", "<table>"],
  ["drill body", "list of items"],
]);
await probe("/grammar/pronouns/personal-and-reflexive-pronouns", 200, [
  ["practice link", "watch?v=Y5s9vhZYJtc"],
  ["scroll to top", 'id="to-top"'],
  ["hidden attribute wins over component display", "[hidden]{display:none!important}"],
]);
await probe("/grammar/voice", 200, [["no practice card", "voice"]]);

// --- every topic and chapter -------------------------------------------------

// one-chapter topics render the chapter directly at the topic URL
const chapterCount = new Map();
for (const c of chapters) {
  const key = `${c.subject}/${c.topicSlug}`;
  chapterCount.set(key, (chapterCount.get(key) || 0) + 1);
}

for (const topic of topics) {
  const key = `${topic.subject}/${topic.slug}`;
  if (chapterCount.get(key) === 1) {
    const only = chapters.find((c) => c.subject === topic.subject && c.topicSlug === topic.slug);
    await probe(`/${topic.subject}/${topic.slug}`, 200, [["chapter title", only.title]]);
  } else {
    await probe(`/${topic.subject}/${topic.slug}`, 200, [["topic title", topic.title]]);
  }
}

for (const c of chapters) {
  await probe(`/${c.subject}/${c.topicSlug}/${c.slug}`, 200, [
    ["chapter title", c.title],
    ["quick recall", "Quick recall"],
  ]);
}

// --- 404s --------------------------------------------------------------------

await probe("/grammar/not-a-topic", 404);
await probe("/history/not-a-topic", 404);
await probe("/grammar/pronouns/not-a-chapter", 404);
await probe("/definitely-not-here", 404);

// --- report ------------------------------------------------------------------

for (const r of results) {
  if (!r.ok) console.log(`FAIL  ${r.path}  ${r.why}`);
}
console.log(`\n${results.length - failures}/${results.length} live checks passed against ${BASE}`);
console.log(`subjects checked: ${subjectSet.size}, topics checked: ${topics.length}, chapters checked: ${chapters.length}`);

if (failures > 0) process.exit(1);
