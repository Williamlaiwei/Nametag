// 參數相容層:舊的 FaceConfig(v2 格式)+ build / height → 引擎內部參數。
// 不新增使用者滑桿,也不改資料庫格式;所有新參數都由既有參數推導。
import { HAIR_COLORS, clothColor, skinPalette, stageToYears, GENDER_STEPS } from '../../capture.ts';
import { clamp, lerp, smoothstep } from './geom.ts';
import type { AvatarInput, Derived, StyleSpec } from './types.ts';
import type { Colors } from './material.ts';

// ───────── 服裝語意 ID ─────────
// 儲存的 outfit 仍是 0–5 索引(舊資料相容),但索引的意思依性別側不同。
// 引擎一律轉成語意 ID 再畫;PersonEditor 切換性別時用 convertOutfitIndex 保持「同一件衣服」。

export type OutfitId = 'tank' | 'tee_shorts' | 'tee_pants' | 'long_pants' | 'casual' | 'casual_skirt' | 'formal' | 'dress';

export const OUTFIT_TABLE: { male: OutfitId[]; female: OutfitId[] } = {
  male: ['tank', 'tee_shorts', 'tee_pants', 'long_pants', 'casual', 'formal'],
  female: ['tank', 'tee_shorts', 'long_pants', 'casual_skirt', 'formal', 'dress'],
};

export const isFemaleSide = (gender: number) => gender >= GENDER_STEPS / 2;

export function outfitId(index: number, female: boolean): OutfitId {
  const t = female ? OUTFIT_TABLE.female : OUTFIT_TABLE.male;
  return t[clamp(Math.round(index), 0, t.length - 1)];
}

const OUTFIT_FALLBACK: Partial<Record<OutfitId, OutfitId[]>> = {
  tee_pants: ['long_pants', 'tee_shorts'],
  casual: ['casual_skirt', 'long_pants'],
  casual_skirt: ['casual', 'long_pants'],
  dress: ['formal', 'casual_skirt'],
};

/** 性別側改變時,把舊索引換成「同一件衣服」在另一側的索引;對面沒有的款式用最接近的 */
export function convertOutfitIndex(index: number, fromFemale: boolean, toFemale: boolean): number {
  if (fromFemale === toFemale) return index;
  const id = outfitId(index, fromFemale);
  const to = toFemale ? OUTFIT_TABLE.female : OUTFIT_TABLE.male;
  const direct = to.indexOf(id);
  if (direct >= 0) return direct;
  for (const alt of OUTFIT_FALLBACK[id] ?? []) {
    const i = to.indexOf(alt);
    if (i >= 0) return i;
  }
  return Math.min(index, to.length - 1);
}

// ───────── 顏色 ─────────

export function colorsOf(inp: AvatarInput): Colors {
  const skinList = skinPalette(inp.region);
  return {
    skin: skinList[clamp(inp.skin, 0, skinList.length - 1)],
    hair: HAIR_COLORS[clamp(inp.hairColor, 0, HAIR_COLORS.length - 1)],
    top: clothColor(inp.topHue, inp.topLight),
    bottom: clothColor(inp.botHue, inp.botLight),
  };
}

// ───────── 推導參數 ─────────

const lerpTable = (table: [number, number][], v: number) => {
  if (v <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (v <= table[i][0]) {
      const [x0, y0] = table[i - 1];
      const [x1, y1] = table[i];
      return lerp(y0, y1, (v - x0) / (x1 - x0));
    }
  }
  return table[table.length - 1][1];
};

/** 年紀 → 頭身(兒童頭大);成年值由風格決定 */
const HEAD_RATIO_BY_YEARS: [number, number][] = [[5, 0.72], [10, 0.82], [15, 0.94], [20, 1]];
/** 年紀 → 身高比例 */
const STATURE_BY_YEARS: [number, number][] = [[5, 0.6], [10, 0.76], [15, 0.93], [20, 1]];

export function derive(inp: AvatarInput, style: StyleSpec): Derived {
  const genderT = clamp(inp.gender / (GENDER_STEPS - 1));
  const years = inp.years ?? stageToYears(inp.age);
  const maturity = smoothstep(5, 22, years);
  const elder = smoothstep(45, 80, years);
  const buildN = clamp((inp.build - 0.5) * 2, -1, 1);
  const heightN = clamp((inp.height - 0.5) * 2, -1, 1);
  const figureA = clamp(inp.figure / 3);

  // 頭身:成年基準 × 年紀係數;高 → 頭相對小(頭身多),矮 → 頭相對大;女生略小一點
  const headRatio =
    style.headRatioAdult * lerpTable(HEAD_RATIO_BY_YEARS, years) +
    0.42 * heightN * maturity -
    0.12 * genderT * maturity -
    0.1 * elder;
  const statureBase = lerp(1080, 1300, clamp(inp.height)) * lerp(1, 0.955, genderT * maturity);
  const stature = statureBase * lerpTable(STATURE_BY_YEARS, years) * (1 - 0.05 * elder);

  const faceWidth = (1 - 0.04 * genderT) * (1 + 0.11 * buildN) * (1 + 0.04 * (1 - maturity));
  const jawWidth = lerp(1.1, 0.84, genderT) * (1 + 0.16 * buildN) * lerp(0.82, 1, maturity);
  const jawRoundness = clamp(lerp(0.34, 0.74, genderT) + 0.28 * (1 - maturity) + 0.14 * buildN);
  const cheekVolume = (0.012 + 0.03 * Math.max(0, buildN) + 0.02 * (1 - maturity)) * (1 + 0.25 * genderT) - 0.012 * Math.max(0, -buildN);
  const neckWidth = lerp(1.06, 0.84, genderT) * (1 + 0.24 * buildN) * lerp(0.82, 1, maturity) * (1 + 0.1 * elder);
  const featureSpacing = lerp(1, 1.1, 1 - maturity) * lerp(1, 1.04, genderT) * (1 + 0.05 * buildN);
  const facialMaturity = maturity;
  const eyeScale = Math.min(1.12, lerp(1.0, 1.08, 1 - maturity) * lerp(1, 1.06, genderT) * (1 - 0.06 * elder));

  return {
    genderT, maturity, elder, buildN, heightN, figureA, headRatio, stature,
    faceWidth, jawWidth, jawRoundness, cheekVolume, neckWidth, featureSpacing, facialMaturity, eyeScale,
  };
}

/** 幾何快取 key:只含會改變形狀的參數(不含顏色) */
export function geometryKey(inp: AvatarInput, styleId: string): string {
  const years = inp.years ?? stageToYears(inp.age);
  return [
    styleId, inp.gender, Math.round(years), inp.hair, inp.hairTexture, outfitId(inp.outfit, isFemaleSide(inp.gender)),
    inp.figure, Math.round(inp.build * 100), Math.round(inp.height * 100), inp.glasses ? 1 : 0,
  ].join('|');
}

export const DEFAULT_INPUT: AvatarInput = {
  gender: 1, age: 3, skin: 2, hair: 2, hairTexture: 0, hairColor: 1, topHue: 11, topLight: 1, botHue: 10, botLight: 0,
  outfit: 2, figure: 0, build: 0.5, height: 0.5, glasses: false, region: 'asia',
};

/** FaceConfig(可為 null)+ 其他欄位 → 引擎輸入 */
export function toInput(
  face: Partial<AvatarInput> | null,
  extra: { build?: number; height?: number; glasses?: boolean; region?: 'asia' | 'other' } = {},
): AvatarInput {
  return {
    ...DEFAULT_INPUT,
    ...(face ?? {}),
    build: extra.build ?? 0.5,
    height: extra.height ?? 0.5,
    glasses: extra.glasses ?? false,
    region: extra.region ?? 'asia',
  };
}
