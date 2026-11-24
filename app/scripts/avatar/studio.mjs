// Avatar Studio:產生 assets/avatar/studio/index.html(互動頁)與 sheets/*.png(固定測試矩陣)。
// 執行:npm run avatar:studio    之後用瀏覽器開 app/assets/avatar/studio/index.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { bundle } from './studio/bundle.mjs';
import { buildScene, paletteFor } from '../../src/lib/avatar/v2/scene.ts';
import { sceneToSvg } from '../../src/lib/avatar/v2/svg.ts';
import { DEFAULT_INPUT } from '../../src/lib/avatar/v2/params.ts';
import { MATRICES, randomCharacters } from '../../src/lib/avatar/v2/matrix.ts';
import { yearsToStage } from '../../src/lib/capture.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(root, 'assets', 'avatar', 'studio');
const sheets = join(out, 'sheets');
mkdirSync(sheets, { recursive: true });

// ───────── 1. 互動頁 ─────────
const entries = [
  'src/lib/avatar/v2/scene.ts',
  'src/lib/avatar/v2/svg.ts',
  'src/lib/avatar/v2/params.ts',
  'src/lib/avatar/v2/matrix.ts',
  'src/lib/avatar/classic/ClassicAvatar.tsx',
  'src/lib/capture.ts',
].map((p) => join(root, p));
const script = bundle(entries);
const ui = readFileSync(join(here, 'studio', 'ui.js'), 'utf8');
const html = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Avatar Studio</title>
<style>
:root{color-scheme:light dark;--bg:#fafaf8;--fg:#1d1b22;--mut:#6b6674;--card:#fff;--line:#dcd8e2;--acc:#7c3aed}
@media (prefers-color-scheme:dark){:root{--bg:#17151c;--fg:#ece9f2;--mut:#9d98a8;--card:#201d28;--line:#35313f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,"Noto Sans TC",sans-serif}
#app{display:flex;min-height:100vh}.side{width:300px;flex:none;padding:14px 16px;border-right:1px solid var(--line);background:var(--card);overflow:auto;max-height:100vh;position:sticky;top:0}
.side h1{font-size:18px;margin:0 0 10px}.side h2{font-size:13px;margin:14px 0 6px;color:var(--mut)}
.ctl{display:grid;grid-template-columns:1fr 90px 30px;align-items:center;gap:6px;margin:3px 0;font-size:12px}.ctl.chk{display:flex;gap:8px}
.ctl select{grid-column:2/4}.ctl output{text-align:right;color:var(--mut)}
textarea{width:100%;font:11px/1.35 ui-monospace,monospace;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px}
.btns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}button{font:inherit;padding:5px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.main{flex:1;min-width:0}.tabs{display:flex;gap:4px;padding:10px 14px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:2;flex-wrap:wrap}
.tabs button.on{background:var(--acc);color:#fff;border-color:var(--acc)}.body{padding:14px}
.row{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}.row.wrap{gap:10px}.row.sizes{align-items:flex-end;margin-bottom:10px}
.tile{margin:0;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px;text-align:center}.tile svg{display:block;margin:0 auto;max-width:100%;height:auto}
.tile.mx svg{display:inline-block}.tile figcaption{font-size:11px;color:var(--mut);margin-top:4px}.tile.sm{padding:4px}
h3{margin:16px 0 6px;font-size:13px;color:var(--mut)}.bar{display:flex;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap}.parts{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px;font-size:12px}
.info{font-size:11px;color:var(--mut);white-space:pre-wrap}.soon{width:360px;height:420px;display:grid;place-items:center;color:var(--mut)}.note{color:var(--mut)}
@media (max-width:760px){#app{flex-direction:column}.side{width:auto;max-height:none;position:static}}
</style></head><body><div id="app"></div>
<script>${script}</script>
<script>${ui}</script></body></html>`;
writeFileSync(join(out, 'index.html'), html);
console.log('studio html:', Math.round(html.length / 1024), 'KB');

// ───────── 2. 固定測試矩陣 PNG ─────────
let n = 0;
const norm = (patch) => {
  const inp = { ...DEFAULT_INPUT, years: 25, ...patch };
  inp.age = yearsToStage(inp.years);
  return inp;
};
const inner = (inp, idp) => {
  const s = sceneToSvg(buildScene(inp), paletteFor(inp), { idPrefix: idp });
  return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TW = 250; // 每格寬
const TH = 350;

function sheetSvg(title, rows) {
  const cols = Math.max(...rows.map((r) => r.cells.length));
  const W = cols * TW + 20;
  let y = 44;
  const body = [`<rect width="${W}" height="100%" fill="#F4F1EC"/>`, `<text x="12" y="28" font-size="20" fill="#1d1b22" font-family="sans-serif" font-weight="bold">${esc(title)}</text>`];
  for (const r of rows) {
    if (r.title) {
      body.push(`<text x="12" y="${y + 14}" font-size="14" fill="#6b6674" font-family="sans-serif">${esc(r.title)}</text>`);
      y += 22;
    }
    r.cells.forEach((c, i) => {
      body.push(`<svg x="${10 + i * TW}" y="${y}" width="${TW - 6}" height="${TH - 28}" viewBox="0 90 1000 1400">${inner(c.inp, `s${n++}_`)}</svg>`);
      body.push(`<text x="${10 + i * TW + (TW - 6) / 2}" y="${y + TH - 10}" font-size="13" fill="#6b6674" text-anchor="middle" font-family="sans-serif">${esc(c.label)}</text>`);
    });
    y += TH;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y + 6}" viewBox="0 0 ${W} ${y + 6}">${body.join('')}</svg>`;
}
const png = (svg, name) => {
  const r = new Resvg(svg, { fitTo: { mode: 'original' } }).render();
  writeFileSync(join(sheets, name), r.asPng());
};

for (const m of MATRICES) {
  const rows = m.rows.map((r) => ({
    title: r.title,
    cells: r.cases.map((c) => ({ label: c.label, inp: norm({ ...m.base, ...(r.base ?? {}), ...c.patch }) })),
  }));
  png(sheetSvg(m.title, rows), `${m.id}.png`);
}
const chars = randomCharacters(24, 7).map((inp, i) => ({ label: `#${i + 1} g${inp.gender} ${inp.years}歲 o${inp.outfit} h${inp.hair}`, inp: norm(inp) }));
png(sheetSvg('10. 交互組合(隨機 24 人,種子 7)', [0, 1, 2, 3].map((k) => ({ cells: chars.slice(k * 6, k * 6 + 6) }))), 'contact.png');

// 縮圖:32 / 48 / 64 px(以 PNG 實際縮小,檢查小尺寸是否仍可辨識)
{
  const sizes = [32, 48, 64];
  const picks = [norm({ gender: 0 }), norm({ gender: 7, outfit: 1 }), norm({ gender: 3, hair: 4, years: 60 }), norm({ gender: 5, build: 1, hair: 3 }), norm({ gender: 1, years: 10, hair: 1 }), norm({ gender: 6, glasses: true, outfit: 5 })];
  const cell = 90;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${picks.length * cell + 20}" height="${sizes.length * 100 + 20}"><rect width="100%" height="100%" fill="#F4F1EC"/>`;
  sizes.forEach((px, r) => picks.forEach((inp, c) => {
    svg += `<svg x="${10 + c * cell}" y="${10 + r * 100}" width="${(px * 1000) / 1400}" height="${px}" viewBox="0 90 1000 1400">${inner(inp, `t${n++}_`)}</svg>`;
  }));
  svg += '</svg>';
  const r = new Resvg(svg, { fitTo: { mode: 'zoom', value: 3 } }).render();
  writeFileSync(join(sheets, 'thumbs.png'), r.asPng());
}
console.log('sheets:', MATRICES.length + 2, '張 →', sheets);

// 主視覺:基礎男 / 中性 / 女(給驗收看)
{
  const picks = [
    { label: '男 g0 · T 恤長褲 · 短髮', inp: norm({ gender: 0, outfit: 2, hair: 2 }) },
    { label: '中間 g3 · 休閒 · 油頭', inp: norm({ gender: 3, outfit: 4, hair: 3, topHue: 6, topLight: 0 }) },
    { label: '女 g7 · 休閒裙 · 長髮', inp: norm({ gender: 7, outfit: 3, hair: 4, topHue: 4, topLight: 1, botHue: 1 }) },
    { label: '女 g6 · 禮服 · 短髮', inp: norm({ gender: 6, outfit: 5, hair: 2, topHue: 13, topLight: 1, hairColor: 3, glasses: true }) },
  ];
  const W = picks.length * 360 + 20;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="560"><rect width="100%" height="100%" fill="#F4F1EC"/>`;
  picks.forEach((p, i) => {
    svg += `<svg x="${10 + i * 360}" y="8" width="350" height="490" viewBox="0 90 1000 1400">${inner(p.inp, `h${n++}_`)}</svg>`;
    svg += `<text x="${10 + i * 360 + 175}" y="535" font-size="16" fill="#6b6674" text-anchor="middle" font-family="sans-serif">${esc(p.label)}</text>`;
  });
  svg += '</svg>';
  writeFileSync(join(sheets, 'hero.png'), new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng());
}
