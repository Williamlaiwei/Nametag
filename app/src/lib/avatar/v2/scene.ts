// 場景組裝:幾何(依形狀參數,有快取)與顏色(依調色盤,不重算幾何)分離。
import { smooth } from './geom.ts';
import { buildPalette, type Palette } from './material.ts';
import { DEFAULT_INPUT, colorsOf, derive, geometryKey, isFemaleSide, outfitId } from './params.ts';
import { VIEW, computeRig } from './rig.ts';
import { arms, legs, shoes, torso } from './parts/body.ts';
import { clothes } from './parts/clothes.ts';
import { hair } from './parts/hair.ts';
import { head } from './parts/head.ts';
import { G_, P_, stroke, type Ctx } from './parts/util.ts';
import type { AvatarInput, Derived, Node, Part, Rig, StyleSpec } from './types.ts';

export const US_STYLE: StyleSpec = { id: 'us', name: '美式 V2', headRatioAdult: 5.0, sw: 7, swDetail: 4.4 };

export type Scene = {
  key: string;
  view: typeof VIEW;
  parts: Part[];
  rig: Rig;
  derived: Derived;
  /** 缺少的零件(開發模式標記;不會讓整個人物退回經典小人) */
  missing: string[];
};

const cache = new Map<string, Scene>();

export function buildScene(inp: AvatarInput, style: StyleSpec = US_STYLE): Scene {
  const key = geometryKey(inp, style.id);
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const d = derive(inp, style);
  const rig = computeRig(d, style);
  const c: Ctx = { sw: style.sw, swd: style.swDetail, style };
  const female = isFemaleSide(inp.gender);
  const oid = outfitId(inp.outfit, female);
  const missing: string[] = [];

  const parts: Part[] = [];
  const hairParts = hair(rig, d, inp.hair, c);
  parts.push(...hairParts.filter((p) => p.id === 'hair.back'));
  parts.push({ id: 'legs', node: G_(legs(rig, c)) });
  parts.push({ id: 'shoes', node: G_(shoes(rig, c)) });
  parts.push({ id: 'torso', node: torso(rig, c) });
  const cl = clothes(rig, d, oid, c);
  parts.push(...cl.filter((p) => p.id === 'bottom'));
  parts.push({ id: 'arms', node: G_(arms(rig, d, c)) });
  parts.push(...cl.filter((p) => p.id !== 'bottom'));
  parts.push(...head(rig, d, c));
  parts.push(...hairParts.filter((p) => p.id !== 'hair.back'));
  if (inp.glasses) parts.push(glasses(rig, c));
  if (cl.length === 0) missing.push(`outfit:${oid}`);

  const scene: Scene = { key, view: VIEW, parts, rig, derived: d, missing };
  cache.set(key, scene);
  if (cache.size > 96) cache.delete(cache.keys().next().value as string);
  return scene;
}

export function glasses(rig: Rig, c: Ctx): Part {
  const f = rig.face;
  const P = (x: number, y: number) => rig.P(x, y);
  const nodes: Node[] = [];
  for (const s of [-1, 1]) {
    const cx = s * f.eyeX;
    const rx = f.eyeRx * 1.62;
    const ry = f.eyeRy * 1.42;
    const pts = [P(cx - rx, f.eyeY - ry * 0.55), P(cx - rx * 0.4, f.eyeY - ry), P(cx + rx * 0.4, f.eyeY - ry), P(cx + rx, f.eyeY - ry * 0.55), P(cx + rx, f.eyeY + ry * 0.6), P(cx + rx * 0.4, f.eyeY + ry), P(cx - rx * 0.4, f.eyeY + ry), P(cx - rx, f.eyeY + ry * 0.6)];
    const d = smooth(pts, true, 0.2);
    nodes.push(P_(d, { fill: 'glass.lens', op: 0.22 }), P_(d, { fill: 'none', stroke: 'glass.frame', sw: c.sw * 0.95 }));
    nodes.push(stroke(smooth([P(s * (f.eyeX + f.eyeRx * 1.62), f.eyeY - ry * 0.3), P(s * (f.earX - 0.02), f.eyeY - ry * 0.2)], false), 'glass.frame', c.sw * 0.7));
  }
  nodes.push(stroke(smooth([P(-f.eyeX + f.eyeRx * 1.6, f.eyeY - 0.01), P(0, f.eyeY - 0.03), P(f.eyeX - f.eyeRx * 1.6, f.eyeY - 0.01)], false), 'glass.frame', c.sw * 0.7));
  return { id: 'glasses', node: G_(nodes) };
}

export function paletteFor(inp: AvatarInput): Palette {
  return buildPalette(colorsOf(inp));
}

export { DEFAULT_INPUT };
