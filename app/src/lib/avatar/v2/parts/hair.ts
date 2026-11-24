// 頭髮:以「頭骨」為座標基準(臉輪廓 + 髮際線 + 太陽穴),不是整個人物畫布。
// 外緣 = 頭骨輪廓往外長出厚度、內緣 = 髮際線,所以臉寬、頭大小、年紀、性別改變時頭髮自動貼合。
// 零件:hair.back 後髮、hair.scalp 頭皮底色、hair.front 前髮、hair.bangs 瀏海、hair.side 側髮、hair.highlight 高光。
import { clamp, lerp, smooth, type CPt } from '../geom.ts';
import { halfWidthAt } from '../rig.ts';
import type { Derived, Node, Part, Rig } from '../types.ts';
import { G_, P_, stroke, type Ctx } from './util.ts';

type UPt = [number, number] | [number, number, number];

export function hair(rig: Rig, d: Derived, style: number, c: Ctx): Part[] {
  if (style <= 0) return [];
  const f = rig.face;
  const g = d.genderT;
  const hw = (y: number) => halfWidthAt(f, y);
  const toC = (pts: UPt[]): CPt[] => pts.map((p) => {
    const q = rig.P(p[0], p[1]);
    return p.length > 2 ? ([q[0], q[1], p[2]] as CPt) : q;
  });
  const D = (pts: UPt[], closed = true) => smooth(toC(pts), closed);
  const mirrorU = (p: UPt): UPt => (p.length > 2 ? [-p[0], p[1], p[2]] : [-p[0], p[1]]) as UPt;
  const out: Part[] = [];
  const Hh = rig.Hh;

  // 風格參數
  const spec = {
    1: { lift: 0.035, os: 0.022, se: 0.3, hl: f.hairlineY - 0.005 },
    2: { lift: 0.07, os: 0.045, se: 0.4, hl: f.hairlineY + 0.0 },
    3: { lift: 0.135, os: 0.05, se: 0.36, hl: f.hairlineY - 0.035 },
    4: { lift: 0.07 + 0.02 * g, os: 0.05 + 0.02 * g, se: 0.42, hl: f.hairlineY },
  }[style as 1 | 2 | 3 | 4];
  if (!spec) return [];
  const { lift, os, se, hl } = spec;

  // 外緣順序:左下 → 左上 → 頭頂 → 右上 → 右下(跟著頭骨輪廓往外長 os,頂部再多 lift)
  const topPt: UPt = [0.0, -lift];
  const R: UPt[] = [
    [0.17 + os * 0.5, 0.004 - lift * 0.9],
    [hw(0.075) + os * 1.1 + lift * 0.1, 0.075 - lift * 0.5],
    [hw(0.17) + os + 0.012, 0.17 - lift * 0.15],
    [hw(0.3) + os + 0.004, 0.3],
    [hw(se) + os, se, 1],
  ];
  const outerPath: UPt[] = [...R.slice().reverse().map(mirrorU), topPt, ...R];

  // 內緣(髮際線):由右下 → 左下
  const sb = (y: number, ins = 0.014) => hw(y) - ins;
  const inner: Record<number, UPt[]> = {
    1: [
      [sb(se), se, 1],
      [sb(0.26, 0.02), 0.26],
      [hw(0.19) - 0.05, 0.2],
      [0.15, hl + 0.01],
      [0, hl - 0.004],
      [-0.15, hl + 0.01],
      [-(hw(0.19) - 0.05), 0.2],
      [-sb(0.26, 0.02), 0.26],
      [-sb(se), se, 1],
    ],
    2: [
      [sb(se), se, 1],
      [sb(0.28, 0.02), 0.28],
      [hw(0.19) - 0.045, 0.2],
      [0.2, hl + 0.015],
      [0.08, hl - 0.012],
      [-0.03, hl + 0.075],
      [-0.12, hl + 0.11, 1],
      [-0.2, hl + 0.06],
      [-(hw(0.19) - 0.05), 0.215],
      [-sb(0.28, 0.02), 0.29],
      [-sb(se), se, 1],
    ],
    3: [
      [sb(se), se, 1],
      [sb(0.27, 0.02), 0.27],
      [hw(0.19) - 0.05, 0.19],
      [0.19, hl + 0.015],
      [0.05, hl - 0.018],
      [-0.1, hl - 0.012],
      [-0.2, hl + 0.01],
      [-(hw(0.19) - 0.05), 0.19],
      [-sb(0.27, 0.02), 0.27],
      [-sb(se), se, 1],
    ],
    4: [
      [sb(se) , se, 1],
      [sb(0.28, 0.02), 0.28],
      [hw(0.19) - 0.04, 0.205],
      [0.2, hl + 0.01],
      [0.06, hl - 0.012],
      [-0.06, hl - 0.012],
      [-0.2, hl + 0.01],
      [-(hw(0.19) - 0.04), 0.205],
      [-sb(0.28, 0.02), 0.28],
      [-sb(se), se, 1],
    ],
  };
  const frontPts: UPt[] = [...outerPath, ...inner[style]];
  const frontD = D(frontPts);

  // ── 後髮(長髮) ──
  if (style === 4) {
    const lenY = lerp(1.62, 2.12, g);
    const bw = lerp(0.46, 0.56, g);
    const backR: UPt[] = [
      [0, -lift * 0.85],
      [hw(0.1) + 0.07, 0.04],
      [hw(0.4) + 0.12, 0.42],
      [hw(0.75) + 0.15, 0.95],
      [bw + 0.05, lenY - 0.35],
      [bw, lenY - 0.04, 1],
      [0.14, lenY + 0.02],
      [0, lenY - 0.02],
    ];
    const mid = backR.slice(1, -1);
    const backPts: UPt[] = [backR[0], ...mid, backR[backR.length - 1], ...mid.map(mirrorU).reverse()];
    const bd = D(backPts);
    const strands: Node[] = [-1, 1].map((s) => stroke(D([[s * 0.1, 0.1], [s * (hw(0.5) + 0.06), 0.7], [s * (bw - 0.05), lenY - 0.2]].map((p) => p as UPt), false), 'hair.deep', c.swd, 0.55));
    out.push({
      id: 'hair.back',
      node: G_([G_([P_(bd, { fill: 'hair.shade' }), P_(bd, { fill: 'hair.base', tf: [-Hh * 0.04, 0] }), ...strands], bd), P_(bd, { fill: 'none', stroke: 'ink', sw: c.sw })]),
    });
  }

  // ── 頭皮底色:髮際線下方一條陰影,避免髮際與臉之間露出奇怪的縫 ──
  const scalpD = D(frontPts);
  out.push({ id: 'hair.scalp', node: P_(scalpD, { fill: 'hair.deep', tf: [0, Hh * 0.012] }) });

  // ── 前髮本體 ──
  const strandSet: Record<number, UPt[][]> = {
    1: [],
    2: [
      [[0.06, hl - 0.02], [0.12, -lift * 0.3], [0.04, -lift * 0.9]],
      [[-0.04, hl + 0.04], [-0.12, 0.05], [-0.22, -lift * 0.4]],
      [[0.16, hl + 0.0], [0.26, 0.05], [0.3, -lift * 0.1]],
    ],
    3: [
      [[0.22, hl + 0.0], [0.18, -lift * 0.3], [0.04, -lift * 0.95]],
      [[0.1, hl - 0.02], [0.02, -lift * 0.35], [-0.12, -lift * 0.85]],
      [[-0.05, hl - 0.01], [-0.14, -lift * 0.1], [-0.26, -lift * 0.5]],
    ],
    4: [
      [[0.04, hl - 0.012], [0.14, 0.02], [0.28, 0.1]],
      [[-0.04, hl - 0.012], [-0.14, 0.02], [-0.28, 0.1]],
      [[0.0, -lift * 0.7], [0.0, hl - 0.05]],
    ],
  };
  const strokes: Node[] = (strandSet[style] ?? []).map((pts) => stroke(D(pts, false), 'hair.deep', c.swd * 1.05, 0.6));
  // 高光:頭頂左上一道弧
  const hiBand = stroke(D([[-0.26, 0.1 - lift * 0.1], [-0.17, -lift * 0.5], [0.0, -lift * 0.78], [0.18, -lift * 0.55]], false), 'hair.hi', Hh * 0.05, 0.55);
  const front = G_([
    G_([P_(frontD, { fill: 'hair.shade' }), P_(frontD, { fill: 'hair.base', tf: [-Hh * 0.035, -Hh * 0.01] }), ...strokes], frontD),
    P_(frontD, { fill: 'none', stroke: 'ink', sw: c.sw }),
  ]);
  out.push({ id: 'hair.front', node: front });
  out.push({ id: 'hair.highlight', node: G_([hiBand], frontD) });

  // ── 側髮(長髮兩側垂在臉前) ──
  if (style === 4) {
    const locks: Node[] = ([-1, 1] as const).map((s) => {
      const L = lerp(1.0, 1.42, g);
      const pts: UPt[] = [
        [s * (hw(0.2) - 0.03), 0.2, 1],
        [s * (hw(0.3) + os + 0.015), 0.32],
        [s * (hw(0.62) + 0.1), 0.75],
        [s * (hw(0.9) + 0.14), L - 0.1],
        [s * (hw(0.9) + 0.06), L + 0.08, 1],
        [s * (hw(0.8) - 0.02), L - 0.25],
        [s * (hw(0.5) - 0.0), 0.62],
        [s * (hw(0.3) - 0.02), 0.34],
      ];
      const dd = D(pts);
      return G_([
        G_([P_(dd, { fill: 'hair.shade' }), P_(dd, { fill: 'hair.base', tf: [-Hh * 0.03, 0] }), stroke(D([[s * (hw(0.3) + 0.0), 0.3], [s * (hw(0.7) + 0.05), 0.8], [s * (hw(0.9) + 0.09), L - 0.1]], false), 'hair.deep', c.swd, 0.55)], dd),
        P_(dd, { fill: 'none', stroke: 'ink', sw: c.sw }),
      ]);
    });
    out.push({ id: 'hair.side', node: G_(locks) });
  }

  void clamp;
  return out;
}
