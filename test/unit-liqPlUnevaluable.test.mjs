import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import { refPlCol, refH1PlCol } from './tools/liqRefPl.mjs'


//規格(原設計之 PL, 規則見sgud/rule/rulebook.md R-LIQ-OWNER-01與R-LIQ-LIT-01之PL條):
//  P1 某方法之FS非數字(無法計算, 輸出為'')之土層不入累積(跳過), 其下各層照累計; 該方法之-PL、-H1PL仍為數值與A~C之判定
//  P2 不因此追加任何err訊息; 列原有之err原樣保留
//  P3 中點深度大於20m之土層本即視為非液化(F=0, 不入累積); 其FS為''亦只是跳過
//  P4 FS皆為數字者, PL=Σ F·W·Δz, F=1-min(max(FS,0),1), W=10-0.5z; H1PL依H1與PL分A、B1、B2、B3、C
//  P5 下游: calcLiquefactionSptForCriticalPga 讀最下列之-PL、-H1PL, 以跳過無法計算層之累計值判定
//手法: 以 mLiques.SPT.<方法> 之替身於指定層改寫FS(其餘欄位與流程照舊), 使各層FS為指定值(含''); 預期值為手算值與獨立預言機(test/tools/liqRefPl.mjs)


let ms2 = ['sptHBF2017', 'sptNCEER']

//layers, 依各層之[起, 迄]深度組基本列(各層由rsat、rd經calcVerticalStress算應力; N60各層相異)
let layers = (bounds) => bounds.map(([zs, ze], i) => ({ depthStart: zs, depthEnd: ze, soilClassification: 'SM', N60: 7 + 2 * i, FC: 12 + i, PI: 4, rsat: 19 + 0.3 * (i % 3), rd: 17 + 0.3 * (i % 3) }))

let b4 = [[0, 2], [2, 4], [4, 6], [6, 8]] //中點深度1、3、5、7m

let optBase = { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 }

let calc = (rows, methods) => calcLiquefaction.calc('SPT', rows, { ...optBase, methods })

//withFS, 於fn執行期間將 mLiques.SPT[name] 換為替身: 以該層之depthStart查表改寫FS(表內未列之層維持原值), 結束後還原
let withFS = (tables, fn) => {
    let kp = calcLiquefaction.mLiques.SPT
    let origs = {}
    for (let [name, table] of Object.entries(tables)) {
        origs[name] = kp[name]
        kp[name] = (row) => {
            let r = origs[name](row)
            if (Object.prototype.hasOwnProperty.call(table, row.depthStart)) {
                r.FS = table[row.depthStart]
            }
            return r
        }
    }
    try {
        return fn()
    }
    finally {
        for (let [name, f] of Object.entries(origs)) {
            kp[name] = f
        }
    }
}

let close = (a, b) => typeof a === 'number' && Math.abs(a - b) < 1e-12

//noErr, 列無err(或為空字串)
let noErr = (x) => x.err === undefined || x.err === ''


describe(`unit-liqPlUnevaluable: 各層FS皆為數字時之 PL、H1、H1PL(P4; 手算值)`, function() {

    //F=1-min(max(FS,0),1), W=10-0.5z, Δz=2; 中點深度1、3、5、7m之W為9.5、8.5、7.5、6.5
    //表1: FS[1.5,1.5,0.1,0.5] -> F[0,0,0.9,0.5] -> 各層貢獻[0,0,13.5,6.5] -> PL[0,0,13.5,20]; H1[2,4,4,4] -> H1PL[B3,B1,B2,B2]
    //表2: FS[0.5,1.2,0,-0.2] -> F[0.5,0,1,1] -> [9.5,0,15,13] -> PL[9.5,9.5,24.5,37.5]; H1[0,0,0,0] -> H1PL[C,C,C,C]
    //表3: FS[1.5,1.5,1.5,0.5] -> [0,0,0,6.5] -> PL[0,0,0,6.5]; H1[2,4,6,6] -> H1PL[B3,B1,A,A]
    let cases = [
        { name: '表1', fs: [1.5, 1.5, 0.1, 0.5], PL: [0, 0, 13.5, 20], H1: [2, 4, 4, 4], H1PL: ['B3', 'B1', 'B2', 'B2'] },
        { name: '表2', fs: [0.5, 1.2, 0, -0.2], PL: [9.5, 9.5, 24.5, 37.5], H1: [0, 0, 0, 0], H1PL: ['C', 'C', 'C', 'C'] },
        { name: '表3', fs: [1.5, 1.5, 1.5, 0.5], PL: [0, 0, 0, 6.5], H1: [2, 4, 6, 6], H1PL: ['B3', 'B1', 'A', 'A'] },
    ]
    for (let c of cases) {
        it(`${c.name}: PL、H1、H1PL 為手算值, 且不追加err`, function() {
            let table = {}
            b4.forEach(([zs], i) => {
                table[zs] = c.fs[i]
            })
            let r = withFS({ sptHBF2017: table }, () => calc(layers(b4), ms2))
            for (let i = 0; i < 4; i++) {
                assert.ok(close(r[i]['sptHBF2017-PL'], c.PL[i]), `第${i}層PL: ${r[i]['sptHBF2017-PL']} 手算 ${c.PL[i]}`)
                assert.strictEqual(r[i]['sptHBF2017-H1'], c.H1[i], `第${i}層H1`)
                assert.strictEqual(r[i]['sptHBF2017-H1PL'], c.H1PL[i], `第${i}層H1PL`)
                assert.ok(noErr(r[i]), `第${i}層不得有err: ${r[i].err}`)
            }
            //預言機與手算值一致(預言機本身之核對)
            assert.deepStrictEqual(refH1PlCol(r, 'sptHBF2017'), c.H1PL, '預言機 H1PL')
            refPlCol(r, 'sptHBF2017').forEach((v, i) => assert.ok(close(v, c.PL[i]), `預言機 PL[${i}]`))
        })
    }

    it(`FS 皆為自然計算值(未用替身)之各方法: PL 為數字、H1PL 為A、B1、B2、B3、C 之一, 預言機之預期相符`, function() {
        let r = calc(layers(b4), ms2)
        for (let m of ms2) {
            assert.deepStrictEqual(r.map((x) => x[`${m}-PL`]), refPlCol(r, m))
            assert.deepStrictEqual(r.map((x) => x[`${m}-H1PL`]), refH1PlCol(r, m))
            assert.ok(r.every((x) => typeof x[`${m}-PL`] === 'number'), '前提: PL皆為數字')
        }
        assert.ok(r.every(noErr), '無err')
    })

})


describe(`unit-liqPlUnevaluable: 某方法有FS為''之土層: 該層跳過不累積, 其下照累計, 不追加err(P1、P2)`, function() {

    //(ii) 中間層為'': 第2層(0起算)FS為''而第3層FS為數字
    //F[0.5,0,(跳過),1] -> 貢獻[9.5,0,0,13] -> PL[9.5,9.5,9.5,22.5]; 第0層FS<1使H1各層皆0, PL>=5 -> H1PL皆C
    it(`(ii) 中間層FS為'': 該層跳過, PL 為手算值, 各層H1PL照判定, 無err`, function() {
        let r = withFS({ sptHBF2017: { 0: 0.5, 2: 1.2, 4: '', 6: -0.2 } }, () => calc(layers(b4), ms2))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-FS']), [0.5, 1.2, '', -0.2], '前提: FS')
        let PL = [9.5, 9.5, 9.5, 22.5]
        r.forEach((x, i) => assert.ok(close(x['sptHBF2017-PL'], PL[i]), `第${i}層PL: ${x['sptHBF2017-PL']}`))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-H1PL']), ['C', 'C', 'C', 'C'])
        assert.ok(r.every(noErr), '無err')
        //預言機
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-PL']), refPlCol(r, 'sptHBF2017'))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-H1PL']), refH1PlCol(r, 'sptHBF2017'))
        //他方法(sptNCEER, FS為自然計算值)同預言機
        assert.deepStrictEqual(r.map((x) => x['sptNCEER-PL']), refPlCol(r, 'sptNCEER'))
    })

    //(iii) 第一層為'': 第0層不累積、亦不中斷H1之連續非液化; 表[跳過,0,1,1] -> 貢獻[0,0,15,13] -> PL[0,0,15,28]
    //H1: 第0層跳過(不計厚), 第1層FS 1.2非液化計2m, 第2層起液化 -> [0,2,2,2] -> H1PL[B3,B3,C,C]
    it(`(iii) 第一層FS為'': 全部層 PL、H1、H1PL 為手算值, 無err`, function() {
        let r = withFS({ sptHBF2017: { 0: '', 2: 1.2, 4: 0, 6: -0.2 } }, () => calc(layers(b4), ms2))
        let PL = [0, 0, 15, 28]
        r.forEach((x, i) => assert.ok(close(x['sptHBF2017-PL'], PL[i]), `第${i}層PL: ${x['sptHBF2017-PL']}`))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-H1']), [0, 2, 2, 2])
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-H1PL']), ['B3', 'B3', 'C', 'C'])
        assert.ok(r.every(noErr), '無err')
        assert.ok(r.every((x) => typeof x['sptNCEER-PL'] === 'number'), 'sptNCEER 不受影響')
    })

    //列原有之err原樣保留, 不追加任何訊息
    it(`列原有之 err 原樣保留, 不追加訊息`, function() {
        let rows = layers(b4)
        rows[2].err = '既有'
        rows[3].err = '後綴'
        let r = withFS({ sptHBF2017: { 4: '' } }, () => calc(rows, ms2))
        assert.ok(noErr(r[0]) && noErr(r[1]))
        assert.strictEqual(r[2].err, '既有')
        assert.strictEqual(r[3].err, '後綴')
    })

    //多方法: 各方法各自跳過自身FS為''之層
    it(`兩方法於不同層為'': 各自跳過自身之層, PL 同預言機, 該層之PL同前一層, 無err`, function() {
        let r = withFS({ sptHBF2017: { 4: '' }, sptNCEER: { 2: '' } }, () => calc(layers(b4), ms2))
        assert.strictEqual(r[2]['sptHBF2017-PL'], r[1]['sptHBF2017-PL'], 'sptHBF2017第2層跳過')
        assert.strictEqual(r[1]['sptNCEER-PL'], r[0]['sptNCEER-PL'], 'sptNCEER第1層跳過')
        assert.ok(r[2]['sptNCEER-PL'] > r[1]['sptNCEER-PL'], '前提: sptNCEER第2層有液化貢獻(跳過之層之外照累計)')
        for (let m of ms2) {
            assert.deepStrictEqual(r.map((x) => x[`${m}-PL`]), refPlCol(r, m), m)
            assert.deepStrictEqual(r.map((x) => x[`${m}-H1PL`]), refH1PlCol(r, m), m)
        }
        assert.ok(r.every(noErr), '無err')
    })

    //受影響方法以外之欄位(他方法之全部欄位、共同欄位)不變
    it(`他方法(sptNCEER)之全部欄位與共同欄位, 同未改FS(自然計算)之結果`, function() {
        let nat = calc(layers(b4), ms2)
        let r = withFS({ sptHBF2017: { 2: '' } }, () => calc(layers(b4), ms2))
        for (let i = 0; i < 4; i++) {
            for (let k of Object.keys(nat[i])) {
                if (k.startsWith('sptHBF2017-')) {
                    continue
                }
                assert.ok(Object.is(nat[i][k], r[i][k]), `第${i}層 ${k}: 自然[${nat[i][k]}] 改FS後[${r[i][k]}]`)
            }
        }
    })

})


describe(`unit-liqPlUnevaluable: 中點深度大於20m之土層、20m邊界與非有限深度(P3)`, function() {

    //(iv) 20m下之層FS為'': 中點深度21m之層(起始深度20)FS為'', 無影響
    //PL: 第0層F=0.5, W=10-0.5*5=7.5, Δz=10 -> 37.5; 第1層F=0.2, W=10-0.5*15=2.5, Δz=10 -> 5; 累計42.5; 第2層(''跳過)
    it(`(iv) 中點深度21m之層FS為'': 全部層 PL、H1PL 為數字與A~C, 無err`, function() {
        let bounds = [[0, 10], [10, 20], [20, 22]]
        let r = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 20: '' } }, () => calc(layers(bounds), ms2))
        assert.strictEqual(r[2]['sptHBF2017-FS'], '')
        assert.strictEqual(r[2].depth, 21)
        assert.ok(close(r[0]['sptHBF2017-PL'], 37.5), `${r[0]['sptHBF2017-PL']}`)
        assert.ok(close(r[1]['sptHBF2017-PL'], 42.5), `${r[1]['sptHBF2017-PL']}`)
        assert.ok(close(r[2]['sptHBF2017-PL'], 42.5), `${r[2]['sptHBF2017-PL']}`)
        for (let i = 0; i < 3; i++) {
            assert.ok(['A', 'B1', 'B2', 'B3', 'C'].includes(r[i]['sptHBF2017-H1PL']), `第${i}層H1PL: ${r[i]['sptHBF2017-H1PL']}`)
            assert.ok(noErr(r[i]), `第${i}層不得記訊息`)
        }
    })

    //界線: 中點深度恰20m與20.1m之層FS為'', 皆只是該層跳過(PL同前一層)
    it(`界線: 中點深度恰20m與20.1m之層FS為'' 皆僅該層跳過, PL 同前一層`, function() {
        let rIn = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 19: '' } }, () => calc(layers([[0, 10], [10, 19], [19, 21]]), ms2))
        assert.strictEqual(rIn[2].depth, 20)
        assert.strictEqual(rIn[2]['sptHBF2017-FS'], '')
        assert.strictEqual(rIn[2]['sptHBF2017-PL'], rIn[1]['sptHBF2017-PL'])
        assert.ok(noErr(rIn[2]))

        let rOut = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 19.9: '' } }, () => calc(layers([[0, 10], [10, 19.9], [19.9, 20.3]]), ms2))
        assert.ok(rOut[2].depth > 20 && rOut[2].depth < 20.2, `${rOut[2].depth}`)
        assert.strictEqual(rOut[2]['sptHBF2017-FS'], '')
        assert.strictEqual(rOut[2]['sptHBF2017-PL'], rOut[1]['sptHBF2017-PL'])
        assert.ok(noErr(rOut[2]))
    })

    //20m內與20m下之層皆'': PL停在之前之累計值
    it(`20m內與20m下之層皆為'': 兩層皆跳過, PL 同第0層`, function() {
        let r = withFS({ sptHBF2017: { 10: '', 20: '' } }, () => calc(layers([[0, 10], [10, 20], [20, 22]]), ms2))
        assert.ok(typeof r[0]['sptHBF2017-PL'] === 'number' && r[0]['sptHBF2017-PL'] > 0, '前提: 第0層有累計')
        assert.strictEqual(r[1]['sptHBF2017-PL'], r[0]['sptHBF2017-PL'])
        assert.strictEqual(r[2]['sptHBF2017-PL'], r[0]['sptHBF2017-PL'])
        assert.ok(r.every(noErr))
    })

    //中點深度非有限(起訖深度各約1e308使相加溢位為Infinity): FS為''(depth非數字), 該層跳過
    it(`中點深度溢位為Infinity之層: FS為'', PL=0、H1PL=B3, 無err`, function() {
        let rows = [{ depthStart: 1e308, depthEnd: 1.1e308, rsat: 19, rd: 17, N60: 9, FC: 12, PI: 4, soilClassification: 'SM' }]
        let r = calc(rows, ['sptHBF2017'])
        assert.strictEqual(r[0].depth, Infinity, '前提: 中點深度溢位為Infinity')
        assert.strictEqual(r[0]['sptHBF2017-FS'], '', '前提: FS為空字串')
        assert.strictEqual(r[0]['sptHBF2017-PL'], 0)
        assert.strictEqual(r[0]['sptHBF2017-H1PL'], 'B3')
        assert.ok(noErr(r[0]), `err[${r[0].err}]`)
    })

})


describe(`unit-liqPlUnevaluable: 自然輸入(非替身)之無法計算層與下游(P1、P5)`, function() {

    //N60非數字使FS為'': 以公開流程驗, 不經替身
    it(`某層N60為'x'(各方法之FS為''): 該層跳過, 其下各層PL照累計, 無err`, function() {
        let rows = layers(b4)
        rows[2].N60 = 'x'
        let r = calc(rows, ms2)
        for (let m of ms2) {
            assert.strictEqual(r[2][`${m}-FS`], '', `前提: ${m} 第2層FS為''`)
            assert.ok(typeof r[1][`${m}-FS`] === 'number' && typeof r[3][`${m}-FS`] === 'number', `前提: ${m} 其餘層FS為數字`)
            assert.strictEqual(r[2][`${m}-PL`], r[1][`${m}-PL`], `${m} 該層跳過`)
            assert.ok(r[3][`${m}-PL`] > r[2][`${m}-PL`], `${m} 其下之層照累計`)
            assert.deepStrictEqual(r.map((x) => x[`${m}-PL`]), refPlCol(r, m))
            assert.deepStrictEqual(r.map((x) => x[`${m}-H1PL`]), refH1PlCol(r, m))
        }
        assert.ok(r.every(noErr), '無err')
    })

    //下游: 臨界PGA讀最下列之 -PL、-H1PL(跳過無法計算層之累計值); 期望值為1.2.78發布版對同一輸入之結果
    it(`calcLiquefactionSptForCriticalPga: 某層SPTN為'x'之方法, -PL、-H1PL 仍以其餘層判定(不為'錯誤')`, function() {
        let mk = () => [
            { depthStart: 0, depthEnd: 2, SPTN: 6, FC: 12, GS: 2.65, e: 0.8, soilClassification: 'SM' },
            { depthStart: 2, depthEnd: 4, SPTN: 8, FC: 13, GS: 2.65, e: 0.8, soilClassification: 'SM' },
            { depthStart: 4, depthEnd: 6, SPTN: 10, FC: 14, GS: 2.65, e: 0.8, soilClassification: 'SM' },
            { depthStart: 6, depthEnd: 8, SPTN: 12, FC: 15, GS: 2.65, e: 0.8, soilClassification: 'SM' },
        ]
        let opt = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, unitSvSvp: 'kPa', useStl: false }
        let ok = calcLiquefactionSptForCriticalPga(mk(), ['sptHBF2017'], opt)
        let rows = mk()
        rows[2].SPTN = 'x'
        let bad = calcLiquefactionSptForCriticalPga(rows, ['sptHBF2017'], opt)
        let a = ok.ltdtResp[0]
        let b = bad.ltdtResp[0]
        //全層可算者
        assert.strictEqual(a['sptHBF2017-PL-state'], '具液化潛勢')
        assert.strictEqual(a['sptHBF2017-PL-failurePGA'], 0.28)
        assert.strictEqual(a['sptHBF2017-H1PL-failurePGA'], 0.22)
        //第2層SPTN無法計算者: 該層跳過, 臨界PGA較高
        assert.strictEqual(b['sptHBF2017-PL-state'], '具液化潛勢')
        assert.strictEqual(b['sptHBF2017-PL-failurePGA'], 0.3)
        assert.strictEqual(b['sptHBF2017-H1PL-state'], '具液化潛勢')
        assert.strictEqual(b['sptHBF2017-H1PL-failurePGA'], 0.24)
    })

})
