// 極簡打包器:把引擎(v2/*.ts)與經典小人(ClassicAvatar.tsx,V1)轉成瀏覽器可執行的單一腳本。
// 不用 esbuild(專案沒有),直接用 typescript 的 transpileModule + CommonJS 包裝。
// react-native-svg 換成「回傳 SVG 字串」的 shim,所以 V1 也能在網頁裡即時渲染。
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const srcRoot = join(root, 'src');

const SHIM = `
const __attr = (k) => ({ strokeWidth:'stroke-width', strokeLinecap:'stroke-linecap', strokeLinejoin:'stroke-linejoin', fillOpacity:'fill-opacity', strokeOpacity:'stroke-opacity', strokeDasharray:'stroke-dasharray', clipPath:'clip-path' }[k] || k);
const __mk = (name) => (props) => {
  const { children, key, ...rest } = props || {};
  const a = Object.entries(rest).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ' ' + __attr(k) + '="' + String(v).replace(/"/g, '&quot;') + '"').join('');
  const inner = (children || []).join('');
  return '<' + name + a + '>' + inner + '</' + name + '>';
};
const Svg = __mk('svg');
const __h = (type, props, ...kids) => {
  const children = kids.flat(Infinity).filter((x) => x !== false && x != null && x !== true);
  return type({ ...(props || {}), children });
};
const __Fragment = (p) => p.children.join('');
const __shims = {
  'react-native-svg': { __esModule: true, default: Svg, Svg, G: __mk('g'), Path: __mk('path'), Circle: __mk('circle'), Ellipse: __mk('ellipse'), Rect: __mk('rect'), Defs: __mk('defs'), ClipPath: __mk('clipPath') },
};
`;

const exts = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
function resolveFile(from, spec) {
  let base;
  if (spec.startsWith('@/')) base = join(srcRoot, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const e of exts) {
    const p = base + e;
    if (existsSync(p) && !p.endsWith(sep) && /\.[tj]sx?$/.test(p)) return p;
  }
  throw new Error(`找不到模組 ${spec}(從 ${from})`);
}
const idOf = (p) => relative(root, p).split(sep).join('/');

/** entries:絕對路徑陣列;回傳完整腳本字串 */
export function bundle(entries) {
  const mods = {};
  const visit = (file) => {
    const id = idOf(file);
    if (mods[id]) return id;
    mods[id] = '';
    const src = readFileSync(file, 'utf8');
    const out = ts.transpileModule(src, {
      fileName: file,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.React,
        jsxFactory: '__h',
        jsxFragmentFactory: '__Fragment',
        isolatedModules: true,
        removeComments: false,
      },
    }).outputText;
    const code = out.replace(/require\((["'])(.+?)\1\)/g, (m, q, spec) => {
      if (spec === 'react-native-svg') return `__shims['react-native-svg']`;
      const f = resolveFile(file, spec);
      if (!f) throw new Error(`不支援的外部模組:${spec}(${id})`);
      return `__r(${JSON.stringify(visit(f))})`;
    });
    mods[id] = code;
    return id;
  };
  const ids = entries.map(visit);
  const defs = Object.entries(mods)
    .map(([id, code]) => `${JSON.stringify(id)}: function(module, exports, __r) {\n${code}\n}`)
    .join(',\n');
  return `${SHIM}
const __defs = {\n${defs}\n};
const __cache = {};
function __r(id) {
  if (__cache[id]) return __cache[id].exports;
  const m = { exports: {} };
  __cache[id] = m;
  __defs[id](m, m.exports, __r);
  return m.exports;
}
window.__AV = {${ids.map((id) => `${JSON.stringify(id)}: __r(${JSON.stringify(id)})`).join(',')}};
`;
}
