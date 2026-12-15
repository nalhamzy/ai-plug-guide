// The whole stylesheet, inlined in every page (kept under 15 KB). System fonts only.
export const CSS = `
:root{--bg:#f7f8f6;--card:#fff;--ink:#16211c;--muted:#56645d;--line:#dde3df;--acc:#0b6e52;--acc-soft:#dff2ea;--code:#f0f3f1;--warn:#8a4b00;--warn-soft:#fdf0dc;--bad:#a12626;--bad-soft:#fbe4e4;--focus:#e89b00;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#0d1512;--card:#14201b;--ink:#e6eeea;--muted:#9bb0a6;--line:#25382f;--acc:#5fd3a8;--acc-soft:#143a2d;--code:#0a110e;--warn:#f0b35c;--warn-soft:#3a2a10;--bad:#ff9a9a;--bad-soft:#421b1b}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:12px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
a{color:var(--acc)}
a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.wrap{max-width:880px;margin:0 auto;padding:0 16px}
.skip{position:absolute;left:-999px}.skip:focus{left:8px;top:8px;background:var(--card);padding:8px;z-index:9}
.top{border-bottom:1px solid var(--line);background:var(--card)}
.top-in{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;min-height:54px;flex-wrap:wrap;padding-top:6px;padding-bottom:6px}
.brand{font-weight:800;text-decoration:none;color:var(--ink);display:flex;align-items:center;gap:8px;letter-spacing:-.01em}
.brand svg{width:26px;height:26px;flex:none}
.nav{display:flex;gap:4px 14px;font-size:15px;flex-wrap:wrap}.nav a{text-decoration:none;padding:4px 0}
main{padding:10px 0 36px}
h1{font-size:1.6rem;line-height:1.2;margin:.45em 0 .3em;letter-spacing:-.015em}
h2{font-size:1.22rem;line-height:1.25;margin:1.9em 0 .5em;letter-spacing:-.01em}
h3{font-size:1.04rem;margin:1.3em 0 .35em}
p{margin:.55em 0}
ul,ol{padding-left:1.3em;margin:.5em 0}li{margin:.3em 0}
.lead{font-size:1.06rem}
.muted{color:var(--muted)}.small{font-size:.875rem}
.crumbs{font-size:.85rem;color:var(--muted);margin-top:8px}.crumbs a{color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:12px 0}
.card>h3:first-child,.card>h2:first-child{margin-top:0}
.badge{display:inline-block;font-size:.75rem;font-weight:700;border-radius:999px;padding:1px 9px;border:1px solid var(--line);vertical-align:middle;white-space:nowrap}
.badge.off{background:var(--acc-soft);color:var(--acc);border-color:transparent}
.badge.com{background:var(--warn-soft);color:var(--warn);border-color:transparent}
.badge.in{background:var(--code);color:var(--muted)}
.check{border-left:4px solid var(--acc)}
.check.warn{border-left-color:var(--warn)}.check.bad{border-left-color:var(--bad)}
.check ul{list-style:none;padding:0;margin:.3em 0}.check li{padding-left:1.5em;position:relative}
.check li::before{content:"";position:absolute;left:.2em;top:.55em;width:.6em;height:.6em;border-radius:50%;background:var(--acc)}
.check li.warn::before{background:var(--warn)}.check li.bad::before{background:var(--bad)}.check li.none::before{background:var(--line)}
table{border-collapse:collapse;width:100%;font-size:.94rem}
th,td{text-align:left;padding:7px 10px 7px 0;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:600;color:var(--muted);font-size:.84rem}
.facts{table-layout:fixed}.facts th{width:9.5em;font-size:.9rem}.facts td{overflow-wrap:anywhere}
.scroll{overflow-x:auto}
code{font:.9em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--code);padding:1px 5px;border-radius:5px;overflow-wrap:anywhere}
.codebox{position:relative;margin:.5em 0}
.codebox pre{margin:0;background:var(--code);border:1px solid var(--line);border-radius:10px;padding:12px 14px;overflow-x:auto;font:.86rem/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;tab-size:2}
.codebox pre code{background:none;padding:0;font:inherit;overflow-wrap:normal}
.js .codebox pre{padding-right:64px}
.copy{display:none;position:absolute;top:6px;right:6px;font:600 .78rem system-ui,sans-serif;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:7px;padding:4px 9px;cursor:pointer}
.js .copy{display:block}
.steps>li{margin:.6em 0}
.src{font-size:.85rem;color:var(--muted);margin:.5em 0 0}.src a{color:var(--muted)}
.jump{display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:.6em 0;list-style:none}
.jump li{margin:0}
.jump a,.chip{display:inline-block;text-decoration:none;border:1px solid var(--line);background:var(--card);border-radius:999px;padding:5px 13px;font-size:.92rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(245px,1fr));gap:10px;padding:0;margin:12px 0;list-style:none}
.grid li{margin:0}
.tile{display:block;height:100%;text-decoration:none;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 14px}
.tile b{color:var(--acc);display:block}
.tile span{font-size:.86rem;color:var(--muted);display:block;margin-top:2px}
.tile:hover{border-color:var(--acc)}
.search{width:100%;font:inherit;padding:11px 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink)}
.faq dt{font-weight:700;margin-top:1em}.faq dd{margin:.25em 0 0;overflow-wrap:anywhere}
details{margin:.6em 0}summary{cursor:pointer;font-weight:600}
.note{background:var(--warn-soft);border-radius:10px;padding:10px 14px;margin:12px 0}
.lead-box{border:1px solid var(--acc);background:var(--acc-soft)}
.ad{min-height:280px;margin:18px 0}
.foot{border-top:1px solid var(--line);padding:18px 0 28px;font-size:.87rem;color:var(--muted)}
.foot nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin-bottom:10px}
.dot{display:inline-block;width:.6em;height:.6em;border-radius:50%;background:var(--acc);margin-right:.45em}
.dot.warn{background:var(--warn)}.dot.bad{background:var(--bad)}.dot.none{background:var(--line)}
[hidden]{display:none!important}
@media (min-width:720px){h1{font-size:1.95rem}.cols{display:grid;grid-template-columns:1fr 1fr;gap:0 28px}}
@media (max-width:560px){.facts th,.facts td{display:block;width:auto;padding-right:0}.facts th{border-bottom:0;padding-bottom:0}.facts td{padding-top:2px}th,td{padding-right:8px}}
@media print{.top,.foot,.copy,.ad{display:none}}
`;
