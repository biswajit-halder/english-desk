# English Desk · SSC CGL English Language

**Live site:** [https://english-desk-ssc.pages.dev](https://english-desk-ssc.pages.dev) (Cloudflare Pages project `english-desk-ssc`).

A Cloudflare Pages site with a Pages Function (`dist/_worker.js`) that serves a topic-wise, class-wise
English Language revision site for SSC CGL. The content follows Aman Sir's free English course
([the playlist](https://www.youtube.com/playlist?list=PLmjlFv2tz6m8gwcYdblPgESeR7vFiu4zX)): every
chapter is a plain markdown file rendered into a structured revision page with collapsible sections, a
jump-chip table of contents, search across every chapter, and revision tracking stored in Cloudflare KV
so it survives a cache or site-data clear.

Study features:

- **Spaced revision**: each tick starts a **1 / 3 / 7 / 14-day** cycle; "Revise today" on the home page
  lists what is due, and the chapter header shows the next review date.
- **Recall cards**: the chapter toolbar turns the Quick recall points into prompt/reveal cards for active
  recall.
- **Skim mode** (high-yield facts only), **focus mode** (hide the chrome) and a **mint / slate** theme
  toggle in the top bar; the first visit follows the OS preference, and the choice persists in localStorage.
- Press `/` to jump to search.
- A floating **scroll-to-top** button appears on every page once you scroll past 320 px; it hides itself in
  focus mode and while the recall cards are open.

## Study map

57 chapters across 5 subjects and 23 topics, built from the 49 concept and strategy classes of the
course. The chapterwise and miscellaneous practice lectures are folded into the **Exam traps** section of
the topic they belong to, and the **Practice** subject turns those drills into in-site question banks with
worked answers, so every rule has both a trap and a test.

### Practice videos

The course is half practice: for every topic the teacher teaches the rule and then drills it with a
chapterwise error-practice class. Those 21 practice classes are not written up here — they are **linked
from the topic they belong to**:

- each **topic page** ends with a **Practice videos** card listing the practice classes for that topic
  (for example *Pronoun practice — part 1/2/3*), each opening inside the course playlist;
- each **chapter page** carries a one-line **Practice:** strip with the same links;
- the card also links the teacher's own
  [free practice batch playlist](https://www.youtube.com/playlist?list=PLsMCL_P04son4HdwFAHVIQ8VjAv4BZ3BJ),
  which holds every chapterwise practice class in one place.

The mapping lives in `src/practice.ts` — one entry per topic slug, with the video id and its position in
the course playlist. Topics without a practice class (voice, narration, conditionals, para jumbles,
cloze test) show no card.

### Start Here — 6 chapters

| # | Chapter | Course class |
|---|---|---|
| 1 | English Exam Strategy | Class 01 — complete strategy for beginners |
| 2 | The Free Course Roadmap | Class 02 — free online course of English |
| 3 | Sentence, Subject and Predicate | Basics of English grammar 1 |
| 4 | Parts of Speech | Basics of English grammar 2 |
| 5 | Phrases and Clauses | Basics of English grammar 3 |
| 6 | Number, Gender and Case | Basics of English grammar 4 |

### Grammar — 39 chapters in 14 topics

1. **Pronouns** (7) — personal and reflexive; distributive and demonstrative; who vs whom, clauses and
   verbals; relative pronouns who/which/that; that vs what; the full rule set; exam traps
2. **Adjectives** (3) — kinds and formation; degrees of comparison; position and order
3. **Nouns** (2) — kinds and number; gender, case and possession
4. **Verbs** (3) — kinds and forms; finite and non-finite; gerunds, participles and infinitives
5. **Subject–Verb Agreement** (2) — core rules; tricky subjects
6. **Adverbs** (2) — formation and types; position and comparison
7. **Tenses** (2) — the twelve forms; usage and sequence of tenses
8. **Conjunctions** (2) — coordinating and subordinating; correlative and special
9. **Articles** (1) — a, an and the
10. **Prepositions** (2) — basic uses; fixed collocations
11. **Advanced Verbs** (2) — modals; phrasal verbs
12. **Conditionals** (1) — conditional sentences
13. **Voice** (2) — active and passive basics; passive in all tenses
14. **Narration** (8) — direct and indirect basics; pronoun and time changes; tense backshifting;
    questions and commands; exclamations and wishes; modals and special cases; reporting verbs; recap and
    traps

### Error Detection — 2 chapters

1. Grammar Error Patterns — the planted mistakes from the 31 miscellaneous practice lectures, grouped by
   the rule they break
2. Vocabulary and Redundancy Traps — doubled words, confusable pairs and the spellings that examiners use

### Passage Drills — 4 chapters

1. Para Jumbles — finding the first sentence; linking and elimination
2. Cloze Test — strategy and context; vocabulary and grammar cues

### Practice — 6 chapters

1. **Error Spotting** (3) — agreement and tense; articles and prepositions; pronouns and conjunctions
2. **Sentence Improvement** (1) — twelve rewrites with the reason each one wins
3. **Passage Practice** (1) — six collocation blanks and four para-jumble chains
4. **Mixed Practice** (1) — fifteen untagged questions modelled on the miscellaneous lectures

Every grammar and passage topic links straight to the drills that test it (`Try it:` on topic and chapter
pages). The chapters are question banks with answers and one-line explanations — this is the missing step
between reading a rule and ticking it as revised.

## Routes

| Route | Page |
|---|---|
| `/` | Home — subject tiles, stats, "continue revising" |
| `/<subject>` | Topic index (e.g. `/grammar`, `/narration` topics) |
| `/<subject>/<topic>` | Chapters in a topic |
| `/<subject>/<topic>/<chapter>` | A revision page |
| `/search?q=` | Full-text search across every chapter |
| `/api/progress` | `GET` revised chapter keys, `POST` toggles one |
| `/<other-subject>` | "Coming soon" placeholder for subjects not yet live |

## Structure

```
src/
  index.ts              router, search index, KV progress API
  pages.ts              HTML page shells and the client script
  render.ts             markdown -> HTML, collapsible sections
  styles.ts             the whole design system — mint and slate reading themes
  practice.ts           the course's practice classes, keyed by topic slug
  content.generated.ts  generated manifest — do not edit by hand
  content/<subject>/*.md one file per chapter
scripts/
  gen-content.mjs       scans every subject folder, writes content.generated.ts
  build-pages.mjs       bundles the site into dist/_worker.js for Pages
  bundle-test.mjs       single-file bundle for the smoke test
  validate-content.mjs  front matter, section and completeness checks
  audit-content.mjs    mechanical sweep — duplicated sections, unbalanced
                       quotes, repeated words, stray punctuation, placeholders
  verify-live.mjs       checks every route on the deployed Pages site
test/render.test.mjs    markdown renderer unit tests
test/smoke.mjs          route and rendering checks
```

## Working on it

```powershell
npm install
npm run dev        # local dev server
npm test           # generate, validate, audit and run the renderer and smoke tests
npm run typecheck  # tsc --noEmit
```

## Content quality

The chapter text is fact-checked, not just written. `npm test` runs three content
gates before the code gates:

1. **`npm run validate`** — front matter, one Quick recall per chapter, numbered
   filenames, table separators, body length.
2. **`npm run audit`** — a mechanical sweep for duplicated sections, unbalanced
   quotes, repeated words, doubled punctuation and leftover placeholders.
3. **`test/smoke.mjs`** — a block of assertions that pins the fact-checked rules
   (adjective order, the tense grid, narration backshifting, reported agreement)
   so a rewrite cannot silently undo a correction.

When a rule changes, update the assertion in the same commit.

## Adding a chapter

1. Create `src/content/grammar/<NN>-<slug>.md`.
2. Add the front matter block.
3. Run `npm run build` (or `npm run dev`) — the manifest regenerates automatically.

Front matter:

```markdown
---
title: The President
topic: The Union Government
topicSlug: the-union-government
topicOrder: 5
topicNote: Part V of the Constitution — the Union's organs, chapter by chapter.
order: 1
articles: Aman Sir English · Class 31
note: The constitutional head of the Union
---
```

Only `title`, `topic`, `topicSlug`, `topicOrder` and `order` are required. `topicNote` only needs to be
written once per topic — the first chapter that supplies one wins. The filename prefix is only for
ordering in the folder; the URL slug drops it.

### Body format

- Write every rule or fact as its own bullet point (`- `) — one point per rule keeps the pages
  skimmable. Avoid prose paragraphs.
- `##` headings become collapsible cards. Do not number them — the page adds a numbered badge
  automatically.
- `**bold**` marks the high-yield terms. This is what gets highlighted.
- Markdown tables need a `|---|---|` separator row.
- Two section titles get special treatment: `## Quick recall` and `## Exam traps`.
- Every chapter should end with a `## Quick recall` section.
- A class link uses the standard Markdown link syntax and only YouTube URLs are rendered as links:
  `[the class](https://www.youtube.com/watch?v=VIDEO_ID)`.

## Publishing

The site lives on **Cloudflare Pages** (project `english-desk-ssc`). The Pages project is connected to
`biswajit-halder/english-desk` with the build command `npm run build` and the output directory `dist`,
and the Pages config in `wrangler.toml` (`pages_build_output_dir`, `kv_namespaces`, `vars`) is applied
to the deployment, so the `PROGRESS` KV namespace is bound automatically.

### Automatic deploys (push → build → publish)

`.github/workflows/deploy.yml` runs on every push to `main`. It POSTs the Cloudflare **deploy hook**
stored in the repository secret `CLOUDFLARE_PAGES_DEPLOY_HOOK`; Cloudflare then clones `main`, runs
`npm run build` and publishes `dist/_worker.js` to
<https://english-desk-ssc.pages.dev>.

To rotate the hook (or point it at another branch):

```powershell
npx wrangler pages project list          # find the project
curl -X POST "https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/<hook-id>"
```

The hook id lives in the Cloudflare dashboard under **Workers & Pages → english-desk → Settings →
Builds & deployments → Deploy hooks**. The secret value in GitHub is the hook URL.

If this repository is later added to the **Cloudflare Pages** GitHub app, that build path works as
well — the app and the workflow would then publish the same output twice, which is harmless but
wasteful, so pick one.

### Manual deploy

```powershell
npm run build
npx wrangler pages deploy dist --project-name english-desk-ssc --branch main
```

Both paths publish the same output. After deploying, check every live route with
`node scripts/verify-live.mjs`.

To publish to a different account, set its account id and update the KV namespace id in
`wrangler.toml` first.

## Revision progress

Progress lives in a KV namespace bound as `PROGRESS`, keyed `rev:<device-id>`. The browser generates a
device id and stores it in `localStorage`, then sends it as the `x-device-id` header. Nothing about you
is stored server-side — only the list of chapter keys you have ticked for that device id.

Because the id is stored in the browser, clearing site data loses the link between the browser and the
stored progress. Copy the id from `localStorage['device-id']` to move it to another device.

## Related

- [GK Desk](https://gk-desk.pages.dev) — the SSC CGL General Knowledge revision site, same engine and
  the same study features.

## Conventions

- TypeScript with `src/`, bundled by esbuild into a Pages Function in `dist/`.
- Chapters live in markdown so they can be edited without touching code.
- Light and dark palettes are declared once each in `src/styles.ts` and injected into both selectors, so
  the two themes cannot drift apart.
