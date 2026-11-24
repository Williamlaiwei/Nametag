// 服裝:全部由 Rig 剖面生成(貼合身體、跟著胖瘦與身材變形),不是固定素材。
// 每件衣服由 Base / Shadow(新月形陰影)/ Highlight / Outline / Trim / Pattern / Accessory 疊成;
// 顏色只用角色名稱(top.* / bottom.*),換色時只重新查表,不重算幾何。
import { clamp, lerp, smooth, symmetric, mirror, type CPt } from '../geom.ts';
import type { OutfitId } from '../params.ts';
import type { Derived, Node, Part, Rig } from '../types.ts';
import { armFrame, armWidthAt, legHalfAt } from './body.ts';
import { G_, P_, shaded, stroke, type Ctx } from './util.ts';

type UPt = [number, number] | [number, number, number];

type TopKind = 'tee' | 'tank' | 'hoodie' | 'shirt' | 'blouse' | 'jacket' | 'dress' | 'none';
type BottomKind = 'pants' | 'shorts' | 'skirt' | 'none';
type Spec = { top: TopKind; sleeve: number; bottom: BottomKind; hemT: number; denim: boolean; crease: boolean; jogger?: boolean };

const SPECS: Record<OutfitId, Spec> = {
  tank: { top: 'tank', sleeve: 0, bottom: 'pants', hemT: 0.985, denim: true, crease: false },
  tee_shorts: { top: 'tee', sleeve: 0.34, bottom: 'shorts', hemT: 0.37, denim: false, crease: false },
  tee_pants: { top: 'tee', sleeve: 0.34, bottom: 'pants', hemT: 0.985, denim: true, crease: false },
  long_pants: { top: 'hoodie', sleeve: 0.97, bottom: 'pants', hemT: 0.96, denim: false, crease: false, jogger: true },
  casual: { top: 'shirt', sleeve: 0.82, bottom: 'pants', hemT: 0.975, denim: false, crease: true },
  casual_skirt: { top: 'blouse', sleeve: 0.72, bottom: 'skirt', hemT: 0.5, denim: false, crease: false },
  formal: { top: 'jacket', sleeve: 0.98, bottom: 'pants', hemT: 0.985, denim: false, crease: true },
  dress: { top: 'dress', sleeve: 0, bottom: 'none', hemT: 0, denim: false, crease: false },
};

export const OUTFIT_SPECS = SPECS;

export function clothes(rig: Rig, d: Derived, id: OutfitId, c: Ctx): Part[] {
  const spec = SPECS[id];
  const parts: Part[] = [];
  const { w, y, Hh } = rig;
  const g = d.genderT;
  const pos = Math.max(0, d.buildN);
  const e = 0.03 + 0.035 * pos + 0.012 * (1 - g);
  const toC = (pts: UPt[]): CPt[] => pts.map((p) => {
    const q = rig.P(p[0], p[1]);
    return p.length > 2 ? ([q[0], q[1], p[2]] as CPt) : q;
  });
  const D = (pts: UPt[], closed = true) => smooth(toC(pts), closed);
  const sym = (right: UPt[]) => symmetric(right as CPt[]) as UPt[];
  const nb = y.neckBase;

  // ════════ 下身 ════════
  if (spec.bottom !== 'none') {
    const wTop = y.waist - 0.02;
    const eb = e * 0.55;
    let shape: UPt[];
    const details: Node[] = [];
    if (spec.bottom === 'skirt') {
      const yHem = lerp(y.crotch, y.ankle, spec.hemT) + 0.02;
      const right: UPt[] = [
        [0, wTop],
        [w.waist + eb, wTop + 0.02],
        [w.hip + eb + 0.02, y.hip],
        [w.hip + 0.14, (y.hip + yHem) / 2],
        [w.hip + 0.2, yHem, 1],
        [w.hip * 0.55, yHem + 0.04],
        [0, yHem + 0.05],
      ];
      shape = sym(right);
      for (const s of [-1, 1]) {
        details.push(stroke(D([[s * w.waist * 0.45, wTop + 0.12], [s * (w.hip * 0.7), (y.hip + yHem) / 2], [s * (w.hip * 0.8 + 0.06), yHem - 0.02]], false), 'bottom.deep', c.swd, 0.45));
        details.push(stroke(D([[s * w.waist * 0.1, wTop + 0.12], [s * w.hip * 0.25, (y.hip + yHem) / 2], [s * w.hip * 0.4, yHem + 0.02]], false), 'bottom.deep', c.swd, 0.4));
      }
      details.push(P_(D([[-w.waist - eb, wTop + 0.02], [w.waist + eb, wTop + 0.02], [w.waist + eb + 0.01, wTop + 0.11], [-w.waist - eb - 0.01, wTop + 0.11]]), { fill: 'bottom.shade' }));
    } else {
      const yh = lerp(y.crotch, y.ankle, spec.hemT);
      const cl = rig.legCx;
      const taper = spec.jogger ? -0.03 : spec.hemT > 0.9 ? 0.012 : 0.02;
      const ey = e * 0.6;
      const y35 = y.crotch + (y.knee - y.crotch) * 0.55;
      const outer = (yy: number): UPt => [cl(yy) + legHalfAt(rig, yy) + ey, yy];
      const inner = (yy: number): UPt => [cl(yy) - legHalfAt(rig, yy) - ey, yy];
      const right: UPt[] = [[0, wTop], [w.waist + eb, wTop + 0.02], [w.hip + eb, y.hip], outer(y35)];
      if (yh > y.knee + 0.1) right.push(outer(y.knee));
      const hemOut: UPt = [cl(yh) + legHalfAt(rig, yh) + ey + taper, yh, 1];
      const hemIn: UPt = [cl(yh) - legHalfAt(rig, yh) - ey - taper, yh, 1];
      right.push(hemOut, hemIn);
      if (yh > y.knee + 0.1) right.push(inner(y.knee));
      right.push(inner(y35), [0.01, y.crotch + 0.12], [0, y.crotch + 0.13]);
      // symmetric 需要頭尾在中線:頭 = 腰頂中心,尾 = 胯下中心
      shape = sym(right);
      const bandY = wTop + 0.085;
      details.push(P_(D([[-w.waist - eb, wTop + 0.02], [w.waist + eb, wTop + 0.02], [w.hip * 0.99 + eb * 0.3, bandY], [-w.hip * 0.99 - eb * 0.3, bandY]]), { fill: 'bottom.shade' }));
      details.push(stroke(D([[-w.waist - eb, bandY], [w.waist + eb, bandY]], false), 'bottom.line', c.swd, 0.8));
      details.push(stroke(D([[0, bandY], [0, y.crotch + 0.1]], false), 'bottom.line', c.swd, 0.7));
      details.push(P_(D([[-0.07, y.crotch - 0.02], [0.07, y.crotch - 0.02], [0, y.crotch + 0.3]]), { fill: 'bottom.deep', op: 0.4 }));
      for (const s of [-1, 1]) {
        // 口袋與縫線
        details.push(stroke(D([[s * (w.waist * 0.4), bandY], [s * (w.waist * 0.78), bandY + 0.17], [s * (w.hip * 0.99), bandY + 0.15]], false), spec.denim ? 'bottom.stitch' : 'bottom.line', c.swd, 0.9, spec.denim ? '5 4' : undefined));
        details.push(stroke(D([[s * (w.hip * 0.99 - 0.02), y.hip + 0.05], [s * (cl(yh) + legHalfAt(rig, yh) + ey - 0.02), yh - 0.04]], false), spec.denim ? 'bottom.stitch' : 'bottom.deep', c.swd, 0.7, '5 4'));
        // 膝蓋皺褶
        if (yh > y.knee + 0.1) {
          const ky = y.knee;
          details.push(stroke(D([[s * (cl(ky) - legHalfAt(rig, ky) * 0.7), ky + 0.0], [s * cl(ky), ky + 0.05], [s * (cl(ky) + legHalfAt(rig, ky) * 0.7), ky - 0.0]], false), 'bottom.deep', c.swd, 0.5));
          details.push(stroke(D([[s * (cl(ky) - legHalfAt(rig, ky) * 0.5), ky + 0.12], [s * cl(ky), ky + 0.15], [s * (cl(ky) + legHalfAt(rig, ky) * 0.5), ky + 0.11]], false), 'bottom.deep', c.swd, 0.35));
          details.push(stroke(D([[s * (cl(yh) - legHalfAt(rig, yh) - ey), yh - 0.07], [s * (cl(yh) + legHalfAt(rig, yh) + ey), yh - 0.07]], false), 'bottom.deep', c.swd, 0.5));
        }
        if (spec.crease) details.push(stroke(D([[s * cl(y.knee - 0.4), y.hip + 0.3], [s * cl(yh), yh - 0.02]], false), 'bottom.hi', c.swd, 0.45));
        // 牛仔布紋理(Pattern):細直線
        if (spec.denim) {
          for (let i = 0; i < 6; i++) {
            const t = (i + 0.5) / 6;
            const xo = cl(y.knee) + (t - 0.5) * 2 * legHalfAt(rig, y.knee) * 0.85;
            details.push(stroke(D([[s * xo, y.hip + 0.18], [s * (xo + (t - 0.5) * 0.02), yh - 0.1]], false), 'bottom.deep', 0.9, 0.16));
          }
        }
        // 大腿高光
        details.push(stroke(D([[s * (cl(y35) - 0.03), y.hip + 0.2], [s * (cl(y35) - 0.06), y35 + 0.05]], false), 'bottom.hi', Hh * 0.04, 0.3));
      }
    }
    const dd = D(shape);
    parts.push({ id: 'bottom', node: shaded(dd, c, { base: 'bottom.base', shade: 'bottom.shade', shift: [-Hh * 0.05, 0], line: 'bottom.line', extras: details }) });
  }

  // ════════ 上衣 ════════
  if (spec.top === 'none') return parts;
  const kind = spec.top;
  const hemY = {
    tee: y.hip - 0.02, tank: y.hip - 0.06, hoodie: y.hip + 0.14, shirt: y.hip + 0.1, blouse: y.hip + 0.06, jacket: y.hip + 0.24, dress: 0, none: 0,
  }[kind];
  const ease = { tee: e, tank: e * 0.8, hoodie: e * 1.9, shirt: e * 1.3, blouse: e * 1.1, jacket: e * 1.5, dress: e * 0.5, none: 0 }[kind];
  const shoulderX = (w.neck + (w.shoulder - w.neck) * 0.55) + ease * 0.4;
  const hemX = lerp(w.waist, w.hip, 0.88) + ease * 0.9;
  let right: UPt[];
  const details: Node[] = [];
  if (kind === 'tank' || kind === 'dress') {
    const strap = lerp(0.15, 0.075, g) * (kind === 'dress' ? 1.1 : 1);
    const inner = w.neck + 0.05;
    const dip = kind === 'dress' ? 0.34 : 0.3;
    const common: UPt[] = [
      [0, nb + dip],
      [inner * 0.75, nb + dip - 0.07],
      [inner, nb + 0.02, 1],
      [inner + strap, y.shoulder - 0.03, 1],
      [inner + strap + 0.01, y.shoulder + 0.28],
      [w.armpit + ease * 0.3, y.armpit - 0.0],
      [w.chest + ease * 0.7, y.chest],
      [w.waist + ease * (kind === 'dress' ? 0.2 : 0.8), y.waist],
    ];
    if (kind === 'dress') {
      const yHem = y.knee - 0.12;
      right = [...common, [w.hip + 0.12, y.hip + 0.12], [w.hip + 0.38, yHem, 1], [w.hip * 0.55, yHem + 0.05], [0, yHem + 0.06]];
    } else {
      right = [...common, [hemX, hemY], [0, hemY + 0.015]];
    }
  } else {
    const neckLow = { tee: 0.17, hoodie: 0.12, shirt: 0.1, blouse: 0.4, jacket: 0.1, none: 0 }[kind];
    right = [
      [0, nb + neckLow],
      [w.neck * 0.6 + 0.04, nb + neckLow * 0.78],
      [w.neck * 1.12 + 0.06, nb - 0.04, 1],
      [shoulderX, y.shoulder - 0.045],
      [w.shoulder * 0.93 + ease, y.shoulder + 0.08],
      [w.armpit + ease * 1.2, y.armpit + 0.02],
      [w.chest + ease, y.chest],
      [w.waist + ease * (kind === 'hoodie' ? 1.2 : 1), y.waist],
      [lerp(w.waist, w.hip, 0.5) + ease * 0.9, (y.waist + hemY) / 2],
      [hemX, hemY - 0.01],
      [0, hemY + 0.015],
    ];
  }
  const torsoD = D(sym(right));
  const tex: Node[] = [];
  // 折痕:腰部、胸下
  for (const s of [-1, 1]) {
    tex.push(stroke(D([[s * (w.waist + ease) * 0.92, y.waist + 0.07], [s * w.waist * 0.5, y.waist + 0.15 + 0.06 * pos], [s * w.waist * 0.12, y.waist + 0.13]], false), 'top.deep', c.swd, 0.4 + 0.3 * pos));
    tex.push(stroke(D([[s * (w.armpit + ease * 0.9), y.armpit + 0.1], [s * (w.chest * 0.6), y.chest + 0.12 + 0.03 * g]], false), 'top.deep', c.swd, 0.45));
  }
  // 高光:左肩與胸
  tex.push(stroke(D([[-w.shoulder * 0.55, y.shoulder + 0.14], [-w.chest * 0.78, y.chest - 0.02], [-w.waist * 0.8, y.waist - 0.1]], false), 'top.hi', Hh * 0.05, 0.28));
  // 胸型(女):胸下陰影,隨 genderT 與身材出現
  const bust = clamp(g * (0.5 + d.figureA));
  if (bust > 0.15) {
    for (const s of [-1, 1]) tex.push(stroke(D([[s * w.chest * 0.82, y.chest + 0.1], [s * w.chest * 0.45, y.chest + 0.16], [s * 0.04, y.chest + 0.1]], false), 'top.deep', c.swd * 1.1, 0.35 + 0.4 * bust));
  }
  // 款式細節
  const neckTrim = (lowY: number) => stroke(D([[-w.neck * 1.12 - 0.06, nb - 0.04], [-w.neck * 0.6 - 0.04, nb + lowY * 0.78], [0, nb + lowY], [w.neck * 0.6 + 0.04, nb + lowY * 0.78], [w.neck * 1.12 + 0.06, nb - 0.04]], false), 'top.trim', c.sw * 1.2);
  if (kind === 'tee') details.push(neckTrim(0.17));
  if (kind === 'tank') details.push(stroke(D([[-0.0, nb + 0.3], [0, nb + 0.3]], false), 'top.trim', 0));
  if (kind === 'hoodie') {
    // 帽子、口袋、抽繩
    const hood = D([[-w.neck * 1.6, nb - 0.1], [-w.neck * 1.3, nb + 0.12], [0, nb + 0.22], [w.neck * 1.3, nb + 0.12], [w.neck * 1.6, nb - 0.1], [w.neck * 1.3, nb - 0.3], [-w.neck * 1.3, nb - 0.3]]);
    details.push(G_([P_(hood, { fill: 'top.shade' }), P_(hood, { fill: 'none', stroke: 'top.line', sw: c.sw })]));
    for (const s of [-1, 1]) details.push(stroke(D([[s * 0.07, nb + 0.2], [s * 0.08, nb + 0.52]], false), 'top.hi', c.swd * 1.2, 0.85));
    const pk = D([[-0.34, hemY - 0.3], [0.34, hemY - 0.3], [0.4, hemY - 0.03], [-0.4, hemY - 0.03]]);
    details.push(P_(pk, { fill: 'top.shade', op: 0.65 }), P_(pk, { fill: 'none', stroke: 'top.line', sw: c.swd }));
    details.push(stroke(D([[-w.waist - ease, hemY - 0.05], [w.waist + ease, hemY - 0.05]], false), 'top.trim', c.sw * 1.2));
  }
  if (kind === 'shirt' || kind === 'jacket') {
    const lowY = kind === 'jacket' ? 0.55 : 0.2;
    if (kind === 'jacket') {
      // 白襯衫 V 領 + 領帶
      const v = D([[-w.neck * 1.1 - 0.05, nb - 0.04], [w.neck * 1.1 + 0.05, nb - 0.04], [0.04, nb + lowY], [-0.04, nb + lowY]]);
      details.push(G_([P_(v, { fill: 'shirt.base' }), P_(v, { fill: 'none', stroke: 'ink', sw: c.swd })]));
      details.push(P_(D([[-0.045, nb + 0.06], [0.045, nb + 0.06], [0.03, nb + 0.4], [0, nb + 0.5], [-0.03, nb + 0.4]]), { fill: 'accent', stroke: 'ink', sw: c.swd * 0.8, op: 1 - clamp((g - 0.35) / 0.3) }));
      for (const s of [-1, 1]) {
        const lap = D([[s * (w.neck * 1.1 + 0.05), nb - 0.05], [s * (w.neck * 1.1 + 0.2), nb + 0.12], [s * 0.04, nb + lowY], [s * 0.1, y.chest + 0.5], [s * (w.chest * 0.35), y.chest + 0.05]]);
        details.push(G_([P_(lap, { fill: 'top.shade' }), P_(lap, { fill: 'none', stroke: 'top.line', sw: c.swd })]));
      }
      details.push(stroke(D([[0, nb + lowY], [0, hemY]], false), 'top.line', c.swd));
      for (const by of [y.chest + 0.55, y.waist + 0.25]) details.push(P_(D([[-0.02, by], [0.02, by], [0.02, by + 0.04], [-0.02, by + 0.04]]), { fill: 'metal', stroke: 'top.line', sw: c.swd * 0.6 }));
    } else {
      for (const s of [-1, 1]) {
        const col = D([[s * (w.neck * 1.12 + 0.06), nb - 0.06], [s * (w.neck * 1.12 + 0.2), nb + 0.08], [s * 0.03, nb + lowY + 0.05], [s * 0.01, nb + 0.04]]);
        details.push(G_([P_(col, { fill: 'top.hi', op: 0.9 }), P_(col, { fill: 'none', stroke: 'top.line', sw: c.swd })]));
      }
      details.push(stroke(D([[0, nb + lowY + 0.04], [0, hemY]], false), 'top.line', c.swd * 1.1));
      for (let i = 0; i < 4; i++) {
        const by = nb + 0.42 + i * ((hemY - nb - 0.55) / 3.4);
        details.push(P_(D([[-0.018, by], [0.018, by], [0.018, by + 0.036], [-0.018, by + 0.036]]), { fill: 'top.hi', stroke: 'top.line', sw: c.swd * 0.6 }));
      }
    }
  }
  if (kind === 'blouse') {
    details.push(neckTrim(0.4));
    details.push(P_(D([[-0.0, nb + 0.38], [-0.09, nb + 0.3], [-0.12, nb + 0.4], [-0.04, nb + 0.46], [0.04, nb + 0.46], [0.12, nb + 0.4], [0.09, nb + 0.3]]), { fill: 'top.shade', stroke: 'top.line', sw: c.swd, op: 0.0 }));
  }
  if (kind === 'dress') {
    const bandD = D([[-(w.waist + ease * 0.2) - 0.01, y.waist - 0.05], [w.waist + ease * 0.2 + 0.01, y.waist - 0.05], [w.waist + ease * 0.2 + 0.015, y.waist + 0.06], [-(w.waist + ease * 0.2) - 0.015, y.waist + 0.06]]);
    details.push(G_([P_(bandD, { fill: 'bottom.base' }), P_(bandD, { fill: 'none', stroke: 'bottom.line', sw: c.swd })]));
    for (const s of [-1, 1]) details.push(stroke(D([[s * w.waist * 0.5, y.waist + 0.1], [s * (w.hip + 0.12), (y.hip + y.knee) / 2], [s * (w.hip + 0.3), y.knee - 0.18]], false), 'top.deep', c.swd, 0.4));
  }
  if (kind === 'tee') {
    details.push(stroke(D([[-w.neck * 1.12 - 0.06, nb - 0.02], [-shoulderX, y.shoulder - 0.03], [-(w.shoulder * 0.93 + ease), y.shoulder + 0.09]], false), 'top.line', c.swd * 0.8, 0.5));
    details.push(stroke(D([[w.neck * 1.12 + 0.06, nb - 0.02], [shoulderX, y.shoulder - 0.03], [w.shoulder * 0.93 + ease, y.shoulder + 0.09]], false), 'top.line', c.swd * 0.8, 0.5));
  }
  if (kind !== 'dress') details.push(stroke(D([[-hemX + 0.01, hemY - 0.045], [hemX - 0.01, hemY - 0.045]], false), 'top.deep', c.swd, 0.45));

  parts.push({ id: 'top.torso', node: shaded(torsoD, c, { base: 'top.base', shade: 'top.shade', shift: [-Hh * 0.05, 0], line: 'top.line', extras: [...tex, ...details.filter((_, i) => i >= 0)] }) });

  // ── 袖子 ──
  if (spec.sleeve > 0) {
    const t = spec.sleeve;
    const sl: Node[] = ([-1, 1] as const).map((s) => {
      const fr = armFrame(rig, s);
      const W = (tt: number) => armWidthAt(rig, tt);
      const flare = kind === 'tee' ? 0.012 : kind === 'blouse' ? 0.05 : 0.0;
      const es = ease * 0.85;
      const outerTs = [0, 0.26, 0.52, 0.76, t].filter((v, i, a) => v < t - 0.001 || i === a.length - 1).filter((v, i, a) => a.indexOf(v) === i && v <= t);
      const outer: UPt[] = outerTs.map((tt, i) => {
        const p = fr.at(tt, W(tt) + es + (i === outerTs.length - 1 ? flare : 0));
        return i === outerTs.length - 1 ? ([p[0], p[1], 1] as UPt) : (p as UPt);
      });
      const innerTs = [...outerTs].reverse();
      const inner: UPt[] = innerTs.map((tt, i) => {
        const p = fr.at(tt, -(W(tt) + es + (i === 0 ? flare : 0)));
        return i === 0 ? ([p[0], p[1], 1] as UPt) : (p as UPt);
      });
      const s0: UPt = [s * shoulderX, y.shoulder - 0.045];
      const s1 = fr.at(0, rig.w.arm0 + es, -0.05);
      const pits = fr.at(0.04, -(rig.w.arm0 * 0.85) - es * 0.3, 0.06);
      const dd = D([s0, s1 as UPt, ...outer.slice(1), ...inner.slice(0, inner.length - 1), pits as UPt]);
      const sx: Node[] = [];
      if (t > 0.6) {
        for (const o of [0.05, 0.16]) {
          const a = fr.at(0.5 + o, -W(0.5) - es);
          const b = fr.at(0.52 + o, 0);
          const cc = fr.at(0.5 + o, W(0.5) + es);
          sx.push(stroke(D([a as UPt, b as UPt, cc as UPt], false), 'top.deep', c.swd, 0.5 - o));
        }
      }
      sx.push(stroke(D([fr.at(0.02, -W(0.02) * 0.9, 0.0) as UPt, fr.at(0.12, W(0.12) * 0.4) as UPt], false), 'top.hi', Hh * 0.04, 0.3));
      const cuff = stroke(D([fr.at(t, -(W(t) + es + flare)) as UPt, fr.at(t, W(t) + es + flare) as UPt], false), 'top.trim', c.sw * 1.15);
      return G_([shaded(dd, c, { base: 'top.base', shade: 'top.shade', shift: [-Hh * 0.04, 0], line: 'top.line', extras: sx }), cuff]);
    });
    parts.push({ id: 'top.sleeves', node: G_(sl) });
  }
  void mirror;
  return parts;
}
