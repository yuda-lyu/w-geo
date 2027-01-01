# 規則帳本:分層、補值與逐列計算

本檔為 `rulebook.md` 之分冊,總說明與〈分冊索引〉見該檔.本檔各條皆不涉液化與垂直應力之輸出(R-LIQ-OWNER-01).

## R-LAYER-FILL-01 分層、補值、合併、分區與剪力波速之輸出

### 規則

1. **回傳型別不因選項而異**:`complementDepthData` 於任何搜尋模式皆回數據陣列;起訖為同一列(`afterSearchMode` 為 `'no'`)即無可處理之段,原樣回傳.
2. **依原始層輸出者每列恰一次**:`calcLayersByCompress` 之 `baseOnOriginalLayers` 為 `true` 時,每一原始列輸出一次、次序同輸入,以 `layer_no` 標示所屬層.來源一律以列序追蹤,不依賴輸入列既有之指標欄,亦不因 `saveFromInds` 為 `false` 而停止追蹤.
3. **缺值不歸類**:分類依據值非有效數字(`isenum` 為假)者不與門檻比較(`null`、`''` 與數字比較時會被當成 0),該列不輸出,同其他分類方法之無分區者.
4. **深度缺值或非正數者不算剪力波速**:`calcCptVelocityShear` 含深度項之四式(`Sinotech(2023)` 兩式、`Andrus(2007)` 兩式)以 `isDepth` 守門,不以 0 代入.全部十二式之結果於寫入 `vs` 之一處經 `toFinNum`,不輸出 `NaN`、`Infinity`(負值之非整數次方、0 之負次方、`log10(0)`;`Hegazy and Mayne(1995) for all` 於錐尖阻抗約 13 kPa 以下即如此).不符者 `vs` 為 `null`(該函數對其他無效輸入之既有作法,無 `err` 欄).
5. **每次合併恰執行一次**:`mergeByDepthStartEnd` 逐次合併時,由該輪結果接續,不得對合併前之列重算(會重複呼叫使用端之 `funMerge`、重複計入來源指標).
6. **進位間隔須為正**:`calcDepthMaxCeil`、`calcDepthMinFloor` 之 `interval` 以 `isenum(v, { use: 'positive' })` 判定,不符取預設 0.1.
7. **`returnZone` 回實際採用之圖之分區**:`simplifyRamsey`、`simplifyRobertson1986`、`1990`、`2009` 各回傳分支中,分區與分類須取自同一張圖.

### 盤點指令與站點全集(2027-01-01)

| 規則 | 盤點 | 站點 |
| --- | --- | --- |
| 1 | `Grep "return$" src/complementDepthData.mjs` | 0 命中 |
| 2 | `Grep "trackInds" src` | `calcLayersByCompress.mjs` 定義 1、`optMerge` 1、`mergeLayerParams` 2 |
| 3 | `Grep "< ici\.max" src` | `calcCptLayers.mjs` 1 站(`Ic`、`Icn` 共用) |
| 4 | `Grep "isDepth\(" src/calcCptVelocityShear.mjs` | 定義 1、四式各 1;`v.vs = toFinNum(vs)` 1 站 |
| 6 | `Grep "use: 'positive'" src/calcDepthMaxMin.mjs` | 2 站 |
| 7 | `Grep "returnZone \? i" src/calcCptClassify.mjs` | 每列冒號前後之圖別(`FrQt`／`BqQt` 等)須一致 |

### 已知缺口(未處理)

- `mergeByDepthStartEnd` 之 `typeMerge` 為 `'up'` 而 `saveFromInds` 為 `true` 時,合併後之 `fromInds` 只留上層者.
- `calcLayersByCompress` 之 `keyMgType` 預設固定為 `'type'`,不隨 `keyType`;自訂 `keyType` 者須一併給 `keyMgType`.

### 測試對應

`test/unit-layerAndFill.test.mjs`(期望值為手算、獨立算式或性質).單跑:`npx mocha --no-parallel test/unit-layerAndFill.test.mjs --timeout 180000`.

## R-ROW-ERR-01 逐列計算拋錯者須記入 `err`

### 規則

1. 逐列計算之函數(`calcIntrpPsdContentIso`、`calcIntrpPsdContentUscs`、`calcRelaPlasticity`、`calcRelaPorous`、`calcRelaPsdContent`)某列拋錯時,該列照回而以 `src/lib/_addRowErr.mjs` 之 `addRowErr(dt, err)` 記入失敗原因,其餘列不受影響.
2. 原因取 `String(err)`(如 `Error: invalid dt.GSD`,同垂直應力計算之字面);既有之 `err`(非空字串)保留於前並以 `, ` 相接,已含相同原因者不重複;不改傳入之列.
3. `src` 不得有空的 `catch`.
4. 帶 `err` 之列接著送入液化分析者,該原因併入其輸出之 `err` 與 `errLayers`(該函數合併既有 `err` 之作法),各計算值不變.

### 盤點指令與站點全集(2027-01-01)

- `Grep "catch \((err|e)\) ?\{ ?\}" src`:須只剩 `calcLiquefactionAddErr.mjs` 2 站(刻意不改:液化檔案,依 R-LIQ-OWNER-01).
- `Grep "addRowErr\(" src`:定義 1、上列五檔各 1.
- `buildSvsAndSvps.mjs` 之 `catch` 以固定訊息重拋而不含原因,刻意不改(其輸出流入垂直應力).

### 測試對應

`test/unit-layerAndFill.test.mjs` 之 `failure of a row is recorded in err`.後三個函數以一般資料不會拋錯,測試以暫時改寫 `Number.isFinite` 注入故障.
