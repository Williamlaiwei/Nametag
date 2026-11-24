// Avatar V2 共用型別。純資料,不依賴 React,App 與 scripts/ 共用。

export type Pt = [number, number];

/** 顏色角色:幾何只寫角色名稱,實際顏色在繪製時由 Palette 查表,所以換色不需要重算路徑。 */
export type Role = string;

export type PathNode = {
  k: 'p';
  d: string;
  fill?: Role | 'none';
  stroke?: Role;
  sw?: number;
  op?: number;
  tf?: Pt; // 平移,用來做「錯位陰影」
  dash?: string;
};
export type GroupNode = {
  k: 'g';
  clip?: string; // clipPath 的路徑
  op?: number;
  kids: Node[];
};
export type Node = PathNode | GroupNode;

/** 一個零件(依 z 順序排列);id 用在 Studio 顯示與缺件偵測 */
export type Part = { id: string; node: Node };

/** 與 FaceConfig 相容的輸入(v2 的 FaceConfig 欄位 + build / height / glasses / region) */
export type AvatarInput = {
  gender: number; // 0–7
  age: number; // 年紀階段 0–5
  years?: number;
  skin: number;
  hair: number; // 0–4
  hairTexture: number;
  hairColor: number;
  topHue: number;
  topLight: number;
  botHue: number;
  botLight: number;
  outfit: number; // 0–5(舊索引,語意依性別側而定)
  figure: number; // 0–3
  build: number; // 0–1
  height: number; // 0–1
  glasses: boolean;
  region: 'asia' | 'other';
};

/** 由輸入推出的引擎內部參數(不是使用者滑桿) */
export type Derived = {
  genderT: number; // 0 男 … 1 女,連續
  maturity: number; // 0 兒童 … 1 成年
  elder: number; // 0 … 1(45 歲起)
  buildN: number; // -1 瘦 … +1 壯
  heightN: number; // -1 矮 … +1 高
  figureA: number; // 0–1
  headRatio: number; // 頭身(全身高 / 頭高)
  stature: number; // 全身高(畫布單位)
  // 臉(以頭高為單位 1)
  faceWidth: number;
  jawWidth: number;
  jawRoundness: number;
  cheekVolume: number;
  neckWidth: number;
  featureSpacing: number;
  facialMaturity: number;
  eyeScale: number;
};

/** 臉的版面(u 單位:頭高為 1,x 以頭中線為 0,y 由頭頂為 0 往下到下巴為 1) */
export type FaceLayout = {
  outline: [number, number][]; // 封閉輪廓控制點(順時針,從頭頂開始)
  eyeX: number;
  eyeY: number;
  eyeRx: number;
  eyeRy: number;
  browY: number;
  browX: number;
  browW: number;
  noseY: number;
  mouthY: number;
  mouthW: number;
  earX: number; // 耳朵貼臉的 x
  earY: number; // 耳朵中心 y
  earH: number;
  hairlineY: number; // 中線髮際線
  templeX: number;
  templeY: number;
  skullR: number; // 顱頂半寬(髮型外輪廓基準)
  jawX: number;
  jawY: number;
};

/** 命名錨點;座標是畫布座標 */
export type Rig = {
  face: FaceLayout;
  S: number; // 全身高
  Hh: number; // 頭高(畫布單位)
  cx: number;
  top: number; // headTop 的 y
  groundY: number;
  anchors: Record<string, Pt>;
  /** u 單位(頭高為 1)→ 畫布 */
  P: (x: number, y: number) => Pt;
  // 身體剖面(u 單位,半寬)
  w: {
    neck: number;
    shoulder: number;
    armpit: number;
    chest: number;
    waist: number;
    hip: number;
    thigh: number;
    knee: number;
    ankle: number;
    arm0: number;
    arm1: number;
    arm2: number;
  };
  // 身體高度(u 單位,由頭頂往下)
  y: {
    chin: number;
    neckBase: number;
    shoulder: number;
    armpit: number;
    chest: number;
    waist: number;
    hip: number;
    crotch: number;
    knee: number;
    ankle: number;
    sole: number;
  };
  armAngle: number; // 弧度
  armLen: number; // u(肩到手腕)
  legCx: (y: number) => number;
};

export type StyleSpec = {
  id: string;
  name: string;
  headRatioAdult: number;
  sw: number; // 主輪廓線寬
  swDetail: number; // 細節線寬
};
