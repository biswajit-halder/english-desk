/**
 * Smoke test for the Worker.
 *
 * Imports a single-file bundle of the Worker and exercises the routes
 * directly, with an in-memory stand-in for the KV binding. This catches
 * routing and rendering problems without needing a local dev server.
 *
 * Run with: npm test
 */
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = join(root, "test", ".bundle.mjs");

const module_ = await import(pathToFileURL(bundlePath).href);
const worker = module_.default;

/** Minimal in-memory KV that satisfies the binding the Worker uses. */
function makeKv() {
  const store = new Map();
  return {
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async get(key, type) {
      const raw = store.get(key);
      if (raw === undefined || raw === null) return null;
      return type === "json" ? JSON.parse(raw) : raw;
    },
    async put(key, value) {
      store.set(key, value);
    },
    store,
  };
}

const env = { PROGRESS: makeKv() };

let failures = 0;
const checks = [];

function check(name, condition, detail = "") {
  checks.push({ name, ok: !!condition, detail });
  if (!condition) failures += 1;
}

async function get(path, init) {
  const request = new Request(`https://example.test${path}`, init);
  const response = await worker.fetch(request, env);
  const text = await response.text();
  return { response, text };
}

const home = await get("/");
check("home returns 200", home.response.status === 200, String(home.response.status));
check("home has title", home.text.includes("<title>English Desk"));
check(
  "home lists subjects",
  home.text.includes("Start Here") && home.text.includes("Passage Drills") && home.text.includes("Practice"),
);
check("home has search form", home.text.includes('action="/search"'));
check(
  "home brands as English Desk",
  home.text.includes("ENGLISH<b>DESK</b>") && home.text.includes('class="brand-mark">E<'),
);
check("home has no GK Desk branding", !home.text.includes("GK<b>DESK</b>"));
check("home cross-links GK Desk", home.text.includes("gk-desk.pages.dev"));
check("home loads the mint/slate fonts", home.text.includes("Atkinson+Hyperlegible"));
check("home has the slate theme toggle", home.text.includes("Switch to slate theme"));
check("home has no old paper theme", !home.text.includes("Charter,"));
check("home has the scroll-to-top button", home.text.includes('id="to-top"') && home.text.includes("Scroll to top"));
check("scroll-to-top starts hidden from the tab order", home.text.includes('id="to-top"') && home.text.includes('aria-hidden="true" tabindex="-1"'));

const index = await get("/grammar");
check("subject index returns 200", index.response.status === 200);
check("subject index lists topics", index.text.includes("pronouns"));

const topic = await get("/grammar/pronouns");
check("topic returns 200", topic.response.status === 200);
check("topic lists chapters", topic.text.includes("Personal and Reflexive Pronouns"));
check("topic lists practice videos", topic.text.includes("Practice videos"));
check(
  "practice link points at the practice class",
  topic.text.includes("youtube.com/watch?v=Y5s9vhZYJtc"),
);
check(
  "topic links to in-site drills",
  topic.text.includes("Try it:") && topic.text.includes("Mixed error drills"),
);

const practiceIndex = await get("/practice");
check("practice subject returns 200", practiceIndex.response.status === 200);
check("practice subject lists topics", practiceIndex.text.includes("Error Spotting"));
const drillTopic = await get("/practice/error-spotting");
check("drill topic returns 200", drillTopic.response.status === 200);
check("drill topic lists chapters", drillTopic.text.includes("Agreement and Tense"));
const drill = await get("/practice/error-spotting/error-spotting-agreement-and-tense");
check("drill chapter returns 200", drill.response.status === 200);
check(
  "drill chapter has worked answers",
  drill.text.includes("<table>") && drill.text.includes("list of items"),
);

const topicWithoutPractice = await get("/grammar/voice");
check(
  "topic without practice shows no practice card",
  !topicWithoutPractice.text.includes("Practice videos"),
);

const errorTopic = await get("/error-detection/error-patterns");
check(
  "error patterns topic lists practice videos",
  errorTopic.text.includes("Practice videos") &&
    errorTopic.text.includes("youtube.com/watch?v=HrjaW8u3B1U"),
);

const chapter = await get("/grammar/pronouns/personal-and-reflexive-pronouns");
check("chapter returns 200", chapter.response.status === 200);
check("chapter renders sections", chapter.text.includes("replaces a noun"));
check("chapter has toc chips", chapter.text.includes('class="toc"'));
check("chapter has mark button", chapter.text.includes("data-rev-btn"));
check("chapter links to its class", chapter.text.includes("youtube.com/watch?v="));
check(
  "chapter links to the practice class",
  chapter.text.includes("watch?v=Y5s9vhZYJtc") && chapter.text.includes("Practice:"),
);
const chapterWithTable = await get("/grammar/tenses/the-twelve-tenses");
check("chapter renders tables", chapterWithTable.text.includes("<table>"));
check("chapter escapes html", !chapter.text.includes("<script>alert"));
check("front matter is stripped", !chapter.text.includes("topicSlug:") && !chapter.text.includes("topicOrder:"));
check("bold becomes strong", chapter.text.includes("<strong>"));
check("chapter page has the scroll-to-top button", chapter.text.includes('id="to-top"'));

// The "next review" chip starts empty and hidden. The UA rule for [hidden] is a
// user-agent style, so .chip's display:inline-flex used to beat it and leave a
// bare 22x8 pill under the breadcrumbs. The global [hidden] rule must stay.
check(
  "the hidden attribute overrides component display rules",
  chapter.text.includes("[hidden]{display:none!important}"),
);
check(
  "the empty next-review chip is marked hidden in the markup",
  /id="next-review"[^>]*hidden/.test(chapter.text),
);

// --- fact-checked grammar rules must not drift back --------------------------
// These lock in the corrections from the grammar content audit. If a rule is
// ever rewritten, update this block in the same commit.

const rulePages = {
  adjectives: "/grammar/adjectives/position-and-order-of-adjectives",
  tenses: "/grammar/tenses/the-twelve-tenses",
  sequence: "/grammar/tenses/tense-usage-and-sequence",
  narrationPronouns: "/grammar/narration/narration-pronouns-and-time",
  narrationTense: "/grammar/narration/narration-tense-backshifting",
  narrationRecap: "/grammar/narration/narration-recap-and-traps",
  agreement: "/grammar/subject-verb-agreement/subject-verb-agreement-tricky-subjects",
  narrationQuestions: "/grammar/narration/narration-questions-and-commands",
};
const ruleText = {};
for (const [key, path] of Object.entries(rulePages)) {
  ruleText[key] = (await get(path)).text;
}
// Strip the markup so the assertions can match the prose the reader sees.
const NAMED_ENTITIES = { quot: 34, amp: 38, apos: 39, lt: 60, gt: 62, nbsp: 32 };
const plain = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
      if (code[0] === "#") {
        const hex = code[1] === "x" || code[1] === "X";
        const n = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
        return Number.isFinite(n) ? String.fromCharCode(n) : match;
      }
      const point = NAMED_ENTITIES[code.toLowerCase()];
      return point === undefined ? match : String.fromCharCode(point);
    })
    .replace(/\s+/g, " ");

check(
  "adjective order is opinion-size-age-shape (OSASCOMP)",
  plain(ruleText.adjectives).includes("opinion → size → age → shape → colour") &&
    !plain(ruleText.adjectives).includes("size → physical quality → shape → age"),
);
check(
  "the twelve tenses are three tenses times four aspects",
  plain(ruleText.tenses).includes("Three tenses × four aspects") &&
    !plain(ruleText.tenses).includes("Four tenses × three aspects"),
);
check(
  "future perfect reports as 'would have done', not 'had done'",
  plain(ruleText.sequence).includes("would have finished") &&
    !plain(ruleText.sequence).includes("future perfect becomes the past perfect"),
);
check(
  "a third-person 'I' becomes 'he/she' only when another person's words are reported",
  plain(ruleText.narrationPronouns).includes("one speaker reports another person's words") &&
    plain(ruleText.narrationPronouns).includes('reports his own words, "I" stays "I"'),
);
check(
  "the past perfect does not shift",
  plain(ruleText.narrationTense).includes("The past perfect does not shift") &&
    !plain(ruleText.narrationTense).includes("Perfect tenses do not shift"),
);
check(
  "a permanent fact does not shift in reported speech",
  plain(ruleText.narrationRecap).includes("He said that he is a doctor") &&
    !plain(ruleText.narrationRecap).includes("He said that he was a doctor"),
);
check(
  "'a majority' on its own is singular",
  plain(ruleText.agreement).includes('"A majority" on its own is normally singular'),
);
check(
  "negative commands keep 'not' after 'to'",
  plain(ruleText.narrationQuestions).includes("not to go") &&
    !plain(ruleText.narrationQuestions).includes("not to be angry"),
);

const search = await get("/search?q=reflexive");
check("search returns 200", search.response.status === 200);
check("search finds reflexive", search.text.includes("Pronoun") || search.text.includes("pronoun"));
check("search highlights hits", search.text.includes("<mark>"));

const empty = await get("/search?q=zzzznotathing");
check("empty search shows empty state", empty.text.includes("No matches"));

const missing = await get("/grammar/nope");
check("unknown topic returns 404", missing.response.status === 404, String(missing.response.status));

const missing2 = await get("/grammar/pronouns/nope");
check("unknown chapter returns 404", missing2.response.status === 404);

const notFound = await get("/nope");
check("unknown path returns 404", notFound.response.status === 404);

// --- revision progress -----------------------------------------------------

const device = "test-device-0001";
const readBefore = await get("/api/progress", { headers: { "x-device-id": device } });
check("progress GET returns 200", readBefore.response.status === 200);
check("progress starts empty", JSON.parse(readBefore.text).revised.length === 0);

const badDevice = await get("/api/progress", { headers: { "x-device-id": "x" } });
check("progress rejects bad device id", badDevice.response.status === 400);

const write = await get("/api/progress", {
  method: "POST",
  headers: { "content-type": "application/json", "x-device-id": device },
  body: JSON.stringify({ key: "grammar/pronouns/personal-and-reflexive-pronouns", revised: true }),
});
check("progress POST returns 200", write.response.status === 200, write.text.slice(0, 120));
check("progress POST stores chapter", JSON.parse(write.text).revised.length === 1);
const stamped = JSON.parse(write.text);
const stampedKey = "grammar/pronouns/personal-and-reflexive-pronouns";
check("progress records a review date", typeof stamped.dates?.[stampedKey] === "number");
check("progress records review stage", stamped.stages?.[stampedKey] === 1);

const readAfter = await get("/api/progress", { headers: { "x-device-id": device } });
check("progress persists", JSON.parse(readAfter.text).revised.length === 1);
check("review date persists", typeof JSON.parse(readAfter.text).dates?.[stampedKey] === "number");

const badKey = await get("/api/progress", {
  method: "POST",
  headers: { "content-type": "application/json", "x-device-id": device },
  body: JSON.stringify({ key: "not/a/chapter", revised: true }),
});
check("progress rejects unknown chapter", badKey.response.status === 400);

// --- report ----------------------------------------------------------------

for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}${c.detail && !c.ok ? `  (${c.detail})` : ""}`);
}
console.log(`\n${checks.length - failures}/${checks.length} checks passed`);

if (failures > 0) process.exit(1);
