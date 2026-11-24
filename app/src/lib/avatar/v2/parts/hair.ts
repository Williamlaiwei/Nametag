// 頭髮:以「頭骨」為座標基準(臉輪廓 + 髮際線),不是整個人物畫布。
// 外緣 = 頭骨輪廓往外長出厚度、內緣 = 髮際線,所以臉寬、頭大小、年紀、性別改變時頭髮自動貼合。
// 零件:hair.back 後髮、hair.scalp 頭皮底色、hair.front 前髮、hair.bangs 瀏海、hair.side 側髮、hair.highlight 高光。
import { lerp, smooth, type CPt } from '../geom.ts';
import { halfWidthAt } from '../rig.ts';
import type { Derived, Node, Part, Rig } from '../types.ts';
import { G_, P_, stroke, type Ctx } from './util.ts';

type UPt = [number, number] | [number, number, number];

export function hair(rig: Rig, d: Derived, style: number, c: Ctx): Part[] {
  if (style <= 0 || style > 4) return [];
  const f = rig.face;
  const g = d.genderT;
  const Hh = rig.Hh;
  const hw = (y: number) => halfWidthAt(f, y);
  const fwk = f.skullR / 0.4; // 臉寬係數:頭骨頂部的寬度跟著臉寬走
  const toC = (pts: UPt[]): CPt[] => pts.map((p) => {
    const q = rig.P(p[0], p[1]);
    return p.length > 2 ? ([q[0], q[1], p[2]] as CPt) : q;
  });
  const D = (pts: UPt[], closed = true) => smooth(toC(pts), closed);
  const mir = (p: UPt): UPt => (p.length > 2 ? [-p[0], p[1], p[2]] : [-p[0], p[1]]) as UPt;
  const out: Part[] = [];

  const S = {
    1: { lift: 0.04, os: 0.024, se: 0.3, hl: f.hairlineY - 0.005 },
    2: { lift: 0.085 + 0.02 * g, os: 0.05, se: 0.36, hl: f.hairlineY + 0.005 },
    3: { lift: 0.16, os: 0.05, se: 0.33, hl: f.hairlineY - 0.03 },
    4: { lift: 0.1 + 0.03 * g, os: 0.055 + 0.015 * g, se: 0.4, hl: f.hairlineY },
  }[style as 1 | 2 | 3 | 4];
  const { lift, os, se, hl } = S;

  // 外緣:右半 由頭頂往下到鬢角下緣
  const R: UPt[] = [
    [0.15 * fwk + os * 0.3, 0.006 - lift * 0.93],
    [0.275 * fwk + os * 0.7, 0.04 - lift * 0.7],
    [0.355 * fwk + os * 0.95, 0.115 - lift * 0.38],
    [hw(0.17) + os, 0.17 - lift * 0.18],
    [hw(0.28) + os * 0.8, 0.28],
    [hw(se) + os * 0.3, se, 1],
  ];
  const outer: UPt[] = [...R.slice().reverse().map(mir), [0, -lift], ...R];

  // 內緣(髮際線):右鬢角下緣 → 左鬢角下緣
  const sbR = (y: number, ins = 0.014) => hw(y) - ins;
  const tmp = hw(0.19) - 0.04;
  const inner: Record<number, UPt[]> = {
    1: [
      [sbR(se), se, 1], [sbR(0.26, 0.02), 0.26], [tmp, 0.2], [0.16, hl + 0.01], [0, hl - 0.006],
      [-0.16, hl + 0.01], [-tmp, 0.2], [-sbR(0.26, 0.02), 0.26], [-sbR(se), se, 1],
    ],
    2: [
      [sbR(se), se, 1], [sbR(0.28, 0.02), 0.28], [tmp, 0.2], [0.2, hl + 0.01], [0.09, hl - 0.018], [0.0, hl + 0.01],
      [-0.035, hl + 0.095, 1], [-0.07, hl + 0.04], [-0.12, hl + 0.125, 1], [-0.165, hl + 0.05], [-0.225, hl + 0.1, 1],
      [-tmp + 0.02, 0.215], [-sbR(0.28, 0.02), 0.29], [-sbR(se), se, 1],
    ],
    3: [
      [sbR(se), se, 1], [sbR(0.27, 0.02), 0.27], [tmp, 0.19], [0.19, hl + 0.02], [0.06, hl - 0.012], [-0.08, hl - 0.012],
      [-0.2, hl + 0.015], [-tmp, 0.19], [-sbR(0.27, 0.02), 0.27], [-sbR(se), se, 1],
    ],
    4: [
      [sbR(se), se, 1], [sbR(0.28, 0.02), 0.28], [tmp, 0.205], [0.2, hl + 0.012], [0.07, hl - 0.014], [0, hl - 0.01],
      [-0.07, hl - 0.014], [-0.2, hl + 0.012], [-tmp, 0.205], [-sbR(0.28, 0.02), 0.28], [-sbR(se), se, 1],
    ],
  };
  const frontPts: UPt[] = [...outer, ...inner[style]];
  const frontD = D(frontPts);

  // ── 後髮(長髮) ──
  if (style === 4) {
    const lenY = lerp(1.7, 2.15, g);
    const bw = lerp(0.5, 0.58, g);
    const half: UPt[] = [
      [0, -lift * 0.9],
      [hw(0.1) + 0.08, 0.04],
      [hw(0.4) + 0.13, 0.42],
      [hw(0.75) + 0.17, 0.96],
      [bw + 0.06, lenY - 0.4],
      [bw + 0.01, lenY - 0.05, 1],
      [bw * 0.55, lenY + 0.04],
      [0.1, lenY - 0.03],
      [0, lenY - 0.05],
    ];
    const mid = half.slice(1, -1);
    const bd = D([half[0], ...mid, half[half.length - 1], ...mid.map(mir).reverse()]);
    const strands: Node[] = [-1, 1].flatMap((s) => [
      stroke(D([[s * 0.1, 0.1], [s * (hw(0.5) + 0.07), 0.7], [s * (bw - 0.03), lenY - 0.25]], false), 'hair.deep', c.swd, 0.5),
      stroke(D([[s * 0.2, 0.15], [s * (hw(0.5) + 0.0), 0.8], [s * (bw - 0.2), lenY - 0.1]], false), 'hair.deep', c.swd, 0.35),
    ]);
    out.push({ id: 'hair.back', node: G_([G_([P_(bd, { fill: 'hair.shade' }), P_(bd, { fill: 'hair.base', tf: [-Hh * 0.05, 0] }), ...strands], bd), P_(bd, { fill: 'none', stroke: 'ink', sw: c.sw })]) });
  }

  // ── 髮根在額頭上的投影 ──
  const faceD = smooth(toC(f.outline as UPt[]));
  out.push({ id: 'hair.shadow', node: G_([P_(frontD, { fill: 'skin.deep', tf: [0, Hh * 0.055], op: 0.45 })], faceD) });

  // ── 頭皮底色:壓在前髮下面,避免髮際與臉之間露出縫 ──
  out.push({ id: 'hair.scalp', node: P_(frontD, { fill: 'hair.deep', tf: [0, Hh * 0.012] }) });

  // ── 髮絲 ──
  const strandSet: Record<number, UPt[][]> = {
    1: [],
    2: [
      [[0.09, hl - 0.02], [0.14, -lift * 0.2], [0.07, -lift * 0.88]],
      [[0.2, hl + 0.0], [0.28, 0.06], [0.3, -lift * 0.05]],
      [[-0.05, hl + 0.06], [-0.14, 0.0], [-0.25, -lift * 0.3]],
    ],
    3: [
      [[0.22, hl], [0.2, -lift * 0.35], [0.06, -lift * 0.95]],
      [[0.1, hl - 0.02], [0.04, -lift * 0.4], [-0.1, -lift * 0.9]],
      [[-0.06, hl - 0.01], [-0.14, -lift * 0.15], [-0.27, -lift * 0.55]],
    ],
    4: [
      [[0.07, hl - 0.014], [0.17, 0.02], [0.3, 0.1]],
      [[-0.07, hl - 0.014], [-0.17, 0.02], [-0.3, 0.1]],
      [[0.0, -lift * 0.7], [0.0, hl - 0.05]],
    ],
  };
  const strokes: Node[] = (strandSet[style] ?? []).map((pts) => stroke(D(pts, false), 'hair.deep', c.swd * 1.1, 0.6));
  const hiBand = [
    stroke(D([[-0.27, 0.12 - lift * 0.1], [-0.18, -lift * 0.5], [-0.02, -lift * 0.82], [0.17, -lift * 0.6]], false), 'hair.hi', Hh * 0.05, 0.5),
    stroke(D([[-0.3, 0.2], [-0.27, 0.12]], false), 'hair.hi', Hh * 0.035, 0.4),
  ];
  out.push({
    id: 'hair.front',
    node: G_([G_([P_(frontD, { fill: 'hair.shade' }), P_(frontD, { fill: 'hair.base', tf: [-Hh * 0.04, -Hh * 0.012] }), ...strokes], frontD), P_(frontD, { fill: 'none', stroke: 'ink', sw: c.sw })]),
  });

  // ── 瀏海:疊在前髮上的髮束,讓髮型有層次 ──
  if (style === 2 || style === 3) {
    const tuft: UPt[] = style === 2
      ? [[0.17, -lift * 0.3], [0.07, hl - 0.03], [-0.02, hl + 0.02], [-0.135, hl + 0.13, 1], [-0.2, hl + 0.04], [-0.27, -lift * 0.05], [-0.1, -lift * 0.62]]
      : [[0.2, hl + 0.0], [0.06, hl - 0.02], [-0.1, hl - 0.02], [-0.22, hl + 0.02], [-0.26, -lift * 0.3], [-0.05, -lift * 0.92], [0.14, -lift * 0.6]];
    const td = D(tuft);
    out.push({ id: 'hair.bangs', node: G_([G_([P_(td, { fill: 'hair.base' }), P_(td, { fill: 'hair.shade', tf: [Hh * 0.04, Hh * 0.012], op: 0.6 })], td), P_(td, { fill: 'none', stroke: 'hair.line', sw: c.swd * 1.1 })]) });
  }
  out.push({ id: 'hair.highlight', node: G_(hiBand, frontD) });

  // ── 側髮(長髮兩側垂在臉前) ──
  if (style === 4) {
    const L = lerp(1.05, 1.5, g);
    const locks: Node[] = ([-1, 1] as const).map((s) => {
      const pts: UPt[] = [
        [s * (hw(0.2) - 0.03), 0.2, 1],
        [s * (hw(0.3) + os + 0.015), 0.32],
        [s * (hw(0.62) + 0.11), 0.76],
        [s * (hw(0.9) + 0.15), L - 0.12],
        [s * (hw(0.9) + 0.07), L + 0.1, 1],
        [s * (hw(0.8) - 0.0), L - 0.28],
        [s * (hw(0.5) + 0.0), 0.62],
        [s * (hw(0.3) - 0.02), 0.34],
      ];
      const dd = D(pts);
      return G_([
        G_([P_(dd, { fill: 'hair.shade' }), P_(dd, { fill: 'hair.base', tf: [-Hh * 0.035, 0] }), stroke(D([[s * hw(0.3), 0.3], [s * (hw(0.7) + 0.06), 0.8], [s * (hw(0.9) + 0.1), L - 0.1]], false), 'hair.deep', c.swd, 0.5)], dd),
        P_(dd, { fill: 'none', stroke: 'ink', sw: c.sw }),
      ]);
    });
    out.push({ id: 'hair.side', node: G_(locks) });
  }
  return out;
}
