// 零件共用的節點建構輔助。
import type { Node, PathNode, Pt, Role, StyleSpec } from '../types.ts';

export const P_ = (d: string, o: Partial<PathNode> = {}): PathNode => ({ k: 'p', d, ...o });
export const G_ = (kids: Node[], clip?: string, op?: number): Node => ({ k: 'g', kids, clip, op });

export type Ctx = { sw: number; swd: number; style: StyleSpec };

/** 外輪廓(只描邊,蓋在最上面) */
export const outline = (d: string, c: Ctx, role: Role = 'ink', sw = c.sw): PathNode => P_(d, { fill: 'none', stroke: role, sw });

/**
 * 有明暗的色塊:先整片鋪陰影色,再把底色平移後蓋上去,就會在背光側留下一道新月形陰影。
 * extras 是額外的細節(高光、褶皺…),會被 clip 在輪廓內。
 */
export function shaded(
  d: string,
  c: Ctx,
  o: { base: Role; shade: Role; shift: Pt; extras?: Node[]; line?: Role; sw?: number; noLine?: boolean },
): Node {
  const kids: Node[] = [
    P_(d, { fill: o.shade }),
    P_(d, { fill: o.base, tf: o.shift }),
    ...(o.extras ?? []),
  ];
  const g = G_(kids, d);
  if (o.noLine) return g;
  return G_([g, outline(d, c, o.line ?? 'ink', o.sw ?? c.sw)]);
}

/** 細線(褶皺、縫線) */
export const stroke = (d: string, role: Role, sw: number, op?: number, dash?: string): PathNode =>
  P_(d, { fill: 'none', stroke: role, sw, op, dash });
