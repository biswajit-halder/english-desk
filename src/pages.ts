/**
 * HTML page shells.
 *
 * Every page is server-rendered and self-contained: one request, no client
 * framework. The only JavaScript is the small script at the bottom of the
 * layout, which handles the theme toggle, the reading-progress bar,
 * expand/collapse-all, and revision tracking.
 */
import { CSS } from "./styles";
import type { Section } from "./render";
import {
  FREE_PRACTICE_PLAYLIST,
  drillsFor,
  playlistUrl,
  practiceFor,
  watchUrl,
} from "./practice";

export function esc(text: string): string {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface Subject {
  slug: string;
  title: string;
  subtitle: string;
  icon: string;
  accent: string;
  ready: boolean;
  chapterCount?: number;
}

export const CLIENT_SCRIPT = `
(function () {
  var root = document.documentElement;

  // Retire the old static site's service worker so returning visitors see fresh pages.
  if (navigator.serviceWorker) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    }).catch(function () {});
    if (window.caches) {
      caches.keys().then(function (keys) {
        keys.forEach(function (k) { caches.delete(k); });
      }).catch(function () {});
    }
  }

  // ---- theme: mint (light) and slate (dark), one click apart ----
  var stored = null;
  try { stored = localStorage.getItem('theme'); } catch (e) {}
  var toggle = document.getElementById('theme-toggle');
  var valid = { mint: 1, slate: 1 };
  function applyTheme(theme) {
    if (!valid[theme]) theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'slate' : 'mint';
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem('theme', theme); } catch (e) {}
    var next = theme === 'slate' ? 'mint' : 'slate';
    if (toggle) {
      toggle.textContent = theme === 'slate' ? '\\u2600' : '\\u263E';
      toggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
      toggle.setAttribute('title', 'Switch to ' + next + ' theme');
    }
  }
  applyTheme(stored);
  if (toggle) {
    toggle.onclick = function () {
      applyTheme(root.getAttribute('data-theme') === 'slate' ? 'mint' : 'slate');
    };
  }

  // ---- reading progress + scroll-to-top ----
  var bar = document.getElementById('bar');
  var toTopBtn = document.getElementById('to-top');
  if (bar || toTopBtn) {
    var onScroll = function () {
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - doc.clientHeight);
      if (bar) bar.style.width = (100 * doc.scrollTop / max) + '%';
      if (toTopBtn) {
        var show = doc.scrollTop > 320 && !document.querySelector('#recall-modal')
          && !document.body.classList.contains('focus');
        toTopBtn.classList.toggle('show', show);
        toTopBtn.setAttribute('aria-hidden', String(!show));
        toTopBtn.tabIndex = show ? 0 : -1;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    if (toTopBtn) {
      toTopBtn.onclick = function () {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      };
    }
  }

  // ---- expand / collapse all ----
  document.querySelectorAll('[data-act]').forEach(function (btn) {
    btn.onclick = function () {
      var open = btn.getAttribute('data-act') === 'open';
      document.querySelectorAll('details.sec').forEach(function (d) { d.open = open; });
    };
  });

  // ---- revision progress (Cloudflare KV) ----
  var DEVICE_KEY = 'device-id';
  function deviceId() {
    var id = null;
    try { id = localStorage.getItem(DEVICE_KEY); } catch (e) {}
    if (!id) {
      id = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem(DEVICE_KEY, id); } catch (e) {}
    }
    return id;
  }

  var revised = {}; // key -> { at: timestamp, stage: 1..4 }
  var META = {};
  try {
    var metaNode = document.getElementById('chapter-meta');
    (metaNode ? JSON.parse(metaNode.textContent) : []).forEach(function (m) { META[m.key] = m; });
  } catch (e) {}

  function isRevised(key) { return !!revised[key]; }
  function setFromData(data) {
    revised = {};
    (data.revised || []).forEach(function (k) {
      revised[k] = {
        at: (data.dates && data.dates[k]) || Date.now(),
        stage: Math.max(1, Math.min(4, (data.stages && data.stages[k]) || 1))
      };
    });
    paint();
  }
  function daysSince(entry) { return (Date.now() - entry.at) / 86400000; }
  function intervalDays(stage) { return [1, 3, 7, 14][Math.max(0, Math.min(3, stage - 1))]; }

  function paint() {
    document.querySelectorAll('[data-key]').forEach(function (node) {
      var key = node.getAttribute('data-key');
      if (!key) return;
      if (node.hasAttribute('data-rev-btn')) {
        node.className = isRevised(key) ? 'btn done' : 'btn';
        node.textContent = isRevised(key) ? '\\u{1F389} Revised \\u2014 tap to undo' : 'Mark as revised';
      } else {
        var tick = node.querySelector('.tick');
        if (isRevised(key) && !tick) {
          var span = document.createElement('span');
          span.className = 'tick';
          span.textContent = '\\u2713 Revised';
          node.appendChild(span);
        } else if (!isRevised(key) && tick) {
          tick.remove();
        }
      }
    });

    document.querySelectorAll('[data-rev-count]').forEach(function (node) {
      var total = parseInt(node.getAttribute('data-rev-total') || '0', 10);
      var done = Object.keys(revised).filter(function (k) { return revised[k]; }).length;
      node.textContent = (total ? done + ' of ' + total : done) + ' chapters revised';
    });

    var cont = document.getElementById('continue-list');
    if (cont) {
      var keys = Object.keys(revised).filter(function (k) { return revised[k]; });
      if (!keys.length) {
        cont.innerHTML = '<div class="empty"><div class="big">\\u270D\\uFE0F</div><h3>Nothing ticked yet</h3><p>Mark a chapter as revised and it will show up here.</p></div>';
      } else {
        cont.innerHTML = keys.map(function (k) {
          var m = META[k] || { title: k.split('/')[2], subject: k.split('/')[0] };
          var a = document.createElement('a');
          a.className = 'chapter-card';
          a.href = '/' + k;
          a.innerHTML = '<span class="meta"><strong>' + m.title + '</strong><small>' + m.subject + '</small></span>';
          return a.outerHTML;
        }).join('');
      }
    }

    var due = document.getElementById('due-list');
    if (due) {
      var dueKeys = Object.keys(revised).filter(function (k) {
        return daysSince(revised[k]) >= intervalDays(revised[k].stage);
      });
      dueKeys.sort(function (a, b) { return revised[a].at - revised[b].at; });
      var count = document.getElementById('due-count');
      if (count) {
        count.hidden = !dueKeys.length;
        count.textContent = dueKeys.length + ' due';
      }
      if (!dueKeys.length) {
        due.innerHTML = '<div class="empty"><div class="big">\\u23F0</div><h3>Nothing due yet</h3><p>Tick a chapter to start your 1 / 3 / 7 / 14-day revision cycle.</p></div>';
      } else {
        due.innerHTML = dueKeys.slice(0, 12).map(function (k) {
          var m = META[k] || { title: k.split('/')[2], subject: k.split('/')[0] };
          var e = revised[k];
          var a = document.createElement('a');
          a.className = 'chapter-card due-card';
          a.href = '/' + k;
          a.innerHTML = '<span class="meta"><strong>' + m.title + '</strong><small>' + m.subject + ' \\u00B7 review ' + intervalDays(e.stage) + 'd</small></span>';
          return a.outerHTML;
        }).join('');
      }
    }

    var review = document.getElementById('next-review');
    if (review) {
      var key = review.getAttribute('data-key');
      if (key && revised[key]) {
        var left = intervalDays(revised[key].stage) - daysSince(revised[key]);
        review.hidden = false;
        review.textContent = left <= 0 ? '\\u23F0 Review due now' : 'Next review in ' + Math.ceil(left) + ' day' + (left > 1 ? 's' : '');
      } else {
        review.hidden = true;
      }
    }
  }

  function load() {
    fetch('/api/progress', { headers: { 'x-device-id': deviceId() } })
      .then(function (r) { return r.ok ? r.json() : { revised: [] }; })
      .then(function (data) { setFromData(data); })
      .catch(function () {});
  }

  document.querySelectorAll('[data-rev-btn]').forEach(function (btn) {
    btn.onclick = function () {
      var key = btn.getAttribute('data-key');
      var next = !isRevised(key);
      revised[key] = next;
      paint();
      fetch('/api/progress', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-device-id': deviceId() },
        body: JSON.stringify({ key: key, revised: next })
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) { if (data && data.revised) setFromData(data); })
        .catch(function () {});
    };
  });

  load();

  // ---- view preferences: skim, focus ----
  var view = { skim: false, focus: false };
  try {
    var savedView = JSON.parse(localStorage.getItem('view') || '{}');
    Object.keys(view).forEach(function (k) { view[k] = !!savedView[k]; });
  } catch (e) {}
  function syncView() {
    ['skim', 'focus'].forEach(function (k) {
      document.body.classList.toggle(k, view[k]);
      var btn = document.getElementById(k + '-toggle');
      if (btn) btn.setAttribute('aria-pressed', String(view[k]));
    });
    try { localStorage.setItem('view', JSON.stringify(view)); } catch (e) {}
    if (typeof onScroll === 'function') onScroll();
  }
  syncView();
  ['skim', 'large', 'focus'].forEach(function (k) {
    var btn = document.getElementById(k + '-toggle');
    if (btn) btn.onclick = function () { view[k] = !view[k]; syncView(); };
  });

  // ---- / focuses search, Escape exits focus / recall ----
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
    if (e.key === '/' && !typing) {
      var search = document.getElementById('search');
      if (search) { e.preventDefault(); search.focus(); }
    }
    if (e.key === 'Escape') {
      var modal = document.getElementById('recall-modal');
      if (modal) { modal.remove(); onScroll(); return; }
      if (view.focus) { view.focus = false; syncView(); }
    }
  });

  // ---- recall cards: one Quick recall point at a time ----
  var recallBtn = document.getElementById('recall-open');
  if (recallBtn) {
    recallBtn.onclick = function () {
      var items = [];
      document.querySelectorAll('details.sec.recall .sec-body li').forEach(function (li) {
        if (li.textContent.trim()) items.push(li.innerHTML);
      });
      if (!items.length) return;
      var i = 0, revealed = false;
      var wrap = document.createElement('div');
      wrap.className = 'overlay';
      wrap.id = 'recall-modal';
      wrap.innerHTML = '<section class="modal recall-modal" role="dialog" aria-modal="true" aria-label="Recall cards">'
        + '<button class="close-button" id="recall-close" aria-label="Close">\\u00D7</button>'
        + '<p class="eyebrow">ACTIVE RECALL \\u00B7 <span id="recall-pos"></span></p>'
        + '<h2 id="recall-front"></h2>'
        + '<p class="recall-back" id="recall-back" hidden></p>'
        + '<div class="flash-controls">'
        + '<button class="btn ghost sm" id="recall-prev">\\u2190 Previous</button>'
        + '<button class="btn sm" id="recall-reveal">Reveal</button>'
        + '<button class="btn sm" id="recall-next">Next \\u2192</button>'
        + '</div></section>';
      document.body.appendChild(wrap);
      onScroll();
      var front = wrap.querySelector('#recall-front');
      var back = wrap.querySelector('#recall-back');
      var pos = wrap.querySelector('#recall-pos');
      function show() {
        var html = items[i];
        var strong = /<strong[^>]*>([\\s\\S]*?)<\\/strong>/.exec(html);
        front.innerHTML = strong ? strong[1] : ('Point ' + (i + 1));
        back.innerHTML = html;
        back.hidden = !revealed;
        pos.textContent = (i + 1) + ' / ' + items.length;
        wrap.querySelector('#recall-reveal').textContent = revealed ? 'Hide' : 'Reveal';
      }
      show();
      wrap.querySelector('#recall-close').onclick = function () { wrap.remove(); onScroll(); };
      wrap.onclick = function (e) { if (e.target === wrap) { wrap.remove(); onScroll(); } };
      wrap.querySelector('#recall-reveal').onclick = function () { revealed = !revealed; show(); };
      wrap.querySelector('#recall-prev').onclick = function () { i = (i - 1 + items.length) % items.length; revealed = false; show(); };
      wrap.querySelector('#recall-next').onclick = function () { i = (i + 1) % items.length; revealed = false; show(); };
    };
  }
})();
`;

interface LayoutOptions {
  title: string;
  description: string;
  content: string;
  bodyClass?: string;
}

export function layout({ title, description, content, bodyClass }: LayoutOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#0f766e">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='22' fill='%230f766e'/%3E%3Ctext x='50' y='68' font-size='58' font-family='Arial,sans-serif' font-weight='700' fill='white' text-anchor='middle'%3EE%3C/text%3E%3C/svg%3E">
<style>${CSS}</style>
</head>
<body${bodyClass ? ` class="${esc(bodyClass)}"` : ""}>
<a class="skip" href="#main">Skip to content</a>
<div id="bar"></div>
<header class="topbar">
  <a class="brand" href="/"><span class="brand-mark">E</span><span>ENGLISH<b>DESK</b></span></a>
  <span class="spacer"></span>
  <span class="tag-pill">SSC CGL · ENGLISH</span>
  <button class="icon-btn" id="skim-toggle" aria-label="Skim mode — bold facts only" title="Skim mode — bold facts only">◉</button>
  <button class="icon-btn" id="theme-toggle" aria-label="Switch to slate theme" title="Switch to slate theme">☾</button>
</header>
${content}
<button class="to-top" id="to-top" type="button" aria-label="Scroll to top" title="Scroll to top" aria-hidden="true" tabindex="-1">↑</button>
<footer class="footer wrap">
  <span>ENGLISH DESK · BUILT FOR SSC CGL REVISION</span>
  <span>Progress saved to Cloudflare KV · ${esc(String(new Date().getFullYear()))}</span>
</footer>
<script>${CLIENT_SCRIPT}</script>
</body>
</html>`;
}

function searchForm(value = "", placeholder = "Search a name, date or term…"): string {
  return `<form class="search" action="/search" role="search">
  <input id="search" type="search" name="q" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="120" aria-label="Search chapters">
  <button class="btn" type="submit">Search</button>
</form>`;
}

export interface HomeStats {
  subjects: number;
  topics: number;
  chapters: number;
  sections: number;
}

export function homePage(options: {
  subjects: Subject[];
  stats: HomeStats;
  chapterKeys: string[];
  chapterMeta: { key: string; title: string; subject: string; topic: string }[];
}): string {
  const tiles = options.subjects
    .map((subject) => {
      const tag = subject.ready
        ? `${subject.chapterCount} chapter${subject.chapterCount === 1 ? "" : "s"} ready`
        : "Coming soon";
      return `<a class="tile${subject.ready ? "" : " off"}" href="/${subject.slug}" style="--c:${subject.accent}">
  <span class="ico">${subject.icon}</span>
  <strong>${esc(subject.title)}</strong>
  <small>${esc(subject.subtitle)}</small>
  <span class="tag">${tag}</span>
</a>`;
    })
    .join("\n");

  const content = `
<header class="hero"><div class="in">
  <p class="eyebrow">YOUR POCKET REVISION ROOM</p>
  <h1>📚 English Desk · SSC CGL Revision</h1>
  <div class="rule"></div>
  <p>Topic-wise, class-wise English Language revision. Skim a section, tick the chapter, and come back on the day your review is due.</p>
  <p style="margin-top:14px"><span class="chip" data-rev-count data-rev-total="${options.chapterKeys.length}">0 of ${options.chapterKeys.length} chapters revised</span></p>
  <p style="margin-top:10px"><small>Also revising General Knowledge? <a href="https://gk-desk.pages.dev" target="_blank" rel="noopener noreferrer">GK Desk →</a></small></p>
</div></header>
<main class="page-body"><div class="wrap">
  ${searchForm()}
  <div class="stats">
    <div class="stat"><b>${options.stats.subjects}</b><span>Subjects</span></div>
    <div class="stat"><b>${options.stats.topics}</b><span>Topics</span></div>
    <div class="stat"><b>${options.stats.chapters}</b><span>Chapters</span></div>
    <div class="stat"><b>${options.stats.sections}</b><span>Revision sections</span></div>
  </div>
  <h2 class="h2">Revise today <span class="due-count" id="due-count" hidden></span></h2>
  <div id="due-list"><div class="empty"><div class="big">⏰</div><h3>Nothing due yet</h3><p>Tick a chapter to start your 1 / 3 / 7 / 14-day revision cycle.</p></div></div>
  <h2 class="h2">Pick a subject</h2>
  <div class="grid">
${tiles}
  </div>
  <h2 class="h2">Continue revising</h2>
  <div id="continue-list"><div class="empty"><div class="big">✍️</div><h3>Nothing ticked yet</h3><p>Mark a chapter as revised and it will show up here.</p></div></div>
</div></main>
<script type="application/json" id="chapter-meta">${JSON.stringify(options.chapterMeta).replace(/</g, "\\u003c")}</script>`;

  return layout({
    title: "English Desk · SSC CGL English Language",
    description:
      "Topic-wise, chapter-wise English Language revision for SSC CGL from Aman Sir's free course — quick sections, search and revision tracking.",
    content,
  });
}

export function subjectIndexPage(options: {
  subject: Subject;
  topics: { title: string; slug: string; chapterCount: number; note: string }[];
}): string {
  const cards = options.topics
    .map(
      (topic, index) => `<a class="topic-card" href="/${options.subject.slug}/${topic.slug}">
  <div class="row">
    <span class="num">${index + 1}</span>
    <span class="meta"><strong>${esc(topic.title)}</strong><small>${esc(topic.note || `${topic.chapterCount} chapter${topic.chapterCount === 1 ? "" : "s"}`)}</small></span>
    <span class="arrow">→</span>
  </div>
</a>`,
    )
    .join("\n");

  const content = `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><span>${esc(options.subject.title)}</span></nav>
  <h1>${options.subject.icon} ${esc(options.subject.title)}</h1>
  <div class="rule"></div>
  <p>${esc(options.subject.subtitle)}</p>
</div></header>
<main class="page-body"><div class="wrap">
  ${searchForm()}
  <h2 class="h2">Topics</h2>
  ${cards}
</div></main>`;

  return layout({
    title: `${options.subject.title} · English Desk · SSC CGL Revision`,
    description: `${options.subject.subtitle} — topic-wise and chapter-wise revision notes for SSC CGL.`,
    content,
  });
}

export interface ChapterListItem {
  slug: string;
  title: string;
  articles: string;
  note: string;
  key: string;
}

export function topicPage(options: {
  subject: Subject;
  topicTitle: string;
  topicSlug: string;
  chapters: ChapterListItem[];
}): string {
  const cards = options.chapters
    .map(
      (chapter, index) => `<a class="chapter-card" href="/${options.subject.slug}/${options.topicSlug}/${chapter.slug}" data-key="${esc(chapter.key)}">
  <span class="num">${index + 1}</span>
  <span class="meta"><strong>${esc(chapter.title)}</strong>${chapter.note ? `<small>${esc(chapter.note)}</small>` : ""}</span>
  ${chapter.articles ? `<span class="arts">${esc(chapter.articles)}</span>` : ""}
</a>`,
    )
    .join("\n");

  const practice = practiceFor(options.topicSlug);
  const practiceBlock = practice.length
    ? `
<section class="practice">
  <h2 class="h2">Practice videos</h2>
  <p class="practice-note">The chapterwise error-practice classes for this topic, from the same course. The questions are on screen — work through them before ticking the chapter.</p>
  <ul class="practice-list">
    ${practice
      .map(
        (video) =>
          `<li><a href="${esc(watchUrl(video))}" target="_blank" rel="noopener noreferrer">${esc(video.title)}</a></li>`,
      )
      .join("\n    ")}
  </ul>
  <p class="practice-foot"><a href="${esc(playlistUrl(FREE_PRACTICE_PLAYLIST))}" target="_blank" rel="noopener noreferrer">Open the full free practice batch playlist →</a></p>
</section>`
    : "";

  const drills = drillsFor(options.topicSlug);
  const drillsLine = drills.length
    ? `<p class="practice-line"><strong>Try it:</strong> ${drills
        .map((drill) => `<a href="${esc(drill.href)}">${esc(drill.title)}</a>`)
        .join(" · ")}</p>`
    : "";

  const content = `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><a href="/${options.subject.slug}">${esc(options.subject.title)}</a><span class="sep">›</span><span>${esc(options.topicTitle)}</span></nav>
  <h1>${esc(options.topicTitle)}</h1>
  <div class="rule"></div>
  <p>${options.chapters.length} chapter${options.chapters.length === 1 ? "" : "s"} · tap a chapter to start revising</p>
</div></header>
<main class="page-body"><div class="wrap col">
  ${searchForm()}
  ${cards}
  ${practiceBlock}
  ${drillsLine}
</div></main>`;

  return layout({
    title: `${options.topicTitle} · ${options.subject.title}`,
    description: `${options.topicTitle} — ${options.chapters.length} chapters of SSC CGL ${options.subject.title} revision notes.`,
    content,
  });
}

export function chapterPage(options: {
  subject: Subject;
  topicTitle: string;
  topicSlug: string;
  title: string;
  key: string;
  articles: string;
  lead: string;
  sections: Section[];
  prev: { href: string; title: string } | null;
  next: { href: string; title: string } | null;
}): string {
  const toc = options.sections
    .map(
      (section) =>
        `<a href="#s${section.index}" aria-label="Section ${section.index + 1}: ${esc(section.title)}"><span class="n">${section.index + 1}</span>${esc(section.title)}</a>`,
    )
    .join("\n");

  const sections = options.sections
    .map((section) => {
      const extra = section.kind === "recall" ? " recall" : section.kind === "trap" ? " trap" : "";
      return `<details class="sec${extra}" id="s${section.index}" style="--h:${section.hue}" open>
  <summary><span class="n">${section.index + 1}</span><span class="tt">${esc(section.title)}</span></summary>
  <div class="sec-body">
${section.html}
  </div>
</details>`;
    })
    .join("\n");

  const prev = options.prev
    ? `<a class="prev" href="${esc(options.prev.href)}"><span class="dir">← Previous</span><strong>${esc(options.prev.title)}</strong></a>`
    : "<span></span>";
  const next = options.next
    ? `<a class="next" href="${esc(options.next.href)}"><span class="dir">Next →</span><strong>${esc(options.next.title)}</strong></a>`
    : "<span></span>";

  const practice = practiceFor(options.topicSlug);
  const practiceLine = practice.length
    ? `<p class="practice-line"><strong>Practice:</strong> ${practice
        .map(
          (video) =>
            `<a href="${esc(watchUrl(video))}" target="_blank" rel="noopener noreferrer">${esc(video.title)}</a>`,
        )
        .join(" · ")}</p>`
    : "";
  const drills = drillsFor(options.topicSlug);
  const drillsLine = drills.length
    ? `<p class="practice-line"><strong>Try it:</strong> ${drills
        .map((drill) => `<a href="${esc(drill.href)}">${esc(drill.title)}</a>`)
        .join(" · ")}</p>`
    : "";

  const content = `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><a href="/${options.subject.slug}">${esc(options.subject.title)}</a><span class="sep">›</span><a href="/${options.subject.slug}/${options.topicSlug}">${esc(options.topicTitle)}</a></nav>
  <h1>${esc(options.title)}</h1>
  <div class="rule"></div>
  <div class="crumbs">
    ${options.articles ? `<span class="chip">${esc(options.articles)}</span>` : ""}
    <span class="chip">${options.sections.length} section${options.sections.length === 1 ? "" : "s"}</span>
    <span class="chip" id="next-review" data-key="${esc(options.key)}" hidden></span>
  </div>
</div></header>
<main class="page-body flush"><div class="wrap col">
  <div class="toc">${toc}</div>
  <div class="toolbar">
    <button class="btn ghost sm" data-act="open">Expand all</button>
    <button class="btn ghost sm" data-act="close">Collapse all</button>
    <button class="btn ghost sm" id="recall-open">Recall cards</button>
    <button class="btn ghost sm" id="focus-toggle">Focus mode</button>
    <button class="btn sm" data-rev-btn data-key="${esc(options.key)}">Mark as revised</button>
  </div>
  ${practiceLine}
  ${drillsLine}
  ${options.lead}
  ${sections}
  <nav class="pagenav">${prev}${next}</nav>
</div></main>`;

  return layout({
    title: `${options.title} · English Desk · SSC CGL Revision`,
    description: `${options.title} — ${options.topicTitle}, SSC CGL English Language revision notes with quick sections and recall points.`,
    content,
  });
}

export function searchPage(options: {
  query: string;
  results: {
    href: string;
    title: string;
    topic: string;
    section: string;
    snippet: string;
    key: string;
  }[];
  total: number;
}): string {
  const body =
    options.results.length > 0
      ? options.results
          .map(
            (result) => `<div class="hit" data-key="${esc(result.key)}">
  <div class="path">${esc(result.topic)} · ${esc(result.section)}</div>
  <a href="${esc(result.href)}">${esc(result.title)}</a>
  <div class="snippet">${result.snippet}</div>
</div>`,
          )
          .join("\n")
      : `<div class="empty"><div class="big">🔍</div><h3>No matches for “${esc(options.query)}”</h3><p>Try a name, a date, an article number, or a term like “impeachment”.</p></div>`;

  const content = `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><span>Search</span></nav>
  <h1>${options.results.length ? `${options.total} result${options.total === 1 ? "" : "s"}` : "Search"}</h1>
  <div class="rule"></div>
  <p>${options.query ? `Matching “${esc(options.query)}”` : "Type something to search every chapter."}</p>
</div></header>
<main class="page-body"><div class="wrap col">
  ${searchForm(options.query)}
  ${body}
</div></main>`;

  return layout({
    title: options.query ? `Search: ${options.query}` : "Search · English Desk · SSC CGL Revision",
    description: "Search every chapter in the English Desk library for SSC CGL revision.",
    content,
  });
}

export function notFoundPage(path: string): string {
  const content = `
<header class="hero compact"><div class="in">
  <nav class="crumbs"><a href="/">Home</a><span class="sep">›</span><span>404</span></nav>
  <h1>Page not found</h1>
  <p>Nothing lives at this address.</p>
</div></header>
<main class="page-body"><div class="wrap col">
  <div class="empty"><div class="big">🧭</div><h3>We could not find that chapter</h3><p><code>${esc(path)}</code></p><p><a class="btn" href="/">Back to the home page</a></p></div>
</div></main>`;

  return layout({
    title: "Not found · English Desk · SSC CGL Revision",
    description: "That page does not exist.",
    content,
  });
}
