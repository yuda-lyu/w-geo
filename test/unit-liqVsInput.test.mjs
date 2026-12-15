import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import { kvHbf, crr75Hbf } from './tools/liqRefLit.mjs'


//規則 R-LIQ-LIT-01(sgud/rule/rulebook.md)之補案: Vs 三法(vsHBF、vsAndrus、vsNCEER; 共用 vsCore)各輸入欄位之檢查
//期望值為各欄位之檢查規則本身(無效值之處置與固定訊息句型 `<欄位>[<值>]非數字`、`<欄位>[<值>]<0`), 非取自被測之src輸出
//處置: 「重大錯誤」(depth、svpUsual、svpDesign、sv、PGA、Mw)立即結束; 「延遲錯誤」(Vs、FC)累積後於檢查完畢才結束; 二者FS皆為''
//waterLevelDesign 無效時強制預設為 0 並記 err(不中斷計算)
//vsHBF 自第 1232 項起與另兩法同須 svpUsual(Vs1 以常時有效應力正規化), 輸入檢查與訊息相同, 且不再記固定提示

const VS = calcLiquefaction.mLiques.VS
const METHODS = ['vsHBF', 'vsAndrus', 'vsNCEER']

//基準輸入(Vs單位m/s, 應力kPa), 全部有效且為液化層(FS為數值)
const vsRow = (o = {}) => ({ waterLevelDesign: 1, depth: 4.6, Vs: 150, FC: 10, svpUsual: 100, svpDesign: 100, sv: 160, PGA: 0.2, Mw: 7.5, ...o })
const call = (m, row) => VS[m](row)

//各法有效輸入時 err 皆為空
const okErr = () => ''

//訊息中之值: 空值與NaN不顯示[](其餘如Infinity顯示)
const shown = (v) => ((v === null || v === undefined || v === '' || Number.isNaN(v)) ? '' : `[${String(v)}]`)


describe(`unit-liqVsInput: 基準輸入有效`, function() {

    for (let m of METHODS) {
        it(`${m}: 基準輸入之 FS 為數值(大於0)、err 為空`, function() {
            let r = call(m, vsRow())
            assert.strictEqual(typeof r.FS, 'number')
            assert.ok(r.FS > 0, `FS[${r.FS}]`)
            assert.strictEqual(r.err, okErr(m))
        })
    }

})


describe(`unit-liqVsInput: 重大錯誤(立即結束): 非數字與負值之固定訊息, FS 為''`, function() {

    //[欄位, 負值, 使用該欄位之方法]
    let majors = [
        ['depth', -1, METHODS],
        ['svpUsual', -1, METHODS], //三法皆以 svpUsual 正規化 Vs1(vsHBF 自第 1232 項起)
        ['svpDesign', -1, METHODS],
        ['sv', -1, METHODS],
        ['PGA', -0.5, METHODS],
        ['Mw', -1, METHODS],
    ]
    for (let [key, neg, ms] of majors) {
        for (let m of ms) {

            it(`${m}: ${key}為非數字'x': err 為 '${key}[x]非數字', FS、CRR、CSR 為空字串`, function() {
                let r = call(m, vsRow({ [key]: 'x' }))
                assert.strictEqual(r.err, `${key}[x]非數字`)
                assert.strictEqual(r.FS, '')
                assert.strictEqual(r.CRR, '')
                assert.strictEqual(r.CSR, '')
            })

            it(`${m}: ${key}為負值${neg}: err 為 '${key}[${neg}]<0', FS 為空字串`, function() {
                let r = call(m, vsRow({ [key]: neg }))
                assert.strictEqual(r.err, `${key}[${neg}]<0`)
                assert.strictEqual(r.FS, '')
            })

            it(`${m}: ${key}為空值或無法轉為有限數(null、空字串、undefined、NaN、Infinity): FS 為空字串, err 為 '${key}非數字'(值顯示規則同 brk)`, function() {
                for (let bad of [null, '', undefined, NaN, Infinity]) {
                    let r = call(m, vsRow({ [key]: bad }))
                    assert.strictEqual(r.err, `${key}${shown(bad)}非數字`, String(bad))
                    assert.strictEqual(r.FS, '', String(bad))
                }
            })

        }
    }

    it(`vsHBF 讀 svpUsual: svpUsual 改變(98.1 → 50)則 Vs1 改變而輸出之 CRR 改變(Vs=150 時 Vs1>100); 無效值(非數字、負值、空值)則 FS 為空字串, err 為固定訊息`, function() {
        let a = call('vsHBF', vsRow({ svpUsual: 98.1 }))
        let b = call('vsHBF', vsRow({ svpUsual: 50 }))
        assert.notStrictEqual(a.CRR, b.CRR)
        for (let [bad, msg] of [['x', 'svpUsual[x]非數字'], [-5, 'svpUsual[-5]<0'], [null, 'svpUsual非數字'], [undefined, 'svpUsual非數字']]) {
            let r = call('vsHBF', vsRow({ svpUsual: bad }))
            assert.strictEqual(r.err, msg, String(bad))
            assert.strictEqual(r.FS, '', String(bad))
        }
    })

    for (let m of METHODS) {
        it(`${m}: 邊界 0 不為錯誤(depth、svpUsual、sv、PGA、Mw 為 0 時 err 無 '<0' 或非數字訊息)`, function() {
            for (let key of ['depth', 'svpUsual', 'sv', 'PGA', 'Mw']) {
                let r = call(m, vsRow({ [key]: 0 }))
                assert.ok(!/<0|非數字/.test(r.err), `${key}=0: err[${r.err}]`)
            }
        })

        it(`${m}: 略小於 0 之負值(-1e-9)為錯誤`, function() {
            for (let key of ['depth', 'svpUsual', 'svpDesign', 'sv', 'PGA', 'Mw']) {
                let r = call(m, vsRow({ [key]: -1e-9 }))
                assert.strictEqual(r.err, `${key}[-1e-9]<0`, key)
                assert.strictEqual(r.FS, '', key)
            }
        })
    }

})


describe(`unit-liqVsInput: 延遲錯誤(Vs、FC): 累積訊息至檢查完畢才結束, 其後之重大錯誤仍先結束`, function() {

    for (let m of METHODS) {
        for (let key of ['Vs', 'FC']) {

            it(`${m}: ${key}為非數字'x'、負值-1: err 為對應固定訊息, FS 為空字串; 為 0(邊界)不為錯誤`, function() {
                let r = call(m, vsRow({ [key]: 'x' }))
                assert.strictEqual(r.err, `${key}[x]非數字`)
                assert.strictEqual(r.FS, '')
                let r2 = call(m, vsRow({ [key]: -1 }))
                assert.strictEqual(r2.err, `${key}[-1]<0`)
                assert.strictEqual(r2.FS, '')
                let r3 = call(m, vsRow({ [key]: -1e-9 }))
                assert.strictEqual(r3.err, `${key}[-1e-9]<0`)
                let r0 = call(m, vsRow({ [key]: 0 }))
                assert.ok(!/<0|非數字/.test(r0.err), `${key}=0: err[${r0.err}]`)
                for (let bad of [null, '', undefined]) {
                    assert.strictEqual(call(m, vsRow({ [key]: bad })).err, `${key}非數字`, String(bad))
                }
            })

        }

        it(`${m}: Vs 與 FC 皆為延遲錯誤: 訊息依檢查順序(Vs、FC)以'; '串接; 其後之重大錯誤出現則含先前累積之延遲錯誤`, function() {
            let r = call(m, vsRow({ Vs: 'a', FC: 'b' }))
            assert.strictEqual(r.err, 'Vs[a]非數字; FC[b]非數字')
            assert.strictEqual(r.FS, '')
            let r2 = call(m, vsRow({ Vs: -1, FC: -2 }))
            assert.strictEqual(r2.err, 'Vs[-1]<0; FC[-2]<0')
            let r3 = call(m, vsRow({ Vs: 'a', sv: 'y' }))
            assert.strictEqual(r3.err, 'Vs[a]非數字; sv[y]非數字')
            assert.strictEqual(r3.FS, '')
        })

        it(`${m}: 非液化(depth>20、地下水位以上)時清除錯誤: 延遲錯誤不輸出, FS 為非液化之值`, function() {
            let r = call(m, vsRow({ depth: 21, Vs: 'a', FC: 'b' }))
            assert.strictEqual(r.err, '')
            assert.strictEqual(r.FS, 10)
            let r2 = call(m, vsRow({ depth: 0.5, waterLevelDesign: 2, Vs: 'a' }))
            assert.strictEqual(r2.err, '')
            assert.strictEqual(r2.FS, 10)
        })
    }

})


describe(`unit-liqVsInput: waterLevelDesign 無效時強制預設為 0(m) 並記 err(不中斷計算)`, function() {

    for (let m of METHODS) {
        it(`${m}: waterLevelDesign 非數字、負值、空值: 同 waterLevelDesign=0 之輸出, 另記對應訊息`, function() {
            let ref = call(m, vsRow({ waterLevelDesign: 0 }))
            let cases = [
                ['x', 'waterLevelDesign[x]非數字，強制預設為0(m)'],
                [-2, 'waterLevelDesign[-2]<0，強制預設為0(m)'],
                [null, 'waterLevelDesign非數字，強制預設為0(m)'],
                [undefined, 'waterLevelDesign非數字，強制預設為0(m)'],
            ]
            for (let [v, msg] of cases) {
                let r = call(m, vsRow({ waterLevelDesign: v }))
                assert.strictEqual(r.FS, ref.FS, String(v))
                assert.strictEqual(r.err, msg, String(v))
            }
            assert.strictEqual(ref.err, okErr(m))
        })
    }

})


describe(`unit-liqVsInput: 數字字串與數字之輸出逐位相同(轉為數字)`, function() {

    for (let m of METHODS) {
        it(`${m}: 各欄位為數字字串(含空白)之輸出同數字`, function() {
            let num = vsRow()
            let a = call(m, num)
            let str = {}
            for (let [k, v] of Object.entries(num)) {
                str[k] = ` ${v} `
            }
            assert.deepStrictEqual(call(m, str), a)
            for (let k of Object.keys(num)) {
                let o = vsRow()
                o[k] = String(o[k])
                assert.deepStrictEqual(call(m, o), a, k)
            }
        })
    }

})


describe(`unit-liqVsInput: Vs1>=V* 之非液化判定與 svpDesign 之邊界(svpDesign 為不大於 1 之正數仍為非液化, 為 0 才依既有慣例 FS 取 0)`, function() {

    for (let m of ['vsAndrus', 'vsNCEER']) {
        it(`${m}: Vs=400(Vs1>=V*)之 svpDesign=0.5、1、2: FS=3, CRR、CSR 為'-'; svpDesign=0: FS=0, CSR=1e20`, function() {
            for (let svpDesign of [0.5, 1, 2]) {
                let r = call(m, vsRow({ Vs: 400, svpDesign }))
                assert.strictEqual(r.FS, 3, `svpDesign=${svpDesign}`)
                assert.strictEqual(r.CRR, '-')
                assert.strictEqual(r.CSR, '-')
                assert.ok(/^Vs1\[[^\]]+\]>=(V\*|Vs1c)\[[^\]]+\]$/.test(r.stateFS), r.stateFS)
            }
            let r0 = call(m, vsRow({ Vs: 400, svpDesign: 0 }))
            assert.strictEqual(r0.FS, 0)
            assert.strictEqual(r0.CRR, '-')
            assert.strictEqual(r0.CSR, 1e20)
        })
    }

})


describe(`unit-liqVsInput: Vs1 恰等於 V*(或 Vs1c)之邊界(svpUsual=100 使 Cvs 恰為 1、Vs1 恰為 Vs)`, function() {

    //Vs1>=V*判為非液化: CRR75 於 Vs1=V* 之式無定義(分母 V*-Vs1 為 0), 須為空字串而非 Infinity(isnum(Infinity)為真, 故不得取到式值)
    for (let [m, Vstar, nameVstar] of [['vsAndrus', 215, 'V*'], ['vsNCEER', 220, 'Vs1c']]) {
        it(`${m}: FC=0、Vs=${Vstar}(Vs1 恰為 ${nameVstar}): 非液化(FS=3, CRR、CSR 為'-', stateFS 記 Vs1>=${nameVstar}), CRR75 為空字串`, function() {
            let r = call(m, vsRow({ Vs: Vstar, FC: 0, svpUsual: 100 }))
            assert.strictEqual(r.FS, 3)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.CSR, '-')
            assert.strictEqual(r.CRR75, '')
            assert.strictEqual(r.stateFS, `Vs1[${Vstar}]>=${nameVstar}[${Vstar}]`)
            assert.strictEqual(r.err, '')
        })

        it(`${m}: FC=0、Vs=${Vstar - 1}(Vs1 略小於 ${nameVstar}): 為液化層(CRR75 為有限數, FS 為數值)`, function() {
            let r = call(m, vsRow({ Vs: Vstar - 1, FC: 0, svpUsual: 100 }))
            assert.strictEqual(typeof r.CRR75, 'number')
            assert.ok(Number.isFinite(r.CRR75) && r.CRR75 > 0, `CRR75[${r.CRR75}]`)
            assert.strictEqual(typeof r.FS, 'number')
        })
    }

})


describe(`unit-liqVsInput: vsHBF 分段邊界(σ'v=1 kgf/cm2 即 svpUsual=98.1 使 Vs1=Vs; 公式: CRR75=0.09〔Vs1<=100〕或 0.09+0.00022*Vs100cs/(1-Vs100cs/135), Vs100cs=Kv*(Vs1-100), Vs100cs>=135 不液化, Kv 於 FC<=10 為 1、否則 0.00029*FC^2-0.00355*FC+1.0065; MSF=(Mw/7.5)^-2.56)`, function() {

    //svpUsual=98.1(σ'v=1)、svpDesign=100; [Vs1, FC]; Mw=7.5 時 MSF=1
    let cases = [
        [99.5, 10], //Vs1 略小於 100: 0.09
        [100, 10], //Vs1 恰為 100: 0.09
        [100.5, 10], //Vs1 略大於 100: 式值略大於 0.09
        [120, 10], //FC<=10: Kv=1
        [120, 10.5], //FC 略大於 10: Kv=0.00029*FC^2-0.00355*FC+1.0065(非 1)
        [120, 12],
        [200, 10], //(Vs100)cs=100
        [234.5, 10], //(Vs100)cs=134.5(舊版封頂值)
        [234.9, 10], //(Vs100)cs=134.9(舊版封頂處, 新版不封頂)
        [180, 40], //Kv=1.3285
        [216, 30], //Kv=1.161, (Vs100)cs=134.676<135: 液化層
        [217, 30], //(Vs100)cs=135.837>=135: 不液化
        [215, 40], //Kv=1.3285, (Vs100)cs=152.8>=135: 不液化
        [235, 10], //(Vs100)cs=135 恰為門檻: 不液化
        [250, 10], //不液化
    ]
    for (let [Vs1, FC] of cases) {
        it(`vsHBF: Vs1=${Vs1}、FC=${FC}: CRR75 與 CRR(Mw=7.5 時 MSF=1)同公式值, 或 (Vs100)cs>=135 時為不液化`, function() {
            let r = call('vsHBF', vsRow({ Vs: Vs1, FC, svpUsual: 98.1, svpDesign: 100 }))
            let V = kvHbf(FC) * (Vs1 - 100)
            if (V >= 135) {
                assert.strictEqual(r.FS, 3, `V[${V}]`)
                assert.strictEqual(r.CRR, '-')
                assert.strictEqual(r.CSR, '-')
                assert.strictEqual(r.CRR75, '')
                assert.ok(/^Vs100cs\[[^\]]+\]>=135$/.test(r.stateFS), r.stateFS)
                assert.ok(Math.abs(Number(/\[([^\]]+)\]/.exec(r.stateFS)[1]) / V - 1) < 1e-12, `${r.stateFS} 應為 ${V}`)
            }
            else {
                let exp = crr75Hbf(V, Vs1)
                assert.ok(Math.abs(r.CRR75 / exp - 1) < 1e-12, `CRR75[${r.CRR75}] 應為 ${exp}`)
                assert.ok(Math.abs(r.CRR / exp - 1) < 1e-12, `CRR[${r.CRR}] 應為 ${exp}`)
                assert.strictEqual(r.stateFS === '' || /^FS\[[^\]]+\]>3，強制改為3$/.test(r.stateFS), true, r.stateFS)
            }
        })
    }

    it(`vsHBF: Vs1 於 100 以下(Vs 變動)時 FS 與 Vs 無關; Vs1 大於 100 時 FS 隨 Vs 增大, 至 (Vs100)cs=135 後取 3`, function() {
        let f = (Vs) => call('vsHBF', vsRow({ Vs, svpUsual: 98.1, svpDesign: 100 })).FS
        assert.strictEqual(f(60), f(100))
        assert.strictEqual(f(90), f(100))
        assert.ok(f(105) > f(100))
        assert.ok(f(150) > f(105))
        assert.ok(f(200) > f(150))
        assert.strictEqual(f(235), 3)
        assert.strictEqual(f(1000), 3)
    })

})


describe(`unit-liqVsInput: vsHBF 不再記固定提示「公式來源未確認」(第 1232 項已依來源文獻修正; 三法有效輸入之 err 皆為空)`, function() {

    it(`vsHBF: 有效輸入、不液化(Vs=1000)、depth>20、地下水位以上之 err 為空; 延遲錯誤、重大錯誤之 err 不含該提示`, function() {
        const NOTICE = '公式來源未確認'
        assert.strictEqual(call('vsHBF', vsRow()).err, '')
        assert.strictEqual(call('vsHBF', vsRow({ Vs: 1000 })).err, '')
        assert.strictEqual(call('vsHBF', vsRow({ depth: 25 })).err, '')
        assert.strictEqual(call('vsHBF', vsRow({ depth: 1, waterLevelDesign: 3 })).err, '')
        assert.ok(!call('vsHBF', vsRow({ Vs: 'x' })).err.includes(NOTICE))
        assert.ok(!call('vsHBF', vsRow({ sv: 'x' })).err.includes(NOTICE))
        assert.ok(!call('vsHBF', vsRow({ svpUsual: 'x' })).err.includes(NOTICE))
    })

})
