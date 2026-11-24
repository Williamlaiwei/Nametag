// 曲線工具:Catmull-Rom 樣條 → 三次貝茲。所有零件都用「控制點清單」描述,
// 所以只要控制點數量與順序相同,兩組點之間就能直接內插(共同拓樸、Morphing)。
import type { Pt } from './types.ts';

export type CPt = Pt | [number, number, number]; // 第三個數 = 1 表示轉角(切線在此中斷)

const r1 = (n: number) => Math.round(n * 10) / 10;
const f = (p: CPt) => `${r1(p[0])} ${r1(p[1])}`;

/** 通過所有控制點的平滑路徑 */
export function smooth(pts: CPt[], closed = true, k = 1 / 6): string {
  const n = pts.length;
  if (n < 2) return '';
  const at = (i: number): CPt => (closed ? pts[((i % n) + n) % n] : pts[Math.min(n - 1, Math.max(0, i))]);
  const corner = (p: CPt) => p.length > 2 && p[2] === 1;
  let d = `M ${f(pts[0])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1: Pt = corner(p1) ? [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3] : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = corner(p2) ? [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3] : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += ` C ${f(c1)} ${f(c2)} ${f(p2)}`;
  }
  return closed ? d + ' Z' : d;
}

export function poly(pts: CPt[], closed = true): string {
  return `M ${pts.map(f).join(' L ')}${closed ? ' Z' : ''}`;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** 兩組同拓樸的控制點內插 */
export function lerpPts(a: CPt[], b: CPt[], t: number): CPt[] {
  if (a.length !== b.length) throw new Error(`拓樸不一致:${a.length} vs ${b.length}`);
  return a.map((p, i) => {
    const q = b[i];
    const m: Pt = [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
    return p.length > 2 ? ([m[0], m[1], p[2]] as CPt) : m;
  });
}

export const mirror = (p: CPt): CPt => (p.length > 2 ? [-p[0], p[1], p[2]] : [-p[0], p[1]]) as CPt;

/** 右半邊(由頂點到底點,兩端在中線上)展開成左右對稱的封閉輪廓 */
export function symmetric(right: CPt[]): CPt[] {
  const mid = right.slice(1, -1);
  const left = mid.map(mirror).reverse();
  return [right[0], ...mid, right[right.length - 1], ...left];
}

export const mapPts = (pts: CPt[], fn: (p: Pt) => Pt): CPt[] =>
  pts.map((p) => {
    const q = fn([p[0], p[1]]);
    return p.length > 2 ? ([q[0], q[1], p[2]] as CPt) : q;
  });

export const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: Pt, s: number): Pt => [a[0] * s, a[1] * s];
export const len = (a: Pt) => Math.hypot(a[0], a[1]);
export const norm = (a: Pt): Pt => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
