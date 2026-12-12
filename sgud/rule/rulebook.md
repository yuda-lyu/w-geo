# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`.

## 索引

| 條目 | 內容 | 位置 |
| --- | --- | --- |
| R-JUDGE-FINITE-01 | 送入 wsemi `judge` 之運算元須為有限數:取自資料之值先以有效數字判定,非有效數字走非數字分支(2026-10-31,wsemi 1.9.35～1.9.36 `judge` 改以 `isenum` 判定且容差改 12 位有效數字;2026-12-12 規則 1 由「先 `cdbl`」改) | 本檔 |
| R-NUM-JUDGE-01 | 位置參數與資料欄以有效數字(`isenum`)判定;計算所得值刻意不套(2026-12-12,排程第 1070 項 b 輪批 2a 非液化函數;同日批 3 擴及液化:方法參數、`calc` 之三段取值與應力閘門、SPT 液化之資料欄與 `PGA`/`Mw`/水位、`calcVerticalStress` 之 `rd`/`rsat`,熱路徑以 `isFinNum`) | 本檔 |
| R-MSG-V19-01 | 非液化函數之錯誤訊息固定句型 `invalid <名>: must be <條件>` 且不帶輸入值、拋錯前不回顯輸入;計算所得值之診斷訊息刻意不改;液化輸出內之傳遞文字以 `mapE4` 導出期望(2026-12-12,排程第 1070 項 b 輪批 2b) | 本檔 |
| R-LIQ-CLONE-01 | 液化分析內部函數之複製與共用計算:公開入口複製一次、內部不重複複製、較快之複製須與 `cloneDeep` 同結果、與 PGA 無關之前段於多 PGA 間只算一次;輸出須與 1.2.49 逐字相同(2026-11-28,Gitea #232) | 本檔 |
| R-INTERP1-DUPX-01 | 交給 wsemi `interp1` 之資料不得含相鄰重複 x;重複 x 沿用舊版之取值(2026-12-08,排程第 1009 項之下游) | 本檔 |
| R-OPT-KEY-01 | 給了 opt 之鍵名或選項即須生效:讀欄位用鍵名變數、往深度工具函數轉傳鍵名、傳給被呼叫函數之選項名須存在(2026-12-11,排程第 1070 項) | 本檔 |
| R-OPT-READ-01 | 使用者之 opt 一律以 wsemi `getOptReader` 讀取:只讀自有屬性、每鍵一次、無效取預設(K3),決定資料口徑之鍵無效即拋(2026-12-11,排程第 1070 項 b 輪批 1;2026-12-12 批 3 含 `calcLiquefaction`,無預設之 `Mw`/`PGA` 給了而無效即拋) | 本檔 |
| R-SMOOTH-WIN-01 | `smoothDepthByKey` 窗形之優先序(點數窗 > 深度窗 > 預設點數窗 5)與不改呼叫端物件(2026-12-11,排程第 1070 項) | 本檔 |
| R-INPUT-CLEAR-01 | 參數檢測與自動清除:必要參數無效即拒絕且訊息固定不含值、標記先去頭尾空白再比對、訊息寫「自動清除」者確實清為 `null`(2026-12-11,排程第 1070 項) | 本檔 |

## R-JUDGE-FINITE-01 送入 `judge` 之運算元須為有限數

**背景**:wsemi 1.9.35～1.9.36(`rulebook_breaking.md` 第 45、46 項)起,`judge(x1, op, x2)` 以 `isenum` 判定運算元:`Infinity`、`-Infinity`、`'0x10'`、`'1e400'`、包裝物件 throw `x1 is not a number`(舊版 `isnum` 放行並照算);容差由固定 `eps = 1e-9` 改為 12 位有效數字(`preciseNum`).本套件之輸入檢查多以 `isnum` 把關(`isnum(Infinity)`、`isnum('0x10')`、`isnum('1e400')` 皆為 true),放行之值若原樣送入 `judge` 即 throw.

### 規則

1. 取自輸入資料之值**先以有效數字判定**(`isenum`,見 R-NUM-JUDGE-01;共用函數 `toFinNum`),非有效數字者走該站原有之非數字分支(拋錯或略過),**不得**經 `cdbl` 折成數字後送入 `judge`(`cdbl` 把 `±Infinity` 夾為最大有限數、`'0x10'` 取 16、非數字取 0,皆使非數字被當數字).2026-12-12 依主控裁示改寫(舊版規則 1 為「先經 `cdbl`」).
2. 程式內運算所得(非直接取自資料)之運算元,不另包判定,但須確知不會溢位為 `Infinity`(見已知限制).
3. 保留原值之輸出(如 `sepDepthStartEndByDepth` 分割時寫入之 `di`)仍用原值,比較用另存一個有限數變數(`dic`).
4. 不得為了遷就容差語意改變而改寫測試期望或加繞道;該類差異列待裁示.

### 盤點指令與站點全集(21 行,2026-10-31)

盤點:`Grep "\bjudge\(" src`(須 21 行;2026-12-12 批 3 複盤仍 21 行,液化 6 檔 `calcLiquefaction*.mjs`、`calcVerticalStress.mjs` 無 `judge` 站,規則 1 之「先以有效數字判定、不得經 `cdbl` 折成數字」於其 `isnum`→`cdbl` 同形站一併套用,見 R-NUM-JUDGE-01 規則 9).判準:已套(運算元已 `cdbl` 或為程式所得之有限數)/本輪補套/刻意不套.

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
| `calcClassifyUscs.mjs:244` | `ckJudge` 之 `value1`、`value2` | **排入批 2b**(見已知限制 2):以 lodash `isNumber`(含 `Infinity`)把關,兩極大有限數相加溢位為 `Infinity` 時現 throw(舊版回 `err`) |

### 已知限制

1. `calcDepthStartEndByGroup` 之 `ds`、`de`(`calcDepthStartEndByDepth` 以 `(dc0 + dc1) / 2` 算出):兩相鄰樣本深度皆約 `1e308` 以上時相加溢位為 `Infinity`,`judge` 現 throw `invalid x2: must be a valid number`(舊版回傳起訖深度含 `Infinity` 之無意義結果).深度達此量級無實務意義,**刻意不修**,已記 README〈Breaking changes〉.
2. `calcClassifyUscs.mjs` `ckJudge`:同上之 throw,排入批 2b(見 `sgud/state/state.md` 待下一輪).

### 測試對應

2026-12-12 起各案斷言「走非有效數字分支」(訊息字面不變),取代原「比照 `cdbl` 折算」之期望;下游之 `cdbl` 保留(其輸入已先經判定).

| 站點 | 測試檔 |
| --- | --- |
| `calcDepthStartEndByConnect.mjs:254` | `test/calcDepthStartEndByConnect.test.mjs` 之 `f7`(4 案:`'0x10'`、`-Infinity`、`Infinity`、`'1e400'`) |
| `calcDepthStartEndByGroup.mjs:485,489` | `test/calcDepthStartEndByGroup.test.mjs` 之 `f5`(4 案,同上) |
| `groupByDepthStartEnd.mjs:407,411` | `test/groupByDepthStartEnd.test.mjs` 之 `f6`(4 案) |
| `sepDepthStartEndByDepth.mjs:233` | `test/sepDepthStartEndByDepth.test.mjs` 之 `f7`(4 案) |

執行:`npm test`(本套件 `package.json` 之 test script);只跑此四檔:`npx mocha --no-parallel test/calcDepthStartEndByConnect.test.mjs test/calcDepthStartEndByGroup.test.mjs test/groupByDepthStartEnd.test.mjs test/sepDepthStartEndByDepth.test.mjs --timeout 180000`(以 `quiet-run --lock` 包).

## R-NUM-JUDGE-01 位置參數與資料欄之數值判定

**背景**:wsemi `isnum` 放行 `'0x10'`、`'Infinity'`、`'1e400'`、`'1e-400'`、`'0b1'`、`±Infinity`;lodash `isNumber` 放行 `NaN`、`±Infinity`、`new Number`.本套件曾以兩者把關輸入,使十六進位字串被當 16、超界字串被當最大有限數.主控跨套件規格「輸入參數之檢測機制」(N1、N2、§7.2)規定:函數之**輸入**以有效數字判定.

### 規則

1. 有效數字 = finite 之 `number`,或 trim 後為十進位且 finite、非下溢之字串(wsemi `isenum`);布林、包裝物件、`null`、`''` 皆非.
2. **位置參數(N2)**:`isenum` 判定、`Number` 轉值,沿用該函數原通道(拋錯或回 `null`);範圍子型(`>0` 等)於轉換後檢查.
3. **資料欄位(N1)**:有效數字轉 `number`;原始字串為標記保留;兩者皆非走該站原有之「非數字」分支.`calcClassifyUscs` 之欄位以 `cvInput`(數值)與 `toNumOrMarker`(`LL`、`PI`)處理,`NaN`、`±Infinity`、`new Number` 改為非數字字串.
4. 共用函數 `toFinNum`、`toNumOrMarker` 置 `src/lib/_num.mjs`,每個呼叫點有接線測試(`test/unit-numJudge.test.mjs`).
5. **計算所得值一律不換判定**(裁示 A 甲):dspec §7.2 只規範輸入;換之即改變輸出(違 R-LIQ-CLONE-01).
6. 訊息字面不在本規則範圍,見 R-MSG-V19-01(2026-12-12 批 2b 已做).
7. **隱含判定亦為判定**:未先以 `isnum` 守門即呼叫 `cdbl(輸入)` 者(`cdbl` 把非 `isnum` 者轉 0、`±Infinity` 夾為 `±MAX_VALUE`)等於以 `cdbl` 判定,規格 §7.2 禁用於輸入之判定與轉換;一律改為 `toFinNum(v) ?? 0`(無效以 0 計).盤點:`Grep "cdbl\(" src` 逐站判「輸入／計算所得」,輸入者須經 `toFinNum` 或 `isenum` 守門(已守門者之 `cdbl` 為純轉換、可留).本輪改 `calcCptVelocityShear`(4 站)、`calcLayersByCompress`(4)、`checkDepthStartEnd`(4)、`cutByDepthStartEnd`(2)、`intrpPsdBySize`(2:粒徑 `bs`、通過百分比 `bf`;`bf` 無效者以 0 計).

8. **純轉換用 `Number`**(批 2b):`isenum` 為真之值,`Number(v)` 與 wsemi `cdbl(v)` 逐位相同(含 `-0`);`cdbl` 另將 `±Infinity`、`'1e400'` 夾成 `±MAX_VALUE`、非數字轉 0,於有效數字不會發生.故 `isenum` 守門(含函式前段迴圈已拒收無效者)之後之 `cdbl` 一律改 `Number`(26 檔 125 站;新舊對拍 2216 組,除字串 `interval` 之語意變更外逐位相同).**`isnum` 守門之後不得改**(`isnum` 放行 `Infinity`、`'1e400'`,`Number` 得 `Infinity` 而 `cdbl` 得 `MAX_VALUE`).盤點:`Grep "cdbl\(" src`,餘 13 站(非液化 6 檔,註解不計)皆為 `isnum` 守門或計算所得值(`calcClassifyUscs` 1、`calcCptLayers` 2、`calcCptUnitWeight` 3、`dtIntrpPsdContentIso`／`Uscs` 各 3、`getCptDepthHcOpt` 1);原語測試 `test/unit-messages.test.mjs` 之「Number取代cdbl」.
9. **液化(批 3,2026-12-12)**:`calcLiquefaction`、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`、`calcLiquefactionSptAddPropsBasic`、`calcVerticalStress` 取自輸入之值同規則 1～3、8 判定與轉值,錯誤訊息字面不改(裁示 B 乙,V20 只刪拋錯前之 1 站 `console`).細則:
   - **熱路徑之判定式用 `isFinNum`**(`src/lib/_num.mjs`:`typeof v === 'number' ? Number.isFinite(v) : isenum(v)`,與 `isenum` 等價,R-LIQ-CLONE-01 規則 5;等價性以 `test/unit-liqNumJudge.test.mjs` 之首 describe 驗),判定為真者以 `Number` 轉值.`toFinNum` 改經 `isFinNum`.
   - **方法參數**:`calcLiquefaction.mLiques` 為公開匯出,各方法(19 個,15 個函數)解構之參數皆為輸入,`isnum`→`isFinNum`、其後之 `cdbl`→`Number`;經 `calc` 時其值已由前處理寫為有限數或過閘門之值,故經 `calc` 之有效輸入結果不變(對拍).**例外**:有限輸入於前處理之運算溢位為 `Infinity`(`rsat`、`rd` 約 `1e306` 以上之應力、`ctSilt`＋`ctClay`、`depthStart`＋`depthEnd` 相加)時,方法端判非數字(舊版 `cdbl` 夾為 `MAX_VALUE` 照算);README〈天文數字之輸入〉已記,待主控裁示(建議接受),測試 `unit-liqNumJudge`「第2列 rsat=1e308…」.
   - **`calc` 之三段取值**(`rows[0]` → `opt` → 預設):`toFinNum`;`opt` 有預設之鍵給了而無效取預設並 `ro.warn`(K3),無預設之 `Mw`、`PGA` 給了而無效即拋(裁示 E 甲,字面沿用 `rows[0].X or opt.X is not a number`).
   - **應力閘門**:各層 `sv` 有效且(`svp` 有效或 `svpUsual` 與 `svpDesign` 皆有效)才沿用給定之應力(條件結構同舊版,判定改 `isFinNum`);不通過即全部改由 `calcVerticalStress` 計算.沿用時方法端另判其所用之 `svpUsual`、`svpDesign`(`svp` 有效而 `svpUsual` 非有效之層記 `svpUsual[..]非數字`;測試「calc 閘門: 各列 sv、svp 有效而第2列 svpUsual='0x10'…」).
   - **SPT 液化**:`AddPropsBasic` 之各欄 `isFinNum`(不通過改取次一欄);`PGA`、`Mw` 之條件必要檢查 `isFinNum`(E 甲);水位經 `readWaterLevels`(`ro.num`,`-0` 取 0).`calcLiquefactionSptForCriticalPga` 之 `Mw` 未給取 6.8、給了而無效拋錯(E 甲).
   - **`calcVerticalStress`**(K4):`rd`、`rsat` 判定後只以轉換值運算(舊版 `rsat` 與全乾之 `rd` 以原值參與乘法).
   - 盤點與逐站對照:以 `git diff -U0 <基準> -- <6 檔>` 之新增行(含 helper 呼叫 `readWaterLevels`、`readUnitSvSvp`、`readOptNum`)與殘留之 `isnum(`、`cdbl(`、`isNumber(` 逐站分類,並以「基準與現檔之 `isnum(`/`cdbl(`/`isNumber(` 呼叫數」核對減少之站皆有對應(批 3 計 618 站:改 415、刻意不套 203,逐站見交付之逐站對照表;外審曾指出初版漏列 helper 站,已補 9 站:`readOptNum` 4、`readUnitSvSvp` 1、`readWaterLevels` 4);每站對應之測試見 `test/unit-liqNumJudge.test.mjs`(方法 × 鍵 × 4 種非數字逐案;`calc` 之三段、閘門、K3、E 甲;SPT 液化 B13～B17;`AddPropsBasic`;`calcVerticalStress`).

### 刻意不套之站點

| 站點 | 理由 |
| --- | --- |
| `calcCpt.mjs` 之 `calcRobQtnAndIcn`(`qnet`、`Fr`、`svp`)與 `u0` 之計算值、`qt`、`qnet`、`Qt`、`Fr` | 計算所得 |
| `calcCptUnitWeight.mjs` 之 `rsat`(含 `stress` 讀 `v.rsat`) | 計算所得(進 `stress` 前已以 `rsatIni` 覆寫,其後由公式算出) |
| `calcCptClassify.mjs` 之 `csf*`(`Ic`、`Bq`、`qt`、`Rf`、`Qt`、`Fr`,及各函數內以 `isint` 判分區代號者) | 本套件內部呼叫(`calcCpt`)之引數為計算所得;這些函數另經 `calcCptClassify.cptClassify` 公開,直接呼叫傳 `NaN`／`±Infinity` 仍通過 `isNumber`,惟結果一律為 `{ error }`(54 組實測無成功結果);改判定會改動計算所得路徑之錯誤字樣 |
| `calcCptClassify.mjs` 之 `simplify*Core`(`ir`,未匯出) | 呼叫端已以 `isenum` 篩過(`null` 或整數) |
| `relaPorous.mjs`、`relaPlasticity.mjs` 之反算結果(`_rd`、`_PL`、`LI`、`CI` 等)與 `_PI`、`_LL` | 計算所得 |
| `calcEstmRelativeDensity.mjs` 之 `rd`(讀入判定後轉 `null` 者之後續判定)、`calcEstmVerticalStress.mjs` 之 `rd`/`rsat`(內插表建構) | 計算所得或已經前段判定 |
| `calcClassifyUscs.mjs` 之 `rCoarseContent`(計算值)、`isNumber(LL)`(「LL 非數字強制 ML」之既定規則) | 計算所得或既定規則;`ckJudge` 於批 2b 改為有限數判定、不合者記入 `err`(不拋錯,見 R-MSG-V19-01) |
| `calcLiquefaction.mjs` 各方法之 `isnum(FS)`(15)、`isnum(qt)`(7)、`Qt1n`、`Qt1ncs`、`qc1cr` 與 `isNumber(CRR|CSR|FS|Ic|Icn|Qt|Qtn|…)`、`mergeFS` 之 `oldFS` | 計算所得(批 3,裁示 A 甲) |
| `calcLiquefaction.mjs` 回傳物件之清理 `!isestr(v) && !isnum(v)`(方法 15、`liquefactionCore` 1) | 值為計算所得或原樣回傳之字串;換判定會把計算所得之 `±Infinity` 改為 `''`(違 R-LIQ-CLONE-01) |
| `calcLiquefaction.mjs` `liqPL`／`liqH1`／`liqH1PL`／`liqSett` 之 `v[keyDepth]`、`v[key]`(FS、FL、體積應變)、`H1`、`PL` | 計算所得(起訖深度則為輸入,已改 `isFinNum`) |
| `calcLiquefaction.mjs` `addDepthAndPorousParams` 之 `isNumber(t.rd|rsat|GS|e)` | `relaPorous` 之反算結果 |
| `calcLiquefaction.mjs` `unitSvSvp` 為 `'MPa'` 時之換算 `isNumber(v.sv|svp|svpUsual|svpDesign)`(`liqParams` 8 站、出口 4 站) | 過閘門之輸入或計算所得;只換 `number` 型別,字串應力不換算為既有行為(範圍外未修,已記 README) |
| `calcLiquefactionSpt.mjs` `calcLiquefactionSptByPrepared` 之 `cdbl(PGA)`、`calcLiquefactionSptForCriticalPga.mjs` `calcCriticalPga` 之 `isnum(PGA)`／`cdbl(PGA)` | 臨界 PGA 迴圈之 `PGA` 為呼叫端計算所得(`(v + 1) * pgaSlice`) |
| `calcLiquefactionSptForCriticalPga.mjs` 之 `ckFS`／`ckPL`／`ckStl` 之 `isNumber`、結果清理 `isnum(v)` | 計算所得 |
| `dtIntrpPsdContentIso`／`Uscs` 之含量 | 計算所得 |
| `getCptDepthHcOpt` 之 `colorIndex` | 公開 API 不可達之內部判定;其餘為 opt |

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
- **批 3(2026-12-12)之例外 E5 與刻意不套**:`calcLiquefaction` 拋 `func is not a function` 前之 `console.log('kind', …)` 已刪(V20),凍結期望之 console 以 `test/tools/liqMsgMap.mjs` 之 `rmE5` 去除該行再比對(`unit-liquefactionFrozen` 之 `pgaBad` 種子 12 之 `logs` 雜湊改記去除後之值,註明推導;以批 3 前之 `src` 重算可得舊雜湊),`liqDuel` 之 `e5` 模式同(對拍指令末參數為以逗號分隔之映射清單,如 `e5` 或 `e4,e5`).輸入之判定改為有效數字(R-NUM-JUDGE-01 規則 9)只改非有效數字輸入之路徑,有效輸入之輸出不變;**計算所得值之判定不改**(裁示 A 甲:安全係數、中點深度、液化潛能、沉陷量、回傳物件之清理等,站點見 R-NUM-JUDGE-01〈刻意不套之站點〉),改之即使計算所得之 `±Infinity` 等改走他分支而改變輸出.熱路徑之 `isFinNum` 依規則 5 以原生寫法實作並註明與 `isenum` 等價.對拍以批 3 前之 `src`(`git archive HEAD src`)為基準:`node test/tools/liqDuel.mjs <基準根> . critical,spt,calcSpt,calcCpt,extractErr,vstress 500 1 e5`,末行須為 `DUEL PASS`.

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

- `Grep "get\((opt|optParam|optExt|cfg)\b" src`:扣除 `//` 註解行,只剩 `lib/_interp1DupX.mjs`(刻意不套;`calcLiquefaction.mjs` 於批 3 改為 `ro`).
- `Grep "\bro\(\s*'\w+'\s*(,\s*[^,]+)?\)\s*(//.*)?$" src`:0 命中(規則 2).

| 站點 | 判準 |
| --- | --- |
| `src` 內讀使用者 opt 之公開函數(除下列各列) | 已套(接線案見測試對應) |
| `calcLiquefaction.mjs` 之 opt 讀取(`unitSvSvp`、`methods`、`waterLevel*`、`Mw`、`PGA`、`vibrationType`、`coe_a`) | 已套(批 3,2026-12-12):`getOptReader('w-geo calcLiquefaction', opt)`;數值鍵以 `ro.read` 取值後 `toFinNum`(`readOptNum`:有預設者無效取預設並 `ro.warn`;`Mw`、`PGA` 無預設,無效即拋);`unitSvSvp`、`methods` 以 `ro.read`(判定與訊息字面不變) |
| `calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga` 之 `PGA`、`Mw`、`waterLevel*` 值之判定 | 已套(批 3):`PGA`、`Mw` 以 `isFinNum` 判定(給了而無效即拋,E 甲);水位經 `readWaterLevels`(`ro.num`,無效取 0、`-0` 取 0) |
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
| `relaPorous.mjs` `rd`、`rsat`、`GS`、`e` <=0 | 同上;`rd`、`rsat` 介於 0 與水單位重之間者保留值,訊息於批 2b 改為 `乾單位重<=水單位重`、`飽和單位重<=水單位重`(不含值) |

### 測試對應

`test/unit-optApplied.test.mjs` 之 `D-GE06`(3 案)、`D-GE07`(3 案,含 0 點維持 `no effective data` 之案)、`D-GE10`(3 案)、`D-GE14`(5 案).

## R-MSG-V19-01 非液化函數之錯誤訊息固定句型且不帶輸入值

依主控跨套件規格〈輸入參數之檢測機制〉V19(`invalid <名>: must be <說明>`)、V20(訊息與拋錯前之 console 不含輸入值)、K3(位置選配參數或 opt 無效改取預設,`opt.debug` 時提示)、M4(資料標記之語意寫入 JSDoc 並有測試).2026-12-12,排程第 1070 項 b 輪批 2b;範圍為非液化函數(不含 `calcLiquefaction*`、`calcVerticalStress`,屬批 3).

### 規則

1. `throw new Error(...)`、`err.push(...)`／`errs.push(...)`、`kpErr[...] = ...` 之訊息:**插值只能是名稱**(參數名、欄位名、鍵名、`opt` 設定之鍵)**或索引**(`k`、`k - 1`),不得插入輸入值、計算所得值或固定常數以外之數值;句型 `invalid <名>: must be <條件>`,名含索引(`rows[3].depth`).
2. 只含名稱而不帶值之舊訊息(`無有效資料`、`invalid keyDepth`、`於kpCPTClassForRobBqRfqt找不到iRobRfqt區域`…)不強制改句型(V20 只禁值;改字會擴大下游釘住面).
3. **計算所得值之診斷訊息本輪不改**(裁示 A 甲):`calcCpt` 之 `qnet`／`Fr`／`svp`(3 站,以變數持有,掃描器看不到)、`relaPlasticity` 之 10 站與 `relaPorous` 之 4 站(`差距過大`、`反算出…<=0` 等)仍帶數值,逐站以測試釘住,改動須經裁示.
4. **拋錯前不得以 `console.*` 回顯輸入**(整列、整個物件、參與判斷之值):`buildSvsAndSvps` 1、`calcCpt` 1、`calcCptLayers` 1、`calcCptUnitWeight` 4、`calcEstmVerticalStress` 4、`calcLayersByCompress` 10、`intrpPsdBySize` 2、`mergeByDepthStartEnd` 4、`relaPlasticity` 4,共 31 站已刪;`calcLiquefaction` 之 1 站(`func is not a function` 前印方法名)於批 3 刪除(其訊息字面仍不改,裁示 B 乙;測試見 `test/unit-liqNumJudge.test.mjs` 之 V20 案).拋錯路徑上之 console 輸出為 0.
5. `useShowLog` 守護之 27 處 `dt*` console(使用者明開之診斷輸出,非拋錯前回顯)與非拋錯路徑之回顯(`calcCpt` 之 `svp=0` 路徑、`calcEstmRelativeDensity`、`calcEstmVerticalStress` 之偵錯段、`calcRelaPlasticity`、`intrpPsdBySize` 之內插失敗段、`calcCptLayers` 之 `console.log(err)`)本輪不動,列待辦.
6. 文字經液化輸出傳遞者(`checkDepthStartEnd`、`checkVerticalStress`、`relaPorous` 之訊息進入 `calcLiquefaction` 之 `err`、`state`、console):凍結之液化期望不重產,以 `test/tools/liqMsgMap.mjs` 之 `mapE4` 由舊文字導出新文字再逐字比對(`unit-liquefactionFrozen`、`liqDuel` 之 `e4` 模式);數值與其餘文字須逐字相同.
7. **資料標記之語意須寫入 JSDoc 並有測試**(M4):`calcClassifyUscs` 之 `LL`、`PI` 標記 `'-'`、`'NP'`(去頭尾空白、區分大小寫)於 A-line 分類視為 `LL`=40、`PI`=0.
8. **位置選配參數無效改取預設而非靜默**(K3):`dtIntrpPsdBySize` 之 `psizes` 無效取 ASTM 預設粒徑並於 `opt.debug` 提示;必要參數(`intrpPsdBySize` 之 `psizes` 元素)無效即拒絕.

### 盤點指令與站點全集(2026-12-12)

- 站點:`node test/tools/listMsgSites.mjs`(179 站／60 檔,`--all` 含液化 627 站／69 檔);其中插值非名稱或索引者 0 站(`test/unit-messages.test.mjs` 之 `NAME_EXPRS` 與限定於各檔之 `NAME_EXPRS_BY_FILE` 以外;`key` 於 `calcCptLayers` 為參數值,故不得列為通用名稱),`kpErr` 帶值 14 站(`relaPlasticity` 10、`relaPorous` 4,規則 3).
- 守門:`npx mocha --no-parallel test/unit-messages.test.mjs`——逐檔站數釘住(`SITES_BY_FILE`:檔名→[throw, push, assign],新增、消失或遷移皆失敗;另釘總數)、插值檢查(名稱白名單限定各檔)、`ckJudge` 呼叫之第 4、5 引數為字面界限值、`throw` 前一行不得為無條件之 `console`、`useShowLog` 守護之 console 逐檔釘住、掃描器盲點自測與正例自驗(修前寫法判為帶值).
- 盲點:掃描器為詞法掃描,看不到「以變數持有之訊息」(`calcCpt` 3 站)、運算式中以 `+` 串接之訊息、`catch` 後重拋之訊息;此三類以逐站案或人工盤點.

### 刻意不改

| 站點 | 理由 |
| --- | --- |
| `calcCpt.mjs` 之 `qnet[…] is not a number`、`Fr[…]`、`svp[…]`(3 站) | 計算所得值之診斷(規則 3) |
| `relaPlasticity.mjs` 之 `ck_*` 10 站、`relaPorous.mjs` 之 `差距過大` 4 站 | 同上;`ck_LL_PL`(`液限[LL]<=塑限[PL]`)僅回顯輸入值,與 `relaPorous` 之 `乾單位重<=水單位重` 同形,惟三個既有測試之期望為多條診斷串接之整串,建議下輪十四條一併改 |
| 名稱型訊息(`invalid vl0`、`invalid rs`、`k0 > k1` 等) | 規則 2 |
| 27 處 `useShowLog` console、非拋錯路徑之回顯 | 規則 5;建議下輪汰除 `useShowLog` 並刪回顯 |

### 測試對應

`test/unit-messages.test.mjs`(104 案;實測對 2a 樹〔`tmp` 鏡像,以其根為工作目錄〕84 紅／20 綠:綠者 15 案為行為保持之正向對照與守門,另 5 案為外審後補之守門與 `mapE4` 自測〔`ckJudge` 呼叫之字面界限值、白名單限定於各檔、逐規則新舊句型、一般文字不誤改、凍結值之改寫範圍〕,其內容不涉 2a 樹之行為故為綠;對本輪 `src` 104 綠):逐站訊息案(含深度函數族之索引句型 10 案:`depthStartAndEnds` 之起訖深度、非遞增深度、起始大於結束、`checkDepthStartEnd` 連續與重疊兩模式之銜接;含 `invalid <名>: must be …` 之字面與哨兵值不回顯)、拋錯前 console 擷取(可觸及之站點)、原始碼掃描守門、`calcClassifyUscs` 之 B26／`cvInput`(`null`、陣列、布林、物件)／M4、`calcCpt` 之 `sv`／`svp` 為 `null`、`dtIntrpPsdBySize` 與 `intrpPsdBySize` 之 `psizes` 與端點列、`Number` 取代 `cdbl` 之原語測試;期望之舊值導出見 `test/tools/liqMsgMap.mjs`.
