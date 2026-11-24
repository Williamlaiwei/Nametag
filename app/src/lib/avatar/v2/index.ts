// Avatar V2 對外入口。
// V2 與舊的 MULTI_STYLE_ENABLED 是兩個獨立的開關:V2 尚未整合進設定頁(Phase 6),預設關閉。
import { US_STYLE } from './scene.ts';
import type { StyleSpec } from './types.ts';

/** V2 總開關。false 時 App 完全不使用 V2(Studio 與腳本不受影響)。 */
export const AVATAR_V2_ENABLED = false;

/** V2 風格註冊表(Renderer Registry)。韓、日在 Phase 5 加入。 */
export const V2_STYLES: Record<string, StyleSpec> = {
  us: US_STYLE,
};

export { V2Avatar } from './V2Avatar';
export { buildScene, paletteFor } from './scene.ts';
export { toInput, convertOutfitIndex, outfitId, OUTFIT_TABLE } from './params.ts';
export type { AvatarInput } from './types.ts';
