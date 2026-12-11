# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`.

## 索引

| 條目 | 內容 | 位置 |
| --- | --- | --- |
| R-JUDGE-FINITE-01 | 送入 wsemi `judge` 之運算元須為有限數:取自資料之值先 `cdbl`(2026-10-31,wsemi 1.9.35～1.9.36 `judge` 改以 `isenum` 判定且容差改 12 位有效數字) | 本檔 |
| R-LIQ-CLONE-01 | 液化分析內部函數之複製與共用計算:公開入口複製一次、內部不重複複製、較快之複製須與 `cloneDeep` 同結果、與 PGA 無關之前段於多 PGA 間只算一次;輸出須與 1.2.49 逐字相同(2026-11-28,Gitea #232) | 本檔 |
| R-INTERP1-DUPX-01 | 交給 wsemi `interp1` 之資料不得含相鄰重複 x;重複 x 沿用舊版之取值(2026-12-08,排程第 1009 項之下游) | 本檔 |
| R-OPT-KEY-01 | 給了 opt 之鍵名或選項即須生效:讀欄位用鍵名變數、往深度工具函數轉傳鍵名、傳給被呼叫函數之選項名須存在(2026-12-11,排程第 1070 項) | 本檔 |
| R-OPT-READ-01 | 使用者之 opt 一律以 wsemi `getOptReader` 讀取:只讀自有屬性、每鍵一次、無效取預設(K3),決定資料口徑之鍵無效即拋(2026-12-11,排程第 1070 項 b 輪批 1) | 本檔 |
| R-SMOOTH-WIN-01 | `smoothDepthByKey` 窗形之優先序(點數窗 > 深度窗 > 預設點數窗 5)與不改呼叫端物件(2026-12-11,排程第 1070 項) | 本檔 |
| R-INPUT-CLEAR-01 | 參數檢測與自動清除:必要參數無效即拒絕且訊息固定不含值、標記先去頭尾空白再比對、訊息寫「自動清除」者確實清為 `null`(2026-12-11,排程第 1070 項) | 本檔 |

## R-JUDGE-FINITE-01 送入 `judge` 之運算元須為有限數

**背景**:wsemi 1.9.35～1.9.36(`rulebook_breaking.md` 第 45、46 項)起,`judge(x1, op, x2)` 以 `isenum` 判定運算元:`Infinity`、`-Infinity`、`'0x10'`、`'1e400'`、包裝物件 throw `x1 is not a number`(舊版 `isnum` 放行並照算);容差由固定 `eps = 1e-9` 改為 12 位有效數字(`preciseNum`).本套件之輸入檢查多以 `isnum` 把關(`isnum(Infinity)`、`isnum('0x10')`、`isnum('1e400')` 皆為 true),放行之值若原樣送入 `judge` 即 throw.

### 規則

1. 本套件 `src/` 內每一處 `judge(...)` 之運算元,取自輸入資料者**先經 `cdbl`**(`cdbl` 對 `isnum` 為 true 者回有限數:`±Infinity`、`'1e400'` 取正負最大有限數,`'0x10'` 取 16;非 `isnum` 者回 0),再送入;與同函數內其餘比較之取值方式一致.
2. 程式內運算所得(非直接取自資料)之運算元,不另包 `cdbl`,但須確知不會溢位為 `Infinity`(見已知限制).
3. 保留原值之輸出(如 `sepDepthStartEndByDepth` 分割時寫入之 `di`)仍用原值,比較用另存一個有限數變數(`dic`).
4. 不得為了遷就容差語意改變而改寫測試期望或加繞道;該類差異列待裁示(本輪全套 879,052 次 `judge` 呼叫新舊結果全同,無此類).

### 盤點指令與站點全集(21 行,2026-10-31)

盤點:`Grep "\bjudge\(" src`(須 21 行).判準:已套(運算元已 `cdbl` 或為程式所得之有限數)/本輪補套/刻意不套.

| 站點 | 運算元 | 判準 |
| --- | --- | --- |
| `calcDepthStartEndByConnect.mjs:217,241` | `de0`、`ds1` | 已套(先 `cdbl`) |
| `calcDepthStartEndByConnect.mjs:254` | 末樣本 `depthEnd` | **本輪補套**(`de = cdbl(de)`) |
| `calcDepthStartEndByGroup.mjs:407` | `dc0`、`dc1` | 已套 |
| `calcDepthStartEndByGroup.mjs:485,489` | `rdc`(樣本 `keyDepth`) | **本輪補套**(`rdc = cdbl(rdc)`);`ds`、`de` 為 `calcDepthStartEndByDepth` 之計算所得,見已知限制 1 |
| `calcDepthStartEndByDepth.mjs:203` | `dc0`、`dc1` | 已套 |
| `calcDepthStartEndByDepth.mjs:279` | 末樣本 `depthEnd` | 刻意不套:為同函數 `de = cdbl(dc1)` 所得之有限數 |
| `checkDepthStartEnd.mjs:176,195,201` | `ds1`、`de1`、`de0` | 已套 |
| `checkDepth.mjs:144` | `dc0`、`dc1` | 已套 |
| `groupByDepthStartEnd.mjs:362,378` | `ds1`、`de1`、`de0` | 已套 |
| `groupByDepthStartEnd.mjs:407,411` | `rdc`(樣本 `keyDepth`) | **本輪補套**(`rdc = cdbl(rdc)`);`ds`、`de` 已 `cdbl` |
| `sepDepthStartEndByDepth.mjs:233` | `di`(分割深度) | **本輪補套**(`dic = cdbl(di)`);`ds`、`de` 已 `cdbl` |
| `calcLayersByMerge.mjs:145` | `de0`、`ds1` | 已套 |
| `mergeByDepthStartEnd.mjs:640,774` | `de0`、`ds1` | 已套 |
| `calcClassifyUscs.mjs:244` | `ckJudge` 之 `value1`、`value2` | **待裁示**(見已知限制 2):以 lodash `isNumber`(含 `Infinity`)把關,兩極大有限數相加溢位為 `Infinity` 時現 throw(舊版回 `err`) |

### 已知限制

1. `calcDepthStartEndByGroup` 之 `ds`、`de`(`calcDepthStartEndByDepth` 以 `(dc0 + dc1) / 2` 算出):兩相鄰樣本深度皆約 `1e308` 以上時相加溢位為 `Infinity`,`judge` 現 throw `x2 is not a number`(舊版回傳起訖深度含 `Infinity` 之無意義結果).深度達此量級無實務意義,**刻意不修**,已記 README〈Breaking changes〉.
2. `calcClassifyUscs.mjs` `ckJudge`:同上之 throw,待主控與使用者裁示作法(見 `sgud/state/state.md` 待裁示).

### 測試對應

| 站點 | 測試檔(新增案) |
| --- | --- |
| `calcDepthStartEndByConnect.mjs:254` | `test/calcDepthStartEndByConnect.test.mjs` 之 `f7`(4 案:`'0x10'`、`-Infinity`、`Infinity`、`'1e400'`) |
| `calcDepthStartEndByGroup.mjs:485,489` | `test/calcDepthStartEndByGroup.test.mjs` 之 `f5`(4 案:`'0x10'` 精確值;`'1e400'`、`Infinity`、`-Infinity` 各樣本恰歸屬一群組) |
| `groupByDepthStartEnd.mjs:407,411` | `test/groupByDepthStartEnd.test.mjs` 之 `f6`(4 案) |
| `sepDepthStartEndByDepth.mjs:233` | `test/sepDepthStartEndByDepth.test.mjs` 之 `f7`(4 案) |

執行:`npm test`(本套件 `package.json` 之 test script);只跑此四檔:`npx mocha --no-parallel test/calcDepthStartEndByConnect.test.mjs test/calcDepthStartEndByGroup.test.mjs test/groupByDepthStartEnd.test.mjs test/sepDepthStartEndByDepth.test.mjs --timeout 180000`(以 `quiet-run --lock` 包).

## R-LIQ-CLONE-01 液化分析內部函數之複製與共用計算

**背景**:使用端以 `calcLiquefactionSptForCriticalPga` 求臨界 PGA,每個 PGA(預設 100 個)皆完整重跑 `calcLiquefactionSpt`,其內各層函數入口各自 `cloneDeep`,排序欄位又以 wsemi `strleft`/`strright` 逐鍵判斷(每次呼叫皆做參數檢測),單孔約 0.8 秒(Gitea #232).使用端之成果以 `JSON.stringify` 寫出,輸出有任何一位不同即須全部重算,故**加速不得改變任何輸出**.

### 規則

1. **公開函數之入口複製一次且保留**(呼叫端之輸入不被修改):`calcLiquefactionSpt`、`calcLiquefaction.calc`(`liquefactionCore` 非 `usePrepared` 時)、`calcVerticalStress`、`calcLiquefactionExtractErr`.不得為加速而移除.
2. **內部串接之函數不重複複製**:只有輸入為「本流程剛複製出、無他處引用」之列時,才可原地修改(`liqPL`、`liqSett`、`liqH1`、`liqH1PL` 之輸入為 `liqFS` 逐列新複製者).仍被他處引用者必須複製:`liqParams` 之結果於多個 PGA 共用(`liqFS` 先複製才寫入)、`calcVerticalStress` 之 `core` 兩次讀同一 `ltdt`、`calcLiquefactionSptByPrepared` 拋錯時之 `cap.preCalc`(首個 PGA 拋錯時即其回傳之 `ltdt`).
3. **較快之複製須與 `cloneDeep` 同結果**:`cloneRowFlat` 只對「原型為 `Object.prototype`、無自有 symbol 鍵、無 `__proto__` 鍵、各值皆原始型別(含 `null`、`undefined`)」之列逐鍵指派,其餘一律交 `cloneDeep`(巢狀值、類別實例、陣列等).只回傳末列者以 `calcLiquefactionExtractErrLastone` 只複製末列(與整體複製後取末列同結果).
4. **與 PGA 無關之前段只算一次**:`calcLiquefactionSptForCriticalPga` 之首個 PGA 照原流程計算(`calcLiquefactionSptCore`),以 `cap` 擷取 `preCalc`(液化分析前之各列)與 `prepared`(`liqParams` 之結果);其後之 PGA 以 `calcLiquefactionSptByPrepared` 只改寫各列 `PGA` 再接續 `liqFS` 以後各步.前段(複製、清除應力、`AddPropsBasic`、`AddPropsAdv`、深度檢查、排序、`liqParams` 之地下水位、深度與孔隙參數、垂直應力、`Mw`、振動形式)皆不讀 PGA,唯 `getPGA` 讀各列之 `PGA` 而寫回,即改寫之值.**前段任何一步改為讀 PGA(新增欄位、改公式)時,本共用即不成立**,須把該步移到 `liqFS` 之後或改回逐 PGA 計算.前段拋錯者(`cap.prepared` 不存在)其後各 PGA 皆照原流程(含 console 輸出次數).
5. **熱路徑上與 wsemi 函數等價之字串判斷可改原生寫法**,註解寫明等價依據:`isStrStartWith(k, t)` ≡ `strleft(k, size(t)) === t`、`isStrEndWith(k, t)` ≡ `strright(k, size(t)) === t`(`t` 為非空 ASCII 字串).排序欄位每列只以 `each` 取一次鍵值(`kvs`)供各次遍歷共用.
6. **浮點運算之次序不得改變**;不改 PGA 之掃描方式(不二分、不提前結束,`ltdtRes` 保留完整筆數).
7. 改動本條所列之任何站點前後,**以對拍工具逐字比對新舊版**(見下〈驗證〉),0 不同才可交付.

### 盤點指令與站點全集(2026-11-28)

盤點:`Grep "cloneDeep\(|cloneRowFlat\(" src/calcLiquefaction.mjs src/calcLiquefactionSpt.mjs src/calcLiquefactionExtractErr.mjs src/calcLiquefactionSptForCriticalPga.mjs src/calcVerticalStress.mjs`,扣除 `// console.log` 註解行須 11 處.判準:保留(公開入口或有他處引用)/快速路徑/只複製末列/刻意不改.

| 站點 | 用途 | 判準 |
| --- | --- | --- |
| `calcLiquefactionSpt.mjs` `calcLiquefactionSptCore` 入口 `ltdt = cloneDeep(ltdt)` | 公開入口 | 保留(規則 1) |
| `calcLiquefactionSpt.mjs` `calcLiquefactionSptByPrepared` 之 `cloneDeep(cap.preCalc)` | 拋錯時回傳液化分析前之各列 | 保留(規則 2,`preCalc` 可能即首個 PGA 之回傳) |
| `calcLiquefaction.mjs` `liquefactionCore` 入口 `rows = cloneDeep(rows)` | 公開入口;亦保護 `calcLiquefactionSpt` 拋錯時之 `preCalc` | 保留(規則 1、2) |
| `calcLiquefaction.mjs` `liqFS` 之 `cloneRowFlat(row)` | 逐列複製,保護多 PGA 共用之 `prepared` | 快速路徑(規則 3) |
| `calcLiquefaction.mjs` `cloneRowFlat` 內 2 處 `cloneDeep(row)` | 不合快速路徑者之退回 | 保留 |
| `calcLiquefaction.mjs` `liqPL`、`liqSett`、`liqH1`、`liqH1PL` | 原各自 `cloneDeep(rows)` | 已移除(規則 2) |
| `calcLiquefactionExtractErr.mjs` 公開函數之 `cloneDeep(ltdt)` | 公開入口 | 保留(規則 1) |
| `calcLiquefactionExtractErr.mjs` `calcLiquefactionExtractErrLastone` 之 `cloneDeep(get(ltdt, ub))` | 只複製回傳之末列 | 只複製末列(規則 3) |
| `calcVerticalStress.mjs` `calcVerticalStress` 入口 | 公開入口 | 保留 |
| `calcVerticalStress.mjs` `core` 入口 | 兩次 `core` 讀同一 `ltdt` | 刻意不改(多 PGA 時只在首個 PGA 執行,已非熱點) |
| `calcLiquefactionSptForCriticalPga.mjs` `res = cloneDeep(...)` | 每次呼叫一次,`searchLimit` 會改寫 | 刻意不改(非熱點);同檔末段之 `calcLiquefactionExtractErr(ltdtRes, …)` 亦每次呼叫一次,刻意不改 |

### 驗證

- 凍結值測試:`test/unit-liquefactionFrozen.test.mjs`(期望值 `test/unit-liquefactionFrozen.json`,以 1.2.49 之 `src` 對 `test/tools/liqGen.mjs` 之合成輸入計算後凍結,比對「呼叫後之輸入＋輸出」之型別化序列化、拋錯與 console 輸出).執行:`npx mocha --no-parallel test/unit-liquefactionFrozen.test.mjs --timeout 180000`(以 `quiet-run --lock` 包).改 `liqGen.mjs` 之產生邏輯即須以 1.2.49 之 `src` 重產(`node test/tools/liqFrozenMake.mjs <1.2.49之根>`),不可以改後之程式碼重產.
- 新舊對拍:`git archive <基準commit> src | tar -x -C ./tmp/ref`,再 `node test/tools/liqDuel.mjs ./tmp/ref . critical,spt,calcSpt,calcCpt,extractErr,vstress 500`,末行須為 `DUEL PASS`.
- 使用端之實際呼叫參數夾具(Gitea #232,含使用端之鑽孔試驗數據)由主控保管,不入本庫.
- 裁示之行為改變(第 b 輪批 1,R-OPT-READ-01)使部分案與 1.2.49 不同:拋錯前不再印 `PGA`、`Mw` 輸入值;`unitSvSvp` 無效於入口拋錯;`pgaMax`、`pgaSlice` 非正取預設.凍結 json 不重產,`unit-liquefactionFrozen.test.mjs` 逐案列明例外(E1～E3)與其期望.以 `a7ee66d` 為對拍基準時,`critical`、`spt` 兩組因此不同;批 1 提交後以其 commit 為基準.

## R-INTERP1-DUPX-01 交給 wsemi `interp1` 之資料不得含相鄰重複 x,重複 x 沿用舊版之取值

**背景**:wsemi 後續版之 `interp1` 遇有效點中相鄰兩點 x 相同時整組回 `{ err: 'invalid ps[<i>]: must have a distinct x' }`,1.9.108(含)以前照常內插.本套件之曲線內插含重複 x(相同深度之樣本、相同粒徑、液化沉陷 TS 法於 `CSR=0` 時各體積應變曲線之 `N160` 皆為 0),輸出須維持舊版之值,且本套件可先於 wsemi 發布(新舊版下結果相同).

### 規則

1. 呼叫 wsemi `interp1` 之 `ps` 無相鄰重複 x(依 x 排序者即嚴格遞增);相鄰重複 x 一律經 `src/lib/_interp1DupX.mjs`,不得直接交給 wsemi.無相鄰重複 x 者原樣呼叫.
2. 重複 x 之處置即舊版實際行為(實跑舊版確認):不做單調檢查亦不反轉,照給定順序處理(故遞減且含重複 x 之資料於中間點一律「超出範圍」);範圍以第 1 點與末點之 x 為界,超出回 `{ err: 'out of x-range', msg, data: { ps, x, xmin, xmax } }`(液化沉陷之外插讀 `data.ps`);`linear` 取依序第 1 個含 x 之線段(重複值左側用該組第 1 個 y、右側用末個 y;重複在起點且 x 等於該值時為 `0/0=NaN`);`blocks` 取該線段終點之 y;`stairs` 取依序第 1 個中點區間含 x 之點之 y,`xMin`／`xMax` 之擴充與檢查同舊版.
3. `interp1` 回之 `{ err }` 依各站點既有之錯誤通道回報(回傳物件、`console.log` 後回 `null`、記入 `err` 清單),不得改成靜默之 `null`.
4. 處理模組為自寫之理由:要保持的是舊版 wsemi `interp1` 對重複 x 之選段規則,後續版不再提供,亦無其他套件提供同一定義;線性之算術仍交 wsemi(以選定之 2 點線段呼叫).`w-gis` 另有內容相同之一份(`src/_interp1DupX.mjs`),改其一須同改另一.

### 盤點指令與站點全集(2026-12-08)

盤點:`Grep "wsemi/src/interp1\.mjs|_interp1DupX\.mjs" src`.

| 站點 | 資料 | 判準 |
| --- | --- | --- |
| `src/lib/_interp1DupX.mjs` | 處理模組:無相鄰重複 x 者原樣轉呼 wsemi `interp1` | 已套 |
| `buildInterpFun.mjs`(`calcRelaPlasticity`、`calcEstmRelativeDensity` 經此) | 依深度排序之樣本,同深度可有多筆 | 已套 |
| `intrpPsdBySize.mjs`(`dtIntrpPsd*`、`calcIntrpPsd*` 經此) | 使用端給定順序之粒徑曲線,可有重複粒徑 | 已套 |
| `calcLiquefaction.mjs` TS 法第二段(`interp(N160s, …, interp1DupX)`) | x 為各曲線內插所得之 `N160`,`CSR=0` 時全為 0 | 已套 |
| `calcLiquefaction.mjs` `interp` 之其餘呼叫(TS 法第一段、IY 法兩段、Seed 法 `CRR75` 兩段) | x 為固定曲線之值或固定標籤(`N172`、`FC`),嚴格單調(2026-12-08 逐條查) | 刻意不套(重複 x 不可能出現;位於熱路徑,不多掃一次) |
| `calcEstmVerticalStress.mjs`(`interp1` 4 處) | `buildSvsAndSvps` 經 `calcDepthStartEndByDepth` 者深度嚴格遞增(重複即先拋錯) | 刻意不套(重複 x 不可能出現) |

### 驗證

- 測試 `test/unit-interp1DupX.test.mjs`,案例與期望值(1.9.108 之實際輸出)在 `test/tools/interp1DupCases.mjs`;以「重複 x 即拒收」之替身(`test/tools/wsemiInterp1DupStrict.mjs`,經 `registerWsemiDupStrict.mjs` 導向 `src/` 之引用)重跑同組案例,結果須逐值相同且交給 wsemi 之資料無相鄰重複 x(任一站點改回直呼 wsemi 即轉紅;整流程案例使全部固定曲線皆經替身,曲線若被改出重複 x 亦轉紅).
- `CSR=0` 之體積應變維持 0.1%(`N160>0`)之案在上述案例檔.
- 單跑:`npx mocha --no-parallel test/unit-interp1DupX.test.mjs --timeout 180000`.

## R-OPT-KEY-01 給了 opt 之鍵名或選項即須生效

**背景**:排程第 1070 項之審計指出數處「給了 opt 卻不生效」:`dtIntrpPsdBySize` 取得 `opt.keyGSP` 後仍讀 `dt.GSP`;`buildSvsAndSvps` 未把深度鍵名轉傳給 `calcDepthStartEndByDepth`,迴圈內又寫死 `v.depth`;`buildInterpFun` 傳給 `calcDepthMax` 之 `useCeil` 不存在(其進位選項名為 `approximate`)而被靜默忽略.

### 規則

1. 讀資料列之欄位一律用 opt 解析後之鍵名變數(`v[keyDepth]`、`get(dt, keyGSP)`),不寫死預設欄名.
2. 呼叫本套件之深度工具函數(`calcDepthStartEndByDepth`、`calcDepthMax`、`calcDepthMin`、`calcDepthMaxMin`)時,轉傳 `keyDepth`、`keyDepthStart`、`keyDepthEnd`(或整個 `opt`).
3. 傳給被呼叫函數之選項名須存在於被呼叫函數(以 Grep 被呼叫函數之 `ro('<名>'`、`ro.num('<名>'`、`ro.int('<名>'` 核對);不存在之選項名會被靜默忽略.
4. 測試以「給自訂鍵名之結果與預設鍵名相同」為 oracle,另以同列放置預設欄名之誘餌值(與自訂欄不同),證明讀的是自訂欄.

### 盤點指令與站點全集(2026-12-11)

盤點:`Grep "(calcDepthStartEndByDepth|calcDepthMax|calcDepthMin|calcDepthMaxMin)\(" src`(扣除定義與 JSDoc 範例須 8 處).判準:已轉傳/本輪補套/已知缺口.

| 站點 | 判準 |
| --- | --- |
| `buildInterpFun.mjs` `calcDepthMax` | **本輪補套**:鍵名已轉傳;選項 `useCeil` 改 `approximate`(stairs 之範圍上限以 0.1m 進位) |
| `buildSvsAndSvps.mjs` `calcDepthStartEndByDepth` | **本輪補套**:轉傳三個鍵名;迴圈內 `svs`、`svps`、`rds`、`rsats` 之深度改讀 `[keyDepth]` |
| `calcCptLayers.mjs`、`calcCptUnitWeight.mjs`、`calcDepthStartEndFromCenter.mjs` `calcDepthStartEndByDepth` | 已轉傳(整個 `opt`) |
| `calcDepthStartEndByGroup.mjs` `calcDepthStartEndByDepth` | 已轉傳(三鍵名與 `depthEndMax`) |
| `calcDepthMaxMin.mjs` `calcDepthMax`、`calcDepthMin` | 已轉傳(整個 `opt`) |
| `dtIntrpPsdBySize.mjs` 讀 `GSP` | **本輪補套**(`get(dt, keyGSP, '')`) |
| `dtIntrpPsdContentIso.mjs`、`dtIntrpPsdContentUscs.mjs` `find(psds, …)` 與取 fraction | 已套(第 b 輪批 1):以 `[keySize]`、`[keyFraction]` 讀 |

### 測試對應

`test/unit-optApplied.test.mjs` 之 `D-GE02`(7 案)、`D-GE03`(4 案)、`D-GE04`(5 案)、`D-GE17`(3 案,經具名匯出 `buildIntrpSvSvp`).單跑:`npx mocha --no-parallel test/unit-optApplied.test.mjs --timeout 180000`(以 `quiet-run --lock` 包).

## R-OPT-READ-01 使用者之 opt 之讀取與無效值處置

**背景**:舊碼以 lodash `get` 讀 opt,會讀到原型鏈之繼承鍵;數值鍵以 `isnum` 把關,收 `'0x10'`、`'Infinity'`;`unitSvSvp` 給 `'xx'` 時 SPT 液化不拋錯而各列無安全係數.主控裁示(第 b 輪):訊息只改非液化函數(B 乙);`unitSvSvp` 各函數族保留「未給」語意、給了而無效一律拋(D 乙);`ratio`、`rsatIni` 無效取預設(裁 6 甲).

### 規則

1. 使用者傳入之 opt 一律以 `getOptReader`(變數名 `ro`)讀取,不用 lodash `get`、解構或點號.
2. `ro(key, def, check, desc)` **必帶 check**(不給 check 一律回 def,等於該鍵永遠失效).數值鍵 `ro.num`(`isenum`,`'0x10'`、`Infinity` 無效),整數鍵 `ro.int`(`iseint`);字串、函數、布林、列舉、陣列各給對應之 check(陣列連元素一起判).
3. 決定資料口徑之鍵(`unitSvSvp`)經 `src/lib/_num.mjs` 之 `readUnitSvSvp(ro, { required })`(`ro.strict`);CPT 與垂直應力 `required: true`,SPT 液化 `required: false`(取 `'kPa'`).
4. 同一讀取器同一鍵只讀一次;無效時另取預設之鍵須沿用同一取值者(如 `rsatIni`)於入口讀一次再傳入,不在下層重讀.迭代(`calcCptUnitWeight`)與逐列(`calcCpt`)之處各自建讀取器重讀,同舊版.
5. 向下展開整份 opt 時,只在 `ro.opt === 'object'` 時展開(`{ ...(ro.opt === 'object' ? opt : {}), … }`),否則非一般物件之鍵經展開復活.
6. 套件內部建構之 cfg 若以解構讀且鍵可能缺,先鋪預設(`{ …預設, ...cfg }`),使解構只讀自有屬性.

### 盤點指令與站點全集(2026-12-11)

- `Grep "get\((opt|optParam|optExt|cfg)\b" src`:扣除 `//` 註解行,只剩 `calcLiquefaction.mjs`(批 3)與 `lib/_interp1DupX.mjs`(刻意不套).
- `Grep "\bro\(\s*'\w+'\s*(,\s*[^,]+)?\)\s*(//.*)?$" src`:0 命中(規則 2).

| 站點 | 判準 |
| --- | --- |
| `src` 內讀使用者 opt 之公開函數(除下列各列) | 已套(接線案見測試對應) |
| `calcLiquefaction.mjs` 之 opt 讀取(`unitSvSvp`、`methods`、`waterLevel*`、`Mw`、`PGA`、`vibrationType`、`coe_a`) | 刻意不套(熱路徑,批 3:須效能量測與對拍) |
| `calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga` 之 `PGA`、`Mw`、`waterLevel*` 值之判定 | 刻意不套(以 `ro.read` 取原值、判定式不變,批 3) |
| `lib/_interp1DupX.mjs` 之 `get(opt, …)` | 刻意不套(R-INTERP1-DUPX-01;opt 由套件內部建構) |
| `complementDepthData` 之 `getSuitable*`、`calcLayersByCompress` 之 `mergeThinLayers`、`calcCpt` 之 `calcRobQtnAndIcn` 之 `cfg` | 刻意不套(內部 cfg,非使用者 opt;缺鍵者已鋪預設,規則 6) |

### 測試對應

`test/unit-optReader.test.mjs`(646 案:各函數接線案,以污染 `Object.prototype` 之繼承鍵驗不讀原型鏈;無效值取預設;「未給」等於明給預設;`unitSvSvp` 嚴格且先於 `PGA`/`Mw` 檢查;不回顯;警告標籤與邊界;`keySize`/`keyFraction`).單跑:`npx mocha --no-parallel test/unit-optReader.test.mjs --timeout 180000`(以 `quiet-run --lock` 包).

## R-SMOOTH-WIN-01 `smoothDepthByKey` 窗形之優先序與不改呼叫端物件

### 規則

1. `ranger.countHalf` 為非負之有效整數(wsemi `iseint` 之 `count`,0～4294967295;`Infinity`、`'0x10'`、`'0b1'`、大於 4294967295 之整數無效——`isp0int` 依數學定義收此等值,不用)→ 點數窗;否則 `ranger.depthHalf` 為正有限數(`isenum` 之 `positive`)→ 深度窗;兩者皆無效或皆未給 → 點數窗 5.兩者皆給時用點數窗(主控裁示,2026-12-11).
2. 不改寫呼叫端 `rows` 之物件:寫入深度與平滑值前先複製該列(`{ ...v, … }`).
3. 優先序寫入 JSDoc 之 `ranger`、`countHalf`、`depthHalf` 說明.

### 已知影響

`calcCpt` 之 `methodSmooth` 為 `'average'`、`'averageIn95'` 且未給 `ranger` 時,其預設 `depthHalf=0.25` 自本輪起實際生效(舊版因預設點數窗而忽略);`'none'` 不受影響.量化見 README〈Breaking changes〉.

### 測試對應

`test/unit-optApplied.test.mjs` 之 `D-GE05`(11 案,含「深度窗與點數窗結果至少一處不同」之前提斷言,oracle 為以獨立寫法算之窗內平均;`countHalf` 為 `Infinity`、`'0x10'` 之案於 `isp0int` 版為紅).

## R-INPUT-CLEAR-01 參數檢測與自動清除

依主控跨套件規格〈輸入參數之檢測機制〉(K2 一般參數必填、V19 訊息格式 `invalid <名>: must be <說明>`、V20 訊息不含輸入值、§3.2 標記先去頭尾空白再比對且區分大小寫).

### 規則與站點(2026-12-11)

| 站點 | 規則 |
| --- | --- |
| `calcPropInterfaceFrictionAngle.mjs` `xMeanTarget` | 以 `isenum` 判定,無效即 reject `invalid xMeanTarget: must be a valid number`;有效者 `cdbl` |
| `calcPropInterfaceFrictionAngle.mjs` 有效點數 | 0 點維持 `no effective data`;1、2 點 reject `invalid ltdt: must be an array of at least 3 points with valid x and y`(UE/LE 之信賴區間需自由度 `nps-2 >= 1`);不倚賴 w-statistic `studentTInv` 拒絕值之型別 |
| `calcClassifyUscs.mjs` `LL`、`PI` 之標記(`-`、`NP`) | 先 `trim` 再比對,區分大小寫(同 `calcLiquefaction`) |
| `relaPlasticity.mjs` `LL`、`PL`、`PI` <=0 | 記 `<名>為數字但<=0，自動清除` 後清為 `null`,不參與反算 |
| `relaPorous.mjs` `rd`、`rsat`、`GS`、`e` <=0 | 同上;`rd`、`rsat` 介於 0 與水單位重之間者保留值並維持原訊息(含值,屬後續輪次) |

### 測試對應

`test/unit-optApplied.test.mjs` 之 `D-GE06`(3 案)、`D-GE07`(3 案,含 0 點維持 `no effective data` 之案)、`D-GE10`(3 案)、`D-GE14`(5 案).
