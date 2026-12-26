# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`.

## 索引

| 條目 | 內容 | 位置 |
| --- | --- | --- |
| **R-LIQ-OWNER-01** | **液化計算邏輯屬業主,非業主要求不改**:判定條件與次序、門檻、公式、預設值、缺值與算不出時之處置(PL 跳過、應力缺單位重之層其下照累計)、彙總規則;重構等改動之結果至多差浮點末位,以逐版對拍(含仿實務資料)證明,不得改測試輸入或期望值掩蓋差異(使用者 2026-12-16 裁示;**本帳本之其他條目與之衝突時以本條為準**) | 本檔 |
| R-LIQ-METHOD-01 | 液化方法之名稱固定,更名即破壞性變更;不認得之方法名指出序號並列出可用者;依方法名分流以明確清單比對 | 本檔 |
| R-JUDGE-FINITE-01 | 送入 wsemi `judge` 之運算元須為有限數:取自資料之值先以有效數字判定,非有效數字走非數字分支(2026-10-31,wsemi 1.9.35～1.9.36 `judge` 改以 `isenum` 判定且容差改 12 位有效數字;2026-12-12 規則 1 由「先 `cdbl`」改) | 本檔 |
| R-NUM-JUDGE-01 | 位置參數與資料欄以有效數字(`isenum`)判定;計算所得值刻意不套(2026-12-12,排程第 1070 項 b 輪批 2a 非液化函數;同日批 3 擴及液化:方法參數、`calc` 之三段取值與應力閘門、SPT 液化之資料欄與 `PGA`/`Mw`/水位、`calcVerticalStress` 之 `rd`/`rsat`,熱路徑以 `isFinNum`) | 本檔 |
| R-MSG-V19-01 | 非液化函數之錯誤訊息固定句型 `invalid <名>: must be <條件>` 且不帶輸入值、拋錯前不回顯輸入;計算所得值之診斷訊息刻意不改;液化輸出內之傳遞文字以 `mapE4` 導出期望(2026-12-12,排程第 1070 項 b 輪批 2b) | 本檔 |
| R-LIQ-CLONE-01 | 液化分析內部函數之複製與共用計算:公開入口複製一次、內部不重複複製、較快之複製須與 `cloneDeep` 同結果、與 PGA 無關之前段於多 PGA 間只算一次;輸出須與 1.2.49 逐字相同(2026-11-28,Gitea #232) | 本檔 |
| R-LIQ-INTEG-01 | 液化評估整合路徑之垂直應力與輸出一致(不改公式):`calcVerticalStress` 錯誤列保留 `err`(其下各層照累計值計算)、沿用應力之閘門／換算／上限檢查同一判定、`calc('VS')` 之輸出欄、`relaPorous` 反算只在得數字時更新且有次數上限(2026-12-15,排程第 1094 項;其中「其下各層應力為 `''`」與「SPT／VS 只給 `sv`／`svp` 之補值」兩項 2026-12-16 撤銷) | 本檔 |
| R-LIQ-LIT-01 | 液化公式之定義與出處:`vsAndrus`／`vsNCEER` 之 Vs1 取 `svpUsual` 正規化(Cvs≤1.4)、CRR 不加下限、`Vs1>=V*` 判不液化、MSF 指數與 V* 依文獻;`vsHBF` 依李柏毅(2011)論文式(2-31)～(2-45)(Vs1 取 `svpUsual` 之 0.25 次方、Kv 於 FC=10 連續、`(Vs100)cs>=135` 判不液化、CRR75 雙曲線、MSF 指數 -2.56;原文為 2005 年之文獻,本套件未取得,不再記固定提示;2026-12-15,排程第 1232 項);`cptShibata1988` 依 1988／1987 文獻;PL／H1PL 之 `''` 規則〔2026-12-16 撤銷,回復 1.2.78 之略過算不出之層〕;`src` 不得以多引數呼叫 lodash `max`／`min`／`sum`／`mean`(2026-12-15,排程第 1094 項) | 本檔 |
| R-INTERP1-DUPX-01 | 交給 wsemi `interp1` 之資料不得含相鄰重複 x;重複 x 沿用舊版之取值(2026-12-08,排程第 1009 項之下游) | 本檔 |
| R-OPT-KEY-01 | 給了 opt 之鍵名或選項即須生效:讀欄位用鍵名變數、往深度工具函數轉傳鍵名、傳給被呼叫函數之選項名須存在(2026-12-11,排程第 1070 項) | 本檔 |
| R-OPT-READ-01 | 使用者之 opt 一律以 wsemi `getOptReader` 讀取:只讀自有屬性、每鍵一次、無效取預設(K3),決定資料口徑之鍵無效即拋(2026-12-11,排程第 1070 項 b 輪批 1;2026-12-12 批 3 含 `calcLiquefaction`,無預設之 `Mw`/`PGA` 給了而無效即拋) | 本檔 |
| R-SMOOTH-WIN-01 | `smoothDepthByKey` 窗形之優先序(點數窗 > 深度窗 > 預設點數窗 5)與不改呼叫端物件(2026-12-11,排程第 1070 項) | 本檔 |
| R-INPUT-CLEAR-01 | 參數檢測與自動清除:必要參數無效即拒絕且訊息固定不含值、標記先去頭尾空白再比對、訊息寫「自動清除」者確實清為 `null`(2026-12-11,排程第 1070 項) | 本檔 |

## R-LIQ-OWNER-01 液化計算邏輯屬業主,非業主要求不改

**來源**:使用者 2026-12-16 裁示(「之前液化分析之調整, 應該頂多是數值小數位之差異, 而不是有根本上的變化…那就得要恢復之前的方式 避免動到業主與大業主的計算邏輯 除非是業主與大業主要改 我會再通知專案方或你」;「之前針對各土層會盡量補參數, 但還是有極限, 真的算不出液化FS, PL就跳過該層不累積」).跨套件之原則見管控專案之處理要點〈原則〉第 20 條.**本帳本之其他條目與本條衝突時,以本條為準.**

### 範圍

`calcLiquefaction`(SPT、CPT、VS 各法、`calc`)、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`,及其所用之 `calcVerticalStress`、體積應變與沉陷、PL、H1、H1PL.

### 規則

1. **計算邏輯**＝判定條件與其次序(各法之非液化條件:地下水位以上、深度、N60≥50、PI、FC、N160cs、D50、D10、USCS 分類等,任一成立即非液化,且先於缺資料之判斷)、門檻、公式與係數、預設值、缺值與算不出時之處置、彙總規則.只有使用者告知業主要改才改;審計、重構、規格統一、外審、專案方之提案皆不得作為改變之理由,涉及者交使用者.
2. **原設計(盡量算,算不出者跳過)**:
   - PL／H1PL:FS 非數字之層跳過、不累積,PL 為截至該層之累積值(1.2.78 以前之算法).
   - 垂直應力:某層之 `rd`／`rsat` 無法取得時,該層之應力為 `''`,其下各層照累計值計算(1.2.78 以前之算法).
   - 只給 `sv`、`svp` 而未給 `svpUsual`、`svpDesign`:各法之 FS 為 `''`(1.2.78 以前之算法).
   - 1.2.79 曾改為「自該層起留空」與「依水位以 svp 補值」,皆非業主要求,已撤銷(排程第 1276 項回復).
3. **重構、效能、輸入檢測、訊息統一等改動**:有效輸入之數值輸出與 `''` 之位置須與改前逐位相同,至多浮點末位(相對誤差 ≤1e-9).訊息(`err`、`stateFS`)之字面可改,但不得改變數值與 `''` 之位置.
4. **證明方式**:發布前以發布包之 dist 逐版對拍(基準為最近一個業主認可之版本),輸入須含仿實務資料(有效值為主,含缺 FC、缺 rd、缺 N60、回填、岩石、空白分類等常見缺值),不得只用合成之對抗輸入.**不得以修改測試輸入(如補 `rd`)、重產期望值或為凍結測試開例外來掩蓋差異**;確有業主要求之改變,於本條〈已裁示之例外〉登記後才改期望值.
5. 疑似公式錯誤:記證據交使用者,未獲指示前不改.

### 已裁示之例外(使用者裁示,結果與 1.2.49 不同者)

- `vsHBF` 依李柏毅(2011)修正(使用者 2026-12-15 提供文獻並裁示;第 1232 項,1.2.81).
- `vsAndrus`、`vsNCEER`、`cptShibata1988` 依文獻定義(1.2.79;改前為空值或結果錯):使用者 2026-12-16 裁示保留.
- 沿用給定應力之閘門、換算、上限檢查同一判定(R-LIQ-INTEG-01 規則 3,裁示 D2;1.2.79;字串型 MPa 應力改前未換算):使用者 2026-12-16 裁示保留.
- `calc('VS')` 輸出各方法欄位(R-LIQ-INTEG-01 規則 5,裁示 C;1.2.79):使用者 2026-12-16 裁示保留.
- `relaPorous` 反算只在得數值時更新、次數上限 10(R-LIQ-INTEG-01 規則 6,裁示 F;1.2.79):使用者 2026-12-16 裁示保留.
- `calcVerticalStress` 以 MPa 輸出時,算不出之層之 sv、svpUsual、svpDesign 為 `''`(同 kPa;1.2.79 起;1.2.78 以 `'' / 1000` 隱式轉為 0):使用者 2026-12-16 裁示保留 `''`.液化分析內部以 kPa 呼叫、`calcCptUnitWeight` 之 MPa 呼叫不產生錯誤層,FS、PL 不受影響;`test/tools/liqKeptVs.mjs` 之 MPa 段與 nKept 第 2 欄即此項之守門.
- 下列七項為 2026-12-26 核定(1.2.89 之後之版本;前六項使用者核准,第七項不改變任何計算結果);七項以外之結果逐位不變.測試為 `test/unit-liqErrLayers.test.mjs`(前三項與第七項)、`test/unit-stressUnit.test.mjs`(第四至六項):
  - **`err` 非文字**:輸入列之 `err` 為 `null`、數字、布林、物件等非文字且非陣列者視為空字串;文字、陣列、未給者不變.站點 2 處皆已套:`calcLiquefaction.mjs` `addDepthAndPorousParams`(SPT、CPT、VS 共用)、`calcLiquefactionAddErr.mjs`;`calcVerticalStress` 之 `addErr` 與 `mergeErrs` 本即以 `isestr` 判定.前者於該層無其他提示時亦須寫回空字串:輸出端之清除只管非文字且非數字者,數字會原樣流出.
  - **臨界 PGA 之上限**:計算次數為 `pgaMax / pgaSlice * (1 + 1e-9)` 取整;只有比值低於整數不到相對 1e-9 者(即上限為間隔整數倍而相除之浮點值略小於整數者;真正之比值恰落於此範圍者同視為整數倍)多計算一次,其他組合不變.
  - **各層提示之彙總**:`dtRes.errLayers` 恆存在(無提示為 `''`),`dtRes.err` 只於計算過程有錯時有內容,不得把提示留於其內.各層之 `err` 整段保留(`joinErrLayers`),不得如 `mergeErrs` 以 `'; '` 切開去重:一層可有多則提示,兩層相同者會只留第一層.計算出錯時該次之前處理結果不存在,故只含輸入所帶之文字.深度標示以整個 `depth[起始-結束]: ` 判定,不得只看 `depth[` 起首(方法訊息亦有以 `depth[-1]<0` 起首者,會漏加註深度).分層彙總(`calcLiquefactionExtractErrLastone`)只有以本層之標示起首者不重複加註,輸入之 `err` 以他層標示起首者仍加註本層;再次合併已彙總之結果(公開之 `calcLiquefactionExtractErr`,臨界 PGA 所用)者凡有標示皆原樣合併.
  - **`calcEstmVerticalStress` 只給一個應力**:保留所給之值,另一值以靜水壓補足(`u = max(depth − min(常時水位, 設計水位), 0) × rw`;`svp = max(sv − u, 0)` 或 `sv = svp + u`);兩者皆給或皆未給者不變.取較淺水位是與現行推估(有單位重可建表者;無任何單位重時以地表為水位)一致,文件不得寫成偏於安全:有效應力較小時打擊數之修正倍率較大,安全係數不一定較小.
  - **CPT 之 kPa**:`calcCpt`、`calcCptCore`、`stress`、`calcCptUnitWeight` 之 `sv`、`svp`、`u0`(含自訂 `intrpSv`、`intrpU0` 之回傳值)單位皆為 `unitSvSvp`,內部以 MPa 計算;換算一律經 `src/lib/_num.mjs` 之 `cvKpaToMpa`、`cvMpaToKpa`(非數字原樣回傳,`null` 不變成 0);`qc`、`fs`、`u2` 恆為 MPa;`stress` 未給單位取 `'MPa'`.`'MPa'` 與未給者逐位不變,液化之 CPT 各法固定以 MPa 呼叫 `calcCptCore`,不受影響.
  - **`intrpDefSvSvp` 之 MPa**:`svp` 一併除以 1,000.
  - **臨界 PGA 之計算錯誤**:`ltdtRes` 各列與 `ltdtResp` 恆有 `err`(未以 `keysPick` 指定時置於最後),只於計算過程有錯時有內容;無任何 PGA 可計算者 `ltdtResp` 為各欄皆為空字串之一列.`ltdtRes` 各列為該 PGA 之 `calcLiquefactionSpt` 之 `dtRes.err`,不得把其他 PGA 之錯誤併入;`ltdtResp` 為各 PGA 者依次序去重合併,不截斷(各層註記逾長時截斷會失去錯誤原因).計算過程之錯誤不屬任何一層,不得經 `calcLiquefactionExtractErr` 加註深度.既有期望值(無此鍵)之比對以 `test/tools/liqErrCalc.mjs` 核對其值後移除,其餘欄位逐一比對.
- 不做:回填、岩石層之非液化補判(Gitea #340):使用者 2026-12-16 裁示先不做,屬計算邏輯,待業主要求.

### 盤點與驗證

- 逐版對拍:管控專案之對拍工具(以 Verdaccio 之 1.2.49～最新各版 dist 對同一組輸入,分欄統計差異類別);本套件之 `test/unit-liquefactionFrozen.test.mjs`(1.2.49 凍結值)不得再新增例外.
- 本套件之測試對應(第 1276 項):
  - `test/unit-liqOwnerFrozen.test.mjs`(86 案):仿實務資料(有效值為主;含缺 `rd`、缺 `rsat`、缺 `N60`、回填、岩石、空白分類)之 40 孔含 `rd`、40 孔缺 `rd`、5 孔臨界 PGA,各法之 FS、PL、H1PL、H1、stlTS、stlIY、CRR、CSR 與 `sv`、`svpUsual`、`svpDesign` 與 `test/unit-liqOwnerFrozen.json` 比對(凍結值取 12 位有效數字,相對誤差 ≤1e-9);另 1 案守門資料之鑑別力(缺 `rsat` 而 `sv` 為 `''` 且其下仍有應力之孔、20 m 內 `FS` 為 `''` 之層之 PL 沿用其上之值而其下再增加者,各須達下限).期望值由 `test/tools/liqOwnerFrozenMake.mjs` 以**業主認可之版本(現為 1.2.78)之發布包 dist** 產生(孔之產生器為 `test/tools/liqGenReal.mjs`),該檔頭聲明:業主要求改變時,先於本條〈已裁示之例外〉登記.
  - `test/unit-liquefactionFrozen.test.mjs` 之比對:凍結值(1.2.49)不重產、不新增例外;僅以 `test/tools/liqKeptVs.mjs` 於比對前移除已保留之項(錯誤層之 `err`、`MPa` 之 `''`)造成之差異,逐項列明於該檔;各案還原之筆數於該測試之 `nKept` 逐案釘住,未列之案須為 0.
  - 撤銷之三項另由 `test/unit-liqIntegration.test.mjs`(D、E)、`test/unit-liqPlUnevaluable.test.mjs`、`test/unit-liqNumJudge.test.mjs` 之 SPT 閘門案、`test/calcLiquefactionSpt.test.mjs` 鎖住;期望值為 1.2.78 之行為,改期望值須先依本條〈已裁示之例外〉登記.

## R-LIQ-METHOD-01 液化方法之名稱與不認得之方法名

### 規則

1. SPT 之方法名固定為 `sptSeed`、`sptHBF2012`、`sptHBF2017`、`sptNCEER`、`sptJRA1996`、`sptJRA2017`、`sptTY`(2026-12-26 由 `sptNJRA*` 更名,只改名稱).方法名即輸出欄名之起首,更名即破壞性變更;不並存舊名.
2. 不認得之方法名以 `invalid methods[<序號>]: must be one of …` 指出(V19;不回顯輸入,V20).只認方法物件之自有鍵,不得以 `get` 取用:原型鏈上之 `toString` 等會被當成方法執行.
3. 依方法名分流者以明確清單比對,不得以包含字串判定(`calcLiquefactionSpt` 之 `methodsNoMw`).
4. 凍結檔與標準答案檔不因更名重產:讀入時以 `test/tools/liqOldNames.mjs` 換名,並以固定筆數斷言;逐字比對序列化文字者把現行輸出換回舊名再比.

### 測試對應

`test/unit-liqMethods.test.mjs`(名稱、`Mw` 之需求、不認得之名稱、原始碼內無舊名).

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
| `calcLiquefaction.mjs` `unitSvSvp` 為 `'MPa'` 時出口之換算 `isNumber(v.sv|svp|svpUsual|svpDesign)`(4 站,`liquefactionCore` 末段) | 計算所得(出口之應力為 `calcVerticalStress` 或沿用之輸入經入口換算後之值);`liqParams` 之 8 站(沿用給定應力時之換算 4、上限檢查 4)已於第 1 階段改 `isFinNum`、以 `Number(v) * 1000` 換算(R-LIQ-INTEG-01 規則 3),不再屬刻意不套 |
| `calcLiquefactionSpt.mjs` `calcLiquefactionSptByPrepared` 之 `cdbl(PGA)`、`calcLiquefactionSptForCriticalPga.mjs` `calcCriticalPga` 之 `isnum(PGA)`／`cdbl(PGA)` | 臨界 PGA 迴圈之 `PGA` 為呼叫端計算所得(`(v + 1) * pgaSlice`) |
| `calcLiquefactionSptForCriticalPga.mjs` 之 `ckFS`／`ckPL`／`ckStl` 之 `isNumber`、結果清理 `isnum(v)` | 計算所得 |
| `dtIntrpPsdContentIso`／`Uscs` 之含量 | 計算所得 |
| `getCptDepthHcOpt` 之 `colorIndex` | 公開 API 不可達之內部判定;其餘為 opt |

## R-LIQ-CLONE-01 液化分析內部函數之複製與共用計算

**背景**:使用端以 `calcLiquefactionSptForCriticalPga` 求臨界 PGA,每個 PGA(預設 100 個)皆完整重跑 `calcLiquefactionSpt`,其內各層函數入口各自 `cloneDeep`,排序欄位又以 wsemi `strleft`/`strright` 逐鍵判斷(每次呼叫皆做參數檢測),單孔約 0.8 秒(Gitea #232).使用端之成果以 `JSON.stringify` 寫出,輸出有任何一位不同即須全部重算,故**加速不得改變任何輸出**.

### 規則

1. **公開函數之入口複製一次且保留**(呼叫端之輸入不被修改):`calcLiquefactionSpt`、`calcLiquefaction.calc`(`liquefactionCore` 非 `usePrepared` 時)、`calcVerticalStress`、`calcLiquefactionExtractErr`.不得為加速而移除.
2. **內部串接之函數不重複複製**:只有輸入為「本流程剛複製出、無他處引用」之列時,才可原地修改(`liqPL`、`liqSett`、`liqH1`、`liqH1PL` 之輸入為 `liqFS` 逐列新複製者).仍被他處引用者必須複製:`liqParams` 之結果於多個 PGA 共用(`liqFS` 先複製才寫入)、`calcVerticalStress` 之 `core` 兩次讀同一 `ltdt`、`calcLiquefactionSptByPrepared` 拋錯時之 `cap.preCalc`(首個 PGA 拋錯時即其回傳之 `ltdt`).
3. **較快之複製須與 `cloneDeep` 同結果**:`cloneRowFlat` 只對「原型為 `Object.prototype`、無自有 symbol 鍵、無 `__proto__` 鍵、各值皆原始型別(含 `null`、`undefined`)」之列逐鍵指派,其餘一律交 `cloneDeep`(巢狀值、類別實例、陣列等).只回傳末列者以 `calcLiquefactionExtractErrLastone` 只複製末列(與整體複製後取末列同結果;唯一不同處為已加註深度之判定,見 R-LIQ-OWNER-01〈已裁示之例外〉之「各層提示之彙總」).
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

## R-LIQ-INTEG-01 液化評估整合路徑之垂直應力、應力補值與輸出一致(第 1 階段,不改公式)

**背景**(2026-12-15,排程第 1094 項,ge1094b):稽核(ge1094a)指出經 `calc` 之整合路徑有不改公式即可修之缺陷;公式之定義(Vs 法、Shibata 法)、lodash `max` 之用法、三處 `max(…,0.1)` 與 Vs1 之正規化屬第 2 階段,本條不涉及.CPT 輸出欄位、既有訊息字面(新增者除外)、係數與 CRR／CSR／FS 運算式皆不得變.

### 規則

1. **〔已撤銷,使用者 2026-12-16;依 R-LIQ-OWNER-01 規則 2 回復 1.2.78 之「該層留空、其下照累計」,第 1276 項實作;下段為撤銷前之內容,只留紀錄〕** **垂直應力之錯誤列(裁示 D)**:`calcVerticalStress` 某層之 `rd`／`rsat` 無法取得有效數字時,**該層與其下各層**之 `sv`、`svpUsual`、`svpDesign` 皆為 `''`(其上各層不受影響;該層僅常時或僅設計水位之計算失敗者,另一水位之應力亦不給);`err` 一律保留(常時與設計水位兩次計算之訊息合併、去重,以 `, ` 連接),錯誤層記原因(文字沿用 `e.toString()`),其下各層記 V19 句型 `invalid rows[k]: must be preceded only by layers with calculable vertical stress, but rows[<首個錯誤層>] is not`(只含索引;其下之層自身亦無法計算者,先記自身訊息〔沿用既有字面,仍含輸入值〕再以 `, ` 接此訊息).`opt.unitSvSvp` 為 `'MPa'` 時換算只對數字,`''` 維持 `''`.
2. **`''` 之應力一律視為無法計算**:所有讀 `sv`、`svp`、`svpUsual`、`svpDesign` 之處以有效數字判定(`isFinNum`),不得把 `''` 當 0.呼叫端全集:`liqParams`(閘門、換算、上限檢查)、各 SPT／CPT／VS 方法(`ret()` 前之數值檢查)、`buildSvsAndSvps` 與 `calcCptUnitWeight.stress`(其 `rd`、`rsat` 恆為有限數,不會產生錯誤列,以 fuzz 測試守住).
3. **沿用給定應力之閘門、換算與上限檢查同一判定(裁示 D2)**:`liqParams` 之三處皆用 `isFinNum`,換算為 `Number(v) * 1000`,字串與數字之結果逐位相同;不得再有「閘門認為有效、換算與檢查卻略過」之字串.由此,不論單位字串之應力一律檢查上下限(舊版不檢查),`number` 型別之 `NaN`、`±Infinity` 視為無效而不拋錯(舊版於檢查處拋 `invalid v: must be a valid number`);二者皆已記 README.
4. **〔已撤銷,使用者 2026-12-16;依 R-LIQ-OWNER-01 規則 2 回復 1.2.78 之「FS 為 `''`」,第 1276 項實作;下段為撤銷前之內容,只留紀錄〕** **SPT、VS 只給 `sv`、`svp`(裁示 E)**:於 `liqFS` 之列副本處理,不新增輸出欄、CPT 不受影響.`svpUsual`、`svpDesign` 皆未給(`undefined`、`null`、`''`)且 `sv`、`svp` 皆有效時:兩水位**皆未給**(`rows[0]` 與 `opt` 皆無有效值,皆取預設 0),或**皆給且值相等** → 副本之 `svpUsual`、`svpDesign` 取 `svp`;值不同,或**只給其一**(含其值為 0 而與另一者之預設相同;閉包 `wlGiven` 於 `getWaterLevelUsual`／`getWaterLevelDesign` 記是否給定)→ 該列 `err` 記 V19 句型 `invalid rows[k].svp: must be given together with svpUsual and svpDesign unless waterLevelUsual and waterLevelDesign are both given and equal, or both not given`,各方法因缺應力而 FS 為 `''`.只給 `svpUsual`、`svpDesign` 其一者維持現行.`sv` 無效者(含 `calcVerticalStress` 之錯誤列)不補值.
5. **`calc('VS')` 輸出各方法欄位(裁示 C)**:`<方法>-CRR75`、`-CRR`、`-CSR`、`-FS`、`-stateFS`、`-err`(形狀同 SPT),不輸出 PL、H1、沉陷;各方法不得 `console.log`(原 3 站已改為註解).
6. **`relaPorous` 之反算迴圈(裁示 F)**:反算結果須為數值(既有之 lodash `isNumber`,`NaN`、`Infinity` 亦屬數值)才算更新(`bUpdate`);迴圈設次數上限 `maxPass = 10`,達上限記 `err`(`反算未收斂，已停止`)並停止,不拋錯、不懸置.

### 盤點指令與判準

- 應力判定站:`Grep "isNumber\(v\.(sv|svp|svpUsual|svpDesign)\)" src/calcLiquefaction.mjs` 只剩 `liquefactionCore` 末段出口 4 站(計算所得,刻意不套,見 R-NUM-JUDGE-01〈刻意不套之站點〉);`liqParams` 為 `isFinNum`.
- 錯誤列之下游:`Grep "sv\s*===\s*''|sv\s*==\s*0|!sv\b" src` 無把應力 `''` 當 0 之站(呼叫端全集見規則 2).
- `console.log`:`Grep "console\.log\('待確認" src` 須 0 行.
- `relaPorous`:`Grep "bUpdate = true" src/relaPorous.mjs` 之 4 站皆在 `isNumber(_x)` 之內.

### 測試對應

- `test/unit-liqIntegration.test.mjs`(C、D、D 其他呼叫端、D2、E、F、JSDoc 範例;87 案.D 與 E 兩段自第 1276 項起期望 1.2.78 之行為〔D:錯誤列保留 `err`、其下照累計;E:只給 `sv`、`svp` 之 FS 為 `''`、不追加列訊息〕;先紅後綠:對 HEAD 鏡像紅、修後綠;F 之次數上限以鏡像複本把 4 道防護改為 `if (true) {` 驗).懸置之呼叫經 `test/tools/probeHangSafe.mjs` 於子行程加逾時.
- `test/unit-liqNumJudge.test.mjs`(淺層字串應力改取合理之應力值;B13 對照)、`test/unit-messages.test.mjs`(`relaPorous.mjs` 之訊息站數 11).
- 凍結測試 `test/unit-liquefactionFrozen.test.mjs`:原例外 E6(D;11 案)隨裁示 D 撤銷,第 1276 項刪除(該檔 `liqFrozenE6.mjs` 與其剖析器 `liqSerParse.mjs` 一併刪除),此 11 案回到逐字比對凍結值;僅以 `test/tools/liqKeptVs.mjs` 先移除保留項(錯誤層之 `err`、`MPa` 之 `''`)之差異,還原筆數由 `nKept` 逐案釘住(即原 E6 之 11 案).凍結值之合成輸入未觸及 E(SPT、VS 只給 `sv`、`svp`)、C、D2、F,此四者由 `unit-liqIntegration` 涵蓋.對拍 `test/tools/liqDuel.mjs` 逐種子歸因(`diffSeeds`).

## R-LIQ-LIT-01 液化公式之定義與出處(Vs 三法、Shibata 法、PL／H1PL 之完整性〔規則 8,2026-12-16 撤銷〕、lodash 多引數)

**背景**(2026-12-15,排程第 1094 項,ge1094c;承 R-LIQ-INTEG-01 之第 1 階段):稽核指出 `vsAndrus`、`vsNCEER`、`cptShibata1988` 之公式與文獻不符,且三處 `max(x, 0.1)` 為以兩個引數呼叫 lodash `max`(該函數只取單一陣列,對數字回傳 `undefined`),使三法之 CRR75／qc1cr、CRR、FS 恆為 `''`.本條以文獻為準逐式定義;**SPT 各方法與其他 CPT 方法之輸出逐位不變**,`vsHBF` 之 CRR／CSR／FS 亦不變.符號與單位:`Vs` m/s、應力 kPa、`PGA` g、`depth` m、`qc` MPa(輸入)、`D50` mm.

### 出處(一手,逐字摘錄於 `test/tools/liqRefLit.mjs` 檔頭)

- [Y01] Youd, T.L., et al. (2001) Liquefaction Resistance of Soils: Summary Report from the 1996 NCEER and 1998 NCEER/NSF Workshops on Evaluation of Liquefaction Resistance of Soils. J. Geotech. Geoenviron. Eng. 127(10), 817-833:式(1) CSR、式(3) rd(Blake)、式(21) `Vs1 = Vs(Pa/σ'vo)^0.25`(`σ'vo` 與 `Pa` 同單位,`Pa≈100 kPa`,p.823–824).關於 `σ'vo` 之取法,p.820–821:"The effective overburden pressure σ'vo applied in (9) and (10) should be the overburden pressure at the time of drilling and testing. Although a higher ground-water level might be used for conservatism in the liquefaction resistance calculations, the CN factor must be based on the stresses present at the time of the testing."(CN 之應力須為測試當時者;Vs1 之正規化同理,故 Vs 法取常時之 `svpUsual`,CSR 取設計之 `svpDesign`.)
- [N97] Youd, T.L. & Idriss, I.M. (eds.) (1997) Proceedings of the NCEER Workshop on Evaluation of Liquefaction Resistance of Soils, Technical Report NCEER-97-0022:Vs 法之 CRR 式(`a=0.03`、`b=0.9`)與 `Vs1c`(FC<5%:220、約 20%:210、>35%:200)、MSF 指數(Mw≤7.5 為 -3.3).
- [G03] Andrus, R.D., et al. (2003) Guidelines for Evaluating Liquefaction Resistance Using Shear Wave Velocity Measurements and Simplified Procedures, NIST GCR 03-854:式(2.7) `Cvs≤1.4`、`a=0.022`、`b=2.8`、`V*s1 = 215 - 0.5(FC-5)`(FC 5～35)、MSF 指數 -2.56、§3.1 算例(FS 0.91).
- [S88] Shibata, T. & Teparaksa, W. (1988) Evaluation of liquefaction potentials of soils using cone penetration tests, Soils and Foundations 28(2), 49-60:式(1) `qc1`、式(2) `τ/σ0'`、式(6) `(qc1)cr`、Table 1(現地案例).[S87] Shibata & Teparaksa (1987) 京大防災研年報 30 B-2:FS 之定義 `Fl = (τ/σ0')l / (τ/σ0')`、`(τ/σ0')l = 0.1 + 0.2{(qc1/C2 - 50)/(250 - qc1/C2)}`(1988 年文獻無 FS 之定義).
- [L11] 李柏毅(2011)碩士論文 §2.3.4(式(2-31)至(2-45)、圖 2-18):`vsHBF` 之依據;原法為黃俊鴻、楊志文、陳正興(2005)《地工技術》第 103 期,**本套件未取得原文**,故下列三處矛盾之取法與 Vs1 之指數(0.25 次方或平方根)待取得原文(第 53 至 64 頁)或楊志文(2003)國立中央大學碩士論文〈全機率土壤液化評估法之研究〉§2.3.3 才能定案.論文全文、頁圖不得進入本套件或其測試,只引式號、公式與少量數值.論文附錄案例 74 筆(47 筆液化、27 筆非液化):本式判對 33 與 23 筆,平方根版為 39 與 23 筆.

### 規則

1. **`vsAndrus`、`vsNCEER` 之 Vs1 與應力角色**:`Vs1 = Cvs·Vs`,`Cvs = min((100/svpUsual)^0.25, 1.4)`(`svpUsual=0` 取 1.4);CRR 只隨 `svpUsual`、CSR 只隨 `svpDesign` 與 `sv`;兩法皆須 `svpUsual`;**`vsHBF` 自第 1232 項起亦讀 `svpUsual`**(三法同為 `vsCore` 之無條件檢查,規則 4),`vsHBF` 之 Vs1 不設 `Cvs≤1.4`(來源無此上限).無效 `svpUsual` 於 `err` 記 `svpUsual[..]非數字` 或 `<0`.
2. **CRR 與 V\***:`CRR7.5 = a(Vs1/100)^2 + b[1/(V* - Vs1) - 1/V*]` 僅 `Vs1 < V*` 有定義,**不得以下限(`max(CRR75, 0.1)`)遮蔽**;`vsAndrus`:`a=0.022`、`b=2.8`、`V* = 215`(FC≤5)、`215-0.5(FC-5)`(5<FC<35)、`200`(FC≥35),MSF `(Mw/7.5)^-2.56`;`vsNCEER`(NCEER-97-0022 之 **1997 版**,非 Youd 2001 之 Vs 段):`a=0.03`、`b=0.9`、`Vs1c = 220`(FC≤5)、`220-(FC-5)·2/3`(5<FC<35,**中間 FC 之線性為本套件之取法**,恰過文獻之 FC=20→210)、`200`(FC≥35),MSF 指數 Mw≤7.5 取 -3.3、Mw>7.5 取 -2.56.
3. **文獻式範圍外判為不液化**:`Vs1 >= V*`(含等號)→ `FS = mergeFS(FS, limFSNoliqForSpec)`(3),CRR、CSR 為 `'-'`,`stateFS` 記 `Vs1[<值>]>=V*[<值>]`(NCEER 為 `Vs1c`),比照 `sptHBF` 之 `N160cs>=39`.**`svpDesign=0` 之既有慣例(CSR=1e20、FS 約 0)優先於不液化判定**:`stateFS` 記 `svpDesign[0]=0且Vs1[<值>]>=V*[<值>]，FS強制改為0`、CRR `'-'`、CSR 1e20、FS 0(本輪之設計決定).`depth>20` 與地下水位以上之非液化判定先於本條(FS 10,不比較 Vs1 與 V*).**`vsHBF` 同處置,比較量為 `(Vs100)cs`、門檻 135**(`vsCore` 以「比較量、門檻、兩者之名稱」一般化比較,不另設 HBF 分支;`stateFS` 記 `Vs100cs[<值>]>=135`,`svpDesign=0` 時記 `svpDesign[0]=0且Vs100cs[<值>]>=135，FS強制改為0`).
4. **`vsHBF`**(依 [L11],第 1232 項;七項裁示):**【待確認】Vs1 之次方:使用者 2026-12-15 裁示暫取 0.25,另一可能為平方根(0.5);定案依據為 [L11] 所列兩份文獻之任一(目前皆無法取得,使用者 2026-12-15 裁示不補查,日後若取得才核對).定案前不得逕改為平方根、不得刪除程式與文件內之「待確認」註記;若定案為平方根,須同改 `src/calcLiquefaction.mjs` 之 `vsHBF`(Vs1 式與 JSDoc)、README〈vsHBF 之公式改依文獻〉、本規則、`sgud/state/state.md` 與 `test/tools/liqRefLit.mjs` 及相關測試之期望值;定案為 0.25 者,刪除各處註記.盤點:`Grep "待確認" src README.md sgud` 中與次方有關者.已查而無法判定者(不必再查):Youd 2001、Robertson 2009 等通用文獻只載他法之 0.25 次方;國科會報告 NSC 90-2625-Z-008-010〈全機率土壤液化分析法之研究〉只用 SPT.**①`Vs1 = Vs·(1/σ'v)^0.25`(實作寫為 `Vs·(svpUsual·cvru)^(-0.25)`,不先取倒數,免極小之 `svpUsual` 使倒數溢位),σ'v 為 `svpUsual` 以 `cvru`(`calcLiquefaction.mjs` 內既有之常數 `1/g·1000/10000`,他法同用)換成 kgf/cm²(98.1 kPa＝1 kgf/cm²);取 0.25 次方之理由:論文式(2-36)為 0.25 次方而圖 2-18 為平方根,兩者矛盾,0.25 次方與 Youd 等(2001)式(21)、Andrus 等(2003)式(2.7)之 Vs1 正規化一致,並與本套件另兩個 Vs 法同尺度(平方根版於附錄案例判對 39／23 筆,本式 33／23 筆,差異待原文);`svpUsual` 之檢查與訊息同另兩法,CSR 仍用 `svpDesign`;無 `Cvs≤1.4` 之上限;`svpUsual=0` 且 `Vs>0` 時 Vs1 為 `Infinity`(判不液化),`Vs=0` 時 Vs1 取 0(不得為 NaN).②`Kv = 1`(FC≤10)、`0.00029·FC²−0.00355·FC+1.0065`(FC>10,於 FC=10 連續;論文改用之 0.9 使 Kv 於 FC=10 由 1 跳至 0.8935,不採).③`MSF = (Mw/7.5)^-2.56`(論文式(2-45)印為 `(7.5/Mw)`,以之計算則 Mw<7.5 時 MSF<1,與圖 2-18 之形〔Mw 小者 MSF 大於 1,同 `vsAndrus`、Andrus 等 2003〕相反而判為倒置之誤植).④`(Vs100)cs = Kv·(Vs1−100)`,`>=135` 判不液化(規則 3 之處置),刪除 `min(…,134.5)` 封頂.⑤`CRR75 = 0.09`(Vs1≤100)、`0.09+0.00022·V/(1−V/135)`(V 為 `(Vs100)cs`);CSR、rd、FS 之式不變.⑥刪除固定提示 `公式來源未確認`,`vsCore` 無 `notice` 參數.⑦文件(JSDoc、README、本帳本)如實載明:出處為論文而原文未取得、式與圖之矛盾與所取之讀法及理由、附錄案例之判對數、Vs1 之指數須待 2005 年原文定案之限制.外審(第 1232 項)補記之邊界:**浮點恰在 135 上**之輸入(例:`svpUsual` 12.71376、`Vs` 141、`FC` 10,數學上 `(Vs100)cs` 恰 135,浮點得 134.99999999999997)走雙曲線分支,`CRR` 為極大值(約 1.3e14)而非 `'-'`、`stateFS` 不記 `Vs100cs`,FS 仍為 3,不另設容差(以案釘住「FS 皆為 3」而不釘住走哪一支);**極小 `svpUsual`**(約小於 5.5e-307 時倒數溢位)以 `(svpUsual·cvru)^(-0.25)` 避開,乘積為次正規數(約 2.2e-306 以下)時精度漸降,乘積下溢為 0(約 2.4e-322 以下)者視同 `svpUsual=0`;**`Vs=-0`**(含字串 `'-0'`)視同 0;`svpUsual` 無效於深度大於 20 m 或水位以上之層:FS 仍為 10、`stateFS` 照記,但 `CRR`、`CRR75`、`CSR` 為 `''` 且 `err` 記訊息(舊版此時為 `'-'` 且無 `err`).
5. **三個 Vs 法共用 `vsCore`**(輸入檢查、rd、CRR、CSR、FS 之共同本文;各法只提供 `fnCrr75`);抽出前後以對拍工具證明逐位相同(`vsDirect`、`calcVs` 兩組,見 `liqDuel` 之函數清單),其後才改公式.
6. **`cptShibata1988`**(Shibata & Teparaksa 1988 + 1987 之 FS 定義):`qc1 = 1.7/(σ0'+0.7)·qc`(kgf/cm²,`σ0'=svpUsual`,`qc` 為輸入而非 `qt`);`t = 0.1(Mw-1)·PGA·(sv/svpDesign)(1-0.015·depth)`,**無 MSF**;`C2 = 1`(D50≥0.25)或 D50/0.25;`CRR = 0.1 + 0.2((qc1/C2-50)/(250-qc1/C2))`、`CSR = t`、`FS = CRR/CSR`(上限 3);`qc1/C2 >= 250` → 不液化(同規則 3 之 FS、CRR/CSR `'-'`、`stateFS` 記 `qc1/C2[<值>]>=250`、`svpDesign=0` 優先);`t≤0` 依「PGA 為 0」慣例(FS 3,`stateFS` 記明因子);輸出 `qc1`(kgf/cm²)與 `qc1cr`(式(6),**kPa**,`t≤0.06` 為 `'-'`;只隨 `t` 與 `C2`、與 `qc1` 無關,故 `qc1/C2>=250` 之非液化列亦輸出,`svpDesign=0` 時取 `250·C2` 之 kPa 值〔`t=1e20` 之極限〕;外審指出,2026-12-15 修正)之單位不同為沿用既有欄位之結果(裁示,README 註明);`depth>20` 先判非液化(原式適用深度<25 m 之提示因此不可達,以案釘住);`D50=0`:`qc>0` 為 `qc1/C2=Infinity`(不液化、FS 3),`qc=0` 為 FS `''` 且 `err` 記 `FS[NaN]非數字`(以案釘住).kgf/cm² 與 kPa 之換算沿用 `cvru`(`g=9.81`,與定義值 98.0665 相差 0.034%).
7. **lodash 多引數守門**:`src/` 內不得以 ≥2 個引數呼叫 lodash 之 `max`、`min`、`sum`、`mean`(該族函數只取單一陣列);**`import max from 'lodash-es/max.js'` 因 3 處合法之單一陣列用法而保留**(排程裁示「移除 `max` 匯入」之字面不可行,以守門測試替代並回報).守門之掃描器 `test/tools/srcScanLodashMultiArg.mjs`(用 `acorn`,由自有套件 `w-package-tools` 帶入而免宣告;盲區見其檔頭:動態 `import`／`require`、多層別名、無作用域分析〔只會多報〕、Vue 模板)與其測試以植入變異驗證.
8. **〔已撤銷,使用者 2026-12-16;依 R-LIQ-OWNER-01 規則 2 回復 1.2.78 之「FS 非數字之層跳過、不累積」,第 1276 項實作;下段為撤銷前之內容,只留紀錄〕** **PL／H1PL 之完整性(裁示 8,僅 SPT)**:某方法於中點深度≤20 m 之任一層 `FS` 非數字(`''` 等)時,自該層起(含)`<方法>-PL`、`<方法>-H1PL` 為 `''`,該層起各列 `err` 記 `invalid <方法>-FS: must be a number in every row within 20 m depth, otherwise <方法>-PL and <方法>-H1PL are empty from that row downward`;其上各層不變;中點深度>20 m 者本即視為非液化,不算無法評估(判準以中點深度,恰為 20 m 者算無法評估;中點深度非有限數〔起訖深度相加溢位為 `Infinity`〕者亦算無法評估,不當成「大於 20 m」;外審指出,2026-12-15 修正).`calcLiquefactionSptForCriticalPga` 之 `ckPL`、`ckH1PL` 讀最下列,故該方法之 PL／H1PL 狀態為 `錯誤`.

### 盤點指令與判準

- 多引數:掃描器為模組而無命令列入口(直接以 `node test/tools/srcScanLodashMultiArg.mjs src` 執行不輸出),以 `node -e "import('./test/tools/srcScanLodashMultiArg.mjs').then(m=>{let r=m.scanDir('src'),v=0,s=0;for(let f of r.files){v+=r.byFile[f].violations.length;s+=r.byFile[f].sites.length};console.log(r.files.length,'檔 違規',v,'合法站',s)})"` 印出檔數、違規與合法站(現為 69 檔、違規 0、合法站 17:`calcLiquefaction.mjs` 6〔`max` 3、`min` 3〕、`calcPropInterfaceFrictionAngle.mjs` 5、`getCptDepthHcOpt.mjs` 4、`cutByDepthStartEnd.mjs` 2);違規須 0,各檔站數由 `unit-srcLodashMultiArg.test.mjs` 釘住(該測試可直接跑,以它為準).
- 公式站:`Grep "0\.022|0\.03 *\*|-2\.56|-3\.3|Vs1Star|Vs1c" src/calcLiquefaction.mjs` 之命中含 SPT、CPT 各法與註解(全檔約 38 行),不可據以斷言「僅出現於 Vs 三法」;須只核對 Vs 三法之區段(`function vsCore` 起至 `vsNCEER` 結束,`Grep "function vsCore|function vsHBF|function vsAndrus|function vsNCEER" src/calcLiquefaction.mjs` 取各函數起點)內之命中.三個 Vs 法之 `fnCrr75` 解構列皆為 `{ Vs, FC, svpUsual, Mw }`:`Grep "vsCore\(row, \(\{" src/calcLiquefaction.mjs` 恰 3 站、皆不含 `svpDesign`(Vs1 只用 `svpUsual`).`vsHBF` 之式(規則 4):`Grep "0\.00029|1\.0065|0\.00022|limit: 135" src/calcLiquefaction.mjs` 之命中須全在 `vsHBF` 之 JSDoc 與本體(現為 JSDoc 4 行與本體 3 行);`Grep "\(svpUsual \* cvru\) \*\* \(-0\.25\)" src/calcLiquefaction.mjs` 恰 1 站(`vsHBF` 之 Vs1,不先取倒數);`Grep "notice|useSvpUsual|134\.5|1\.00651|公式來源未確認" src/calcLiquefaction.mjs` 只剩 `vsHBF` JSDoc 中敘述舊版差異之一行(`vsCore` 無 `notice` 參數、無 `useSvpUsual`);`Grep "公式來源未確認" src` 同為該一行.
- 文獻值:`test/unit-liqLit.test.mjs`(期望值皆為文獻印出之數值或其手算,參考解 `test/tools/liqRefLit.mjs` 不 import `src`).

### 測試對應

- `test/unit-liqLit.test.mjs`(73 案〔第 1232 項起;原 52 案〕。第 1232 項新增 `vsHBF` 之案(含外審後補之浮點恰 135 之邊界〔FS 皆為 3〕、`Vs=-0` 與極小之 `svpUsual` 配極小之 `Vs` 共 3 案):手算值〔Vs1≤100、恰 Vs1=100、FC≤10 第二支與 FC>10、0.25 次方〔σ'v=0.0625 與 16〕、單位〔98.1 kPa＝1 kgf/cm²〕、MSF〔Mw 6〕、不封頂〔Vs 234.9 → CRR75 40.1553〕〕、`(Vs100)cs=135` 等號與下緣、FC=30 之 Kv 邊界、`svpDesign=0` 優先、`depth>20` 與水位先後、`svpUsual=0`〔Vs1=Infinity;`Vs=0` 不得 NaN〕與極端值、Kv 於 FC=10 連續且 FC>10 恆≥1、格點逐式比對〔`refHbf`,含各類格數之前提斷言〕、應力角色〔只改 `svpUsual` 變 CRR 不變 CSR;只改 `svpDesign` 反之〕與 FS 隨 Vs 單調。其餘為原有之案:文獻值〔GCR 03-854 §3.1、Youd 2001 CRR(Vs1=100)=0.033、NCEER 手算〕、`vsAndrus`／`vsNCEER` 20160 格逐式比對〔含非液化、封頂、低、中四類格數之前提斷言〕、斷點(V* 於 FC 5／20／35 兩側、`Vs1=V*` 含等號、MSF 指數於 Mw 7.5 兩側)、應力角色與 Cvs 上限、非液化／`svpDesign=0`／`depth>20` 先後、FS 隨 Vs 單調、`cptShibata1988` 手算 FS(Mw 6／7／8)、單位與欄位、格點逐式比對、Table 1 29 列〔≥28 列判定相符〕、250 斷點、`svpDesign=0`、`t≤0`、`qc1cr` 於 t=0.06 兩側、C2、單調、應力角色、`svp` 複寫、`depth>20`、`D50=0`;含恰 `qc1/C2=250`、`t=0.06` 兩個斷點等號案).先紅後綠:第 1094 項以當時開工前之工作樹為基準之鏡像,46 案紅、6 案為守門綠(`svp` 複寫、`depth>20` 先判非液化等本輪不應改變者);第 1232 項(`vsHBF`)以改前之 `src` 對 4 檔(`unit-liqLit`、`unit-liqVsInput`、`unit-liqNumJudge`、`unit-liqIntegration`)45 案紅(18／22／5／0)、改後 1360 案綠;外審後補 3 案,4 檔共 1363 案綠(極小之 `svpUsual` 案於 `Vs1` 改寫前之鏡像為紅〔倒數溢位而誤判不液化〕,另兩案為守門,其變異鑑別力見 mutcheck 輪).
- `test/unit-liqShibataInput.test.mjs`(85 案)、`test/unit-liqVsInput.test.mjs`(105 案〔第 1232 項起;原 96 案〕):`cptShibata1988` 與 Vs 三法(經 `vsCore`)之**輸入檢查與訊息**——`cptShibata1988`:重大錯誤(非數字與負值之固定訊息)、延遲錯誤(`qc`、`fs`、`u2`、`D50`)累積且其後重大錯誤仍先結束、數字字串與數字逐位相同、`coe_a`／`waterLevelDesign` 無效時強制預設並記 `err`、CPT 共通輸出欄位、`t` 之 1e20 上限與 `svpDesign` 邊界、`t≤0` 時 `stateFS` 只記實際成因(`sv`／`PGA`／`Mw`)、`svp` 有給時複寫;Vs 三法:重大錯誤、延遲錯誤(`Vs`、`FC`)、`waterLevelDesign` 無效、數字字串、`Vs1>=V*` 非液化與 `svpDesign` 邊界、`Vs1` 恰等 V\*(或 `Vs1c`)、`vsHBF` 之 `svpUsual` 檢查(同另兩法)與 `(Vs100)cs`、Kv 於分段邊界(234.9／235、FC 30／40 之 216／217／215)對獨立參考解以相對差 <1e-12 比對(非逐位)、`vsHBF` 不再記固定提示(三法有效輸入之 `err` 皆為空).`test/unit-liqNumJudge.test.mjs`(1094 案)與 `test/unit-liqIntegration.test.mjs`(91 案)亦涵蓋 `vsHBF` 之 `svpUsual`(字串與數字逐位相同;VS 只給 `sv`、`svp` 之整合案改用 Vs 較低之列以維持「CRR 有數值」之前提).由變異測試(`mutcheck`)之存活清單回補而得:對基準鏡像 22(Shibata)＋19(Vs)案紅,其餘為守門.變異存活之等價證據為可重跑之腳本(見該輪報告之證據夾).
- `test/unit-srcLodashMultiArg.test.mjs`(29 案:夾具之正反例、真實 `src` 掃描 ≥60 檔且皆 `.mjs`、違規 0、各檔合法站數釘住;對 HEAD 鏡像紅〔3 處 `max(a,b)`〕;對本輪開工前之工作樹鏡像 2 紅／27 綠〔26 為掃描器自測〕).
- `test/unit-liqPlUnevaluable.test.mjs`(15 案;自第 1276 項起鎖住 1.2.78 之行為:FS 非數字之層跳過不累積、PL 為截至該層之累積值、不追加 `err`、中點深度 20 m 之邊界、中點深度非有限〔PL 0、H1PL 'B3'〕、臨界 PGA 之 `ckPL`／`ckH1PL` 照跳過後之值判定;參考解 `test/tools/liqRefPl.mjs`);原例外 E7(規則 8)與 `test/tools/liqFrozenE7.mjs` 於第 1276 項刪除,`critical`／`spt` 之凍結值回到逐字比對.
- 對拍 `liqDuel`(第 1094 項當時之紀錄;其中規則 8 之差異已隨第 1276 項撤銷而消失):`calcCpt` 之差異種子**只**屬 `cptShibata1988`(單項鏡像比對)、`critical`、`criticalNormal`、`spt`、`calcSpt` 之差異**只**屬規則 8(PL／H1PL 欄與 `err`)、`vsDirect`、`calcVs` 之差異**只**屬 Vs 區塊(`vsHBF` 之 `err` 固定提示與兩法公式)、`extractErr`、`vstress` 0 不同;逐種子歸因表見該輪回報.第 1232 項(`vsHBF`)以同一工具對改前之 `src`(500 種子,種子 1 起):`spt`、`calcSpt`、`calcCpt`、`critical`、`criticalNormal`、`extractErr`、`vstress` 0 不同;`vsDirect` 500／500 種子不同、`calcVs` 383／500 種子不同,逐格歸因皆屬 `vsHBF`(`vsDirect` 之 20000 個 `vsHBF` 格中 6575 格之 `CRR75`／`CRR`／`CSR`／`FS`／`stateFS`／`err` 不同,`vsAndrus`、`vsNCEER` 0 格不同);歸因腳本另以自比 0 不同、植入 `vsAndrus` 或 `vsNCEER`(含共用之 `vsCore`)單點變異各被判出、植入 `vsHBF` 單點變異不波及另兩法驗過.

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
3. 決定資料口徑之鍵(`unitSvSvp`)經 `src/lib/_num.mjs` 之 `readUnitSvSvp(ro, { required, def })`(`ro.strict`);CPT 與垂直應力 `required: true`,SPT 液化 `required: false`(取 `'kPa'`),`calcCpt` 之 `stress` 為 `required: false`、`def: 'MPa'`.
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
