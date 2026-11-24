// 固定測試矩陣:Avatar Studio 與回歸測試共用(純資料)。
import { DEFAULT_INPUT } from './params.ts';
import type { AvatarInput } from './types.ts';

export type Case = { label: string; patch: Partial<AvatarInput> };
export type Matrix = { id: string; title: string; base: Partial<AvatarInput>; rows: { title: string; base?: Partial<AvatarInput>; cases: Case[] }[] };

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const MALE = { gender: 0 };
const FEMALE = { gender: 7 };

export const MATRICES: Matrix[] = [
  {
    id: 'gender',
    title: '1. 性別光譜 0–7(其他參數固定)',
    base: { outfit: 1 },
    rows: [{ title: '性別 0 → 7', cases: range(8).map((g) => ({ label: `g${g}`, patch: { gender: g, outfit: 1 } })) }],
  },
  {
    id: 'build',
    title: '2. 體型 5 段(男 / 女)',
    base: {},
    rows: [
      { title: '男', base: MALE, cases: range(5).map((i) => ({ label: ['瘦', '偏瘦', '普通', '偏壯', '壯'][i], patch: { build: i / 4 } })) },
      { title: '女', base: FEMALE, cases: range(5).map((i) => ({ label: ['瘦', '偏瘦', '普通', '偏壯', '壯'][i], patch: { build: i / 4 } })) },
    ],
  },
  {
    id: 'height',
    title: '3. 身高:極矮 → 極高(男 / 女)',
    base: {},
    rows: [
      { title: '男', base: MALE, cases: [0, 0.25, 0.5, 0.75, 1].map((h) => ({ label: `h${h}`, patch: { height: h } })) },
      { title: '女', base: FEMALE, cases: [0, 0.25, 0.5, 0.75, 1].map((h) => ({ label: `h${h}`, patch: { height: h } })) },
    ],
  },
  {
    id: 'age',
    title: '4. 年紀 5 → 80 歲(男 / 女)',
    base: {},
    rows: [
      { title: '男', base: MALE, cases: [5, 8, 12, 16, 20, 30, 45, 60, 80].map((y) => ({ label: `${y}歲`, patch: { years: y } })) },
      { title: '女', base: FEMALE, cases: [5, 8, 12, 16, 20, 30, 45, 60, 80].map((y) => ({ label: `${y}歲`, patch: { years: y } })) },
    ],
  },
  {
    id: 'hair',
    title: '5. 髮型 0–4(男 / 中間 / 女)',
    base: {},
    rows: [
      { title: '男', base: MALE, cases: range(5).map((h) => ({ label: ['光頭', '寸頭', '短髮', '油頭', '長髮'][h], patch: { hair: h } })) },
      { title: 'g3.5', base: { gender: 3 }, cases: range(5).map((h) => ({ label: ['光頭', '寸頭', '短髮', '油頭', '長髮'][h], patch: { hair: h } })) },
      { title: '女', base: FEMALE, cases: range(5).map((h) => ({ label: ['光頭', '寸頭', '短髮', '油頭', '長髮'][h], patch: { hair: h } })) },
    ],
  },
  {
    id: 'outfit',
    title: '6. 服裝索引 0–5(男側 / 女側)',
    base: {},
    rows: [
      { title: '男側索引', base: MALE, cases: range(6).map((o) => ({ label: `m${o}`, patch: { outfit: o } })) },
      { title: '女側索引', base: FEMALE, cases: range(6).map((o) => ({ label: `f${o}`, patch: { outfit: o } })) },
    ],
  },
  {
    id: 'color',
    title: '7. 衣服顏色:黑 / 灰 / 白 / 紅 / 黃 / 綠 / 藍 / 紫(上衣 + 下身)',
    base: { outfit: 1 },
    rows: [
      {
        title: '上衣',
        cases: [
          [0, 0, '黑'], [1, 0, '灰'], [2, 0, '白'], [3, 1, '紅亮'], [5, 1, '黃亮'], [7, 0, '綠暗'], [11, 1, '藍亮'], [12, 0, '紫暗'],
        ].map(([h, l, n]) => ({ label: String(n), patch: { topHue: h as number, topLight: l as number } })),
      },
      {
        title: '下身',
        cases: [
          [0, 0, '黑'], [1, 0, '灰'], [2, 0, '白'], [3, 0, '紅暗'], [5, 1, '黃亮'], [7, 1, '綠亮'], [10, 0, '藍暗'], [12, 1, '紫亮'],
        ].map(([h, l, n]) => ({ label: String(n), patch: { botHue: h as number, botLight: l as number } })),
      },
    ],
  },
  {
    id: 'skin',
    title: '8. 膚色 11 段 × 髮色',
    base: { gender: 2 },
    rows: [
      { title: '膚色', cases: range(11).map((s) => ({ label: `s${s}`, patch: { skin: s } })) },
      { title: '髮色', cases: range(10).map((s) => ({ label: `h${s}`, patch: { hairColor: s } })) },
    ],
  },
  {
    id: 'figure',
    title: '9. 身材 0–3(男 肌肉 / 女 曲線)',
    base: {},
    rows: [
      { title: '男', base: MALE, cases: range(4).map((f) => ({ label: `f${f}`, patch: { figure: f } })) },
      { title: '女', base: FEMALE, cases: range(4).map((f) => ({ label: `f${f}`, patch: { figure: f } })) },
    ],
  },
];

/** 交互組合:固定種子的隨機角色(給 contact sheet 與回歸測試) */
export function randomCharacters(n: number, seed = 1): AvatarInput[] {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pick = (k: number) => Math.floor(rnd() * k);
  return range(n).map(() => ({
    ...DEFAULT_INPUT,
    gender: pick(8),
    years: 5 + pick(76),
    skin: pick(11),
    hair: pick(5),
    hairColor: pick(10),
    topHue: pick(15),
    topLight: pick(2),
    botHue: pick(15),
    botLight: pick(2),
    outfit: pick(6),
    figure: pick(4),
    build: pick(5) / 4,
    height: rnd(),
    glasses: rnd() < 0.3,
  }));
}
