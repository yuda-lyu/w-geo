# 回饋

本檔記載任務中發現之自有套件、全域技能、全域設定之調整與抽提提案(全域設定 §12.2),一條一列,只增不改;處置結果(已通報、已修、不採納)另記一列並寫明承接哪一列.回饋只是紀錄與提案,實際修改走各自之通報管道.

| 日期 | 類別 | 對象 | 內容 | 依據 |
| --- | --- | --- | --- | --- |
| 2026-11-28 | 自有套件 | wsemi `strleft`、`strright` | 每次呼叫皆經 `optVal`(`iseint`、`parseNumOpt`)檢測位置參數,用於逐鍵判斷之熱路徑時成本遠高於字串運算本身;本套件液化分析之排序欄位因此占約 30%,已改原生判斷(R-LIQ-CLONE-01 規則 5).建議 wsemi 評估對「非負安全整數」之參數先行快速判定,或於文件註明不宜置於熱路徑 | Gitea #232 剖析:1.2.49 之 `liquefaction` 排序欄位 inclusive 30.2%,`parseNumOpt`、`isPlainObj`、`iseint` 之 self 合計約 15%(`node --cpu-prof`,使用端之實際呼叫參數 26 案) |
| 2026-11-28 | 自有套件 | wsemi `interp1` | 每次呼叫重建輸入陣列(`toArrayXY`)並檢測參數;本套件液化沉陷(`sptVolumetricStrainTokimatsuAndSeed`、`sptVolumetricStrainIshiharaAndYoshimine`)以固定之表反覆內插,改後仍占總時間約 12%.建議 wsemi 提供「建一次、查多次」之內插器介面(與 `interp1` 同結果) | Gitea #232 改後剖析:`toArrayXY` inclusive 11.7%、`interp1` inclusive 24.1% |
| 2026-12-08 | 自有套件 | wsemi `interp1` | 後續版拒收相鄰重複 x,本套件與 w-gis 為保持既有輸出各帶一份內容相同之處理模組(重現舊版之選段規則).建議 wsemi 以選項提供該選段規則(例如允許重複 x 並沿用舊版取值),兩套件改用後移除各自之複本 | 帳本 R-INTERP1-DUPX-01;`src/lib/_interp1DupX.mjs`;w-gis `src/_interp1DupX.mjs` |
| 2026-12-08 | 全域技能 | role-coder-for-test(以未發布版相依跑使用端全套之作法) | 補一項注意:以 `NODE_OPTIONS=--import` 掛全域 `module.registerHooks` 把相依導向未發布版時,它先於測試自己以 `module.register` 掛之替身鉤,替身因此收不到呼叫而假紅;全域鉤須略過自帶替身之行程(例如依 `process.execArgv` 判斷) | Node v24.22.1 實測:全套首跑本套件紅 2 案、w-gis 紅 3 案,略過後全綠 |
