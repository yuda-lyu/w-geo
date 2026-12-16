# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 1. 送入 wsemi `judge` 之值須先 `cdbl`(2026-10-31,wsemi 1.9.35～1.9.36)

- `judge` 現以 `isenum` 判定運算元(`Infinity`、`'0x10'`、`'1e400'` throw),但本套件之輸入檢查多為 `isnum`(三者皆 true).`cdbl` 以 `toFinite` 轉:`±Infinity`、`'1e400'` → ±最大有限數,`'0x10'` → 16,非 `isnum` → 0;故「`isnum` 把關 → `cdbl` → `judge`」為安全寫法,規則見 `sgud/rule/rulebook.md` R-JUDGE-FINITE-01.
- lodash `isNumber` 對 `Infinity`、`NaN` 皆回 true,不能代替有限數判定(`calcClassifyUscs` 之 `ckJudge` 即踩此:兩極大有限數相加溢位為 `Infinity` 時現 throw).要在其上補保護,**不可**對運算元套 `cdbl`(`NaN` 會被靜默當 0).
- `cdbl` 夾到最大有限數後,與「邊界也是最大有限數」者比較會變相等:`calcDepthStartEndByGroup` 之樣本深度 `Infinity` 現落入邊界群組(舊版因 `Infinity` > 群組終點而被略去).這是 `cdbl` 的固有結果,不是 bug.
- 含前後空白之數字字串(`' 10 '`):舊 `judge` 直送 `Decimal` 會 throw `DecimalError`,新 `judge` 會 trim;故四個原始值直送站點補 `cdbl` 後,此類輸入由 throw 變可處理.

## 2. 驗證「相依升版對下游實際結果有無影響」之作法(2026-10-31)

單看全套綠不夠(測試未必碰到差異).改為**新舊並行記錄**,實測有效:

1. 舊版取得:`npm pack wsemi@<舊版> --pack-destination ./tmp/geo`,`tar -xzf ... -C ./tmp/geo/old`(舊版內 `lodash-es`、`decimal.js` 因 `./tmp` 在 repo 內,會向上解析到 repo 的 `node_modules`,不必另裝).
2. 以 Node ESM 的 `module.register` 註冊 resolve hook(`./tmp/geo/loader.mjs`,由 `--import ./tmp/geo/reg.mjs` 載入),依環境變數把 `src/` 內 `wsemi/src/judge.mjs`、`wsemi/src/dig.mjs` 改道到 shim;shim 同時呼叫新舊版,結果(含 throw)不同者追加到 `GEO_LOG`(JSONL),回傳新版,行程結束寫呼叫數與分歧數.另有 `GEO_MODE=old` 把所有 `wsemi/src/*` 改道舊版,供「舊版 + 現行 src」對照.
3. **`NODE_OPTIONS="--import ./tmp/geo/reg.mjs"` 可傳到 `mocha --parallel` 之子行程**;環境變數可穿過 `quiet-run`.全套約 13 秒,各子行程各寫一行摘要.
4. 跑前先做陽性對照(`control.mjs`):確認 shim 真能抓到已知分歧(`judge(1e-11,'>',0)`、`judge(Infinity,'>',1)`),再信任「0 分歧」.
5. 修前紅:`git archive HEAD src | tar -x -C ./tmp/geo/head`,新測試複本放 `./tmp/geo/head/test/`,以 `npx mocha --no-parallel "tmp/geo/head/test/*.test.mjs"` 跑(不得 `git stash`/`restore`).

## 3. 實測結果摘要(wsemi 1.9.25 → 1.9.36)

- `judge`:全套 879,052 次呼叫,新舊 0 分歧(深度多在 0.001～數百公尺,12 位有效數字與舊 `1e-9` 在此量級無差).
- `dig`:`calcCptUnitWeight.mjs:213` 之 `dig(-Infinity, 2)`(只有 `Robertson and Cabal(2010)` 一法會觸及,實測全套 101 次;依公式含 `Math.log10(v.Rf)`、`Math.log10(v.qt / Pa)` 推得為 `Rf` 或 `qt` 為 0 之樣本,未逐筆核對)舊回 `'NaN'`、新回 `''`;其後 `cdbl` 皆得 0,`calcCptUnitWeight` 五方法輸出新舊逐一相同.
- 其他 `dig` 站點(`calcCptLayers`、`_soilGroup`、`getCptDepthHcOpt`、`calcLiquefactionExtractErr`)運算元皆為有限數或已 `cdbl`,0 分歧.`round` 為 lodash 非 wsemi,不受影響.

## 4. 雜項

- `npm i <套件>@latest` 會順手把 `package-lock.json` 頂層 `version` 同步成 `package.json` 現值(原落後 1.2.8 → 1.2.9),並使 `package.json` 末尾多一個換行;皆非版本變更.
- 全套測試並行約 13 秒,5390 案;`calcCptUnitWeight` 等會印大量 console.log(完整輸出約 13 萬行),一律經 `quiet-run`.

## 5. 液化分析加速而輸出逐字不變(2026-11-28,Gitea #232)

- **先量再改**:`node --cpu-prof` 剖析使用端之實際呼叫(每孔 100 個 PGA)得:排序欄位(`liquefactionCore` 末段)逐鍵呼叫 wsemi `strleft`/`strright` 約 30%(每次呼叫皆經 `optVal`/`iseint` 之參數檢測),`cloneDeep` 合計約 34%,`liqParams`(含垂直應力)約 10%.改後剩以 `sptNJRA`、`sptSettlement` 之實際計算為主(其內 wsemi `interp1` 之 `toArrayXY` 約 12%,屬 wsemi,未動).彙整 `.cpuprofile` 之 self/inclusive 時間只需數十行腳本(依 `nodes`、`samples`、`timeDeltas`,inclusive 沿父鏈去重).
- **移除內部 `cloneDeep` 之判準**:輸入為本流程剛複製出且無他處引用者,原地修改與複製後修改結果相同(`cloneDeep` 之輸出再 `cloneDeep` 結構不變,含別名).但**別名**須另看:陣列內同一物件重複出現時,`cloneDeep(rows)` 保留別名、逐列 `cloneDeep(row)` 則拆開;零厚度或近零厚度(相對 1e-13)之層可通過深度連續檢查(12 位有效數字),故別名可到達 `liqFS`,移除逐列複製會改變結果.
- **前段共用之形式**:首個 PGA 照原流程算、以回呼擷取中間結果,其後 PGA 只改寫 `PGA`;前段拋錯時其後 PGA 照原流程,console 輸出次數亦同.比起另寫一份「前段函數」,此法不必複製前段之程式碼,錯誤路徑自然與原流程一致.
- **`calcLiquefactionSptForCriticalPga` 於 1.2.49 即就地修改呼叫端之層物件**(`calcLiquefactionSptAddPropsBasic` 以 `map` 原地寫入 `FC`、`rd`、`rsat`、`N60`、`soilClassification`),回傳之 `ltdt` 即呼叫端之物件;本輪保持不變,測試以「呼叫後狀態與 1.2.49 逐字相同」斷言,其餘公開函數則斷言不修改輸入.
- **對拍之序列化須含物件同一性**:`JSON.stringify` 看不到「輸出與輸入共用物件」與別名;`test/tools/liqSer.mjs` 之 `ser` 首見記 `@id`、再見記 `#id`,並區分 `-0`、`NaN`、`undefined`、原型;console 輸出(Error 取名稱與訊息)與拋錯亦比.
- **錯誤路徑之變異須有可觀察之輸入**:「拋錯時回傳之 `ltdt` 未改寫 PGA」「拋錯時未複製 `preCalc`」兩變異只在「`returnLtdtForEachPga: true` 且液化分析拋錯」時可觀察;純隨機之產生器 60 組內碰不到而存活,改以「情境」先選(各錯誤路徑及其與逐 PGA 回傳之組合)後才被抓到.凍結值之選案亦須以情境為特徵.
- **主控之 `quiet-run` 經 cmd 執行,空字串參數(`""`)會消失**:變異腳本以 `all` 等明確值代替,並對「0 個變異被執行」報失敗(首輪即因此空跑而誤報全抓到).

## 6. 「給了 opt 卻不生效」之修正與測試(2026-12-11,排程第 1070 項第 a 輪)

- **鍵名類之 oracle**:「給自訂鍵名之結果 = 預設鍵名之結果」只證得「有讀到值」;同列另放預設欄名之誘餌值(與自訂欄不同),才證明讀的是自訂欄而非仍讀預設欄(`dtIntrpPsdBySize` 之 `GSP` 即如此抓到).
- **選項名不存在會被靜默忽略**:`buildInterpFun` 傳 `useCeil` 給 `calcDepthMax`,後者只讀 `approximate`;改動前 Grep 被呼叫函數之 `get(opt, '<名>')` 即可查出.
- **公開 API 觀察不到之內部錯誤**:`calcEstmVerticalStress` 之 `dsvp0` 誤取 `svs` 首點,公開路徑下 `svs`、`svps` 首點同源而無差異;以具名匯出內部函數(不經 `WGeo.mjs`)直測.修前鏡像之舊檔無此匯出,測試以命名空間匯入(`import * as m`)取得,缺匯出時該案紅而不致整檔載入失敗.
- **`calcCpt` 之測試列須每列帶 `coe_a`**:`calcCptCore` 逐列檢查,缺則 throw `coe_a[undefined] is not a number`.
- **量測差異之腳本取欄位要掃全部列**:首列之 `Qt` 等為 `null` 時,只取首列之鍵會漏掉該欄而誤判「無差異」.
- **`smoothDepthByKey` 之窗形改動影響面大**:`calcCpt` 之 `average`／`averageIn95` 預設 `depthHalf=0.25` 自本輪起生效,5000 列樣本每列皆有差異、`iIcn` 約 4% 列改變;此類「修正使既有預設實際生效」之改動須量化並寫入 README〈Breaking changes〉.
- **w-statistic `studentTInv` 以字串 reject(非 `Error`)**:呼叫端之錯誤處理不可倚賴 `e.message`;本套件改為事先檢查點數,不讓其拒絕值外洩.
- **計數、索引類之整數選項用 wsemi `iseint(v, { use: 'count' })`,不用 `isp0int`**:`isp0int` 依數學定義,收 `Infinity`、`'0x10'`、`'0b1'` 及大於 4294967295 之整數;`smoothDepthByKey` 沿用既有之 `isp0int` 判 `countHalf`,至外審才發現 `Infinity` 會蓋過有效之 `depthHalf`.沿用既有判定函數時,同樣以 `Infinity`、16 進位字串、超大整數各試一次.變異工具只改呼叫之引數與條件,不會換成另一個判定函數,所以這類缺口靠變異抓不到.

## 7. 數值判定由 `isnum`／`isNumber` 改為有效數字(2026-12-12,排程第 1070 項 b 輪批 2a)

- **差分判準**:改寫後 `f('0x10')` 應 ≅ `f('abc')`(同分支)、`f(' 16 ')` ≅ `f(16)`;以此寫接線案,不必為每個函數手寫預期值,且舊版必紅.
- **`cdbl` 不是數值判定**:`cdbl('abc')` = 0、`cdbl(±Infinity)` = ±最大有限數、`cdbl('0x10')` = 16;未經 guard 之 `cdbl(x)` 讀資料欄須改 `toFinNum(x) ?? 0` 才與 `'abc'` 同結果.
- **lodash `isNumber` 的站點另有一族**:放行 `NaN`、`±Infinity`、`new Number`;只換 `isnum` 不夠(`calcClassifyUscs` 之含量欄另以 `cvInput` 處理).
- `isenum` 第 2 引數是 opt,`filter(a, isenum)` 會把索引當 opt,須 `filter(a, (v) => isenum(v))`.
- **README 敘述以公開 API 舊／新並列實跑查證**(HEAD 之 `src` 解到暫存鏡像根),不憑讀碼:本輪實跑才發現 `calcClassifyUscs` 之非數字 `ctClay` 仍照常分類、`buildInterpFun('0x10')` 回逐字元陣列、`mergeByDepthStartEnd` 舊版本就拋 `invalid vl0`.
- **同名欄位是否取自輸入,以呼叫前是否被覆寫判定**:`calcCptUnitWeight` 之 `rsat` 看似資料欄,實際進 `stress` 前已被 `rsatIni` 覆寫,屬計算所得.
- **盤點站點時,`isnum`／`isNumber` 之外要另掃「未經判定即 `cdbl(輸入)`」**:`cdbl` 把非數字轉 0、把 `±Infinity` 夾成最大有限數,是隱性判定;外審才抓到 `intrpPsdBySize` 之通過百分比欄(`cdbl(v[keyFraction]) >= 0`)使 `-Infinity` 與 `'abc'` 走不同分支.全庫共 16 處,逐一改 `toFinNum(x) ?? 0` 或確認為計算所得.
- **差分測試之空轉**:`sameAsText`(無效值 ≅ `'abc'`)在輸出恆定時必過,變異工具只會看到存活;須另補「有效值得預期絕對結果」之案(如 `relaPlasticity` 之 LI／CI、`smoothDepthByKey` 之 `averageIn95`),先確認該案對 HEAD 為綠(正向對照)、對變異為紅.
- **公開 API 到不了之守門條件為等價變異**:`mergeByDepthStartEnd` 之 `:609`／`:743`、`calcDepthStartEndByDepth` 之 `:248` 因前段檢查已拋錯而不可達,`||→&&` 判為等價;以數十萬輪隨機對拍(含負對照)為證,不以「讀碼」下結論.
- **變異批次與外審共用同一棵樹會互相干擾**:外審副本須與變異用之工作樹分開;跑變異時工作樹內之檔暫被改寫,審查者讀到的是變異版.

## 7. opt 讀取改 `getOptReader`(2026-12-11,排程第 1070 項第 b 輪批 1)

- **`ro(key, def)` 不給 check 一律回 def**(`runCheck(undefined)` 為 false),不是「原樣回傳」.批次改寫(codemod)後第一版 `ro('method','')` 即永遠取預設;以 Grep 查「少於 3 個引數之 `ro(` 呼叫」須為 0.
- **批次改寫之錯誤形狀**:①把非本批範圍之鍵一併改成數值判定(`calcLiquefactionSptForCriticalPga` 之 `Mw` 屬批 3,改回 `ro.read` 加原判定);②替換樣式以單引號寫、原碼是反引號樣板字串而 0 命中.改完以命中數與全套核對.
- **不讀繼承鍵不只靠讀 opt 處**:讀 opt 後再組出之內部 cfg 以解構讀,缺鍵時仍走原型鏈(`calcCptUnitWeight` 之 `countMax` 由污染 `Object.prototype` 之案抓到);解構前以 `{ …預設, ...cfg }` 鋪底.
- **以「污染 `Object.prototype`」驗不讀繼承鍵**:每個鍵給一個會改變結果之汙染值,比對無汙染時之結果;汙染與還原包在 `try/finally`.
- **裁示使凍結輸出必然改變時,不重產凍結檔**:在凍結測試逐案列例外,期望值由凍結值(刪去已裁示刪除之 console 列)或由舊版 src 算「刪掉無效鍵之同一輸入」之雜湊導出,其餘案逐字不變.對拍(`liqDuel`)則以歸因腳本把每個差異歸到一項裁示,未解釋須為 0,並植入「改一個數字」「多一行 console」兩變異驗腳本抓得到.
- **只測「無效值 ≡ 未給」抓不到檢測函式本身之錯**(檢測改成恆拒收仍全綠):另需「未給 ≡ 明給舊版預設值」「每個有效列舉值確實生效」「無效值發出帶函數標籤與鍵名之 `debug` 警告」三類案(本輪首批變異存活多屬此類).
- **src 檔之換行**:以腳本整檔改寫時可能把 CRLF 寫成 LF(`git diff` 只出一行「LF will be replaced by CRLF」警告);改完逐檔核對換行形式.
- **lodash `get(o, k, def)` 改寫成 `ro.read(k) ?? def` 不等價**:`get` 只在 `undefined` 時取 `def`,`null` 照傳;`??` 連 `null` 也換掉.不得改行為之鍵以 `=== undefined` 判定,並對每個鍵明給 `null` 做新舊對拍(全套、`liqDuel`、變異都不給 `null`,抓不到;本輪 `calcLiquefactionSpt` 之 `Mw` 即此形狀).
- **README 之行為改變清單以 diff 逐鍵核對**:統一數值判定後,凡舊版把 `Infinity` 當「不限」之鍵(`searchLen`、`levels*`)皆屬可觀察改變,容易漏列.

## 8. throw 訊息固定句型、拋錯前 console 清除、`cdbl`→`Number`(2026-12-12,排程第 1070 項 b 輪批 2b)

- **訊息之守門以詞法掃描器寫,不以逐案手寫**:`test/tools/scanThrowMsg.mjs` 之 `scanMsgSites` 逐檔掃出全部 `throw new Error(…)`／`err.push(…)` 站點(訊息引數與其中之 `${…}` 運算式),`unit-messages` 釘住「逐檔站數」並斷言無站點之樣板含輸入名之外之運算式;新增站即使訊息不含輸入值也會使站數不符而逼人看一眼.盲點寫在檔頭:以變數持有之訊息、`+` 串接、catch 後重拋掃不到(本庫 `calcCpt` 有 3 站),另以逐站案與帳本註記.掃描器自身須有正例(把修前之寫法餵進去須判為帶值),否則「0 筆」可能只是掃不到;詞法陷阱:字串內之 `//`、正規式字面值內之引號與 `[`'"`]`、樣板字串內嵌套樣板字串.
- **站點盤點與盤點 CLI 同源**:`test/tools/listMsgSites.mjs`(預設排除 `calcLiquefaction*`、`calcVerticalStress`,`--all` 含之)輸出 `檔:行\t種類\t引數\t[運算式]`,存修前(`pre`)與現行各一份即得逐站之舊→新對照表,不必手抄;行號為 1 起算.
- **傳遞而來之訊息(液化函數回傳或拋出由下層而來之訊息)不改液化檔也會變**:凍結測試與 `liqDuel` 以 `test/tools/liqMsgMap.mjs` 之 `mapE4` 把凍結值裡之舊訊息對映成新訊息,其餘逐字不變;對映表須含「每一條會傳遞之舊→新」,漏一條時 `liqDuel` 會紅且指到該訊息.
- **`Number(v)` 取代 `cdbl(v)` 只在 `isenum(v)` 為真時逐位相同**:`isenum` 擋掉 `±Infinity`、`NaN`、`'0x10'`、`'1e400'`、包裝物件,而 `cdbl` 之額外行為恰是夾 `±Infinity`／`'1e400'` 為 `±MAX_VALUE`、非數字轉 0;`isnum` 守門者不可換.替換後以新舊對拍(2216 組,含 `-0`、`MAX_VALUE`、`MIN_VALUE`、前後空白、科學記號字串)證值不變;換了後仍有 `cdbl` 之處(2 處漏網在 `_interp1DupX.mjs`)以 `grep -c 'cdbl('` 與 import 之殘留數核對.
- **對拍之語料要先讓兩邊都不拋錯**:首跑 `mergeByDepthStartEnd` 68/80、`sepDepthStartEndByDepth` 40/40 「兩邊皆拋錯」,是語料違反函數前提(列不連續、`points` 形狀),不是函數差異;「兩邊皆拋錯」不得計入一致,須另列桶並修語料至該桶為 0.
- **0 起算之索引**:V19 之 `rows[3].depth` 之 3 為 0 起算(與 JS 陣列一致);訊息中若為人看之行號則另用 1 起算並註明——本庫統一 0 起算.
- **以隔離之 git 工作樹跑 mutcheck**:工作樹含前批尚未提交之改動時,`--base HEAD` 會把前批之改動行也變異,抽樣被稀釋;另建一個臨時 git repo(基準提交＝前批樹之複本,工作樹＝現行 `src`、`test`),mutcheck 之改動行即只含本批.mutcheck 與外審之副本**不可共用同一棵樹**(變異期間檔案被改寫,審查者讀到變異版).
- **Git Bash 下起 mocha 之 PATH 須為 POSIX 形式**:`PATH="C:/…/node_modules/.bin:$PATH"` 之 `C:` 冒號被當分隔符而無效,基準即敗(`'mocha' 不是內部或外部命令`,訊息為 cp950 亂碼在 `baseline.log`);改 `/c/…`.mutcheck 首跑 3 秒即 ABORT 者先看 `baseline.log`.
- **Edit 之尾端空白陷阱再現**:去掉一行尾端空白之 Edit 若使 `,` 後緊接下一詞(`679,Number`)而違反 eslint `comma-spacing`;錨點與新字串皆以非空白字元結尾.
- **`check-rulebook.mjs --help` 不印用法而直接檢查,逾 120 秒**:不要以 `--help` 取用法,讀其原始碼.
- **測試標題宣稱之保護須以斷言本身核對**:首輪之掃描守門案標題寫「逐檔站數釘值」,實際只釘檔數與三類總數(外審 F1 指出),站點在檔間遷移而總數不變即綠,連 `sgud/exp` 之敘述亦不實;改為逐檔 `deepStrictEqual`,並以「修前（2a 樹）轉紅」驗證其鑑別力.寫完守門案後,自問「若把一站搬到另一檔,它會紅嗎」.
- **替換範圍以內容而非檔名判定**:`cdbl`→`Number` 首輪因檔名為 `calcLiquefaction*` 而整批略過,漏掉 `calcLiquefactionExtractErr.mjs`(其 `ds`、`de` 於 `isenum` 把關後才 `cdbl`;外審亦漏);以 `Grep "cdbl("` 逐檔列出、再逐站讀其守門,而非依檔名樣式決定範圍.替換後對該檔以 6728 組新舊對拍(含 `-0`、極值、字串、前後空白)證值不變.
- **mutcheck 存活變異之歸因**(抽樣 300/569 時):①`Number(...)` 於 `isenum` 後之「純轉換」若其結果被下游覆寫(`calcCptUnitWeight` 只給起訖深度之分支:自訂鍵名時 `v[keyDepth]` 隨後被別處重算,只有**預設鍵名**才用到該值),測試用了自訂鍵名即測不到——補案須用預設鍵名並以 `u0` 這類只依該值之量斷言;②排序鍵 `sortBy(rows, v => Number(v[key]))` 在已排序之輸入下與「不排序」不可區分——補案須給**未排序且含十進位字串**之輸入(`'10'`、`' 9 '`、`2`),一個案可涵蓋 9 個站(`calcDepthByDepthStartEnd`、`calcDepthStartEndBy{Connect,Depth,Group}`、`checkDepth`、`checkDepthStartEnd`、`groupByDepthStartEnd`、`mergeByDepthStartEnd`、`sepDepthStartEndByDepth`),並以腳本對每站植入「回傳 `undefined`」變異驗證轉紅(`tmp` 腳本,已清除);③錯誤訊息引數被改為 `undefined` 而存活者,多為公開 API 不可達之防禦式拋錯(`genLayer` 先經 `calcDepthStartEndByDepth` 覆寫起訖深度、`gfRobertson2009` 僅被字面值呼叫、分類碼 int 恆落於查表鍵集合)——須附可重跑之探測腳本作為「等價」證據,不得只寫「不可達」.
- **對照表之測試歸屬不得只以訊息字串比對**:同一句型(`invalid rows[1].depth: must be a valid number`)出現於多個函數,依字串比對會把 A 函數之案記為 B 站之測試;須以案名之函數名前綴限定,並對「無案可歸」之站明列(公開 API 不可達者載證據,可達而無案者補案——本輪即因此補 `calcDepthStartEndByDepth` 之中點深度非數字案).
- **外審派工**:`oc:` 免費額度可能當日已用盡(10.9 秒即回 `Free usage limit reached`),`dispatchAiFallback` 自動遞補 `ocgo:`;約 13.5 分完成 138 次唯讀工具呼叫;務必另附工具呼叫稽核(越界讀取、金鑰類路徑、錯誤呼叫).
- **「模式選項」之各分支之訊息逐一要有案**:`checkDepthStartEnd` 之 `stateConn: 'overlap'` 違規訊息(`invalid rows[k].depthStart: must be >= rows[k-1].depthEnd`)改前改後皆無斷言(既有測試只有「重疊模式不違規」一案),至外審後之定點變異(對 `ckJudge`、`calcLiquefactionExtractErr`、`checkDepthStartEnd` 外審後改動區段)才存活;補 `unit-messages` 之「連續模式」「重疊模式」兩案後重跑被抓.改訊息時,以 `Grep` 該站之模式選項全部取值,逐值確認有案.
- **mutcheck 之 `--rerun` 遇原始碼已變動者**:前次之變異於現行 `src` 不存在即記為 `gone` 而不重跑(本輪 4 筆,皆為外審後修改之 `ckJudge` 區段);以 `--at <檔:行區間>` 對該區段另跑一輪補回(本輪 run3,64 個)。不要以 `--rerun` 之 `gone` 為已處置.
- **不可達之防禦分支與通用化之副作用**:`ckJudge` 為「key2、value2、比較運算子」寫成通用形,實際呼叫之 `key2` 皆為 `''`、`value2` 皆為字面 `0`／`100`、運算子只有 `<` 與 `>`,通用化之分支(`nm2`、`kpInv` 之 `<=`／`>=`、`get` 之預設)於變異下全存活(11 筆);以 `evEquiv.mjs` 之 E7、E8 掃描全部呼叫為等價證據,並由 `unit-messages` 之「`ckJudge` 呼叫之第 4、5 引數為字面界限值」案(其正則亦釘住運算子只能是 `<`、`>`)釘住前提(日後呼叫改變即該案轉紅,提醒補通用分支之案).

## 9. 液化分析之輸入判定與 opt 讀取(2026-12-12,排程第 1070 項 b 輪批 3)

- **「輸入／計算所得」之分類先查公開入口**:`calcLiquefaction.mLiques` 為公開物件,各方法之解構參數在直接呼叫時為輸入,經 `calc` 時卻是前處理寫入之值(多為有限數、應力則可能為 `calcVerticalStress` 之計算所得).依「公開即輸入」全改為有效數字判定後,經 `calc` 之有效輸入結果不變(對拍),唯一例外是計算所得之應力溢位為 `Infinity`(單位重約 `1e306` 以上):舊版夾成最大有限數照算,新版判非數字.分類時對每個「計算所得」站反問「有沒有公開入口能直接把值送到這裡」,並以極端之有限輸入(`1e308`)探一次計算所得是否會溢位成非有限數.
- **大量機械替換**:以寫成檔之腳本限定行號範圍與鍵名清單(只換輸入鍵,`FS`、`v`、`qt` 等計算所得不碰),先以乾跑印各鍵之替換數,替換後 `git diff --stat` 與字元級差異核對空白;換行為 CRLF 之檔逐行保留原換行.先換「判定」(`isnum`→`isFinNum`)再換「其後之轉值」(`cdbl`→`Number`),後者只在前者已換之鍵上做(`isnum` 守門後之 `cdbl` 不可改 `Number`,見 R-NUM-JUDGE-01 規則 8).
- **熱路徑之等價替身**:`isFinNum(v)`(number 直接 `Number.isFinite`,其餘交 `isenum`)以約 47 個值(含 `-0`、`new Number`、前後空白、`'0x10'`、`'1e-400'`)與 `isenum` 逐值比對;對拍與效能量測皆以 `git archive HEAD src` 之舊樹為基準.
- **凍結期望遇「只刪一行 console」**:不重產凍結 json,於比對前以映射(`rmE5`)去除該行;雜湊改記去除後之值,註解寫明推導,並以舊 `src` 重算得舊雜湊、以映射去行數(200 行去 100 行)證明映射只去掉該行.
- **測試前提要用「該鍵之訊息不存在」而非「安全係數為有限數」**:`cptShibata1988`、`vsAndrus`、`vsNCEER` 於有效輸入之安全係數本就非有限數(既有),以 `err` 不含 `<鍵>[` 為前提才適用全部方法;`vibrationType`、`coe_a`、`D50` 等有預設或非必要之鍵,非數字時記 `err` 但安全係數照算,文件不可寫成「安全係數為 `''`」.
- **方案之期望字面須實跑確認**:`calcLiquefactionSpt` 之 `PGA` 檢查訊息之方法名為「所選方法中最後一個需要 `PGA` 者」,方案以單一方法推得 `sptHBF2017`,測試夾具選兩方法時實為 `sptNJRA2017`.
- **測試鎖為全機共用**:他套件之長測試持鎖時,本套件之 `quiet-run --lock` 會排隊十餘分鐘;連跑之量測(如三次 `liqDuel`)排在一個背景指令內,等候期間做不碰 `src` 與 `test/tools` 之文件工作(只改註解者不影響已載入之行程).等鎖期間 `tmp/quiet-run/` 不會出現該次之 log(取得鎖後才建),要判斷是等鎖或在跑,查行程表有無被包之子行程.
- **就地變異期間不讀 `src`**:mutcheck 就地植入變異,執行期間讀 `src` 會讀到變異體(曾讀到 `if (r===null){ ; }` 而誤判);讀碼改讀外審之審查副本或 mutcheck 輸出夾之 `orig/`,結束後以位元組比對確認 `src` 已還原.外審副本以「變異起跑前之快照」另建於 `tmp`,並於其內 `git init`,使審查者之 git 類查詢不回到本庫.
- **改動行上之既有門檻會被抽中**:只把 `isnum` 改 `isFinNum` 之行(`Number(PI) > 7`、`Number(D50) < 2`)其既有之 `>`→`>=`、常數 ±1 變異存活;補「恰等於門檻(數字、十進位字串、前後空白)」與「門檻兩側」之案即殺,不判等價.同形:`Number(sv)` 等純轉換之 `arg-undef` 變異,於「直接呼叫方法、十進位字串輸入」下才可觀察(經 `calc` 時值已為數字).
- **等價之證據以離線變異複本對拍**:等價候選不在 `src` 上就地重試,改由腳本複製 `src` 至 `tmp` 並只改該行(找不到原片段即失敗),以 `test/tools/liqGen.mjs` 之 `calc` 產生器(SPT、CPT 各 500 組)與 `liqSer.runOne` 之序列化逐字比對;同批放入已知可觀察之變異(如排序鍵之 `return undefined`)作正向對照,須有差異才採信「0 差異」.被既有缺陷遮蔽者(如 `vsAndrus` 之安全係數恆為 `''`,`Mw` 之變異不可觀察)另以格點直接呼叫並記其遮蔽原因.
- **探測極端輸入先加逾時**:`calc` 之某層 `rd` 與 `rsat` 同為 `1e308` 時新舊版皆不終止(既有懸置);探測極端之有限輸入一律以子行程加逾時(`timeout 30`)逐案分段執行,並以舊版同案確認懸置屬既有.

## 10. 液化評估第 1 階段修正(不改公式之缺陷,2026-12-15,排程第 1094 項 ge1094b)

- **多項修正並行時,對拍須逐項歸因**:每項修正各建「基準樹＋僅該項改動」之單項鏡像(鏡像只增量覆蓋該項涉及之檔,其餘與基準逐位相同,以 `cmp` 核對),`liqDuel` 對各鏡像與全部修法各跑一次並輸出 `diffSeeds`(差異之種子清單);全部修法之差異種子減去各單項差異種子之聯集即「無法歸因」,須為 0.實測各項差異不相交時(D 之 `calcSpt` 193、E 之 107,合計 300 即全部之差異)歸因最乾淨;單項有差異而全部修法無差異者(`masked`)亦須列出,代表交互作用抵銷.**單項鏡像要隨 `src` 更新**:改了某項之原始碼後,該項鏡像之檔須重新複製,否則歸因比的是舊碼.
- **產生器空間未觸及某項修正時,以單元案涵蓋並在報告寫明**:C(VS 輸出欄)、D2(MPa 字串)、F(`relaPorous`)於 500 組合成輸入中差異為 0,對拍不能證明它們沒有迴歸以外之改變,各以 `unit-liqIntegration` 之先紅後綠案證其行為,凍結值與對拍之「0 差異」只證不波及既有路徑.
- **凍結期望遇「部分列之值改變」之例外**:不重產凍結 json,也不用「去掉某行」之映射(改變之是陣列內部分列之鍵值);改以剖析序列化輸出(`liqSerParse.mjs`)後逐案做結構核對(`liqFrozenE6.mjs`):①該層之上逐鍵同凍結值;②該層與其下只有應力、`err`、各方法輸出欄可不同,且應力為 `''`、FS 為 `''` 或同凍結值(不使用應力之非液化判定之 FS 如 10、3 不變);③`err` 含原因與向下傳遞訊息;並要求拋錯、console、輸入是否被修改同凍結值.三道保險:例外表逐案列「首個無法計算之層」(呼叫端可由輸入核對,不由現行輸出導出);現行輸出之 sha256 釘住結構核對未涵蓋之值(彙總列之數值);表內之案必須「確實與凍結值不同」(例外不得虛設);不在表內之案仍須逐字相同,故表缺案即紅.初版之不變式曾因不合實況而失敗(該層僅設計水位失敗時常時之應力仍為數值;`FS` 於不使用應力之判定下為 3 而非 10),**先對全部差異案實跑核對不變式、再把不變式寫進測試**.
- **裁示之字面讀法優先於自擬之折衷**:裁示 D 為「首個無法計算之層與其下各層皆 `''`」,初版以各水位之計算結果決定該層(僅設計水位失敗時常時之 `sv`、`svpUsual` 保留數值)而與字面不同,實跑凍結案時才現形(`svpDesign` 為數值而其下為 `''`);改為該層一律 `''`.
- **改變一個基礎函數之錯誤列,連帶改變使用該函數之舊夾具**:`calcLiquefactionSpt` 之回歸夾具 `rowsIn1` 第 0 列缺 `rd`(跨地下水位之層),舊版該層應力為 `''` 而其下各層因後備式 `if (sv_bottom === 0 && ds > 0) sv_bottom = ds * rT` 以缺該層重量之累計值照算,得出數值並凍結為 `resOut1.json`;修後該層起整欄 FS 為 `''`.不重產期望了事:改測試於副本補缺值以保留數值回歸、期望檔重產後以**獨立重算**(逐層自算應力與 FS)核對誤差,另以一案固定「未補值之原夾具」之新行為.修改前先 Grep 各夾具是否含缺值之層,比等到該測試轉紅才發現省一輪.
- **以 `isnum` 把關者不等於有限數**:wsemi `isnum(Infinity)`、`isnum('Infinity')`、`isnum('0x10')`、`isnum('1e400')` 皆為 true,`isenum` 皆為 false(2026-12-15 實測);盤點「某呼叫端是否可能得到錯誤列」時,不能只看其前有無 `isnum` 檢查,要看資料是否經 `ro.num` 等有限數把關(`calcCptUnitWeight` 之 `rsatIni` 經 `ro.num(use: 'positive')`,非有限取預設,故無錯誤列;以案釘住).
- **呼叫端盤點看「`''` 被當 0」之形狀**:`Math.min('', '')`、`'' * 1000`、`'' / 1000` 皆為 0,`null * 1000` 亦 0;`calcCpt` 之 `r.sv *= 1000`(kPa)對 `null` 變 0 為既有狀況(已記於〈已知缺口〉),`calcVerticalStress` 之 MPa 換算則改為只對數字.盤點指令見 R-LIQ-INTEG-01.
- **不終止之測法**:對可能懸置之呼叫(`relaPorous` 之退化輸入、`1e308`)一律經 `probeHangSafe.mjs` 於子行程加逾時;迴圈次數上限之案,以鏡像複本把 4 道 `isNumber(_x)` 防護改為 `if (true) {`(還原修前之不收斂條件)驗上限確實截斷、不拋錯、`err` 記 `反算未收斂，已停止`.
- **README 之敘述須以實跑輸出逐字核對**:本輪草稿有 3 處與實況不符(退化輸入之結果並非全為 `null`、`rsat`、`GS` 保留;`err` 無 `loop:` 前綴;舊版字串應力是「不換算亦不檢查」而非「通過檢查」),皆由實跑呼叫之輸出對照才發現;JSDoc 範例之輸出列亦以實跑結果貼入,並以測試把範例本身實跑一次.
- **派獨立審查者與就地變異並行時,須指向快照而非 `src`**:`mutcheck` 就地植入變異,審查者若讀工作樹之 `src`(或 `import ./src`)會讀到變異體(曾見換算式被改成 `* 1001`);審查者自行以 `mutcheck/orig/` 之備份與 HEAD 疊出快照副本(sha256 與 journal 相符)才免於誤判.下次直接在任務書給快照路徑並禁止 import 工作樹之 `src`,或把審查排在變異之前.
- **審查者對文件之核對值得做**:本輪獨立審查者未找到計算缺陷,但找到 5 處文件與行為不符或漏載(字串應力於 kPa 亦檢查上下限、`NaN`／`Infinity` 應力不再拋錯、`relaPorous` 之「有效數字」實為既有 `isNumber`、E 之「僅給其一」與裁示字面有出入、其下各層自身亦無法計算時之 `err` 形狀),皆由實跑重現;裁示之字面有「或」「否則」之分支時,實作與測試須逐項對照字面,不以「取值後相等」之等價改寫代替(等價改寫會在預設值與給定值相同之邊界與字面分歧).
- **就地編輯後之核對**:`Edit` 對 CRLF 檔之單行或多行錨點可用;改完以 `git diff --stat` 與字元級差異(`--word-diff-regex`)核對空白,錨點與新字串皆以非空白字元結尾.
- **變異存活之處置順序**:先補案、在**未動 `src`** 時以 `--rerun <前輪輸出夾> --ids …` 重跑(行號與欄位才對得上),補案後才動 `src`(本輪先補案重跑 9/9 被抓,再改裁示 E 之字面讀法,改後對新增行另以 `--at <檔:行區間>` 跑第 2 輪).`mutcheck` 對「刪除物件屬性」類之欄位偏移可能與片段起點不同,依其結果還原變異樹時以該行內唯一出現之片段定位.
- **「次數上限」類常數之釘法**:迴圈上限(`maxPass`、初值、`>=`)之變異,僅以「有終止並記 `err`」之案抓不到(上限 9、10、11 皆終止);須在測試內以副本植入計數器(只改 `b = core()` 之呼叫,與上限之字面無關)讀出實際執行之輪數,斷言恰為上限.另:閉包狀態物件之初值若必在使用前被覆寫(如 `wlGiven`),其初值之變異屬等價,以對拍(單項鏡像)＋非等價對照證明,不為它補案.
- **等價判定須附鑑別力之證明**:差分隨機輸入判等價時,另植一個非等價之對照變異(本輪 `k >= kBroken` 改 `k > kBroken`,3000 組中 856 組有差異),確認所用輸入真能觀察到該區段;只有 0 差異而無對照,不算證據.

## 11. 液化公式依文獻定義(Vs 兩法、Shibata 法、PL／H1PL,2026-12-15,排程第 1094 項 ge1094c)

- **lodash `max` 只收一個陣列**:`max(a, b)` 回 `undefined`(第二引數被忽略,數字非陣列),不是兩數取大;`max(qc1cr, 0.1)` 因此使 `cptShibata1988` 之 `qc1cr`、`CSR`、`FS` 於有效輸入亦為 `''`,`vsAndrus`、`vsNCEER` 之 `CRR75`、`CRR`、`FS` 亦然.修法是依定義寫出式子,不是補 `max`.以原始碼詞法掃描(`test/tools/srcScanLodashMultiArg.mjs`,acorn 取自自有套件之相依)守住「`max`、`min`、`sum`、`mean` 不得多引數呼叫」;`import max` 本身不能刪(`src` 內另有 3 處單一陣列之合法用法),故留 import 加守門測試.
- **舊行為之敘述須先以 HEAD 實跑**:JSDoc、README 與帳本草稿曾寫「舊版 FS 恆為 3」「夾成 0.1」,以 HEAD 實跑 `probeOldShibata` 後才知舊版為 `''`(`max` 回 `undefined`);凡寫「舊版如何」之處,一律以 `git archive HEAD` 之舊樹實跑一次再下筆,並同步改 JSDoc、README、帳本背景與〈下游影響〉.
- **文獻公式之獨立參考解**:`test/tools/liqRefLit.mjs` 不 import `src`,逐式照文獻重寫(`Vs1 = Cvs·Vs`、`Cvs = min((100/σ'v)^0.25, 1.4)`、Andrus 與 NCEER 之 `CRR7.5`、`V*` 與 MSF、Shibata 之 `t`、`qc1`、`(qc1)cr`);文獻表(Shibata & Teparaksa 之 29 筆實測)為手抄,故另以證據檔程式化核對每筆之值(抄錯即紅),再以表中判定與公式之符合筆數(28／29,一筆不符屬文獻自身)作為公式之外部驗證;表中 L-2 之 σ0 印刷值與同表之他欄不一致,於測試註記而不修正.
- **單位換算之容差須量**:Shibata 式之 `qc1` 以 kgf/cm² 計,套件採 g = 9.81(98.1 kPa／kgf/cm²),較 98.0665 偏 0.034%;參考解以 98.0665 計並以相對容差 1e-3 比對,不為此改套件之常數.`qc1`(kgf/cm²)與 `qc1cr` 欄(kPa)之單位並存為依裁示保留之既有形狀,於 JSDoc、README 寫明.
- **單項鏡像以「函數區塊拼接」建**:三項修法(Sh、Vs、Pl)同在 `calcLiquefaction.mjs`,不能以整檔複本分項;以腳本把基準檔與現行檔之函數區塊(自函數起點到下一個錨點)拼接成「基準＋僅該項」之鏡像檔,其餘 `src` 與基準逐位相同(`cmp` 核對).歸因要三道:①單項鏡像 vs 基準＝該項之影響;②現行 vs 單項鏡像(分解)＝其餘兩項之影響,**在該項自己之模組須 0 差異**(如 `calcCpt` 對 Sh);③植入變異(改基準複本之一處)工具須判為不同、基準對基準須 0 差異.
- **`quiet-run --timeout` 單位為秒**:曾以毫秒思維給值,結果被當成 1 秒逾時而離開碼 124,看似「測試逾時」;一律依預估耗時給秒數(對拍 3000、全套 3300).
- **eslint `no-template-curly-in-string`**:測試夾具之字串內含 `${...}` 字樣(如掃描器之正例原始碼)會被此規則報錯;改以跳脫之樣板字面值 `` `\${max(a, b)}` `` 寫入夾具,語意相同而不報.
- **PL／H1PL 對「無法評估之層」之處置須逐方法一致**:`liqPL` 之無法評估旗標(中點深度 ≤20 m 且 FS 非數字,恰 20 m 亦算)使該層起 `-PL`、`-H1PL` 為 `''`,各列 `err` 記固定句型;`calcLiquefactionSptForCriticalPga` 讀末列之 `-PL`、`-H1PL` 非數字時狀態為「錯誤」,不再把 `''` 當 0 而得「未有液化潛勢」.20 m 以下之 `''` FS 於自然輸入不可達(`> 20 m` 之層 FS 一律為 10),測該格須以包裝函數餵入.
- **變異測試(`mutcheck`)之操作**:①它於原地改寫 `src`,執行期間不得讀 `src`、跑測試或改測試(會讀到變異版);要看原碼讀其 `orig/` 快照,要補測試待跑完;②重跑存活者用 `--rerun <輸出夾> --status survived --test-files <測試檔…>`(只跑存活者,補案後 96 個存活 7 分鐘跑完,首次全量 30 分鐘);③以 `base: HEAD` 取改動行,本輪基準為未提交之工作樹,故範圍含前一輪之改動行(484 行)——只多不漏;④`--lock` 之 CPU／記憶體閘門遇他人之長任務會先等候數分鐘,屬常態,不要誤判為卡住.
- **存活變異之等價判定常見四形**(皆以可重跑腳本證,附對照組):字面同值(`1e20` 與 `100000000000000000000` 為同一個 double)、分段式於斷點連續(`<=`↔`<` 不改值)、假值等價之引數(`false`↔`undefined`、`null`↔`undefined`,先以原始碼掃描證該引數只經 `if (x)`／`isestr` 讀取)、不可達分支(入口已拒或數值範圍保證;如 `rrd = 1-0.015·depth ≥ 0.7`).對照組之呼叫須與測試檔同一寫法(欄位、opt 齊全),否則「無效值皆拋錯」可能來自對照本身之錯誤而非被測欄位(本輪初稿之對照拋錯 7/7,對照亦失敗,補全欄位後才成立);「`depthStart=-1`」為合法數字,不屬無效值.`isnum(Infinity)` 為真、`isnum(NaN)` 為假,而 lodash `isNumber(NaN)` 為真,三者勿混.
- **邊界等號案須構造恰等之輸入**:`Vs1` 恰等 V\*(令 `svpUsual=100` 使 `Cvs=1`、`Vs1=Vs`)、`qc1/C2` 恰 250(反算 `qc`)、`t` 恰 0.06 皆不會被隨機或格點輸入碰到;`<`↔`<=` 之變異於這些斷點存活,補等號案即殺.
- **外審之意見先以基準實測分流**:逐條判是否「本輪引入」或「HEAD 既有」,前者改碼補測、後者列〈九〉不改;同形之遺漏(如 `qc1cr` 在非液化列亦應輸出、`liqPL` 之中點深度非有限)於同類站點全掃.
- **編輯規則帳本後核對刪除行**:插入條目時曾吃掉下一條之標題(`## R-INTERP1-DUPX-01`),`git diff` 只見少 1 行而不顯眼;改完以 `git diff -U0 -- sgud/rule/rulebook.md | grep -E '^-[^-]'` 核對刪除行僅為預期者.

## 12. `vsHBF` 依李柏毅(2011)論文改正(2026-12-15,排程第 1232 項 vh1232)

改正之內容與裁示見規則帳本 R-LIQ-LIT-01 規則 4,現況見 `state.md`;此處只記作法與教訓。

- **論文自身矛盾之讀法以附錄案例比較,不憑直覺擇一**:Vs1 之指數(式與圖 2-18 之形互相矛盾)、Kv 於 FC=10 之連續性、MSF 之底數方向,逐項列出各讀法,以論文附錄 74 案(47 筆液化、27 筆非液化)比較判對數(0.25 次方 33／23、平方根 39／23),載入 JSDoc 與 README;原法 2005 年文獻未取得,指數因此是「待定案」而非「已確認」,文件須如實寫出。
- **公式一改,既有整合測試之前提會斷**:`unit-liqIntegration` 之 `rowsVsLow()` 等夾具以舊式(FS 與 Vs 無關)為前提挑列,新式下 FS 隨 Vs 變動,須重選;改公式前先 Grep 測試目錄內以該法輸出為前提之夾具與標題(含「VS 只讀 svpDesign」類之敘述,外審即指出一處)。
- **舊式含單位錯**:舊 `vsHBF` 把 kPa 直接代入 `√svpDesign`(該式之應力單位為 kgf/cm²),修時先查各量之單位;新式經 `cvru`(98.1 kPa=1 kgf/cm²)換算,`svpUsual` 為 Vs1 之應力、`svpDesign` 仍只用於 CSR。
- **恰等於門檻之輸入須構造,且浮點算出之值未必恰等**:(Vs100)cs=135 取 `Vs=141、svpUsual=12.71376`(σ'v=(3/5)⁴ kgf/cm²,數學上 Vs1=235),三種 Vs1 寫法皆算得 134.99999999999997,無寫法可免;故測試不斷言「恰等時之 CRR 呈現」,改斷言略小、恰、略大三點之 FS 皆為 3(性質斷言),並於 JSDoc／README 載明此浮點邊界。
- **參考解須用與實作不同之算法形式**:原參考解與實作同為「先取倒數再開 0.25 次方」,兩者於 `svpUsual` 小於約 5.46e-307 時同樣溢位為 Infinity 而一起判不液化;改為冪次分別作用再相除(`kgf**0.25 / svpUsual**0.25`),實作改為 `(svpUsual*cvru)**(-0.25)`。極小應力案須用次正規數(`svpUsual=1e-310`)搭極小 `Vs`(1e-80)才現形;乘積下溢為 0(約 2.4e-322 以下)者視同 `svpUsual=0`,屬已知限制。
- **`-0` 與零值保護**:`Vs=-0`、`'-0'`、`' -0 '` 經數值化後仍為 -0;以 `Vs !== 0` 保護(`-0 === 0` 為真)才使 `-0 * Infinity` 之 NaN 不發生,改寫為 `!Object.is(Vs, 0)` 會使 `svpUsual=0` 搭 `Vs=-0` 算出 NaN 而落到 CRR=0、FS=0;這組變異於補 `-0` 案前 1360 案全綠,補後被殺。
- **測試標題內之手算數字以腳本印出後填入**:外審指出 MSF 倒置案標題之 0.781 與 Kv 案之 0.0908 皆為手算錯誤(正確為 0.5648、約 0.0990)。標題與斷言之數字由同一支腳本印出再貼入。
- **歸因工具先確認共用核心之歸因不外溢**:`vsCore` 為三法共用,`liqDuel` 之 `vsDirect`、`calcVs` 差異須逐組歸因到 `vsHBF`;另以直接比對(20000 組)確認 `vsAndrus`、`vsNCEER` 之輸出逐欄 `Object.is` 同改前,才可說「只動了 `vsHBF`」。
- **mutcheck 存活者之等價證據**:初值類變異(`let Vs1 = 0` 之初值只經分支讀取)以「鏡像＋全格逐欄 `Object.is` 比對」證 0 差異(208000 格,含 `Vs` 為 0 類 80000 格),並以非等價對照(初值 235)證差分格有鑑別力;`mutcheck --custom` 之每個變異可記 `expect`(預期存活或被殺),存活清單之處置欄寫「等價」並附可重跑之腳本名。註解字面之變異(判對數)不補案,以 Grep 核對各處數字一致。
- **外審(codex)進行中之判活**:`stdout.log` 只在結束時寫出,進行中以探針檔之修改時間與 CPU 判定仍在跑,不以 log 無新行判為卡死;給審查者之複本須含 `node_modules`(否則測試無法於複本內跑),且不得向上解析到原專案。

## 13. 回復原設計之計算邏輯(2026-12-16,排程第 1276 項 geo1216)

- **期望值取自業主認可之發布版,不取自改後之 `src`**:`unit-liqOwnerFrozen` 以 1.2.78 之 `dist` 對仿實務合成鑽孔計算;合成資料要含常見缺值(缺 `rd`、缺 `rsat`、缺 `N60`、回填、岩石、空白分類),只用對抗輸入看不出「整欄留空」之退化。
- **比對前之還原映射須釘住適用筆數**:以映射抵銷保留項(錯誤層 `err`、`MPa` 之 `''`)會一併抵銷該保留項之退化(`''` 變回 0 時映射無事可做而仍相同);各案還原筆數逐案固定、未列之案須 0。
- **凍結值取位數後不要兩邊一起四捨五入**:兩邊都取 10 位會把容許差放寬;凍結值取 12 位、現行值不取位,非有限數與 `undefined` 加記號,免得與字串或 `null` 混同。
- **回復舊行為時,既有夾具之缺值補丁要一併撤**:`rowsIn1` 第 0 列缺 `rd` 之補值是為遮掩前版行為而加,回復後原夾具即可直接比對舊期望檔。
