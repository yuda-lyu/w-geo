import assert from 'assert/strict'
import calcEstmVerticalStress from '../src/calcEstmVerticalStress.mjs'
import calcCptUnitWeight from '../src/calcCptUnitWeight.mjs'
import { stress, calcCpt, calcCptCore } from '../src/calcCpt.mjs'
import { intrpDefPp, intrpDefSvSvp } from '../src/intrpDefParam.mjs'


//垂直應力之補足與單位(規格: sgud/rule/rulebook.md R-LIQ-OWNER-01〈已裁示之例外〉之「calcEstmVerticalStress只給一個應力」「CPT之kPa」「intrpDefSvSvp之MPa」)
//  A calcEstmVerticalStress只給sv或只給svp: 保留所給者, 另一者以靜水壓補足, 水位取常時與設計之較淺者
//  B calcCpt、calcCptCore、calcCptUnitWeight、stress之sv、svp、u0單位皆為unitSvSvp, 非數字者維持null
//  C intrpDefSvSvp之MPa: sv、svp、svdry皆除以1000
//期望值皆由本檔之算式計算, 不呼叫套件函數; 常數為套件採用之值
let RW = 9.81 //水單位重(kN/m3)
let RSAT = 21.26597315 //預設飽和單位重(kN/m3)
let RD = 18.03986577 //預設乾單位重(kN/m3)


//silent, 執行期間不印console
let silent = (fn) => {
    let ol = console.log
    let ow = console.warn
    console.log = () => {}
    console.warn = () => {}
    try {
        return fn()
    }
    finally {
        console.log = ol
        console.warn = ow
    }
}

//near, 相對誤差1e-12內
let near = (a, b, tag) => {
    assert.equal(typeof a, 'number', tag)
    assert.ok(Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b)), `${tag}: ${a} !== ${b}`)
}

//notNum, 非有效數字
let notNum = [undefined, null, '', 'abc', NaN, Infinity, 'Infinity', true, {}]


describe(`unit-stressUnit: A calcEstmVerticalStress只給一個應力`, function() {

    //三列, 只第2列(深度3m)給一個應力
    let run = (dt, opt) => {
        let rows = [
            { depth: 1, rd: 17.5, rsat: 18.5 },
            { depth: 3, rd: 18, rsat: 19, ...dt },
            { depth: 6, rd: 17, rsat: 20 },
        ]
        return silent(() => calcEstmVerticalStress(rows, opt))
    }

    //cs, [說明, 常時水位, 設計水位, 深度3m之靜水壓]
    let cs = [
        ['水位未給(取0)', undefined, undefined, 3 * RW],
        ['設計較淺', 2.5, 1, 2 * RW],
        ['設計較深', 0.5, 2, 2.5 * RW],
        ['兩水位皆低於該層', 8, 9, 0],
        ['一水位低於該層', 8, 2, 1 * RW],
        ['水位恰為該層深度', 3, 3, 0],
        ['常時水位於地表以上', -2, 1, 5 * RW],
        ['設計水位於地表以上', 1, -0.5, 3.5 * RW],
    ]
    for (let [tag, waterLevelUsual, waterLevelDesign, u] of cs) {
        let opt = { waterLevelUsual, waterLevelDesign }

        it(`只給sv, ${tag}: 保留sv, svp = max(sv - u, 0)`, function() {
            for (let sv of [60, 40, 10]) {
                let r = run({ sv }, opt)[1]
                assert.equal(r.sv, sv)
                if (sv > u) {
                    near(r.svp, sv - u, `svp(${sv})`)
                }
                else {
                    assert.equal(r.svp, 0) //sv小於靜水壓
                }
            }
        })

        it(`只給svp, ${tag}: 保留svp, sv = svp + u`, function() {
            for (let svp of [35, 0]) {
                let r = run({ svp }, opt)[1]
                assert.equal(r.svp, svp)
                near(r.sv + 1, svp + u + 1, `sv(${svp})`)
            }
        })

    }

    it(`另一應力為任何非有效數字皆屬只給一個, 所給之十進位字串轉為數字`, function() {
        for (let bad of notNum) {
            let a = run({ sv: 60, svp: bad })[1]
            assert.equal(a.sv, 60, String(bad))
            near(a.svp, 60 - 3 * RW, String(bad))
            let b = run({ sv: bad, svp: 30 })[1]
            assert.equal(b.svp, 30, String(bad))
            near(b.sv, 30 + 3 * RW, String(bad))
        }
        assert.equal(run({ sv: ' 60 ' })[1].sv, 60)
        assert.equal(run({ svp: '30' })[1].svp, 30)
    })

    it(`乾、飽和單位重與其他列之結果與未給應力時相同`, function() {
        let ref = run({})
        for (let dt of [{ sv: 60 }, { svp: 30 }]) {
            let r = run(dt)
            assert.deepEqual([r[0], r[2]], [ref[0], ref[2]])
            assert.deepEqual([r[1].rd, r[1].rsat], [ref[1].rd, ref[1].rsat])
        }
    })

    it(`各層皆無單位重時亦以靜水壓補足`, function() {
        let r = silent(() => calcEstmVerticalStress([{ depth: 4, sv: 70 }, { depth: 5, svp: 40 }], { waterLevelUsual: 2, waterLevelDesign: 1 }))
        assert.equal(r[0].sv, 70)
        near(r[0].svp, 70 - 3 * RW, 'svp')
        assert.equal(r[1].svp, 40)
        near(r[1].sv, 40 + 4 * RW, 'sv')
    })

    it(`自訂keyDepth之深度亦採用`, function() {
        let r = silent(() => calcEstmVerticalStress([{ dc: 4, sv: 70 }], { keyDepth: 'dc' }))
        near(r[0].svp, 70 - 4 * RW, 'svp')
    })

    it(`深度非有效數字時不補足`, function() {
        let r = silent(() => calcEstmVerticalStress([{ depth: '', sv: 70 }]))
        assert.deepEqual([r[0].sv, r[0].svp], [70, undefined])
    })

    //兩者皆未給者之推估值由calcEstmVerticalStress.test.mjs釘住
    it(`兩者皆給者照用, 不受水位影響`, function() {
        for (let opt of [{}, { waterLevelUsual: 2, waterLevelDesign: -1 }]) {
            let r = run({ sv: 999, svp: 888 }, opt)[1]
            assert.deepEqual([r.sv, r.svp], [999, 888])
        }
    })

})


describe(`unit-stressUnit: B CPT之sv、svp、u0單位`, function() {

    //refCpt, 由MPa之輸入獨立計算之無因次量
    let refCpt = ({ sv, svp, u0, qc, fs, u2, coe_a }) => {
        let qt = qc + u2 * (1 - coe_a)
        let qnet = qt - sv
        let Bq = (u2 - u0) / qnet
        let Qt = qnet / svp
        let Fr = fs / qnet * 100
        let Ic = Math.sqrt((3.47 - Math.log10(Qt)) ** 2 + (Math.log10(Fr) + 1.22) ** 2)
        return { qt, qnet, Bq, Qt, Fr, Ic }
    }

    let base = { depth: 5, qc: 5, fs: 0.05, u2: 0.3, coe_a: 0.75 }
    let keysUnit = ['sv', 'svp', 'u0']

    //rowsCpt, 深度0.5~9.5m
    let rowsCpt = () => Array.from({ length: 19 }, (v, k) => ({
        depth: 0.5 + 0.5 * k,
        qc: 1 + 0.7 * k,
        fs: 0.01 + 0.004 * k,
        u2: 0.02 * k,
        coe_a: 0.8,
    }))

    //ckKpaMpa, kPa之結果: sv、svp、u0為MPa結果之1000倍, 其餘數值相同
    let ckKpaMpa = (rk, rm) => {
        assert.equal(rk.length, rm.length)
        rk.forEach((v, i) => {
            let w = rm[i]
            assert.deepEqual(Object.keys(v), Object.keys(w))
            for (let k of Object.keys(w)) {
                let tag = `第${i}列${k}`
                if (typeof w[k] !== 'number') {
                    assert.deepEqual(v[k], w[k], tag)
                }
                else {
                    let e = keysUnit.includes(k) ? w[k] * 1000 : w[k]
                    assert.ok(typeof v[k] === 'number' && Math.abs(v[k] - e) <= 1e-9 * Math.max(Math.abs(e), 1e-6), `${tag}: ${v[k]} !== ${e}`)
                }
            }
        })
    }

    it(`calcCptCore: kPa之sv、svp、u0換為MPa計算, 輸出為kPa`, function() {
        let m = { sv: 0.1, svp: 0.05, u0: 0.04 }
        let ref = refCpt({ ...base, ...m })
        let rm = calcCptCore({ ...base, ...m }, { unitSvSvp: 'MPa' })
        let rk = calcCptCore({ ...base, sv: 100, svp: 50, u0: 40 }, { unitSvSvp: 'kPa' })
        for (let k of Object.keys(ref)) {
            near(rm[k], ref[k], `MPa ${k}`)
            near(rk[k], ref[k], `kPa ${k}`)
        }
        assert.deepEqual([rm.sv, rm.svp, rm.u0], [0.1, 0.05, 0.04])
        near(rk.sv, 100, 'sv')
        near(rk.svp, 50, 'svp')
        near(rk.u0, 40, 'u0')
        ckKpaMpa([rk], [rm])
    })

    it(`calcCptCore: kPa時sv、svp、u0非有效數字者輸出null, 其餘與MPa相同`, function() {
        for (let k of keysUnit) {
            for (let bad of notNum) {
                let rk = calcCptCore({ ...base, sv: 100, svp: 50, u0: 40, [k]: bad }, { unitSvSvp: 'kPa' })
                let rm = calcCptCore({ ...base, sv: 0.1, svp: 0.05, u0: 0.04, [k]: bad }, { unitSvSvp: 'MPa' })
                assert.equal(rk[k], null, `${k}=${String(bad)}`)
                ckKpaMpa([rk], [rm])
            }
        }
    })

    it(`stress: 預設推估之sv、u0、svp依unitSvSvp, 未給者為MPa`, function() {
        let d = 5
        let of = (opt) => {
            let r = stress([{ depth: d, u2: 0.1 }], opt)[0]
            return [r.sv, r.u0, r.svp]
        }
        let kpa = of({ unitSvSvp: 'kPa' })
        near(kpa[0], d * RSAT, 'sv')
        near(kpa[1], d * RW, 'u0')
        near(kpa[2], d * RSAT - d * RW, 'svp')
        for (let opt of [{}, { unitSvSvp: undefined }, { unitSvSvp: null }, { unitSvSvp: 'MPa' }]) {
            let mpa = of(opt)
            near(mpa[0], d * RSAT / 1000, 'sv')
            near(mpa[1], d * RW / 1000, 'u0')
            near(mpa[2], (d * RSAT - d * RW) / 1000, 'svp')
        }
    })

    it(`stress: unitSvSvp給了而無效即拋錯`, function() {
        for (let v of ['xx', '', 1, 'kpa']) {
            assert.throws(() => stress([{ depth: 5, u2: 0.1 }], { unitSvSvp: v }), { message: `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'` })
        }
    })

    it(`calcCpt: 以預設推估計算, kPa與MPa之Ic、Bq與分類相同, Ic與獨立算式相符`, function() {
        let rk = calcCpt(rowsCpt(), { unitSvSvp: 'kPa' })
        let rm = calcCpt(rowsCpt(), { unitSvSvp: 'MPa' })
        ckKpaMpa(rk, rm)
        let n = 0
        rowsCpt().forEach((v, i) => {
            let sv = v.depth * RSAT / 1000
            let u0 = v.depth * RW / 1000
            let ref = refCpt({ ...v, sv, u0, svp: sv - u0 })
            near(rk[i].Ic, ref.Ic, `第${i}列Ic`)
            near(rk[i].Qt, ref.Qt, `第${i}列Qt`)
            assert.ok(Math.abs(rk[i].Bq - ref.Bq) < 1e-12, `第${i}列Bq`)
            near(rk[i].sv, v.depth * RSAT, `第${i}列sv`)
            near(rk[i].u0, v.depth * RW, `第${i}列u0`)
            n += Number.isInteger(rk[i].iRobBqQt) ? 1 : 0
        })
        assert.ok(n > 0) //前提: 有分類結果
    })

    it(`calcCpt: 自訂intrpSv、intrpU0回傳之單位即unitSvSvp`, function() {
        let optOf = (unitSvSvp) => {
            let f = unitSvSvp === 'kPa' ? 1 : 1000
            return {
                unitSvSvp,
                intrpSv: (depth) => ({ sv: depth * 18 / f }),
                intrpU0: (depth) => Math.max(depth - 1, 0) * RW / f,
            }
        }
        let rk = calcCpt(rowsCpt(), optOf('kPa'))
        let rm = calcCpt(rowsCpt(), optOf('MPa'))
        ckKpaMpa(rk, rm)
        near(rk[9].sv, 5 * 18, 'sv')
        near(rk[9].u0, 4 * RW, 'u0')
        near(rk[9].svp, 5 * 18 - 4 * RW, 'svp')
    })

    it(`calcCpt: kPa時深度非有效數字之列, sv、svp、u0為null`, function() {
        let r = silent(() => calcCpt([{ ...base, depth: '' }], { unitSvSvp: 'kPa' }))[0]
        assert.deepEqual([r.sv, r.svp, r.u0, r.Ic, r.Bq], [null, null, null, null, null])
    })

    it(`calcCptUnitWeight: kPa之sv、svp、u0為MPa結果之1000倍, 其餘相同`, function() {
        for (let method of ['Robertson(1986)', 'Lunne(1997) for Robertson stress exponent', 'Robertson and Cabal(2010)', 'Mayne(2014)']) {
            let rk = silent(() => calcCptUnitWeight(rowsCpt(), { unitSvSvp: 'kPa', method }))
            let rm = silent(() => calcCptUnitWeight(rowsCpt(), { unitSvSvp: 'MPa', method }))
            ckKpaMpa(rk, rm)
            near(rm[9].u0, 5 * RW / 1000, 'u0(MPa)')
            near(rk[9].u0, 5 * RW, 'u0(kPa)')
        }
    })

    it(`calcCptUnitWeight: u0算不出者(自訂keyDepth而無depth欄)於kPa亦為null`, function() {
        let rows = rowsCpt().map(({ depth, ...v }) => ({ ...v, dc: depth }))
        for (let unitSvSvp of ['kPa', 'MPa']) {
            let r = silent(() => calcCptUnitWeight(rows, { unitSvSvp, keyDepth: 'dc' }))
            assert.deepEqual(r.map((v) => v.u0), rows.map(() => null), unitSvSvp)
            assert.ok(r.every((v) => v.sv > 0), '前提: sv有值')
        }
    })

    it(`calcCptUnitWeight之輸出交calcCpt: 全程kPa與全程MPa之結果相同`, function() {
        let chain = (unitSvSvp) => {
            let rows = calcCptUnitWeight(rowsCpt(), { unitSvSvp })
            return calcCpt(rows, {
                unitSvSvp,
                intrpSv: (depth, k, v) => ({ sv: v.sv }),
                intrpU0: (depth, k, v) => v.u0,
            })
        }
        silent(() => ckKpaMpa(chain('kPa'), chain('MPa')))
    })

    it(`calcCptUnitWeight之輸出交calcCptCore: 全程kPa與全程MPa之結果相同`, function() {
        let chain = (unitSvSvp) => calcCptUnitWeight(rowsCpt(), { unitSvSvp }).map((v) => calcCptCore(v, { unitSvSvp }))
        silent(() => ckKpaMpa(chain('kPa'), chain('MPa')))
    })

})


describe(`unit-stressUnit: C intrpDefSvSvp之單位`, function() {

    it(`MPa: sv、svp、svdry皆為kPa值除以1000`, function() {
        for (let d of [0, 0.5, 10, '7.5']) {
            let x = Number(d)
            let k = intrpDefSvSvp(d, 'kPa')
            near(k.sv, x * RSAT, 'sv(kPa)')
            near(k.svp, x * RSAT - x * RW, 'svp(kPa)')
            near(k.svdry, x * RD, 'svdry(kPa)')
            assert.deepEqual(intrpDefSvSvp(d), k) //未給單位者為kPa
            let m = intrpDefSvSvp(d, 'MPa')
            assert.deepEqual(Object.keys(m), ['sv', 'svp', 'svdry'])
            near(m.sv, x * RSAT / 1000, 'sv(MPa)')
            near(m.svp, (x * RSAT - x * RW) / 1000, 'svp(MPa)')
            near(m.svdry, x * RD / 1000, 'svdry(MPa)')
            near(m.sv - m.svp + 1, intrpDefPp(d, 'MPa') + 1, 'sv - svp為孔隙水壓')
        }
    })

    it(`深度為負時svp以0為下限, 兩單位相同`, function() {
        assert.equal(intrpDefSvSvp(-1, 'kPa').svp, 0)
        assert.equal(intrpDefSvSvp(-1, 'MPa').svp, 0)
    })

})
