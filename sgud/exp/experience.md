# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

較早之章節於 2026-12-30 抽出至下列各檔(只搬移,標題與內容不變),需要時以項次或代號 Grep:

| 檔 | 內容 |
|---|---|
| `experience_input.md` | §6「給了 opt 卻不生效」之修正與測試、§7 數值判定改為有效數字、§7 opt 讀取改 `getOptReader`(兩節同號)、§8 throw 訊息固定句型與 `cdbl`→`Number`、§9 液化分析之輸入判定與 opt 讀取 |
| `experience_liq.md` | §5 液化分析加速而輸出逐字不變、§10 液化評估第 1 階段修正、§11 液化公式依文獻定義、§12 `vsHBF` 依論文改正、§13 回復原設計之計算邏輯、§14 提示彙總、臨界 PGA 上限與應力單位 |

分冊依主題:新增前先以 Grep 查各分冊之最大條號(目前為 §15,在本檔),條號續用、寫入所屬分冊,不屬任一分冊者寫入本檔.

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

## 15. 分層、補值與逐列計算之修正(2027-01-01)

- **逐點改回舊寫法之前先確認基準全綠**:新測試檔內有一案在現行碼上就是紅的,使每一點都「有失敗」而看似全數轉紅;扣除後有 3 點其實沒被測到.腳本第一項固定跑「不改」,非全綠即中止;判讀看失敗之案名,不只看失敗數.
- **判「等價」之隨機資料須含被取代後之值本身**:`calcDepthStartEndByGroup` 之相鄰深度檢測改回後,其後所呼叫之 `calcDepthStartEndByDepth` 仍會拋錯,以 2 萬組資料對拍 0 差異而判為等價;實則讀不到欄位時得 0,資料未含深度 0 者分不出來——深度 0 重複又另有他處重複時,舊寫法之訊息少列一處.加入 0 後即見差異,已補案.
- **對拍須看有效案數,不只看「差異 0」**:某一項 2 萬案全數拋錯(取錯匯出),差異亦為 0;每一項同時印拋錯數,全數拋錯者不算證據.
- **稀疏陣列之測試值要避開解構預設**:門檻清單之空位取出為 `undefined`,`mergeThinLayers` 之 `cfg` 解構又把它換成預設 0.02,故層厚 0.01m 之案於新舊寫法都會合併;層厚改 0.03m 才分得出來.
- **不與數字比較就判斷不了缺值**:`null < 1.31`、`'' < 1.31` 皆為真,`NaN` 與 `undefined` 為假;以門檻分類前須先判有效數字.同理,「深度取不到就用 0」於負次方得 `Infinity`、於正次方得 0,後者看似正常值,較難發現.
- **迴圈改寫時,先跑一次再進 `while` 者要接續首輪結果**:`let r = proc(rows); while (r.merge) { r = proc(rows); rows = r.rows }` 於首輪後對原列再算一次;數值結果不變,只有使用端之回呼次數與累計欄(來源指標)看得出來,故測試要計次並驗累計欄.
- **一般資料不會拋錯之 `catch`** 以暫時改寫 `Number.isFinite`(遇哨兵值即拋,`finally` 還原)注入故障,不為測試改 `src`.
- **以解析掛鉤載入單檔鏡像**:鏡像檔之相對匯入會以鏡像夾為起點而找不到檔,掛鉤須把 `context.parentURL` 換回原位置再解析.
