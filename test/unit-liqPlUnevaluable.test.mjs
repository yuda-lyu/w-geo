import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import { refPlMsg, refPlCol, refH1PlCol, refRowErr } from './tools/liqRefPl.mjs'


//規格(ge1094c 裁示8, 規則見sgud/rule/rulebook.md R-LIQ-LIT-01之PL、H1PL條):
//  R8-1 某方法於中點深度20m內(含20m)之土層, 其FS非數字(無法計算, 輸出為'')者, 自該層起(含該層)該方法之 -PL、-H1PL 輸出''; 其上各層不變
//  R8-2 該層起各列 err 追加固定訊息(只含方法名, 不回顯任何輸入值), 已含者不重複加入, 列原有之 err 保留於前
//  R8-3 中點深度大於20m之土層本即視為非液化(F=0, 不入累積), 其FS為''不影響該方法之PL、H1PL, 亦不記訊息
//  R8-4 各層FS皆為數字者, PL、H1、H1PL 同修前(PL=Σ F·W·Δz, F=1-min(max(FS,0),1), W=10-0.5z; H1PL依H1與PL分A、B1、B2、B3、C)
//  R8-5 只影響有無法計算FS之土層之方法; 其他方法之各欄位不變
//  R8-6 下游: calcLiquefactionSptForCriticalPga 讀最下列之 -PL、-H1PL, 為''者其state記'錯誤'(1.2.49忽略該層照常累計而得A、B1…等值)
//修前紅: R8-1、R8-2、R8-6之案(修前該方法之PL照常累計、H1PL照常判定、err無訊息); R8-3、R8-4、R8-5為不得過度之釘住案(修前後皆綠, 由變異驗其鑑別力)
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


describe(`unit-liqPlUnevaluable: 各層FS皆為數字時 PL、H1、H1PL 同修前(R8-4; 手算值)`, function() {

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
        it(`${c.name}: PL、H1、H1PL 為手算值, 且無裁示8之訊息`, function() {
            let table = {}
            b4.forEach(([zs], i) => {
                table[zs] = c.fs[i]
            })
            let r = withFS({ sptHBF2017: table }, () => calc(layers(b4), ms2))
            for (let i = 0; i < 4; i++) {
                assert.ok(close(r[i]['sptHBF2017-PL'], c.PL[i]), `第${i}層PL: ${r[i]['sptHBF2017-PL']} 手算 ${c.PL[i]}`)
                assert.strictEqual(r[i]['sptHBF2017-H1'], c.H1[i], `第${i}層H1`)
                assert.strictEqual(r[i]['sptHBF2017-H1PL'], c.H1PL[i], `第${i}層H1PL`)
                assert.ok(r[i].err === undefined || String(r[i].err).indexOf('invalid sptHBF2017-FS') < 0, `第${i}層不得有裁示8訊息`)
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
        assert.ok(r.every((x) => x.err === undefined || x.err === ''), '無err')
    })

})


describe(`unit-liqPlUnevaluable: 某方法有FS為''之土層(中點深度20m內): 自該層起 PL、H1PL 為''並記訊息(R8-1、R8-2、R8-5)`, function() {

    let msg = refPlMsg('sptHBF2017')

    //(ii) 中間層為'': 第2層(0起算)FS為''而第3層FS為數字, 第3層之PL、H1PL仍須為''(自該層起, 非僅該層)
    it(`(ii) 中間層FS為'': 其上各層 PL、H1PL 同有效值, 該層起 PL、H1PL 為'', 其下之FS為數字之層亦為''`, function() {
        let r = withFS({ sptHBF2017: { 0: 0.5, 2: 1.2, 4: '', 6: -0.2 } }, () => calc(layers(b4), ms2))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-FS']), [0.5, 1.2, '', -0.2], '前提: FS')
        //其上各層同手算(表2之前2層)
        assert.ok(close(r[0]['sptHBF2017-PL'], 9.5))
        assert.ok(close(r[1]['sptHBF2017-PL'], 9.5))
        assert.strictEqual(r[0]['sptHBF2017-H1PL'], 'C')
        assert.strictEqual(r[1]['sptHBF2017-H1PL'], 'C')
        //該層起
        assert.strictEqual(r[2]['sptHBF2017-PL'], '')
        assert.strictEqual(r[3]['sptHBF2017-PL'], '')
        assert.strictEqual(r[2]['sptHBF2017-H1PL'], '')
        assert.strictEqual(r[3]['sptHBF2017-H1PL'], '')
        //err: 該層起記訊息(一次), 其上無
        assert.ok(r[0].err === undefined || r[0].err === '')
        assert.ok(r[1].err === undefined || r[1].err === '')
        assert.strictEqual(r[2].err, msg)
        assert.strictEqual(r[3].err, msg)
        //預言機
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-PL']), refPlCol(r, 'sptHBF2017'))
        assert.deepStrictEqual(r.map((x) => x['sptHBF2017-H1PL']), refH1PlCol(r, 'sptHBF2017'))
        //R8-5: 他方法(sptNCEER, FS為自然計算值之數字)之 PL、H1PL 為數字與A~C, 且同預言機
        assert.ok(r.every((x) => typeof x['sptNCEER-PL'] === 'number' && ['A', 'B1', 'B2', 'B3', 'C'].includes(x['sptNCEER-H1PL'])), 'sptNCEER 不受影響')
        assert.deepStrictEqual(r.map((x) => x['sptNCEER-PL']), refPlCol(r, 'sptNCEER'))
    })

    //(iii) 第一層為'': 全部層皆''
    it(`(iii) 第一層FS為'': 全部層 PL、H1PL 為'', 各列 err 記訊息`, function() {
        let r = withFS({ sptHBF2017: { 0: '', 2: 1.2, 4: 0, 6: -0.2 } }, () => calc(layers(b4), ms2))
        for (let i = 0; i < 4; i++) {
            assert.strictEqual(r[i]['sptHBF2017-PL'], '', `第${i}層PL`)
            assert.strictEqual(r[i]['sptHBF2017-H1PL'], '', `第${i}層H1PL`)
            assert.strictEqual(r[i].err, msg, `第${i}層err`)
        }
        assert.ok(r.every((x) => typeof x['sptNCEER-PL'] === 'number'), 'sptNCEER 不受影響')
    })

    //訊息不回顯任何輸入值(V19 風格): 與FS、深度、N60等值無關, 只含方法名
    it(`訊息為固定句型, 不含輸入值(以不同輸入得同一訊息)`, function() {
        let ra = withFS({ sptHBF2017: { 2: '' } }, () => calc(layers(b4), ms2))
        let rb = withFS({ sptHBF2017: { 5.5: '' } }, () => calc(layers([[0, 3], [3, 5.5], [5.5, 9], [9, 10.5]]).map((v) => ({ ...v, N60: v.N60 + 3, FC: 33 })), ms2))
        assert.strictEqual(ra[1].err, msg)
        assert.ok(rb[1].err === undefined || rb[1].err === '', '第1層(其上)不記訊息')
        assert.strictEqual(rb[2].err, msg)
        assert.strictEqual(rb[3].err, msg)
        assert.ok(!/\d/.test(msg.replace(/sptHBF2017/g, '').replace(/H1PL/g, '').replace('20 m', '')), `訊息不含數字(方法名、欄位名H1PL與固定之20 m除外): ${msg}`)
    })

    //列原有之err保留於前, 已含訊息者不重複
    it(`列原有之 err 保留於前並以', '接訊息; 已含該訊息者不重複加入`, function() {
        let rows = layers(b4)
        rows[2].err = '既有'
        rows[3].err = `${msg}, 後綴`
        let r = withFS({ sptHBF2017: { 4: '' } }, () => calc(rows, ms2))
        assert.strictEqual(r[2].err, `既有, ${msg}`)
        assert.strictEqual(r[3].err, `${msg}, 後綴`)
    })

    //多方法: 各方法各自之第一個無法評估之層; 訊息依方法順序, 於該方法之層起才有
    it(`兩方法於不同層起為'': 訊息依方法順序加入, 各自自其層起; 另一方法之 PL 同預言機`, function() {
        let r = withFS({ sptHBF2017: { 4: '' }, sptNCEER: { 2: '' } }, () => calc(layers(b4), ms2))
        let m1 = refPlMsg('sptHBF2017')
        let m2 = refPlMsg('sptNCEER')
        assert.ok(r[0].err === undefined || r[0].err === '')
        assert.strictEqual(r[1].err, m2)
        assert.strictEqual(r[2].err, `${m1}, ${m2}`)
        assert.strictEqual(r[3].err, `${m1}, ${m2}`)
        for (let i = 0; i < 4; i++) {
            assert.strictEqual(r[i].err ?? '', refRowErr(r, i, ms2, ''))
        }
        assert.ok(typeof r[1]['sptHBF2017-PL'] === 'number' && r[2]['sptHBF2017-PL'] === '')
        assert.ok(typeof r[0]['sptNCEER-PL'] === 'number' && r[1]['sptNCEER-PL'] === '')
    })

    //R8-5: 受影響方法以外之欄位(他方法之全部欄位、共同欄位)不變
    it(`他方法(sptNCEER)之全部欄位與共同欄位, 同未改FS(自然計算)之結果`, function() {
        let nat = calc(layers(b4), ms2)
        let r = withFS({ sptHBF2017: { 2: '' } }, () => calc(layers(b4), ms2))
        for (let i = 0; i < 4; i++) {
            for (let k of Object.keys(nat[i])) {
                if (k.startsWith('sptHBF2017-') || k === 'err') {
                    continue
                }
                assert.ok(Object.is(nat[i][k], r[i][k]), `第${i}層 ${k}: 自然[${nat[i][k]}] 改FS後[${r[i][k]}]`)
            }
        }
    })

})


describe(`unit-liqPlUnevaluable: 中點深度大於20m之土層FS為''不影響(R8-3), 20m(含)以內者為無法評估`, function() {

    let msg = refPlMsg('sptHBF2017')

    //(iv) 20m下之層FS為'': 中點深度21m之層(起始深度20)FS為'', 無影響; 其上層之PL、H1PL為數字, 不記訊息
    it(`(iv) 中點深度21m之層FS為'': 全部層 PL、H1PL 為數字(同該層FS為10時), 不記訊息`, function() {
        let bounds = [[0, 10], [10, 20], [20, 22]]
        let r = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 20: '' } }, () => calc(layers(bounds), ms2))
        //前提: 第2層之FS為''且其中點深度為21m(>20)
        assert.strictEqual(r[2]['sptHBF2017-FS'], '')
        assert.strictEqual(r[2].depth, 21)
        //PL: 第0層F=0.5, W=10-0.5*5=7.5, Δz=10 -> 37.5; 第1層F=0.2, W=10-0.5*15=2.5, Δz=10 -> 5; 累計42.5; 第2層(>20m)不入累積
        assert.ok(close(r[0]['sptHBF2017-PL'], 37.5), `${r[0]['sptHBF2017-PL']}`)
        assert.ok(close(r[1]['sptHBF2017-PL'], 42.5), `${r[1]['sptHBF2017-PL']}`)
        assert.ok(close(r[2]['sptHBF2017-PL'], 42.5), `第2層PL(20m下不入累積): ${r[2]['sptHBF2017-PL']}`)
        for (let i = 0; i < 3; i++) {
            assert.ok(['A', 'B1', 'B2', 'B3', 'C'].includes(r[i]['sptHBF2017-H1PL']), `第${i}層H1PL: ${r[i]['sptHBF2017-H1PL']}`)
            assert.ok(r[i].err === undefined || String(r[i].err).indexOf(msg) < 0, `第${i}層不得記訊息`)
        }
    })

    //界線: 中點深度恰20m之層為無法評估(20m內含20m); 中點深度20.1m者不是
    it(`界線: 中點深度恰20m之層FS為'' -> 自該層起為''; 中點深度20.1m之層FS為'' -> 無影響`, function() {
        let rIn = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 19: '' } }, () => calc(layers([[0, 10], [10, 19], [19, 21]]), ms2))
        assert.strictEqual(rIn[2].depth, 20)
        assert.strictEqual(rIn[2]['sptHBF2017-FS'], '')
        assert.ok(typeof rIn[1]['sptHBF2017-PL'] === 'number')
        assert.strictEqual(rIn[2]['sptHBF2017-PL'], '', '中點深度恰20m: 無法評估')
        assert.strictEqual(rIn[2]['sptHBF2017-H1PL'], '')
        assert.strictEqual(rIn[2].err, msg)

        let rOut = withFS({ sptHBF2017: { 0: 0.5, 10: 0.8, 19.9: '' } }, () => calc(layers([[0, 10], [10, 19.9], [19.9, 20.3]]), ms2))
        assert.ok(rOut[2].depth > 20 && rOut[2].depth < 20.2, `${rOut[2].depth}`)
        assert.strictEqual(rOut[2]['sptHBF2017-FS'], '')
        assert.ok(typeof rOut[2]['sptHBF2017-PL'] === 'number', '中點深度大於20m: 不影響')
        assert.ok(rOut[2].err === undefined || String(rOut[2].err).indexOf(msg) < 0)
    })

    //20m內之層為'' 且 20m下亦為'': 仍自20m內之層起
    it(`20m內與20m下之層皆為'': 自20m內之第一個''層起`, function() {
        let r = withFS({ sptHBF2017: { 10: '', 20: '' } }, () => calc(layers([[0, 10], [10, 20], [20, 22]]), ms2))
        assert.ok(typeof r[0]['sptHBF2017-PL'] === 'number')
        assert.strictEqual(r[1]['sptHBF2017-PL'], '')
        assert.strictEqual(r[2]['sptHBF2017-PL'], '')
        //R8-2: 該層起各列(含中點深度21m之列, 其本身FS為''而不屬無法評估之起點, 但其上已有無法評估之層)皆記固定訊息; 其上之層不記
        assert.ok(r[0].err === undefined || String(r[0].err).indexOf(msg) < 0, '其上之層不記訊息')
        assert.strictEqual(r[1].err, msg, '起點之層')
        assert.strictEqual(r[2].err, msg, '起點之層以下(中點深度21m)之列仍記訊息')
    })

    //中點深度非有限(起訖深度各約1e308使相加溢位為Infinity): FS為''(depth非數字), 該層無法評估, 不得被當成中點深度>20m之非液化層而保留PL=0
    it(`中點深度溢位為Infinity之層: 視為無法評估(PL、H1PL 為''並記訊息), 不當成中點深度大於20m之非液化層`, function() {
        let rows = [{ depthStart: 1e308, depthEnd: 1.1e308, rsat: 19, rd: 17, N60: 9, FC: 12, PI: 4, soilClassification: 'SM' }]
        let r = calc(rows, ['sptHBF2017'])
        assert.strictEqual(r[0].depth, Infinity, '前提: 中點深度溢位為Infinity')
        assert.strictEqual(r[0]['sptHBF2017-FS'], '', '前提: FS為空字串')
        assert.strictEqual(r[0]['sptHBF2017-PL'], '')
        assert.strictEqual(r[0]['sptHBF2017-H1PL'], '')
        assert.ok(String(r[0].err).indexOf(msg) >= 0, `err[${r[0].err}]`)
    })

})


describe(`unit-liqPlUnevaluable: 自然輸入(非替身)之無法計算層與下游(R8-1、R8-6)`, function() {

    //N60非數字使FS為'': 以公開流程驗, 不經替身
    it(`某層N60為'x'(各方法之FS為''): 該層起各方法 PL、H1PL 為'', 每方法一則訊息`, function() {
        let rows = layers(b4)
        rows[2].N60 = 'x'
        let r = calc(rows, ms2)
        for (let m of ms2) {
            assert.strictEqual(r[2][`${m}-FS`], '', `前提: ${m} 第2層FS為''`)
            assert.ok(typeof r[1][`${m}-FS`] === 'number' && typeof r[3][`${m}-FS`] === 'number', `前提: ${m} 其餘層FS為數字`)
            assert.ok(typeof r[0][`${m}-PL`] === 'number' && typeof r[1][`${m}-PL`] === 'number', `${m} 其上之層PL為數字`)
            assert.strictEqual(r[2][`${m}-PL`], '')
            assert.strictEqual(r[3][`${m}-PL`], '', `${m} 其下之層(FS為數字)PL亦為''`)
            assert.strictEqual(r[3][`${m}-H1PL`], '')
        }
        assert.strictEqual(r[1].err === undefined || r[1].err === '', true)
        assert.strictEqual(r[2].err, ms2.map((m) => refPlMsg(m)).join(', '))
        assert.strictEqual(r[3].err, r[2].err)
    })

    //下游: 臨界PGA讀最下列之 -PL、-H1PL, 為''者記'錯誤'
    it(`calcLiquefactionSptForCriticalPga: 某層N60為'x'之方法, -PL-state、-H1PL-state 為'錯誤'(msg 指出值為空), failurePGA 為 pgaMax; 全層可算者維持原判定`, function() {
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
        //前提: 全層可算者 PL、H1PL 之state不是'錯誤'(有鑑別力)
        assert.notStrictEqual(a['sptHBF2017-PL-state'], '錯誤')
        assert.notStrictEqual(a['sptHBF2017-H1PL-state'], '錯誤')
        assert.strictEqual(b['sptHBF2017-PL-state'], '錯誤')
        assert.strictEqual(b['sptHBF2017-PL-msg'], '欄位(sptHBF2017-PL)的液化潛勢值()非數字')
        assert.strictEqual(b['sptHBF2017-PL-failurePGA'], 2)
        assert.strictEqual(b['sptHBF2017-H1PL-state'], '錯誤')
        assert.strictEqual(b['sptHBF2017-H1PL-msg'], `欄位(sptHBF2017-H1PL)的顯著液化破壞之可能性值()非['A','B1','B2','B3','C']`)
        assert.strictEqual(b['sptHBF2017-H1PL-failurePGA'], 2)
    })

})
