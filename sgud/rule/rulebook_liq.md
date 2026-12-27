# 規則帳本:液化評估

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

## R-LIQ-METHOD-01 液化方法之名稱與不認得之方法名

### 規則

1. SPT 之方法名固定為 `sptSeed`、`sptHBF2012`、`sptHBF2017`、`sptNCEER`、`sptJRA1996`、`sptJRA2017`、`sptTY`(2026-12-26 由 `sptNJRA*` 更名,只改名稱).方法名即輸出欄名之起首,更名即破壞性變更;不並存舊名.
2. 不認得之方法名以 `invalid methods[<序號>]: must be one of …` 指出(V19;不回顯輸入,V20).只認方法物件之自有鍵,不得以 `get` 取用:原型鏈上之 `toString` 等會被當成方法執行.
3. 依方法名分流者以明確清單比對,不得以包含字串判定(`calcLiquefactionSpt` 之 `methodsNoMw`).
4. 凍結檔與標準答案檔不因更名重產:讀入時以 `test/tools/liqOldNames.mjs` 換名,並以固定筆數斷言;逐字比對序列化文字者把現行輸出換回舊名再比.

### 測試對應

`test/unit-liqMethods.test.mjs`(名稱、`Mw` 之需求、不認得之名稱、原始碼內無舊名).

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
