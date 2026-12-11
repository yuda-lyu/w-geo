# 狀態

本檔記載當前已開發功能之最新狀態:各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本.只記現況,不寫過程(過程見 `sgud/exp/experience.md`).規則帳本為藍圖(`sgud/rule/rulebook.md`),兩者比對即知尚未做到者.

套件:`w-geo`(大地工程分析工具套件;`package.json` version 未動,現為 1.2.74;2026-12-11 排程第 1070 項第 b 輪批 1 之改動未提交、待主控複審並發布).相依 `wsemi` ^1.9.112、`w-optimization` ^1.0.103、`w-statistic` ^1.0.110、`w-highcharts` ^1.0.86,devDependencies `w-package-tools` ^1.1.40.

## 功能現況

本套件功能為既有之大地工程函數庫(`src/` 匯出於 `src/WGeo.mjs`),本輪未新增功能;下表為依領域分組之現況,**「完成」指既有實作且對應測試全綠,未逐項審視功能完整度**.測試皆為 `test/<函數名>.test.mjs`(無 `unit-`／`api-` 前綴之舊命名,未改).

| 領域 | 函數(`src/`) | 狀態 | 規則帳本 | 測試 |
| --- | --- | --- | --- | --- |
| 深度檢查 | `checkDepth`、`checkDepthStartEnd` | 完成 | R-JUDGE-FINITE-01(站點已套) | `checkDepth`、`checkDepthStartEnd` |
| 起訖深度與深度互算 | `calcDepthStartEndByDepth`、`calcDepthStartEndByConnect`、`calcDepthStartEndByGroup`、`calcDepthByDepthStartEnd`、`calcDepthStartEndFromCenter`、`calcDepthMaxMin` | 完成(2026-10-31:`ByConnect`、`ByGroup` 之原始值直送 `judge` 處補 `cdbl`) | R-JUDGE-FINITE-01 | `calcDepthStartEndByDepth`、`calcDepthStartEndByConnect`(含 `f7`)、`calcDepthStartEndByGroup`(含 `f5`)、`calcDepthByDepthStartEnd`、`calcDepthMaxMin`;`calcDepthStartEndFromCenter` 無獨立測試檔 |
| 依深度分組／分割／合併／裁切 | `groupByDepthStartEnd`、`sepDepthStartEndByDepth`、`mergeByDepthStartEnd`、`cutByDepthStartEnd`、`complementDepthData`、`calcLayersByMerge`、`calcLayersByCompress`、`smoothDepthByKey` | 完成(2026-10-31:`groupByDepthStartEnd`、`sepDepthStartEndByDepth` 補 `cdbl`;2026-12-11:`smoothDepthByKey` 窗形優先序與不改呼叫端物件) | R-JUDGE-FINITE-01、R-SMOOTH-WIN-01 | `groupByDepthStartEnd`(含 `f6`)、`sepDepthStartEndByDepth`(含 `f7`)、`mergeByDepthStartEnd`、`cutByDepthStartEnd`、`complementDepthData`、`calcLayersByCompress`;`smoothDepthByKey` 由 `unit-optApplied` 之 `D-GE05` 覆蓋;`calcLayersByMerge` 無獨立測試檔 |
| 土壤分類 USCS 與粒徑 | `calcClassifyUscs`、`intrpPsdBySize`、`calcIntrpPsdContentIso`／`Uscs`、`dtIntrpPsd*`、`calcRelaPsdContent`／`dtRelaPsdContent` | 完成;`calcClassifyUscs` 有一處待裁示(見下);2026-12-11:`dtIntrpPsdBySize` 讀 `opt.keyGSP`、`calcClassifyUscs` 標記先去頭尾空白 | R-JUDGE-FINITE-01(`calcClassifyUscs.mjs:244` 待裁示)、R-OPT-KEY-01、R-INPUT-CLEAR-01 | `calcClassifyUscs`、`intrpPsdBySize`、`calcIntrpPsdContentIso`、`calcIntrpPsdContentUscs`、`dtIntrpPsdBySize`、`dtIntrpPsdContentIso`、`dtIntrpPsdContentUscs`、`relaPsdContent`、`calcRelaPsdContent`、`dtRelaPsdContent`、`unit-optApplied` |
| 孔隙、塑性、相對密度、OCR 估算 | `calcRelaPorous`／`relaPorous`、`calcRelaPlasticity`／`relaPlasticity`、`calcEstmRelativeDensity`／`estmRelativeDensity`、`calcEstmOcr`／`estmOcr`、`dtRelaPorous`、`dtRelaPlasticity`、`dtEstm*`、`trimParams` | 完成(2026-12-11:`relaPlasticity`、`relaPorous` 之 <=0 值確實清為 `null`) | R-INPUT-CLEAR-01 | 同名測試檔、`unit-optApplied` |
| 垂直應力 | `calcVerticalStress`、`calcEstmVerticalStress`、`checkVerticalStress`、`buildSvsAndSvps` | 完成(2026-12-11:`buildSvsAndSvps` 轉傳深度鍵名;`calcEstmVerticalStress` 之 `dsvp0` 取自 `svps`) | R-OPT-KEY-01 | `calcVerticalStress`、`calcEstmVerticalStress`、`unit-optApplied`(`D-GE03`、`D-GE17`,後者經具名匯出 `buildIntrpSvSvp`);`checkVerticalStress` 無獨立測試檔 |
| CPT 分析 | `calcCpt`、`calcCptClassify`、`calcCptLayers`、`calcCptUnitWeight`、`calcCptVelocityShear`、`getCptDepthHcOpt` | 完成(`dig` 站點結果不變,見下) | — | `calcCpt`、`calcCptLayers`、`calcCptUnitWeight`、`calcCptVelocityShear`;`calcCptClassify`、`getCptDepthHcOpt` 無獨立測試檔 |
| 液化分析 | `calcLiquefaction`、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`、`calcLiquefactionSpt*`、`calcLiquefactionAddErr`／`ClearStress`／`ExtractErr` | 完成(2026-11-28:內部複製與共用計算之加速,輸出與 1.2.49 逐字相同;使用端夾具合計耗時約為改前之 1/3.7,見下〈最近一次驗證〉) | R-LIQ-CLONE-01 | `calcLiquefaction-cpt`、`calcLiquefaction-spt`、`calcLiquefactionSpt`、`calcLiquefactionSptForCriticalPga`、`unit-liquefactionFrozen`(1.2.49 凍結值 61 案);對拍工具 `test/tools/liqDuel.mjs` |
| opt 之讀取(橫跨各領域) | 除 `calcLiquefaction` 外之公開函數 | 完成(2026-12-11,未提交):`getOptReader`、不讀繼承鍵、無效取預設、`unitSvSvp` 嚴格;`calcLiquefaction` 之 opt 與液化輸入判定屬批 3 | R-OPT-READ-01 | `unit-optReader` |
| 其他 | `buildInterpFun`、`calcPropInterfaceFrictionAngle` | 完成(2026-12-11:`buildInterpFun` 之 stairs 上限以 0.1m 進位;`calcPropInterfaceFrictionAngle` 之 `xMeanTarget` 檢測與點數不足 3 之固定錯誤) | R-OPT-KEY-01、R-INPUT-CLEAR-01 | `buildInterpFun`、`calcPropInterfaceFrictionAngle`、`unit-optApplied` |
| 曲線含重複 x 之內插(同深度樣本、同粒徑、液化沉陷 TS 法 `CSR=0`) | `buildInterpFun`、`intrpPsdBySize`、`calcLiquefaction`(TS 法第二段),經 `src/lib/_interp1DupX.mjs` | 完成(2026-12-08,未提交未發布):輸出沿用 wsemi 1.9.108 之值,在「重複 x 即回 `{ err }`」之 wsemi 後續版下結果相同 | R-INTERP1-DUPX-01 | `unit-interp1DupX` |

## 待裁示

- **`calcClassifyUscs.mjs:244`(`ckJudge`)**:以 lodash `isNumber`(`Infinity` 亦為 true)把關後直送 `judge`.`ctClay + ctSilt`(或 `ctSand + ctGravel`)兩項皆約 `1e308` 以上、相加溢位為 `Infinity` 時,舊版回 `{ USCS: '', err: ['rFineContent[Infinity] > 100'], msg }`,現 throw `x1 is not a number`(`ctClay`、`ctSilt` 單項為 `Infinity`/`'1e400'` 時經 `cdbl` 為有限數,結果不變).**建議作法**:`ckJudge` 之把關改為有限數判定(如 `isenum`)並把不合者當 `is not a number` 記入 `err`(維持「函數不因數值內容 throw」之契約);**不建議**對運算元套 `cdbl`(`isNumber(NaN)` 為 true,套 `cdbl` 會把 `NaN` 靜默當 0).若維持 throw,須補 README〈Breaking changes〉一行.

## 已知缺口與待辦

- `calcDepthStartEndByGroup` 兩相鄰樣本深度皆約 `1e308` 以上時內部 `(dc0 + dc1) / 2` 溢位為 `Infinity` 使 `judge` throw:刻意不修(無實務意義),已記 README〈Breaking changes〉(R-JUDGE-FINITE-01 已知限制 1).
- 舊命名之測試檔(無 `unit-`／`api-` 前綴)與部分函數無獨立測試檔(見上表):未動,屬既有狀況.
- 未發布:`dist/`、`docs/` 為發布時自動產製,本輪未重編.
- 液化分析改後之耗時以各方法之實際計算為主(`sptNJRA`、`sptSettlement`,其內 wsemi `interp1` 約占 1/4),屬 wsemi 之部分已記 `sgud/feedback/feedback.md`,未改.
- `calcLiquefactionSptForCriticalPga` 會就地補齊呼叫端層物件之 `FC`、`rd`、`rsat`、`N60`、`soilClassification`,且回傳之 `ltdt` 即呼叫端之物件:1.2.49 即如此,刻意不改(語意不變);其餘液化相關公開函數不修改輸入.
- 排程第 1070 項第 b 輪:批 1(opt 讀取統一)已做、未提交;**未做**:批 2(非液化函數之位置參數與資料欄由 `isnum`→`isenum`、非液化 throw 訊息改固定字面不含值、`calcClassifyUscs` 之 `ckJudge`)、批 3(`calcLiquefaction` 輸入站點與 SPT 液化之 `PGA`/`Mw`/`waterLevel*` 判定,須效能量測與對拍).液化之訊息字面另立訊息輪.
- 拋錯前以 `console.log` 印出中間值或輸入值之站點尚有 32 處(`calcLayersByCompress` 10、`calcCptUnitWeight`/`calcEstmVerticalStress`/`mergeByDepthStartEnd`/`relaPlasticity` 各 4、`intrpPsdBySize` 2、`buildSvsAndSvps`/`calcCpt`/`calcCptLayers`/`calcLiquefaction` 各 1),不在批 1 清單.
- 批 1 改檔時看到、未修之既有狀況:`calcCptVelocityShear` 之三個深度鍵名與 `calcLayersByMerge` 之 `keyDepth` 讀了未使用;`calcLayersByCompress` 之 `_useMgValueIcn`、`_useMgType2`、`_useMgType3` 固定為 `[false]`,故 `keyMgValueIcn`、`levelsForMgValueIcnDiffMax`、`keyMgType2`、`keyMgType3` 不生效;`complementDepthData` 之搜尋模式 `'all'` 於兩個近似點皆找到時回 `null`(分支條件寫成兩者皆 `null`;同一分支使 `'peak'` 找不到峰值時對 `null` 取 `.diff` 而拋 `TypeError`),`calcEstmRelativeDensity` 讀了 `opt.checkLimit` 而未使用,`calcCptUnitWeight` 之自訂 `keyDepth` 只作用於垂直應力(`u0` 與 `calcCptCore` 仍讀 `depth` 欄),且上下點同一索引時 `cmpLinearFill`、`cmpCut` 回 `undefined` 使整個輸出為 `undefined`.
- 第 a 輪範圍外發現、未修:`relaPorous` 對退化輸入(實測 `relaPorous(null, 9.81, 1, null)`,即 `rsat` 等於水單位重、`GS=1`、其餘未給)之 `while (b) { b = core() }` 不收斂(既有;觸發條件全集未界定);`calcVerticalStress` 缺 `rsat` 之層以重量 0 計(既有);`calcClassifyUscs` 無 JSDoc 說明標記規則.

## 最近一次驗證

2026-12-11(主控任務 20261211144141 之 ge1070c;1.2.74,未提交):R-OPT-READ-01;新增 `test/unit-optReader.test.mjs` 646 案(對基準 `a7ee66d` 之 `src` 433 紅/213 綠),`unit-liquefactionFrozen` 加裁示例外後 62 通過;全套兩次各 6165 通過/0 失敗/0 略過(改前 5519);`liqDuel` 之 `calcSpt,calcCpt,extractErr,vstress` 四模組 `DUEL PASS`,六模組整跑僅 `critical`、`spt` 因裁示之行為改變而異(逐筆歸因無法解釋者 0);變異抽樣 200/1151(非全量),補案後所抽中之存活者除 19 個判為等價、1 個懸置(視為偵測)外皆被抓;外審(DeepSeek V4.1 Flash,經 OpenCode Go)14 條,屬實 4、部分屬實 7、誤報 3.

2026-12-11(主控任務 20261211101001 之 ge1070a;1.2.73,wsemi 1.9.112):R-OPT-KEY-01、R-SMOOTH-WIN-01、R-INPUT-CLEAR-01;新增 `test/unit-optApplied.test.mjs` 44 案(修前鏡像 23 紅/21 綠,紅皆為預期原因、綠者為正向對照、邊界與守住既有分支者;修後 44/44);全套 `npm test` 兩次各 5519 通過/0 失敗/0 略過;`liqDuel` 6 組各 500 組 `DUEL PASS`;`calcCpt` 之 `smooth` 差異已量化於 README;變異 81 個首輪 70 被抓、補 6 案後重跑存活之 11 個再抓 6,餘 5 個經隨機對拍(各 1000～3000 組、0 差異,並以負對照驗對拍有鑑別力)判為等價;外審(DeepSeek V4.1 Flash,經 OpenCode Go)4 條:`countHalf` 之判定改用 `iseint`(count)、README 之 `rsat` 例改為條件式、補 0 點之案,3 條已修,具名匯出 `buildIntrpSvSvp` 一條保留;修後 `smoothDepthByKey` 之變異 20 個全被抓.

2026-12-08(主控任務 20261208170658 之 gg1009;1.2.68,wsemi 1.9.108):R-INTERP1-DUPX-01;全套 `npm test` 5475 通過/0 失敗/0 略過,把 `interp1` 導向 wsemi 未發布版再跑一次同為 5475;修前修後對拍 10428 案 0 差異(兩版 wsemi);`liqDuel` 6 組各 500 組 `DUEL PASS`;eslint 改動檔僅既有之 `t` 未用.

2026-11-28(主控任務 20261128134128 之 geo699,Gitea #232 液化分析加速):全套 `npm test`(`quiet-run --lock`)5452 通過/0 失敗/0 略過(既有 5390＋新增 `unit-liquefactionFrozen` 62).使用端之實際呼叫參數夾具(26 孔,主控保管)PASS 26/26,合計耗時 1.2.49 中位 23.5 秒 → 改後中位 6.7 秒(交替各 3 次,約 3.5 倍).新舊對拍(`test/tools/liqDuel.mjs`,1.2.49 以 `git archive` 取得)7 組產生器各 500 組＋`calcSpt`、`spt` 另 500 組,0 不同;變異 19 個中 18 個被新測試抓到,1 個(`cloneRowFlat` 共用巢狀值)為等價變異(再對拍 1500 組 0 不同).eslint 變更檔 0 新增(`calcLiquefaction.mjs` 之 `t` 未用為既有);JSDoc 實跑 0 ERROR.前一次驗證(2026-10-31,wsemi 1.9.35～1.9.36 下游修正)見 `sgud/exp/experience.md` §1～§3.
