// 身體:軀幹(含脖子)、手臂與手、腿、鞋。全部由 Rig 的剖面寬度與高度生成,
// 胖瘦、身材、性別、年紀改變 Rig 時,輪廓自動跟著變(控制點數量與順序固定)。
import { smooth, symmetric, type CPt } from '../geom.ts';
import { shoulderJointX } from '../rig.ts';
import type { Derived, Node, Pt, Rig } from '../types.ts';
import { G_, P_, shaded, stroke, outline, type Ctx } from './util.ts';

/** 軀幹輪廓(u 單位,封閉、左右對稱) */
export function torsoOutline(rig: Rig): CPt[] {
  const { w, y } = rig;
  const right: CPt[] = [
    [0, 0.85],
    [w.neck, 0.88],
    [w.neck * 1.05, y.neckBase],
    [w.neck + (w.shoulder - w.neck) * 0.55, y.shoulder - 0.04],
    [w.shoulder * 0.93, y.shoulder + 0.07],
    [w.armpit, y.armpit],
    [w.chest, y.chest],
    [w.waist, y.waist],
    [w.hip, y.hip],
    [w.hip * 0.9, y.crotch - 0.02],
    [0, y.crotch + 0.04],
  ];
  return symmetric(right);
}

const toCanvas = (rig: Rig, pts: CPt[]): CPt[] => pts.map((p) => {
  const q = rig.P(p[0], p[1]);
  return p.length > 2 ? ([q[0], q[1], p[2]] as CPt) : q;
});

export const torsoPath = (rig: Rig) => smooth(toCanvas(rig, torsoOutline(rig)));

export function torso(rig: Rig, c: Ctx): Node {
  const d = torsoPath(rig);
  const { Hh } = rig;
  // 下巴投在脖子上的陰影:把臉的輪廓往下平移
  const faceD = smooth(toCanvas(rig, rig.face.outline));
  const neckShadow = P_(faceD, { fill: 'skin.shade', tf: [0, Hh * 0.13] });
  const collar = stroke(smooth(toCanvas(rig, [[-rig.w.neck * 1.0, rig.y.neckBase - 0.03], [0, rig.y.neckBase + 0.1], [rig.w.neck * 1.0, rig.y.neckBase - 0.03]]), false), 'skin.deep', c.swd, 0.7);
  return shaded(d, c, { base: 'skin.base', shade: 'skin.shade', shift: [-Hh * 0.05, 0], extras: [neckShadow, collar] });
}

/** 手臂座標系:J 肩關節、dir 沿手臂方向、n 朝外法線(u 單位);at(t, off) = 沿臂 t(0–1)、朝外偏移 off */
export function armFrame(rig: Rig, side: 1 | -1) {
  const { w, y, armAngle: th, armLen: L } = rig;
  const J: Pt = [side * shoulderJointX(w), y.shoulder + 0.16];
  const dir: Pt = [side * Math.sin(th), Math.cos(th)];
  const n: Pt = [side * Math.cos(th), -Math.sin(th)];
  const at = (t: number, off: number, extra = 0): Pt => [J[0] + dir[0] * (L * t + extra) + n[0] * off, J[1] + dir[1] * (L * t + extra) + n[1] * off];
  return { J, dir, n, at, L };
}

/** 手臂在 t(0–1)處的半寬(u) */
export function armWidthAt(rig: Rig, t: number): number {
  const { arm0, arm1, arm2 } = rig.w;
  const fore = (arm1 + arm2) * 0.5 * 1.05;
  if (t <= 0.26) return arm0 * (1 + (0.98 / 1.0 - 1) * (t / 0.26));
  if (t <= 0.52) return arm0 * 0.98 + (arm1 - arm0 * 0.98) * ((t - 0.26) / 0.26);
  if (t <= 0.76) return arm1 + (fore - arm1) * ((t - 0.52) / 0.24);
  return fore + (arm2 - fore) * ((t - 0.76) / 0.24);
}

/** 腿在高度 yy(u)的半寬與中心 */
export function legHalfAt(rig: Rig, yy: number): number {
  const { w, y } = rig;
  const y35 = y.crotch + (y.knee - y.crotch) * 0.55;
  const y75 = y.knee + (y.ankle - y.knee) * 0.42;
  const thighMid = w.thigh * 0.62 + w.knee * 0.38;
  const calf = w.knee * 0.95;
  const T: [number, number][] = [[y.hip, w.thigh], [y35, thighMid], [y.knee, w.knee], [y75, calf], [y.ankle, w.ankle]];
  if (yy <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) {
    if (yy <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * ((yy - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  }
  return w.ankle;
}

type ArmGeo = { pts: CPt[]; hand: { thumb: string; creases: string[] }; J: Pt; E: Pt; W: Pt };

/** 右手臂的控制點(u 單位);左手臂用 side=-1 鏡射 */
export function armGeo(rig: Rig, side: 1 | -1): ArmGeo {
  const { w, y, armAngle: th, armLen: L } = rig;
  const s = side;
  const J: Pt = [s * shoulderJointX(w), y.shoulder + 0.16];
  const dir: Pt = [s * Math.sin(th), Math.cos(th)];
  const n: Pt = [s * Math.cos(th), -Math.sin(th)]; // 朝外
  const at = (t: number, off: number, base: Pt = J, extra = 0): CPt => [
    base[0] + dir[0] * (L * t + extra) + n[0] * off,
    base[1] + dir[1] * (L * t + extra) + n[1] * off,
  ];
  const fore = (w.arm1 + w.arm2) * 0.5 * 1.05;
  const o = (t: number, off: number, extra = 0) => at(t, off, J, extra);
  const pts: CPt[] = [
    o(-0.02, w.arm0 * 0.5, -0.1), //            0 肩頂
    o(0, w.arm0 * 1.02), //                      1 外側三角肌
    o(0.26, w.arm0 * 0.98), //                   2 外側上臂
    o(0.52, w.arm1), //                          3 外側手肘
    o(0.76, fore), //                            4 外側前臂
    o(1, w.arm2), //                             5 外側手腕
    o(1, w.arm2 * 1.55, 0.2), //                 6 手背外側
    o(1, w.arm2 * 1.75, 0.42), //                7 指根外
    o(1, w.arm2 * 1.2, 0.58), //                 8 指尖外
    o(1, w.arm2 * 0.1, 0.63), //                 9 指尖中
    o(1, -w.arm2 * 1.0, 0.57), //                10 指尖內
    o(1, -w.arm2 * 1.55, 0.36), //               11 拇指根
    o(1, -w.arm2 * 1.2, 0.17), //                12 手掌內
    o(1, -w.arm2), //                            13 內側手腕
    o(0.76, -fore), //                           14 內側前臂
    o(0.52, -w.arm1), //                         15 內側手肘
    o(0.26, -w.arm0 * 0.92), //                  16 內側上臂
    o(0.04, -w.arm0 * 0.85, 0.06), //            17 腋下
  ];
  const W: Pt = [J[0] + dir[0] * L, J[1] + dir[1] * L];
  const E: Pt = [J[0] + dir[0] * L * 0.52, J[1] + dir[1] * L * 0.52];
  const tp = (p: CPt) => rig.P(p[0], p[1]);
  const thumbA = tp(at(1, -w.arm2 * 0.9, J, 0.14));
  const thumbB = tp(at(1, -w.arm2 * 1.15, J, 0.28));
  const thumbC = tp(at(1, -w.arm2 * 0.8, J, 0.4));
  const thumb = smooth([thumbA, thumbB, thumbC], false);
  const creases = [0.55, -0.35].map((o) => {
    const a = tp(at(1, w.arm2 * o, J, 0.48));
    const b = tp(at(1, w.arm2 * (o + 0.05), J, 0.62));
    return smooth([a, b], false);
  });
  return { pts, hand: { thumb, creases }, J, E, W };
}

export function arms(rig: Rig, d: Derived, c: Ctx): Node[] {
  const { Hh } = rig;
  return ([-1, 1] as const).map((side) => {
    const geo = armGeo(rig, side);
    const dd = smooth(toCanvas(rig, geo.pts));
    const muscle = [
      stroke(smooth([rig.P(geo.J[0] + side * rig.w.arm0 * 0.1, geo.J[1] + 0.5), rig.P(geo.J[0] + side * rig.w.arm0 * 0.5, geo.J[1] + 0.85)], false), 'skin.deep', c.swd, 0.55),
      stroke(smooth([rig.P(geo.E[0] - side * rig.w.arm1 * 0.2, geo.E[1] + 0.05), rig.P(geo.E[0] + side * rig.w.arm1 * 0.35, geo.E[1] + 0.13)], false), 'skin.deep', c.swd, 0.5),
    ];
    const thumb = P_(geo.hand.thumb, { fill: 'none', stroke: 'ink', sw: c.swd });
    const crease = geo.hand.creases.map((x) => stroke(x, 'ink', c.swd * 0.8, 0.65));
    // 光從左上來:右手臂(畫面右)陰影在右側,左手臂陰影在右側(貼近身體的一側也較暗)
    const node = shaded(dd, c, { base: 'skin.base', shade: 'skin.shade', shift: [-Hh * 0.04, 0], extras: muscle });
    return G_([node, thumb, ...crease]);
  });
}

export function legs(rig: Rig, c: Ctx): Node[] {
  const { w, y, legCx } = rig;
  const yk = y.knee;
  const y35 = y.crotch + (yk - y.crotch) * 0.55;
  const y75 = yk + (y.ankle - yk) * 0.42;
  const calf = w.knee * 0.95 + (w.ankle - w.knee * 0.95) * 0.0;
  const out: Node[] = [];
  for (const s of [-1, 1]) {
    const m = (x: number, yy: number, corner = false): CPt => {
      const p = rig.P(s * x, yy);
      return corner ? [p[0], p[1], 1] : p;
    };
    const cl = (yy: number) => legCx(yy);
    const thighMid = w.thigh * 0.62 + w.knee * 0.38;
    const pts: CPt[] = [
      m(cl(y.hip) + w.thigh, y.hip),
      m(cl(y35) + thighMid, y35),
      m(cl(yk) + w.knee, yk),
      m(cl(y75) + calf, y75),
      m(cl(y.ankle) + w.ankle, y.ankle, true),
      m(cl(y.ankle) - w.ankle, y.ankle, true),
      m(cl(y75) - calf * 0.98, y75),
      m(cl(yk) - w.knee, yk),
      m(cl(y35) - thighMid, y35),
      m(0.012, y.crotch + 0.04),
    ];
    // 左腿鏡射後順序相反,smooth 不在意方向
    const d = smooth(pts);
    out.push(shaded(d, c, { base: 'skin.base', shade: 'skin.shade', shift: [-rig.Hh * 0.04 * s, 0], extras: [] }));
  }
  return out;
}

/** 運動鞋(白底 + 彩色鞋面片 + 白膠底) */
export function shoes(rig: Rig, c: Ctx): Node[] {
  const { y, legCx, w } = rig;
  const out: Node[] = [];
  for (const s of [-1, 1]) {
    const ax = legCx(y.ankle);
    const aw = Math.max(0.13, w.ankle * 1.25);
    const sh = y.sole - y.ankle; // 鞋高
    const p = (dx: number, dy: number, corner = false): CPt => {
      const q = rig.P(s * (ax + dx), y.ankle + dy * (sh / 0.3));
      return corner ? [q[0], q[1], 1] : q;
    };
    const upper: CPt[] = [
      p(-aw, -0.06, true),
      p(aw, -0.06, true),
      p(aw + 0.03, 0.04),
      p(0.26, 0.1),
      p(0.42, 0.15),
      p(0.5, 0.215),
      p(0.49, 0.3, true),
      p(-aw - 0.1, 0.3, true),
      p(-aw - 0.08, 0.14),
    ];
    const dUpper = smooth(upper);
    const sole: CPt[] = [
      p(-aw - 0.1, 0.24, true),
      p(0.44, 0.235, true),
      p(0.51, 0.26),
      p(0.5, 0.3, true),
      p(-aw - 0.1, 0.3, true),
    ];
    const dSole = smooth(sole);
    const toeCap = smooth([p(0.27, 0.1), p(0.36, 0.17), p(0.4, 0.23)], false);
    const accent = smooth([p(-aw - 0.04, 0.1), p(-aw * 0.3, 0.13), p(aw * 0.5, 0.2), p(aw * 0.4, 0.08)], true);
    const laces = [0.0, 0.05, 0.1].map((o) => smooth([p(-aw * 0.5 + o, 0.0 + o * 0.5, true), p(aw * 0.8 + o, 0.03 + o * 0.5, true)], false));
    out.push(
      G_([
        shaded(dUpper, c, {
          base: 'shoe.base',
          shade: 'shoe.shade',
          shift: [-rig.Hh * 0.03 * s, 0],
          line: 'shoe.line',
          extras: [P_(accent, { fill: 'shoe.accent' }), stroke(toeCap, 'shoe.line', c.swd, 0.8), ...laces.map((l) => stroke(l, 'shoe.line', c.swd * 0.8, 0.7))],
        }),
        P_(dSole, { fill: 'shoe.sole', stroke: 'shoe.line', sw: c.sw * 0.9 }),
        outline(dUpper, c, 'shoe.line'),
      ]),
    );
  }
  return out;
}
