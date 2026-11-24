// 頭部:耳朵、臉型、眉、眼、鼻、嘴。每個五官都是獨立零件,位置與大小來自 faceLayout,
// 所以臉型(胖瘦、年紀、性別)改變時五官自動跟著走。
import { clamp, smooth, type CPt } from '../geom.ts';
import { halfWidthAt } from '../rig.ts';
import type { Derived, Node, Part, Rig } from '../types.ts';
import { G_, P_, shaded, stroke, outline, type Ctx } from './util.ts';

export function head(rig: Rig, d: Derived, c: Ctx): Part[] {
  const f = rig.face;
  const { Hh } = rig;
  const g = d.genderT;
  const P = (x: number, y: number): CPt => rig.P(x, y);
  const parts: Part[] = [];

  // ── 耳朵(在臉後面) ──
  const ears: Node[] = ([-1, 1] as const).map((s) => {
    const ex = f.earX;
    const ey = f.earY;
    const h = f.earH * (1 + 0.1 * d.elder);
    const pts: CPt[] = [
      P(s * (ex - 0.012), ey - h * 0.5),
      P(s * (ex + 0.045), ey - h * 0.42),
      P(s * (ex + 0.074), ey - h * 0.1),
      P(s * (ex + 0.06), ey + h * 0.25),
      P(s * (ex + 0.02), ey + h * 0.5),
      P(s * (ex - 0.012), ey + h * 0.42),
    ];
    const inner: CPt[] = [P(s * (ex + 0.02), ey - h * 0.22), P(s * (ex + 0.046), ey - h * 0.05), P(s * (ex + 0.03), ey + h * 0.2)];
    return G_([
      shaded(smooth(pts), c, { base: 'skin.base', shade: 'skin.shade', shift: [-Hh * 0.015 * s, 0], extras: [] }),
      stroke(smooth(inner, false), 'skin.deep', c.swd, 0.9),
    ]);
  });
  parts.push({ id: 'head.ears', node: G_(ears) });

  // ── 臉 ──
  const faceD = smooth(f.outline.map((p) => P(p[0], p[1])));
  const blushA = 0.16 + 0.2 * g + 0.1 * (1 - d.maturity);
  const blush = ([-1, 1] as const).map((s) => {
    const [cx, cy] = P(s * (f.eyeX + 0.1), f.eyeY + 0.21);
    const rx = Hh * (0.085 + 0.01 * g);
    const ry = Hh * 0.05;
    return P_(`M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`, { fill: 'skin.blush', op: blushA });
  });
  // 髮際線下的額頭陰影、下顎陰影
  const jawShade = P_(faceD, { fill: 'skin.shade', tf: [0, -Hh * 0.07], op: 0 });
  const nose = (() => {
    const a = P(0.012, f.eyeY + 0.03);
    const b = P(0.04 - 0.01 * g, f.noseY - 0.01);
    const cc = P(-0.01, f.noseY + 0.012);
    return { a, b, cc };
  })();
  void jawShade;
  void nose;
  parts.push({
    id: 'head.face',
    node: shaded(faceD, c, { base: 'skin.base', shade: 'skin.shade', shift: [-Hh * 0.035, 0], extras: blush }),
  });

  // ── 眉毛 ──
  const brows: Node[] = ([-1, 1] as const).map((s) => {
    const x0 = f.browX - f.browW * 0.95;
    const x1 = f.browX + f.browW * 1.05;
    const by = f.browY;
    const thick = (0.034 - 0.017 * g) * (1 - 0.15 * d.elder) * (1 - 0.2 * (1 - d.maturity));
    const arch = 0.012 + 0.016 * g;
    const slope = 0.012 - 0.014 * g; // 男生略下壓、女生外揚
    const top: CPt[] = [P(s * x0, by + 0.008), P(s * (x0 + (x1 - x0) * 0.5), by - arch - slope * 0.4), P(s * x1, by - slope + 0.004)];
    const bot: CPt[] = [P(s * x1, by - slope + 0.004 + thick * 0.55), P(s * (x0 + (x1 - x0) * 0.5), by - arch + thick - slope * 0.4), P(s * x0, by + 0.008 + thick)];
    return P_(smooth([...top, ...bot]), { fill: 'hair.deep', stroke: 'hair.deep', sw: c.swd * 0.5 });
  });
  parts.push({ id: 'head.brows', node: G_(brows) });

  // ── 眼睛 ──
  const eyes: Node[] = ([-1, 1] as const).map((s) => {
    const cx = s * f.eyeX;
    const cy = f.eyeY;
    const rx = f.eyeRx;
    const ry = f.eyeRy;
    const lid = P(cx, cy - ry);
    void lid;
    const eyePts: CPt[] = [P(cx - rx * 1.05, cy + ry * 0.05), P(cx - rx * 0.5, cy - ry * 0.9), P(cx + rx * 0.5, cy - ry * 0.92), P(cx + rx * 1.05, cy + ry * 0.05), P(cx + rx * 0.5, cy + ry * 0.88), P(cx - rx * 0.5, cy + ry * 0.9)];
    const eyeD = smooth(eyePts);
    const ir = ry * 0.86;
    const [ix, iy] = P(cx + s * rx * 0.04, cy + ry * 0.02);
    const iR = ir * Hh;
    const circle = (x: number, y: number, r: number) => `M ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} Z`;
    const pup = iR * 0.46;
    const [hx, hy] = P(cx - s * rx * 0.24, cy - ry * 0.3);
    const upper = smooth([P(cx - rx * 1.08, cy + ry * 0.12), P(cx - rx * 0.5, cy - ry * 0.95), P(cx + rx * 0.5, cy - ry * 0.98), P(cx + rx * 1.1, cy + ry * 0.04)], false);
    const flickLen = 0.03 + 0.05 * g;
    const flick = smooth([P(cx + s * rx * 1.06, cy + ry * 0.02), P(cx + s * (rx * 1.06 + flickLen), cy - ry * 0.28 - flickLen * 0.4)], false);
    const lowerLid = smooth([P(cx - rx * 0.8, cy + ry * 0.78), P(cx, cy + ry * 1.0), P(cx + rx * 0.8, cy + ry * 0.78)], false);
    return G_([
      G_([P_(eyeD, { fill: 'eye.white' }), P_(circle(ix, iy, iR), { fill: 'eye.iris' }), P_(circle(ix, iy + iR * 0.28, iR * 0.7), { fill: 'eye.irisDeep', op: 0.0 }), P_(circle(ix, iy, pup), { fill: 'eye.pupil' }), P_(circle(hx, hy, iR * 0.26), { fill: 'white' }), P_(circle(hx + iR * 0.5, hy + iR * 0.55, iR * 0.12), { fill: 'white', op: 0.85 }), P_(`M ${ix - iR} ${iy} A ${iR} ${iR} 0 0 0 ${ix + iR} ${iy} A ${iR} ${iR} 0 0 0 ${ix - iR} ${iy} Z`, { fill: 'none', stroke: 'eye.irisDeep', sw: c.swd * 0.7, op: 0.7 })], eyeD),
      stroke(upper, 'ink', c.sw * 0.95),
      stroke(flick, 'ink', c.sw * 0.7, clamp((g - 0.2) / 0.5)),
      stroke(lowerLid, 'skin.deep', c.swd * 0.8, 0.55),
    ]);
  });
  parts.push({ id: 'head.eyes', node: G_(eyes) });

  // ── 鼻 ──
  const nA = P(0.006, f.eyeY + 0.06);
  const nB = P(0.034 - 0.012 * g, f.noseY - 0.015);
  const nC = P(-0.018, f.noseY + 0.004);
  const nD = P(-0.002, f.noseY + 0.014);
  const noseD = smooth([nA, nB, nC, nD], false);
  const nostril = smooth([P(-0.045, f.noseY + 0.012), P(-0.02, f.noseY + 0.02), P(0.01, f.noseY + 0.012)], false);
  parts.push({ id: 'head.nose', node: G_([stroke(noseD, 'skin.deep', c.sw * 0.75, 0.95), stroke(nostril, 'skin.deep', c.swd * 0.9, 0.6)]) });

  // ── 嘴 ──
  const my = f.mouthY;
  const mw = f.mouthW;
  const smileD = smooth([P(-mw, my - 0.004), P(-mw * 0.5, my + 0.02), P(0, my + 0.028), P(mw * 0.5, my + 0.02), P(mw, my - 0.004)], false);
  const lipPts: CPt[] = [P(-mw, my - 0.004), P(-mw * 0.5, my - 0.014), P(0, my - 0.008), P(mw * 0.5, my - 0.014), P(mw, my - 0.004), P(mw * 0.55, my + 0.036), P(0, my + 0.05), P(-mw * 0.55, my + 0.036)];
  const lipA = clamp((g - 0.3) / 0.4);
  const dimple = ([-1, 1] as const).map((s) => stroke(smooth([P(s * (mw + 0.012), my - 0.012), P(s * (mw + 0.02), my + 0.004)], false), 'skin.deep', c.swd * 0.8, 0.7));
  parts.push({
    id: 'head.mouth',
    node: G_([
      P_(smooth(lipPts), { fill: 'skin.lip', op: lipA * 0.9 }),
      stroke(smileD, 'ink', c.sw * 0.8),
      stroke(smooth([P(-mw * 0.35, my + 0.052), P(0, my + 0.058), P(mw * 0.35, my + 0.052)], false), 'skin.deep', c.swd * 0.8, 0.55 * (1 - lipA)),
      ...dimple,
    ]),
  });

  // ── 年紀細節:眼角紋、法令紋、額頭紋 ──
  if (d.elder > 0.05) {
    const a = clamp(d.elder * 1.4);
    const lines: Node[] = ([-1, 1] as const).flatMap((s) => [
      stroke(smooth([P(s * (f.eyeX + f.eyeRx * 1.25), f.eyeY + 0.02), P(s * (f.eyeX + f.eyeRx * 1.8), f.eyeY + 0.0)], false), 'skin.deep', c.swd * 0.8, a),
      stroke(smooth([P(s * 0.1, f.noseY + 0.03), P(s * 0.13, f.mouthY - 0.01)], false), 'skin.deep', c.swd * 0.8, a * 0.9),
    ]);
    parts.push({ id: 'head.age', node: G_(lines) });
  }
  void halfWidthAt;
  void outline;
  return parts;
}
