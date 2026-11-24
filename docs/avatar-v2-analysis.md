# Avatar V2 分析報告

分析基準:checkpoint `checkpoint/pre-avatar-v2`(2026-11-24)。

## A. 檔案結構與關鍵檔案

**執行期(App)**

| 檔案 | 角色 |
|---|---|
| `components/Face.tsx` | `FaceConfig`(v:2)、`DEFAULT_FACE`、`parseFace`、`FaceAvatar`(分派入口:先找分層設計,沒有就退回經典小人) |
| `lib/avatarStyles.tsx` | `StyleId`、`STYLES`、`MULTI_STYLE_ENABLED` 總開關、`AVATAR_DESIGNS`(key = `風格:年紀`) |
| `lib/avatar/layered.tsx` | `LayeredAvatar`:組色、算變形、逐層畫 `<Path>`;`designSupports` 決定能不能用 |
| `lib/avatar/compose.ts` | 純函式:`pickShapes`、`resolveColor`、`layerPath` |
| `lib/avatar/warp.ts` | 純函式:體型、身高、身材三種變形,`shade` |
| `lib/avatar/classic/ClassicAvatar.tsx` | 經典小人(手算座標,100×140) |
| `lib/avatar/us/{male,female}.ts`、`kr/male.ts` | **自動產生**的素材資料,不可手改 |
| `lib/avatar/{us,kr,jp}/index.ts` | 登錄表;`JP_DESIGNS = {}` 為空 |
| `lib/capture.ts` | 參數範圍、調色盤、標籤、袖長/褲長表 |
| `components/PersonEditor.tsx` | 捏臉 UI |
| `components/Settings.tsx`、`app/(tabs)/settings.tsx` | 風格設定(被開關隱藏) |
| `db/index.ts` | SQLite;`people.face` 存 JSON,`height`/`build` 為獨立欄位 |

**建置期(`scripts/avatar/`)**:`us-*.source.mjs`(手描)、`raster/*`(自動描圖 → `data/kr-male.json`)、`characters.mjs`(登錄)、`build.mjs`(產生 `.ts`、分層 SVG、manifest)、`test.mjs`(預覽 PNG)。`compose.ts` / `warp.ts` 同時被 App 與腳本使用,這個架構要保留。

## B. Parameter Inventory

| 參數 | 儲存 | 範圍/預設 | 映射 |
|---|---|---|---|
| gender | `face.gender` | 0–7,預設 1,`>=4` 為女 | 二元:`isFemale` 選 `:m`/`:f` 素材 |
| age | `face.age`、`face.years?` | 階段 0–5 預設 3;歲數 5–80 | 只決定選哪套素材,不影響比例 |
| skin | `face.skin` | `skinPalette(region)` 11 段,預設 2 | `skin` 角色 |
| hair | `face.hair` | 0–4,預設 2 | `h{n}` |
| hairTexture | `face.hairTexture` | 0/1 | **無任何渲染使用**(保留資料欄位) |
| hairColor | `face.hairColor` | 0–9,預設 1 | `SHOW_HAIR_COLOR=false` 隱藏 UI |
| topHue/topLight | `face.*` | 0–14 / 0–1 | `clothColor` |
| botHue/botLight | `face.*` | 同上 | 同上 |
| outfit | `face.outfit` | 0–5 | `o{n}`;男女語意不同 |
| figure | `face.figure` | 0–3 | `warpPathFigure` |
| height | `people.height` | 0–1,預設 0.5 | `heightWarp` |
| build | `people.build` | 0–1(5 段) | `buildScale` 0.86 / 1 / 1.3 |
| glasses | 由 `hook` 的「眼鏡」推出 | bool | `glasses` 層 |
| style | settings `avatar_style` | classic/kr/jp/us | 全域設定 |

## C. Template / Preset Inventory

- classic:唯一在用。
- us:`3:m`、`3:f`,手描,最完整。停用。
- kr:只有 `3:m`,自動描圖,1 髮型 1 服裝。停用。
- jp:空。
- 停用點:`MULTI_STYLE_ENABLED = false`、`settings.tsx` 以同一開關隱藏選項、`FaceAvatar` 取不到設計即退回經典小人;`designSupports` 在髮型/服裝缺素材時整個退回經典。

## D. Reference Image Inventory

見 `docs/avatar-status.md`(人工盤點)與 `app/assets/avatar/reference-manifest.json`(V2 建立的機器可讀版)。

## E. 問題與根因

1. **衣服難上色**:只有 8 個顏色角色,素材內寫死約 14 種 hex。
2. **臉不隨胖瘦聯動**:`head` 層只做均勻縮放與平移,`build` 不影響頭。
3. **頭身比固定**:頭大小畫死在素材裡,`headScale` 只有 ±25%。
4. **性別無法平滑**:`gender` 0–7 只被當 bool,男女兩套路徑拓樸不同,無法內插。
5. **頭髮難定位**:頭髮與臉靠相同的絕對座標與相同變形對齊,沒有錨點。
6. **風格難共存**:每個風格各帶 zones/bumps,沒有共同骨架。

其他:`hairTexture` 無渲染;`Image/Gemini…` 與 `docs/reference/Gemini…` 重複。

## F. 實作順序

0 保存 → 1 共同 Rig 與參數相容層 → 2 Avatar Studio 與測試矩陣 → 3 美式男女基礎原型 → 4 材質與換色 → 5 韓/日 → 6 設定頁整合與效能。
