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

- **讀取方式**：除 `calcLiquefaction` 外，各函數之 `opt` 改以 wsemi `getOptReader` 讀取：只讀一般物件之自有屬性，不讀原型鏈之繼承鍵，每個讀取器每鍵只讀一次(`calcCptUnitWeight` 之迭代、`calcCpt` 之逐列處理仍各自重讀，同舊版)；`opt` 非一般物件(陣列、字串、類別實例、`Map` 等)時一般之鍵一律視同未給(舊版以 lodash `get` 讀得到繼承鍵與類別實例之屬性；`smoothDepthByKey` 之 `ranger` 亦同)。無效值取預設時，若 `opt.debug` 為 `true` 會發出警告(`console.warn`，或給定之 `opt.funLog`)。
- **`opt.unitSvSvp`**(`calcVerticalStress`、`calcCpt`、`calcCptUnitWeight`、`calcCptVelocityShear`、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`)：給了而非 `'kPa'`、`'MPa'` 即拋 `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`；`opt` 非一般物件拋 `invalid opt: must be a readable object`。未給時，前四者拋同一 `invalid opt.unitSvSvp` 訊息(舊版為 `opt.unitSvSvp[undefined] need kPa or MPa`)，SPT 液化兩者仍取 `'kPa'`。SPT 液化給 `'xx'` 時舊版不拋錯、各列無安全係數而於 `err` 記錄，現於入口拋錯。
- **數值鍵**只接受有限數或十進位字串，`'0x10'`、`'Infinity'`、`±Infinity` 視同未給(舊版 `'0x10'` 以 16 計)：`depthStartMin`、`depthEndMax`(另須非負)、`waterLevel`(`calcCptUnitWeight`)、`waterLevelUsual`、`waterLevelDesign`(垂直應力與其建構函數)、`rdiff`、`sepIc`、`sepIcn`、`searchLen`(`complementDepthData`；舊版給 `Infinity` 即不限範圍、`'0x10'` 以 16 計，現取 0.5)。液化函數之 `PGA`、`Mw`、`waterLevel*` 之判定本次不變。
- **`calcCptUnitWeight`**：`ratio` 不在 (0, 1] 或非數字取 0.8，`rsatIni` 非有限正數取 19.5(舊版拋錯 `ratio[..]>1`、`rsatIni[..]<=0` 等)；`countMax` 非正整數或大於 4294967295 取 100(舊版 `0`、`-1` 只迭代 1 次)。
- **`calcLayersByCompress`**：`numMaxLayers` 非正整數或大於 4294967295 取 40；`levels*` 任一元素非有限數(含 `Infinity`)、`keyMg*` 非非空字串時取預設(舊版照用)。
- **`calcLiquefactionSptForCriticalPga`**：`pgaMax`、`pgaSlice` 須為有限正數，否則取 2、0.02(舊版 `0`、負值使結果筆數為 0 或異常)；`stlLims` 須為正數陣列、`keysPick` 須為非空字串之陣列，任一元素不合整鍵取預設 `[0.3]`、`[]`(舊版照用，產生 `stlTS-1-*` 等欄名)。
- **CPT 分類**(`simplifyRobertson1986`、`1990`、`2009`、`simplifyRamsey`)：`numOfType` 接受 `'4'` 等整數字串(舊版取 3)；無效值取 3，不再 `console.log`。
- **`getCptDepthHcOpt`**：布林鍵給了非布林取預設(舊版依真假值)；`yLabelCht`、`yLabelEng`、`yUnit` 非字串取預設；數值鍵接受十進位字串(舊版軸界限與小數位數之字串被忽略，`margin*` 之字串原樣沿用)，`null` 視同未給(如 `yLimMin: null` 取 0)，`'0x10'` 等取預設；`displayDataMode` 非支援之模式取 `'line'`(舊版拋 `invalid displayDataMode`)。
- **`dtIntrpPsdContentIso`、`dtIntrpPsdContentUscs`**：`opt.keySize`、`opt.keyFraction` 現生效(舊版固定讀 `size`、`fraction`)。
- **不回顯輸入**：`calcPropInterfaceFrictionAngle` 無有效點時、`calcLiquefaction`(含 SPT 液化)之 `PGA`、`Mw` 檢查拋錯前，不再 `console.log` 輸入值；拋錯訊息不變(其中仍含該值，`calcLiquefactionSpt` 接住錯誤後印出錯誤物件亦同舊版)。

### 給了 opt 卻不生效之修正、參數檢測與自動清除(排程第 1070 項)

- **`dtIntrpPsdBySize`**(及經它之 `dtIntrpPsdContentIso`／`Uscs`、`calcIntrpPsdContentIso`／`Uscs`)：`opt.keyGSP` 現生效。舊版讀了 `opt.keyGSP` 卻固定讀 `GSP` 欄位，資料放在自訂欄位時 throw `invalid dt.GSP`，經 `calcIntrpPsdContent*` 時該列靜默無結果；同列另有 `GSP` 欄位時舊版誤讀之。
- **`buildSvsAndSvps`、`calcEstmVerticalStress`**：`opt.keyDepth`、`opt.keyDepthStart`、`opt.keyDepthEnd` 現一路轉傳。舊版給非預設之深度鍵名即 throw(如 `keyDepth: 'dc'` 得「第 0 樣本中點深度depth[null]非有效數字」)。
- **`buildInterpFun`**(`stairs` 模式)：範圍上限改為最大深度以 0.1m 為單位進位(舊版傳了 `calcDepthMax` 不認得之 `useCeil`，未進位)。例：最深樣本 2.03m，內插 2.05m、2.1m 現得最深樣本之值，舊版回 `{ err: 'out of x-range' }`；超過進位後之上限仍為超出範圍。`linear` 模式不受影響；`calcRelaPlasticity`(只內插各列自身深度)、`calcEstmRelativeDensity`(`linear`)之結果不變。
- **`smoothDepthByKey`**：窗形之優先序為 `ranger.countHalf` 給了而有效(非負之有效整數；`Infinity`、`'0x10'` 等無效)→點數窗；否則 `ranger.depthHalf` 給了而有效(正數)→深度窗(取與自身深度差小於 `depthHalf` 之點)；兩者皆未給或皆無效→點數窗 `countHalf=5`(同舊版預設)；兩者皆給→點數窗。舊版 `depthHalf` 永不生效(一律點數窗)。另舊版會把呼叫端 `rows` 之深度欄位改寫為數字，現不修改輸入。
- **`calcCpt`**：`methodSmooth` 為 `'average'` 或 `'averageIn95'` 且未給 `ranger` 時，現依其預設 `ranger: { depthHalf: 0.25 }` 以深度窗平滑(舊版實際為上下 5 點之點數窗)。以 `test/calcCpt-rowsIn1.json`(5000 列、深度間距 0.02m，深度窗約上下 12 點)量測：全部 5000 列有差異；`'average'` 之 `qc` 最大相對差約 30%、`Ic` 最大絕對差約 0.22、分類編號 `iIcn` 改變 196 列(`'averageIn95'` 為 182 列)。`methodSmooth: 'none'`(預設)之輸出不變。要沿用舊版之平滑，給 `ranger: { countHalf: 5 }`。
- **`calcPropInterfaceFrictionAngle`**：`xMeanTarget` 須為有效數字(有限數字或數字字串)，否則 reject `invalid xMeanTarget: must be a valid number`(舊版 `undefined`、`NaN`、`'abc'` 得 `BE` 為 `NaN` 而不報錯，`null`、`''` 以 0 計，`'0x10'` 以 16 計)。x、y 皆有效之點不足 3 點時 reject `invalid ltdt: must be an array of at least 3 points with valid x and y`(信賴區間之自由度為點數-2；舊版於 1、2 點時以 w-statistic 之字串 `invalid n: must be an integer of at least 2` reject，非 `Error`)。0 點仍為 `no effective data`。
- **`calcClassifyUscs`**：`LL`、`PI` 之標記(`'-'`、`'NP'`)比對前先去頭尾空白(與 `calcLiquefaction` 之 `PI` 為 `NP` 之判斷一致)，`' NP'` 現視同 `'NP'`(舊版回 `err`)；仍區分大小寫。
- **`relaPlasticity`、`relaPorous`**(及 `dtRela*`、`calcRela*`)：`LL`、`PL`、`PI`、`rd`、`rsat`、`GS`、`e` 為 `<=0` 之數字時，依訊息「自動清除」實際清除(視為未給、不參與反算，可由其他參數反算出)，`err` 改為不帶值之 `液限為數字但<=0，自動清除` 等(舊版訊息帶值，但值未清除且照常反算，如 `LL` 為 -5 得 `PL` 為 -15)。`relaPorous` 之 `rd`、`rsat` 為 `<=0` 時舊版訊息為「<=水單位重」，現為自動清除之訊息；介於 0 與水單位重之間者保留其值與原訊息。液化分析(`calcLiquefaction` 等)讀各層之 `rd`、`rsat`、`GS`、`e` 經 `relaPorous`，故該等值 `<=0` 之層現視同未給：同層有其他參數可反算者改為反算值，否則為 `''`(如 `rd` 為 16、`rsat` 為 -1 而無 `GS`、`e` 之層，其 `rsat` 改為 `''`，該層不再以負單位重計入更深層之垂直應力)；實務資料不會出現此類值。

### 相依 wsemi 升至 ^1.9.36(`judge`、`dig` 判定改變)

- **深度比較之容差**：本套件以 wsemi `judge` 比較深度(起訖深度之連續、相等、先後)。`judge` 容差由固定 `1e-9` 改為 12 位有效數字(相對精度)：|x| 約 10～1000 與舊版同級，|x| ≥ 1000 較寬，|x| < 1 較嚴，且小於 `1e-9` 之小數不再歸零(如 `1e-11` 與 `0` 現可區分)。本套件全套測試執行中之 879,052 次 `judge` 呼叫，新舊版結果全部相同；一般深度(0.001～數百公尺)不受影響。
- **極端數值輸入**(`±Infinity`、超出雙精度範圍之字串如 `'1e400'`、十六進位字串如 `'0x10'`)：`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth` 比較前一律先轉為有限數(超出範圍者取正負最大有限數)，不因 wsemi `judge` 只收有效數字而 throw。與舊版之差異：①`calcDepthStartEndByGroup` 之樣本深度為 `±Infinity` 或超出雙精度範圍時，該樣本現歸入邊界群組之 `rows`(舊版因 `Infinity` 大於群組終點而被略去)；②上列四個函數遇含前後空白之數字字串(如 `' 10 '`)現可處理(舊版於比較處 throw `DecimalError`)。
- **深度大至溢位**：`calcDepthStartEndByGroup` 之兩個相鄰樣本深度皆約 `1e308` 以上、相加溢位為 `Infinity` 時，現 throw `x2 is not a number`(舊版回傳起訖深度含 `Infinity` 之無意義結果)。
- **含量相加溢位**：`calcClassifyUscs` 之 `ctClay` 與 `ctSilt`(或 `ctSand` 與 `ctGravel`)皆約 `9e307` 以上、相加溢位為 `Infinity` 時，現 throw `x1 is not a number`(舊版回 `err` 為 `rFineContent[Infinity] > 100`)；單項為 `Infinity` 者不受影響，實務資料不會到此量級。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-geo/w-geo.html).
