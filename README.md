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
| calcEstmVerticalStress | ltdt, [opt], [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.keyRd], [opt.keyRsat], [opt.waterLevelUsual], [opt.waterLevelDesign] | 推估各樣本中點深度之垂直總應力(sv)與垂直有效應力(svp)，單位為kPa |
| calcLiquefactionSpt | ltdt, methods, [opt], opt.PGA, [opt.Mw], [opt.waterLevelUsual], [opt.waterLevelDesign], [opt.unitSvSvp] | SPT液化分析 |
| calcLiquefactionSptForCriticalPga | ltdt, methods, [opt], [opt.Mw], [opt.waterLevelUsual], [opt.waterLevelDesign], [opt.unitSvSvp], [opt.pgaMax], [opt.pgaSlice], [opt.useFS], [opt.usePL], [opt.useStl], [opt.stlLims], [opt.useH1PL], [opt.keysPick], [opt.returnLtdtForEachPga] | SPT液化分析之臨界PGA：自pgaSlice起逐次增加pgaSlice計算至不超過pgaMax者(pgaMax為pgaSlice之整數倍時含pgaMax；兩者之比值低於整數不到相對1e-9者視為整數倍，故最後一個PGA可因浮點末位而略大於pgaMax)，求各方法首次達到各判定條件之PGA |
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
- **`calcVerticalStress`**：各列之 `rd`、`rsat` 非有效數字之列，`sv`、`svpUsual`、`svpDesign` 為 `''`(舊版 `'0x10'` 以 16 計，`'Infinity'` 得 `Infinity`)；判定後以轉換值運算(該列其下各層之處置與 `err` 見〈液化評估之第 1 階段修正〉)。
- **天文數字之輸入**：有限輸入大到使前處理之運算溢位為 `Infinity` 時，液化各方法以有效數字判定該算得之值而記非數字，安全係數為 `''`(舊版以最大有限數計而得無意義之安全係數)。例：`rsat`、`rd` 約 `1e306` 以上使算得之應力溢位，該層及其下各層 `err` 記 `svpUsual[Infinity]非數字`；`ctSilt`＋`ctClay` 相加溢位，`err` 記 `FC[Infinity]非數字`；`depthStart`＋`depthEnd` 相加溢位(各約 `1e308`)，`err` 記 `depth[Infinity]非數字`(SPT 之 `PL`、`H1PL` 略過該層，其下照累計)。實務資料不會到此量級。
- **本輪未改**：`calcLiquefaction` 之 `err` 與拋錯訊息之字面(多數仍含輸入值)。(`unitSvSvp` 為 `'MPa'` 時字串之應力不換算之既有行為，已於下節〈液化評估之第 1 階段修正〉改為換算。)

### 液化評估之第 1 階段修正(不改公式之缺陷)

本節只處理不改變計算公式、係數與 CRR／CSR／FS 運算式之缺陷；公式之定義(Vs 兩法、Shibata 法)與 `max` 之用法見下節〈液化公式之定義與出處〉，本節未動。CPT 之輸出欄位不變。

- **`calcVerticalStress` 之錯誤列**〔本項「其下各層一併無法計算」之處置已撤銷，見下節〈回復原設計之液化分析計算邏輯〉〕：某層之 `rd`、`rsat` 無法取得有效數字(且無可反算者)時，該層之應力為 `''`，該層重量不計入累計，其下各層照累計值計算(原設計)。保留者：該層之 `err` 記原因(常時與設計水位兩次計算之訊息合併、去重，以 `, ` 連接；文字同舊版之 `<錯誤>.toString()`，如 `Error: 第 1 樣本飽和單位重(rsat)非數值: `)；`opt.unitSvSvp` 為 `'MPa'` 時只換算數字，`''` 維持 `''`(更舊版 `'' / 1000` 得 0)。
- **`calc` 沿用給定之應力**：閘門(各層 `sv`、`svp` 是否有效)、MPa 換算與應力上下限之檢查現以同一個有效數字判定(wsemi `isenum`)。(1) `unitSvSvp` 為 `'MPa'`：字串之應力亦乘 1000(`Number(v) * 1000`，十進位字串與數字之結果逐位相同)；舊版僅型別為數字者才換算，字串之應力卻照常通過閘門而被當 kPa 使用(例：以 MPa 給 `sv: ' 60 '` 之淺層，舊版視為 60 kPa，不換算亦不檢查上限)。(2) **不論 `'kPa'`、`'MPa'`**：字串之應力現與數字同檢查上下限，超出即拋 `invalid <鍵>: must be <= the maximum vertical stress at the depth`(或 `>= the minimum …`)；舊版字串之應力不檢查(例：kPa 之 `sv: '1e2'` 於淺層，舊版照算，現拋)。(3) `number` 型別之 `NaN`、`±Infinity`：舊版之 `svp`、`svpUsual`、`svpDesign` 為此值時於檢查處拋 `invalid v: must be a valid number`；現與字串 `'Infinity'` 同視為無效而不拋錯——`svp` 無效而 `svpUsual`、`svpDesign` 皆有效時照用後二者；`sv`、或 `svp` 與 `svpUsual`／`svpDesign` 兩者皆無效者，全部改由 `calcVerticalStress` 計算。
- **SPT、VS 只給 `sv`、`svp`**〔以 `svp` 補 `svpUsual`、`svpDesign` 之處置及其 `err` 訊息已撤銷，見下節〈回復原設計之液化分析計算邏輯〉〕：未給 `svpUsual`、`svpDesign` 時各方法之安全係數為 `''`(原設計；中點深度位於地下水位以上等不使用應力之非液化判定除外)，不以 `svp` 補值。CPT 不受影響。
- **`calc` 之 VS**：輸出各方法欄位 `<方法>-CRR75`、`<方法>-CRR`、`<方法>-CSR`、`<方法>-FS`、`<方法>-stateFS`、`<方法>-err`(形狀同 SPT，如 `vsHBF-CRR75`)；舊版不輸出。不輸出 PL、H1、沉陷。VS 各方法每次呼叫之 3 處 `console.log('待確認…')` 已刪除(註解保留)；各方法之計算於本節未動(公式之改動見下節〈液化公式之定義與出處〉與〈vsHBF 之公式改依文獻〉)。
- **`relaPorous`**：反算結果須為數值(該函數既有之 `isNumber` 判定，`NaN`、`Infinity` 亦屬數值)才算更新，避免反算不出之量每輪皆被視為更新而使迴圈不終止(實測舊版 `relaPorous(null, 9.81, 1, null)` 不終止，現回傳 `{ rd: null, rsat: 9.81, GS: 1, e: null, err: '飽和單位重<=水單位重' }`，反算不出者維持 `null`)；並加迴圈次數上限 10 輪作為防線，達上限即停止、於 `err` 記 `反算未收斂，已停止`，不拋錯。正常輸入至多 5 輪，結果不變。

### 液化公式之定義與出處(Vs 兩法、Shibata 法、PL／H1PL)(排程第 1070 項)

本節改動公式與輸出，**下列方法之 CRR、CSR、FS 數值會改變**(`vsHBF` 另於下節〈vsHBF 之公式改依文獻〉改變；其他 SPT 與 CPT 方法之輸出逐位不變)。各式之文獻出處、逐項對照與測試見 `sgud/rule/rulebook.md` 之 R-LIQ-LIT-01。單位：`Vs` 為 m/s，垂直應力為 kPa，`PGA` 為 g，`D50` 為 mm。

- **`vsAndrus`、`vsNCEER`**(經 `calc` 或 `mLiques.VS.<方法>(row)` 呼叫)：
  - **Vs1 之應力修正**：Vs1 = Cvs·Vs，Cvs = min((100/svpUsual)^0.25, 1.4)(`svpUsual` 為 0 取 1.4)。依 Youd 等人(2001)式 (21)，σ'vo 為鑽探與測試時之有效垂直應力，故取**常時**之 `svpUsual`；CSR 仍用 `svpDesign`。舊版為 Vs1 = Vs/√svpDesign。**兩法現須給 `svpUsual`**：經 `calc` 者由給定或計算之應力取得；直接呼叫 `mLiques.VS.vsAndrus(row)`、`mLiques.VS.vsNCEER(row)` 之呼叫端須於 `row` 補 `svpUsual`(未給、非有效數字或為負值時 `err` 記 `svpUsual[..]非數字` 或 `svpUsual[..]<0`，安全係數為 `''`；中點深度大於 20 m 或位於設計水位以上者仍依非液化判定)。
  - **刪除 `CRR75` 下限 0.1**：舊版 `max(CRR75, 0.1)` 為以兩個引數呼叫 lodash `max`(該函數只取單一陣列)，恆回傳 `undefined`，使兩法之 `CRR75`、`CRR`、`FS` 恆為 `''`(`err` 不記)；現依文獻式計算，文獻無此下限。
  - **`Vs1 >= V*` 視為不會液化**(V* 為該法 Vs1 之上限)：比照 `sptHBF` 之 `N160cs>=39`，`<方法>-FS` 為 3，`<方法>-CRR`、`<方法>-CSR` 為 `'-'`，`<方法>-stateFS` 記 `Vs1[<值>]>=V*[<值>]`(`vsNCEER` 為 `Vs1c`)。`svpDesign` 為 0 時依既有慣例 CSR 為 1e20、FS 為 0(優先於不會液化之判定，`stateFS` 記 `svpDesign[0]=0且Vs1[<值>]>=V*[<值>]，FS強制改為0`)。舊版因上述 `max` 之誤用，此時與其他輸入皆無安全係數(`''`)。
  - **`vsAndrus`**：規模修正因子 MSF = (Mw/7.5)^(-2.56)(舊版 -3.3；Andrus & Stokoe 2000)；V* = 215(FC≤5)、215-0.5(FC-5)(5<FC<35)、200(FC≥35)，同舊版。
  - **`vsNCEER`**(依 NCEER-97-0022 之 1997 版，非 Youd 等人 2001 版)：V* = 220(FC≤5)、220-(FC-5)×2/3(5<FC<35，中段線性為本套件之取法，舊版固定 210)、200(FC≥35)；MSF 指數 Mw≤7.5 取 -3.3、Mw>7.5 取 -2.56(舊版一律 -3.3)。
- **`vsHBF`**：公式與輸出之改動見下節〈vsHBF 之公式改依文獻〉。三個 Vs 法共用之輸入檢查、rd、CRR、CSR、FS 已抽為內部函數 `vsCore`(抽出時以新舊版同一批隨機輸入對拍，逐位相同後才改公式)。
- **`cptShibata`**(Shibata & Teparaksa 1988，FS 之定義取自 Shibata & Teparaksa 1987 年報告)：
  - **公式**：t = 0.1×(Mw-1)×PGA×(sv/svpDesign)×(1-0.015×depth)，**無 MSF**(舊版以 MSF-1 取代 Mw-1)；qc1 = 1.7/(σ0'+0.7)×qc(kgf/cm²，σ0' 為 `svpUsual`，qc 為輸入之 `qc` 而非 `qt`；舊版用 `qt`)；FS = CRR/CSR，CRR = 0.1+0.2×((qc1/C2-50)/(250-qc1/C2))，CSR = t，C2 = 1(D50≥0.25)或 D50/0.25。舊版以 qc1/qc1cr 為 FS，其 `qc1cr = max(qc1cr, 0.1)` 同為以兩個引數呼叫 lodash `max` 而回傳 `undefined`，使 `qc1cr`、`CSR`、`FS` 恆為 `''`、`err` 記 `FS[..]非數字`。
  - **輸出欄位**：`CRR` 為 (τ/σ0')l、`CSR` 為 t(舊版 `CSR` 欄為 qc1cr)，皆無因次；`qc1` 單位 kgf/cm²；`qc1cr` 為文獻式 (6) 之臨界值，**單位 kPa**(t≤0.06 時其值無意義，輸出 `'-'`；只隨 t 與 C2 而與 `qc1` 無關，故 `qc1/C2≥250` 判為非液化時亦輸出)。`qc1` 與 `qc1cr` 之單位不同為沿用既有欄位之結果，使用端比較兩欄須先換算(1 kgf/cm² 以 98.1 kPa 計，本套件之 g=9.81)。
  - **`qc1/C2 >= 250` 視為不會液化**：FS 為 3，`CRR`、`CSR` 為 `'-'`，`stateFS` 記 `qc1/C2[<值>]>=250`；`svpDesign` 為 0 時同上為 CSR 1e20、FS 0。t≤0(`PGA`、`sv` 為 0，`Mw`≤1 或 rrd≤0)時依既有慣例 FS 為 3 並於 `stateFS` 記明因子。`D50` 為 0 且 `qc>0` 時 `qc1/C2` 為無限大而判為不會液化，`qc` 為 0 時安全係數為 `''`、`err` 記 `FS[..]非數字`。中點深度大於 20 m 仍先判為非液化(FS 為 10)，原文適用深度 25 m 以內，故 25 m 之提示於本分析不會觸發。
  - 輸出值變化範圍：同一批 CPT 輸入，除 `cptShibata` 之 CRR、CSR、FS、`qc1`、`qc1cr` 與 `stateFS`、`err` 外，其他 CPT 方法逐位相同。
- **`calcLiquefaction` 之 PL、H1PL**〔「自無法計算之層起輸出 `''`」之處置及其 `err` 訊息已撤銷，見下節〈回復原設計之液化分析計算邏輯〉〕(僅 SPT；`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga` 經它取得)：某方法之 `FS` 為 `''` 或非數字之土層不入累積(略過)，其下各層照累計，PL、H1PL 照輸出(原設計)。
- **下游影響**：舊版 `cptShibata1988`、`vsAndrus`、`vsNCEER` 之 `FS` 恆為 `''`，現為數值(`CRR`、`CSR` 欄之內容亦改變)，依「FS 為 `''` 即無結果」處理之呼叫端(含取各方法最小 FS 之彙總)須同步；依 `stateFS`、`err` 文字比對之呼叫端須同步(新增 `Vs1[..]>=V*[..]`、`Vs1c`、`qc1/C2[..]>=250`)。
- **本輪未改**：`max` 之用法已逐站清查，函式庫 `lodash-es/max.js` 之匯入因單一陣列用法而保留，另以測試(`test/unit-srcLodashMultiArg.test.mjs`)守住「不得以多引數呼叫 `max`、`min`、`sum`、`mean`」。

### vsHBF 之公式改依文獻(排程第 1232 項)

單位：`Vs` 為 m/s，垂直應力為 kPa(換算 σ'v 為 kgf/cm² 時以 98.1 kPa 計，同本套件之 g=9.81)，`PGA` 為 g。各式之逐項對照與測試見 `sgud/rule/rulebook.md` 之 R-LIQ-LIT-01。

- **出處與限制**：李柏毅(2011)碩士論文§2.3.4 式(2-31)至(2-45)與圖 2-18；原法為黃俊鴻、楊志文、陳正興(2005)《地工技術》第 103 期，**本套件未取得原文**。論文自身有三處矛盾(下列「取法」)，其中 **Vs1 之指數待確認**，須以 2005 年原文(第 53 至 64 頁)或楊志文(2003)國立中央大學碩士論文〈全機率土壤液化評估法之研究〉§2.3.3 定案，日後 `vsHBF` 之數值可能因此改變；論文附錄案例 74 筆(47 筆液化、27 筆非液化)中，本式判對 33 筆液化與 23 筆非液化，改取平方根版(圖 2-18 之形)則為 39 筆與 23 筆，差異見下列第 1 項。
- **取法**：
  1. **Vs1 之正規化(次方待確認)**：Vs1 = Vs·(1/σ'v)^0.25(論文式 (2-36) 為 0.25 次方，圖 2-18 為平方根，兩者矛盾；本套件暫取 0.25 次方，同 Youd 等人(2001)式 (21) 與 Andrus 等人(2003))。σ'v 取**常時**之 `svpUsual`，CSR 仍用 `svpDesign`；不設 `Cvs≤1.4` 之上限(來源無此上限)。`svpUsual` 為 0 而 `Vs`>0 時 Vs1 為無限大而判為不會液化，`Vs` 與 `svpUsual` 皆為 0 時 Vs1 取 0。
  2. **Kv**：FC≤10 取 1，FC>10 取 0.00029·FC²−0.00355·FC+1.0065(於 FC=10 連續)；論文改用之 0.9 使 Kv 於 FC=10 由 1 跳至 0.8935，不採。
  3. **MSF**：(Mw/7.5)^(-2.56)(論文式 (2-45) 印為 (7.5/Mw)，與圖 2-18 之形相反而判為倒置之誤植)。
- **其餘式**：(Vs100)cs = Kv·(Vs1−100)；CRR75 = 0.09(Vs1≤100)，否則 0.09 + 0.00022·(Vs100)cs/(1−(Vs100)cs/135)；CSR、rd、FS 之式不變。**(Vs100)cs≥135 視為不會液化**(該式之分母為 0 或負)：`vsHBF-FS` 為 3，`vsHBF-CRR`、`vsHBF-CSR` 為 `'-'`，`vsHBF-stateFS` 記 `Vs100cs[<值>]>=135`；`svpDesign` 為 0 時依既有慣例 CSR 為 1e20、FS 為 0(優先於不會液化之判定；此時 (Vs100)cs≥135 者 `CRR` 為 `'-'`、`stateFS` 記 `svpDesign[0]=0且Vs100cs[<值>]>=135，FS強制改為0`，(Vs100)cs<135 者 `CRR` 為數值、FS 約為 0)。刪除舊版之 `min((Vs100)cs, 134.5)` 封頂，故 (Vs100)cs 逼近 135 時 `CRR` 可很大(安全係數仍以 3 為上限)。**浮點邊界**：數學上恰為 135 之輸入可能因浮點捨入算得略小於 135(例：`svpUsual` 12.71376、`Vs` 141、`FC` 10 使 Vs1 為 141/0.6＝235，算得 134.99999999999997)而走雙曲線分支，此時 `CRR` 為極大值(約 1.3e14)而非 `'-'`、`stateFS` 不記 `Vs100cs`，FS 仍為 3，呈現與恰為 135 者不同(其兩側 `Vs` 為 140.999999、141.000001 者各走預期之分支)；不另設容差(對恰在門檻上之判定，不為浮點誤差另加寬限)。
- **新增輸入 `svpUsual`**：與 `vsAndrus`、`vsNCEER` 相同，**`vsHBF` 現須給 `svpUsual`**。經 `calc` 者由給定或計算之應力取得；直接呼叫 `mLiques.VS.vsHBF(row)` 之呼叫端須於 `row` 補 `svpUsual`(未給、非有效數字或為負值時 `err` 記 `svpUsual[..]非數字` 或 `svpUsual[..]<0`，安全係數為 `''`；中點深度大於 20 m 或位於設計水位以上者，FS 仍為 10 且 `stateFS` 照記，但 `CRR`、`CRR75`、`CSR` 為 `''` 且 `err` 同樣記上述訊息——舊版 `vsHBF` 不讀 `svpUsual`，此時 `CRR`、`CSR` 為 `'-'` 且 `err` 為空)。`svpUsual` 為極小之正數時以 σ'v^(-0.25) 計算而不先取倒數(外審指出，倒數於 `svpUsual` 約小於 5.5e-307 時溢位為無限大)：`svpUsual` 乘換算係數為次正規數(`svpUsual` 約 2.2e-306 以下)時 Vs1 仍為有限值而精度漸降，乘積下溢為 0(`svpUsual` 約小於 2.4e-322)者視同 `svpUsual` 為 0。
- **`err` 不再記固定提示**：舊版每列 `vsHBF-err` 記 `公式來源未確認`(非液化列不記)，現刪除；依該字串判斷之呼叫端須同步。
- **舊版與現版之差異**：舊版 Vs1 = Vs/√svpDesign 且以 kPa 代入，一般輸入下 Vs1 低於 100，`CRR75` 恆為 0.09，**安全係數與 `Vs` 無關**；MSF 指數為 -3.3，Kv 之常數為 1.00651。現版之 `CRR`、`FS` 隨 `Vs`、`svpUsual`、`FC`、`Mw` 變動。
- **前後對照**(σ'v=1 kgf/cm²，即 `svpUsual` 98.1；`FC` 10、`Mw` 7.5、`depth` 0、`svpDesign` 100、`sv` 200、`PGA` 0.2 使 CSR 為 0.26)：

  | `Vs`(m/s) | 舊 CRR | 舊 FS | 新 CRR | 新 FS | 新 `stateFS` |
  |---:|---:|---:|---:|---:|---|
  | 60 | 0.09 | 0.346 | 0.09 | 0.346 | |
  | 80 | 0.09 | 0.346 | 0.09 | 0.346 | |
  | 100 | 0.09 | 0.346 | 0.09 | 0.346 | |
  | 120 | 0.09 | 0.346 | 0.0952 | 0.366 | |
  | 140 | 0.09 | 0.346 | 0.1025 | 0.394 | |
  | 160 | 0.09 | 0.346 | 0.1138 | 0.438 | |
  | 180 | 0.09 | 0.346 | 0.1332 | 0.512 | |
  | 200 | 0.09 | 0.346 | 0.1749 | 0.673 | |
  | 220 | 0.09 | 0.346 | 0.3276 | 1.260 | |
  | 240 | 0.09 | 0.346 | `-` | 3 | `Vs100cs[140]>=135` |

  `Vs` 於 234.9 時 `CRR` 為 40.155(FS 取上限 3)，235 時 (Vs100)cs 恰為 135 而判為不會液化。
- **下游影響**：`vsHBF-CRR`、`vsHBF-CSR`、`vsHBF-FS`、`vsHBF-stateFS`、`vsHBF-err` 皆可能改變；取各方法最小 FS 之彙總、依 `stateFS` 或 `err` 文字比對之呼叫端須同步；直接呼叫 `mLiques.VS.vsHBF(row)` 者須補 `svpUsual`。

### 回復原設計之液化分析計算邏輯(業主之計算邏輯)

液化分析之計算邏輯屬業主，非業主要求不改；重構等改動之結果至多差浮點末位。1.2.79 之下列三項處置改變了計算邏輯，本版撤銷、回復至 1.2.78 之行為(其他修正與 `vsHBF`、`vsAndrus`、`vsNCEER`、`cptShibata1988` 之公式改動不變)：

1. **PL、H1PL**：某方法 `FS` 無法計算(`''` 或非數字)之土層略過、不累積，其下各層照累計；PL、H1PL 照輸出，不追加 `err` 訊息。
2. **`calcVerticalStress` 錯誤列之下層**：錯誤層只有以失敗之水位計算之應力欄為 `''`(常時水位失敗者為 `sv`、`svpUsual`，設計水位失敗者為 `svpDesign`)，該層重量不計入累計，其下各層照累計值算出應力；首層即失敗時，其下第一個可計算之層以該層起始深度乘以自身單位重起算其上覆土(同 1.2.78)。錯誤層自身之 `err` 保留，`unitSvSvp` 為 `'MPa'` 時 `''` 維持 `''`。經 `calc` 計算垂直應力者，其下可計算之層之安全係數照算。
3. **SPT、VS 只給 `sv`、`svp`**：不以 `svp` 補 `svpUsual`、`svpDesign`，各方法之 `FS` 為 `''`(不使用應力之非液化判定除外)。

下游影響：依上述三項之 `''` 或 `invalid …` 訊息判斷者須同步；`PL` 重新輸出數值、`H1PL` 重新輸出分級字串，垂直應力與其下可計算之層之安全係數重新輸出數值。

另：各法內插(含沉陷之體積應變曲線)失敗時，`err` 之內插訊息為 wsemi `interp1` 之原訊息，不另改寫(原改寫條件永不成立，實際輸出不變)；沉陷曲線之訊息由外層方法冠以曲線名(如 `Volumetric Strain(Tokimatsu And Seed): `)。

### CPT 之 kPa 單位、只給一個應力之補足、臨界 PGA 之上限與計算錯誤、各層提示(1.2.89 之後之版本)

下列七項之外，液化、應力與 CPT 之結果逐位不變。

1. **CPT 之 `unitSvSvp: 'kPa'`(破壞性)**：`calcCpt.calcCpt`、`calcCpt.calcCptCore`、`calcCpt.stress`、`calcCptUnitWeight` 之 `sv`、`svp`、`u0` 現皆以 `unitSvSvp` 為單位，計算前換為 MPa，輸出再換回；非數字者為 `null`，不變成 0。舊版 `u0` 不論單位恆為 MPa，預設推估之 `sv` 亦恆為 MPa，故給 `'kPa'` 時 `Bq`、`Ic` 與土壤分類錯誤。`qc`、`fs`、`u2`、`qt`、`qnet` 恆為 MPa，不受影響。直接呼叫 `stress` 而自訂之 `intrpSv`、`intrpU0` 回傳非數字者照原樣帶出，經 `calcCpt` 者才為 `null`。`'MPa'` 之結果逐位不變；`stress` 未給單位者仍為 MPa，給了而非 `'kPa'`、`'MPa'` 即拋 `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`(舊版不讀此鍵)。給 `'kPa'` 者須改：
   - 直接呼叫 `calcCptCore` 而 `u0` 以 MPa 給者，改以 kPa 給。
   - 自行把 `calcCptUnitWeight` 輸出之 `u0` 乘以 1,000 者，移除該換算。
   - `calcCpt`、`stress` 之自訂 `opt.intrpSv`、`opt.intrpU0` 以 MPa 回傳者，改以 kPa 回傳。
2. **`calcEstmVerticalStress` 只給 `sv` 或只給 `svp`**：保留所給之值(轉為數字)，另一值以靜水壓補足：`u = max(depth - min(waterLevelUsual, waterLevelDesign), 0) * 9.81`，`svp = max(sv - u, 0)` 或 `sv = svp + u`(kPa、m)。舊版兩者皆改用由單位重推估之值，所給之值不被採用。水位取常時與設計之較淺者，是與兩者皆未給而有單位重可推估時一致(無任何單位重可用時，該推估以地表為水位)；如此補出之有效應力較小，但用於液化分析時安全係數不一定較小(有效應力較小時，打擊數之修正倍率較大)，須採用特定水位之有效應力者請 `sv`、`svp` 皆給。兩者皆給或皆未給者不變。
3. **`intrpDefParam.intrpDefSvSvp` 之 `'MPa'`**：`svp` 現與 `sv`、`svdry` 同除以 1,000(舊版漏換算，回傳 kPa 之值)；自行換算者須移除。`'kPa'` 與未給者不變。
4. **`calcLiquefactionSptForCriticalPga` 之計算上限**：`pgaMax` 為 `pgaSlice` 之整數倍時，現一律計算到 `pgaMax`。舊版於相除之浮點值略小於整數時少算上限那一次(如 0.6／0.2、0.3／0.1)，該次才達門檻者被判為未達。其他組合(含預設之 2／0.02)不變。兩者之比值低於整數不到相對 1e-9 者(如 0.5999999999／0.2)視為整數倍，故最後一個 PGA 可因浮點末位而略大於 `pgaMax`。
5. **各層提示之彙總**：`calcLiquefactionSpt` 之 `dtRes` 新增 `errLayers`，為各層 `err` 加註深度後之彙總(無提示為 `''`，逾 1,000 字截斷；計算出錯者只含輸入所帶之文字)；`dtRes.err` 仍只於計算過程有錯時有內容，可據以判斷是否出錯。`calcLiquefactionSptForCriticalPga` 給 `keysPick: ['errLayers']` 即可於 `ltdtRes`、`ltdtResp` 取得。`calcLiquefactionExtractErr` 遇已以深度標示 `depth[起始-結束]: ` 起首之提示不再重複加註，故臨界 PGA 之 `<方法>-err` 不再於實際深度前多出最末層之深度。
6. **各層之 `err`**：輸入列之 `err` 為 `null`、數字、布林、物件等非文字且非陣列者視為 `''`(SPT、CPT、VS)。舊版於該層另有提示時拋錯，`calcLiquefactionSpt` 與臨界 PGA 之整孔無結果；該層無提示時，數字會原樣輸出於該列之 `err`。文字、陣列與未給者不變。
7. **臨界 PGA 之計算錯誤**：`calcLiquefactionSptForCriticalPga` 之 `ltdtRes` 各列與 `ltdtResp` 新增 `err` 欄，語意同 `calcLiquefactionSpt` 之 `dtRes.err`，為 `''` 即計算未出錯。舊版於計算出錯時(如層間深度不連續)各判定與訊息皆為 `''`，看不出原因。`ltdtRes` 各列為該 PGA 之錯誤，`ltdtResp` 為各 PGA 之錯誤去重後以 `'; '` 合併；計算過程之錯誤不屬任何一層，不加註深度(舊版以 `keysPick: ['err']` 取用時，`ltdtRes` 最後一列與 `ltdtResp` 會多出最末層之深度)。`pgaMax` 小於 `pgaSlice` 而無任何 PGA 可計算者，`ltdtRes` 仍為 `[]`，`ltdtResp` 由 `[{}]` 改為各欄皆為 `''` 之一列。其餘欄位不變；逐鍵比對整個結果者須納入此欄。輸入列若已帶前次分析之 `<方法>-FS` 等結果欄位而計算出錯，判定會取自該等舊值(舊版亦同)，重新分析前須先移除，並以 `err` 判斷是否出錯。

SPT 液化之錯誤與提示分三種欄位，`calcLiquefactionSpt` 於 `dtRes`，`calcLiquefactionSptForCriticalPga` 於 `ltdtRes` 各列與 `ltdtResp`：

| 欄位 | 內容 | 臨界 PGA 之取得 |
| --- | --- | --- |
| `err` | 計算過程之錯誤，為 `''` 即計算未出錯；出錯時，輸入各層 `err` 之文字以所屬層之深度標示列於其前 | 恆有 |
| `errLayers` | 各層 `err`(輸入所帶之文字與前處理之提示)加註深度後之彙總，各層之文字整段保留；計算出錯者只含輸入所帶之文字 | 以 `keysPick: ['errLayers']` 取出 |
| `<方法>-err` | 該方法於各層之提示加註深度後之彙總 | 恆有 |

### 液化方法 sptNJRA1996、sptNJRA2017 更名為 sptJRA1996、sptJRA2017(1.2.90 之後之版本)

只改名稱，公式、判定與數值不變；不並存舊名。須改：

- 傳入之方法名：`sptNJRA1996`、`sptNJRA2017` 改為 `sptJRA1996`、`sptJRA2017`；直接取用 `calcLiquefaction.mLiques.SPT` 者亦同。
- 輸出欄名：`sptNJRA2017-FS`、`sptNJRA2017-PL` 等以方法名起首之欄隨之改為 `sptJRA2017-…`；已存之成果須自行換名。
- 不認得之方法名：訊息由 `func is not a function` 改為 `invalid methods[<序號>]: must be one of 'sptSeed', …`(序號由 0 起，列出該分析種類之全部可用名稱，不回顯傳入之名稱)。`calcLiquefaction.calc` 仍為拋錯，`calcLiquefactionSpt` 仍記於 `dtRes.err`，`calcLiquefactionSptForCriticalPga` 記於 `err`。只認方法物件之自有鍵：`'toString'` 等原型鏈上之名稱亦視為不認得(舊版不報錯而輸出無意義之欄)。

### 分層、補值、剪力波速與逐列計算錯誤之修正(版本晚於 1.2.93)

液化評估與垂直應力之輸出不變。以下各項只在所列情形改變輸出，其餘輸入之結果與先前相同：

| 函數與情形 | 先前 | 現在 | 使用端須做之事 |
| --- | --- | --- | --- |
| `complementDepthData`，`afterSearchMode` 為 `'no'` 而偵測到急墜段 | 回傳 `undefined` | 回傳處理後之數據陣列(起訖為同一列者原樣回傳) | 移除自行補上之 `undefined` 處置 |
| `calcLayersByCompress`，`baseOnOriginalLayers` 為 `true` | 未與他層合併之原始列不輸出 | 每一原始列恰輸出一次，次序同輸入，以 `layer_no` 標示所屬層 | 先前自行補回缺漏之列者移除之，否則重複 |
| `calcLayersByCompress`，自訂 `keyDepthStart`、`keyDepthEnd`、`keyInd`、`keyFromInds` | 未轉交合併步驟：相接之同類層未合併、指標欄仍用預設欄名 | 與用預設欄名者逐層相同 | 層數可能變少；讀 `ind`、`fromInds` 者改讀自訂之欄名 |
| `calcLayersByCompress`，`saveFromInds` 為 `false` | 仍輸出 `ind`、`fromInds` | 不輸出 | 需要來源指標者改給 `true` 或不給 |
| `calcLayersByCompress`，`levelsForThicknessMax`、`levelsForMgValueIcnDiffMax` 含空位(稀疏陣列) | 照用 | 視為未給，取預設 | 給完整之陣列 |
| `calcCptLayers`，`Ic`、`Icn` 分層而該值為 `null`、`''`、未給等非有效數字 | `null`、`''` 與未給被當成 0，歸入最低一級 | 該列不歸入任何土類，不輸出(同其他分類方法之無分區者) | 輸出之層間可能有缺口，須能處理 |
| `calcCptVelocityShear` 之 `Sinotech(2023)` 兩式與 `Andrus(2007)` 兩式，深度缺值或非正數 | `vs` 為 `Infinity`、`NaN` 或 0 | `vs` 為 `null` | 以 `vs` 為 `null` 判斷未計算 |
| `calcCptVelocityShear` 之全部方法，算得非有限數(如錐尖阻抗為負、側摩擦為 0，或 `Hegazy and Mayne(1995) for all` 而錐尖阻抗約 13 kPa 以下) | `vs` 為 `NaN` 或 `Infinity` | `vs` 為 `null` | 同上 |
| `mergeByDepthStartEnd`，`typeDetect` 為 `'iterate'` 且有合併 | 第一輪合併執行兩次：`funMerge` 多呼叫一次、`fromInds` 之指標重複 | 每次合併恰呼叫一次、指標不重複 | 先前自行去除重複指標者可移除 |
| `calcDepthMaxCeil`、`calcDepthMinFloor`，`interval` 為 0 或負數 | 得 `NaN` 或方向相反之值 | 取預設 0.1 | 無 |
| `buildInterpFun`，`mode` 給了而非 `'linear'`、`'stairs'`、`'blocks'` | 其他字串(如 `'Stairs'`)靜默以線性內插；空字串與非字串取預設 `'stairs'` | 一律拋 `invalid opt.mode: must be one of 'linear', 'stairs', 'blocks'` | 更正 `mode` 之值；要用預設 `'stairs'` 者不給 |
| `simplifyRamsey`，`returnZone` 為 `true` 而採用孔隙水壓圖(僅該圖有分區，或 `fsFirst` 為 `false` 且兩圖皆為砂性而分類不同) | 回傳摩擦比圖之分區(可能為 `null`) | 回傳孔隙水壓圖之分區 | 依分區上色或統計者重新產生 |
| `complementDepthData`、`calcDepthStartEndByConnect`、`calcDepthStartEndByDepth`、`calcDepthStartEndByGroup`、`checkDepth`，欄名含 `.` 或 `[]`(如 `'d.m'`) | 讀不到該欄：不補值、不檢出重複深度或層間缺口 | 與一般欄名者相同 | 原本通過之資料可能因深度重複或重疊而拋錯，須更正資料 |
| `calcIntrpPsdContentIso`、`calcIntrpPsdContentUscs`、`calcRelaPlasticity`、`calcRelaPorous`、`calcRelaPsdContent`，某列計算拋錯 | 原列照回，無任何提示 | 該列之 `err` 欄記入失敗原因(如 `Error: invalid dt.GSD`；既有之 `err` 保留於前，以 `, ` 相接) | 以 `err` 判斷未計算之列；對整列逐欄比對者須計入此欄。接著送入液化分析者，該原因會併入其輸出之 `err` 與 `errLayers`，各計算值不變 |

### 相依 wsemi 升至 ^1.9.36(`judge`、`dig` 判定改變)

- **深度比較之容差**：本套件以 wsemi `judge` 比較深度(起訖深度之連續、相等、先後)。`judge` 容差由固定 `1e-9` 改為 12 位有效數字(相對精度)：|x| 約 10～1000 與舊版同級，|x| ≥ 1000 較寬，|x| < 1 較嚴，且小於 `1e-9` 之小數不再歸零(如 `1e-11` 與 `0` 現可區分)。本套件全套測試執行中之 879,052 次 `judge` 呼叫，新舊版結果全部相同；一般深度(0.001～數百公尺)不受影響。
- **含前後空白之數字字串**(如 `' 10 '`)：`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth` 現可處理(舊版於比較處 throw `DecimalError`)。`±Infinity`、`'1e400'`、`'0x10'` 之處置見上一節(非有效數字，拋錯)。
- **深度大至溢位**：`calcDepthStartEndByGroup` 之兩個相鄰樣本深度皆約 `1e308` 以上、相加溢位為 `Infinity` 時，現 throw `invalid x2: must be a valid number`(舊版回傳起訖深度含 `Infinity` 之無意義結果)。
- **含量相加溢位**：`calcClassifyUscs` 之 `ctClay` 與 `ctSilt`(或 `ctSand` 與 `ctGravel`)皆約 `9e307` 以上、相加溢位為 `Infinity` 時，該版起 throw `invalid x1: must be a valid number`(舊版回 `err` 為 `rFineContent[Infinity] > 100`；2b 起改為記入 `err` 而不拋錯，見〈非液化函數之錯誤訊息固定句型、回顯清除與參數檢測〉之 `calcClassifyUscs`)；單項為 `Infinity` 者視同非數字(見上節)，實務資料不會到此量級。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-geo/w-geo.html).
