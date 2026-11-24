// 場景 → SVG 字串(Studio、測試、預覽 PNG 用;App 用 V2Avatar.tsx 畫同一份場景)。
import type { Palette } from './material.ts';
import type { Node } from './types.ts';
import type { Scene } from './scene.ts';

export type SvgOptions = { anchors?: boolean; background?: string; idPrefix?: string };

const attr = (n: number) => String(Math.round(n * 10) / 10);

export function sceneToSvg(scene: Scene, pal: Palette, o: SvgOptions = {}): string {
  const pre = o.idPrefix ?? 'c';
  let nid = 0;
  const defs: string[] = [];
  const miss = new Set<string>();
  const col = (r: string | undefined): string => {
    if (!r) return 'none';
    if (r === 'none') return 'none';
    const v = pal[r];
    if (!v) {
      miss.add(r);
      return '#FF00FF';
    }
    return v;
  };
  const walk = (n: Node): string => {
    if (n.k === 'g') {
      const inner = n.kids.map(walk).join('');
      let cp = '';
      if (n.clip) {
        const id = `${pre}${nid++}`;
        defs.push(`<clipPath id="${id}"><path d="${n.clip}"/></clipPath>`);
        cp = ` clip-path="url(#${id})"`;
      }
      const op = n.op !== undefined ? ` opacity="${n.op}"` : '';
      return `<g${cp}${op}>${inner}</g>`;
    }
    const f = n.fill === undefined ? 'none' : col(n.fill);
    const st = n.stroke ? ` stroke="${col(n.stroke)}" stroke-width="${attr(n.sw ?? 1)}" stroke-linecap="round" stroke-linejoin="round"` : '';
    const op = n.op !== undefined && n.op !== 1 ? ` opacity="${n.op}"` : '';
    const tf = n.tf ? ` transform="translate(${attr(n.tf[0])} ${attr(n.tf[1])})"` : '';
    const dash = n.dash ? ` stroke-dasharray="${n.dash}"` : '';
    return `<path d="${n.d}" fill="${f}"${st}${op}${tf}${dash}/>`;
  };
  const body = scene.parts.map((p) => `<g data-part="${p.id}">${walk(p.node)}</g>`).join('\n');
  const v = scene.view;
  const bg = o.background ? `<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" fill="${o.background}"/>` : '';
  const anchors = o.anchors ? anchorOverlay(scene) : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${v.x} ${v.y} ${v.w} ${v.h}" width="${v.w}" height="${v.h}"><defs>${defs.join('')}</defs>${bg}${body}${anchors}</svg>`;
  if (miss.size) console.warn('[avatar-v2] 缺少顏色角色:', [...miss].join(', '));
  return svg;
}

/** 骨架與錨點 */
export function anchorOverlay(scene: Scene): string {
  const { anchors } = scene.rig;
  const dots = Object.entries(anchors)
    .map(([k, p]) => `<circle cx="${attr(p[0])}" cy="${attr(p[1])}" r="5" fill="#ff2d55" stroke="#fff" stroke-width="1.5"/><text x="${attr(p[0] + 7)}" y="${attr(p[1] - 4)}" font-size="13" fill="#d10042" font-family="monospace">${k}</text>`)
    .join('');
  const pair = (a: string, b: string) => (anchors[a] && anchors[b] ? `<line x1="${anchors[a][0]}" y1="${anchors[a][1]}" x2="${anchors[b][0]}" y2="${anchors[b][1]}" stroke="#00b4ff" stroke-width="2.5" opacity=".7"/>` : '');
  const bones = [
    ['chin', 'neck'], ['neck', 'chest'], ['chest', 'waist'], ['waist', 'hip'], ['hip', 'crotch'],
    ['shoulderL', 'elbowL'], ['elbowL', 'wristL'], ['shoulderR', 'elbowR'], ['elbowR', 'wristR'],
    ['crotch', 'kneeL'], ['kneeL', 'ankleL'], ['crotch', 'kneeR'], ['kneeR', 'ankleR'], ['shoulderL', 'shoulderR'],
  ].map(([a, b]) => pair(a, b)).join('');
  return `<g data-overlay="rig">${bones}${dots}</g>`;
}
