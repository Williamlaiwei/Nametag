// 材質與顏色角色:從一個「基底色」衍生陰影、高光、輪廓、細節色。
// 黑與白也要有細節:深色的陰影壓得更深、高光抬得更多;淺色的陰影用帶色相的灰,高光用純白。
import { clamp } from './geom.ts';

type HSL = [number, number, number]; // h 0–360, s/l 0–1

export function hexToHsl(hex: string): HSL {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  let h = 0;
  let s = 0;
  if (d > 1e-6) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = clamp(s);
  l = clamp(l);
  const a = s * Math.min(l, 1 - l);
  const fn = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return '#' + [fn(0), fn(8), fn(4)].map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
}

export function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

export type Surface = { base: string; shade: string; deep: string; hi: string; line: string };

export const INK_COLOR = '#3B211B';

/** 衣服 / 頭髮用:亮度自適應 */
export function surface(base: string): Surface {
  const [h, s, l] = hexToHsl(base);
  const hueShift = h > 40 && h < 200 ? -8 : 8; // 陰影往藍紫偏、暖色往紅偏,避免髒灰
  const shadeL = Math.max(0.025, Math.min(l * 0.78, l - 0.085));
  const deepL = Math.max(0.015, Math.min(l * 0.58, l - 0.15));
  const hiL = l > 0.88 ? 1 : l < 0.3 ? l + 0.17 : l + (1 - l) * 0.34;
  const sat = s < 0.08 ? s : clamp(s * 1.06 + 0.03);
  return {
    base,
    shade: hslToHex(h + hueShift, sat, shadeL),
    deep: hslToHex(h + hueShift * 1.4, sat, deepL),
    hi: hslToHex(h - hueShift * 0.4, l > 0.88 ? 0 : sat * 0.9, hiL),
    line: mix(hslToHex(h, Math.min(0.5, s), Math.max(0.03, l * 0.3)), INK_COLOR, 0.45),
  };
}

/** 皮膚:陰影偏紅橘飽和,高光偏黃 */
export function skinSurface(base: string): Surface & { blush: string; lip: string } {
  const [h, s, l] = hexToHsl(base);
  return {
    base,
    shade: hslToHex(h - 2, clamp(s * 0.98), l * 0.9),
    deep: hslToHex(h - 4, clamp(s * 0.92), l * 0.79),
    hi: hslToHex(h + 3, s * 0.85, l + (1 - l) * 0.3),
    line: INK_COLOR,
    blush: hslToHex(h - 14, clamp(s + 0.15), clamp(l * 0.95 - 0.02)),
    lip: hslToHex(h - 18, clamp(s + 0.2), clamp(l * 0.78)),
  };
}

export type Colors = { skin: string; hair: string; top: string; bottom: string };
export type Palette = Record<string, string>;

export function buildPalette(c: Colors): Palette {
  const sk = skinSurface(c.skin);
  const hr = surface(c.hair);
  const tp = surface(c.top);
  const bt = surface(c.bottom);
  return {
    ink: INK_COLOR,
    'skin.base': sk.base, 'skin.shade': sk.shade, 'skin.deep': sk.deep, 'skin.hi': sk.hi, 'skin.blush': sk.blush, 'skin.lip': sk.lip,
    'hair.base': hr.base, 'hair.shade': hr.shade, 'hair.deep': hr.deep, 'hair.hi': hr.hi, 'hair.line': mix(hr.line, INK_COLOR, 0.6),
    'top.base': tp.base, 'top.shade': tp.shade, 'top.deep': tp.deep, 'top.hi': tp.hi, 'top.line': tp.line,
    'top.trim': mix(tp.base, tp.deep, 0.55),
    'bottom.base': bt.base, 'bottom.shade': bt.shade, 'bottom.deep': bt.deep, 'bottom.hi': bt.hi, 'bottom.line': bt.line,
    'bottom.stitch': hexToHsl(c.bottom)[2] > 0.55 ? mix(c.bottom, '#8a6a3a', 0.5) : mix(c.bottom, '#e8d9a8', 0.55),
    'eye.white': '#FFFFFF', 'eye.iris': '#6B4226', 'eye.irisHi': '#B07A4A', 'eye.irisDeep': '#3A2012', 'eye.pupil': '#1A0F0A',
    'shoe.base': '#F2EFE8', 'shoe.shade': '#D5CFC2', 'shoe.accent': '#4A6E9C', 'shoe.sole': '#FFFFFF', 'shoe.line': INK_COLOR,
    'glass.frame': '#2B2630', 'glass.lens': '#CFE6F5',
    'shirt.base': '#F6F3EC', 'shirt.shade': '#D9D3C6',
    accent: '#B23A48',
    metal: '#D9C27A',
    white: '#FFFFFF',
  };
}
