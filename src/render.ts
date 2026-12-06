/**
 * A small, dependency-free Markdown renderer for chapter content.
 *
 * It supports exactly the subset the revision pages need:
 *   ## section headings, ###/#### sub-headings, - and * bullets,
 *   1. numbered lists (both nest by indentation), | pipe tables |,
 *   > blockquotes, --- rules, paragraphs, and inline **bold**,
 *   *italic*, `code` and ==highlighted==.
 *
 * Section headings become collapsible <details> cards. Two section titles
 * get their own treatment: "Quick recall" and the exam-trap section.
 */

export interface Section {
  index: number;
  title: string;
  html: string;
  hue: number;
  kind: "normal" | "recall" | "trap";
}

export interface ParsedChapter {
  lead: string;
  sections: Section[];
}

/**
 * Section accents stay inside one warm arc — amber through terracotta to
 * rose and plum — so the page reads as a printed booklet rather than a
 * rainbow. Numbered badges carry the identity instead.
 */
const SECTION_HUES = [26, 38, 12, 2, 350, 334, 312, 286, 44, 20];

const RECALL_TITLES = ["quick recall", "quick revision", "recall", "one-minute revision"];
const TRAP_TITLES = ["exam traps", "traps", "common traps", "exam trap", "confusion busters", "easy to confuse"];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Applies inline formatting to already-escaped text. */
function inline(text: string): string {
  let out = escapeHtml(text);

  // Code spans first: their contents must not be touched by later rules.
  const codeSpans: string[] = [];
  out = out.replace(/`([^`]+)`/g, (_m, code: string) => {
    codeSpans.push(code);
    return `\u0000CODE${codeSpans.length - 1}\u0000`;
  });

  // Class links. Only YouTube watch URLs may become anchors — nothing else in
  // a chapter file is allowed to introduce a link into the rendered page.
  out = out.replace(
    /\[([^\]]+)\]\((https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)[A-Za-z0-9_-]{11}(?:&amp;[^)\s]*)?)\)/g,
    (_m, label: string, href: string) =>
      `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`,
  );

  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:)!?])/g, "$1<em>$2</em>");
  out = out.replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,;:)!?])/g, "$1<em>$2</em>");
  out = out.replace(/==([^=]+)==/g, '<span class="hl">$1</span>');

  out = out.replace(/\u0000CODE(\d+)\u0000/g, (_m, i: string) => `<code>${codeSpans[Number(i)]}</code>`);
  return out;
}

interface ListItem {
  indent: number;
  text: string;
  ordered: boolean;
}

interface ListNode {
  text: string;
  ordered: boolean;
  indent: number;
  children: ListNode[];
}

/**
 * Turns a flat list of items into a tree, using indentation to decide nesting.
 *
 * An item becomes a child of the nearest item that was opened at a shallower
 * indent, which is what markdown nesting means.
 */
function buildListTree(items: ListItem[]): ListNode[] {
  const roots: ListNode[] = [];
  const open: ListNode[] = [];

  for (const item of items) {
    const node: ListNode = { text: item.text, ordered: item.ordered, indent: item.indent, children: [] };

    while (open.length && open[open.length - 1]!.indent >= item.indent) {
      open.pop();
    }

    if (open.length) open[open.length - 1]!.children.push(node);
    else roots.push(node);

    open.push(node);
  }

  return roots;
}

/**
 * Renders a list.
 *
 * Consecutive items of the same kind share one list. A bullet that follows an
 * ordered item starts a second list rather than being dropped — mixing the
 * two kinds at the same level is common in study notes.
 */
function renderList(items: ListItem[]): string {
  if (!items.length) return "";

  const renderNodes = (nodes: ListNode[]): string => {
    let html = "";
    let i = 0;

    while (i < nodes.length) {
      const ordered = nodes[i]!.ordered;
      const tag = ordered ? "ol" : "ul";
      const parts: string[] = [];

      while (i < nodes.length && nodes[i]!.ordered === ordered) {
        const node = nodes[i]!;
        const children = node.children.length ? renderNodes(node.children) : "";
        parts.push(`<li>${inline(node.text)}${children}</li>`);
        i += 1;
      }

      html += `<${tag}>${parts.join("")}</${tag}>`;
    }

    return html;
  };

  return renderNodes(buildListTree(items));
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:-]*-[\s:|-]*\|?\s*$/.test(line) && line.includes("-");
}

interface Block {
  kind: "p" | "h3" | "h4" | "ul" | "ol" | "table" | "quote" | "hr";
  lines: string[];
  items?: ListItem[];
}

function parseBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^\s*---+\s*$/.test(line)) {
      blocks.push({ kind: "hr", lines: [] });
      i += 1;
      continue;
    }

    if (/^###\s+/.test(line)) {
      blocks.push({ kind: "h3", lines: [line.replace(/^###\s+/, "")] });
      i += 1;
      continue;
    }

    if (/^####\s+/.test(line)) {
      blocks.push({ kind: "h4", lines: [line.replace(/^####\s+/, "")] });
      i += 1;
      continue;
    }

    if (/^\s*\|/.test(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1]!)) {
      const rows: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i]!)) {
        rows.push(lines[i]!);
        i += 1;
      }
      blocks.push({ kind: "table", lines: rows });
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i]!)) {
        quote.push(lines[i]!.replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push({ kind: "quote", lines: quote });
      continue;
    }

    if (/^\s*([-*])\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const items: ListItem[] = [];
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      while (i < lines.length) {
        const current = lines[i]!;
        const bullet = /^\s*([-*])\s+(.*)$/.exec(current);
        const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(current);
        if (bullet) {
          items.push({ indent: current.match(/^\s*/)![0].length, text: bullet[2]!, ordered: false });
        } else if (numbered) {
          items.push({ indent: current.match(/^\s*/)![0].length, text: numbered[1]!, ordered: true });
        } else if (current.trim() && items.length && /^\s{2,}\S/.test(current)) {
          items[items.length - 1]!.text += ` ${current.trim()}`;
        } else {
          break;
        }
        i += 1;
      }
      blocks.push({ kind: ordered ? "ol" : "ul", lines: [], items });
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{2,4})\s/.test(lines[i]!) && !/^\s*([-*])\s+/.test(lines[i]!) && !/^\s*\d+[.)]\s+/.test(lines[i]!) && !/^\s*>/.test(lines[i]!) && !/^\s*---+\s*$/.test(lines[i]!) && !/^\s*\|/.test(lines[i]!)) {
      paragraph.push(lines[i]!.trim());
      i += 1;
    }
    if (paragraph.length) {
      blocks.push({ kind: "p", lines: paragraph });
    } else {
      i += 1;
    }
  }

  return blocks;
}

function renderBlocks(blocks: Block[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case "h3":
          return `<h3>${inline(block.lines[0] ?? "")}</h3>`;
        case "h4":
          return `<h4>${inline(block.lines[0] ?? "")}</h4>`;
        case "hr":
          return "<hr>";
        case "quote":
          return `<blockquote>${inline(block.lines.join(" "))}</blockquote>`;
        case "ul":
        case "ol":
          return renderList(block.items ?? []);
        case "table": {
          const [headLine, , ...bodyLines] = block.lines;
          const head = splitTableRow(headLine ?? "");
          const headHtml = `<thead><tr>${head.map((cell) => `<th>${inline(cell)}</th>`).join("")}</tr></thead>`;
          const bodyHtml = bodyLines
            .map((row) => {
              const cells = splitTableRow(row);
              return `<tr>${cells.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`;
            })
            .join("");
          return `<div class="tablewrap"><table>${headHtml}<tbody>${bodyHtml}</tbody></table></div>`;
        }
        default:
          return `<p>${inline(block.lines.join(" "))}</p>`;
      }
    })
    .join("\n");
}

const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

/**
 * Removes the front matter block from a chapter file.
 *
 * The markdown sources are bundled as raw text, front matter included, so it
 * has to come off before the body is rendered.
 */
export function stripFrontMatter(markdown: string): string {
  return markdown.replace(FRONT_MATTER, "").trim();
}

export function parseChapter(markdown: string): ParsedChapter {
  const lines = stripFrontMatter(markdown).replace(/\r\n/g, "\n").split("\n");

  const leadLines: string[] = [];
  const sections: { title: string; lines: string[] }[] = [];

  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (current) sections.push(current);
      current = { title: line.replace(/^##\s+/, "").trim(), lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
    else leadLines.push(line);
  }
  if (current) sections.push(current);

  const lead = renderBlocks(parseBlocks(leadLines));

  const parsed: Section[] = sections.map((section, index) => {
    const normalised = section.title.toLowerCase().trim();
    const kind: Section["kind"] = RECALL_TITLES.includes(normalised)
      ? "recall"
      : TRAP_TITLES.includes(normalised)
        ? "trap"
        : "normal";
    return {
      index,
      title: section.title,
      html: renderBlocks(parseBlocks(section.lines)),
      hue: SECTION_HUES[index % SECTION_HUES.length]!,
      kind,
    };
  });

  return { lead, sections: parsed };
}

/** Strips markdown syntax so a chapter can be indexed and summarised as plain text. */
export function toPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`|=-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Builds a short plain-text excerpt around the first match of `term`. */
export function excerpt(text: string, term: string, radius = 150): string {
  const index = text.toLowerCase().indexOf(term.toLowerCase());
  if (index === -1) return text.slice(0, radius * 2).trim();
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + term.length + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}
