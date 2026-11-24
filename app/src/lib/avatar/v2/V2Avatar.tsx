import { useId, useMemo, type ReactElement } from 'react';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { buildPalette, type Palette } from './material.ts';
import { colorsOf, geometryKey } from './params.ts';
import { buildScene, US_STYLE, type Scene } from './scene.ts';
import type { AvatarInput, Node, StyleSpec } from './types.ts';

// Avatar V2 的 React Native 渲染器。幾何(buildScene)與顏色(buildPalette)分開快取:
// 單純換衣服 / 膚色 / 髮色時只重新查表上色,不重算任何 SVG 路徑。

function draw(n: Node, pal: Palette, pre: string, counter: { i: number }, defs: ReactElement[], key: string): ReactElement {
  if (n.k === 'g') {
    let clipProp: string | undefined;
    if (n.clip) {
      const id = `${pre}${counter.i++}`;
      defs.push(
        <ClipPath key={id} id={id}>
          <Path d={n.clip} />
        </ClipPath>,
      );
      clipProp = `url(#${id})`;
    }
    return (
      <G key={key} clipPath={clipProp} opacity={n.op}>
        {n.kids.map((k, i) => draw(k, pal, pre, counter, defs, `${key}.${i}`))}
      </G>
    );
  }
  const col = (r?: string) => (!r || r === 'none' ? 'none' : (pal[r] ?? '#FF00FF'));
  return (
    <Path
      key={key}
      d={n.d}
      fill={n.fill === undefined ? 'none' : col(n.fill)}
      stroke={n.stroke ? col(n.stroke) : undefined}
      strokeWidth={n.stroke ? n.sw : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={n.dash}
      opacity={n.op}
      transform={n.tf ? `translate(${n.tf[0]} ${n.tf[1]})` : undefined}
    />
  );
}

export function V2Avatar({ input, size, style = US_STYLE }: { input: AvatarInput; size: number; style?: StyleSpec }) {
  const rawId = useId();
  const pre = 'v' + rawId.replace(/[^a-zA-Z0-9]/g, '');
  const gKey = geometryKey(input, style.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const scene: Scene = useMemo(() => buildScene(input, style), [gKey]);
  const c = colorsOf(input);
  const pal = useMemo(() => buildPalette(c), [c.skin, c.hair, c.top, c.bottom]); // eslint-disable-line react-hooks/exhaustive-deps
  const tree = useMemo(() => {
    const defs: ReactElement[] = [];
    const counter = { i: 0 };
    const body = scene.parts.map((p, i) => <G key={p.id + i}>{draw(p.node, pal, pre, counter, defs, `${i}`)}</G>);
    return { defs, body };
  }, [scene, pal, pre]);
  const v = scene.view;
  return (
    <Svg width={(size * v.w) / v.h} height={size} viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}>
      <Defs>{tree.defs}</Defs>
      {tree.body}
    </Svg>
  );
}
