/**
 * The whole design system in one place.
 *
 * Two reading themes, each with its own font and key-term treatment:
 *   - mint  — light, Atkinson Hyperlegible sans, terms set in soft green chips
 *   - slate — dark, Inter sans, terms set in an amber colour
 *
 * Palettes are declared once each and injected into the selectors that need
 * them, so the two themes can never drift apart. The default follows the OS;
 * a manual override is stored by setting `data-theme` on <html> (see the
 * theme toggle in the client script).
 */

const MINT = {
  bg: "#f1f6f3",
  bg2: "#e6f0ea",
  surface: "#ffffff",
  surface2: "#f7faf8",
  fg: "#23312c",
  fg2: "#465c53",
  mut: "#62756d",
  line: "#d3e0d9",
  line2: "#bcd0c5",
  accent: "#0f766e",
  accent2: "#128577",
  accentSoft: "#dcf2ea",
  accentInk: "#ffffff",
  ok: "#2f7d5b",
  okSoft: "#e2f2e9",
  warn: "#a2611b",
  warnSoft: "#fbeedb",
  rose: "#a3384f",
  roseSoft: "#f8e5e9",
  chip: "#dcf2ea",
  "font-body": '"Atkinson Hyperlegible",Inter,system-ui,-apple-system,"Segoe UI",sans-serif',
  "font-head": '"Atkinson Hyperlegible",Inter,system-ui,sans-serif',
  "font-size": "18px",
  "line-height": "1.7",
  shadow: "0 1px 2px rgba(35,49,44,.05), 0 10px 26px rgba(35,49,44,.07)",
  shadowSm: "0 1px 2px rgba(35,49,44,.06)",
};

const SLATE = {
  bg: "#1b2029",
  bg2: "#161b23",
  surface: "#232a35",
  surface2: "#29313d",
  fg: "#d5dae3",
  fg2: "#b2bcca",
  mut: "#8d96a6",
  line: "#343c4a",
  line2: "#48515f",
  accent: "#f2b96b",
  accent2: "#e8a74f",
  accentSoft: "rgba(242,185,107,.16)",
  accentInk: "#1b2029",
  ok: "#87c47e",
  okSoft: "#1e2c1b",
  warn: "#e0a95c",
  warnSoft: "#33260f",
  rose: "#e0899c",
  roseSoft: "#331a21",
  chip: "rgba(242,185,107,.16)",
  "font-body": "Inter,system-ui,-apple-system,\"Segoe UI\",sans-serif",
  "font-head": "Inter,system-ui,sans-serif",
  "font-size": "17px",
  "line-height": "1.75",
  shadow: "0 1px 2px rgba(0,0,0,.4), 0 12px 30px rgba(0,0,0,.4)",
  shadowSm: "0 1px 2px rgba(0,0,0,.35)",
};

const vars = (palette: Record<string, string>) =>
  Object.entries(palette)
    .map(([key, value]) => `--${key}:${value}`)
    .join(";");

export const CSS = `
:root{
  color-scheme:light;
  ${vars(MINT)}
}
html[data-theme="slate"]{color-scheme:dark;${vars(SLATE)}}

*,*::before,*::after{box-sizing:border-box}
/* The UA rule for [hidden] is a user-agent style, so any author rule beats it.
   .chip and .overlay both set a display value, which used to leave the empty
   "next review" chip showing as a bare 22x8 pill under the breadcrumbs. */
[hidden]{display:none!important}
html{scroll-behavior:smooth;scroll-padding-top:84px;-webkit-text-size-adjust:100%}
body{
  margin:0;background:var(--bg);color:var(--fg);
  font:var(--font-size)/var(--line-height) var(--font-body);
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;
}
img{max-width:100%}
a{color:var(--accent)}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
::selection{background:var(--accent);color:var(--accentInk)}

.ui{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}

.skip{position:absolute;left:-9999px;top:0;background:var(--accent);color:var(--accentInk);
  padding:10px 16px;border-radius:0 0 8px 0;z-index:60;font-family:ui-sans-serif,system-ui,sans-serif}
.skip:focus{left:0}

/* ---------- reading progress ---------- */
#bar{position:fixed;inset:0 auto auto 0;height:3px;width:0;z-index:40;
  background:linear-gradient(90deg,var(--accent2),var(--accent),var(--rose))}

/* ---------- top bar ---------- */
.topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:14px;
  padding:9px 16px;background:var(--bg);border-bottom:1px solid var(--line)}
.topbar .brand{display:inline-flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.06em;
  color:var(--fg);text-decoration:none;font-family:ui-sans-serif,system-ui,sans-serif;font-size:.78rem;
  text-transform:uppercase}
.brand-mark{display:grid;place-items:center;width:27px;height:27px;border-radius:5px;color:var(--accentInk);
  background:var(--accent);font:700 1rem/1 var(--font-head);box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.brand span b{font-weight:500;color:var(--mut)}
.topbar .spacer{flex:1}
.tag-pill{font-size:.7rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;
  color:var(--mut);border:1px solid var(--line2);border-radius:3px;padding:4px 9px;
  font-family:ui-sans-serif,system-ui,sans-serif}
.icon-btn{display:grid;place-items:center;width:32px;height:32px;border-radius:6px;cursor:pointer;
  border:1px solid var(--line2);background:transparent;color:var(--fg2);font-size:.9rem;line-height:1;
  font-family:ui-sans-serif,system-ui,sans-serif}
.icon-btn:hover{background:var(--accentSoft);color:var(--accent);border-color:var(--accent)}

/* ---------- hero ---------- */
.hero{position:relative;overflow:hidden;color:var(--fg);
  background:
    radial-gradient(900px 300px at 92% -30%,var(--accentSoft),transparent 62%),
    linear-gradient(180deg,var(--bg2),var(--bg));
  padding:40px 16px 30px}
.hero .in{max-width:1080px;margin:0 auto}
.hero h1{font:700 clamp(2rem,5.6vw,3.1rem)/1.12 var(--font-head);
  margin:.45rem 0 .55rem;letter-spacing:-.015em}
.hero.compact h1{font-size:clamp(1.7rem,4.4vw,2.4rem);margin-bottom:.4rem}
.hero p{margin:0;opacity:.82;max-width:58ch;color:var(--fg2);font-size:1.02rem}
.hero .eyebrow{font-size:.7rem;font-weight:800;letter-spacing:.2em;text-transform:uppercase;
  color:var(--accent);font-family:ui-sans-serif,system-ui,sans-serif}
.hero .rule{width:82px;height:0;border-top:3px double var(--accent);margin:18px 0 14px}
.crumbs{font-size:.82rem;color:var(--mut);display:flex;flex-wrap:wrap;gap:6px;align-items:center;
  font-family:ui-sans-serif,system-ui,sans-serif}
.crumbs a{color:var(--fg2);text-decoration:none;border-bottom:1px solid var(--line2)}
.crumbs a:hover{color:var(--accent);border-bottom-color:var(--accent)}
.crumbs .sep{opacity:.5}

.chip{display:inline-flex;align-items:center;gap:6px;background:var(--surface);color:var(--fg2);
  border:1px solid var(--line2);border-radius:3px;padding:3px 10px;font-size:.78rem;font-weight:700;
  letter-spacing:.04em;font-family:ui-sans-serif,system-ui,sans-serif}
.hero .chip{background:var(--accentSoft);border-color:var(--accent);color:var(--accent)}

/* ---------- layout ---------- */
.wrap{max-width:1080px;margin:0 auto;padding:0 16px}
.col{max-width:820px;margin:0 auto}
main{position:relative;z-index:1}
.page-body{padding-bottom:80px}
.page-body.flush{padding-top:6px}

/* ---------- search ---------- */
.search{display:flex;gap:8px;align-items:center;background:var(--surface);padding:6px 6px 6px 16px;
  border:1px solid var(--line2);border-radius:8px;box-shadow:var(--shadowSm);margin:0 0 26px;
  font-family:ui-sans-serif,system-ui,sans-serif}
.search:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px var(--accentSoft)}
.search input{flex:1;border:0;background:transparent;color:var(--fg);font:inherit;font-size:.95rem;
  outline:0;min-width:0;font-family:ui-sans-serif,system-ui,sans-serif}
.search input::placeholder{color:var(--mut)}
.btn{border:1px solid var(--accent);border-radius:6px;padding:9px 18px;font:700 .88rem inherit;
  font-family:ui-sans-serif,system-ui,sans-serif;cursor:pointer;color:var(--accentInk);
  background:var(--accent);text-decoration:none;display:inline-flex;align-items:center;gap:7px}
.btn:hover{filter:brightness(1.07)}
.btn.ghost{background:transparent;color:var(--accent);border-color:var(--line2)}
.btn.ghost:hover{background:var(--accentSoft);border-color:var(--accent)}
.btn.done{background:var(--ok);border-color:var(--ok);color:#fff}
.btn.sm{padding:6px 13px;font-size:.8rem}

/* ---------- home tiles ---------- */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(272px,1fr));gap:18px}
.tile{position:relative;display:flex;flex-direction:column;min-height:172px;border-radius:6px;padding:22px 20px 20px;
  color:var(--fg);text-decoration:none;overflow:hidden;background:var(--surface);
  border:1px solid var(--line);box-shadow:var(--shadowSm);
  transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
.tile::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:var(--c,var(--accent))}
.tile:hover{transform:translateY(-3px);box-shadow:var(--shadow);border-color:var(--line2)}
.tile .ico{align-self:flex-start;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;
  background:var(--surface2);border:1px solid var(--line);font-size:1.4rem;line-height:1;margin-bottom:auto}
.tile strong{font:700 1.3rem/1.25 var(--font-head);margin-top:16px;letter-spacing:-.005em}
.tile small{color:var(--mut);font-size:.86rem;margin-top:3px;font-family:ui-sans-serif,system-ui,sans-serif}
.tile .tag{align-self:flex-start;margin-top:12px;background:var(--surface2);border:1px solid var(--line);
  border-radius:3px;padding:2px 10px;font-size:.72rem;font-weight:700;color:var(--mut);
  letter-spacing:.05em;text-transform:uppercase;font-family:ui-sans-serif,system-ui,sans-serif}
.tile.off{opacity:.78}
.tile.off .ico{filter:grayscale(.35)}
.tile.off .tag{border-style:dashed}

/* ---------- stats strip ---------- */
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:0;
  border-top:1px solid var(--line2);border-bottom:1px solid var(--line2);margin:0 0 30px}
.stat{padding:16px 18px;border-right:1px solid var(--line)}
.stat:last-child{border-right:0}
.stat b{display:block;font:700 1.9rem/1.05 var(--font-head);color:var(--accent)}
.stat span{font-size:.76rem;color:var(--mut);font-weight:700;letter-spacing:.11em;text-transform:uppercase;
  font-family:ui-sans-serif,system-ui,sans-serif}

/* ---------- section headings ---------- */
.h2{font:700 1.35rem/1.25 var(--font-head);margin:38px 0 14px;letter-spacing:-.005em;
  display:flex;align-items:center;gap:12px}
.h2::after{content:"";flex:1;height:0;border-top:1px solid var(--line2)}
.muted{color:var(--mut)}
.hint{color:var(--mut);font-size:.9rem}

/* ---------- topic / chapter cards ---------- */
.topic-card{display:block;text-decoration:none;color:inherit;background:var(--surface);
  border:1px solid var(--line);border-radius:6px;padding:16px 18px;margin:0 0 10px;box-shadow:var(--shadowSm);
  transition:transform .14s ease,border-color .14s ease,box-shadow .14s ease}
.topic-card:hover{transform:translateX(3px);border-color:var(--accent);box-shadow:var(--shadow)}
.topic-card .row{display:flex;align-items:center;gap:14px}
.topic-card .num{flex:none;display:grid;place-items:center;min-width:30px;height:30px;border-radius:3px;
  background:var(--accentSoft);color:var(--accent);font:800 .85rem/1 ui-sans-serif,system-ui,sans-serif}
.topic-card strong{font:700 1.14rem/1.35 var(--font-head)}
.topic-card small{display:block;color:var(--mut);font-size:.85rem;margin-top:2px;
  font-family:ui-sans-serif,system-ui,sans-serif}
.topic-card .arrow{margin-left:auto;color:var(--line2);font-size:1.1rem;transition:transform .14s ease}
.topic-card:hover .arrow{color:var(--accent);transform:translateX(3px)}

.chapter-card{display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit;
  background:var(--surface);border:1px solid var(--line);border-left:3px solid var(--accent);
  border-radius:4px;padding:13px 16px;margin:0 0 8px;box-shadow:var(--shadowSm);
  transition:transform .14s ease,box-shadow .14s ease,border-color .14s ease}
.chapter-card:hover{transform:translateX(3px);box-shadow:var(--shadow)}
.chapter-card .num{flex:none;display:grid;place-items:center;min-width:30px;height:30px;border-radius:3px;
  background:var(--accentSoft);color:var(--accent);font:800 .82rem/1 ui-sans-serif,system-ui,sans-serif}
.chapter-card .meta{min-width:0;flex:1}
.chapter-card strong{display:block;font:700 1.05rem/1.4 var(--font-head)}
.chapter-card small{display:block;color:var(--mut);font-size:.82rem;margin-top:2px;
  font-family:ui-sans-serif,system-ui,sans-serif}
.chapter-card .arts{flex:none;font-size:.72rem;font-weight:700;color:var(--mut);border:1px solid var(--line);
  border-radius:3px;padding:3px 9px;white-space:nowrap;font-family:ui-sans-serif,system-ui,sans-serif}
.chapter-card .tick{flex:none;color:var(--ok);font-size:.78rem;font-weight:800;white-space:nowrap;
  font-family:ui-sans-serif,system-ui,sans-serif}
.chapter-card.soon{border-left-color:var(--line2)}
.chapter-card.soon strong{color:var(--mut);font-weight:400}

/* ---------- chapter page ---------- */
.toc{position:sticky;top:50px;z-index:20;display:flex;gap:7px;overflow-x:auto;padding:10px 0 12px;
  margin:0 0 6px;background:var(--bg);border-bottom:1px solid var(--line);
  scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;
  scrollbar-width:thin;scrollbar-color:var(--line) transparent}
.toc::-webkit-scrollbar{height:6px}
.toc::-webkit-scrollbar-track{background:transparent}
.toc::-webkit-scrollbar-thumb{background:var(--line);border-radius:3px}
.toc a{flex:none;scroll-snap-align:start;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
  text-decoration:none;color:var(--fg2);background:var(--surface);border:1px solid var(--line);
  border-radius:3px;padding:4px 11px;font-size:.79rem;font-weight:600;
  font-family:ui-sans-serif,system-ui,sans-serif}
.toc a:hover{background:var(--accentSoft);color:var(--accent);border-color:var(--accent)}
.toc .n{color:var(--accent);font-weight:800;margin-right:5px}

.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0 22px;
  font-family:ui-sans-serif,system-ui,sans-serif}

/* ---------- practice classes and question drills ---------- */
.practice-line{margin:0 0 18px;font-size:.9rem;color:var(--fg2);
  font-family:ui-sans-serif,system-ui,sans-serif}
.practice-line strong{color:var(--mut);font-size:.72rem;font-weight:800;letter-spacing:.12em;
  text-transform:uppercase;margin-right:8px}
.practice-line a{color:var(--accent);text-decoration:none;border-bottom:1px solid var(--line2);
  font-weight:600}
.practice-line a:hover{border-bottom-color:var(--accent)}

.practice{margin:30px 0 0;background:var(--surface);border:1px solid var(--line);
  border-left:3px solid var(--accent);border-radius:5px;padding:20px 22px 18px;
  box-shadow:var(--shadowSm)}
.practice .h2{margin:0 0 6px;font-size:1.22rem}
.practice-note{margin:0 0 14px;color:var(--mut);font-size:.9rem;max-width:62ch}
.practice-list{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.practice-list li{margin:0}
.practice-list a{display:inline-flex;align-items:center;gap:7px;background:var(--accentSoft);
  color:var(--accent);border:1px solid var(--accent);border-radius:3px;padding:6px 13px;
  font:700 .84rem/1.3 ui-sans-serif,system-ui,sans-serif;text-decoration:none}
.practice-list a::after{content:"▶";font-size:.7rem;opacity:.8}
.practice-list a:hover{filter:brightness(1.05)}
.practice-foot{margin:14px 0 0;font-size:.86rem}
.practice-foot a{color:var(--fg2);text-decoration:none;border-bottom:1px solid var(--line2)}
.practice-foot a:hover{color:var(--accent);border-bottom-color:var(--accent)}

details.sec{background:var(--surface);border:1px solid var(--line);
  border-left:3px solid hsl(var(--h) 58% 46%);border-radius:5px;margin:0 0 12px;
  box-shadow:var(--shadowSm);overflow:hidden}
details.sec>summary{cursor:pointer;padding:15px 18px;font:700 1.12rem/1.38 var(--font-head);
  list-style:none;display:flex;align-items:center;gap:13px}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:hsl(var(--h) 52% 42%);font:400 1.45rem/1 ui-sans-serif,system-ui;
  margin-left:auto;transition:transform .16s ease}
details[open]>summary::after{content:"\\2212"}
details.sec>summary .n{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:3px;
  background:hsl(var(--h) 55% 48%);color:#fff;font:800 .8rem/1 ui-sans-serif,system-ui,sans-serif}
details.sec>summary .tt{flex:1;min-width:0}
.sec-body{padding:2px 20px 20px;font-size:1rem}
details.recall{border-left-color:var(--rose);background:linear-gradient(180deg,var(--roseSoft),var(--surface) 42%)}
details.recall>summary::after{color:var(--rose)}
details.recall>summary .n{background:var(--rose)}
details.trap{border-left-color:var(--warn);background:linear-gradient(180deg,var(--warnSoft),var(--surface) 42%)}
details.trap>summary::after{color:var(--warn)}
details.trap>summary .n{background:var(--warn)}

/* Key terms: mint uses soft chips, slate uses an amber colour. Neither uses
   the old highlighter-band background or extra-heavy bold weight. */
.sec-body strong,.hit mark,.hl{color:inherit;font-weight:inherit}
:root .sec-body strong,:root .hit mark,:root .hl,
html[data-theme="mint"] .sec-body strong,html[data-theme="mint"] .hit mark,html[data-theme="mint"] .hl{
  background:var(--chip);padding:.05em .38em;border-radius:5px;font-weight:400;
  -webkit-box-decoration-break:clone;box-decoration-break:clone}
html[data-theme="slate"] .sec-body strong,html[data-theme="slate"] .hit mark,html[data-theme="slate"] .hl{
  color:var(--accent);background:transparent;font-weight:500}
.sec-body h3{font:700 1.05rem/1.45 var(--font-head);margin:22px 0 8px}
.sec-body h4{font:700 .96rem/1.45 ui-sans-serif,system-ui,sans-serif;margin:18px 0 6px;color:var(--fg2);
  letter-spacing:.01em}
.sec-body ul,.sec-body ol{padding-left:1.3rem;margin:.55rem 0}
.sec-body li{margin:.32rem 0}
.sec-body li>ul,.sec-body li>ol{margin:.22rem 0}
.sec-body p{margin:.6rem 0}
.sec-body blockquote{margin:.8rem 0;padding:.65rem 1.1rem;border-left:3px solid var(--accent);
  background:var(--accentSoft);border-radius:0 6px 6px 0;color:var(--fg2);font-style:italic}
.sec-body code{background:var(--accentSoft);color:var(--accent);padding:.1em .38em;border-radius:4px;
  font:.87em ui-monospace,SFMono-Regular,Menlo,monospace}
.sec-body hr{border:0;border-top:1px solid var(--line);margin:20px 0}

.tablewrap{overflow-x:auto;margin:.9rem 0;border:1px solid var(--line);border-radius:5px;background:var(--surface)}
table{border-collapse:collapse;width:100%;font-size:.93rem}
th,td{padding:9px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
thead th{background:var(--accentSoft);color:var(--accent);font-weight:800;letter-spacing:.03em;
  border-bottom:2px solid var(--accent);font-family:ui-sans-serif,system-ui,sans-serif;font-size:.86rem}
tbody tr:last-child td{border-bottom:0}
tbody tr:nth-child(even) td{background:var(--surface2)}

/* ---------- chapter nav ---------- */
.pagenav{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:36px 0 0}
.pagenav a{display:block;padding:15px 18px;border:1px solid var(--line);border-radius:5px;
  text-decoration:none;color:inherit;background:var(--surface);box-shadow:var(--shadowSm);
  transition:border-color .14s ease,background .14s ease}
.pagenav a:hover{border-color:var(--accent);background:var(--accentSoft)}
.pagenav .dir{font-size:.7rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--mut);
  font-family:ui-sans-serif,system-ui,sans-serif}
.pagenav strong{display:block;font:700 1.02rem/1.4 var(--font-head);margin-top:4px}
.pagenav .next{text-align:right}

/* ---------- search results ---------- */
.hit{background:var(--surface);border:1px solid var(--line);border-radius:5px;padding:15px 18px;margin:0 0 9px;
  box-shadow:var(--shadowSm)}
.hit a{text-decoration:none;font-weight:700}
.hit .path{font-size:.75rem;color:var(--mut);margin-bottom:5px;letter-spacing:.03em;
  font-family:ui-sans-serif,system-ui,sans-serif;text-transform:uppercase;font-weight:700}
.hit .snippet{margin-top:6px;color:var(--fg2);font-size:.95rem}
.hit mark{padding:0 .05em}

/* ---------- empty ---------- */
.empty{text-align:center;padding:56px 20px;color:var(--mut)}
.empty .big{font-size:2.4rem;margin-bottom:10px}
.empty h3{color:var(--fg);margin:0 0 6px;font:700 1.2rem/1.3 var(--font-head)}

/* ---------- scroll to top ---------- */
.to-top{position:fixed;right:20px;bottom:20px;z-index:40;width:44px;height:44px;border-radius:50%;
  display:grid;place-items:center;padding:0;cursor:pointer;
  font:700 1.1rem/1 ui-sans-serif,system-ui,sans-serif;
  color:var(--accentInk);background:var(--accent);border:1px solid var(--accent);
  box-shadow:var(--shadow);opacity:0;transform:translateY(10px) scale(.9);pointer-events:none;
  transition:opacity .18s ease,transform .18s ease,background .14s ease}
.to-top.show{opacity:1;transform:none;pointer-events:auto}
.to-top:hover{background:var(--accent2);border-color:var(--accent2)}
.to-top:active{transform:scale(.94)}
@media (max-width:640px){
  .to-top{right:14px;bottom:14px;width:40px;height:40px}
}

/* ---------- footer ---------- */
.footer{border-top:3px double var(--line2);margin-top:48px;padding:22px 0 8px;color:var(--mut);font-size:.8rem;
  display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;
  font-family:ui-sans-serif,system-ui,sans-serif;letter-spacing:.04em}

@media (max-width:640px){
  body{font-size:17px}
  .pagenav{grid-template-columns:1fr}
  .pagenav .next{text-align:left}
  .toc{top:48px}
  .chapter-card .arts{display:none}
  .hero{padding:28px 16px 26px}
  .stats{grid-template-columns:1fr 1fr}
  .stat:nth-child(2n){border-right:0}
  .stat{border-bottom:1px solid var(--line)}
}

@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  *{transition-duration:.01ms !important;animation-duration:.01ms !important}
}

@media print{
  .topbar,#bar,.toc,.toolbar,.pagenav,.search,.footer,button{display:none !important}
  body{background:#fff;color:#000;font-size:12pt}
  .hero{background:none;padding:0 0 12pt}
  .hero .rule{border-color:#000}
  details.sec{break-inside:avoid;border:1px solid #ccc;box-shadow:none}
  details.sec>summary{background:#f4f2ec}
  .sec-body{padding:0 12px 12px}
}

/* ---------- study modes (Phase 1) ---------- */
.due-count{font:700 .72rem ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--rose);background:var(--roseSoft);border:1px solid var(--rose);border-radius:20px;padding:2px 8px;margin-left:6px}
.due-card{border-left:3px solid var(--rose)}
body.skim .sec-body li,body.skim .sec-body p{color:transparent!important}
body.skim .sec-body strong{color:var(--rose)!important}
body.skim .sec-body table,body.skim .sec-body td,body.skim .sec-body th{opacity:.3}
body.focus .topbar,body.focus .sidebar,body.focus .footer,body.focus .toc,body.focus .toolbar,body.focus .hero,body.focus .to-top{display:none!important}
body.focus main{max-width:900px;padding-top:24px}
.icon-btn[aria-pressed=true]{background:var(--accentSoft);color:var(--accent);border-color:var(--accent)}
.overlay{position:fixed;inset:0;z-index:40;background:#17231dd1;display:grid;place-items:center;padding:20px;backdrop-filter:blur(4px)}
.overlay[hidden]{display:none}
.modal{position:relative;background:var(--surface);border:1px solid var(--line);border-radius:6px;width:min(560px,100%);padding:32px 34px;box-shadow:var(--shadow)}
.close-button{position:absolute;right:12px;top:8px;border:0;background:none;color:var(--mut);font-size:26px;cursor:pointer}
.recall-modal h2{font:600 1.7rem/1.3 var(--font-head);color:var(--fg);margin:0 0 18px}
.recall-back{background:var(--bg2);border-left:3px solid var(--rose);padding:14px 16px;font-size:.95rem;color:var(--fg)}
.flash-controls{display:flex;gap:8px;justify-content:space-between;margin-top:20px;flex-wrap:wrap}
`;
