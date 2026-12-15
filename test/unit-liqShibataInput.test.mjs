import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'


//規則 R-LIQ-LIT-01(sgud/rule/rulebook.md)之補案: cptShibata1988 各輸入欄位之檢查(非數字、負值、邊界、數字字串、svp複寫)
//期望值為各欄位之檢查規則本身(無效值之處置與固定訊息句型 `<欄位>[<值>]非數字`、`<欄位>[<值>]<0`), 非取自被測之src輸出
//輸入檢查之處置: 「重大錯誤」(depth、svpUsual、svpDesign、sv、PGA、Mw)立即結束並回報; 「延遲錯誤」(qc、fs、u2、D50)累積後於檢查完畢才結束; 二者FS皆為''

const CPT = calcLiquefaction.mLiques.CPT

//共通欄位之偵測於console印出錯誤文字, 不影響回傳; 測試時靜音
const quiet = (fn) => {
    let o = { log: console.log, error: console.error, warn: console.warn }
    console.log = () => {}
    console.error = () => {}
    console.warn = () => {}
    try {
        return fn()
    }
    finally {
        console.log = o.log
        console.error = o.error
        console.warn = o.warn
    }
}

//基準輸入(qc單位MPa, 應力kPa), 全部有效且為液化層(FS為數值)
const shRow = (o = {}) => ({ waterLevelDesign: 0, depth: 5, coe_a: 0.8, qc: 5, fs: 0.05, u2: 0.1, sv: 95, svpUsual: 55.76, svpDesign: 55.76, PGA: 0.3, Mw: 7.5, D50: 0.3, ...o })
const callSh = (row) => quiet(() => CPT.cptShibata1988(row))

//基準之輸出(有效輸入): FS為數值且無err
const base = callSh(shRow())


describe(`unit-liqShibataInput: 基準輸入有效`, function() {

    it(`基準輸入: FS為數值、err為空(其餘各案以此為對照)`, function() {
        assert.strictEqual(typeof base.FS, 'number')
        assert.ok(base.FS > 0 && base.FS < 3, `FS[${base.FS}]`)
        assert.strictEqual(base.err, '')
    })

})


describe(`unit-liqShibataInput: 重大錯誤(立即結束): 非數字與負值之固定訊息, 其值回顯於[]內, FS為''`, function() {

    //[欄位, 非數字之值, 負值, 負值之訊息(沿用既有字面)]
    let majors = [
        ['depth', 'x', -1, 'depth[-1]<0'],
        ['svpUsual', 'x', -1, 'svpUsual[-1]<0'],
        ['svpDesign', 'x', -1, 'svpDesign[-1]<0'],
        ['sv', 'x', -1, 'sv[-1]<0'],
        ['PGA', 'x', -0.5, 'PGA[-0.5]<0'],
        ['Mw', 'x', -1, 'Mw[-1]<0'],
    ]
    for (let [key, bad, neg, negMsg] of majors) {

        it(`${key}為非數字'${bad}': err 為 '${key}[${bad}]非數字', FS 為空字串`, function() {
            let r = callSh(shRow({ [key]: bad }))
            assert.strictEqual(r.err, `${key}[${bad}]非數字`)
            assert.strictEqual(r.FS, '')
            assert.strictEqual(r.CRR, '')
            assert.strictEqual(r.CSR, '')
        })

        it(`${key}為負值${neg}: err 為 '${negMsg}', FS 為空字串`, function() {
            let r = callSh(shRow({ [key]: neg }))
            assert.strictEqual(r.err, negMsg)
            assert.strictEqual(r.FS, '')
        })

        for (let bad2 of [null, '', undefined, NaN, Infinity]) {
            it(`${key}為${String(bad2) === '' ? `空字串` : String(bad2)}(無法轉為有限數): FS 為空字串, err 為 '${key}'開頭之非數字訊息`, function() {
                let r = callSh(shRow({ [key]: bad2 }))
                assert.strictEqual(r.FS, '')
                let shown = (bad2 === null || bad2 === undefined || bad2 === '' || Number.isNaN(bad2)) ? '' : String(bad2) //訊息中之值: 空值與NaN不顯示[](其餘如Infinity顯示)
                assert.strictEqual(r.err, `${key}${shown === '' ? '' : `[${shown}]`}非數字`)
            })
        }

    }

    it(`svpUsual、svpDesign、sv、PGA、Mw 為 0(邊界)不為錯誤: err 無 '<0' 訊息`, function() {
        for (let key of ['svpUsual', 'sv', 'PGA', 'Mw']) {
            let r = callSh(shRow({ [key]: 0 }))
            assert.ok(!/<0/.test(r.err), `${key}=0: err[${r.err}]`)
        }
        let r2 = callSh(shRow({ svpDesign: 0 }))
        assert.ok(!/<0/.test(r2.err), `svpDesign=0: err[${r2.err}]`)
        assert.ok(r2.FS > 0 && r2.FS < 1e-15, `FS[${r2.FS}]`) //既有慣例: svpDesign=0 時 CSR=1e20、FS=CRR/1e20約0
    })

    it(`depth 為 0(邊界)不為錯誤`, function() {
        let r = callSh(shRow({ depth: 0 }))
        assert.ok(!/<0|非數字/.test(r.err), `depth=0: err[${r.err}]`)
    })

})


describe(`unit-liqShibataInput: 延遲錯誤(qc、fs、u2、D50): 累積訊息至檢查完畢才結束, 之後之重大錯誤仍先結束`, function() {

    //[欄位, 負值, 負值是否為錯誤]
    let delays = [
        ['qc', -0.5, true],
        ['fs', -0.5, true],
        ['u2', -50, false], //水壓可為負值, 不檢查
        ['D50', -0.1, true],
    ]
    for (let [key, neg, negErr] of delays) {

        it(`${key}為非數字'x': err 為 '${key}[x]非數字', FS 為空字串`, function() {
            let r = callSh(shRow({ [key]: 'x' }))
            assert.strictEqual(r.err, `${key}[x]非數字`)
            assert.strictEqual(r.FS, '')
        })

        it(`${key}為空值(null、undefined、空字串): err 為 '${key}非數字'(無[]), FS 為空字串`, function() {
            for (let v of [null, undefined, '']) {
                let r = callSh(shRow({ [key]: v }))
                assert.strictEqual(r.err, `${key}非數字`, String(v))
                assert.strictEqual(r.FS, '')
            }
        })

        if (negErr) {
            it(`${key}為負值${neg}: err 為 '${key}[${neg}]<0', FS 為空字串; 為 0(邊界)不為錯誤`, function() {
                let r = callSh(shRow({ [key]: neg }))
                assert.strictEqual(r.err, `${key}[${neg}]<0`)
                assert.strictEqual(r.FS, '')
                let r0 = callSh(shRow({ [key]: 0 }))
                assert.ok(!/<0|非數字/.test(r0.err), `${key}=0: err[${r0.err}]`)
            })

            it(`${key}為略小於 0 之負值(-1e-9): 為錯誤`, function() {
                let r = callSh(shRow({ [key]: -1e-9 }))
                assert.strictEqual(r.err, `${key}[-1e-9]<0`)
                assert.strictEqual(r.FS, '')
            })
        }
        else {
            it(`${key}為負值${neg}: 不為錯誤, 且 FS 仍為數值`, function() {
                let r = callSh(shRow({ [key]: neg }))
                assert.strictEqual(r.err, '')
                assert.strictEqual(typeof r.FS, 'number')
            })
        }

    }

    it(`多欄位皆為延遲錯誤: 訊息依檢查順序(qc、fs、u2、D50)以'; '串接`, function() {
        let r = callSh(shRow({ qc: 'a', fs: 'b', u2: 'c', D50: 'd' }))
        assert.strictEqual(r.err, 'qc[a]非數字; fs[b]非數字; u2[c]非數字; D50[d]非數字')
        assert.strictEqual(r.FS, '')
        let r2 = callSh(shRow({ qc: -1, fs: -2, D50: -3 }))
        assert.strictEqual(r2.err, 'qc[-1]<0; fs[-2]<0; D50[-3]<0')
        assert.strictEqual(r2.FS, '')
    })

    it(`延遲錯誤與其後之重大錯誤並存: 重大錯誤出現後立即結束, 訊息含先前累積之延遲錯誤`, function() {
        let r = callSh(shRow({ fs: 'b', svpUsual: 'x' }))
        assert.strictEqual(r.err, 'fs[b]非數字; svpUsual[x]非數字')
        assert.strictEqual(r.FS, '')
        let r2 = callSh(shRow({ D50: -1, sv: 'y' }))
        assert.strictEqual(r2.err, 'D50[-1]<0; sv[y]非數字')
    })

    it(`非液化(depth>20、地下水位以上)時清除錯誤: 延遲錯誤不輸出, FS 為非液化之值`, function() {
        let r = callSh(shRow({ depth: 21, fs: 'b', qc: 'a' }))
        assert.strictEqual(r.err, '')
        assert.strictEqual(r.FS, 10)
        let r2 = callSh(shRow({ depth: 2, waterLevelDesign: 3, D50: 'd' }))
        assert.strictEqual(r2.err, '')
        assert.strictEqual(r2.FS, 10)
    })

})


describe(`unit-liqShibataInput: 數字字串與數字之輸出逐位相同(轉為數字)`, function() {

    it(`qc、fs、u2、D50、svpUsual、svpDesign、sv、PGA、Mw、depth、waterLevelDesign、coe_a 為數字字串: 輸出同數字(含空白)`, function() {
        let num = shRow()
        let str = {}
        for (let [k, v] of Object.entries(num)) {
            str[k] = ` ${v} `
        }
        let a = callSh(num)
        let b = callSh(str)
        assert.deepStrictEqual(b, a)
    })

    it(`逐欄為數字字串: 輸出同數字(逐欄各一案, 確認每欄皆轉為數字後才運算)`, function() {
        let a = callSh(shRow())
        for (let k of ['qc', 'fs', 'u2', 'D50', 'svpUsual', 'svpDesign', 'sv', 'PGA', 'Mw', 'depth', 'waterLevelDesign', 'coe_a']) {
            let o = shRow()
            o[k] = String(o[k])
            assert.deepStrictEqual(callSh(o), a, k)
        }
    })

})


describe(`unit-liqShibataInput: coe_a、waterLevelDesign 無效時強制預設並記 err(不中斷計算)`, function() {

    it(`coe_a 非數字: err 為 'coe_a[x]非數字，強制預設為0.8', 其餘計算同 coe_a=0.8(FS 同基準)`, function() {
        let r = callSh(shRow({ coe_a: 'x' }))
        assert.strictEqual(r.err, 'coe_a[x]非數字，強制預設為0.8')
        assert.strictEqual(r.FS, base.FS)
        let r2 = callSh(shRow({ coe_a: null }))
        assert.strictEqual(r2.err, 'coe_a非數字，強制預設為0.8')
        assert.strictEqual(r2.FS, base.FS)
    })

    it(`waterLevelDesign 非數字或負值: 強制預設為0(m), err 記該訊息, FS 同 waterLevelDesign=0`, function() {
        let r = callSh(shRow({ waterLevelDesign: 'x' }))
        assert.strictEqual(r.err, 'waterLevelDesign[x]非數字，強制預設為0(m)')
        assert.strictEqual(r.FS, base.FS)
        let r2 = callSh(shRow({ waterLevelDesign: -2 }))
        assert.strictEqual(r2.err, 'waterLevelDesign[-2]<0，強制預設為0(m)')
        assert.strictEqual(r2.FS, base.FS)
        let r3 = callSh(shRow({ waterLevelDesign: undefined }))
        assert.strictEqual(r3.err, 'waterLevelDesign非數字，強制預設為0(m)')
        let r4 = callSh(shRow({ waterLevelDesign: 0 }))
        assert.strictEqual(r4.err, '')
    })

})


describe(`unit-liqShibataInput: 共通輸出欄位(CPT 共通之 u0、qt、qnet、Bq、Qt、Qtn、Rf、Fr、Ic、Icn、n、Cn 與各分類)`, function() {

    //Shibata 之 rc 僅供輸出共通欄位; 其呼叫與不使用迭代法(useCnLeq=false)之 cptOlsen1997 同為 cptCommon(depth, coe_a, qc, fs, u2, sv, svpUsual, false), 故共通欄位二者應逐位相同
    //(HBF 法使用迭代法, Qtn、Icn、n、Cn 不同, 不作比較)
    const own = new Set(['rrd', 'qc1', 'qc1cr', 'CRR75', 'CRR', 'CSR', 'FS', 'stateFS', 'err'])

    it(`輸入之每個影響共通欄位之欄位(depth、coe_a、qc、fs、u2、sv、svpUsual)各改一次: 22 個共通欄位與 cptOlsen1997 逐位相同, 且各欄位之改變確實使共通欄位改變`, function() {
        let ref = callSh(shRow())
        let keys = Object.keys(ref).filter((k) => !own.has(k))
        assert.strictEqual(keys.length, 22, `共通欄位數[${keys.length}]: ${keys.join(',')}`)
        let pick = (r) => keys.map((k) => [k, r[k]])
        let alts = { depth: 8, coe_a: 0.7, qc: 12, fs: 0.2, u2: 0.3, sv: 140, svpUsual: 80 }
        let rows = [shRow()]
        for (let [k, v] of Object.entries(alts)) {
            rows.push(shRow({ [k]: v }))
        }
        let changed = new Set()
        for (let [i, row] of rows.entries()) {
            let a = callSh(row)
            let b = quiet(() => CPT.cptOlsen1997(row))
            assert.deepStrictEqual(pick(a), pick(b), `第${i}列(${i === 0 ? '基準' : Object.keys(alts)[i - 1]}改變)`)
            if (i > 0) {
                //改變該欄位後, 共通欄位須與基準不同(鑑別力: 若該欄位不影響共通欄位則此比較無法偵測其傳遞錯誤)
                if (JSON.stringify(pick(a)) !== JSON.stringify(pick(ref))) {
                    changed.add(Object.keys(alts)[i - 1])
                }
            }
        }
        assert.deepStrictEqual([...changed].sort(), Object.keys(alts).sort(), `各欄位改變後共通欄位須不同: 僅[${[...changed].join(',')}]`)
    })

})


describe(`unit-liqShibataInput: t(=CSR)之上限 1e20 與 svpDesign 邊界`, function() {

    it(`svpDesign 極小之正數(1e-30): t 超過 1e20 時取 1e20(CSR 為 1e20), FS=CRR/1e20 約 0`, function() {
        let r = callSh(shRow({ svpDesign: 1e-30 }))
        assert.strictEqual(r.CSR, 1e20)
        assert.ok(r.FS > 0 && r.FS < 1e-15, `FS[${r.FS}]`)
        assert.strictEqual(r.err, '')
    })

    it(`svpDesign 為 0 且 sv 為 0 或 PGA 為 0(0/0 或 0*Infinity 之情形): 依既有慣例 t=1e20(CSR 為 1e20、FS 約 0), 不為 NaN`, function() {
        for (let o of [{ sv: 0 }, { PGA: 0 }, { Mw: 1 }]) {
            let r = callSh(shRow({ svpDesign: 0, ...o }))
            assert.strictEqual(r.CSR, 1e20, JSON.stringify(o))
            assert.ok(r.FS >= 0 && r.FS < 1e-15, `${JSON.stringify(o)} FS[${r.FS}]`)
        }
    })

    it(`非液化(qc1/C2>=250)且 svpDesign 為不大於 1 之正數(0.5、1): 仍為非液化(FS=3, CRR、CSR 為'-'); svpDesign=0 才依既有慣例 FS 取 0`, function() {
        for (let svpDesign of [0.5, 1, 2]) {
            let r = callSh(shRow({ qc: 25, svpDesign }))
            assert.strictEqual(r.FS, 3, `svpDesign=${svpDesign}`)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.CSR, '-')
            assert.ok(/^qc1\/C2\[[^\]]+\]>=250$/.test(r.stateFS), r.stateFS)
        }
        let r0 = callSh(shRow({ qc: 25, svpDesign: 0 }))
        assert.strictEqual(r0.FS, 0)
        assert.strictEqual(r0.CRR, '-')
    })

    it(`svpDesign 為小於 1 之正數(0.5、0.25): t 依式計算(非 1e20); 為 1 時亦依式(邊界)`, function() {
        for (let svpDesign of [0.5, 0.25, 1]) {
            let r = callSh(shRow({ svpDesign }))
            //t = 0.1*(Mw-1)*PGA*(sv/svpDesign)*(1-0.015*depth)
            let t = 0.1 * (7.5 - 1) * 0.3 * (95 / svpDesign) * (1 - 0.015 * 5)
            assert.ok(Math.abs(r.CSR / t - 1) < 1e-12, `svpDesign=${svpDesign}: CSR[${r.CSR}] 應為 ${t}`)
        }
    })

})


describe(`unit-liqShibataInput: t(=CSR)不大於 0 時 FS 強制為 3, stateFS 只記實際成因(sv=0、PGA=0、Mw<=1; 各成因之邊界)`, function() {

    //[輸入, stateFS 期望(依 sv、PGA、Mw 之順序記載)]
    let cases = [
        [{ sv: 0, Mw: 1.5 }, 'sv[0]=0，FS強制改為3'], //Mw 大於 1: 不記 Mw
        [{ PGA: 0, Mw: 1.5 }, 'PGA[0]=0，FS強制改為3'],
        [{ Mw: 1 }, 'Mw[1]<=1，FS強制改為3'], //Mw 恰為 1: t=0
        [{ Mw: 0.5 }, 'Mw[0.5]<=1，FS強制改為3'], //Mw 小於 1: t<0
        [{ Mw: 1, PGA: 0 }, 'PGA[0]=0，FS強制改為3; Mw[1]<=1，FS強制改為3'],
        [{ Mw: 1, sv: 0, PGA: 0 }, 'sv[0]=0，FS強制改為3; PGA[0]=0，FS強制改為3; Mw[1]<=1，FS強制改為3'],
    ]
    for (let [o, exp] of cases) {
        it(`${JSON.stringify(o)}: FS=3, CSR<=0, stateFS 為 '${exp}'`, function() {
            let r = callSh(shRow(o))
            assert.strictEqual(r.FS, 3)
            assert.ok(r.CSR <= 0, `CSR[${r.CSR}]`)
            assert.strictEqual(r.stateFS, exp)
            assert.strictEqual(typeof r.CRR, 'number')
            assert.strictEqual(r.qc1cr, '-')
        })
    }

    it(`t 大於 0(Mw=1.5、sv、PGA 皆大於 0): 依式計算 FS=min(CRR/CSR, 3), stateFS 不含 sv、PGA、Mw 之成因`, function() {
        let r = callSh(shRow({ Mw: 1.5 }))
        assert.ok(r.CSR > 0, `CSR[${r.CSR}]`)
        assert.ok(!/sv\[|PGA\[|Mw\[/.test(r.stateFS), r.stateFS)
        assert.strictEqual(r.FS, Math.min(r.CRR / r.CSR, 3))
    })

})


describe(`unit-liqShibataInput: svp 有給時複寫 svpUsual 與 svpDesign(無效之 svpUsual、svpDesign 不再檢查)`, function() {

    it(`svp 有效而 svpUsual、svpDesign 為無效值: 輸出同 svpUsual=svpDesign=svp, 無 err`, function() {
        let ref = callSh(shRow({ svpUsual: 70, svpDesign: 70 }))
        for (let bad of ['x', null, -5, undefined]) {
            let r = callSh(shRow({ svp: 70, svpUsual: bad, svpDesign: bad }))
            assert.deepStrictEqual(r, ref, String(bad))
            assert.strictEqual(r.err, '')
        }
    })

    it(`svp 為數字字串: 同數字`, function() {
        let ref = callSh(shRow({ svp: 70 }))
        assert.deepStrictEqual(callSh(shRow({ svp: ' 70 ' })), ref)
    })

    it(`svp 為無效值(非數字、null、空字串、NaN): 不複寫, 沿用 svpUsual、svpDesign`, function() {
        for (let bad of ['x', null, '', NaN, Infinity, undefined]) {
            let r = callSh(shRow({ svp: bad }))
            assert.deepStrictEqual(r, base, String(bad))
        }
    })

    it(`svp 與 svpUsual、svpDesign 皆有效而不同: 以 svp 為準(svpUsual、svpDesign 之值不影響輸出)`, function() {
        let a = callSh(shRow({ svp: 60, svpUsual: 30, svpDesign: 90 }))
        let b = callSh(shRow({ svp: 60, svpUsual: 90, svpDesign: 30 }))
        let c = callSh(shRow({ svpUsual: 60, svpDesign: 60 }))
        assert.deepStrictEqual(a, c)
        assert.deepStrictEqual(b, c)
    })

    it(`svp 為 0: 複寫為 0(svpDesign=0 之既有慣例: FS 約 0), 且不為 '<0' 錯誤`, function() {
        let r = callSh(shRow({ svp: 0 }))
        assert.ok(r.FS > 0 && r.FS < 1e-15, `FS[${r.FS}]`)
        assert.ok(!/<0|非數字/.test(r.err), r.err)
    })

    it(`svp 為負值: 複寫後之 svpUsual 檢查為負值錯誤('svpUsual[-3]<0'), FS 為空字串`, function() {
        let r = callSh(shRow({ svp: -3 }))
        assert.strictEqual(r.err, 'svpUsual[-3]<0')
        assert.strictEqual(r.FS, '')
    })

})
