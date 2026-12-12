# w-geo
A tool for geotech analysis.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-geo.svg?style=flat)](https://npmjs.org/package/w-geo) 
[![license](https://img.shields.io/npm/l/w-geo.svg?style=flat)](https://npmjs.org/package/w-geo) 
[![npm download](https://img.shields.io/npm/dt/w-geo.svg)](https://npmjs.org/package/w-geo) 
[![npm download](https://img.shields.io/npm/dm/w-geo.svg)](https://npmjs.org/package/w-geo) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-geo.svg)](https://www.jsdelivr.com/package/npm/w-geo)

## 定位
大地工程分析:土壤分類、CPT判讀、液化分析與深度分層處理

## 何時用 / 不適用
- 適用:由試驗數據做 USCS 土壤分類、粒徑分布內插與土壤參數推估
- 適用:CPT 資料判讀(單位重、土壤分類、剪力波速、分層)
- 適用:SPT 或 CPT 之土壤液化分析
- 適用:依深度整理鑽探樣本(起訖深度推算、分組、合併、分層)與垂直應力計算
- 不適用:座標轉換、等值線、平面空間內插與多邊形運算請用 `w-gis`
- 不適用:大地工程繪圖與 SPT 液化分析之網頁畫面元件請用 `w-geo-vue`

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| calcClassifyUscs | dt, [opt] | 依美國統一土壤分類法(USCS)分類單一土樣 |
| calcCptLayers.calcLayersByMerge | ltdt, [opt], [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.keyType], [opt.saveFromInds], [opt.keyInd], [opt.keyFromInds] | 基於各樣本之起訖深度與指定欄位值進行合併，各樣本起訖深度不一定須為接合，預設合併成功取下方數據 |
| calcDepthByDepthStartEnd | rows, [opt], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.keyDepth] | 由樣本起訖深度反算中點深度 |
| calcDepthStartEndByConnect | rows, [opt], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.depthEndMax] | 調整各樣本起訖深度成為各層互相接續狀態 |
| calcDepthStartEndByDepth | rows, [opt], [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.depthEndMax] | 由樣本中點深度反算各樣本起訖深度，注意樣本添加起訖深度可能因最淺樣本起始深度最大為0，以及最深樣本可被修改為depthEndMax，故各樣本中點深度不一定是起訖深度之平均值 |
| calcDepthStartEndByGroup | rows, [opt], [opt.keyDepth], [opt.keyGroup], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.depthEndMax] | 由樣本指定鍵值作為群組代號，並依照樣本中點深度提取各群組之起訖深度 |
| calcPropInterfaceFrictionAngle | ltdt, xMeanTarget, [opt], [opt.keyX], [opt.keyY], [opt.useRegIntercept] | 以線性迴歸計算界面摩擦角之最佳估計(BE)與95%信賴上下界(UE、LE) |
| calcVerticalStress | ltdt, [opt], opt.unitSvSvp, [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.waterLevelUsual], [opt.waterLevelDesign] | 計算樣本數據垂直總應力與有效應力 |
| checkDepth | rows, [opt], [opt.keyDepth] | 檢核樣本數據內深度是否有效與連續 |
| checkDepthStartEnd | rows, [opt], [opt.keyDepthStart], [opt.keyDepthEnd] | 檢核樣本數據內起訖深度是否有效與連續 |
| complementDepthData | rows, keyDepth, keyValue, keysValueCmp, [opt], [opt.searchLen], [opt.beforeSearchMode], [opt.afterSearchMode], [opt.cmpMode] | 數據急墜段偵測與處理 |
| groupByDepthStartEnd | rows, depthStartAndEnds, [opt], [opt.keyDepth], [opt.keyGroup], [opt.keyDepthStart], [opt.keyDepthEnd] | 由指定起訖深度陣列，針對各樣本之中點深度群組化，各群儲存所屬的樣本陣列 |
| mergeByDepthStartEnd | rows, [opt], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.keyValue], [opt.saveFromInds], [opt.keyInd], [opt.keyFromInds], [opt.typeDetect], [opt.funMerge], [opt.typeMerge] | 基於各樣本之起訖深度與指定欄位值進行合併，各樣本起訖深度須為接合，預設合併成功取下方數據 |
| relaPlasticity | [LL], [PI], [PL] | 計算土壤塑性參數：液限LL、塑限PL、塑性指數PI之間互相轉換，至少3給2才能反推全部 |
| relaPorous | [rd], [rsat], [GS], [e], [opt], [opt.returnFuncs] | 計算岩土孔隙參數：乾單位重rd、飽和單位重rsat、比重GS、孔隙比e之間互相轉換，至少4給2才能反推全部 |
| sepDepthStartEndByDepth | rows, [opt], [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd] | 通過指定樣本(例如中點)深度對各樣本起訖深度進行分切 |
| smoothDepthByKey | rows, key, [opt], [opt.keyDepth], [opt.methodSmooth], [opt.ranger], [opt.ranger.countHalf], [opt.ranger.depthHalf] | 平滑化含深度與指定欄位之樣本陣列 |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-geo
```

### In a browser(UMD module):

Add script for w-geo.
```alias
<script src="https://yuda-lyu.github.io/w-geo/dist/w-geo.umd.js"></script>
```

## 用法
分類之輸入取自 `test/calcClassifyUscs-rowsIn1.json`,孔隙參數之呼叫參考 `g_1_1-relaPorous.mjs`。
```alias
import wg from 'w-geo'

//USCS土壤分類: 液性限度LL、塑性指數PI、均勻係數Cu、曲率係數Cc與各粒徑含量(%), '-'表示未試驗
let r = wg.calcClassifyUscs({ LL: '27', PI: '11', Cu: '-', Cc: '-', ctClay: '13', ctSilt: '27', ctSand: '60', ctGravel: '0' })
console.log(r.USCS, r.USCSDspCht)
// => SC 黏土質砂

//岩土孔隙參數互算: 給比重GS與孔隙比e, 反推乾單位重rd與飽和單位重rsat(kN/m3)
console.log(wg.relaPorous(null, null, 2.7, 0.86))
// => { rd: 14.240322580645163, rsat: 18.776129032258066, GS: 2.7, e: 0.86 }
```

## Breaking changes

### opt 讀取統一、無效值與繼承鍵之處置(排程第 1070 項)

- **讀取方式**：除 `calcLiquefaction` 外(批 3 起亦同，見〈液化分析之數值判定與 opt 讀取〉)，各函數之 `opt` 改以 wsemi `getOptReader` 讀取：只讀一般物件之自有屬性，不讀原型鏈之繼承鍵，每個讀取器每鍵只讀一次(`calcCptUnitWeight` 之迭代、`calcCpt` 之逐列處理仍各自重讀，同舊版)；`opt` 非一般物件(陣列、字串、類別實例、`Map` 等)時一般之鍵一律視同未給(舊版以 lodash `get` 讀得到繼承鍵與類別實例之屬性；`smoothDepthByKey` 之 `ranger` 亦同)。無效值取預設時，若 `opt.debug` 為 `true` 會發出警告(`console.warn`，或給定之 `opt.funLog`)。
- **`opt.unitSvSvp`**(`calcVerticalStress`、`calcCpt`、`calcCptUnitWeight`、`calcCptVelocityShear`、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`)：給了而非 `'kPa'`、`'MPa'` 即拋 `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`；`opt` 非一般物件拋 `invalid opt: must be a readable object`。未給時，前四者拋同一 `invalid opt.unitSvSvp` 訊息(舊版為 `opt.unitSvSvp[undefined] need kPa or MPa`)，SPT 液化兩者仍取 `'kPa'`。SPT 液化給 `'xx'` 時舊版不拋錯、各列無安全係數而於 `err` 記錄，現於入口拋錯。
- **數值鍵**只接受有限數或十進位字串，`'0x10'`、`'Infinity'`、`±Infinity` 視同未給(舊版 `'0x10'` 以 16 計)：`depthStartMin`、`depthEndMax`(另須非負)、`waterLevel`(`calcCptUnitWeight`)、`waterLevelUsual`、`waterLevelDesign`(垂直應力與其建構函數)、`rdiff`、`sepIc`、`sepIcn`、`searchLen`(`complementDepthData`；舊版給 `Infinity` 即不限範圍、`'0x10'` 以 16 計，現取 0.5)。液化函數之 `PGA`、`Mw`、`waterLevel*` 之判定本次不變(批 3 改為有效數字，見〈液化分析之數值判定與 opt 讀取〉)。
- **`calcCptUnitWeight`**：`ratio` 不在 (0, 1] 或非數字取 0.8，`rsatIni` 非有限正數取 19.5(舊版拋錯 `ratio[..]>1`、`rsatIni[..]<=0` 等)；`countMax` 非正整數或大於 4294967295 取 100(舊版 `0`、`-1` 只迭代 1 次)。
- **`calcLayersByCompress`**：`numMaxLayers` 非正整數或大於 4294967295 取 40；`levels*` 任一元素非有限數(含 `Infinity`)、`keyMg*` 非非空字串時取預設(舊版照用)。
- **`calcLiquefactionSptForCriticalPga`**：`pgaMax`、`pgaSlice` 須為有限正數，否則取 2、0.02(舊版 `0`、負值使結果筆數為 0 或異常)；`stlLims` 須為正數陣列、`keysPick` 須為非空字串之陣列，任一元素不合整鍵取預設 `[0.3]`、`[]`(舊版照用，產生 `stlTS-1-*` 等欄名)。
- **CPT 分類**(`simplifyRobertson1986`、`1990`、`2009`、`simplifyRamsey`)：`numOfType` 接受 `'4'` 等整數字串(舊版取 3)；無效值取 3，不再 `console.log`。
- **`getCptDepthHcOpt`**：布林鍵給了非布林取預設(舊版依真假值)；`yLabelCht`、`yLabelEng`、`yUnit` 非字串取預設；數值鍵接受十進位字串(舊版軸界限與小數位數之字串被忽略，`margin*` 之字串原樣沿用)，`null` 視同未給(如 `yLimMin: null` 取 0)，`'0x10'` 等取預設；`displayDataMode` 非支援之模式取 `'line'`(舊版拋 `invalid displayDataMode`)。
- **`dtIntrpPsdContentIso`、`dtIntrpPsdContentUscs`**：`opt.keySize`、`opt.keyFraction` 現生效(舊版固定讀 `size`、`fraction`)。
- **不回顯輸入**：`calcPropInterfaceFrictionAngle` 無有效點時、`calcLiquefaction`(含 SPT 液化)之 `PGA`、`Mw` 檢查拋錯前，不再 `console.log` 輸入值；`calcLiquefaction` 之拋錯訊息本輪不變(其中仍含該值，`calcLiquefactionSpt` 接住錯誤後印出錯誤物件亦同舊版)；非液化函數之訊息與其餘回顯之清除見下節〈非液化函數之錯誤訊息固定句型〉。

### 給了 opt 卻不生效之修正、參數檢測與自動清除(排程第 1070 項)

- **`dtIntrpPsdBySize`**(及經它之 `dtIntrpPsdContentIso`／`Uscs`、`calcIntrpPsdContentIso`／`Uscs`)：`opt.keyGSP` 現生效。舊版讀了 `opt.keyGSP` 卻固定讀 `GSP` 欄位，資料放在自訂欄位時 throw `invalid dt.GSP`，經 `calcIntrpPsdContent*` 時該列靜默無結果；同列另有 `GSP` 欄位時舊版誤讀之。
- **`buildSvsAndSvps`、`calcEstmVerticalStress`**：`opt.keyDepth`、`opt.keyDepthStart`、`opt.keyDepthEnd` 現一路轉傳。舊版給非預設之深度鍵名即 throw(如 `keyDepth: 'dc'` 得「第 0 樣本中點深度depth[null]非有效數字」)。
- **`buildInterpFun`**(`stairs` 模式)：範圍上限改為最大深度以 0.1m 為單位進位(舊版傳了 `calcDepthMax` 不認得之 `useCeil`，未進位)。例：最深樣本 2.03m，內插 2.05m、2.1m 現得最深樣本之值，舊版回 `{ err: 'out of x-range' }`；超過進位後之上限仍為超出範圍。`linear` 模式不受影響；`calcRelaPlasticity`(只內插各列自身深度)、`calcEstmRelativeDensity`(`linear`)之結果不變。
- **`smoothDepthByKey`**：窗形之優先序為 `ranger.countHalf` 給了而有效(非負之有效整數；`Infinity`、`'0x10'` 等無效)→點數窗；否則 `ranger.depthHalf` 給了而有效(正數)→深度窗(取與自身深度差小於 `depthHalf` 之點)；兩者皆未給或皆無效→點數窗 `countHalf=5`(同舊版預設)；兩者皆給→點數窗。舊版 `depthHalf` 永不生效(一律點數窗)。另舊版會把呼叫端 `rows` 之深度欄位改寫為數字，現不修改輸入。
- **`calcCpt`**：`methodSmooth` 為 `'average'` 或 `'averageIn95'` 且未給 `ranger` 時，現依其預設 `ranger: { depthHalf: 0.25 }` 以深度窗平滑(舊版實際為上下 5 點之點數窗)。以 `test/calcCpt-rowsIn1.json`(5000 列、深度間距 0.02m，深度窗約上下 12 點)量測：全部 5000 列有差異；`'average'` 之 `qc` 最大相對差約 30%、`Ic` 最大絕對差約 0.22、分類編號 `iIcn` 改變 196 列(`'averageIn95'` 為 182 列)。`methodSmooth: 'none'`(預設)之輸出不變。要沿用舊版之平滑，給 `ranger: { countHalf: 5 }`。
- **`calcPropInterfaceFrictionAngle`**：`xMeanTarget` 須為有效數字(有限數字或數字字串)，否則 reject `invalid xMeanTarget: must be a valid number`(舊版 `undefined`、`NaN`、`'abc'` 得 `BE` 為 `NaN` 而不報錯，`null`、`''` 以 0 計，`'0x10'` 以 16 計)。x、y 皆有效之點不足 3 點時 reject `invalid ltdt: must be an array of at least 3 points with valid x and y`(信賴區間之自由度為點數-2；舊版於 1、2 點時以 w-statistic 之字串 `invalid n: must be an integer of at least 2` reject，非 `Error`)。0 點仍為 `no effective data`。
- **`calcClassifyUscs`**：`LL`、`PI` 之標記(`'-'`、`'NP'`)比對前先去頭尾空白(與 `calcLiquefaction` 之 `PI` 為 `NP` 之判斷一致)，`' NP'` 現視同 `'NP'`(舊版回 `err`)；仍區分大小寫。
- **`relaPlasticity`、`relaPorous`**(及 `dtRela*`、`calcRela*`)：`LL`、`PL`、`PI`、`rd`、`rsat`、`GS`、`e` 為 `<=0` 之數字時，依訊息「自動清除」實際清除(視為未給、不參與反算，可由其他參數反算出)，`err` 改為不帶值之 `液限為數字但<=0，自動清除` 等(舊版訊息帶值，但值未清除且照常反算，如 `LL` 為 -5 得 `PL` 為 -15)。`relaPorous` 之 `rd`、`rsat` 為 `<=0` 時舊版訊息為「<=水單位重」，現為自動清除之訊息；介於 0 與水單位重之間者保留其值與原訊息(訊息之字面於下節改為不帶值)。液化分析(`calcLiquefaction` 等)讀各層之 `rd`、`rsat`、`GS`、`e` 經 `relaPorous`，故該等值 `<=0` 之層現視同未給：同層有其他參數可反算者改為反算值，否則為 `''`(如 `rd` 為 16、`rsat` 為 -1 而無 `GS`、`e` 之層，其 `rsat` 改為 `''`，該層不再以負單位重計入更深層之垂直應力)；實務資料不會出現此類值。

### 非液化函數之數值判定改為有效數字(排程第 1070 項)

- **判定**：位置參數與資料欄位只認「有效數字」——有限數，或去頭尾空白後為十進位、有限且非下溢之字串(wsemi `isenum`)。`'0x10'`、`'0b1'`、`'Infinity'`、`'1e400'`、`'1e-400'`、`NaN`、`±Infinity`、布林與包裝物件(`new Number(5)`)原本被當數字者，現與同站之 `'abc'` 走同一分支。有效數字(含前後空白、科學記號、`-0`)之結果不變；`'-'`、`'NP'`、`''` 等標記之處置不變。
- **位置參數**：`estmOcr`、`estmRelativeDensity`、`checkVerticalStress`、`cutByDepthStartEnd`(`depthStart`、`depthEnd`)拋 `invalid <名稱>: must be a valid number`(本節原寫 `... is not a number`，訊息字面於下節改為固定句型)，`intrpPsdBySize` 之 `psizes` 拋 `psizes is not a number or an effective array`(舊版 `'0x10'` 以 16 計)。`intrpDefParam.intrpDefPp`／`intrpDefSvSvp` 回 `null`(舊版照算，`'1e400'` 得 `sv` 為 `Infinity`)。`dtIntrpPsdBySize` 之非數字 `psizes` 走既有之 ASTM 預設粒徑(舊版 `'0x10'` 內插 16 mm 單點)。`buildInterpFun` 回傳之內插函數收到 `'0x10'` 時走非數字分支(同 `'abc'`：依既有行為逐字元回陣列)。`calcCpt` 各列之 `coe_a` 非有效數字即拋錯。
- **深度系列**：`checkDepth`、`checkDepthStartEnd` 回傳之錯誤清單列出非有效數字；`calcDepthByDepthStartEnd`、`calcDepthStartEndByDepth`、`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth`、`mergeByDepthStartEnd` 拋「非有效數字」(舊版 `'0x10'` 以 16 計、`±Infinity` 與超界字串以最大有限數計；`mergeByDepthStartEnd` 舊版拋 `invalid vl0`)。`calcDepthMaxMin` 之 `calcDepthMax`／`calcDepthMin` 略過該值，`calcDepthMaxCeil`／`calcDepthMinFloor` 之 `interval` 為 `NaN`、`±Infinity` 時取 0.1(舊版回 `NaN`)。`calcLayersByMerge`、`calcLayersByCompress` 對端點非有效數字之層不合併、厚度以 0 計端點；`cutByDepthStartEnd` 略過深度非有效數字之列。
- **土壤分類、粒徑與孔隙塑性**：`calcClassifyUscs` 之 `LL`、`PI` 非有效數字且非 `'-'`／`'NP'` 者記入 `err`；含量等欄之 `NaN`、`±Infinity`、`new Number` 亦視同非數字(舊版 `Infinity` 以最大有限數計)。`intrpPsdBySize` 非首筆之通過百分比為 `-Infinity`、`'-1e400'` 者，現與 `'abc'` 同走一個分支(舊版先以 `cdbl` 夾成負最大有限數，與 `'abc'` 不同；差異只在查詢之粒徑落在該筆粒徑之外時)。`relaPorous`、`relaPlasticity`、`relaPsdContent` 之 `'0x10'` 等不參與反算(舊版以 16 參與)。`smoothDepthByKey`、`buildInterpFun`、`buildSvsAndSvps` 不納入深度或數值非有效數字之列。
- **估算與 CPT**：`calcEstmOcr`、`calcEstmRelativeDensity`、`calcEstmVerticalStress`、`calcRelaPlasticity` 遇非有效數字之欄不估算(不內插)，`dtEstmOcr`、`dtEstmRelativeDensity` 拋 `invalid <名稱>: must be a valid number`(下節)。`calcCpt` 之 `depth`、`sv`、`svp`、`qc`、`fs`、`u0`、`u2` 視同缺值，`calcCptUnitWeight`、`calcCptVelocityShear` 之該欄不參與計算(`vs` 為 `null`)，`calcCptClassify` 之分類代碼欄視同未給。`calcPropInterfaceFrictionAngle` 略過 x、y 非有效數字之點。
- **連帶影響**：`calcLiquefaction` 本身之判定本次未改(批 3 改之，見〈液化分析之數值判定與 opt 讀取〉)，惟其以原始深度呼叫 `checkVerticalStress`，深度為 `'0x10'` 等字串之層現拋 `invalid depth: must be a valid number`(2a 時為 `depth[0x10] is not a number`；舊版以 16 計)。
- 本節(2a)不改錯誤訊息之字面；字面之改動見下節。

### 非液化函數之錯誤訊息固定句型、回顯清除與參數檢測(排程第 1070 項，2b)

- **訊息句型**：非液化函數之拋錯訊息與回傳之錯誤清單，原帶輸入值者一律改為不帶輸入值之固定句型 `invalid <名稱>: must be <條件>`(名稱含陣列索引，如 `rows[3].depth`)，使記錄與錯誤回報不外洩輸入、呼叫端可依句型分類。僅含欄位名稱而不帶值者(如 `無有效資料`、`invalid keyDepth`、`於kpCPTClassForRobBqRfqt找不到iRobRfqt區域`)不變。**依訊息字面比對之呼叫端須同步修改**，舊→新如下：
  - **位置參數**：`estmOcr`、`dtEstmOcr`：`compressiveStrength[..] is not a number`、`svp[..] is not a number` → `invalid compressiveStrength: must be a valid number`、`invalid svp: must be a valid number`。`estmRelativeDensity`、`dtEstmRelativeDensity`：`rd[..]`、`rdMin[..]`、`rdMax[..]` `is not a number` → `invalid rd|rdMin|rdMax: must be a valid number`；`rdMin[..] > rdMax[..]`、`rd[..] < rdMin[..]`、`rd[..] > rdMax[..]` → `invalid rdMin: must be <= rdMax`、`invalid rd: must be >= rdMin`、`invalid rd: must be <= rdMax`。`cutByDepthStartEnd`：`depthStart[..] is not a number`、`depthEnd[..] is not a number`、`depthStart[..] > depthEnd[..]` → `invalid depthStart: must be a valid number`、`invalid depthEnd: must be a valid number`、`invalid depthStart: must be <= depthEnd`。`checkVerticalStress`、`intrpDefParam`：`unit[..] need kPa or MPa` → `invalid unit: must be one of 'kPa', 'MPa'`；`v[..]`、`depth[..]` `is not a number` → `invalid v|depth: must be a valid number`；`<標籤>[..](kPa) < min[..](kPa) in depth[..](m)` → `invalid <標籤>: must be >= the minimum vertical stress at the depth`(`>` max 者為 `<= the maximum ...`)。
  - **深度系列**(`checkDepth`、`checkDepthStartEnd` 回傳之錯誤清單，`calcDepthByDepthStartEnd`、`calcDepthStartEndByDepth`、`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth`、`mergeByDepthStartEnd` 拋出之訊息，多筆之串接符同舊版)：`第 k 樣本中點深度depth[x]非有效數字` → `invalid rows[k].depth: must be a valid number`；起訖深度 → `invalid rows[k].depthStart|depthEnd: must be a valid number`；中點深度不遞增 → `invalid rows[k].depth: must be > rows[k-1].depth`；起點大於終點 → `invalid rows[k].depthStart: must be <= rows[k].depthEnd`；起點不等於或小於上一樣本終點 → `invalid rows[k].depthStart: must be equal to|>= rows[k-1].depthEnd`；`groupByDepthStartEnd` 之群組用起訖深度陣列 → `invalid depthStartAndEnds[k].depthStart|depthEnd: ...`。索引為 0 起算之陣列位置(舊版「第 k 樣本」為 0 起算、「第 k 個樣本」為 1 起算，現一律 0 起算；經依起點排序後才檢查者為排序後之位置，同舊版)；鍵名隨 `keyDepth`、`keyDepthStart`、`keyDepthEnd` 之設定。`calcDepthStartEndByGroup` 之群組代號為 `invalid rows[k].<keyGroup>: must be a non-empty string or a valid number`。
  - **CPT 系列**：`calcCptLayers`：`depthStart[..]`、`depthEnd[..]` `is not a number` → `invalid depthStart|depthEnd: must be a valid number`；`key[..] must be Ic or Icn`、`T[..] must be T4 or T6`、`invalid method[..]`、`methods[..] is not an effective array` → `invalid key: must be one of 'Ic', 'Icn'`、`invalid T: must be one of 'T4', 'T6'`、`invalid method: must be a supported method name`、`invalid methods: must be a method name or a non-empty array of method names`(`_soilGroup` 為 `invalid k: must be one of 'Ic', 'Icn'`)。`calcCpt`：`coe_a[..] is not a number` → `invalid coe_a: must be a valid number`；`calcCptUnitWeight`：`第 k 樣本的coe_a[..]非數字` → `invalid ltdt[k].coe_a: must be a valid number`；`於kpCPTClassFor...找不到iRob...[值]區域` 去除方括號內之值。`getCptDepthHcOpt`：`invalid mode[..]`、`invalid retKind[..]` → `invalid mode: must be '' or 'custom'`、`invalid retKind: must be a supported kind`。
  - **其他**：`mergeByDepthStartEnd`：`funMerge回傳[..]非有效物件` → `invalid funMerge result: must be a non-empty object`；`relaPlasticity`：`內插LI[..]時發生錯誤`、`內插CI[..]時發生錯誤` → `內插LI時發生錯誤`、`內插CI時發生錯誤`；`relaPorous` 之 `err`：`乾單位重[..]<=水單位重[..]`、`飽和單位重[..]<=水單位重[..]` → `乾單位重<=水單位重`、`飽和單位重<=水單位重`；`calcLayersByCompress`：`k+1(..) > nrs-1(..)` → `unexpected error: k+1 > nrs-1`；`dtIntrpPsdBySize`：`size[..] is not an effective number`、`fraction[..] is not an effective number` → `invalid dt.<keyGSD>[k]: must be a valid number`、`invalid dt.<keyGSP>[k]: must be a valid number`；`calcClassifyUscs` 之 `err` 與 `LL`、`PI` 之錯誤：`LL[..] a valid number, '-' or 'NP'`、`<欄>[..] <訊息>`、`<欄> is not a number`、`<欄1> <比較> <欄2>` → `invalid LL: must be a valid number, '-' or 'NP'`、`invalid <欄>: must be <條件>`、`invalid <欄>: must be a valid number`、`invalid <欄1>: must be <反向比較> <欄2>`(含量上下限為 `must be >= 0`、`must be <= 100`)。
  - **本輪未改**：`calcCpt` 之 `qnet`、`Fr`、`svp` 計算值之 `err`(`qnet[..] is not a number` 等)與 `relaPlasticity`、`relaPorous` 回傳之數值診斷訊息(`液限[..]<=塑限[..]`、`反算出塑限[..]<=0`、`輸入..與反算出..差距過大` 等)仍帶數值，屬計算所得之診斷，待另行裁示；`calcLiquefaction`(含 SPT 液化)之訊息不在本輪範圍。
- **不回顯輸入**：拋錯前以 `console.log`、`console.error` 回顯輸入值(整列、整個物件、參與判斷之值)之 31 處已刪除(`buildSvsAndSvps` 1、`calcCpt` 1、`calcCptLayers` 1、`calcCptUnitWeight` 4、`calcEstmVerticalStress` 4、`calcLayersByCompress` 10、`intrpPsdBySize` 2、`mergeByDepthStartEnd` 4、`relaPlasticity` 4)，這些函數拋錯時不再有 console 輸出。`calcLiquefaction` 之 1 處同 2a 之說明。
- **`calcClassifyUscs`**：`ckJudge`(含量上下限與合計之比較)遇非有限數時改為記入 `err` 而不拋錯(舊版以含量相加溢位為 `Infinity` 時拋 `invalid x1: must be a valid number`，現得 `USCS` 為空字串、`err` 含 `invalid rFineContent: must be a valid number`，同一欄位只記一筆)；`LL`、`PI` 之標記語意(`'-'`、`'NP'` 視為 `LL`=40、`PI`=0)寫入該函數之 JSDoc。
- **`calcCpt`**：深度無效(如 `'abc'`)之列，內插垂直應力之函數(預設者，或自訂之 `opt.intrpSv` 回傳 `null`、`undefined`、無 `sv` 之物件)回傳 `null` 時，舊版於取 `sv` 處丟 `TypeError`，現該列之 `sv`、`svp` 記 `null`、不拋錯。
- **`intrpPsdBySize`**：`psizes` 陣列之元素須為有效數字，否則拋 `invalid psizes[k]: must be a valid number`(舊版元素為 `'abc'` 時結果為 `null` 並回顯 `console.log`)；端點列(查詢之粒徑落在曲線首末粒徑之外)回傳之通過百分比現為數字(舊版原樣回傳輸入，字串輸入如 `'100'` 得字串，內插得之中間列為數字)。
- **`dtIntrpPsdBySize`**：`psizes`(位置參數)給了而無效(非有效數字、含非有效數字元素之陣列)時改用預設 ASTM 粒徑，且於 `opt.debug` 為 `true` 發出不帶值之警告；2a 時此情形為靜默取預設。
- **`calcDepthMaxCeil`、`calcDepthMinFloor`**：`interval` 接受十進位字串(如 `'0.5'`、`' 2 '`，以 `Number` 轉換使用)；2a 時字串 `interval` 視同未給而取 0.1。`NaN`、`±Infinity` 與 `'0x10'` 等仍取 0.1。
- **內部**：判定為有效數字後(wsemi `isenum`)之純轉換，原用 wsemi `cdbl` 者改為 `Number`(27 檔、127 處)：兩者於有效數字之值逐位相同(`cdbl` 僅另將 `±Infinity`、超界字串夾成 `±Number.MAX_VALUE`、將非數字轉 0，於有效數字不會發生)，結果不變；以新舊版對 2216 組輸入(含前後空白、科學記號之字串；`calcLiquefactionExtractErr` 另以 6728 組深度值)比對，除上列 `interval` 之語意變更外全部逐位相同。

### 液化分析之數值判定與 opt 讀取(排程第 1070 項，批 3)

- **判定**：`calcLiquefaction`(其各方法 `mLiques[kind][method](row)` 可直接呼叫，與經 `calc`)、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`、`calcLiquefactionSptAddPropsBasic`、`calcVerticalStress` 取自輸入之數值(資料欄位與 `opt` 之鍵)，改以有效數字判定(定義同〈非液化函數之數值判定改為有效數字〉，wsemi `isenum`)。`'0x10'`、`'Infinity'`、`'1e400'`、`±Infinity` 等原被當數字者(舊版 `'0x10'` 以 16 計，`Infinity` 與超界字串以最大有限數計)，現與同站之 `'abc'` 走同一分支。有效數字(含前後空白、科學記號之字串)之結果不變(有限輸入於運算中溢位為 `Infinity` 者除外，見下〈天文數字之輸入〉)，以新舊版對 6 組函數各 500 組隨機輸入逐位比對全同。計算所得之值(安全係數、中點深度、液化潛能指數、沉陷量等)之判定不變。錯誤訊息之字面本輪不變。
- **液化各方法**：`depth`、`waterLevelDesign`、`N60`、`FC`、`PI`、`D50`、`D10`、`vibrationType`、`coe_a`、`qc`、`fs`、`u2`、`tou_s`、`su`、`Vs`、`sv`、`svpUsual`、`svpDesign`、`PGA`、`Mw` 非有效數字時，該方法之 `err` 記 `<鍵>[<值>]非數字`，其後之處置同舊版對 `'abc'` 者(多數鍵使安全係數為 `''`；`vibrationType`、`coe_a` 等有預設者以預設計算)；`sptTY` 之 `a`、`n`、`Cr`、`Cs` 取預設；CPT 各方法之 `svp` 視同未給。
- **`calcLiquefaction` 之 `calc`**：`opt` 改以 wsemi `getOptReader` 讀取(同〈opt 讀取統一〉，不讀繼承鍵，`opt` 非一般物件時視同未給)。`waterLevelUsual`、`waterLevelDesign`、`Mw`、`PGA`、`vibrationType`、`coe_a` 依「最上層數據 `rows[0]` → `opt` → 預設」取值，`rows[0]` 之值非有效數字即改取 `opt`(舊版 `'0x10'` 即以 16 採用)；`opt` 之 `waterLevelUsual`、`waterLevelDesign`、`vibrationType`、`coe_a` 給了而無效取預設 0、0、1、0.8，`opt.debug` 為 `true` 時警告；`opt.Mw`、`opt.PGA` 無預設，給了而無效(含 `'0x10'`、`'Infinity'`)拋 `rows[0].Mw or opt.Mw is not a number`、`rows[0].PGA or opt.PGA is not a number`(舊版 `'0x10'` 以 16 計、`'Infinity'` 以最大有限數計而不拋錯)。給定之應力於「各層之 `sv` 皆為有效數字，且各層之 `svp` 為有效數字、或 `svpUsual` 與 `svpDesign` 皆為有效數字」時沿用，否則全部改由 `calcVerticalStress` 計算(與未給應力同；條件之結構同舊版，僅判定改為有效數字)；沿用時各方法另以有效數字判定其所用之 `svpUsual`、`svpDesign`(例：`svp` 有效而 `svpUsual` 為 `'0x10'` 之層沿用給定之應力，該層方法之 `err` 記 `svpUsual[0x10]非數字`，舊版以 16 計)。指定之方法名不存在時，拋 `func is not a function` 前不再 `console.log` 方法名。
- **`calcLiquefactionSpt`**：各列之 `N60`(及其替代欄 `SPTN`)、`FC`(`ctFine`、`ctSilt`＋`ctClay`)、`rd`(`Gt_dry`)、`rsat`(`Gt_sat`)非有效數字時改取次一欄，皆無則為 `null`(`calcLiquefactionSptAddPropsBasic`)。例：`N60` 為 `'0x10'`、`'Infinity'`、`'1e400'` 之列，安全係數為 `''`、`err` 含 `N60非數字`(舊版 `'0x10'` 以 16 計；`'Infinity'` 得安全係數 3 而 `err` 無 `N60` 之訊息)。`opt.PGA`(各方法皆需)、`opt.Mw`(所選方法含非 JRA 者時需)未給或非有效數字，拋 `use method[<方法>] but PGA is not a number`(`Mw` 同；舊版 `'0x10'` 以 16g 計，`'Infinity'` 照算)；各列之 `PGA`、`Mw` 一律以 `opt` 之值覆寫，列內之 `PGA`、`Mw` 不採用(既有行為)。`opt.waterLevelUsual`、`opt.waterLevelDesign` 非有效數字取 0(舊版 `'0x10'` 以 16 計)，`opt.debug` 為 `true` 時警告；`-0` 現取 0(輸出不變)。
- **`calcLiquefactionSptForCriticalPga`**：`opt.Mw` 未給(`undefined`、`null`)取 6.8，給了而非有效數字(含 `'abc'`、`''`、`'0x10'`、`'Infinity'`)拋 `rows[0].Mw or opt.Mw is not a number`(舊版非數字一律取 6.8，`'0x10'` 以 16 計)；`opt.unitSvSvp` 之檢查改在 `opt.Mw` 之前(兩者皆無效時拋 `unitSvSvp` 之錯)。水位同 `calcLiquefactionSpt`。
- **`calcVerticalStress`**：各列之 `rd`、`rsat` 非有效數字之列，`sv`、`svpUsual`、`svpDesign` 為 `''`(舊版 `'0x10'` 以 16 計，`'Infinity'` 得 `Infinity`)；判定後以轉換值運算。
- **天文數字之輸入**：有限輸入大到使前處理之運算溢位為 `Infinity` 時，液化各方法以有效數字判定該算得之值而記非數字，安全係數為 `''`(舊版以最大有限數計而得無意義之安全係數)。例：`rsat`、`rd` 約 `1e306` 以上使算得之應力溢位，該層及其下各層 `err` 記 `svpUsual[Infinity]非數字`；`ctSilt`＋`ctClay` 相加溢位，`err` 記 `FC[Infinity]非數字`；`depthStart`＋`depthEnd` 相加溢位(各約 `1e308`)，`err` 記 `depth[Infinity]非數字`。實務資料不會到此量級。
- **本輪未改**：`calcLiquefaction` 之 `err` 與拋錯訊息之字面(多數仍含輸入值)；`unitSvSvp` 為 `'MPa'` 時應力之換算只處理數字型別之 `sv`、`svp`(字串之應力不換算，既有行為)。

### 相依 wsemi 升至 ^1.9.36(`judge`、`dig` 判定改變)

- **深度比較之容差**：本套件以 wsemi `judge` 比較深度(起訖深度之連續、相等、先後)。`judge` 容差由固定 `1e-9` 改為 12 位有效數字(相對精度)：|x| 約 10～1000 與舊版同級，|x| ≥ 1000 較寬，|x| < 1 較嚴，且小於 `1e-9` 之小數不再歸零(如 `1e-11` 與 `0` 現可區分)。本套件全套測試執行中之 879,052 次 `judge` 呼叫，新舊版結果全部相同；一般深度(0.001～數百公尺)不受影響。
- **含前後空白之數字字串**(如 `' 10 '`)：`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth` 現可處理(舊版於比較處 throw `DecimalError`)。`±Infinity`、`'1e400'`、`'0x10'` 之處置見上一節(非有效數字，拋錯)。
- **深度大至溢位**：`calcDepthStartEndByGroup` 之兩個相鄰樣本深度皆約 `1e308` 以上、相加溢位為 `Infinity` 時，現 throw `invalid x2: must be a valid number`(舊版回傳起訖深度含 `Infinity` 之無意義結果)。
- **含量相加溢位**：`calcClassifyUscs` 之 `ctClay` 與 `ctSilt`(或 `ctSand` 與 `ctGravel`)皆約 `9e307` 以上、相加溢位為 `Infinity` 時，該版起 throw `invalid x1: must be a valid number`(舊版回 `err` 為 `rFineContent[Infinity] > 100`；2b 起改為記入 `err` 而不拋錯，見〈非液化函數之錯誤訊息固定句型、回顯清除與參數檢測〉之 `calcClassifyUscs`)；單項為 `Infinity` 者視同非數字(見上節)，實務資料不會到此量級。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-geo/w-geo.html).
