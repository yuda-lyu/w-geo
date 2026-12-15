import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcVerticalStress from '../src/calcVerticalStress.mjs'
import buildSvsAndSvps from '../src/buildSvsAndSvps.mjs'
import calcCptUnitWeight from '../src/calcCptUnitWeight.mjs'
import relaPorous from '../src/relaPorous.mjs'
import { refRowErr } from './tools/liqRefPl.mjs'


//液化整合路徑之缺陷修正(排程第1094項 ge1094b, 不改各方法公式之既有缺陷; 規格見sgud/rule/rulebook.md R-LIQ-INTEG-01)
//  C 經calc之VS輸出各方法欄位(形狀同SPT), 且不再console.log
//  D calcVerticalStress之錯誤列保留err、其下各層無法計算(sv、svpUsual、svpDesign為'')、MPa換算只處理數字
//  D2 liqParams之閘門、MPa換算、應力上限檢查三處以同一判定(isFinNum), 換算以Number(v)*1000
//  E 只給sv、svp時(SPT、VS): 兩水位皆未給, 或皆給且相等, 則svpUsual、svpDesign取svp; 兩水位值不同或只給其一則記err、FS為''
//  F relaPorous反算不出之量不算更新, 迴圈必收斂, 並有次數上限之防線
//修前(HEAD之src)應紅之案: 各describe內標註「修前紅」者
//ge1094c 裁示8: 某方法有無法計算FS之土層(中點深度20m內)時, 自該層起該方法之 -PL、-H1PL 為'', 該層起各列 err 追加每方法一則固定訊息;
//  E 各案之 SPT 列 err 因此為「E 之V19訊息 + 各方法之裁示8訊息」, 預期值由 test/tools/liqRefPl.mjs 之獨立預言機依輸出之FS欄推算(PL本身之案見 unit-liqPlUnevaluable.test.mjs)


let lab = (v) => (typeof v === 'string' ? `'${v}'` : String(v))

//capture, 收集console.log/console.warn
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

let run = (fn) => {
    let c = capture(fn)
    if (c.err) {
        throw c.err
    }
    return c.r
}

let calc = (kind, rows, opt) => run(() => calcLiquefaction.calc(kind, rows, { unitSvSvp: 'kPa', ...opt }))


//SPT、VS之基本列(各層由rsat、rd經calcVerticalStress算應力)
let rowsSpt = () => ([
    { depthStart: 0, depthEnd: 2, soilClassification: 'SM', N60: 8, FC: 20, PI: 5, rsat: 19, rd: 17 },
    { depthStart: 2, depthEnd: 4, soilClassification: 'SM', N60: 12, FC: 15, PI: 4, rsat: 19.5, rd: 17.5 },
    { depthStart: 4, depthEnd: 6, soilClassification: 'ML', N60: 15, FC: 30, PI: 6, rsat: 18.8, rd: 16.8 },
    { depthStart: 6, depthEnd: 8, soilClassification: 'SM', N60: 18, FC: 25, PI: 5, rsat: 19.2, rd: 17.2 },
])
let rowsVs = () => rowsSpt().map((v, i) => ({ depthStart: v.depthStart, depthEnd: v.depthEnd, Vs: 150 + 20 * i, FC: v.FC, rsat: v.rsat, rd: v.rd }))
//Vs 較低之列(各層 Vs 為 rowsVs 者減 70): 三法依文獻式於淺層對 Vs 150 以上多判為不液化(Vs1>=V* 或 (Vs100)cs>=135, CRR 為 '-'), 供前提「CRR 有數值」有足夠之液化層
let rowsVsLow = () => rowsVs().map((v) => ({ ...v, Vs: v.Vs - 70 }))
let vsMs = ['vsHBF', 'vsAndrus', 'vsNCEER']
let vsKeys = ['CRR75', 'CRR', 'CSR', 'FS', 'stateFS', 'err']


describe(`unit-liqIntegration: C 經calc之VS輸出各方法欄位且不印console`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    //修前紅: VS之各方法欄位被丟棄(輸出列無任何'<方法>-<欄位>')
    it(`calc('VS')各列含3法 x 6欄('<方法>-CRR75、CRR、CSR、FS、stateFS、err'), 共18欄`, function() {
        let r = calc('VS', rowsVs(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 })
        assert.strictEqual(r.length, 4)
        for (let row of r) {
            let ks = Object.keys(row).filter((k) => k.startsWith('vs'))
            assert.strictEqual(ks.length, 18, `vs欄位數: ${ks.join(',')}`)
            for (let m of vsMs) {
                for (let kk of vsKeys) {
                    assert.ok(`${m}-${kk}` in row, `缺 ${m}-${kk}`)
                }
            }
        }
    })

    //修前紅: 每次呼叫印出3列console.log(1列/方法/層)
    it(`calc('VS')不得有任何console輸出(各方法之待確認訊息已刪)`, function() {
        let c = capture(() => calcLiquefaction.calc('VS', rowsVs(), { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 }))
        assert.ok(c.err === null)
        assert.deepStrictEqual(c.logs, [])
    })
    for (let m of vsMs) {
        it(`mLiques.VS.${m} 直接呼叫不得有任何console輸出`, function() {
            let c = capture(() => calcLiquefaction.mLiques.VS[m]({ depth: 4, waterLevelDesign: 1, Vs: 150, FC: 20, sv: 76, svpUsual: 46.57, svpDesign: 46.57, PGA: 0.3, Mw: 7 }))
            assert.ok(c.err === null)
            assert.deepStrictEqual(c.logs, [])
        })
    }

    //spec句: 各欄位值同該方法直接以該列呼叫之結果(經ret清理: 非字串且非數字者為'')
    it(`calc('VS')各方法之欄位值同以該列(depth、Vs、FC、sv、svpDesign、PGA、Mw、waterLevelDesign)直接呼叫該方法之結果`, function() {
        let r = calc('VS', rowsVs(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 })
        for (let row of r) {
            for (let m of vsMs) {
                let d = run(() => calcLiquefaction.mLiques.VS[m](row))
                for (let kk of vsKeys) {
                    assert.ok(Object.is(row[`${m}-${kk}`], d[kk]), `${m}-${kk}: 輸出[${row[`${m}-${kk}`]}] 直接呼叫[${d[kk]}]`)
                }
            }
        }
        //前提: 至少有一個方法之CRR為數字(有鑑別力, 非全為'')
        assert.ok(r.some((row) => typeof row['vsHBF-CRR'] === 'number'), '前提: vsHBF之CRR須有數字')
    })

    //opt.methods選取之子集
    it(`calc('VS')以methods選取vsAndrus時只含vsAndrus之6欄`, function() {
        let r = calc('VS', rowsVs(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['vsAndrus'] })
        let ks = Object.keys(r[0]).filter((k) => k.startsWith('vs'))
        assert.deepStrictEqual(ks, vsKeys.map((k) => `vsAndrus-${k}`))
    })

    //VS不計PL、H1、沉陷(同修前; 僅SPT有)
    it(`calc('VS')不新增PL、H1、H1PL、stl等SPT專屬欄位`, function() {
        let r = calc('VS', rowsVs(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 })
        let ks = Object.keys(r[0]).filter((k) => /-(PL|H1|H1PL)$|-stl/.test(k))
        assert.deepStrictEqual(ks, [])
    })

    //SPT之輸出欄位不受影響(正向對照)
    it(`calc('SPT')仍含各方法欄位(正向對照)`, function() {
        let r = calc('SPT', rowsSpt(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] })
        assert.ok('sptHBF2017-FS' in r[0] && 'sptHBF2017-PL' in r[0])
    })

})


//D: calcVerticalStress之錯誤列
describe(`unit-liqIntegration: D calcVerticalStress之錯誤列保留err、其下各層無法計算、MPa只換算數字`, function() {

    let rows4 = () => ([
        { depthStart: 0, depthEnd: 2, rd: 17, rsat: 19 },
        { depthStart: 2, depthEnd: 4, rd: 17.5, rsat: 19.5 },
        { depthStart: 4, depthEnd: 6, rd: 16.8, rsat: 18.8 },
        { depthStart: 6, depthEnd: 8, rd: 17.2, rsat: 19.2 },
    ])
    //水位0: 各層全飽和, 只用rsat
    let opt0 = { unitSvSvp: 'kPa', waterLevelUsual: 0, waterLevelDesign: 0 }
    //既有訊息字面不改(核心記錄為 e.toString(), 含 'Error: ' 前綴; 修前此err被外層丟棄而不輸出)
    let msgRsat1 = (k) => `Error: 第 ${k} 樣本飽和單位重(rsat)非數值: null`
    let msgRd1 = (k) => `Error: 第 ${k} 樣本乾單位重(rd)非數值: null`
    let msgBelow = (k, kb) => `invalid rows[${k}]: must be preceded only by layers with calculable vertical stress, but rows[${kb}] is not`

    //修前紅: 錯誤列無err欄
    it(`某層rsat非數值: 該層 sv、svpUsual、svpDesign 為 '' 且 err 含既有訊息一次(常時與設計兩次計算之訊息去重)`, function() {
        let ltdt = rows4()
        ltdt[1].rsat = null
        let r = calcVerticalStress(ltdt, opt0)
        assert.strictEqual(r[1].sv, '')
        assert.strictEqual(r[1].svpUsual, '')
        assert.strictEqual(r[1].svpDesign, '')
        assert.strictEqual(r[1].err, msgRsat1(1))
    })

    //修前紅: 其下各層之應力為數值(漏算該層重量, 靜默)
    it(`錯誤層以下各層(含第2、3層) sv、svpUsual、svpDesign 皆為 '' 且 err 為V19句型(只帶樣本序號, 不帶輸入值), 深度仍保留`, function() {
        let ltdt = rows4()
        ltdt[1].rsat = null
        let r = calcVerticalStress(ltdt, opt0)
        for (let i of [2, 3]) {
            assert.strictEqual(r[i].sv, '', `第${i}層sv`)
            assert.strictEqual(r[i].svpUsual, '', `第${i}層svpUsual`)
            assert.strictEqual(r[i].svpDesign, '', `第${i}層svpDesign`)
            assert.strictEqual(r[i].err, msgBelow(i, 1), `第${i}層err`)
            assert.strictEqual(r[i].depth, 5 + 2 * (i - 2), `第${i}層depth保留`)
        }
    })

    //前提: 與無錯誤之同一輸入比對, 錯誤層以上各層之值逐位不變(第0層), 且無err欄
    it(`錯誤層以上各層不受影響: 值同全數有效之輸入, 且不新增err欄`, function() {
        let r0 = calcVerticalStress(rows4(), opt0)
        let ltdt = rows4()
        ltdt[1].rsat = null
        let r = calcVerticalStress(ltdt, opt0)
        assert.ok(typeof r0[0].sv === 'number' && typeof r0[3].sv === 'number', '前提: 有效輸入各層皆為數值')
        for (let k of ['sv', 'svpUsual', 'svpDesign', 'depth']) {
            assert.ok(Object.is(r[0][k], r0[0][k]), `第0層${k}`)
        }
        assert.ok(!('err' in r[0]), '第0層不得有err欄')
        assert.ok(!('err' in r0[0]) && !('err' in r0[3]), '全數有效時無err欄(同修前)')
    })

    //首個無法計算之層為第0層: 全部列為無法計算
    it(`第0層無法計算: 各層皆為 '' 且第1~3層err指向rows[0]`, function() {
        let ltdt = rows4()
        ltdt[0].rsat = null
        let r = calcVerticalStress(ltdt, opt0)
        assert.strictEqual(r[0].err, msgRsat1(0))
        for (let i of [1, 2, 3]) {
            assert.deepStrictEqual([r[i].sv, r[i].svpUsual, r[i].svpDesign], ['', '', ''])
            assert.strictEqual(r[i].err, msgBelow(i, 0))
        }
    })

    //兩層皆無法計算: 以首個為準; 第二個錯誤層先記自身訊息再記向下傳遞之訊息
    it(`兩層皆無法計算(第1、2層): 其下訊息一律指向第1層; 第2層err為自身訊息再接向下傳遞訊息`, function() {
        let ltdt = rows4()
        ltdt[1].rsat = null
        ltdt[2].rsat = null
        let r = calcVerticalStress(ltdt, opt0)
        assert.strictEqual(r[1].err, msgRsat1(1))
        assert.strictEqual(r[2].err, `${msgRsat1(2)}, ${msgBelow(2, 1)}`)
        assert.strictEqual(r[3].err, msgBelow(3, 1))
    })

    //常時與設計之訊息不同: 皆保留, 常時在前, 各一次
    it(`常時與設計水位使同一層之錯誤訊息不同時兩者皆保留(常時在前), 同訊息不重複`, function() {
        //第1層(2~4m): 常時水位3使其半乾半飽和(先查rsat), 設計水位5使其全乾(查rd); rsat、rd皆缺
        let ltdt = rows4()
        ltdt[1].rsat = null
        ltdt[1].rd = null
        let r = calcVerticalStress(ltdt, { unitSvSvp: 'kPa', waterLevelUsual: 3, waterLevelDesign: 5 })
        assert.strictEqual(r[1].err, `${msgRsat1(1)}, ${msgRd1(1)}`)
    })

    //只有設計計算失敗(常時成功): 依裁示, 首個無法計算之層與其下各層之三值一律為''(即使常時計算未受影響)
    it(`只有設計水位之計算失敗: 該層與其下各層之 sv、svpUsual、svpDesign 皆 '' (不論常時計算是否可行), 該層err為設計水位之訊息`, function() {
        //常時水位0(各層全飽和, 只用rsat); 設計水位3使第1層(2~4m)半乾半飽和而需rd; 第1層rd缺
        let ltdt = rows4()
        ltdt[1].rd = null
        let r0 = calcVerticalStress(rows4(), { unitSvSvp: 'kPa', waterLevelUsual: 0, waterLevelDesign: 3 })
        assert.ok(typeof r0[1].sv === 'number' && typeof r0[1].svpUsual === 'number', '前提: 輸入有效時, 常時水位之第1層應力為數值(常時計算不受rd影響)')
        let r = calcVerticalStress(ltdt, { unitSvSvp: 'kPa', waterLevelUsual: 0, waterLevelDesign: 3 })
        assert.deepStrictEqual([r[1].sv, r[1].svpUsual, r[1].svpDesign], ['', '', ''], '第1層')
        assert.strictEqual(r[1].err, msgRd1(1))
        for (let i of [2, 3]) {
            assert.deepStrictEqual([r[i].sv, r[i].svpUsual, r[i].svpDesign], ['', '', ''], `第${i}層`)
            assert.strictEqual(r[i].err, msgBelow(i, 1))
        }
    })

    //輸入之既有err: 保留於最前, 新訊息接於其後
    it(`輸入列已有err字串: 錯誤列保留之並接新訊息(以', '連接); 無錯誤之列之err不變`, function() {
        let ltdt = rows4()
        ltdt[0].err = '既有0'
        ltdt[1].rsat = null
        ltdt[1].err = '既有1'
        ltdt[2].err = '既有2'
        let r = calcVerticalStress(ltdt, opt0)
        assert.strictEqual(r[0].err, '既有0')
        assert.strictEqual(r[1].err, `既有1, ${msgRsat1(1)}`)
        assert.strictEqual(r[2].err, `既有2, ${msgBelow(2, 1)}`)
    })

    //MPa: ''維持'', 不變為0; 數字照除以1000
    it(`unitSvSvp 為 MPa: 錯誤列與其下各層之 sv、svpUsual、svpDesign 維持 '' (修前變為0), 有效層為kPa值/1000`, function() {
        let ltdt = rows4()
        ltdt[1].rsat = null
        let rk = calcVerticalStress(ltdt, opt0)
        let rm = calcVerticalStress(ltdt, { ...opt0, unitSvSvp: 'MPa' })
        for (let i of [1, 2, 3]) {
            assert.deepStrictEqual([rm[i].sv, rm[i].svpUsual, rm[i].svpDesign], ['', '', ''], `第${i}層`)
            assert.strictEqual(rm[i].err, rk[i].err)
        }
        for (let k of ['sv', 'svpUsual', 'svpDesign']) {
            assert.ok(Object.is(rm[0][k], rk[0][k] / 1000), `第0層${k}`)
        }
    })

    //修前紅: 修前MPa之錯誤列為0(''/1000)
    it(`unitSvSvp 為 MPa 且全部層有效: 與kPa值/1000逐位相同(正向對照)`, function() {
        let rk = calcVerticalStress(rows4(), opt0)
        let rm = calcVerticalStress(rows4(), { ...opt0, unitSvSvp: 'MPa' })
        for (let i = 0; i < 4; i++) {
            for (let k of ['sv', 'svpUsual', 'svpDesign']) {
                assert.ok(Object.is(rm[i][k], rk[i][k] / 1000), `第${i}層${k}`)
            }
        }
    })

    it(`輸入不被修改(錯誤列情形)`, function() {
        let ltdt = rows4()
        ltdt[1].rsat = null
        let s = JSON.stringify(ltdt)
        calcVerticalStress(ltdt, opt0)
        assert.strictEqual(JSON.stringify(ltdt), s)
    })

    //經calc之整合: 錯誤層以下各層FS為''且err帶向下傳遞訊息(修前其下各層FS為漏算重量之數值, 且無任何err)
    it(`calc('SPT')缺rsat之層(其餘層有效): 該層及其下各層各方法FS為 '' 且輸出列err含訊息; 其上之層照常`, function() {
        let opt = { PGA: 0.3, Mw: 7, waterLevelUsual: 0, waterLevelDesign: 0, methods: ['sptHBF2017'] }
        let r0 = calc('SPT', rowsSpt(), opt)
        let rows = rowsSpt()
        rows[1].rsat = null
        rows[1].rd = null //無rsat、rd則relaPorous亦無法反算
        let r = calc('SPT', rows, opt)
        assert.ok(Object.is(r[0]['sptHBF2017-FS'], r0[0]['sptHBF2017-FS']), '第0層照常')
        assert.ok(typeof r0[2]['sptHBF2017-FS'] === 'number', '前提: 有效輸入第2層FS為數值')
        for (let i of [1, 2, 3]) {
            assert.strictEqual(r[i]['sptHBF2017-FS'], '', `第${i}層FS`)
            assert.strictEqual(r[i].sv, '', `第${i}層sv`)
        }
        assert.ok(String(r[1].err).indexOf('第 1 樣本飽和單位重(rsat)非數值') >= 0, '第1層err')
        assert.ok(String(r[2].err).indexOf(msgBelow(2, 1)) >= 0, '第2層err須含向下傳遞訊息')
        assert.ok(String(r[3].err).indexOf(msgBelow(3, 1)) >= 0, '第3層err須含向下傳遞訊息')
    })

})


//呼叫端處置: 全部呼叫端遇''與err之處置見報告; 此處釘住不可達之2處(rd、rsat、深度皆為有限數)與MPa之數值路徑
describe(`unit-liqIntegration: D 其他呼叫端(buildSvsAndSvps、calcCptUnitWeight經stress)不會得到錯誤列`, function() {

    it(`buildSvsAndSvps: 各種邊界深度之輸入, svs、svps 之值皆為有限數(不含 '')`, function() {
        let sets = [
            [{ depth: 1, rd: 15, rsat: 18 }],
            [{ depth: 0, rd: 15, rsat: 18 }, { depth: 0.01, rd: 16, rsat: 19 }],
            [{ depth: -1, rd: 15, rsat: 18 }, { depth: 3, rd: 16, rsat: 19 }],
            [{ depth: 1e-9, rd: 15, rsat: 18 }],
            [{ depth: '2', rd: ' 15 ', rsat: '18e0' }, { depth: 5, rd: 16, rsat: 19, extra: 1 }],
            [{ depth: 3, rd: 15, rsat: 18 }, { depth: 3, rd: 15, rsat: 18 }],
        ]
        for (let ltdt of sets) {
            for (let wl of [0, 1, 2.5, 100]) {
                let r
                try {
                    r = buildSvsAndSvps(ltdt, { waterLevelUsual: wl, waterLevelDesign: wl })
                }
                catch (e) {
                    //深度重複等由checkDepthStartEnd於入口拒收(既有), 非錯誤列
                    continue
                }
                for (let [, v] of r.svs) {
                    assert.ok(typeof v === 'number' && Number.isFinite(v), `sv[${String(v)}]`)
                }
                for (let [, v] of r.svps) {
                    assert.ok(typeof v === 'number' && Number.isFinite(v), `svp[${String(v)}]`)
                }
            }
        }
    })

    //rsatIni經ro.num(use: 'positive')讀取, 非有限或非正者取預設19.5, 故stress之rsat、rd恆為有限數而不會有錯誤列(kPa與MPa兩單位皆不得得到''或0)
    it(`calcCptUnitWeight: rsatIni 為非有限數或非正數時取預設, 各層 sv、svp 皆為有限正數且無 err`, function() {
        let rows = () => [0, 1, 2].map((i) => ({ depth: 0.5 + i, depthStart: i, depthEnd: i + 1, qc: 5 + i, fs: 0.05, u2: 0.01 * i, rsat: 19, coe_a: 0.8 }))
        let base = calcCptUnitWeight(rows(), { unitSvSvp: 'kPa' })
        for (let rsatIni of [Infinity, 'Infinity', '1e400', NaN, 0, -5, null, '']) {
            for (let unitSvSvp of ['kPa', 'MPa']) {
                let r = calcCptUnitWeight(rows(), { rsatIni, unitSvSvp })
                for (let i = 0; i < r.length; i++) {
                    let tag = `rsatIni=${String(rsatIni)} ${unitSvSvp} 第${i}層`
                    assert.ok(typeof r[i].sv === 'number' && Number.isFinite(r[i].sv) && r[i].sv > 0, `${tag} sv=${String(r[i].sv)}`)
                    assert.ok(typeof r[i].svp === 'number' && Number.isFinite(r[i].svp) && r[i].svp > 0, `${tag} svp=${String(r[i].svp)}`)
                    assert.ok(!('err' in r[i]), `${tag} 不得有err欄`)
                    //取預設後之結果同未給rsatIni, 且單位換算僅差1000倍
                    let ref = base[i].sv / (unitSvSvp === 'MPa' ? 1000 : 1)
                    assert.ok(Math.abs(r[i].sv - ref) <= 1e-12 * Math.max(1, Math.abs(ref)), `${tag} sv=${r[i].sv} 預期${ref}`)
                }
            }
        }
    })

})


//D2: liqParams之閘門、MPa換算、應力上限檢查三處以isFinNum判定
describe(`unit-liqIntegration: D2 字串應力於MPa換算、上限檢查與數字同(閘門、換算、檢查同一判定)`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    let optBase = { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017', 'sptSeed'] }

    //由calcVerticalStress之算值導出合理之應力(kPa)
    let stress = () => {
        let r = calc('SPT', rowsSpt(), optBase)
        return r.map((x) => ({ sv: x.sv, svpUsual: x.svpUsual, svpDesign: x.svpDesign }))
    }
    let withStress = (st, f) => rowsSpt().map((v, i) => ({ ...v, ...f(st[i]) }))

    //修前紅: MPa模式字串不換算 -> FS不同
    for (let how of ['sv+svp', 'sv+svpUsual+svpDesign']) {
        it(`unitSvSvp=MPa 且應力為十進位字串(${how}): 輸出與數字輸入逐位相同`, function() {
            let st = stress()
            let fmt = (x) => x / 1000 //MPa
            let numRows = withStress(st, (s) => (how === 'sv+svp' ? { sv: fmt(s.sv), svp: fmt(s.svpUsual) } : { sv: fmt(s.sv), svpUsual: fmt(s.svpUsual), svpDesign: fmt(s.svpDesign) }))
            let strRows = withStress(st, (s) => (how === 'sv+svp' ? { sv: ` ${fmt(s.sv)} `, svp: `${fmt(s.svpUsual)}` } : { sv: ` ${fmt(s.sv)} `, svpUsual: `${fmt(s.svpUsual)}`, svpDesign: `\t${fmt(s.svpDesign)}\n` }))
            let a = calc('SPT', numRows, { ...optBase, unitSvSvp: 'MPa' })
            let b = calc('SPT', strRows, { ...optBase, unitSvSvp: 'MPa' })
            let ka = Object.keys(a[0])
            assert.deepStrictEqual(Object.keys(b[0]), ka)
            for (let i = 0; i < a.length; i++) {
                for (let k of ka) {
                    if (k === 'sv' || k === 'svp' || k === 'svpUsual' || k === 'svpDesign') {
                        continue //輸入欄: 字串於輸出為換算後之數值(與數字輸入同), 於下單獨比對
                    }
                    assert.ok(Object.is(a[i][k], b[i][k]), `第${i}列${k}: 數字[${a[i][k]}] 字串[${b[i][k]}]`)
                }
                for (let k of ['sv', 'svp', 'svpUsual', 'svpDesign']) {
                    if (k in a[i]) {
                        assert.ok(Object.is(a[i][k], b[i][k]), `第${i}列${k}輸出: 數字[${a[i][k]}] 字串[${b[i][k]}]`)
                    }
                }
            }
            //前提: FS有數值(有鑑別力)且與kPa計算之FS同(確認換算正確)
            let rk = calc('SPT', rowsSpt(), optBase)
            for (let i = 0; i < a.length; i++) {
                assert.ok(typeof a[i]['sptHBF2017-FS'] === 'number')
                assert.ok(Math.abs(a[i]['sptHBF2017-FS'] - rk[i]['sptHBF2017-FS']) < 1e-9, `第${i}列FS同kPa計算`)
            }
        })
    }

    //kPa: 字串沿用(輸出為輸入字串), 且為合理值時不拋錯(修前亦綠之正向對照)
    it(`unitSvSvp=kPa 且應力為合理值之字串: 沿用輸入(輸出sv為輸入字串), 結果同數字輸入(正向對照)`, function() {
        let st = stress()
        let numRows = withStress(st, (s) => ({ sv: s.sv, svp: s.svpUsual }))
        let strRows = withStress(st, (s) => ({ sv: ` ${s.sv} `, svp: `${s.svpUsual}` }))
        let a = calc('SPT', numRows, optBase)
        let b = calc('SPT', strRows, optBase)
        assert.ok(b.every((x, i) => x.sv === ` ${st[i].sv} `), 'sv須沿用輸入字串')
        for (let i = 0; i < a.length; i++) {
            assert.ok(Object.is(a[i]['sptHBF2017-FS'], b[i]['sptHBF2017-FS']))
        }
    })

    //修前紅: 字串應力不受上限檢查
    for (let unit of ['kPa', 'MPa']) {
        for (let key of ['sv', 'svp', 'svpUsual', 'svpDesign']) {
            for (let [lab2, big] of [['超出上限', 1e6], ['低於下限', 1e-6]]) {
                it(`unitSvSvp=${unit} 字串之${key}${lab2}: 與數字同拋 invalid ${key}`, function() {
                    let st = stress()
                    let k = unit === 'MPa' ? 1 / 1000 : 1
                    let mk = (asStr) => withStress(st, (s) => {
                        let o = { sv: s.sv * k, svpUsual: s.svpUsual * k, svpDesign: s.svpDesign * k }
                        o.svp = o.svpUsual
                        if (key === 'svp') {
                            o.svp = big * k
                        }
                        else {
                            o[key] = big * k
                        }
                        if (asStr) {
                            for (let kk of Object.keys(o)) {
                                o[kk] = `${o[kk]}`
                            }
                        }
                        return o
                    })
                    let c1 = capture(() => calcLiquefaction.calc('SPT', mk(false), { ...optBase, unitSvSvp: unit }))
                    let c2 = capture(() => calcLiquefaction.calc('SPT', mk(true), { ...optBase, unitSvSvp: unit }))
                    assert.ok(c1.err instanceof Error, `前提: 數字輸入須拋錯(${key}為${big * k})`)
                    assert.ok(c2.err instanceof Error, `字串輸入須拋錯`)
                    assert.strictEqual(c2.err.message, c1.err.message)
                })
            }
        }
    }

    //修前紅: 字串不換算 -> 此案MPa下之字串sv以kPa解讀而判為超出下限?
    it(`unitSvSvp=MPa: 字串應力之上限檢查以換算後之kPa值比對(合理MPa值之字串不拋錯)`, function() {
        let st = stress()
        let rows = withStress(st, (s) => ({ sv: `${s.sv / 1000}`, svp: `${s.svpUsual / 1000}` }))
        let c = capture(() => calcLiquefaction.calc('SPT', rows, { ...optBase, unitSvSvp: 'MPa' }))
        assert.ok(c.err === null, c.err && c.err.message)
    })

    //非有限數之number型別應力不再經檢查而拋錯(三處同一判定之結果; 該值於閘門已判為無效)
    it(`svp 為 NaN、Infinity(number型別)而 svpUsual、svpDesign 有效: 不拋錯, svp視為無效(不被使用), 結果同未給svp`, function() {
        let st = stress()
        let base = withStress(st, (s) => ({ sv: s.sv, svpUsual: s.svpUsual, svpDesign: s.svpDesign }))
        let r0 = calc('SPT', base, optBase)
        for (let v of [NaN, Infinity, -Infinity]) {
            let rows = base.map((x) => ({ ...x, svp: v }))
            let r = calc('SPT', rows, optBase)
            for (let i = 0; i < r.length; i++) {
                assert.ok(Object.is(r[i]['sptHBF2017-FS'], r0[i]['sptHBF2017-FS']), `svp=${v} 第${i}列FS`)
            }
        }
    })

})


//E: 只給sv、svp(SPT、VS)
describe(`unit-liqIntegration: E 只給sv、svp時(SPT、VS)之svpUsual、svpDesign補值與兩水位不同之錯誤`, function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })

    let ms = ['sptSeed', 'sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptNJRA1996', 'sptTY']
    let optBase = { PGA: 0.3, Mw: 7, methods: ms }
    let stress = (opt) => {
        let r = calc('SPT', rowsSpt(), { ...optBase, ...opt })
        return r.map((x) => ({ sv: x.sv, svpUsual: x.svpUsual, svpDesign: x.svpDesign }))
    }
    let msgDiff = (k) => `invalid rows[${k}].svp: must be given together with svpUsual and svpDesign unless waterLevelUsual and waterLevelDesign are both given and equal, or both not given`
    let outKeys = (kind, m) => (kind === 'SPT' ? ['rrd', 'CN', 'N160', 'N172', 'CRR75', 'CRR', 'CSR', 'FS', 'stateFS', 'vstrTS', 'vstrIY', 'err'] : vsKeys)
    //okBlankFS, 第0列(中點深度1m)於水位達1m以上時由方法先判為非液化(FS=10, 不使用應力, 同修前); 其餘各列須使用應力故FS必為''
    let okBlankFS = (fs, i) => fs === '' || (i === 0 && fs === 10)

    //修前紅(SPT): FS為''; 兩水位皆未給, 或皆給且相等(含皆給0)
    for (let wl of [{}, { waterLevelUsual: 1, waterLevelDesign: 1 }, { waterLevelUsual: 0, waterLevelDesign: 0 }, { waterLevelUsual: 2, waterLevelDesign: 2 }, { waterLevelUsual: '1', waterLevelDesign: 1 }]) {
        it(`SPT 只給 sv、svp, 兩水位皆未給或皆給且相等(${JSON.stringify(wl)}): 各方法欄位同 svpUsual=svpDesign=svp 之輸入, 且不新增 svpUsual、svpDesign 輸出欄`, function() {
            let opt = { ...optBase, ...wl }
            let st = stress({ ...wl, waterLevelUsual: wl.waterLevelUsual ?? 0, waterLevelDesign: wl.waterLevelDesign ?? 0 })
            let rowsSvp = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
            let rowsFull = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svpUsual: st[i].svpUsual, svpDesign: st[i].svpUsual }))
            let a = calc('SPT', rowsSvp, opt)
            let b = calc('SPT', rowsFull, opt)
            let nFS = 0
            for (let i = 0; i < a.length; i++) {
                assert.ok(!('svpUsual' in a[i]) && !('svpDesign' in a[i]), `第${i}列不得新增輸出欄`)
                for (let m of ms) {
                    for (let kk of outKeys('SPT', m)) {
                        let key = `${m}-${kk}`
                        if (!(key in b[i])) {
                            continue
                        }
                        assert.ok(Object.is(a[i][key], b[i][key]), `第${i}列${key}: 只給svp[${a[i][key]}] 全給[${b[i][key]}]`)
                    }
                    if (typeof a[i][`${m}-FS`] === 'number') {
                        nFS++
                    }
                }
            }
            assert.ok(nFS >= 4, `前提: 須有多個FS數值(有鑑別力), 實得${nFS}`)
        })
    }

    //svp為字串: 以Number補值
    it(`SPT 只給 sv、svp(十進位字串、含空白): 結果同數字之svp`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let optw = { ...optBase, waterLevelUsual: 1, waterLevelDesign: 1 }
        let a = calc('SPT', rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual })), optw)
        let b = calc('SPT', rowsSpt().map((v, i) => ({ ...v, sv: ` ${st[i].sv} `, svp: ` ${st[i].svpUsual} ` })), optw)
        for (let i = 0; i < a.length; i++) {
            for (let m of ms) {
                assert.ok(Object.is(a[i][`${m}-FS`], b[i][`${m}-FS`]), `第${i}列${m}`)
            }
        }
    })

    //svpUsual、svpDesign之空值寫法: ''、null 同未給
    for (let empty of ['', null]) {
        it(`SPT 只給 sv、svp, svpUsual、svpDesign 為 ${lab(empty)}: 同未給(補值)`, function() {
            let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
            let optw = { ...optBase, waterLevelUsual: 1, waterLevelDesign: 1 }
            let a = calc('SPT', rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual })), optw)
            let b = calc('SPT', rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual, svpUsual: empty, svpDesign: empty })), optw)
            for (let i = 0; i < a.length; i++) {
                for (let m of ms) {
                    assert.ok(Object.is(a[i][`${m}-FS`], b[i][`${m}-FS`]), `第${i}列${m}`)
                }
                assert.strictEqual(b[i].svpUsual, '', '輸入欄維持原值(清除非有效值後為\'\')')
            }
            assert.ok(typeof b[1]['sptHBF2017-FS'] === 'number', '前提: FS有數值')
        })
    }

    //兩水位值不同, 或只給其一(含只給其一而值同預設0, 與只給其一而值與預設不同): FS為'' 且該列err記V19訊息(各列各一次)
    for (let wl of [{ waterLevelUsual: 1, waterLevelDesign: 2 }, { waterLevelUsual: 2, waterLevelDesign: 1 }, { waterLevelUsual: 1 }, { waterLevelDesign: 2 }, { waterLevelUsual: 0 }, { waterLevelDesign: 0 }, { waterLevelUsual: '0' }, { waterLevelDesign: ' 0 ' }]) {
        it(`SPT 只給 sv、svp, 兩水位值不同或只給其一(${JSON.stringify(wl)}): 各方法 FS 為 '' 且各列 err 為V19訊息(說明只給svp無法區分常時與設計水位)`, function() {
            let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
            let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
            let r = calc('SPT', rows, { ...optBase, ...wl })
            for (let i = 0; i < r.length; i++) {
                //裁示8: 各方法於第一個FS為''之層起追加固定訊息(預期值由獨立預言機推算)
                assert.strictEqual(r[i].err, refRowErr(r, i, ms, msgDiff(i)), `第${i}列err`)
                for (let m of ms) {
                    assert.ok(okBlankFS(r[i][`${m}-FS`], i), `第${i}列${m}之FS: ${r[i][`${m}-FS`]}`)
                    if (i > 0) {
                        assert.strictEqual(r[i][`${m}-FS`], '', `第${i}列${m}之FS須為''`)
                        assert.ok(r[i].err.indexOf(`invalid ${m}-FS:`) >= 0, `前提: 第${i}列須含${m}之裁示8訊息(預言機非空轉)`)
                    }
                }
            }
        })
    }

    //水位取自最上層數據(rows[0])時之給定判定: 與取自opt同義
    it(`SPT 只給 sv、svp, 兩水位皆由最上層數據給且相等: 結果同由opt給定`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let mk = () => rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
        let rows = mk()
        rows[0].waterLevelUsual = 1
        rows[0].waterLevelDesign = 1
        let a = calc('SPT', rows, optBase)
        let b = calc('SPT', mk(), { ...optBase, waterLevelUsual: 1, waterLevelDesign: 1 })
        let nFS = 0
        for (let i = 0; i < a.length; i++) {
            for (let m of ms) {
                assert.ok(Object.is(a[i][`${m}-FS`], b[i][`${m}-FS`]), `第${i}列${m}`)
                if (typeof a[i][`${m}-FS`] === 'number') {
                    nFS++
                }
            }
        }
        assert.ok(nFS >= 4, `前提: 須有多個FS數值, 實得${nFS}`)
    })
    for (let top of [{ waterLevelUsual: 0 }, { waterLevelDesign: 0 }]) {
        it(`SPT 只給 sv、svp, 最上層數據只給一個水位(${JSON.stringify(top)}, 值同預設0): 記V19訊息`, function() {
            let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
            let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
            Object.assign(rows[0], top)
            let r = calc('SPT', rows, optBase)
            for (let i = 0; i < r.length; i++) {
                assert.strictEqual(r[i].err, refRowErr(r, i, ms, msgDiff(i)), `第${i}列err`)
                if (i > 0) {
                    assert.strictEqual(r[i]['sptHBF2017-FS'], '', `第${i}列FS`)
                }
            }
        })
    }

    //列已有err: 新訊息接於其後
    it(`兩水位不同且列已有err: 新訊息以', '接於其後(同calc各處之err連接)`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
        rows[1].err = '既有'
        let r = calc('SPT', rows, { ...optBase, waterLevelUsual: 1, waterLevelDesign: 2 })
        assert.strictEqual(r[1].err, refRowErr(r, 1, ms, `既有, ${msgDiff(1)}`))
    })

    //只給其一: 維持現行(svpUsual或svpDesign缺者記非數字)
    it(`svp 與 svpUsual 並給而 svpDesign 未給(兩水位不同亦同): 維持現行, 不補值亦不記新訊息, svpDesign缺者各方法記 svpDesign非數字`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual, svpUsual: st[i].svpUsual }))
        for (let wl of [{ waterLevelUsual: 1, waterLevelDesign: 1 }, { waterLevelUsual: 1, waterLevelDesign: 2 }]) {
            let r = calc('SPT', rows, { ...optBase, ...wl })
            for (let i = 0; i < r.length; i++) {
                assert.ok(!('err' in r[i]) || String(r[i].err).indexOf('must be given together') < 0, '不得記新訊息')
                assert.ok(okBlankFS(r[i]['sptHBF2017-FS'], i), `第${i}列FS: ${r[i]['sptHBF2017-FS']}`)
                if (i > 0) {
                    assert.strictEqual(r[i]['sptHBF2017-FS'], '')
                    assert.ok(String(r[i]['sptHBF2017-err']).indexOf('svpDesign') >= 0, 'svpDesign缺者之err')
                }
            }
        }
    })

    //只給svpDesign(svpUsual未給)而同時給svp: 維持現行, svp不得覆蓋svpDesign(兩水位相等或不同皆然); 結果同不給svp
    for (let wl of [{ waterLevelUsual: 1, waterLevelDesign: 1 }, { waterLevelUsual: 1, waterLevelDesign: 2 }]) {
        it(`svp 與 svpDesign 並給而 svpUsual 未給(${JSON.stringify(wl)}): 維持現行, 不以svp補svpUsual亦不記新訊息, svpUsual缺者各方法記 svpUsual非數字且FS為''`, function() {
            let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
            let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual + 1, svpDesign: st[i].svpDesign }))
            let r = calc('SPT', rows, { ...optBase, ...wl })
            for (let i = 0; i < r.length; i++) {
                assert.ok(!('err' in r[i]) || String(r[i].err).indexOf('must be given together') < 0, `第${i}列不得記新訊息`)
                assert.ok(okBlankFS(r[i]['sptHBF2017-FS'], i), `第${i}列FS: ${r[i]['sptHBF2017-FS']}`)
                if (i > 0) {
                    for (let m of ms) {
                        assert.strictEqual(r[i][`${m}-FS`], '', `第${i}列${m}之FS須為''(不得以svp補svpUsual而算出)`)
                    }
                    assert.ok(String(r[i]['sptHBF2017-err']).indexOf('svpUsual') >= 0, `第${i}列各方法記svpUsual非數字`)
                }
            }
        })
    }

    //列之err已含新訊息: 不重複加入(含訊息位於err起首、中段、整串相同)
    for (let mk of [(m) => m, (m) => `${m}, 後綴`, (m) => `既有, ${m}`, (m) => `既有, ${m}, 後綴`]) {
        it(`兩水位不同且列之err已含該訊息(${mk('<訊息>')}): 不重複加入`, function() {
            let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
            let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
            rows[1].err = mk(msgDiff(1))
            let r = calc('SPT', rows, { ...optBase, waterLevelUsual: 1, waterLevelDesign: 2 })
            assert.strictEqual(r[1].err, refRowErr(r, 1, ms, mk(msgDiff(1))))
            assert.strictEqual(r[2].err, refRowErr(r, 2, ms, msgDiff(2)), '未預含者仍記一次')
        })
    }

    //svpUsual、svpDesign為無效值(非空值): 維持現行
    it(`svp 有效而 svpUsual、svpDesign 為 'abc': 維持現行(記非數字, 不補值)`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual, svpUsual: 'abc', svpDesign: 'abc' }))
        let r = calc('SPT', rows, { ...optBase, waterLevelUsual: 1, waterLevelDesign: 1 })
        assert.strictEqual(r[1]['sptHBF2017-FS'], '')
        assert.ok(String(r[1]['sptHBF2017-err']).indexOf('svpUsual[abc]非數字') >= 0)
    })

    //VS: 三法皆讀 svpUsual(Vs1 之正規化)與 svpDesign(CSR); 兩水位相等時二者同為 svp(第1232項前 vsHBF 只讀 svpDesign)
    for (let wl of [{}, { waterLevelUsual: 1, waterLevelDesign: 1 }]) {
        it(`VS 只給 sv、svp, 兩水位皆未給或相等(${JSON.stringify(wl)}): 各方法欄位同 svpUsual=svpDesign=svp 之輸入`, function() {
            let optv = { PGA: 0.3, Mw: 7, ...wl }
            let st = calc('VS', rowsVsLow(), { ...optv, waterLevelUsual: wl.waterLevelUsual ?? 0, waterLevelDesign: wl.waterLevelDesign ?? 0 }).map((x) => ({ sv: x.sv, svpDesign: x.svpDesign }))
            let a = calc('VS', rowsVsLow().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpDesign })), optv)
            let b = calc('VS', rowsVsLow().map((v, i) => ({ ...v, sv: st[i].sv, svpUsual: st[i].svpDesign, svpDesign: st[i].svpDesign })), optv)
            let nCRR = 0
            for (let i = 0; i < a.length; i++) {
                for (let m of vsMs) {
                    for (let kk of vsKeys) {
                        assert.ok(Object.is(a[i][`${m}-${kk}`], b[i][`${m}-${kk}`]), `第${i}列${m}-${kk}`)
                    }
                    if (typeof a[i][`${m}-CRR`] === 'number') {
                        nCRR++
                    }
                }
            }
            assert.ok(nCRR >= 4, `前提: CRR須有數值, 實得${nCRR}`)
        })
    }
    for (let wl of [{ waterLevelUsual: 1, waterLevelDesign: 2 }, { waterLevelDesign: 0 }]) {
        it(`VS 只給 sv、svp, 兩水位值不同或只給其一(${JSON.stringify(wl)}): 各方法 CRR、CSR、FS 為 '' 且各列 err 為V19訊息`, function() {
            let st = calc('VS', rowsVs(), { PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 }).map((x) => ({ sv: x.sv, svpDesign: x.svpDesign }))
            let r = calc('VS', rowsVs().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpDesign })), { PGA: 0.3, Mw: 7, ...wl })
            for (let i = 0; i < r.length; i++) {
                assert.strictEqual(r[i].err, msgDiff(i))
                for (let m of vsMs) {
                    assert.ok(okBlankFS(r[i][`${m}-FS`], i), `第${i}列${m}之FS: ${r[i][`${m}-FS`]}`)
                    if (i > 0) {
                        assert.strictEqual(r[i][`${m}-FS`], '', `第${i}列${m}之FS須為''`)
                    }
                }
            }
        })
    }

    //CPT不動: 只給sv、svp時不新增svpUsual、svpDesign欄, 亦不記新訊息
    it(`CPT 只給 sv、svp: 不新增 svpUsual、svpDesign 輸出欄(CPT各方法本即以svp覆蓋兩者), 兩水位不同亦不記新訊息`, function() {
        let rows = () => ([
            { depthStart: 3, depthEnd: 3.05, qc: 5, fs: 0.05, u2: 0.1, sv: 60, svp: 40 },
            { depthStart: 3.05, depthEnd: 3.1, qc: 5.5, fs: 0.06, u2: 0.12, sv: 61, svp: 40.5 },
        ])
        for (let wl of [{ waterLevelUsual: 1, waterLevelDesign: 1 }, { waterLevelUsual: 1, waterLevelDesign: 2 }]) {
            let r = calc('CPT', rows(), { PGA: 0.3, Mw: 7, methods: ['cptHBF2012'], ...wl })
            for (let x of r) {
                assert.ok(!('svpUsual' in x) && !('svpDesign' in x))
                assert.ok(!('err' in x) || String(x.err).indexOf('must be given together') < 0)
                assert.ok(typeof x['cptHBF2012-FS'] === 'number', 'CPT之FS有數值')
            }
        }
    })

    //calcVerticalStress之錯誤列不得以殘留之svp補值: 閘門未過(某層缺sv)而改由calcVerticalStress計算時
    it(`閘門未過(某層缺sv)而改由calcVerticalStress計算: 各列svp(輸入殘留)不得補入錯誤列, 錯誤列與其下各層FS為 ''`, function() {
        let optw = { ...optBase, waterLevelUsual: 0, waterLevelDesign: 0, methods: ['sptHBF2017'] }
        let r0 = calc('SPT', rowsSpt(), optw)
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: 10 * (i + 1), svp: 5 * (i + 1) }))
        delete rows[0].sv //閘門未過
        rows[1].rsat = null
        rows[1].rd = null
        let r = calc('SPT', rows, optw)
        assert.ok(Object.is(r[0]['sptHBF2017-FS'], r0[0]['sptHBF2017-FS']), '第0層同未給應力(由calcVerticalStress計算)')
        for (let i of [1, 2, 3]) {
            assert.strictEqual(r[i]['sptHBF2017-FS'], '', `第${i}層FS`)
            assert.strictEqual(r[i].sv, '', `第${i}層sv`)
            assert.ok(String(r[i].err).indexOf('must be given together') < 0, `第${i}層不得記E之訊息`)
        }
    })

    //輸入不被修改
    it(`輸入不被修改(補值只用副本)`, function() {
        let st = stress({ waterLevelUsual: 1, waterLevelDesign: 1 })
        let rows = rowsSpt().map((v, i) => ({ ...v, sv: st[i].sv, svp: st[i].svpUsual }))
        let s = JSON.stringify(rows)
        calc('SPT', rows, { ...optBase, waterLevelUsual: 1, waterLevelDesign: 1 })
        assert.strictEqual(JSON.stringify(rows), s)
    })

})


//F: relaPorous之迴圈收斂與上限(被測函數若懸置, 以子行程逾時現形)
describe(`unit-liqIntegration: F relaPorous反算不出之量不算更新(必收斂)與迴圈次數上限`, function() {

    let probe = path.resolve('test/tools/probeHangSafe.mjs')
    let relaSrc = path.resolve('src/relaPorous.mjs')
    let calcSrc = path.resolve('src/calcLiquefaction.mjs')

    //以子行程呼叫(逾時即終止, 回傳{ hang: true })
    let child = (file, fnPath, args, timeout = 15000) => {
        let p = spawnSync(process.execPath, [probe, file, fnPath, JSON.stringify(args)], { encoding: 'utf8', timeout, windowsHide: true })
        if (p.error || p.status !== 0 || p.signal) {
            return { hang: true, error: p.error ? String(p.error.code || p.error.message) : `status=${p.status} signal=${p.signal}` }
        }
        return JSON.parse(p.stdout.trim().split('\n').pop())
    }

    //修前紅: 修前懸置(子行程逾時)
    it(`relaPorous(1e308, 1e308, null, null) 於逾時內回傳, rd、rsat 保留, GS、e 為 null`, function() {
        this.timeout(30000)
        let r = child(relaSrc, 'default', [1e308, 1e308, null, null])
        assert.ok(!r.hang, `懸置: ${r.error}`)
        assert.strictEqual(r.rd, 1e308)
        assert.strictEqual(r.rsat, 1e308)
        assert.strictEqual(r.GS, null)
        assert.strictEqual(r.e, null)
    })

    //修前紅: state.md記載之退化輸入(rsat等於水單位重, GS為1)
    it(`relaPorous(null, 9.81, 1, null)(rsat等於水單位重、GS=1)於逾時內回傳, rd、e 為 null 並於 err 記飽和單位重<=水單位重`, function() {
        this.timeout(30000)
        let r = child(relaSrc, 'default', [null, 9.81, 1, null])
        assert.ok(!r.hang, `懸置: ${r.error}`)
        assert.strictEqual(r.rd, null)
        assert.strictEqual(r.rsat, 9.81)
        assert.strictEqual(r.GS, 1)
        assert.strictEqual(r.e, null)
        assert.ok(String(r.err).indexOf('飽和單位重<=水單位重') >= 0)
    })

    //其他可退化之組合(2個有效輸入而無法互推)
    for (let [rd, rsat, GS, e] of [[1e308, null, 1, null], [null, null, 1, 0.5], [10, 10, null, null], [null, 9.81, 1, null]]) {
        it(`relaPorous(${rd}, ${rsat}, ${GS}, ${e}) 於逾時內回傳(不懸置)`, function() {
            this.timeout(30000)
            let r = child(relaSrc, 'default', [rd, rsat, GS, e])
            assert.ok(!r.hang, `懸置: ${r.error}`)
        })
    }

    //經calc: 某層rd、rsat皆約1e308
    it(`calc('SPT')某層 rd、rsat 皆為 1e308 時於逾時內回傳, 該層及其下各層 FS 為 '' 且 err 記 svpUsual[Infinity]非數字`, function() {
        this.timeout(60000)
        let rows = [
            { depthStart: 0, depthEnd: 2, soilClassification: 'SM', N60: 8, FC: 20, PI: 5, rsat: 19, rd: 17 },
            { depthStart: 2, depthEnd: 4, soilClassification: 'SM', N60: 12, FC: 15, PI: 4, rsat: 1e308, rd: 1e308 },
            { depthStart: 4, depthEnd: 6, soilClassification: 'ML', N60: 15, FC: 30, PI: 6, rsat: 18.8, rd: 16.8 },
        ]
        let r = child(calcSrc, 'default.calc', ['SPT', rows, { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, methods: ['sptHBF2017'] }], 30000)
        assert.ok(!r.hang, `懸置: ${r.error}`)
        assert.ok(Array.isArray(r) && r.length === 3, JSON.stringify(r).slice(0, 200))
        assert.strictEqual(typeof r[0]['sptHBF2017-FS'], 'number')
        for (let i of [1, 2]) {
            assert.strictEqual(r[i]['sptHBF2017-FS'], '', `第${i}層FS`)
            assert.ok(String(r[i]['sptHBF2017-err']).indexOf('svpUsual[Infinity]非數字') >= 0, `第${i}層err`)
        }
    })

    //迴圈次數上限: 模擬收斂防線失效(把「反算得數字才算更新」改回「一律更新」之副本), 上限須使其結束並於err記錄
    it(`迴圈次數上限: 收斂防線失效之副本(反算不出亦視為更新)仍於逾時內回傳, err 記反算未收斂`, function() {
        this.timeout(60000)
        let src = fs.readFileSync(relaSrc, 'utf8')
        let n = 0
        let mut = src.replace(/if \(isNumber\(_(rd|rsat|e|GS)\)\) \{/g, () => {
            n++
            return 'if (true) {'
        })
        assert.strictEqual(n, 4, '前提: 須改到4處收斂防線')
        mut = mut.replace(`from './cnst.mjs'`, `from '${new URL('../src/cnst.mjs', import.meta.url).href}'`)
        assert.ok(mut.indexOf('./cnst.mjs') < 0, '前提: cnst匯入已改為絕對位置')
        let dir = path.resolve('test/_tmp/liqIntegration')
        fs.mkdirSync(dir, { recursive: true })
        let file = path.join(dir, 'relaPorousNoGuard.mjs')
        fs.writeFileSync(file, mut, 'utf8')
        try {
            let r = child(file, 'default', [1e308, 1e308, null, null])
            assert.ok(!r.hang, `懸置: ${r.error}`)
            assert.ok(String(r.err).indexOf('反算未收斂') >= 0, `err: ${r.err}`)
        }
        finally {
            fs.rmSync(dir, { recursive: true, force: true })
        }
    })

    //迴圈次數上限之值: 同上之副本, 另於副本內計反算輪數(不經由上限之字面), 達上限即停止且恰為10輪(自然收斂至多5輪, 上限僅為防線)
    it(`迴圈次數上限為10輪: 收斂防線失效之副本恰執行10輪反算後停止, err 記反算未收斂`, function() {
        this.timeout(60000)
        let src = fs.readFileSync(relaSrc, 'utf8')
        let n = 0
        let mut = src.replace(/if \(isNumber\(_(rd|rsat|e|GS)\)\) \{/g, () => {
            n++
            return 'if (true) {'
        })
        assert.strictEqual(n, 4, '前提: 須改到4處收斂防線')
        let nCore = 0
        mut = mut.replace('b = core()', () => {
            nCore++
            return 'b = (globalThis.__relaPass = (globalThis.__relaPass || 0) + 1, core())'
        })
        assert.strictEqual(nCore, 1, '前提: 須改到1處反算輪呼叫')
        let nMsg = 0
        mut = mut.replace('kpErr[\'loop\'] = `反算未收斂，已停止`', () => {
            nMsg++
            return 'kpErr[\'loop\'] = \'反算未收斂，已停止(輪數\' + globalThis.__relaPass + \')\''
        })
        assert.strictEqual(nMsg, 1, '前提: 須改到1處上限訊息')
        mut = mut.replace(`from './cnst.mjs'`, `from '${new URL('../src/cnst.mjs', import.meta.url).href}'`)
        let dir = path.resolve('test/_tmp/liqIntegrationPass')
        fs.mkdirSync(dir, { recursive: true })
        let file = path.join(dir, 'relaPorousPass.mjs')
        fs.writeFileSync(file, mut, 'utf8')
        try {
            let r = child(file, 'default', [1e308, 1e308, null, null])
            assert.ok(!r.hang, `懸置: ${r.error}`)
            assert.ok(String(r.err).indexOf('反算未收斂，已停止(輪數10)') >= 0, `err: ${r.err}`)
        }
        finally {
            fs.rmSync(dir, { recursive: true, force: true })
        }
    })

    //正向對照: 可反算者結果不變(2個有效輸入互推全部)
    it(`可反算之輸入結果不變(正向對照): 由 GS、e 推得 rd、rsat; 由 rd、rsat 推得 GS、e`, function() {
        let r = relaPorous(null, null, 2.7, 0.86)
        assert.ok(Math.abs(r.rd - 14.240322580645163) < 1e-9 && Math.abs(r.rsat - 18.776129032258066) < 1e-9)
        let r2 = relaPorous(14.240322580645163, 18.776129032258066, null, null)
        assert.ok(Math.abs(r2.GS - 2.7) < 1e-6 && Math.abs(r2.e - 0.86) < 1e-6)
        assert.ok(!('err' in r) && !('err' in r2))
    })

})


//JSDoc: calc之範例含unitSvSvp, 且範例輸出為實跑所得
describe(`unit-liqIntegration: calc之JSDoc範例補unitSvSvp, 範例輸出為實跑所得`, function() {

    let text = fs.readFileSync('src/calcLiquefaction.mjs', 'utf8').replace(/\r\n/g, '\n') //工作樹為CRLF時統一換行再解析
    let i0 = text.indexOf(' * 液化分析\n')
    let doc = text.slice(i0, text.indexOf('let calcLiquefaction = {'))

    it(`範例呼叫 calc 時含 unitSvSvp`, function() {
        assert.ok(i0 >= 0)
        let m = doc.match(/calcLiquefaction\.calc\('SPT', rowsIn, \{([^}]*)\}\)/)
        assert.ok(m, '範例須以 calc(\'SPT\', rowsIn, { ... }) 呼叫')
        assert.ok(/unitSvSvp: 'kPa'/.test(m[1]))
    })

    //範例之rowsIn與列出之輸出值: 以範例之同一輸入實跑, 每個列出之輸出值須與實跑一致
    it(`範例列出之輸出值與以範例之輸入實跑之結果一致`, function() {
        let mIn = doc.match(/let rowsIn = `([^`]*)`/)
        assert.ok(mIn, '範例須含 rowsIn 之JSON')
        let rowsIn = JSON.parse(mIn[1])
        let mOpt = doc.match(/calcLiquefaction\.calc\('SPT', rowsIn, (\{[^}]*\})\)/)
        assert.ok(mOpt && /^\{ unitSvSvp: '(kPa|MPa)' \}$/.test(mOpt[1]), '範例之opt須為 { unitSvSvp: \'kPa\' } 之形式')
        let opt = { unitSvSvp: mOpt[1].match(/'(kPa|MPa)'/)[1] }
        let out = run(() => calcLiquefaction.calc('SPT', rowsIn, opt))
        let hits = [...doc.matchAll(/^ \* \/\/ rowsOut\[(\d+)\]\['([^']+)'\] = (.+)$/gm)]
        assert.ok(hits.length >= 4, `範例須列出至少4個輸出值, 實得${hits.length}`)
        for (let h of hits) {
            let actual = out[Number(h[1])][h[2]]
            assert.strictEqual(h[3], typeof actual === 'string' ? `'${actual}'` : String(actual), `rowsOut[${h[1]}]['${h[2]}']`)
        }
    })

})
