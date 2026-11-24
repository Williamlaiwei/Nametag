# Avatar V2 開發說明

分支:`avatar-v2`。App 本身**沒有改變**:`AVATAR_V2_ENABLED = false`,ClassicAvatar 與 `MULTI_STYLE_ENABLED` 都沒動。
唯一影響 App 的改動:PersonEditor 切換性別時不再重設服裝(改用語意轉換)。

## 怎麼看成果

```bash
cd app
npm run avatar:studio     # 產生 assets/avatar/studio/index.html 與 sheets/*.png
npm run avatar:test-v2    # 回歸測試(460 項)
```

- 互動頁:用瀏覽器開 `app/assets/avatar/studio/index.html`(V1/V2 並排、縮圖、測試矩陣、Contact Sheet、骨架與控制點、JSON 匯入匯出)。
- 靜態圖:`app/assets/avatar/studio/sheets/`(`hero.png` 為主視覺,`gender/build/height/age/hair/outfit/color/skin/figure/contact/thumbs.png` 為固定測試矩陣)。

## 架構(`app/src/lib/avatar/v2/`)

| 檔案 | 角色 |
|---|---|
| `types.ts` | `AvatarInput`、`Derived`、`Rig`、`FaceLayout`、節點型別 |
| `params.ts` | 參數相容層:`FaceConfig + build + height` → 內部參數(`genderT`、`headRatio`、`faceWidth`、`jawWidth`、`jawRoundness`、`cheekVolume`、`neckWidth`、`featureSpacing`、`facialMaturity`…);服裝語意 ID 與 `convertOutfitIndex` |
| `rig.ts` | 共同 Rig:命名錨點、頭部局部座標(u = 頭高)、臉版面、身體剖面 |
| `geom.ts` | Catmull-Rom 樣條、對稱、同拓樸內插 |
| `material.ts` | 基底色 → shade / deep / hi / line;黑白也有細節 |
| `parts/body.ts` `head.ts` `hair.ts` `clothes.ts` | 零件生成;全部由 Rig 推導,不是固定素材 |
| `scene.ts` | 組裝;**幾何(依形狀參數快取)與顏色(調色盤)分離** |
| `svg.ts` / `V2Avatar.tsx` | 同一份場景輸出 SVG 字串(Studio)或 react-native-svg(App) |
| `matrix.ts` | 固定測試矩陣(Studio 與測試共用) |

## 與原計畫的差異(請注意)

1. **共同拓樸的實現方式**:沒有做「男、女各一份素材再內插」,而是用同一組參數化控制點,
   男女只差在 `genderT` 驅動的數值,所以拓樸天生一致,測試會驗證 0–7 路徑結構完全相同。
2. **服裝是參數化生成,不是描摹素材**:貼合身體、跟著胖瘦與身材,Base / Shadow / Highlight / Outline / Trim / Pattern / Accessory 都由程式疊出。
3. **參考圖**:`reference-manifest.json` 中只有 3 張在 V2 開發時實際檢視過(`verified: true`);其餘摘自 `avatar-status.md`,韓/日製作時會逐張檢視。

## 目前美術狀態

可驗收的是「系統」:頭身比(年紀 / 身高 / 性別)、胖瘦聯動臉頸身、性別 0–7 連續變化、頭髮貼頭骨、衣服換色保有明暗。
**美術細節還沒到商業插畫等級**:眼睛與嘴偏簡單、鞋子偏扁、手部偏簡化、髮型只有 4 款基礎形狀、
服裝皺褶是示意線條。這些是 Phase 3 驗收後的主要迭代方向。

## 尚未做(依 Phase 順序)

- Phase 4:服裝材質細修、更多皺褶與圖樣層。
- Phase 5:韓式、日式。
- Phase 6:設定頁整合(獨立的 V2 開關與 Renderer Registry)、效能、列表快取。
