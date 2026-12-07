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
| calcVerticalStress | ltdt, [opt], [opt.unitSvSvp], [opt.keyDepth], [opt.keyDepthStart], [opt.keyDepthEnd], [opt.waterLevelUsual], [opt.waterLevelDesign] | 計算樣本數據垂直總應力與有效應力 |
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

### 相依 wsemi 升至 ^1.9.36(`judge`、`dig` 判定改變)

- **深度比較之容差**：本套件以 wsemi `judge` 比較深度(起訖深度之連續、相等、先後)。`judge` 容差由固定 `1e-9` 改為 12 位有效數字(相對精度)：|x| 約 10～1000 與舊版同級，|x| ≥ 1000 較寬，|x| < 1 較嚴，且小於 `1e-9` 之小數不再歸零(如 `1e-11` 與 `0` 現可區分)。本套件全套測試執行中之 879,052 次 `judge` 呼叫，新舊版結果全部相同；一般深度(0.001～數百公尺)不受影響。
- **極端數值輸入**(`±Infinity`、超出雙精度範圍之字串如 `'1e400'`、十六進位字串如 `'0x10'`)：`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`groupByDepthStartEnd`、`sepDepthStartEndByDepth` 比較前一律先轉為有限數(超出範圍者取正負最大有限數)，不因 wsemi `judge` 只收有效數字而 throw。與舊版之差異：①`calcDepthStartEndByGroup` 之樣本深度為 `±Infinity` 或超出雙精度範圍時，該樣本現歸入邊界群組之 `rows`(舊版因 `Infinity` 大於群組終點而被略去)；②上列四個函數遇含前後空白之數字字串(如 `' 10 '`)現可處理(舊版於比較處 throw `DecimalError`)。
- **深度大至溢位**：`calcDepthStartEndByGroup` 之兩個相鄰樣本深度皆約 `1e308` 以上、相加溢位為 `Infinity` 時，現 throw `x2 is not a number`(舊版回傳起訖深度含 `Infinity` 之無意義結果)。
- **含量相加溢位**：`calcClassifyUscs` 之 `ctClay` 與 `ctSilt`(或 `ctSand` 與 `ctGravel`)皆約 `9e307` 以上、相加溢位為 `Infinity` 時，現 throw `x1 is not a number`(舊版回 `err` 為 `rFineContent[Infinity] > 100`)；單項為 `Infinity` 者不受影響，實務資料不會到此量級。

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-geo/w-geo.html).
