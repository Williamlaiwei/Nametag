// 共同 Rig:所有風格、性別、年紀共用的人物座標規格。
// 長度單位 u = 頭高。頭部用獨立的局部座標(頭頂 y=0、下巴 y=1、中線 x=0),
// 再由 Hh 與頭頂位置換成畫布座標,所以頭怎麼縮放,五官與髮型都跟著走。
import { clamp, lerp, symmetric, type CPt } from './geom.ts';
import type { Derived, FaceLayout, Pt, Rig, StyleSpec } from './types.ts';

export const CANVAS_W = 1000;
export const GROUND_Y = 1440;
/** 預留頭頂空間:最高的人 + 髮型體積 */
export const VIEW = { x: 0, y: 90, w: 1000, h: 1400 };

/** 臉的版面(男女、年紀、胖瘦連續變化) */
export function faceLayout(d: Derived): FaceLayout {
  const { faceWidth: fw, jawWidth: jw, jawRoundness: jr, cheekVolume: cv, maturity: m, genderT: g } = d;
  const right: CPt[] = [
    [0, 0],
    [0.15 * fw, 0.006],
    [0.275 * fw, 0.04],
    [0.355 * fw, 0.115],
    [0.392 * fw, 0.23],
    [0.4 * fw + cv, 0.42],
    [0.372 * fw + cv * 1.3, 0.63],
    [0.3 * jw * lerp(1, 0.94, jr), 0.83 - 0.035 * jr],
    [0.152 * jw * (0.82 + 0.34 * jr), 0.968 - 0.012 * jr],
    [0, 1],
  ];
  const outline = symmetric(right) as [number, number][];
  const eyeY = 0.5 + 0.06 * (1 - m) + 0.012 * g;
  return {
    outline,
    eyeX: 0.19 * d.featureSpacing,
    eyeY,
    eyeRx: 0.098 * d.eyeScale,
    eyeRy: 0.106 * d.eyeScale,
    browY: eyeY - 0.12 - 0.01 * (1 - g),
    browX: 0.19 * d.featureSpacing,
    browW: 0.115,
    noseY: eyeY + 0.175,
    mouthY: 0.79 - 0.03 * (1 - m),
    mouthW: 0.1 + 0.01 * (1 - g),
    earX: 0.4 * fw + cv + 0.004,
    earY: eyeY + 0.1,
    earH: 0.24,
    hairlineY: 0.185 + 0.03 * d.elder * (1 - g) - 0.01 * (1 - m),
    templeX: 0.385 * fw,
    templeY: 0.19,
    skullR: 0.4 * fw,
    jawX: 0.3 * jw * lerp(1, 0.94, jr),
    jawY: 0.83 - 0.035 * jr,
  };
}

/** 臉輪廓在高度 y 的半寬(線性內插輪廓右半邊) */
export function halfWidthAt(face: FaceLayout, y: number): number {
  const n = face.outline.length;
  const half = (n + 1) / 2; // 右半邊含頭頂與下巴
  let prev = face.outline[0];
  for (let i = 1; i < half + 0; i++) {
    const p = face.outline[i];
    if (y <= p[1] || i === half - 1) {
      const t = clamp((y - prev[1]) / Math.max(1e-6, p[1] - prev[1]));
      return lerp(prev[0], p[0], t);
    }
    prev = p;
  }
  return 0;
}

/** 肩關節的 x(u):讓手臂外緣剛好落在肩寬上 */
export const shoulderJointX = (w: { shoulder: number; arm0: number }) => w.shoulder - w.arm0 * 0.95;

export function computeRig(d: Derived, style: StyleSpec, figure = 0): Rig {
  const S = d.stature;
  const hr = d.headRatio;
  const Hh = S / hr;
  const cx = CANVAS_W / 2;
  const top = GROUND_Y - S;
  const g = d.genderT;
  const m = d.maturity;
  const b = d.buildN;
  const fa = d.figureA;
  const P = (x: number, y: number): Pt => [cx + x * Hh, top + y * Hh];

  // 垂直:頭到胯下的軀幹長度固定在 u 單位(頭身比小的人腿就短),腿吸收剩下的長度
  const torsoK = lerp(0.92, 1, m) + 0.05 * d.heightN;
  const ty = (v: number) => 1 + (v - 1) * torsoK;
  const crotch = ty(2.72);
  const sole = hr;
  const ankle = sole - lerp(0.3, 0.27, m);
  const y = {
    chin: 1,
    neckBase: ty(1.2),
    shoulder: ty(lerp(1.27, 1.3, g)),
    armpit: ty(1.64),
    chest: ty(lerp(1.84, 1.88, g)),
    waist: ty(lerp(2.14, 2.1, g)),
    hip: ty(lerp(2.42, 2.44, g)),
    crotch,
    knee: lerp(crotch, ankle, 0.5),
    ankle,
    sole,
  };

  // 水平半寬
  const wf = lerp(0.8, 1, m);
  const pos = Math.max(0, b);
  const neg = Math.min(0, b);
  const w = {
    neck: 0.2 * d.neckWidth,
    shoulder: lerp(0.8, 0.63, g) * wf * (1 + 0.1 * b) * (1 + 0.09 * fa * (1 - g)) * (1 - 0.03 * d.elder),
    armpit: lerp(0.55, 0.46, g) * wf * (1 + 0.18 * b),
    chest: lerp(0.6, 0.5, g) * wf * (1 + 0.2 * b) * (1 + fa * lerp(0.12, 0.13, g)),
    waist: lerp(0.5, 0.385, g) * wf * (1 + 0.5 * pos + 0.28 * neg) * (1 - 0.11 * fa * g) * (1 + 0.04 * d.elder),
    hip: lerp(0.54, 0.62, g) * wf * (1 + 0.3 * b) * (1 + 0.1 * fa * g),
    thigh: lerp(0.27, 0.31, g) * wf * (1 + 0.36 * b),
    knee: lerp(0.185, 0.18, g) * wf * (1 + 0.26 * b),
    ankle: lerp(0.115, 0.1, g) * wf * (1 + 0.12 * b),
    arm0: lerp(0.17, 0.125, g) * wf * (1 + 0.36 * b) * (1 + 0.32 * fa * (1 - g)),
    arm1: lerp(0.135, 0.105, g) * wf * (1 + 0.26 * b) * (1 + 0.18 * fa * (1 - g)),
    arm2: lerp(0.088, 0.072, g) * wf * (1 + 0.12 * b),
  };

  const armAngle = 0.1 + 0.05 * b;
  const armLen = 0.255 * hr + 0.02;
  const legCx = (yy: number) => lerp(w.hip * 0.5, w.hip * 0.46, clamp((yy - y.crotch) / (y.ankle - y.crotch)));

  const face = faceLayout(d);
  const A: Record<string, Pt> = {};
  const set = (k: string, p: Pt) => (A[k] = p);
  set('headTop', P(0, 0));
  set('hairline', P(0, face.hairlineY));
  set('templeL', P(-face.templeX, face.templeY));
  set('templeR', P(face.templeX, face.templeY));
  set('earL', P(-face.earX, face.earY));
  set('earR', P(face.earX, face.earY));
  set('eyeL', P(-face.eyeX, face.eyeY));
  set('eyeR', P(face.eyeX, face.eyeY));
  set('jawL', P(-face.jawX, face.jawY));
  set('jawR', P(face.jawX, face.jawY));
  set('chin', P(0, 1));
  set('neck', P(0, y.neckBase));
  set('shoulderL', P(-shoulderJointX(w), y.shoulder + 0.16));
  set('shoulderR', P(shoulderJointX(w), y.shoulder + 0.16));
  set('chest', P(0, y.chest));
  set('waist', P(0, y.waist));
  set('hip', P(0, y.hip));
  set('crotch', P(0, y.crotch));
  for (const s of [-1, 1]) {
    const tag = s < 0 ? 'L' : 'R';
    const jx = s * shoulderJointX(w);
    const jy = y.shoulder + 0.16;
    const dx = Math.sin(armAngle);
    const dy = Math.cos(armAngle);
    set(`elbow${tag}`, P(jx + s * dx * armLen * 0.52, jy + dy * armLen * 0.52));
    set(`wrist${tag}`, P(jx + s * dx * armLen, jy + dy * armLen));
    set(`knee${tag}`, P(s * legCx(y.knee), y.knee));
    set(`ankle${tag}`, P(s * legCx(y.ankle), y.ankle));
  }

  void style;
  void figure;
  return { face, S, Hh, cx, top, groundY: GROUND_Y, anchors: A, P, w, y, armAngle, armLen, legCx };
}
