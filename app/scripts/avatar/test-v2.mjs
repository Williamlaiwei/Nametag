// Avatar V2 回歸測試。執行:npm run avatar:test-v2
// 守住的性質:共同拓樸(性別 0–7 路徑結構一致)、無 NaN、顏色角色齊全、頭髮貼著頭骨、
// 不會因缺素材而空白、換色不重算幾何(快取)、32px 縮圖仍有內容、畫面不被裁切。
import { Resvg } from '@resvg/resvg-js';
import { buildScene, paletteFor, US_STYLE } from '../../src/lib/avatar/v2/scene.ts';
import { sceneToSvg } from '../../src/lib/avatar/v2/svg.ts';
import { DEFAULT_INPUT, OUTFIT_TABLE, convertOutfitIndex, outfitId, derive } from '../../src/lib/avatar/v2/params.ts';
import { MATRICES, randomCharacters } from '../../src/lib/avatar/v2/matrix.ts';
import { yearsToStage } from '../../src/lib/capture.ts';

let fails = 0;
let checks = 0;
const ok = (cond, msg) => {
  checks++;
  if (!cond) {
    fails++;
    console.log('FAIL', msg);
  }
};
const norm = (patch) => {
  const i = { ...DEFAULT_INPUT, years: 25, ...patch };
  i.age = yearsToStage(i.years);
  return i;
};
const walk = (n, fn) => {
  fn(n);
  if (n.k === 'g') n.kids.forEach((k) => walk(k, fn));
};
const signature = (sc) =>
  sc.parts
    .map((p) => {
      const sig = [];
      walk(p.node, (n) => {
        if (n.k === 'p') sig.push((n.d.match(/[MLCZ]/g) || []).join(''));
        else sig.push(n.clip ? 'g+' : 'g');
      });
      return `${p.id}:${sig.join(',')}`;
    })
    .join('|');

// 1. 共同拓樸:同一件衣服、同一髮型,性別 0–7 的零件順序與路徑結構完全一致
for (const hair of [0, 1, 2, 3, 4]) {
  for (const oid of ['tank', 'tee_shorts', 'long_pants', 'formal']) {
    const sigs = new Set();
    for (let g = 0; g < 8; g++) {
      const female = g >= 4;
      const idx = (female ? OUTFIT_TABLE.female : OUTFIT_TABLE.male).indexOf(oid);
      const sc = buildScene(norm({ gender: g, hair, outfit: idx }));
      sigs.add(signature(sc));
    }
    ok(sigs.size === 1, `性別 0–7 拓樸一致(hair ${hair}, ${oid}),實際 ${sigs.size} 種`);
  }
}

// 2. 全矩陣 + 隨機角色:無 NaN、顏色角色齊全、不缺零件
const cases = [];
for (const m of MATRICES) for (const r of m.rows) for (const c of r.cases) cases.push(norm({ ...m.base, ...(r.base ?? {}), ...c.patch }));
cases.push(...randomCharacters(300, 11).map((i) => norm(i)));
let nan = 0;
let missingRole = 0;
for (const inp of cases) {
  const sc = buildScene(inp);
  const pal = paletteFor(inp);
  ok(sc.missing.length === 0, `缺少零件:${sc.missing.join(',')} ${JSON.stringify(inp)}`);
  for (const p of sc.parts) {
    walk(p.node, (n) => {
      if (n.k === 'g') {
        if (n.clip && /NaN|undefined|Infinity/.test(n.clip)) nan++;
        return;
      }
      if (/NaN|undefined|Infinity/.test(n.d)) nan++;
      for (const r of [n.fill, n.stroke]) if (r && r !== 'none' && !(r in pal)) missingRole++;
    });
  }
}
ok(nan === 0, `路徑含 NaN/undefined:${nan}`);
ok(missingRole === 0, `缺少顏色角色:${missingRole}`);
console.log(`矩陣 + 隨機 ${cases.length} 個角色檢查完成`);

// 3. 頭髮貼著頭骨:前髮的所有點都在頭部包圍盒附近(不浮空、不跑到身體)
{
  let bad = 0;
  for (const inp of cases) {
    if (inp.hair === 0) continue;
    const sc = buildScene(inp);
    const { Hh, cx, top } = sc.rig;
    const part = sc.parts.find((p) => p.id === 'hair.front');
    if (!part) {
      bad++;
      continue;
    }
    walk(part.node, (n) => {
      if (n.k !== 'p' || n.stroke === 'ink' === false) return;
      const nums = (n.d.match(/-?\d*\.?\d+/g) || []).map(Number);
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const dx = Math.abs(nums[i] - cx) / Hh;
        const dy = (nums[i + 1] - top) / Hh;
        if (dx > 0.78 || dy < -0.35 || dy > 1.1) bad++;
      }
    });
  }
  ok(bad === 0, `頭髮前髮超出頭部範圍的點:${bad}`);
}

// 4. 頭身比:年紀、身高、性別真的改變頭身比(不是永遠同一個)
{
  const hr = (p) => derive(norm(p), US_STYLE).headRatio;
  ok(hr({ years: 5 }) < hr({ years: 25 }) - 0.8, '5 歲頭身比應明顯小於成人');
  ok(hr({ height: 1 }) > hr({ height: 0 }) + 0.5, '高個子頭身比應大於矮個子');
  ok(hr({ gender: 0 }) > hr({ gender: 7 }), '男性頭身比略大於女性');
  const ratios = new Set(cases.map((c) => Math.round(derive(c, US_STYLE).headRatio * 10)));
  ok(ratios.size > 12, `頭身比多樣性不足:${ratios.size}`);
}

// 5. 臉部與胖瘦聯動
{
  const d0 = derive(norm({ build: 0 }), US_STYLE);
  const d1 = derive(norm({ build: 1 }), US_STYLE);
  ok(d1.faceWidth > d0.faceWidth && d1.jawWidth > d0.jawWidth && d1.neckWidth > d0.neckWidth && d1.cheekVolume > d0.cheekVolume, '胖瘦要影響臉寬、下顎、脖子、臉頰');
  const a = buildScene(norm({ build: 0 })).rig.face.outline;
  const b = buildScene(norm({ build: 1 })).rig.face.outline;
  ok(Math.max(...b.map((p) => p[0])) > Math.max(...a.map((p) => p[0])) + 0.03, '胖的臉輪廓應該更寬');
}

// 6. 服裝語意:性別切換保持「同一件衣服」
{
  let bad = 0;
  for (let i = 0; i < 6; i++) {
    const id = outfitId(i, false);
    const f = convertOutfitIndex(i, false, true);
    const back = convertOutfitIndex(f, true, false);
    if (OUTFIT_TABLE.female.includes(id) && outfitId(f, true) !== id) bad++;
    if (OUTFIT_TABLE.male.includes(outfitId(f, true)) && outfitId(back, false) !== outfitId(f, true)) bad++;
  }
  ok(bad === 0, `服裝語意轉換錯誤:${bad}`);
}

// 7. 幾何與顏色分離:只換顏色時拿到同一份場景(快取命中)
{
  const a = buildScene(norm({ topHue: 3, botHue: 5, skin: 1, hairColor: 2 }));
  const b = buildScene(norm({ topHue: 9, botHue: 12, skin: 8, hairColor: 7 }));
  ok(a === b, '只換色不該重新計算幾何');
  const c = buildScene(norm({ outfit: 3 }));
  ok(a !== c, '換服裝要重新計算幾何');
}

// 8. 渲染:不被裁切、32px 縮圖仍有內容、黑白衣服有細節
{
  const edge = (inp) => {
    const sc = buildScene(inp);
    const svg = sceneToSvg(sc, paletteFor(inp));
    const img = new Resvg(svg, { fitTo: { mode: 'width', value: 500 } }).render();
    const { width: W, height: H, pixels: px } = img;
    let top = 0;
    let bottom = 0;
    let left = 0;
    let right = 0;
    for (let x = 0; x < W; x++) {
      if (px[x * 4 + 3] > 8) top++;
      if (px[((H - 1) * W + x) * 4 + 3] > 8) bottom++;
    }
    for (let y = 0; y < H; y++) {
      if (px[y * W * 4 + 3] > 8) left++;
      if (px[(y * W + W - 1) * 4 + 3] > 8) right++;
    }
    return { top, bottom, left, right };
  };
  let clipped = 0;
  for (const inp of [norm({ height: 1, hair: 3, gender: 0, build: 1 }), norm({ height: 1, hair: 4, gender: 7 }), norm({ height: 0, years: 5 }), norm({ build: 1, figure: 3, gender: 0 }), norm({ build: 1, figure: 3, gender: 7, outfit: 5 })]) {
    const e = edge(inp);
    if (e.top || e.left || e.right) clipped++;
  }
  ok(clipped === 0, `人物被畫布邊緣裁切:${clipped} 個`);

  const alpha = (inp, w) => {
    const svg = sceneToSvg(buildScene(inp), paletteFor(inp));
    const img = new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render();
    let n = 0;
    for (let i = 3; i < img.pixels.length; i += 4) if (img.pixels[i] > 8) n++;
    return n;
  };
  ok(alpha(norm({}), 23) > 150, '32px 縮圖內容太少');

  // 黑、白衣服要有可辨識的陰影 / 高光
  const lum = (h) => {
    const n = parseInt(h.slice(1), 16);
    return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  };
  for (const [hue, light, name] of [[0, 0, '黑'], [2, 0, '白'], [3, 1, '亮紅'], [6, 0, '暗綠']]) {
    const pal = paletteFor(norm({ topHue: hue, topLight: light }));
    const dShade = Math.abs(lum(pal['top.base']) - lum(pal['top.shade']));
    const dHi = Math.abs(lum(pal['top.hi']) - lum(pal['top.base']));
    ok(dShade >= 8, `${name}色:陰影與底色亮度差太小(${dShade.toFixed(1)})`);
    ok(dHi >= 5 || name === '白' || lum(pal['top.base']) > 235, `${name}色:高光與底色亮度差太小(${dHi.toFixed(1)})`);
  }
}

console.log(`\n${checks - fails}/${checks} 項通過`);
process.exit(fails ? 1 : 0);
