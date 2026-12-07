/**
 * English Desk · SSC CGL English Language — Cloudflare Worker.
 *
 * Routes
 *   GET  /                                 home
 *   GET  /<subject>                        subject index (topics)
 *   GET  /<subject>/:topic                 chapters in a topic
 *   GET  /<subject>/:topic/:chapter        a revision page
 *   GET  /search?q=                        full-text search
 *   GET  /api/progress                     revised chapter keys for a device
 *   POST /api/progress                     toggle one chapter
 *   GET  /<other-subject>                  "coming soon" placeholder
 */
import { CHAPTERS } from "./content.generated";
import { parseChapter, stripFrontMatter, toPlainText } from "./render";
import {
  chapterPage,
  esc,
  homePage,
  layout,
  notFoundPage,
  searchPage,
  subjectIndexPage,
  topicPage,
  type ChapterListItem,
  type Subject,
} from "./pages";

interface Env {
  PROGRESS?: KVNamespace;
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

const SUBJECTS: Subject[] = [
  {
    slug: "start-here",
    title: "Start Here",
    subtitle: "Strategy and grammar foundations",
    icon: "🧭",
    accent: "#2f6b6b",
    ready: true,
  },
  {
    slug: "grammar",
    title: "Grammar",
    subtitle: "Parts of speech, tenses, voice and narration",
    icon: "📐",
    accent: "#b4462c",
    ready: true,
  },
  {
    slug: "error-detection",
    title: "Error Detection",
    subtitle: "Spot and fix the mistakes examiners plant",
    icon: "✍️",
    accent: "#a3384f",
    ready: true,
  },
  {
    slug: "passage-drills",
    title: "Passage Drills",
    subtitle: "Para jumbles and cloze tests",
    icon: "🧩",
    accent: "#6a4a8c",
    ready: true,
  },
  {
    slug: "practice",
    title: "Practice",
    subtitle: "Error spotting and sentence improvement drills with answers",
    icon: "🎯",
    accent: "#8a5a1f",
    ready: true,
  },
];

// ---------------------------------------------------------------------------
// Derived structures
// ---------------------------------------------------------------------------

interface Topic {
  subject: string;
  title: string;
  slug: string;
  order: number;
  note: string;
  chapters: typeof CHAPTERS;
}

const TOPICS: Topic[] = [];
for (const chapter of CHAPTERS) {
  let topic = TOPICS.find(
    (t) => t.subject === chapter.subject && t.slug === chapter.topicSlug,
  );
  if (!topic) {
    topic = {
      subject: chapter.subject,
      title: chapter.topic,
      slug: chapter.topicSlug,
      order: chapter.topicOrder,
      note: chapter.topicNote,
      chapters: [],
    };
    TOPICS.push(topic);
  }
  topic.chapters.push(chapter);
}
const subjectOrder = (slug: string) => {
  const i = SUBJECTS.findIndex((s) => s.slug === slug);
  return i === -1 ? 99 : i;
};
TOPICS.sort(
  (a, b) => subjectOrder(a.subject) - subjectOrder(b.subject) || a.order - b.order,
);

const CHAPTER_KEYS = new Set(
  CHAPTERS.map((c) => `${c.subject}/${c.topicSlug}/${c.slug}`),
);

const chapterKey = (c: (typeof CHAPTERS)[number]) =>
  `${c.subject}/${c.topicSlug}/${c.slug}`;
const chapterHref = (c: (typeof CHAPTERS)[number]) =>
  `/${c.subject}/${c.topicSlug}/${c.slug}`;

const SECTION_COUNT = CHAPTERS.reduce(
  (total, chapter) => total + splitSections(chapter.md).length,
  0,
);

function findChapter(subjectSlug: string, topicSlug: string, chapterSlug: string) {
  const topic = TOPICS.find(
    (t) => t.subject === subjectSlug && t.slug === topicSlug,
  );
  if (!topic) return null;
  const chapter = topic.chapters.find((c) => c.slug === chapterSlug);
  if (!chapter) return null;
  return { topic, chapter };
}

// ---------------------------------------------------------------------------
// Search index
// ---------------------------------------------------------------------------

interface IndexEntry {
  href: string;
  title: string;
  topic: string;
  section: string;
  text: string;
  key: string;
}

function splitSections(markdown: string): { title: string; text: string }[] {
  return stripFrontMatter(markdown)
    .split(/^##\s+/m)
    .slice(1)
    .map((part) => {
      const newline = part.indexOf("\n");
      const title = (newline === -1 ? part : part.slice(0, newline)).trim();
      const body = newline === -1 ? "" : part.slice(newline + 1);
      return { title, text: toPlainText(body) };
    });
}

const INDEX: IndexEntry[] = CHAPTERS.flatMap((chapter) => {
  const key = chapterKey(chapter);
  const href = chapterHref(chapter);
  const sections = splitSections(chapter.md);
  const entries = sections.map((section, position) => ({
    href: position === 0 ? href : `${href}#s${position - 1}`,
    title: chapter.title,
    topic: `${SUBJECTS.find((s) => s.slug === chapter.subject)?.title ?? chapter.subject} · ${chapter.topic}`,
    section: section.title,
    text: section.text,
    key,
  }));
  return entries;
});

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlight(text: string, terms: string[]): string {
  let out = esc(text);
  for (const term of terms) {
    if (term.length < 2) continue;
    const safe = escapeRegExp(esc(term));
    out = out.replace(new RegExp(`(${safe})`, "gi"), "<mark>$1</mark>");
  }
  return out;
}

function runSearch(query: string) {
  const trimmed = query.trim();
  const terms = trimmed.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return { total: 0, results: [] };

  const needle = trimmed.toLowerCase();
  const scored: { entry: IndexEntry; score: number }[] = [];

  for (const entry of INDEX) {
    const haystack = `${entry.title} ${entry.topic} ${entry.section} ${entry.text}`.toLowerCase();
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      if (haystack.includes(term)) {
        matched += 1;
        score += 1;
      }
    }
    if (!matched) continue;
    if (haystack.includes(needle)) score += 3;
    if (entry.title.toLowerCase().includes(needle)) score += 4;
    if (entry.section.toLowerCase().includes(needle)) score += 3;
    if (matched === terms.length) score += 2;
    scored.push({ entry, score });
  }

  scored.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));

  const results = scored.slice(0, 40).map(({ entry }) => {
    const lower = entry.text.toLowerCase();
    let at = -1;
    for (const term of terms) {
      const found = lower.indexOf(term);
      if (found !== -1 && (at === -1 || found < at)) at = found;
    }
    const start = at === -1 ? 0 : Math.max(0, at - 110);
    const end = Math.min(entry.text.length, start + 240);
    const snippet = `${start > 0 ? "…" : ""}${entry.text.slice(start, end).trim()}${end < entry.text.length ? "…" : ""}`;
    return {
      href: entry.href,
      title: entry.title,
      topic: entry.topic,
      section: entry.section,
      snippet: highlight(snippet, terms),
      key: entry.key,
    };
  });

  return { total: scored.length, results };
}

// ---------------------------------------------------------------------------
// Revision progress (Cloudflare KV)
// ---------------------------------------------------------------------------

const DEVICE_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

function progressKey(deviceId: string): string {
  return `rev:${deviceId}`;
}

interface ProgressRecord {
  revised: string[];
  dates: Record<string, number>;
  stages: Record<string, number>;
}

function emptyProgress(): ProgressRecord {
  return { revised: [], dates: {}, stages: {} };
}

async function readProgress(env: Env, deviceId: string): Promise<ProgressRecord> {
  if (!env.PROGRESS) return emptyProgress();
  try {
    const record = (await env.PROGRESS.get(progressKey(deviceId), "json")) as
      | Partial<ProgressRecord>
      | null;
    const revised = Array.isArray(record?.revised)
      ? record.revised.filter((k): k is string => typeof k === "string")
      : [];
    // Older records stored only { revised } — treat them as reviewed today.
    const now = Date.now();
    const dates: Record<string, number> = {};
    const stages: Record<string, number> = {};
    for (const key of revised) {
      dates[key] = typeof record?.dates?.[key] === "number" ? record.dates[key]! : now;
      stages[key] = typeof record?.stages?.[key] === "number" ? record.stages[key]! : 1;
    }
    return { revised, dates, stages };
  } catch {
    return emptyProgress();
  }
}

async function writeProgress(env: Env, deviceId: string, data: ProgressRecord): Promise<void> {
  if (!env.PROGRESS) return;
  await env.PROGRESS.put(
    progressKey(deviceId),
    JSON.stringify({ ...data, updated: Date.now() }),
    { expirationTtl: 60 * 60 * 24 * 365 },
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function handleProgress(request: Request, env: Env): Promise<Response> {
  const deviceId = request.headers.get("x-device-id") ?? "";
  if (!DEVICE_PATTERN.test(deviceId)) {
    return jsonResponse({ error: "invalid device id" }, 400);
  }

  if (request.method === "GET") {
    const data = await readProgress(env, deviceId);
    return jsonResponse({ revised: data.revised, dates: data.dates, stages: data.stages });
  }

  if (request.method === "POST") {
    let payload: { key?: unknown; revised?: unknown };
    try {
      payload = (await request.json()) as typeof payload;
    } catch {
      return jsonResponse({ error: "invalid json" }, 400);
    }

    const key = typeof payload.key === "string" ? payload.key : "";
    const revised = payload.revised === true;
    if (!CHAPTER_KEYS.has(key)) {
      return jsonResponse({ error: "unknown chapter key" }, 400);
    }

    const data = await readProgress(env, deviceId);
    const current = new Set(data.revised);
    if (revised) {
      current.add(key);
      data.dates[key] = Date.now();
      data.stages[key] = Math.min(3, (data.stages[key] || 0) + 1);
    } else {
      current.delete(key);
      delete data.dates[key];
      delete data.stages[key];
    }

    data.revised = [...current].sort();
    await writeProgress(env, deviceId, data);
    return jsonResponse({ revised: data.revised, dates: data.dates, stages: data.stages });
  }

  return jsonResponse({ error: "method not allowed" }, 405);
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

function comingSoonPage(subject: Subject): string {
  return layout({
    title: `${subject.title} · English Desk · SSC CGL Revision`,
    description: `${subject.subtitle} — notes are on the way for SSC CGL.`,
    content: `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><span>${esc(subject.title)}</span></nav>
  <h1>${subject.icon} ${esc(subject.title)}</h1>
  <div class="rule"></div>
  <p>${esc(subject.subtitle)}</p>
</div></header>
<main class="page-body"><div class="wrap col">
  <div class="empty"><div class="big">🚧</div><h3>These notes are on the way</h3><p>All four areas are ready. ${esc(subject.title)} is next.</p><p><a class="btn" href="/grammar">Start with Grammar</a></p></div>
</div></main>`,
  });
}

function html(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=60",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
  });
}

// ---------------------------------------------------------------------------
// Chapter rendering (shared by the topic route and the chapter route)
// ---------------------------------------------------------------------------

function renderChapterPage(
  subject: Subject,
  topic: Topic,
  chapter: (typeof CHAPTERS)[number],
) {
  const parsed = parseChapter(chapter.md);

  const flat = TOPICS.filter((t) => t.subject === subject.slug).flatMap(
    (t) => t.chapters,
  );
  const position = flat.findIndex(
    (c) => c.subject === chapter.subject && c.slug === chapter.slug && c.topicSlug === chapter.topicSlug,
  );
  const previous = position > 0 ? flat[position - 1]! : null;
  const next = position >= 0 && position < flat.length - 1 ? flat[position + 1]! : null;

  return chapterPage({
    subject,
    topicTitle: topic.title,
    topicSlug: topic.slug,
    title: chapter.title,
    key: chapterKey(chapter),
    articles: chapter.articles,
    lead: parsed.lead,
    sections: parsed.sections,
    prev: previous
      ? { href: chapterHref(previous), title: previous.title }
      : null,
    next: next ? { href: chapterHref(next), title: next.title } : null,
  });
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/api/progress") {
      return handleProgress(request, env);
    }

    if (path === "/") {
      const body = homePage({
        subjects: SUBJECTS.map((subject) => ({
          ...subject,
          chapterCount: CHAPTERS.filter((c) => c.subject === subject.slug).length,
        })),
        stats: {
          subjects: SUBJECTS.filter((s) => s.ready).length,
          topics: TOPICS.length,
          chapters: CHAPTERS.length,
          sections: SECTION_COUNT,
        },
        chapterKeys: [...CHAPTER_KEYS],
        chapterMeta: CHAPTERS.map((c) => ({
          key: `${c.subject}/${c.topicSlug}/${c.slug}`,
          title: c.title,
          subject: c.subject,
          topic: c.topic,
        })),
      });
      return html(body);
    }

    if (path === "/search") {
      const query = url.searchParams.get("q") ?? "";
      const { total, results } = runSearch(query);
      return html(searchPage({ query, results, total }));
    }

    if (path === "/robots.txt") {
      return new Response(`User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n`, {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }

    if (path === "/sitemap.xml") {
      const origin = url.origin;
      const urls = [
        `${origin}/`,
        ...SUBJECTS.filter((s) => s.ready).flatMap((s) => {
          const subjectTopics = TOPICS.filter((t) => t.subject === s.slug);
          return [
            `${origin}/${s.slug}`,
            // one-topic subjects list chapters at the subject URL; one-chapter
            // topics render the chapter at the topic URL — no duplicate listings
            ...subjectTopics.flatMap((topic) => [
              ...(subjectTopics.length > 1
                ? [`${origin}/${s.slug}/${topic.slug}`]
                : []),
              ...(topic.chapters.length > 1
                ? topic.chapters.map(
                    (chapter) => `${origin}/${s.slug}/${topic.slug}/${chapter.slug}`,
                  )
                : []),
            ]),
          ];
        }),
      ];
      const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>`;
      return new Response(body, {
        headers: {
          "content-type": "application/xml; charset=utf-8",
          "cache-control": "public, max-age=3600",
        },
      });
    }

    const segments = path.split("/").filter(Boolean);

    const subject = SUBJECTS.find((s) => s.slug === segments[0]);
    if (subject && !subject.ready) return html(comingSoonPage(subject));

    if (subject && subject.ready) {
      if (segments.length === 1) {
        const subjectTopics = TOPICS.filter((t) => t.subject === subject.slug);

        // A subject with a single topic lists its chapters directly at the
        // subject URL — an intermediate one-card list would only add a click.
        if (subjectTopics.length === 1) {
          const topic = subjectTopics[0]!;
          const chapters: ChapterListItem[] = topic.chapters.map((chapter) => ({
            slug: chapter.slug,
            title: chapter.title,
            articles: chapter.articles,
            note: chapter.note,
            key: chapterKey(chapter),
          }));
          return html(
            topicPage({ subject, topicTitle: topic.title, topicSlug: topic.slug, chapters }),
          );
        }

        const body = subjectIndexPage({
          subject,
          topics: subjectTopics.map((topic) => ({
            title: topic.title,
            slug: topic.slug,
            chapterCount: topic.chapters.length,
            note: topic.note,
          })),
        });
        return html(body);
      }

      if (segments.length === 2) {
        const topic = TOPICS.find(
          (t) => t.subject === subject.slug && t.slug === segments[1],
        );
        if (!topic) return html(notFoundPage(path), 404);

        // A topic with a single chapter renders that chapter directly —
        // an intermediate one-card list would only add a click.
        if (topic.chapters.length === 1) {
          return html(renderChapterPage(subject, topic, topic.chapters[0]!));
        }

        const chapters: ChapterListItem[] = topic.chapters.map((chapter) => ({
          slug: chapter.slug,
          title: chapter.title,
          articles: chapter.articles,
          note: chapter.note,
          key: chapterKey(chapter),
        }));
        return html(
          topicPage({ subject, topicTitle: topic.title, topicSlug: topic.slug, chapters }),
        );
      }

      if (segments.length === 3) {
        const found = findChapter(subject.slug, segments[1]!, segments[2]!);
        if (!found) return html(notFoundPage(path), 404);
        return html(renderChapterPage(subject, found.topic, found.chapter));
      }
    }

    return html(notFoundPage(path), 404);
  },
};
