import assert from 'assert'
import fs from 'fs'
import { isDeepStrictEqual } from 'util'
import isenum from 'wsemi/src/isenum.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import * as num from '../src/lib/_num.mjs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import calcLiquefactionSptAddPropsBasic from '../src/calcLiquefactionSptAddPropsBasic.mjs'
import calcVerticalStress from '../src/calcVerticalStress.mjs'


//液化分析之輸入判定(帳本R-NUM-JUDGE-01之批3; R-LIQ-CLONE-01規則5; 規格N1、N2、K3、K4; 主控裁示A甲、E甲、G乙、B乙)
//規格句:
//  N1: 資料欄(逐列)之數值以有效數字判定(同wsemi isenum), '0x10'、'Infinity'、'1e400'與±Infinity皆非數字, 該列以err記錄「<鍵>[<值>]非數字」, 其餘列照常
//  N2: 取自輸入之值判定後只用轉換值(K4)
//  K3: 選配opt給了而無效即取預設(opt.debug時警告); E甲: 條件必給之opt.PGA、opt.Mw給了而無效即拋錯(訊息字面沿用現有)
//  A甲: 計算所得之值不重新判定(本檔不測計算值)
//  V20: 拋錯前不以console回顯輸入
//修前(HEAD之src)應紅之案: 以'0x10'、'Infinity'、'1e400'、Infinity為輸入者; 正向對照(十進位字串、前後空白、科學記號、NP標記)新舊皆綠

let NOT_NUM = ['0x10', 'Infinity', '1e400', Infinity]
let lab = (v) => {
    try {
        return typeof v === 'string' ? `'${v}'` : String(v)
    }
    catch (e) {
        return '(unlabeled)'
    }
}

//capture, 收集console.log/console.warn之輸出(VS方法本身有既有之console.log, 收集以免干擾報告)
let capture = (fn) => {
    let logs = []
    let ol = console.log
    let ow = console.warn
    console.log = (...args) => {
        logs.push(['log', args.map((a) => String(a)).join(' ')])
    }
    console.warn = (...args) => {
        logs.push(['warn', args.map((a) => String(a)).join(' ')])
    }
    let r
    let err = null
    try {
        r = fn()
    }
    catch (e) {
        err = e
    }
    finally {
        console.log = ol
        console.warn = ow
    }
    return { r, err, logs }
}

describe(`unit-liqNumJudge: isFinNum/toFinNum 與 wsemi isenum/cdbl 等價(R-LIQ-CLONE-01規則5: 熱路徑原生寫法須與isenum等價)`, function() {

    let vs = [
        0, -0, 1, -1, 1.5, -2.25, 1e308, -1e308, Number.MAX_VALUE, Number.MIN_VALUE, NaN, Infinity, -Infinity,
        '0', '-0', '5', ' 5 ', '\t7\n', '1e1', '-1.5e-3', '.5', '5.', '+3', '0x10', '0b1', '0o7', 'Infinity', '-Infinity', '1e400', '-1e400', '1e-400',
        '', ' ', 'abc', '5a', 'NP', '1,000', '１２',
        null, undefined, true, false, [], [5], {}, { a: 1 }, () => 1,
    ]

    for (let v of vs) {
        it(`isFinNum(${lab(v)}) === isenum(${lab(v)}), toFinNum 同 isenum ? cdbl : null`, function() {
            assert.ok(typeof num.isFinNum === 'function', 'isFinNum須為_num.mjs之具名匯出')
            let a = num.isFinNum(v)
            let b = isenum(v)
            assert.strictEqual(a, b)
            let t = num.toFinNum(v)
            let e = b ? cdbl(v) : null
            assert.ok(Object.is(t, e), `toFinNum(${lab(v)})須與cdbl同值(含-0)`)
        })
    }

    it(`isFinNum(new Number(5)) 與 isenum 同`, function() {
        // eslint-disable-next-line no-new-wrappers
        let v = new Number(5)
        assert.strictEqual(num.isFinNum(v), isenum(v))
    })

})


//各液化方法之輸入參數(mLiques為calcLiquefaction之公開匯出, 方法可直接呼叫; 經calc時之前處理見下一describe)
//base: 方法可完整算出FS之有效輸入; keys: 該方法以「<鍵>[<值>]非數字」記錄之輸入參數; defKeys: 非數字即取預設而不記err之參數; ovKeys: 有效才覆寫他參數之參數
let baseSpt = () => ({ depth: 4, waterLevelDesign: 1, soilClassification: 'SM', N60: 12, FC: 20, PI: 5, D50: 0.2, D10: 0.05, sv: 76, svpUsual: 46.57, svpDesign: 46.57, PGA: 0.3, Mw: 7, vibrationType: 1, a: 0.45, n: 14, Cr: 0.57, Cs: 85 })
let baseNjra = () => ({ ...baseSpt(), FC: 40 }) //FC>35才檢核PI
let baseCpt = () => ({ depth: 3.025, waterLevelDesign: 1, coe_a: 0.8, qc: 5, fs: 0.05, u2: 0.1, sv: 60, svpUsual: 40, svpDesign: 42, PGA: 0.3, Mw: 7, D50: 0.2, tou_s: 30, su: 40 })
let baseCptClay = () => ({ ...baseCpt(), qc: 0.5, fs: 0.04 }) //Ic>=2.7才檢核tou_s、su
let baseVs = () => ({ depth: 4, waterLevelDesign: 1, Vs: 150, FC: 20, sv: 76, svpUsual: 46.57, svpDesign: 46.57, PGA: 0.3, Mw: 7 })

let kSptCommon = ['depth', 'waterLevelDesign', 'N60', 'FC', 'svpUsual', 'svpDesign', 'sv', 'PGA', 'Mw']
let kCptCommon = ['depth', 'waterLevelDesign', 'coe_a', 'qc', 'fs', 'u2', 'svpUsual', 'svpDesign', 'sv', 'PGA', 'Mw']
let kVs = ['depth', 'waterLevelDesign', 'Vs', 'FC', 'svpUsual', 'svpDesign', 'sv', 'PGA', 'Mw'] //三法皆以svpUsual正規化Vs1(vsAndrus、vsNCEER自ge1094c, vsHBF自第1232項), 須為有效數字

let methodCases = [
    { kind: 'SPT', m: 'sptSeed', base: baseSpt, keys: kSptCommon },
    { kind: 'SPT', m: 'sptHBF2012', base: baseSpt, keys: [...kSptCommon, 'PI'] },
    { kind: 'SPT', m: 'sptHBF2017', base: baseSpt, keys: [...kSptCommon, 'PI'] },
    { kind: 'SPT', m: 'sptNCEER', base: baseSpt, keys: kSptCommon },
    { kind: 'SPT', m: 'sptJRA1996', base: baseNjra, keys: ['depth', 'waterLevelDesign', 'N60', 'FC', 'PI', 'D50', 'D10', 'vibrationType', 'svpUsual', 'svpDesign', 'sv', 'PGA'] },
    { kind: 'SPT', m: 'sptJRA2017', base: baseNjra, keys: ['depth', 'waterLevelDesign', 'N60', 'FC', 'PI', 'D50', 'D10', 'vibrationType', 'svpUsual', 'svpDesign', 'sv', 'PGA'] },
    { kind: 'SPT', m: 'sptTY', base: baseSpt, keys: kSptCommon, defKeys: ['a', 'n', 'Cr', 'Cs'] },
    { kind: 'CPT', m: 'cptHBF2012', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptHBF2017', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptHBF2021', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptNCEER1997', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptRobertson2009', base: baseCptClay, keys: [...kCptCommon, 'tou_s', 'su'], ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptJuang2002', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptKuAndJuang2012', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptOlsen1997', base: baseCpt, keys: kCptCommon, ovKeys: ['svp'] },
    { kind: 'CPT', m: 'cptShibata1988', base: baseCpt, keys: [...kCptCommon, 'D50'], ovKeys: ['svp'] },
    { kind: 'VS', m: 'vsHBF', base: baseVs, keys: kVs },
    { kind: 'VS', m: 'vsAndrus', base: baseVs, keys: kVs },
    { kind: 'VS', m: 'vsNCEER', base: baseVs, keys: kVs },
]

let callMethod = (kind, m, row) => {
    let fn = calcLiquefaction.mLiques[kind][m]
    let c = capture(() => fn(row))
    if (c.err) {
        throw c.err
    }
    return c.r
}

describe(`unit-liqNumJudge: 各液化方法之輸入參數以有效數字判定(N1; 方法經 calcLiquefaction.mLiques 直接呼叫)`, function() {

    //前提: 各方法之base之err不含任何受測鍵之訊息(「<鍵>[」), 否則下列「err含<鍵>[<值>]」之案無鑑別力
    //註: 本前提只檢查err不含受測鍵之訊息, 不要求FS為數值
    for (let mc of methodCases) {
        it(`${mc.m}: base 有效輸入之 err 不含受測鍵之訊息(前提)`, function() {
            let r = callMethod(mc.kind, mc.m, mc.base())
            for (let k of [...mc.keys, ...(mc.defKeys || []), ...(mc.ovKeys || [])]) {
                assert.ok(String(r.err).indexOf(`${k}[`) < 0, `${mc.m} base之err不得含${k}[`)
            }
        })
    }

    for (let mc of methodCases) {
        for (let k of mc.keys) {
            for (let v of NOT_NUM) {
                //N1: 參數k給非有效數字, 該列err記「k[v]非數字」(鍵與值皆入訊息, 同既有逐列訊息之句型)
                it(`${mc.m}: ${k}=${lab(v)} 判為非數字(err 含 ${k}[${String(v)}]非數字)`, function() {
                    let row = mc.base()
                    row[k] = v
                    let r = callMethod(mc.kind, mc.m, row)
                    assert.ok(String(r.err).indexOf(`${k}[${String(v)}]非數字`) >= 0, `${mc.m}之err須含${k}[${String(v)}]非數字`)
                })
            }
        }
    }

    for (let mc of methodCases) {
        for (let k of (mc.defKeys || [])) {
            for (let v of NOT_NUM) {
                //N1+既有預設: sptTY之a、n、Cr、Cs非數字即取預設(同未給), 不得以16、MAX_VALUE參與計算
                it(`${mc.m}: ${k}=${lab(v)} 視同未給而取預設(結果同刪除該鍵)`, function() {
                    let row0 = mc.base()
                    delete row0[k]
                    let r0 = callMethod(mc.kind, mc.m, row0)
                    let row16 = mc.base()
                    row16[k] = 16
                    let r16 = callMethod(mc.kind, mc.m, row16)
                    assert.ok(!isDeepStrictEqual(r0, r16), `前提: ${k}=16與預設之結果須不同, 否則無鑑別力`)
                    let row = mc.base()
                    row[k] = v
                    let r = callMethod(mc.kind, mc.m, row)
                    assert.ok(isDeepStrictEqual(r, r0), `${mc.m}之${k}=${lab(v)}須取預設`)
                })
            }
        }
        for (let k of (mc.ovKeys || [])) {
            for (let v of NOT_NUM) {
                //N1: CPT之svp有效才覆寫svpUsual、svpDesign; 非數字之svp不得覆寫(結果同未給svp)
                it(`${mc.m}: ${k}=${lab(v)} 不覆寫 svpUsual、svpDesign(結果同未給 ${k})`, function() {
                    let row0 = mc.base()
                    delete row0[k]
                    let r0 = callMethod(mc.kind, mc.m, row0)
                    let row16 = mc.base()
                    row16[k] = 16
                    let r16 = callMethod(mc.kind, mc.m, row16)
                    assert.ok(!isDeepStrictEqual(r0, r16), `前提: ${k}=16與未給之結果須不同, 否則無鑑別力`)
                    let row = mc.base()
                    row[k] = v
                    let r = callMethod(mc.kind, mc.m, row)
                    assert.ok(isDeepStrictEqual(r, r0), `${mc.m}之${k}=${lab(v)}不得覆寫`)
                })
            }
        }
    }

    //正向對照: 有效數字字串(前後空白、科學記號)與數字同值, 新舊皆綠
    let strForm = (x, i) => {
        let fs = [(t) => ` ${t} `, (t) => `${t}`, (t) => Number(t).toExponential()]
        return fs[i % fs.length](String(x))
    }
    for (let mc of methodCases) {
        it(`${mc.m}: 各數值參數改為有效數字字串(前後空白、科學記號)時結果與數字相同(正向對照)`, function() {
            let rowN = mc.base()
            let rowS = mc.base()
            let i = 0
            for (let k of Object.keys(rowS)) {
                if (typeof rowS[k] === 'number') {
                    rowS[k] = strForm(rowS[k], i++)
                }
            }
            let rN = callMethod(mc.kind, mc.m, rowN)
            let rS = callMethod(mc.kind, mc.m, rowS)
            assert.deepStrictEqual(rS, rN)
        })
    }

    it(`sptHBF2012: PI='NP'(標記, 前後空白) 視為0, 不記非數字(正向對照)`, function() {
        let row = baseSpt()
        row.PI = ' NP '
        let r = callMethod('SPT', 'sptHBF2012', row)
        assert.ok(String(r.err).indexOf('PI[') < 0, 'NP不得記為非數字')
    })

})


//經calc之文件化路徑: 各列depth由depthStart/depthEnd算出; waterLevel*、Mw、PGA、vibrationType、coe_a經三段取值(rows[0] → opt → 預設或拋錯)寫入各列; sv、svp*經閘門(皆有效才沿用, 否則由calcVerticalStress計算)
let rowsSpt = () => ([
    { depthStart: 0, depthEnd: 2, soilClassification: 'SM', N60: 8, FC: 20, PI: 5, rsat: 19, rd: 17 },
    { depthStart: 2, depthEnd: 4, soilClassification: 'SM', N60: 12, FC: 15, PI: 4, rsat: 19.5, rd: 17.5 },
    { depthStart: 4, depthEnd: 6, soilClassification: 'ML', N60: 15, FC: 30, PI: 6, rsat: 18.8, rd: 16.8 },
])
let rowsCpt = () => ([
    { depthStart: 3, depthEnd: 3.05, qc: 5, fs: 0.05, u2: 0.1, sv: 60, svp: 40 },
    { depthStart: 3.05, depthEnd: 3.1, qc: 5.5, fs: 0.06, u2: 0.12, sv: 61, svp: 40.5 },
])
let calc = (kind, rows, opt) => {
    let c = capture(() => calcLiquefaction.calc(kind, rows, { unitSvSvp: 'kPa', ...opt }))
    if (c.err) {
        throw c.err
    }
    return c.r
}

describe(`unit-liqNumJudge: calcLiquefaction.calc 之取值三段與閘門(N1、K3、E甲)`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    //三段取值之rows[0]: 非有效數字即改取opt(同舊版對非數字之處置), 不得以16使用
    let tri = [
        { kind: 'SPT', key: 'waterLevelUsual', optv: 2, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'waterLevelDesign', optv: 2, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'Mw', optv: 7.1, rows: rowsSpt, opt: { PGA: 0.3, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'PGA', optv: 0.25, rows: rowsSpt, opt: { Mw: 7, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'vibrationType', optv: 2, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptJRA2017'] } },
        { kind: 'CPT', key: 'coe_a', optv: 0.7, rows: rowsCpt, opt: { PGA: 0.3, Mw: 7, methods: ['cptHBF2012'] } },
    ]
    for (let t of tri) {
        for (let v of NOT_NUM) {
            it(`rows[0].${t.key}=${lab(v)} 時改取 opt.${t.key}(${t.optv})`, function() {
                let rows = t.rows()
                rows[0][t.key] = v
                let r = calc(t.kind, rows, { ...t.opt, [t.key]: t.optv })
                assert.ok(r.every((x) => x[t.key] === t.optv), `各列之${t.key}須為opt之${t.optv}`)
            })
        }
        it(`rows[0].${t.key} 為有效數字字串時優先於 opt(正向對照)`, function() {
            let rows = t.rows()
            let good = t.key === 'vibrationType' ? 1 : (t.key === 'coe_a' ? 0.85 : (t.key === 'Mw' ? 7.4 : (t.key === 'PGA' ? 0.35 : 1.5)))
            rows[0][t.key] = ` ${good} `
            let r = calc(t.kind, rows, { ...t.opt, [t.key]: t.optv })
            assert.ok(r.every((x) => x[t.key] === good), `各列之${t.key}須為rows[0]之${good}`)
        })
    }

    //E甲: 條件必給之opt.Mw、opt.PGA(rows[0]無有效值時)給了而無效即拋錯, 字面沿用現有
    for (let k of ['Mw', 'PGA']) {
        for (let v of NOT_NUM) {
            it(`opt.${k}=${lab(v)}(rows[0]無${k})拋 rows[0].${k} or opt.${k} is not a number`, function() {
                let opt = { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] }
                opt[k] = v
                assert.throws(() => calc('SPT', rowsSpt(), opt), (e) => e instanceof Error && e.message === `rows[0].${k} or opt.${k} is not a number`)
            })
        }
        it(`opt.${k} 為有效數字字串(' 0.3 '類)時照常計算(正向對照)`, function() {
            let opt = { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] }
            opt[k] = ` ${opt[k]} `
            let r = calc('SPT', rowsSpt(), opt)
            assert.ok(r.every((x) => typeof x[k] === 'number'), `${k}須轉為數值`)
        })
    }

    //K3: 選配之opt.waterLevelUsual、waterLevelDesign、coe_a、vibrationType給了而無效即取預設, opt.debug時警告(不含輸入值)
    let optDef = [
        { kind: 'SPT', key: 'waterLevelUsual', def: 0, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'waterLevelDesign', def: 0, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptHBF2017'] } },
        { kind: 'SPT', key: 'vibrationType', def: 1, rows: rowsSpt, opt: { PGA: 0.3, Mw: 7, methods: ['sptJRA2017'] } },
        { kind: 'CPT', key: 'coe_a', def: 0.8, rows: rowsCpt, opt: { PGA: 0.3, Mw: 7, methods: ['cptHBF2012'] } },
    ]
    for (let t of optDef) {
        for (let v of NOT_NUM) {
            it(`opt.${t.key}=${lab(v)} 取預設 ${t.def}, opt.debug 時以 funLog 警告且訊息不含輸入值`, function() {
                let msgs = []
                let r = calc(t.kind, t.rows(), { ...t.opt, [t.key]: v, debug: true, funLog: (msg) => msgs.push(msg) })
                assert.ok(r.every((x) => x[t.key] === t.def), `各列之${t.key}須為預設${t.def}`)
                let hit = msgs.filter((m) => m.indexOf(`opt.${t.key}`) >= 0)
                assert.strictEqual(hit.length, 1)
                assert.ok(hit[0].indexOf(String(v)) < 0, '警告不得含輸入值')
            })
        }
    }

    //閘門: sv、svp、svpUsual、svpDesign須皆為有效數字才沿用輸入, 否則由calcVerticalStress計算(結果同未給應力)
    //patch: 對第2列(索引1)之覆寫, null為刪除該鍵
    let gate = [
        { label: `sv 非數字(svp 有效)`, patch: { sv: '0x10', svp: 40 } },
        { label: `svp 非數字(sv 有效)`, patch: { sv: 60, svp: '0x10' } },
        { label: `svpUsual 非數字(sv、svpDesign 有效, 無 svp)`, patch: { sv: 60, svp: null, svpUsual: '0x10', svpDesign: 42 } },
        { label: `svpDesign 非數字(sv、svpUsual 有效, 無 svp)`, patch: { sv: 60, svp: null, svpUsual: 40, svpDesign: 'Infinity' } },
    ]
    let applyPatch = (r, p) => {
        for (let [k, v] of Object.entries(p)) {
            if (v === null) {
                delete r[k]
            }
            else {
                r[k] = v
            }
        }
    }
    for (let g of gate) {
        it(`SPT 閘門: 某列${g.label} 時全部改由 calcVerticalStress 計算(各列應力同未給)`, function() {
            let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }
            let r0 = calc('SPT', rowsSpt(), opt)
            let rows = rowsSpt()
            for (let x of rows) {
                x.sv = 60
                x.svp = 40
            }
            applyPatch(rows[1], g.patch)
            let r = calc('SPT', rows, opt)
            for (let i = 0; i < r.length; i++) {
                for (let k of ['sv', 'svpUsual', 'svpDesign']) {
                    assert.ok(Object.is(r[i][k], r0[i][k]), `第${i}列${k}須為計算值`)
                }
                assert.ok(Object.is(r[i]['sptHBF2017-FS'], r0[i]['sptHBF2017-FS']), `第${i}列FS須同未給應力`)
            }
        })
    }
    it(`SPT 閘門: 各列 sv、svp 皆為有效數字字串時沿用輸入(正向對照)`, function() {
        let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }
        //各列之應力取各層合理值(依中點深度, 位於 2~25 kN/m3 乘深度之內; 字串之應力亦受上限檢查, 故不可用同一個值於各層)
        let r0 = calc('SPT', rowsSpt(), opt)
        let rows = rowsSpt()
        rows.forEach((x, i) => {
            x.sv = ` ${r0[i].sv} `
            x.svp = `${r0[i].svpUsual}`
        })
        let r = calc('SPT', rows, opt)
        assert.ok(r.every((x, i) => x.sv === ` ${r0[i].sv} `), 'sv須沿用輸入')
        //只給sv、svp時不以svp補svpUsual、svpDesign(R-LIQ-OWNER-01), 各列FS為''; 閘門若未沿用輸入而改由calcVerticalStress重算則FS為數值
        assert.ok(r0.every((x) => typeof x['sptHBF2017-FS'] === 'number'), '前提: 由calcVerticalStress計算者FS為數值')
        assert.ok(r.every((x) => x['sptHBF2017-FS'] === ''), '各列FS為\'\'')
    })

    //V20: 指定不存在之方法時拋錯, 拋錯前不以console回顯輸入(方法名等)
    it(`methods 含不存在之方法時指出其序號與可用之方法名, 不回顯該名, 且無任何 console 輸出(V20)`, function() {
        let c = capture(() => calcLiquefaction.calc('SPT', rowsSpt(), { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, methods: ['sptBad'] }))
        assert.ok(c.err instanceof Error && c.err.message === `invalid methods[0]: must be one of 'sptSeed', 'sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptJRA1996', 'sptJRA2017', 'sptTY'`, c.err?.message)
        assert.deepStrictEqual(c.logs, [])
    })

})


//calcLiquefactionSpt之PGA、Mw(E甲)與資料欄(B13～B17), 夾具同既有之calcLiquefactionSpt測試
let readJson = (fp) => JSON.parse(fs.readFileSync(fp, 'utf8'))
let sptRows = () => readJson('./test/calcLiquefactionSpt-rowsIn1.json')
let sptMethods = ['sptHBF2017', 'sptJRA2017']
let sptOpt = { waterLevelUsual: 0.7, waterLevelDesign: 0.7, PGA: 0.32, Mw: 7.3, unitSvSvp: 'kPa' }
let runSpt = (rows, opt) => {
    let c = capture(() => calcLiquefactionSpt(rows, sptMethods, opt))
    if (c.err) {
        throw c.err
    }
    return c.r
}

describe(`unit-liqNumJudge: calcLiquefactionSpt(B13～B17)`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    //B13、B14: 第3列N60非有效數字(0x10、Infinity、1e400、Infinity)時該列各方法FS為''且err含N60非數字, 其餘列照常
    for (let v of NOT_NUM) {
        it(`B13/B14: 第3列 N60=${lab(v)} 時該列 FS 為 '' 且 err 含 N60非數字, 他列同 N60 不變之結果`, function() {
            let r0 = runSpt(sptRows(), sptOpt)
            let rows = sptRows()
            rows[2].N60 = v
            let r = runSpt(rows, sptOpt)
            for (let m of sptMethods) {
                assert.strictEqual(r.ltdt[2][`${m}-FS`], '')
                assert.ok(String(r.ltdt[2][`${m}-err`]).indexOf('N60非數字') >= 0, `${m}之err須含N60非數字`)
                assert.ok(Object.is(r.ltdt[0][`${m}-FS`], r0.ltdt[0][`${m}-FS`]), '第1列須照常')
            }
        })
    }
    it(`B13 對照: 第3列 N60=16(數字)與 '16'、' 16 ' 結果相同且 FS 為數值(正向對照)`, function() {
        //夾具各層僅給rsat, 首層(0~2.025m)跨水位0.7m而需rd; 缺rd時首層及其下各層之應力無法計算(FS為''), 故補首層之rd使各層可算
        let sptRowsRd = () => {
            let rs = sptRows()
            rs[0].rd = 17
            return rs
        }
        let rows = sptRowsRd()
        rows[2].N60 = 16
        let r = runSpt(rows, sptOpt)
        for (let s of ['16', ' 16 ', '1.6e1']) {
            let rowsS = sptRowsRd()
            rowsS[2].N60 = s
            let rS = runSpt(rowsS, sptOpt)
            assert.deepStrictEqual(rS.ltdt.map((x) => x['sptHBF2017-FS']), r.ltdt.map((x) => x['sptHBF2017-FS']))
        }
        assert.ok(typeof r.ltdt[2]['sptHBF2017-FS'] === 'number', 'FS須為數值')
    })

    //B15、B16、B17: 列無PGA(Mw)欄時, opt.PGA(opt.Mw)給了而無效即拋錯, 字面沿用use method[...] but PGA is not a number
    let rowsNoPgaMw = () => sptRows().map((x) => {
        let y = { ...x }
        delete y.PGA
        delete y.Mw
        return y
    })
    //訊息之方法名: PGA為最後一個需PGA之方法(各方法皆需), Mw為需Mw之方法(sptJRA不需Mw)
    let mNeed = { PGA: 'sptJRA2017', Mw: 'sptHBF2017' }
    for (let k of ['PGA', 'Mw']) {
        for (let v of NOT_NUM) {
            it(`B15～B17: opt.${k}=${lab(v)}(列無 ${k} 欄)拋 use method[${mNeed[k]}] but ${k} is not a number`, function() {
                assert.throws(() => runSpt(rowsNoPgaMw(), { ...sptOpt, [k]: v }), (e) => e instanceof Error && e.message === `use method[${mNeed[k]}] but ${k} is not a number`)
            })
        }
        it(`opt.${k} 為有效數字字串時與數字結果相同(正向對照)`, function() {
            let r = runSpt(rowsNoPgaMw(), sptOpt)
            let rS = runSpt(rowsNoPgaMw(), { ...sptOpt, [k]: ` ${sptOpt[k]} ` })
            assert.deepStrictEqual(rS.ltdt.map((x) => x['sptHBF2017-FS']), r.ltdt.map((x) => x['sptHBF2017-FS']))
        })
    }

    //K3: opt.waterLevelUsual、waterLevelDesign無效即取0
    for (let k of ['waterLevelUsual', 'waterLevelDesign']) {
        for (let v of NOT_NUM) {
            it(`opt.${k}=${lab(v)} 取預設 0`, function() {
                let r = runSpt(sptRows(), { ...sptOpt, [k]: v })
                assert.ok(r.ltdt.every((x) => x[k] === 0), `各列${k}須為0`)
            })
        }
        //K3之警告: opt.debug時以funLog警告一次, 訊息不含輸入值
        it(`opt.${k}='0x10' 且 opt.debug 時以 funLog 警告一次且訊息不含輸入值`, function() {
            let msgs = []
            runSpt(sptRows(), { ...sptOpt, [k]: '0x10', debug: true, funLog: (msg) => msgs.push(msg) })
            let hit = msgs.filter((m) => m.indexOf(`opt.${k}`) >= 0)
            assert.strictEqual(hit.length, 1)
            assert.strictEqual(hit[0].indexOf('0x10'), -1, '警告不得含輸入值')
        })
    }

})


describe(`unit-liqNumJudge: calcLiquefactionSptForCriticalPga 之 opt.Mw(E甲)`, function() {

    let rows3 = () => readJson('./test/calcLiquefactionSptForCriticalPga-rowsIn1.json').slice(0, 3)
    let opt = { waterLevelUsual: 0.7, waterLevelDesign: 0.7, unitSvSvp: 'kPa', pgaMax: 0.1, pgaSlice: 0.05 }

    for (let v of [...NOT_NUM, 'abc', '']) {
        it(`opt.Mw=${lab(v)} 拋 rows[0].Mw or opt.Mw is not a number`, function() {
            let c = capture(() => calcLiquefactionSptForCriticalPga(rows3(), ['sptHBF2017'], { ...opt, Mw: v }))
            assert.ok(c.err instanceof Error && c.err.message === 'rows[0].Mw or opt.Mw is not a number', '須拋錯')
        })
    }
    it(`opt.Mw 未給與 null 皆取 6.8, ' 7.1 ' 取 7.1(正向對照)`, function() {
        let get = (Mw) => {
            let o = { ...opt }
            if (Mw !== 'absent') {
                o.Mw = Mw
            }
            let c = capture(() => calcLiquefactionSptForCriticalPga(rows3(), ['sptHBF2017'], o))
            assert.ok(c.err === null, '不得拋錯')
            return c.r
        }
        let a = get('absent')
        let b = get(null)
        let c = get(6.8)
        assert.deepStrictEqual(a, c)
        assert.deepStrictEqual(b, c)
        assert.deepStrictEqual(get(' 7.1 '), get(7.1))
    })

    //opt.unitSvSvp之檢查先於opt.Mw: 兩者皆無效時拋unitSvSvp之錯
    it(`opt.unitSvSvp='xx' 且 opt.Mw='abc' 時拋 unitSvSvp 之錯(unitSvSvp 之檢查先於 Mw)`, function() {
        let c = capture(() => calcLiquefactionSptForCriticalPga(rows3(), ['sptHBF2017'], { ...opt, unitSvSvp: 'xx', Mw: 'abc' }))
        assert.ok(c.err instanceof Error && c.err.message === `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`, '須拋unitSvSvp之錯')
    })

    //K3: opt.waterLevelUsual、waterLevelDesign非有效數字即取0(同calcLiquefactionSpt)
    let runWl = (wl) => {
        let c = capture(() => calcLiquefactionSptForCriticalPga(rows3(), ['sptHBF2017'], { ...opt, Mw: 7, waterLevelUsual: wl, waterLevelDesign: wl }))
        if (c.err) {
            throw c.err
        }
        return c.r
    }
    for (let v of NOT_NUM) {
        it(`opt.waterLevelUsual、waterLevelDesign=${lab(v)} 取預設 0(結果同水位 0)`, function() {
            let r0 = runWl(0)
            assert.ok(!isDeepStrictEqual(runWl(0.7), r0), '前提: 水位0.7與0之結果不同')
            assert.deepStrictEqual(runWl(v), r0)
        })
    }
    it(`opt.waterLevelUsual、waterLevelDesign=' 0.7 ' 結果同 0.7(正向對照)`, function() {
        assert.deepStrictEqual(runWl(' 0.7 '), runWl(0.7))
    })

})


describe(`unit-liqNumJudge: calcLiquefactionSptAddPropsBasic 之各欄以有效數字判定(N1, 非數字改取次一來源)`, function() {

    let cases = [
        { key: 'FC', alt: 'ctFine', altv: 30 },
        { key: 'rd', alt: 'Gt_dry', altv: 16.5 },
        { key: 'rsat', alt: 'Gt_sat', altv: 18.5 },
        { key: 'N60', alt: 'SPTN', altv: 11 },
    ]
    for (let t of cases) {
        for (let v of NOT_NUM) {
            it(`${t.key}=${lab(v)} 時改取 ${t.alt}(${t.altv}); 皆非數字時為 null`, function() {
                let r = calcLiquefactionSptAddPropsBasic([{ [t.key]: v, [t.alt]: t.altv }, { [t.key]: v, [t.alt]: v }])
                assert.strictEqual(r[0][t.key], t.altv)
                assert.strictEqual(r[1][t.key], null)
            })
        }
        it(`${t.key}=' 12 ' 優先於 ${t.alt}(正向對照)`, function() {
            let r = calcLiquefactionSptAddPropsBasic([{ [t.key]: ' 12 ', [t.alt]: t.altv }])
            assert.strictEqual(r[0][t.key], 12)
        })
    }
    for (let v of NOT_NUM) {
        it(`FC、ctFine 缺而 ctSilt=${lab(v)} 時 FC 為 null(不以 ctSilt+ctClay 計)`, function() {
            let r = calcLiquefactionSptAddPropsBasic([{ ctSilt: v, ctClay: 10 }, { ctSilt: 10, ctClay: v }])
            assert.strictEqual(r[0].FC, null)
            assert.strictEqual(r[1].FC, null)
        })
    }
    it(`ctSilt、ctClay 為有效數字字串時 FC 為兩者之和(正向對照)`, function() {
        let r = calcLiquefactionSptAddPropsBasic([{ ctSilt: ' 12 ', ctClay: '8' }])
        assert.strictEqual(r[0].FC, 20)
    })

})


describe(`unit-liqNumJudge: calcVerticalStress 之 rsat、rd 以有效數字判定且以轉換值運算(N1、K4)`, function() {

    let rows = () => ([
        { depthStart: 0, depthEnd: 2, rd: 17, rsat: 19 },
        { depthStart: 2, depthEnd: 4, rd: 17.5, rsat: 19.5 },
        { depthStart: 4, depthEnd: 6, rd: 16.8, rsat: 18.8 },
    ])
    //waterLevel: 3 → 第1列全乾(用rd)、第2列半乾半飽和(用rd與rsat)、第3列全飽和(用rsat)
    let opt = { unitSvSvp: 'kPa', waterLevelUsual: 3, waterLevelDesign: 3 }
    let sites = [
        { i: 0, key: 'rd', msg: '乾單位重(rd)非數值' },
        { i: 1, key: 'rd', msg: '乾單位重(rd)非數值' },
        { i: 1, key: 'rsat', msg: '飽和單位重(rsat)非數值' },
        { i: 2, key: 'rsat', msg: '飽和單位重(rsat)非數值' },
    ]
    for (let s of sites) {
        for (let v of NOT_NUM) {
            //該列於核心記錄「${s.msg}」後sv、svp設為''(輸出之err欄記該訊息, 見unit-liqIntegration之D)
            it(`第${s.i}列 ${s.key}=${lab(v)}(${s.msg}) 時該列 sv、svpUsual、svpDesign 為 ''`, function() {
                let ltdt = rows()
                ltdt[s.i][s.key] = v
                let r = calcVerticalStress(ltdt, opt)
                assert.strictEqual(r[s.i].sv, '')
                assert.strictEqual(r[s.i].svpUsual, '')
                assert.strictEqual(r[s.i].svpDesign, '')
            })
        }
        it(`第${s.i}列 ${s.key} 為有效數字字串(' x '、科學記號)時結果與數字相同(正向對照, K4)`, function() {
            let r0 = calcVerticalStress(rows(), opt)
            let ltdt = rows()
            ltdt[s.i][s.key] = ` ${Number(ltdt[s.i][s.key]).toExponential()} `
            let r = calcVerticalStress(ltdt, opt)
            assert.ok(typeof r0[s.i].sv === 'number', '前提: 數字輸入之sv為數值')
            assert.deepStrictEqual(r.map((x) => [x.sv, x.svpUsual, x.svpDesign]), r0.map((x) => [x.sv, x.svpUsual, x.svpDesign]))
        })
    }

})


//改動行上之既有門檻、轉值之下游與閘門之混合情形: 判定改為isFinNum後以Number轉值之站, 其後之比較與運算須照舊(K4); 以變異測試存活者與外審所指之缺口補案
describe(`unit-liqNumJudge: 改動行上之既有門檻、轉值之下游與閘門(變異存活與外審之補案)`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    //sptHBF之「PI>7為非液化」: PI以isFinNum判定後以Number(PI)比較; PI=7(含字串)不觸發, 7.5觸發
    for (let m of ['sptHBF2012', 'sptHBF2017']) {
        it(`${m}: PI=7、'7'、' 7 ' 不觸發 PI>7(結果同 PI=0), PI=7.5 觸發`, function() {
            let r0 = callMethod('SPT', m, { ...baseSpt(), PI: 0 })
            assert.ok(typeof r0.FS === 'number' && r0.FS < 3, '前提: PI=0時FS為小於3之數值')
            for (let PI of [7, '7', ' 7 ']) {
                let r = callMethod('SPT', m, { ...baseSpt(), PI })
                assert.ok(Object.is(r.FS, r0.FS), `PI=${lab(PI)}之FS須同PI=0`)
                assert.strictEqual(String(r.stateFS).indexOf('>7'), -1, `PI=${lab(PI)}不得觸發PI>7`)
            }
            let r8 = callMethod('SPT', m, { ...baseSpt(), PI: 7.5 })
            assert.ok(String(r8.stateFS).indexOf('PI[7.5]>7') >= 0, 'PI=7.5須觸發PI>7')
            assert.notStrictEqual(r8.FS, r0.FS)
        })
    }

    //sptJRA之砂礫分界: D50以isFinNum判定後以Number(D50)<2判砂
    for (let m of ['sptJRA1996', 'sptJRA2017']) {
        it(`${m}: D50<2 為砂、D50>=2 為礫(1.99、'1.99' 同砂之結果; 2、'2' 不同於砂)`, function() {
            let fsOf = (D50) => callMethod('SPT', m, { ...baseNjra(), D50 }).FS
            let sand = fsOf(0.2)
            assert.ok(typeof sand === 'number', '前提: 砂之FS為數值')
            assert.ok(typeof fsOf(2.5) === 'number' && fsOf(2.5) !== sand, '前提: 礫(2.5)之FS不同於砂')
            assert.ok(Object.is(fsOf(1.99), sand), 'D50=1.99須為砂')
            assert.ok(Object.is(fsOf('1.99'), sand), `D50='1.99'須為砂`)
            assert.ok(typeof fsOf(2) === 'number' && fsOf(2) !== sand, 'D50=2須為礫')
            assert.ok(Object.is(fsOf('2'), fsOf(2)), `D50='2'須同2`)
        })
    }

    //cptShibata: D50、sv以isFinNum判定並以Number轉值後, 負值檢查照舊
    it(`cptShibata1988: D50、sv 為負(含字串)時 err 記 <鍵>[-1]<0`, function() {
        for (let [k, v] of [['D50', -1], ['D50', '-1'], ['sv', -1], ['sv', ' -1 ']]) {
            let r = callMethod('CPT', 'cptShibata1988', { ...baseCpt(), [k]: v })
            assert.ok(String(r.err).indexOf(`${k}[-1]<0`) >= 0, `${k}=${lab(v)}之err須含${k}[-1]<0`)
        }
    })

    //vsHBF: svpUsual、sv、svpDesign以Number轉值後參與Vs1、CRR、CSR之運算
    it(`vsHBF: 有效輸入之 CRR、CSR、FS 為有限數且 err 為空; svpUsual、sv、svpDesign 為十進位字串時結果同數字`, function() {
        let r0 = callMethod('VS', 'vsHBF', baseVs())
        for (let k of ['CRR', 'CSR', 'FS']) {
            assert.ok(typeof r0[k] === 'number' && Number.isFinite(r0[k]), `${k}須為有限數`)
        }
        assert.strictEqual(r0.err, '')
        let rS = callMethod('VS', 'vsHBF', { ...baseVs(), sv: '76', svpUsual: ' 46.57 ', svpDesign: ' 46.57 ' })
        assert.deepStrictEqual(rS, r0)
    })

    //calc之opt: 未給(不含鍵、undefined、null)之選配鍵, opt.debug時不得警告(只在給了而無效時警告)
    it(`calc: opt.debug 時未給(不含鍵、undefined、null)之選配 opt 鍵不警告`, function() {
        let msgs = []
        calc('SPT', rowsSpt(), { PGA: 0.3, Mw: 7, methods: ['sptJRA2017'], waterLevelUsual: undefined, waterLevelDesign: null, debug: true, funLog: (msg) => msgs.push(msg) })
        calc('CPT', rowsCpt(), { PGA: 0.3, Mw: 7, methods: ['cptHBF2012'], coe_a: null, debug: true, funLog: (msg) => msgs.push(msg) })
        assert.deepStrictEqual(msgs, [])
    })

    //calc之排序: 起訖深度(已由checkDepthStartEnd判定為有效數字)以Number轉值作排序鍵; 給定應力時(不經calcVerticalStress)仍須依起始深度遞增
    it(`calc: 給定應力且列未依深度排序(起訖深度為十進位字串)時, 依起始深度之數值遞增輸出, 結果同已排序者`, function() {
        let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }
        let st = [[18, 18, 18], [55.5, 35.88, 35.88], [93.8, 54.56, 54.56]]
        let rowsSt = () => rowsSpt().map((v, i) => ({ ...v, sv: st[i][0], svpUsual: st[i][1], svpDesign: st[i][2] }))
        let r0 = calc('SPT', rowsSt(), opt)
        let rows = rowsSt().reverse().map((v) => ({ ...v, depthStart: String(v.depthStart), depthEnd: ` ${v.depthEnd} ` }))
        let r = calc('SPT', rows, opt)
        assert.deepStrictEqual(r.map((x) => x.depth), [1, 3, 5])
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-FS']), r0.map((x) => x['sptHBF2017-FS']))
    })

    //閘門之條件: 各列 sv 有效, 且 svp 有效或 svpUsual 與 svpDesign 皆有效, 才沿用給定之應力; svp有效而svpUsual非有效時閘門通過(不重算), 方法端以有效數字判定svpUsual
    it(`calc 閘門: 各列 sv、svp 有效而第2列 svpUsual='0x10' 時不重算, 該列方法 err 記 svpUsual[0x10]非數字、FS 為 ''`, function() {
        let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }
        let r0 = calc('SPT', rowsSpt(), opt)
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: r0[i].sv, svp: r0[i].svpUsual }))
        rows[1].svpUsual = '0x10'
        rows[1].svpDesign = r0[1].svpDesign
        let r = calc('SPT', rows, opt)
        assert.strictEqual(r[1].svpUsual, '0x10', '閘門通過, 不由calcVerticalStress重算')
        assert.strictEqual(r[1]['sptHBF2017-FS'], '')
        assert.ok(String(r[1]['sptHBF2017-err']).indexOf('svpUsual[0x10]非數字') >= 0, 'err須含svpUsual[0x10]非數字')
    })

    //有限輸入於前處理溢位: 單位重為天文數字(rsat=1e308)使算得之應力為Infinity時, 方法端以有效數字判定而記非數字(舊版以最大有限數照算; 待主控裁示, 若改為夾值則改本案)
    it(`calc: 第2列 rsat=1e308 使算得之應力溢位時, 該列及其下各列 FS 為 '' 且 err 記 svpUsual[Infinity]非數字, 第1列照常`, function() {
        let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }
        let r0 = calc('SPT', rowsSpt(), opt)
        let rows = rowsSpt()
        rows[1].rsat = 1e308
        let r = calc('SPT', rows, opt)
        assert.ok(Object.is(r[0]['sptHBF2017-FS'], r0[0]['sptHBF2017-FS']), '第1列須照常')
        for (let i of [1, 2]) {
            assert.strictEqual(r[i]['sptHBF2017-FS'], '')
            assert.ok(String(r[i]['sptHBF2017-err']).indexOf('svpUsual[Infinity]非數字') >= 0, `第${i}列err須含svpUsual[Infinity]非數字`)
        }
    })

})
