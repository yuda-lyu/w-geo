/* eslint-disable no-new-wrappers -- 刻意以包裝物件(new Number)作無效輸入樣本 */
import assert from 'assert'
import * as numLib from '../src/lib/_num.mjs'
import { pickData } from '../src/_share.mjs'
import buildInterpFun from '../src/buildInterpFun.mjs'
import buildSvsAndSvps from '../src/buildSvsAndSvps.mjs'
import calcClassifyUscs from '../src/calcClassifyUscs.mjs'
import { basic, stress, calcCptCore } from '../src/calcCpt.mjs'
import { simplifyRobertson1986, simplifyRobertson1990, simplifyRobertson2009, simplifyRamsey } from '../src/calcCptClassify.mjs'
import calcCptUnitWeight from '../src/calcCptUnitWeight.mjs'
import calcCptVelocityShear from '../src/calcCptVelocityShear.mjs'
import calcDepthByDepthStartEnd from '../src/calcDepthByDepthStartEnd.mjs'
import { calcDepthMaxCeil, calcDepthMinFloor, calcDepthMax, calcDepthMin } from '../src/calcDepthMaxMin.mjs'
import calcDepthStartEndByConnect from '../src/calcDepthStartEndByConnect.mjs'
import calcDepthStartEndByDepth from '../src/calcDepthStartEndByDepth.mjs'
import calcDepthStartEndByGroup from '../src/calcDepthStartEndByGroup.mjs'
import calcEstmOcr from '../src/calcEstmOcr.mjs'
import calcEstmRelativeDensity from '../src/calcEstmRelativeDensity.mjs'
import calcEstmVerticalStress from '../src/calcEstmVerticalStress.mjs'
import calcLayersByCompress from '../src/calcLayersByCompress.mjs'
import calcLayersByMerge from '../src/calcLayersByMerge.mjs'
import calcLiquefactionExtractErr from '../src/calcLiquefactionExtractErr.mjs'
import calcPropInterfaceFrictionAngle from '../src/calcPropInterfaceFrictionAngle.mjs'
import calcRelaPlasticity from '../src/calcRelaPlasticity.mjs'
import checkDepth from '../src/checkDepth.mjs'
import checkDepthStartEnd from '../src/checkDepthStartEnd.mjs'
import checkVerticalStress from '../src/checkVerticalStress.mjs'
import complementDepthData from '../src/complementDepthData.mjs'
import cutByDepthStartEnd from '../src/cutByDepthStartEnd.mjs'
import dtEstmOcr from '../src/dtEstmOcr.mjs'
import dtEstmRelativeDensity from '../src/dtEstmRelativeDensity.mjs'
import dtIntrpPsdBySize from '../src/dtIntrpPsdBySize.mjs'
import estmOcr from '../src/estmOcr.mjs'
import estmRelativeDensity from '../src/estmRelativeDensity.mjs'
import groupByDepthStartEnd from '../src/groupByDepthStartEnd.mjs'
import { intrpDefPp, intrpDefSvSvp } from '../src/intrpDefParam.mjs'
import intrpPsdBySize from '../src/intrpPsdBySize.mjs'
import mergeByDepthStartEnd from '../src/mergeByDepthStartEnd.mjs'
import relaPlasticity from '../src/relaPlasticity.mjs'
import relaPorous from '../src/relaPorous.mjs'
import relaPsdContent from '../src/relaPsdContent.mjs'
import sepDepthStartEndByDepth from '../src/sepDepthStartEndByDepth.mjs'
import smoothDepthByKey from '../src/smoothDepthByKey.mjs'


//判定規格(主控跨套件規格「輸入參數之檢測機制」):
//  N2(函數之位置參數): 有效數字 = finite之number, 或trim後為十進位且finite、非下溢之字串; 其餘無效, 沿各函數原通道(拋錯或回null)
//  N1(資料欄位): 有效數字轉為number; 其餘字串視為原始標記保留; 皆非者走該站原有之非數字分支
//  '0x10'、'Infinity'、'1e400'、'1e-400'、'0b1'、NaN、±Infinity、布林、包裝物件皆非有效數字


//NOT_NUM, 舊判定(isnum)視為數字而新規格視為非數字之字串
let NOT_NUM = ['0x10', 'Infinity', '1e400']

//BAD_ARG, N2無效之位置參數樣本
let BAD_ARG = ['0x10', 'Infinity', '1e400', '1e-400', '0b1', NaN, Infinity, -Infinity, true, null, undefined, '', ' ', new Number(5), [5], 'abc']


//norm, 將輸入值之各種出現(原值、字串片段)換成'<X>', 使兩個不同非數字輸入之結果可比較
let norm = (v, bad, token = String(bad)) => {
    let go = (o) => {
        if (Object.is(o, bad)) {
            return '<X>'
        }
        if (typeof o === 'string') {
            return o.split(token).join('<X>')
        }
        if (Array.isArray(o)) {
            return o.map(go)
        }
        if (o !== null && typeof o === 'object') {
            let r = {}
            for (let k of Object.keys(o)) {
                r[k] = go(o[k])
            }
            return r
        }
        return o
    }
    return go(v)
}


//outcome, 執行run並回傳{ok}或{err}, 另記console.log之呼叫次數(dt*函數拋錯前會先印出dt, 次數可區分是哪一道檢查擋下)
let outcome = (run) => {
    let nlog = 0
    let _log = console.log
    console.log = () => {
        nlog++
    }
    try {
        return { ok: run(), nlog }
    }
    catch (err) {
        return { err: err.message, nlog }
    }
    finally {
        console.log = _log
    }
}


//sameAsText, 規格: 非有效數字之輸入, 處置須與非數字字串'abc'完全相同(同一分支、同一訊息格式、同一輸出)
let sameAsText = (run, bads = NOT_NUM) => {
    let ref = norm(outcome(() => run('abc')), 'abc')
    for (let bad of bads) {
        let r = norm(outcome(() => run(bad)), bad)
        assert.deepStrictEqual(r, ref, `輸入[${String(bad)}]須與非數字字串走同一分支`)
    }
}


describe(`unit-numJudge: 共用判定函數`, function() {

    //N1/N2: toFinNum回有效數字或null
    it('toFinNum: 有效數字(含前後空白、科學記號、-0)回number', function() {
        let { toFinNum } = numLib
        assert.strictEqual(toFinNum(5), 5)
        assert.strictEqual(toFinNum('5'), 5)
        assert.strictEqual(toFinNum(' 5 '), 5)
        assert.strictEqual(toFinNum('5e0'), 5)
        assert.strictEqual(toFinNum('5.0'), 5)
        assert.strictEqual(Object.is(toFinNum(-0), -0), true)
        assert.strictEqual(Object.is(toFinNum('-0'), -0), true)
    })

    it('toFinNum: 非有效數字回null', function() {
        let { toFinNum } = numLib
        for (let v of ['0x10', 'Infinity', '-Infinity', '1e400', '1e-400', '0b1', NaN, Infinity, -Infinity, true, false, null, undefined, '', ' ', new Number(5), [5], {}, 'abc']) {
            assert.strictEqual(toFinNum(v), null, `[${String(v)}]非有效數字`)
        }
    })

    //N1: 有效數字回{num}, 原始字串回{marker}(含''), 其餘回null
    it('toNumOrMarker: 有效數字回num, 原始字串回marker, 非字串非有效數字回null', function() {
        let { toNumOrMarker } = numLib
        assert.deepStrictEqual(toNumOrMarker(5), { num: 5 })
        assert.deepStrictEqual(toNumOrMarker(' 5 '), { num: 5 })
        for (let s of ['0x10', 'Infinity', '1e400', 'NP', '-', '', ' ']) {
            assert.deepStrictEqual(toNumOrMarker(s), { marker: s })
        }
        for (let v of [NaN, Infinity, -Infinity, null, undefined, true, {}, [5], new Number(5)]) {
            assert.strictEqual(toNumOrMarker(v), null, `[${String(v)}]不是數字也不是原始字串`)
        }
    })

})


describe(`unit-numJudge: 位置參數(N2)`, function() {

    //N2: 無效值沿原通道拋「invalid <名>: must be a valid number」(V19固定句型, 訊息不帶輸入值)
    let ckThrow = (run, name) => {
        for (let bad of BAD_ARG) {
            assert.throws(() => run(bad), { message: `invalid ${name}: must be a valid number` }, `[${String(bad)}]`)
        }
    }

    //B01~B02: estmOcr之compressiveStrength與svp
    it('estmOcr: compressiveStrength、svp無效即拋錯', function() {
        ckThrow((v) => estmOcr(v, 100), 'compressiveStrength')
        ckThrow((v) => estmOcr(50, v), 'svp')
    })

    //B05: estmRelativeDensity之rd、rdMin、rdMax
    it('estmRelativeDensity: rd、rdMin、rdMax無效即拋錯', function() {
        ckThrow((v) => estmRelativeDensity(v, 14, 18), 'rd')
        ckThrow((v) => estmRelativeDensity(16, v, 18), 'rdMin')
        ckThrow((v) => estmRelativeDensity(16, 14, v), 'rdMax')
    })

    it('checkVerticalStress: v、depth無效即拋錯', function() {
        ckThrow((v) => checkVerticalStress(v, 1, 'kPa'), 'v')
        ckThrow((v) => checkVerticalStress(20, v, 'kPa'), 'depth')
    })

    //B07~B08: cutByDepthStartEnd之depthStart、depthEnd
    it('cutByDepthStartEnd: depthStart、depthEnd無效即拋錯', function() {
        let rows = [{ depth: 5 }, { depth: 15 }]
        ckThrow((v) => cutByDepthStartEnd(rows, v, 10), 'depthStart')
        ckThrow((v) => cutByDepthStartEnd(rows, 0, v), 'depthEnd')
    })

    //B06: intrpDefParam之depth無效回null(原通道)
    it('intrpDefPp、intrpDefSvSvp: depth無效回null', function() {
        for (let bad of BAD_ARG) {
            assert.strictEqual(intrpDefPp(bad), null, `intrpDefPp[${String(bad)}]`)
            assert.strictEqual(intrpDefSvSvp(bad), null, `intrpDefSvSvp[${String(bad)}]`)
        }
    })

    it('intrpPsdBySize: psizes無效與非數字字串同一通道', function() {
        let pfss = [{ size: 0.075, fraction: 20 }, { size: 4.75, fraction: 80 }, { size: 19, fraction: 100 }]
        sameAsText((v) => intrpPsdBySize(pfss, v))
    })

    it('dtIntrpPsdBySize: 無效之psizes與非數字字串同一通道(改用預設清單)', function() {
        let dt = { GSD: [0.075, 4.75, 19], GSP: [20, 80, 100] }
        sameAsText((v) => dtIntrpPsdBySize(dt, v, { useShowLog: false }))
    })

    //B09: relaPlasticity('0x10',10,'')之LL視為未給
    it('relaPlasticity: LL、PI、PL、WC非有效數字視為未給', function() {
        sameAsText((v) => relaPlasticity(v, 10, 20))
        sameAsText((v) => relaPlasticity(30, v, 20))
        sameAsText((v) => relaPlasticity(30, 10, v))
        sameAsText((v) => relaPlasticity(30, 10, 20, v))
        let r = outcome(() => relaPlasticity('0x10', 10, '')).ok
        assert.strictEqual(r.LL, null)
        assert.strictEqual(r.PL, null)
        assert.strictEqual(r.PI, 10)
    })

    //LI、CI: LL、PL、PI、WC皆有效且PI大於0才算; PI為0(LL=PL)不算且不拋錯(算了會除以0)
    it('relaPlasticity: LL、PL、PI、WC皆有效且PI大於0時算LI、CI', function() {
        //參數順序(LL, PI, PL, WC)
        let r = relaPlasticity(45, 20, 25, 30)
        assert.strictEqual(r.LI, 0.25) //(WC-PL)/PI
        assert.strictEqual(r.CI, 0.75) //(LL-WC)/PI
        //PI為大於0之小值(0.5)仍算
        let rs = relaPlasticity(30.5, null, 30, 30.25)
        assert.strictEqual(rs.PI, 0.5)
        assert.strictEqual(rs.LI, 0.5)
        assert.strictEqual(rs.CI, 0.5)
        //LL等於PL(反算PI為0)不算LI、CI, 不拋錯
        let r0 = outcome(() => relaPlasticity(30, null, 30, 30))
        assert.ok('ok' in r0)
        assert.strictEqual(r0.ok.PI, 0)
        assert.strictEqual(r0.ok.LI, null)
        assert.strictEqual(r0.ok.CI, null)
        //PL、PI皆未能求得時不算
        let rn = relaPlasticity(45, null, null, 30)
        assert.strictEqual(rn.LI, null)
        assert.strictEqual(rn.CI, null)
    })

    it('relaPorous: rd、rsat、GS、e非有效數字視為未給', function() {
        sameAsText((v) => relaPorous(v, 19, 2.7, null))
        sameAsText((v) => relaPorous(16, v, 2.7, null))
        sameAsText((v) => relaPorous(16, 19, v, null))
        sameAsText((v) => relaPorous(16, 19, null, v))
    })

    //B10: relaPsdContent('Infinity',10,10,10)之ctGravel視為未給, 不相加
    it('relaPsdContent: 任一成分非有效數字, 該組不相加並保留原值', function() {
        sameAsText((v) => relaPsdContent(v, 10, 10, 10))
        sameAsText((v) => relaPsdContent(10, v, 10, 10))
        sameAsText((v) => relaPsdContent(10, 10, v, 10))
        sameAsText((v) => relaPsdContent(10, 10, 10, v))
        let r = relaPsdContent('Infinity', 10, 10, 10)
        assert.strictEqual(r.ctGravel, 'Infinity')
        assert.strictEqual(r.ctCoarse, null)
        assert.strictEqual(r.ctFine, 20)
    })

    //N2: 非有限之interval視為未給, 取預設0.1(原行為: 非number取預設)
    it('calcDepthMaxCeil、calcDepthMinFloor: interval非有限數取預設', function() {
        for (let bad of [NaN, Infinity, -Infinity, null, undefined]) {
            assert.strictEqual(calcDepthMaxCeil(1.23, bad), calcDepthMaxCeil(1.23, 0.1), `ceil[${String(bad)}]`)
            assert.strictEqual(calcDepthMinFloor(1.23, bad), calcDepthMinFloor(1.23, 0.1), `floor[${String(bad)}]`)
        }
    })

    //interval收有效數字(有限數或十進位字串), 字串轉number後使用(主控裁示, 排程第1070項b輪批2b); 非有效數字之字串('0x10'、'1e400'、'abc'、'')仍取預設
    it('calcDepthMaxCeil、calcDepthMinFloor: interval為十進位數字字串轉number使用', function() {
        for (let s of ['0.5', ' 0.5 ', '5e-1', '.5']) {
            assert.strictEqual(calcDepthMaxCeil(1.23, s), calcDepthMaxCeil(1.23, 0.5), `ceil[${s}]`)
            assert.strictEqual(calcDepthMinFloor(1.23, s), calcDepthMinFloor(1.23, 0.5), `floor[${s}]`)
        }
        //對照: 0.5與預設0.1之結果不同, 使上列比對非空比對
        assert.notStrictEqual(calcDepthMaxCeil(1.23, 0.5), calcDepthMaxCeil(1.23, 0.1))
        assert.notStrictEqual(calcDepthMinFloor(1.23, 0.5), calcDepthMinFloor(1.23, 0.1))
        for (let s of ['0x10', '1e400', 'Infinity', 'abc', '', ' ', new Number(0.5)]) {
            assert.strictEqual(calcDepthMaxCeil(1.23, s), calcDepthMaxCeil(1.23, 0.1), `ceil[${String(s)}]`)
            assert.strictEqual(calcDepthMinFloor(1.23, s), calcDepthMinFloor(1.23, 0.1), `floor[${String(s)}]`)
        }
    })

})


describe(`unit-numJudge: 資料欄位(N1)`, function() {

    it('pickData: 非有效數字回null', function() {
        sameAsText((v) => pickData({ depth: v }, 'depth'))
    })

    it('basic: depth、qc、fs、u2非有效數字為null', function() {
        for (let k of ['depth', 'qc', 'fs', 'u2']) {
            sameAsText((v) => basic([{ depth: 5, qc: 1, fs: 0.01, u2: 0.1, [k]: v }]))
        }
    })

    it('stress: u2、depth非有效數字走非數字分支, 回呼回傳非有限數之sv、u0不計svp', function() {
        let intrpSv = () => ({ sv: 0.1 })
        let intrpU0 = () => 0.05
        sameAsText((v) => stress([{ depth: 5, u2: v }], { intrpSv, intrpU0 }))
        sameAsText((v) => stress([{ depth: v, u2: 0.1 }], { intrpSv, intrpU0 }))
        sameAsText((v) => stress([{ depth: 5, u2: 0.1 }], { intrpSv: () => ({ sv: v }), intrpU0 }))
        sameAsText((v) => stress([{ depth: 5, u2: 0.1 }], { intrpSv, intrpU0: () => v }))
        let r = stress([{ depth: 5 }], { intrpSv: () => ({ sv: NaN }), intrpU0 })
        assert.strictEqual(r[0].svp, null)
        let r2 = stress([{ depth: 5 }], { intrpSv, intrpU0: () => NaN })
        assert.strictEqual(r2[0].svp, null)
        //回呼回傳之sv、u0為有效數字字串: 轉number後計入svp
        let r3 = stress([{ depth: 5 }], { intrpSv: () => ({ sv: '0.1' }), intrpU0: () => ' 0.05 ' })
        assert.deepStrictEqual([r3[0].sv, r3[0].u0, r3[0].svp], [0.1, 0.05, 0.05])
    })

    it('calcCptCore: 各量測欄非有效數字走非數字分支', function() {
        let dt = { depth: 5, sv: 0.1, svp: 0.05, qc: 5, fs: 0.05, u0: 0.05, u2: 0.06, coe_a: 0.75 }
        let opt = { unitSvSvp: 'MPa' }
        for (let k of ['depth', 'sv', 'svp', 'qc', 'fs', 'u0', 'u2']) {
            sameAsText((v) => calcCptCore({ ...dt, [k]: v }, opt))
        }
    })

    it('calcCptCore: coe_a非有效數字拋原訊息', function() {
        let dt = { depth: 5, sv: 0.1, svp: 0.05, qc: 5, fs: 0.05, u0: 0.05, u2: 0.06 }
        for (let bad of NOT_NUM) {
            assert.throws(() => calcCptCore({ ...dt, coe_a: bad }, { unitSvSvp: 'MPa' }), { message: `invalid coe_a: must be a valid number` })
        }
    })

    it('calcCptUnitWeight: 起訖深度與coe_a非有效數字走非數字分支', function() {
        let opt = { unitSvSvp: 'MPa', method: 'Robertson(1986)', rsatIni: 19.5, keyDepth: 'dc', keyDepthStart: 'ds', keyDepthEnd: 'de' }
        let row = { qc: 5, fs: 0.05, u2: 0.06, coe_a: 0.75 }
        //有中點深度而無起訖深度時反推起訖, 中點深度非有效即不反推
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, dc: v }, { ...row, depth: 2, dc: 2 }], opt))
        //有起訖深度而無中點深度時計算中點, 起訖深度非有效即不計
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, ds: v, de: 1.5 }, { ...row, depth: 2, ds: 1.5, de: 2.5 }], opt))
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, ds: 0.5, de: v }, { ...row, depth: 2, ds: 1.5, de: 2.5 }], opt))
        //後續樣本之起訖深度非有效拋原訊息
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, ds: 0.5, de: 1.5 }, { ...row, depth: 2, ds: v, de: 2.5 }], opt))
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, ds: 0.5, de: 1.5 }, { ...row, depth: 2, ds: 1.5, de: v }], opt))
        //coe_a
        sameAsText((v) => calcCptUnitWeight([{ ...row, depth: 1, dc: 1, coe_a: v }], opt))
        //起訖深度為有效數字字串: 轉number計算中點深度
        let dcOf = calcCptUnitWeight([{ ...row, depth: 1, ds: '0.5', de: ' 1.5 ' }, { ...row, depth: 2, ds: 1.5, de: 2.5 }], opt).map((x) => x.dc)
        assert.deepStrictEqual(dcOf, [1, 2])
        //後續樣本之起訖深度非有效數字: 原訊息(未帶值)
        let msg = (rows) => outcome(() => calcCptUnitWeight(rows, opt)).err
        for (let bad of ['abc', ...NOT_NUM]) {
            assert.strictEqual(msg([{ ...row, depth: 1, ds: 0.5, de: 1.5 }, { ...row, depth: 2, ds: bad, de: 2.5 }]), '第 1 樣本的起始深度[ds]或結束深度[de]非數字', `ds[${bad}]`)
            assert.strictEqual(msg([{ ...row, depth: 1, ds: 0.5, de: 1.5 }, { ...row, depth: 2, ds: 1.5, de: bad }]), '第 1 樣本的起始深度[ds]或結束深度[de]非數字', `de[${bad}]`)
            //有起訖深度而結束深度非有效: 該端以0計, 記入非有效數字與大於結束深度之訊息
            assert.strictEqual(msg([{ ...row, depth: 1, dc: 1, ds: 0.5, de: bad }]), `invalid rows[0].de: must be a valid number; invalid rows[0].ds: must be <= rows[0].de`, `de[${bad}]`)
        }
        //中點深度非有效數字而未給起訖深度: 無從反推, 起訖皆記非有效數字(未帶值)
        assert.strictEqual(msg([{ ...row, depth: 1, dc: 'abc' }]), 'invalid rows[0].ds: must be a valid number; invalid rows[0].de: must be a valid number')
        //只給結束深度時起始深度記非有效數字(中點深度有效與否皆同)
        for (let dc of ['abc', 1]) {
            assert.strictEqual(msg([{ ...row, depth: 1, dc, de: 1.5 }]), 'invalid rows[0].ds: must be a valid number', `dc[${dc}]`)
        }
    })

    //mutcheck存活變異補案: 預設鍵名(depth、depthStart、depthEnd)且只給起訖深度時, 中點深度須由起訖(含十進位字串)計算後供後續深度用量(u0、sv、svp)
    it('calcCptUnitWeight: 預設鍵名只給起訖深度時, 中點深度由起訖計算, 結果同直接給中點深度', function() {
        let opt = { unitSvSvp: 'MPa', method: 'Robertson(1986)', rsatIni: 19.5 }
        let row = { qc: 5, fs: 0.05, u2: 0.06, coe_a: 0.75 }
        let pick = (rs) => rs.map((x) => [x.depth, x.u0, x.sv, x.svp])
        let a = calcCptUnitWeight([{ ...row, depthStart: '0.5', depthEnd: ' 1.5 ' }, { ...row, depthStart: 1.5, depthEnd: 2.5 }], opt)
        let b = calcCptUnitWeight([{ ...row, depth: 1, depthStart: 0.5, depthEnd: 1.5 }, { ...row, depth: 2, depthStart: 1.5, depthEnd: 2.5 }], opt) //三者皆給則照用, 不計算
        assert.deepStrictEqual(a.map((x) => x.depth), [1, 2])
        assert.deepStrictEqual(pick(a), pick(b))
        //鑑別力前提: 中點深度之不同取值使u0不同(否則上列斷言無從區分)
        assert.notStrictEqual(a[0].u0, a[1].u0)
    })

    //各方法讀_Ic、qc、_svp、fs、qnet、qt、depth, 非有效數字者該方法不計算(depth例外: 沿原分支以0計, 既有行為)
    it('calcCptVelocityShear: 各方法之輸入欄非有效數字走非數字分支', function() {
        let base = { qc: 5, _svp: 0.05, fs: 0.05, qnet: 4.9, qt: 5, depth: 5 }
        let methods = [
            ['Baldi(1989) for sand', 2, ['_Ic', 'qc', '_svp']],
            ['Hegazy and Mayne(1995) by svp for sand', 2, ['_Ic', 'qc', '_svp']],
            ['Hegazy and Mayne(1995) by fs for sand', 2, ['_Ic', 'qc', 'fs']],
            ['Robertson(2009) for sand', 2, ['_Ic', 'qnet']],
            ['Sinotech(2023) for sand', 2, ['_Ic', 'qt', 'depth']],
            ['Hegazy and Mayne(1995) by fs for clay', 3, ['_Ic', 'qc', 'fs']],
            ['Mayne & Rix(1995) for clay', 3, ['_Ic', 'qc']],
            ['Mayne(2006) for clay', 3, ['_Ic', 'fs']],
            ['Sinotech(2023) for clay', 3, ['_Ic', 'qt', 'depth']],
            ['Hegazy and Mayne(1995) for all', 2, ['qc', 'fs']],
            ['Andrus(2007) for Holocene soil', 2, ['_Ic', 'qt', 'depth']],
            ['Andrus(2007) for Pleistocene soil', 2, ['_Ic', 'qt', 'depth']],
        ]
        for (let [method, ic, keys] of methods) {
            let opt = { unitSvSvp: 'MPa', method }
            let rows = [{ ...base, _Ic: ic }]
            assert.ok(Number.isFinite(calcCptVelocityShear(rows, opt)[0].vs), `${method}有效輸入須算出vs`)
            for (let k of keys) {
                sameAsText((v) => calcCptVelocityShear([{ ...base, _Ic: ic, [k]: v }], opt))
            }
            //depth非有效數字沿原分支以0計: 與depth=0同結果(且不同於depth=1, 以此區分預設值0)
            if (keys.includes('depth')) {
                let at = (d) => calcCptVelocityShear([{ ...base, _Ic: ic, depth: d }], opt)[0].vs
                for (let bad of ['abc', ...NOT_NUM]) {
                    assert.strictEqual(at(bad), at(0), `${method} depth[${bad}]`)
                }
                assert.notStrictEqual(at(1), at(0), `${method}須能區分depth=0與1`)
            }
        }
    })

    it('simplify*: 分類碼非有效數字視為無分類', function() {
        let funs = [simplifyRobertson1986, simplifyRobertson1990, simplifyRobertson2009, simplifyRamsey]
        for (let fun of funs) {
            sameAsText((v) => fun(v, 7), ['0x1', '0x3', 'Infinity'])
            sameAsText((v) => fun(1, v, { fsFirst: false }), ['0x8', 'Infinity'])
        }
    })

    //B02: depth欄位非有效數字
    it('calcDepthMax、calcDepthMin: 各深度欄非有效數字不採計', function() {
        for (let k of ['depth', 'depthStart', 'depthEnd']) {
            sameAsText((v) => calcDepthMax([{ depth: 1 }, { [k]: v }]))
            sameAsText((v) => calcDepthMin([{ depth: 30 }, { [k]: v }]))
        }
    })

    it('calcDepthByDepthStartEnd: 起訖深度非有效數字拋原訊息', function() {
        sameAsText((v) => calcDepthByDepthStartEnd([{ depthStart: v, depthEnd: 20 }]))
        sameAsText((v) => calcDepthByDepthStartEnd([{ depthStart: 0, depthEnd: v }]))
    })

    //mutcheck存活變異補案: 排序鍵須為轉成number之起始深度(字串'10'與'9'依數值而非字典序; 起始深度相同者維持原順序)
    it('calcDepthByDepthStartEnd: 依起始深度之數值遞增排序(十進位字串依數值, 同值維持原順序)', function() {
        let rs = calcDepthByDepthStartEnd([
            { depthStart: '10', depthEnd: 12, tag: 'c' },
            { depthStart: ' 9 ', depthEnd: 10, tag: 'b' },
            { depthStart: 2, depthEnd: '9', tag: 'a' },
            { depthStart: 2, depthEnd: 3, tag: 'a2' },
        ])
        assert.deepStrictEqual(rs.map((v) => v.tag), ['a', 'a2', 'b', 'c'])
        assert.deepStrictEqual(rs.map((v) => v.depth), [5.5, 2.5, 9.5, 11])
    })

    it('calcDepthStartEndByConnect: 依起始深度之數值遞增排序(十進位字串依數值而非字典序)', function() {
        let rs = calcDepthStartEndByConnect([
            { depthStart: '10', depthEnd: 12, tag: 'c' },
            { depthStart: ' 9 ', depthEnd: 10, tag: 'b' },
            { depthStart: 2, depthEnd: '9', tag: 'a' },
        ])
        assert.deepStrictEqual(rs.map((v) => v.tag), ['a', 'b', 'c'])
    })

    //mutcheck存活變異補案: 以中點深度排序之函數族, 輸入列未排序且深度含十進位字串, 須依數值遞增處理(字典序會得不同結果)
    it('以中點深度排序之函數族: 未排序且含十進位字串之深度依數值遞增處理', function() {
        let rowsD = () => [{ depth: '10', tag: 'c', group: 'c' }, { depth: ' 9 ', tag: 'b', group: 'b' }, { depth: 2, tag: 'a', group: 'a' }]
        //calcDepthStartEndByDepth: 起訖依排序後之相鄰中點
        let rs1 = calcDepthStartEndByDepth(rowsD())
        assert.deepStrictEqual(rs1.map((v) => [v.tag, v.depthStart, v.depthEnd]), [['a', 0, 5.5], ['b', 5.5, 9.5], ['c', 9.5, 10]])
        //calcDepthStartEndByGroup: 依排序後之順序分組
        let rs2 = calcDepthStartEndByGroup(rowsD())
        assert.deepStrictEqual(rs2.map((v) => [v.group, v.depthStart, v.depthEnd]), [['a', 0, 5.5], ['b', 5.5, 9.5], ['c', 9.5, 10]])
        //groupByDepthStartEnd: 範圍內之列依排序後之順序
        let rs3 = groupByDepthStartEnd(rowsD(), [{ depthStart: 0, depthEnd: 100 }])
        assert.deepStrictEqual(rs3[0].rows.map((v) => v.tag), ['a', 'b', 'c'])
        //checkDepth: 排序後嚴格遞增故無錯誤(未排序即會報不遞增)
        assert.deepStrictEqual(checkDepth(rowsD()), [])
        assert.deepStrictEqual(checkDepth([...rowsD(), { depth: 2 }]), ['invalid rows[1].depth: must be > rows[0].depth'])
        //checkDepthStartEnd: 排序後相接故無錯誤
        assert.deepStrictEqual(checkDepthStartEnd([{ depthStart: '10', depthEnd: 12 }, { depthStart: ' 9 ', depthEnd: 10 }, { depthStart: 2, depthEnd: '9' }]), [])
        //sepDepthStartEndByDepth: 依排序後之順序切分(切點2.5落於第一列)
        let rs4 = sepDepthStartEndByDepth([{ depthStart: '10', depthEnd: 20, data: 'c' }, { depthStart: ' 5 ', depthEnd: 10, data: 'b' }, { depthStart: 0, depthEnd: '5', data: 'a' }], [{ depth: 2.5 }])
        assert.deepStrictEqual(rs4.map((v) => v.data), ['a', 'a', 'b', 'c'])
        assert.deepStrictEqual(rs4.map((v) => Number(v.depthStart)), [0, 2.5, 5, 10])
        //mergeByDepthStartEnd: 依排序後之順序合併相鄰同值列
        let rs5 = mergeByDepthStartEnd([{ depthStart: '10', depthEnd: 20, value: 'a' }, { depthStart: ' 5 ', depthEnd: 10, value: 'a' }, { depthStart: 0, depthEnd: '5', value: 'a' }, { depthStart: 20, depthEnd: 25, value: 'b' }])
        assert.deepStrictEqual(rs5.map((v) => [v.depthStart, v.depthEnd, v.value]), [[0, 20, 'a'], [20, 25, 'b']])
    })

    it('calcDepthStartEndByConnect: 起訖深度非有效數字拋原訊息', function() {
        sameAsText((v) => calcDepthStartEndByConnect([{ depthStart: v, depthEnd: 30 }]))
        sameAsText((v) => calcDepthStartEndByConnect([{ depthStart: 0, depthEnd: v }]))
    })

    it('calcDepthStartEndByDepth: 中點深度非有效數字拋原訊息', function() {
        sameAsText((v) => calcDepthStartEndByDepth([{ depth: 1 }, { depth: v }]))
    })

    it('calcDepthStartEndByGroup: 中點深度非有效數字拋原訊息, 非有限數之群組代號無效', function() {
        sameAsText((v) => calcDepthStartEndByGroup([{ depth: 1, group: 'a' }, { depth: v, group: 'a' }]))
        assert.throws(() => calcDepthStartEndByGroup([{ depth: 1, group: Infinity }, { depth: 2, group: Infinity }]), { message: 'invalid rows[0].group: must be a non-empty string or a valid number; invalid rows[1].group: must be a non-empty string or a valid number' })
        //有限數之群組代號有效, 依代號分組
        let rsGp = calcDepthStartEndByGroup([{ depth: 1, group: 1 }, { depth: 2, group: 1 }, { depth: 5, group: 2 }])
        assert.deepStrictEqual(rsGp.map((x) => x.group), [1, 2])
    })

    it('groupByDepthStartEnd: 中點深度與群組用起訖深度非有效數字拋原訊息', function() {
        sameAsText((v) => groupByDepthStartEnd([{ depth: v }], { depthStart: 0, depthEnd: 20 }))
        sameAsText((v) => groupByDepthStartEnd([{ depth: 5 }], { depthStart: v, depthEnd: 20 }))
        sameAsText((v) => groupByDepthStartEnd([{ depth: 5 }], { depthStart: 0, depthEnd: v }))
    })

    it('checkDepth: 中點深度非有效數字回原訊息', function() {
        sameAsText((v) => checkDepth([{ depth: v }, { depth: 5 }]))
    })

    it('checkDepthStartEnd: 起訖深度非有效數字回原訊息, 不另生數值比較訊息', function() {
        sameAsText((v) => checkDepthStartEnd([{ depthStart: v, depthEnd: 5 }, { depthStart: 5, depthEnd: 10 }]))
        sameAsText((v) => checkDepthStartEnd([{ depthStart: 0, depthEnd: v }, { depthStart: 5, depthEnd: 10 }]))
    })

    it('cutByDepthStartEnd: 資料欄非有效數字走非數字分支', function() {
        sameAsText((v) => cutByDepthStartEnd([{ depth: v, depthStart: 1, depthEnd: 2 }], 0, 20))
        sameAsText((v) => cutByDepthStartEnd([{ depth: 5, depthStart: v, depthEnd: 6 }], 0, 10))
        sameAsText((v) => cutByDepthStartEnd([{ depth: 5, depthStart: 4, depthEnd: v }], 0, 10))
    })

    it('mergeByDepthStartEnd: 起訖深度非有效數字拋原訊息, ind非有效數字改用序號', function() {
        for (let typeDetect of ['sequence', 'iterate']) {
            let opt = { keyValue: 'type', typeDetect, saveFromInds: true }
            sameAsText((v) => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: v, type: 'a' }, { depthStart: 16, depthEnd: 20, type: 'a' }], opt))
            sameAsText((v) => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 5, type: 'a', ind: v }, { depthStart: 5, depthEnd: 10, type: 'b' }], opt))
        }
    })

    it('calcLayersByMerge: 起訖深度非有效數字不合併, ind非有效數字改用序號, 非有限數之type不視為相同', function() {
        sameAsText((v) => calcLayersByMerge([{ depthStart: 0, depthEnd: v, type: 'a' }, { depthStart: 16, depthEnd: 20, type: 'a' }]))
        sameAsText((v) => calcLayersByMerge([{ depthStart: 0, depthEnd: 5, type: 'a', ind: v }]))
        let r = calcLayersByMerge([{ depthStart: 0, depthEnd: 5, type: Infinity }, { depthStart: 5, depthEnd: 10, type: Infinity }])
        assert.strictEqual(r.length, 2)
    })

    it('calcLayersByCompress: 起訖深度、ind、type非有效數字走非數字分支', function() {
        let rows = (v) => [
            { depthStart: 0, depthEnd: 1, type: 'a' },
            { depthStart: 1, depthEnd: v, type: 'b' },
            { depthStart: 16, depthEnd: 20, type: 'c' },
        ]
        let opt = { numMaxLayers: 2, levelsForThicknessMax: [5] }
        sameAsText((v) => calcLayersByCompress(rows(v), opt))
        sameAsText((v) => calcLayersByCompress([{ depthStart: v, depthEnd: 1, type: 'a' }, { depthStart: 1, depthEnd: 4, type: 'b' }, { depthStart: 4, depthEnd: 20, type: 'c' }], opt))
        sameAsText((v) => calcLayersByCompress([{ depthStart: 0, depthEnd: 5, type: 'a', ind: v }, { depthStart: 5, depthEnd: 10, type: 'b' }], { numMaxLayers: 5 }))
        //baseOnOriginalLayers: 同type相鄰層合併後以原列回傳並附type_merge_*(未被合併之層無fromInds, 不回傳, 故此處以兩層同type使其合併)
        //type為有效數字(含前後空白之字串)轉number, 其餘字串(含'0x10'、'Infinity')原樣保留
        let rowsMg = (v) => [{ depthStart: 0, depthEnd: 5, type: v }, { depthStart: 5, depthEnd: 10, type: v }, { depthStart: 10, depthEnd: 12, type: 'b' }]
        let optMg = { numMaxLayers: 5, baseOnOriginalLayers: true }
        sameAsText((v) => calcLayersByCompress(rowsMg(v), optMg))
        for (let [v, tm] of [['7', 7], [' 7 ', 7], [7, 7], ['abc', 'abc'], ['0x10', '0x10'], ['Infinity', 'Infinity']]) {
            let rs = outcome(() => calcLayersByCompress(rowsMg(v), optMg)).ok
            assert.deepStrictEqual(rs.map((x) => x['type_merge_2(5)']), [tm, tm], `type[${v}]`)
        }
        assert.throws(() => calcLayersByCompress([{ depthStart: 0, depthEnd: 0.01, type: Infinity }, { depthStart: 0.01, depthEnd: 0.02, type: 'b' }, { depthStart: 0.02, depthEnd: 5, type: 'c' }], { numMaxLayers: 2, keyMgType: 'type' }), /invalid key\[type\]/)
    })

    //起訖深度非有效數字者, 厚度與合併方向以0計(getLayerThickness、updateLayerDepthAndThickness之預設值); 以字面期望值釘住(無效值「給0」≠「給1」)
    it('calcLayersByCompress: 起訖深度非有效數字者以0計算厚度、深度與合併方向', function() {
        let opt5 = { numMaxLayers: 1, levelsForThicknessMax: [5], baseOnOriginalLayers: false }
        for (let bad of ['abc', '0x10', 'Infinity', NaN, null]) {
            let tag = `[${String(bad)}]`

            //getLayerThickness(起): 無效起始深度之列厚度以0計, 同type相鄰層合併後取厚度較大者為合併方向, 結果列ind為2、fromInds為[0,1,2]
            let r112 = outcome(() => calcLayersByCompress([{ depthStart: 0, depthEnd: 2.2, type: 'a' }, { depthStart: 2.2, depthEnd: 3.5, type: 'a' }, { depthStart: bad, depthEnd: 4.1, type: 'a' }], opt5)).ok
            assert.deepStrictEqual(r112, [{ depthStart: 0, depthEnd: 4.1, type: 'a', ind: 2, depth: 2.05, thickness: 4.1, fromInds: [0, 1, 2] }], `起始深度${tag}`)

            //getLayerThickness(迄): 無效結束深度之列厚度以0計
            let r113 = outcome(() => calcLayersByCompress([{ depthStart: 0, depthEnd: bad, type: 'b' }, { depthStart: 1.7, depthEnd: 2.3, type: 'b' }], opt5)).ok
            assert.deepStrictEqual(r113, [{ depthStart: 0, depthEnd: 2.3, type: 'b', ind: 1, depth: 1.15, thickness: 2.3, fromInds: [0, 1] }], `結束深度${tag}`)

            //updateLayerDepthAndThickness(起): 未被合併之無效起始深度列, 深度=(0+結束)/2、厚度=結束-0, 起始深度原值保留
            let r117 = outcome(() => calcLayersByCompress([{ depthStart: 0, depthEnd: 3.5, type: 'c' }, { depthStart: 3.5, depthEnd: 6.9, type: 'c' }, { depthStart: bad, depthEnd: 8.3, type: 'a' }], opt5)).ok
            assert.deepStrictEqual(r117, [
                { depthStart: 0, depthEnd: 6.9, type: 'c', ind: 1, depth: 3.45, thickness: 6.9, fromInds: [0, 1] },
                { depthStart: bad, depthEnd: 8.3, type: 'a', ind: 2, depth: 4.15, thickness: 8.3 },
            ], `起始深度${tag}之深度與厚度`)

            //updateLayerDepthAndThickness(迄): 無效結束深度之列厚度為0, 屬薄層(厚度0 <= 0.5)而被合併; 若以1計則厚度1 > 0.5 而不合併
            let r118 = outcome(() => calcLayersByCompress([{ depthStart: 0, depthEnd: bad, type: 'a' }, { depthStart: 0.3, depthEnd: 1.2, type: 'a' }], { numMaxLayers: 1, levelsForThicknessMax: [0.5], baseOnOriginalLayers: false })).ok
            assert.deepStrictEqual(r118, [{ depthStart: 0, depthEnd: 1.2, type: 'a', ind: 1, depth: 0.6, thickness: 1.2, fromInds: [0, 1] }], `結束深度${tag}之薄層判定`)
        }
    })

    it('calcLiquefactionExtractErr: 深度非有效數字原樣併入訊息, 不轉換', function() {
        sameAsText((v) => calcLiquefactionExtractErr([{ depthStart: v, depthEnd: 5, err: 'e1' }]))
        sameAsText((v) => calcLiquefactionExtractErr([{ depthStart: 0, depthEnd: v, err: 'e1' }]))
    })

    it('calcPropInterfaceFrictionAngle: x、y非有效數字之點不採計', async function() {
        let base = [{ x: 1, y: 30 }, { x: 2, y: 32 }, { x: 3, y: 33 }]
        let ref = await calcPropInterfaceFrictionAngle([...base, { x: 'abc', y: 40 }], 2)
        for (let bad of NOT_NUM) {
            assert.deepStrictEqual(await calcPropInterfaceFrictionAngle([...base, { x: bad, y: 40 }], 2), ref, `x[${bad}]`)
            assert.deepStrictEqual(await calcPropInterfaceFrictionAngle([...base, { x: 4, y: bad }], 2), ref, `y[${bad}]`)
        }
    })

    it('calcRelaPlasticity: WC、depth非有效數字走非數字分支', function() {
        let row = (o) => ({ LL: 40, PL: 20, PI: 20, ...o })
        let opt = { useShowLog: false }
        sameAsText((v) => calcRelaPlasticity([row({ depth: 1, WC: v }), row({ depth: 2, WC: 30 })], opt))
        sameAsText((v) => calcRelaPlasticity([row({ depth: 1, WC: v }), row({ depth: 2 })], opt))
        sameAsText((v) => calcRelaPlasticity([row({ depth: v }), row({ depth: 2, WC: 30 })], opt))
    })

    it('calcEstmRelativeDensity: rd、depth、rdMin、rdMax非有效數字走非數字分支', function() {
        let row = (o) => ({ rdMin: 14, rdMax: 18, ...o })
        let opt = { useShowLog: false }
        sameAsText((v) => calcEstmRelativeDensity([row({ depth: 1, rd: v }), row({ depth: 2, rd: 16 })], opt))
        sameAsText((v) => calcEstmRelativeDensity([row({ depth: 1, rd: v }), row({ depth: 2 })], opt))
        sameAsText((v) => calcEstmRelativeDensity([row({ depth: v }), row({ depth: 2, rd: 16 })], opt))
        sameAsText((v) => calcEstmRelativeDensity([row({ depth: 1, rd: 16, rdMin: v })], opt))
        sameAsText((v) => calcEstmRelativeDensity([row({ depth: 1, rd: 16, rdMax: v })], opt))
    })

    it('calcEstmVerticalStress: sv、svp、depth非有效數字走非數字分支', function() {
        let ok = { depth: 2, rd: 16, rsat: 19 }
        sameAsText((v) => calcEstmVerticalStress([{ depth: 1, rd: 16, rsat: 19, sv: v, svp: 5 }, ok]))
        sameAsText((v) => calcEstmVerticalStress([{ depth: 1, rd: 16, rsat: 19, sv: 20, svp: v }, ok]))
        sameAsText((v) => calcEstmVerticalStress([{ depth: v }, ok]))
        //sv、svp僅一側為有效數字: 保留該側之值, 另一側以靜水壓(水位0、深度1m為9.81kPa)補足, 其餘同內插(帳本R-LIQ-OWNER-01〈已裁示之例外〉); 兩側皆非有效數字: 由深度內插; 兩側皆有效: 保留給定值
        let expectIntrp = calcEstmVerticalStress([{ depth: 1, rd: 16, rsat: 19 }, ok])[0]
        for (let bad of ['abc', ...NOT_NUM]) {
            let of = (dt) => calcEstmVerticalStress([{ depth: 1, rd: 16, rsat: 19, ...dt }, ok])[0]
            assert.deepStrictEqual(of({ sv: 20, svp: bad }), { ...expectIntrp, sv: 20, svp: 20 - 9.81 }, `svp[${bad}]`)
            assert.deepStrictEqual(of({ sv: bad, svp: 5 }), { ...expectIntrp, sv: 5 + 9.81, svp: 5 }, `sv[${bad}]`)
            assert.deepStrictEqual(of({ sv: bad, svp: bad }), expectIntrp, `sv、svp[${bad}]`)
        }
        let kept = calcEstmVerticalStress([{ depth: 1, rd: 16, rsat: 19, sv: 999, svp: 888 }, ok])[0]
        assert.deepStrictEqual([kept.sv, kept.svp], [999, 888])
        assert.notDeepStrictEqual([expectIntrp.sv, expectIntrp.svp], [999, 888])
    })

    it('calcEstmOcr、dtEstmOcr: compressiveStrength、svp非有效數字走非數字分支', function() {
        sameAsText((v) => calcEstmOcr([{ compressiveStrength: v, svp: 100 }]))
        sameAsText((v) => calcEstmOcr([{ compressiveStrength: 50, svp: v }]))
        //calcEstmOcr任一側非有效數字: 該列不計算ocr, 原樣保留且不拋錯(兩側有效才計算)
        for (let bad of ['abc', ...NOT_NUM]) {
            assert.deepStrictEqual(calcEstmOcr([{ compressiveStrength: bad, svp: 100 }]), [{ compressiveStrength: bad, svp: 100 }], `cs[${bad}]`)
            assert.deepStrictEqual(calcEstmOcr([{ compressiveStrength: 50, svp: bad }]), [{ compressiveStrength: 50, svp: bad }], `svp[${bad}]`)
        }
        assert.ok(Number.isFinite(calcEstmOcr([{ compressiveStrength: 50, svp: 100 }])[0].ocr))
        sameAsText((v) => dtEstmOcr({ compressiveStrength: v, svp: 100 }))
        sameAsText((v) => dtEstmOcr({ compressiveStrength: 50, svp: v }))
    })

    it('dtEstmRelativeDensity: rd、rdMin、rdMax非有效數字於本層拋錯', function() {
        sameAsText((v) => dtEstmRelativeDensity({ rd: v, rdMin: 14, rdMax: 18 }))
        sameAsText((v) => dtEstmRelativeDensity({ rd: 16, rdMin: v, rdMax: 18 }))
        sameAsText((v) => dtEstmRelativeDensity({ rd: 16, rdMin: 14, rdMax: v }))
    })

    it('dtIntrpPsdBySize: 粒徑與通過百分比非有效數字拋原訊息', function() {
        sameAsText((v) => dtIntrpPsdBySize({ GSD: [v, 4.75, 19], GSP: [20, 80, 100] }, 4.75, { useShowLog: false }))
        sameAsText((v) => dtIntrpPsdBySize({ GSD: [0.075, 4.75, 19], GSP: [20, v, 100] }, 4.75, { useShowLog: false }))
    })

    it('intrpPsdBySize: 首筆非有效數字拋原訊息, 其餘筆之非有效粒徑不採計', function() {
        sameAsText((v) => intrpPsdBySize([{ size: v, fraction: 20 }, { size: 4.75, fraction: 80 }], 4.75))
        sameAsText((v) => intrpPsdBySize([{ size: 0.075, fraction: v }, { size: 4.75, fraction: 80 }], 4.75))
        sameAsText((v) => intrpPsdBySize([{ size: 0.075, fraction: 20 }, { size: v, fraction: 50 }, { size: 19, fraction: 100 }], 4.75))
        //其餘筆之非有效通過百分比由內插函數(以isenum判)濾除, 本檢查通過
        sameAsText((v) => intrpPsdBySize([{ size: 0.075, fraction: 20 }, { size: 4.75, fraction: v }, { size: 19, fraction: 100 }], 4.75))
        //-Infinity類之通過百分比(含'-1e400')不是有效數字, 與非數字字串同走「以0計」之篩選(舊版cdbl夾為負最大值而剔除)
        let runBf = (v) => intrpPsdBySize([{ size: 10, fraction: 100 }, { size: 1, fraction: 50 }, { size: 0.1, fraction: v }], 0.01)
        sameAsText(runBf, [-Infinity, '-1e400'])
    })

    //非首筆通過百分比之邊界: 大於等於0者保留(0、0~1之小數), 負值與非有效數字之列剔除(查詢粒徑小於剩餘最小粒徑時取剩餘端點列之值, 不外洩非有效數字之原值)
    it('intrpPsdBySize: 非首筆通過百分比之邊界(0與小數保留, 負值與非有效數字剔除)', function() {
        let run = (f) => intrpPsdBySize([{ size: 10, fraction: 100 }, { size: 1, fraction: 50 }, { size: 0.1, fraction: f }], 0.05)
        assert.strictEqual(run(0), 0)
        assert.strictEqual(run(0.5), 0.5)
        assert.strictEqual(run(-0.5), 50)
        assert.strictEqual(run(-1), 50)
        assert.strictEqual(run('abc'), 50)
        assert.strictEqual(run(-Infinity), 50)
        assert.strictEqual(run('-1e400'), 50)
    })

    it('buildSvsAndSvps: depth、rd、rsat非有效數字之列略過', function() {
        let ok = { depth: 2, rd: 16, rsat: 19 }
        sameAsText((v) => buildSvsAndSvps([{ depth: v, rd: 16, rsat: 19 }, ok]))
        sameAsText((v) => buildSvsAndSvps([{ depth: 1, rd: v, rsat: 19 }, ok]))
        sameAsText((v) => buildSvsAndSvps([{ depth: 1, rd: 16, rsat: v }, ok]))
    })

    it('buildInterpFun: 資料欄非有效數字不採點, 非有限數之x走非數字分支', function() {
        let f = (rows) => buildInterpFun(rows, 'depth', 'v', { mode: 'linear' })([1, 8, 16])
        sameAsText((v) => f([{ depth: 1, v: 10 }, { depth: v, v: 20 }, { depth: 20, v: 40 }]))
        sameAsText((v) => f([{ depth: 1, v: 10 }, { depth: 8, v }, { depth: 20, v: 40 }]))
        let g = buildInterpFun([{ depth: 1, v: 10 }, { depth: 20, v: 40 }], 'depth', 'v', { mode: 'linear' })
        //非有效數字之x與非數字字串同走map路徑(字串逐字元, 非有限number回[])
        assert.ok(Array.isArray(g('0x10')))
        assert.strictEqual(g('0x10').length, 4)
        assert.deepStrictEqual(g(Infinity), [])
    })

    it('smoothDepthByKey: 深度與欄值非有效數字之列不採計(欄值為字串者保留但不納入平均, 非字串者整列略過)', function() {
        let opt = { ranger: { countHalf: 2 } }
        sameAsText((v) => smoothDepthByKey([{ depth: 1, v: 10 }, { depth: v, v: 20 }, { depth: 20, v: 30 }], 'v', opt))
        let ra = smoothDepthByKey([{ depth: 1, v: 10 }, { depth: 2, v: Infinity }], 'v', opt)
        assert.strictEqual(ra.length, 1)
        //averageIn95於篩選2倍標準差時只收有效數字
        let r95 = (v) => smoothDepthByKey([{ depth: 1, v: 10 }, { depth: 2, v }, { depth: 3, v: 14 }], 'v', { ...opt, methodSmooth: 'averageIn95' })
        sameAsText(r95)
    })

    //averageIn95: 平均值2倍標準差外之離群值不納入平均; 欄值非有效數字者不納入平均
    it('smoothDepthByKey: averageIn95排除2倍標準差外之離群值, 只收有效數字', function() {
        let rows = []
        for (let i = 0; i < 11; i++) {
            rows.push({ depth: i + 1, v: i === 10 ? 100 : 10 + (i % 2) }) //10、11交錯, 末筆100為離群值
        }
        let opt = { ranger: { countHalf: 20 } }
        let r = smoothDepthByKey(rows, 'v', { ...opt, methodSmooth: 'averageIn95' })
        assert.deepStrictEqual(r.map((x) => x.v), rows.map(() => 10.5))
        //對照: average不排除離群值
        let ra = smoothDepthByKey(rows, 'v', { ...opt, methodSmooth: 'average' })
        assert.ok(ra[0].v > 18)
        //末筆欄值為非有效數字: 不納入平均, 其餘各列之平均同為10.5
        for (let bad of ['0x10', 'abc', 'Infinity', NaN, null]) {
            let r2 = smoothDepthByKey([...rows.slice(0, 10), { depth: 11, v: bad }], 'v', { ...opt, methodSmooth: 'averageIn95' })
            assert.strictEqual(r2[0].v, 10.5, String(bad))
            assert.strictEqual(r2[9].v, 10.5, String(bad))
        }
    })

    //起訖深度非有效數字(含未給)以0計(既有行為): 與給0同結果, 並以給1之對照證明預設值確為0
    it('cutByDepthStartEnd: depth之起訖深度非有效數字以0計', function() {
        for (let bad of ['abc', ...NOT_NUM]) {
            //起始深度以0計: dmin=0小於範圍起點0.5而剔除; 給1則採計
            assert.deepStrictEqual(cutByDepthStartEnd([{ depth: 5, depthStart: bad, depthEnd: 6 }], 0.5, 20), [], `ds[${bad}]`)
            //結束深度以0計: dmax=depth=0.2未超出範圍終點0.5而採計; 給1則剔除
            assert.strictEqual(cutByDepthStartEnd([{ depth: 0.2, depthStart: 0.1, depthEnd: bad }], 0, 0.5).length, 1, `de[${bad}]`)
        }
        assert.strictEqual(cutByDepthStartEnd([{ depth: 5, depthStart: 1, depthEnd: 6 }], 0.5, 20).length, 1)
        assert.strictEqual(cutByDepthStartEnd([{ depth: 0.2, depthStart: 0.1, depthEnd: 1 }], 0, 0.5).length, 0)
    })

    it('checkDepthStartEnd: 非有效數字之起訖深度除記錄外, 排序與比對以0計', function() {
        let strip = (errs) => errs.filter((e) => !e.includes('must be a valid number'))
        for (let bad of ['abc', ...NOT_NUM]) {
            //結束深度以0計: 訊息帶出converted之0
            assert.deepStrictEqual(strip(checkDepthStartEnd([{ depthStart: 5, depthEnd: bad }])), checkDepthStartEnd([{ depthStart: 5, depthEnd: 0 }]), `de[${bad}]`)
            //起始深度以0計: 排序鍵亦以0計(排在最前), 與給0之排序與比對結果相同
            assert.deepStrictEqual(strip(checkDepthStartEnd([{ depthStart: 0.5, depthEnd: 1 }, { depthStart: bad, depthEnd: 0.4 }])), checkDepthStartEnd([{ depthStart: 0.5, depthEnd: 1 }, { depthStart: 0, depthEnd: 0.4 }]), `ds[${bad}]`)
        }
        //對照: 兩組給0之結果確有錯誤訊息(使上列比對非空比對)
        assert.strictEqual(checkDepthStartEnd([{ depthStart: 5, depthEnd: 0 }]).length, 1)
        assert.strictEqual(checkDepthStartEnd([{ depthStart: 0.5, depthEnd: 1 }, { depthStart: 0, depthEnd: 0.4 }]).length, 1)
    })

    it('complementDepthData: 欄值非有效數字視為缺值', function() {
        let rows = (v) => [10, 11, v, 3, 11, 12, 13].map((q, i) => ({ d: (i + 1) / 10, q }))
        sameAsText((v) => complementDepthData(rows(v), 'd', 'q', ['q']))
    })

})


describe(`unit-numJudge: calcClassifyUscs`, function() {

    let fine = { FC: 80, ctSand: 15, ctGravel: 5, LL: 45, PI: 20, Organic: 0 }

    let cls = (o) => calcClassifyUscs(o)

    //B11: ctClay非有效數字走非數字分支(改由FC或粗料反算)
    it('細料含量欄非有效數字走非數字分支', function() {
        sameAsText((v) => cls({ ...fine, ctClay: v, ctSilt: 40 }))
        sameAsText((v) => cls({ ...fine, ctClay: 40, ctSilt: v }))
        sameAsText((v) => cls({ ...fine, FC: v }))
        sameAsText((v) => cls({ ...fine, ctSand: v }))
        sameAsText((v) => cls({ ...fine, ctGravel: v }))
    })

    //B12、B25: NaN、±Infinity、包裝數字不再由judge拋錯
    it('NaN、±Infinity、包裝數字走非數字分支, 不拋錯', function() {
        for (let k of ['ctClay', 'ctSilt', 'FC', 'ctSand', 'ctGravel', 'LL', 'PI']) {
            sameAsText((v) => cls({ ...fine, ctClay: 40, ctSilt: 40, [k]: v }), [NaN, Infinity, -Infinity])
        }
        let r = outcome(() => cls({ ...fine, ctClay: new Number(40), ctSilt: 40 }))
        assert.ok('ok' in r)
        assert.deepStrictEqual(norm(r, null, 'Number(40)'), norm(outcome(() => cls({ ...fine, ctClay: 'abc', ctSilt: 40 })), null, 'abc'))
    })

    it('LL、PI非有效數字回原錯誤, 標記NP與-照舊', function() {
        sameAsText((v) => cls({ ...fine, LL: v }))
        sameAsText((v) => cls({ ...fine, PI: v }))
    })

    it('Organic、LLdry非有效數字走非數字分支', function() {
        let high = { ...fine, LL: 60, PI: 30 }
        sameAsText((v) => cls({ ...high, Organic: v }), ['0x1', '0x0', 'Infinity'])
        sameAsText((v) => cls({ ...high, Organic: 1, LLdry: v }))
    })

    it('粗料之Cu、Cc非有效數字回原錯誤', function() {
        let gravel = { FC: 2, ctGravel: 80, ctSand: 18, Cu: 6, Cc: 2 }
        sameAsText((v) => cls({ ...gravel, Cu: v }), [...NOT_NUM, NaN])
        sameAsText((v) => cls({ ...gravel, Cc: v }), [...NOT_NUM, NaN])
    })

    //未給之欄(缺鍵)與空字串同處置, err以固定句型指出欄名(V19, 不帶輸入值)
    it('缺鍵之欄與空字串同處置', function() {
        let bases = {
            LL: { FC: 80, ctSand: 15, ctGravel: 5, PI: 20 },
            PI: { FC: 80, ctSand: 15, ctGravel: 5, LL: 45 },
            LLdry: { FC: 80, ctSand: 15, ctGravel: 5, LL: 60, PI: 30, Organic: 1 },
            Cu: { FC: 2, ctGravel: 80, ctSand: 18, Cc: 2 },
            Cc: { FC: 2, ctGravel: 80, ctSand: 18, Cu: 5 },
            ctSand: { FC: 20, ctGravel: 80, LL: 45, PI: 20 },
            ctGravel: { FC: 20, ctSand: 80, LL: 45, PI: 20 },
            FC: { LL: 45, PI: 20 },
        }
        for (let [k, base] of Object.entries(bases)) {
            let miss = cls(base)
            assert.deepStrictEqual(miss, cls({ ...base, [k]: '' }), `缺${k}同${k}為空字串`)
            let tag = k === 'FC' ? 'rFineContent' : k
            assert.ok(miss.err.some((e) => e.startsWith(`invalid ${tag}: `)), `缺${k}之err須指出invalid ${tag}`)
            assert.ok(miss.err.every((e) => !e.includes('[')), `缺${k}之err不帶輸入值之回顯`)
        }
    })

    it('ctClay、ctSilt皆有效數字時合計為細料含量', function() {
        let r = cls({ ctClay: 30, ctSilt: 30, LL: 45, PI: 20 })
        assert.deepStrictEqual(r, cls({ FC: 60, LL: 45, PI: 20 }))
        assert.strictEqual(r.USCS, 'CL')
        //僅給FC(未給ctClay、ctSilt)可分類; 兩者皆缺則無從分類
        assert.strictEqual(cls({ FC: 80, LL: 45, PI: 20 }).USCS, 'CL')
        assert.strictEqual(cls({ LL: 45, PI: 20 }).USCS, '')
    })

    it('有機土: LLdry為有效數字者依LLdry/LL比值判OH或PT(待確認)', function() {
        let org = { FC: 80, ctSand: 15, ctGravel: 5, LL: 60, PI: 30, Organic: 1 }
        let r1 = cls({ ...org, LLdry: 30 })
        assert.strictEqual(r1.USCS, 'OH')
        assert.strictEqual(r1.err, undefined, '分類成功者不帶err')
        assert.strictEqual(cls({ ...org, LLdry: 50 }).USCS, 'PT(待確認)')
    })

    //包裝數字(new Number)為非有效數字, 與非數字字串同走錯誤分支, 訊息為固定句型(不回顯值)
    it('LL為包裝數字: 回固定句型之錯誤, 不回顯值', function() {
        assert.deepStrictEqual(cls({ ...fine, LL: new Number(45) }).err, [`invalid LL: must be a valid number, '-' or 'NP'`])
    })

})


//正向對照: 有效數字之字串形式(十進位、前後空白、科學記號)與number同結果, 標記'NP'、'-'照舊; 本段改前改後皆應通過
describe(`unit-numJudge: 正向對照`, function() {

    //numify, 將結果內之十進位字串轉number, 使「欄位值原樣保留於輸出」者可與number輸入比較
    let numify = (o) => {
        if (typeof o === 'string' && /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i.test(o)) {
            return Number(o)
        }
        if (Array.isArray(o)) {
            return o.map(numify)
        }
        if (o !== null && typeof o === 'object') {
            let r = {}
            for (let k of Object.keys(o)) {
                r[k] = numify(o[k])
            }
            return r
        }
        return o
    }

    //sameAsNum, run(字串)與run(數值)之結果相同
    let sameAsNum = (run, num, strs) => {
        let ref = numify(outcome(() => run(num)))
        assert.ok('ok' in ref, `基準[${num}]須成功: ${ref.err}`)
        for (let s of strs) {
            assert.deepStrictEqual(numify(outcome(() => run(s))), ref, `輸入[${s}]須同數值[${num}]`)
        }
    }

    it('位置參數: 有效字串同number', function() {
        sameAsNum((v) => estmOcr(v, 100), 50, ['50', ' 50 ', '5e1', '50.0'])
        sameAsNum((v) => estmOcr(50, v), 100, ['100', ' 100 ', '1e2'])
        sameAsNum((v) => estmRelativeDensity(v, 14, 18), 16, ['16', ' 16 ', '1.6e1'])
        sameAsNum((v) => estmRelativeDensity(16, v, 18), 14, ['14', ' 1.4e1 '])
        sameAsNum((v) => estmRelativeDensity(16, 14, v), 18, ['18', ' 1.8e1 '])
        sameAsNum((v) => checkVerticalStress(v, 1, 'kPa'), 20, ['20', ' 2e1 '])
        sameAsNum((v) => checkVerticalStress(20, v, 'kPa'), 1, ['1', ' 1.0 '])
        sameAsNum((v) => cutByDepthStartEnd([{ depth: 5 }], v, 10), 0, ['0', ' 0 ', '-0'])
        sameAsNum((v) => cutByDepthStartEnd([{ depth: 5 }], 0, v), 10, ['10', ' 1e1 '])
        sameAsNum((v) => intrpDefPp(v), 10, ['10', ' 10 ', '1e1'])
        sameAsNum((v) => intrpDefSvSvp(v), 10, ['10', ' 10 ', '1e1'])
        sameAsNum((v) => intrpPsdBySize([{ size: 0.075, fraction: 20 }, { size: 4.75, fraction: 80 }], v), 4.75, ['4.75', ' 4.75 ', '475e-2'])
        sameAsNum((v) => relaPlasticity(v, 10, 20), 30, ['30', ' 3e1 '])
        sameAsNum((v) => relaPorous(v, 19, 2.7, null), 16, ['16', ' 1.6e1 '])
        sameAsNum((v) => relaPsdContent(v, 20, 30, 40), 10, ['10', ' 1e1 '])
        assert.strictEqual(calcDepthMaxCeil(1.23, 0.5), 1.5)
        assert.strictEqual(calcDepthMinFloor(1.23, 0.5), 1)
    })

    it('資料欄位: 有效字串同number', function() {
        let strs = ['5', ' 5 ', '5e0', '5.0']
        sameAsNum((v) => pickData({ depth: v }, 'depth'), 5, strs)
        sameAsNum((v) => basic([{ depth: v, qc: v, fs: v, u2: v }]), 5, strs)
        sameAsNum((v) => stress([{ depth: 5, u2: 0.1 }], { intrpSv: () => ({ sv: v }), intrpU0: () => 0.05 }), 5, strs)
        sameAsNum((v) => calcCptCore({ depth: v, sv: 0.1, svp: 0.05, qc: v, fs: 0.05, u0: 0.05, u2: 0.06, coe_a: 0.75 }, { unitSvSvp: 'MPa' }), 5, strs)
        sameAsNum((v) => calcCptVelocityShear([{ _Ic: 2, qc: v, _svp: 0.05 }], { unitSvSvp: 'MPa', method: 'Baldi(1989) for sand' }), 5, strs)
        sameAsNum((v) => calcDepthMax([{ depth: v }]), 5, strs)
        sameAsNum((v) => calcDepthByDepthStartEnd([{ depthStart: 0, depthEnd: v }]), 5, strs)
        sameAsNum((v) => calcDepthStartEndByConnect([{ depthStart: 0, depthEnd: v }]), 5, strs)
        sameAsNum((v) => calcDepthStartEndByDepth([{ depth: 1 }, { depth: v }]), 5, strs)
        sameAsNum((v) => checkDepth([{ depth: v }, { depth: 6 }]), 5, strs)
        sameAsNum((v) => checkDepthStartEnd([{ depthStart: 0, depthEnd: v }, { depthStart: 5, depthEnd: 10 }]), 5, strs)
        sameAsNum((v) => cutByDepthStartEnd([{ depth: v, depthStart: 1, depthEnd: 6 }], 0, 20), 5, strs)
        sameAsNum((v) => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: v, type: 'a' }, { depthStart: 5, depthEnd: 10, type: 'a' }], { keyValue: 'type' }), 5, strs)
        sameAsNum((v) => calcLayersByMerge([{ depthStart: 0, depthEnd: v, type: 'a' }, { depthStart: 5, depthEnd: 10, type: 'a' }]), 5, strs)
        sameAsNum((v) => calcEstmOcr([{ compressiveStrength: v, svp: 100 }]), 5, strs)
        sameAsNum((v) => calcEstmRelativeDensity([{ depth: 1, rd: 16, rdMin: 14, rdMax: v }], { useShowLog: false }), 18, ['18', ' 1.8e1 '])
        sameAsNum((v) => buildSvsAndSvps([{ depth: v, rd: 16, rsat: 19 }]), 5, strs)
        sameAsNum((v) => smoothDepthByKey([{ depth: v, v: 10 }, { depth: 6, v: 20 }], 'v'), 5, strs)
        sameAsNum((v) => calcLiquefactionExtractErr([{ depthStart: 0, depthEnd: v, err: 'e1' }]).err, 5, strs)
    })

    it('標記: NP、-與帶空白者照舊, 一般十進位字串同number', function() {
        let fine = { FC: 80, ctSand: 15, ctGravel: 5, LL: 45, PI: 20, Organic: 0 }
        let usc = (o) => calcClassifyUscs(o).USCS
        //LL為標記者土壤分類強制給「ML」(calcClassifyUscs內之既定規則), PI為標記者以0計
        for (let v of ['NP', ' NP ', '-']) {
            assert.strictEqual(usc({ ...fine, LL: v }), 'ML', `LL[${v}]`)
        }
        assert.strictEqual(usc({ ...fine, PI: '-' }), usc({ ...fine, PI: 0 }))
        //空字串不是標記, 走原「非數字」錯誤
        assert.deepStrictEqual(calcClassifyUscs({ ...fine, LL: '' }).err, [`invalid LL: must be a valid number, '-' or 'NP'`])
        assert.strictEqual(pickData({ depth: '' }, 'depth'), null)
        assert.strictEqual(basic([{ depth: '' }])[0].depth, null)
        //-0與'-0'同值
        assert.deepStrictEqual(calcDepthMax([{ depth: '-0' }, { depth: '1' }]), calcDepthMax([{ depth: -0 }, { depth: 1 }]))
        assert.deepStrictEqual(calcClassifyUscs({ ...fine, LL: ' 45 ', PI: '2e1' }), calcClassifyUscs(fine))
        assert.deepStrictEqual(calcClassifyUscs({ ...fine, FC: ' 80 ' }), calcClassifyUscs(fine))
        assert.deepStrictEqual(calcClassifyUscs({ ...fine, LL: 60, PI: 30, Organic: '0' }), calcClassifyUscs({ ...fine, LL: 60, PI: 30 }))
        assert.strictEqual(usc({ FC: 2, ctGravel: 80, ctSand: 18, Cu: '6', Cc: ' 2 ' }), 'GW')
    })

})
