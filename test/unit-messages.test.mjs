import assert from 'assert'
import fs from 'fs'
import path from 'path'
import util from 'util'
import { fileURLToPath } from 'url'
import isenum from 'wsemi/src/isenum.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import calcClassifyUscs from '../src/calcClassifyUscs.mjs'
import { stress, calcCpt, calcCptCore } from '../src/calcCpt.mjs'
import { calcCptLayer, calcCptLayers } from '../src/calcCptLayers.mjs'
import calcCptUnitWeight from '../src/calcCptUnitWeight.mjs'
import { buildIntrpSvSvp } from '../src/calcEstmVerticalStress.mjs'
import calcDepthStartEndByDepth from '../src/calcDepthStartEndByDepth.mjs'
import calcDepthStartEndByGroup from '../src/calcDepthStartEndByGroup.mjs'
import calcLayersByCompress from '../src/calcLayersByCompress.mjs'
import checkDepth from '../src/checkDepth.mjs'
import checkDepthStartEnd from '../src/checkDepthStartEnd.mjs'
import checkVerticalStress from '../src/checkVerticalStress.mjs'
import cutByDepthStartEnd from '../src/cutByDepthStartEnd.mjs'
import dtEstmOcr from '../src/dtEstmOcr.mjs'
import dtEstmRelativeDensity from '../src/dtEstmRelativeDensity.mjs'
import dtIntrpPsdBySize from '../src/dtIntrpPsdBySize.mjs'
import estmOcr from '../src/estmOcr.mjs'
import estmRelativeDensity from '../src/estmRelativeDensity.mjs'
import getCptDepthHcOpt from '../src/getCptDepthHcOpt.mjs'
import groupByDepthStartEnd from '../src/groupByDepthStartEnd.mjs'
import { intrpDefPp, intrpDefSvSvp } from '../src/intrpDefParam.mjs'
import intrpPsdBySize from '../src/intrpPsdBySize.mjs'
import mergeByDepthStartEnd from '../src/mergeByDepthStartEnd.mjs'
import relaPorous from '../src/relaPorous.mjs'
import { scanMsgSites } from './tools/scanThrowMsg.mjs'
import { mapE4 } from './tools/liqMsgMap.mjs'


//規格(主控跨套件規格「輸入參數之檢測機制」, 排程第1070項b輪批2b):
//  V19: 錯誤訊息為固定句型 `invalid <名稱>: must be <條件>`(英文小寫, 陣列元素帶索引如rows[3].depth)
//  V20: 訊息與拋錯前之console不得帶輸入值
//  K3 : 無效之選配值改用預設, opt.debug為true時以固定句型提示(不含傳入之值)
//  M4 : 領域標記字串('-'、'NP')之代換須寫入JSDoc並有測試
//  A  : 計算所得之數值不重判, 其訊息本輪不動(見〈本輪未改〉各案)


//SENT, 非數字哨兵字串: 任何訊息與console輸出皆不得出現它
let SENT = 'zq83719'


//tryRun, 回傳拋出之訊息, 未拋錯回傳null
let tryRun = (run) => {
    try {
        run()
        return null
    }
    catch (err) {
        return err.message
    }
}


//capture, 執行run並收集全部console輸出(以util.inspect展開, 含巢狀物件)
let capture = (run) => {
    let outs = []
    let names = ['log', 'info', 'warn', 'error', 'debug', 'trace']
    let bak = {}
    for (let n of names) {
        bak[n] = console[n]
        console[n] = (...a) => {
            outs.push(util.inspect(a, { depth: 6 }))
        }
    }
    let err = null
    let ok
    try {
        ok = run()
    }
    catch (e) {
        err = e.message
    }
    finally {
        for (let n of names) {
            console[n] = bak[n]
        }
    }
    return { ok, err, outs }
}


describe(`unit-messages: throw訊息為V19固定句型, 不帶輸入值(V19/V20)`, function() {

    let rowUw = { qc: 5, fs: 0.05, u2: 0.06, coe_a: 0.75 }
    let optUw = { unitSvSvp: 'MPa', method: 'Robertson(1986)', rsatIni: 19.5, keyDepth: 'dc', keyDepthStart: 'ds', keyDepthEnd: 'de' }
    let rowsMerge = [{ depthStart: 0, depthEnd: 1, v: 'a' }, { depthStart: 1, depthEnd: 2, v: 'a' }]
    let rowsPsd = [{ size: 0.075, fraction: 20 }, { size: 4.75, fraction: 80 }]

    //表: [站點, 執行, 預期訊息, 不得出現於訊息之輸入值]
    let T = [
        ['estmOcr compressiveStrength', () => estmOcr(SENT, 100), 'invalid compressiveStrength: must be a valid number', [SENT]],
        ['estmOcr svp', () => estmOcr(50, SENT), 'invalid svp: must be a valid number', [SENT]],
        ['dtEstmOcr compressiveStrength', () => dtEstmOcr({ compressiveStrength: SENT, svp: 100 }, { useShowLog: false }), 'invalid compressiveStrength: must be a valid number', [SENT]],
        ['dtEstmOcr svp', () => dtEstmOcr({ compressiveStrength: 50, svp: SENT }, { useShowLog: false }), 'invalid svp: must be a valid number', [SENT]],
        ['estmRelativeDensity rd', () => estmRelativeDensity(SENT, 14, 18), 'invalid rd: must be a valid number', [SENT]],
        ['estmRelativeDensity rdMin', () => estmRelativeDensity(16, SENT, 18), 'invalid rdMin: must be a valid number', [SENT]],
        ['estmRelativeDensity rdMax', () => estmRelativeDensity(16, 14, SENT), 'invalid rdMax: must be a valid number', [SENT]],
        ['estmRelativeDensity rdMin>rdMax', () => estmRelativeDensity(16, 18.5, 14.5), 'invalid rdMin: must be <= rdMax', ['18.5', '14.5']],
        ['estmRelativeDensity rd<rdMin', () => estmRelativeDensity(3.25, 14, 18), 'invalid rd: must be >= rdMin', ['3.25']],
        ['estmRelativeDensity rd>rdMax', () => estmRelativeDensity(123.5, 14, 18), 'invalid rd: must be <= rdMax', ['123.5']],
        ['dtEstmRelativeDensity rd', () => dtEstmRelativeDensity({ rd: SENT, rdMin: 14, rdMax: 18 }, { useShowLog: false }), 'invalid rd: must be a valid number', [SENT]],
        ['dtEstmRelativeDensity rdMin', () => dtEstmRelativeDensity({ rd: 16, rdMin: SENT, rdMax: 18 }, { useShowLog: false }), 'invalid rdMin: must be a valid number', [SENT]],
        ['dtEstmRelativeDensity rdMax', () => dtEstmRelativeDensity({ rd: 16, rdMin: 14, rdMax: SENT }, { useShowLog: false }), 'invalid rdMax: must be a valid number', [SENT]],
        ['cutByDepthStartEnd depthStart', () => cutByDepthStartEnd([{ depth: 5 }], SENT, 10), 'invalid depthStart: must be a valid number', [SENT]],
        ['cutByDepthStartEnd depthEnd', () => cutByDepthStartEnd([{ depth: 5 }], 0, SENT), 'invalid depthEnd: must be a valid number', [SENT]],
        ['cutByDepthStartEnd depthStart>depthEnd', () => cutByDepthStartEnd([{ depth: 5 }], 12.5, 3.5), 'invalid depthStart: must be <= depthEnd', ['12.5', '3.5']],
        ['checkVerticalStress v', () => checkVerticalStress(SENT, 10, 'kPa'), 'invalid v: must be a valid number', [SENT]],
        ['checkVerticalStress depth', () => checkVerticalStress(100, SENT, 'kPa'), 'invalid depth: must be a valid number', [SENT]],
        ['checkVerticalStress unit', () => checkVerticalStress(100, 10, SENT), `invalid unit: must be one of 'kPa', 'MPa'`, [SENT]],
        ['checkVerticalStress < min', () => checkVerticalStress(0.001, 10, 'kPa', 'sv'), 'invalid sv: must be >= the minimum vertical stress at the depth', ['0.001']],
        ['checkVerticalStress > max', () => checkVerticalStress(99999, 10, 'kPa', 'sv'), 'invalid sv: must be <= the maximum vertical stress at the depth', ['99999']],
        ['intrpDefPp unit', () => intrpDefPp(5, SENT), `invalid unit: must be one of 'kPa', 'MPa'`, [SENT]],
        ['intrpDefSvSvp unit', () => intrpDefSvSvp(5, SENT), `invalid unit: must be one of 'kPa', 'MPa'`, [SENT]],
        ['mergeByDepthStartEnd iterate funMerge回傳數字', () => mergeByDepthStartEnd(rowsMerge, { keyValue: 'v', typeDetect: 'iterate', funMerge: () => 5 }), 'invalid funMerge result: must be a non-empty object', []],
        ['mergeByDepthStartEnd iterate funMerge回傳null', () => mergeByDepthStartEnd(rowsMerge, { keyValue: 'v', typeDetect: 'iterate', funMerge: () => null }), 'invalid funMerge result: must be a non-empty object', []],
        ['mergeByDepthStartEnd sequence funMerge回傳數字', () => mergeByDepthStartEnd(rowsMerge, { keyValue: 'v', typeDetect: 'sequence', funMerge: () => 5 }), 'invalid funMerge result: must be a non-empty object', []],
        ['mergeByDepthStartEnd sequence funMerge回傳空物件', () => mergeByDepthStartEnd(rowsMerge, { keyValue: 'v', typeDetect: 'sequence', funMerge: () => ({}) }), 'invalid funMerge result: must be a non-empty object', []],
        ['calcCptLayer method', () => calcCptLayer([{ depth: 1 }], SENT), 'invalid method: must be a supported method name', [SENT]],
        ['calcCptLayers methods數字', () => calcCptLayers([{ depth: 1 }], 5), 'invalid methods: must be a method name or a non-empty array of method names', []],
        ['calcCptLayers methods空陣列', () => calcCptLayers([{ depth: 1 }], []), 'invalid methods: must be a method name or a non-empty array of method names', []],
        ['calcCptLayers methods null', () => calcCptLayers([{ depth: 1 }], null), 'invalid methods: must be a method name or a non-empty array of method names', []],
        ['calcCptLayers methods內之無效名稱', () => calcCptLayers([{ depth: 1 }], [SENT]), 'invalid method: must be a supported method name', [SENT]],
        ['dtIntrpPsdBySize GSD元素', () => dtIntrpPsdBySize({ GSD: [0.075, SENT, 19], GSP: [20, 80, 100] }, [1, 5], { useShowLog: false }), 'invalid dt.GSD[1]: must be a valid number', [SENT]],
        ['dtIntrpPsdBySize GSP元素', () => dtIntrpPsdBySize({ GSD: [0.075, 4.75, 19], GSP: [20, SENT, 100] }, [1, 5], { useShowLog: false }), 'invalid dt.GSP[1]: must be a valid number', [SENT]],
        ['dtIntrpPsdBySize keyGSD改名後訊息帶新名', () => dtIntrpPsdBySize({ gsd: [0.075, SENT, 19], gsp: [20, 80, 100] }, [1, 5], { keyGSD: 'gsd', keyGSP: 'gsp', useShowLog: false }), 'invalid dt.gsd[1]: must be a valid number', [SENT]],
        ['intrpPsdBySize psizes元素', () => intrpPsdBySize(rowsPsd, [1, SENT]), 'invalid psizes[1]: must be a valid number', [SENT]],
        ['intrpPsdBySize psizes首元素Infinity', () => intrpPsdBySize(rowsPsd, [Infinity]), 'invalid psizes[0]: must be a valid number', []],
        ['intrpPsdBySize psizes僅含null(非有效陣列, 名稱句型, 本輪未改)', () => intrpPsdBySize(rowsPsd, [null]), 'psizes is not a number or an effective array', []],
        ['calcCptUnitWeight coe_a(首樣本)', () => calcCptUnitWeight([{ ...rowUw, depth: 1, dc: 1, coe_a: SENT }], optUw), 'invalid ltdt[0].coe_a: must be a valid number', [SENT]],
        ['calcCptUnitWeight coe_a(第2樣本帶索引)', () => calcCptUnitWeight([{ ...rowUw, depth: 1, dc: 1 }, { ...rowUw, depth: 2, dc: 2, coe_a: SENT }], optUw), 'invalid ltdt[1].coe_a: must be a valid number', [SENT]],
        ['calcCptCore coe_a', () => calcCptCore({ depth: 5, sv: 0.1, svp: 0.05, qc: 5, fs: 0.05, u0: 0.05, u2: 0.06, coe_a: SENT }, { unitSvSvp: 'MPa' }), 'invalid coe_a: must be a valid number', [SENT]],
    ]

    //逐站點一案(案名即站點名, 供報告之throw訊息全集表對照)
    for (let [name, run, expected, echoes] of T) {
        it(`訊息為V19固定句型且不含輸入值: ${name}`, function() {
            let msg = tryRun(run)
            assert.strictEqual(msg, expected, `[${name}]訊息須為固定句型`)
            for (let e of echoes) {
                assert.ok(!msg.includes(e), `[${name}]訊息不得含輸入值[${e}]`)
            }
        })
    }

    it('getCptDepthHcOpt: retKind無效之訊息為固定句型, 不含輸入值', async function() {
        let msg = null
        try {
            await getCptDepthHcOpt([{ depth: 0.5, qc: 1 }], SENT)
        }
        catch (err) {
            msg = err.message
        }
        assert.strictEqual(msg, 'invalid retKind: must be a supported kind')
        assert.ok(!msg.includes(SENT), '訊息不得含輸入值')
    })

    it('relaPorous: 乾單位重、飽和單位重介於0與水單位重之間, err為固定句型(不含輸入值與水單位重之值)', function() {
        let r = relaPorous(5.5, null, 2.7, null)
        assert.strictEqual(r.err, '乾單位重<=水單位重')
        let r2 = relaPorous(null, 6.5, 2.7, null)
        let first = r2.err.split(', ')[0]
        assert.strictEqual(first, '飽和單位重<=水單位重')
        assert.ok(!first.includes('6.5'), '訊息不得含輸入值')
    })

    //本輪未改(A規則: 計算所得之數值不重判; 站名為固定程式常數), 以逐字釘住使其改動須經裁示
    it('本輪未改: relaPorous、relaPlasticity之「反算」差距訊息仍帶數值(數值診斷, 非拋錯, 待裁示)', function() {
        let r = relaPorous(16, 19, 2.7, null)
        assert.ok(/輸入乾單位重\[[^\]]+\]與反算出乾單位重\[[^\]]+\]差距過大/.test(r.err), r.err)
    })

    it('mergeByDepthStartEnd: 欄位值缺漏之invalid vl0、invalid vl1(兩種typeDetect)', function() {
        for (let typeDetect of ['iterate', 'sequence']) {
            let m0 = tryRun(() => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1 }, { depthStart: 1, depthEnd: 2, v: 'a' }], { keyValue: 'v', typeDetect }))
            assert.strictEqual(m0, 'invalid vl0', typeDetect)
            let m1 = tryRun(() => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, v: 'a' }, { depthStart: 1, depthEnd: 2 }], { keyValue: 'v', typeDetect }))
            assert.strictEqual(m1, 'invalid vl1', typeDetect)
        }
    })

    it('calcCptUnitWeight: 後續樣本起訖深度無效之訊息帶欄位名而不帶值', function() {
        let msg = tryRun(() => calcCptUnitWeight([{ ...rowUw, depth: 1, ds: 0.5, de: 1.5 }, { ...rowUw, depth: 2, ds: SENT, de: 2.5 }], optUw))
        assert.strictEqual(msg, '第 1 樣本的起始深度[ds]或結束深度[de]非數字')
        assert.ok(!msg.includes(SENT))
    })

    it('calcLayersByCompress: 分層鍵之值無效, 訊息帶鍵名不帶值', function() {
        let msg = tryRun(() => calcLayersByCompress([{ depthStart: 0, depthEnd: 0.01, type: Infinity }, { depthStart: 0.01, depthEnd: 0.02, type: 'b' }, { depthStart: 0.02, depthEnd: 5, type: 'c' }], { numMaxLayers: 2, keyMgType: 'type' }))
        assert.strictEqual(msg, 'invalid key[type] in the this layer')
    })

})


describe(`unit-messages: 拋錯前不回顯輸入(V20), 以可觸及之站點實測`, function() {

    let rowUw = { qc: 5, fs: 0.05, u2: 0.06, coe_a: 0.75, note: SENT }
    let optUw = { unitSvSvp: 'MPa', method: 'Robertson(1986)', rsatIni: 19.5, keyDepth: 'dc', keyDepthStart: 'ds', keyDepthEnd: 'de' }
    let edOk = [[1, 2], [2, 3]]

    //表: [站點, 執行, 預期拋出之訊息]; 輸入皆帶note=哨兵, 修前版於拋錯前以console回顯整列/整個物件
    let T = [
        ['calcCptUnitWeight 起訖深度', () => calcCptUnitWeight([{ ...rowUw, depth: 1, ds: 0.5, de: 1.5 }, { ...rowUw, depth: 2, ds: 'abc', de: 2.5 }], optUw), '第 1 樣本的起始深度[ds]或結束深度[de]非數字'],
        ['calcCptUnitWeight coe_a', () => calcCptUnitWeight([{ ...rowUw, depth: 1, dc: 1, coe_a: 'abc' }], optUw), 'invalid ltdt[0].coe_a: must be a valid number'],
        ['calcLayersByCompress 分層鍵', () => calcLayersByCompress([{ depthStart: 0, depthEnd: 0.01, type: Infinity, note: SENT }, { depthStart: 0.01, depthEnd: 0.02, type: 'b', note: SENT }, { depthStart: 0.02, depthEnd: 5, type: 'c', note: SENT }], { numMaxLayers: 2, keyMgType: 'type' }), 'invalid key[type] in the this layer'],
        ['calcCptLayer method', () => calcCptLayer([{ depth: 1, note: SENT }], SENT), 'invalid method: must be a supported method name'],
        ['intrpPsdBySize psizes', () => intrpPsdBySize([{ size: 1, fraction: 10, note: SENT }], null), 'psizes is not a number or an effective array'],
        ['intrpPsdBySize 無有效列', () => intrpPsdBySize([{ size: 0, fraction: 10, note: SENT }], 1), 'invalid rs'],
        ['buildIntrpSvSvp svs', () => buildIntrpSvSvp({ svs: [[1, 2]], svps: edOk, rds: edOk, rsats: edOk, note: SENT }, 1.5), '無法建構內插垂直總應力函數'],
        ['buildIntrpSvSvp svps', () => buildIntrpSvSvp({ svs: edOk, svps: [], rds: edOk, rsats: edOk, note: SENT }, 1.5), '無法建構內插垂直有效應力函數'],
        ['buildIntrpSvSvp rds', () => buildIntrpSvSvp({ svs: edOk, svps: edOk, rds: [], rsats: edOk, note: SENT }, 1.5), '無法建構內插乾單位重函數'],
        ['buildIntrpSvSvp rsats', () => buildIntrpSvSvp({ svs: edOk, svps: edOk, rds: edOk, rsats: [], note: SENT }, 1.5), '無法建構內插乾單位重函數'],
        ['mergeByDepthStartEnd iterate vl0', () => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, note: SENT }, { depthStart: 1, depthEnd: 2, v: 'a', note: SENT }], { keyValue: 'v', typeDetect: 'iterate' }), 'invalid vl0'],
        ['mergeByDepthStartEnd iterate vl1', () => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, v: 'a', note: SENT }, { depthStart: 1, depthEnd: 2, note: SENT }], { keyValue: 'v', typeDetect: 'iterate' }), 'invalid vl1'],
        ['mergeByDepthStartEnd sequence vl0', () => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, note: SENT }, { depthStart: 1, depthEnd: 2, v: 'a', note: SENT }], { keyValue: 'v', typeDetect: 'sequence' }), 'invalid vl0'],
        ['mergeByDepthStartEnd sequence vl1', () => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, v: 'a', note: SENT }, { depthStart: 1, depthEnd: 2, note: SENT }], { keyValue: 'v', typeDetect: 'sequence' }), 'invalid vl1'],
    ]

    for (let [name, run, expected] of T) {
        it(`拋錯時無console輸出且不含哨兵: ${name}`, function() {
            let r = capture(run)
            assert.ok(!r.outs.some((s) => s.includes(SENT)), `[${name}]console不得回顯輸入`)
            assert.strictEqual(r.outs.length, 0, `[${name}]拋錯路徑不得有console輸出`)
            assert.strictEqual(r.err, expected, `[${name}]須拋出預期訊息(確認走到該站點)`)
        })
    }

    //鑑別力自檢: 擷取器抓得到console輸出(否則「0筆」可能只是沒擷到)
    it('capture自檢: 擷取器收得到console.log/warn/error之哨兵', function() {
        let r = capture(() => {
            console.log({ note: SENT })
            console.warn(SENT)
            console.error([SENT])
        })
        assert.strictEqual(r.outs.length, 3)
        assert.ok(r.outs.every((s) => s.includes(SENT)))
    })

})


describe(`unit-messages: 深度函數族之索引句型(補逐站案: 起訖深度、非遞增、群組用起訖深度陣列)`, function() {

    let rowsG = [{ depth: 0.5 }, { depth: 1.5 }]

    //asThrow, 回傳錯誤陣列之函數(checkDepth等)改以拋錯形式取得訊息, 與其他案共用同一斷言
    let asThrow = (errs) => {
        throw new Error(errs.join('; '))
    }

    //表: [站點, 執行, 預期訊息, 不得出現於訊息之輸入值]
    let T = [
        ['groupByDepthStartEnd depthStartAndEnds起始深度非數字', () => groupByDepthStartEnd(rowsG, [{ depthStart: SENT, depthEnd: 1 }]), 'invalid depthStartAndEnds[0].depthStart: must be a valid number', [SENT]],
        ['groupByDepthStartEnd depthStartAndEnds結束深度非數字', () => groupByDepthStartEnd(rowsG, [{ depthStart: 0, depthEnd: SENT }]), 'invalid depthStartAndEnds[0].depthEnd: must be a valid number', [SENT]],
        ['groupByDepthStartEnd depthStartAndEnds起始大於結束', () => groupByDepthStartEnd(rowsG, [{ depthStart: 7.25, depthEnd: 1.75 }]), 'invalid depthStartAndEnds[0].depthStart: must be <= depthStartAndEnds[0].depthEnd', ['7.25', '1.75']],
        ['checkDepth 重複深度', () => asThrow(checkDepth([{ depth: 7.25 }, { depth: 7.25 }])), 'invalid rows[1].depth: must be > rows[0].depth', ['7.25']],
        ['checkDepthStartEnd 起始大於結束', () => asThrow(checkDepthStartEnd([{ depthStart: 7.25, depthEnd: 1.75 }])), 'invalid rows[0].depthStart: must be <= rows[0].depthEnd', ['7.25', '1.75']],
        ['checkDepthStartEnd 連續模式之起點不等於前列終點', () => asThrow(checkDepthStartEnd([{ depthStart: 0, depthEnd: 7.25 }, { depthStart: 8.5, depthEnd: 9 }])), 'invalid rows[1].depthStart: must be equal to rows[0].depthEnd', ['7.25', '8.5']],
        ['checkDepthStartEnd 重疊模式之起點小於前列終點', () => asThrow(checkDepthStartEnd([{ depthStart: 0, depthEnd: 7.25 }, { depthStart: 1.75, depthEnd: 9 }], { stateConn: 'overlap' })), 'invalid rows[1].depthStart: must be >= rows[0].depthEnd', ['7.25', '1.75']],
        ['calcDepthStartEndByDepth 中點深度非數字', () => calcDepthStartEndByDepth([{ depth: 0.5 }, { depth: SENT }]), 'invalid rows[1].depth: must be a valid number', [SENT]],
        ['calcDepthStartEndByDepth 重複深度', () => calcDepthStartEndByDepth([{ depth: 7.25 }, { depth: 7.25 }]), 'invalid rows[1].depth: must be > rows[0].depth', ['7.25']],
        ['calcDepthStartEndByGroup 重複深度', () => calcDepthStartEndByGroup([{ depth: 7.25, group: 'a' }, { depth: 7.25, group: 'b' }]), 'invalid rows[1].depth: must be > rows[0].depth', ['7.25']],
    ]

    for (let [name, run, expected, echoes] of T) {
        it(`訊息為V19固定句型且不含輸入值: ${name}`, function() {
            let msg = tryRun(run)
            assert.strictEqual(msg, expected, `[${name}]訊息須為固定句型`)
            for (let e of echoes) {
                assert.ok(!msg.includes(e), `[${name}]訊息不得含輸入值[${e}]`)
            }
        })
    }

})


describe(`unit-messages: 原始碼掃描(守門)`, function() {

    let dirSrc = fileURLToPath(new URL('../src/', import.meta.url))

    //範圍: src下全部.mjs, 但排除屬他批之液化計算與垂直應力計算(calcLiquefaction*.mjs、calcVerticalStress.mjs)
    let listFiles = (dir) => {
        let r = []
        for (let f of fs.readdirSync(dir)) {
            let p = path.join(dir, f)
            if (fs.statSync(p).isDirectory()) {
                r.push(...listFiles(p))
            }
            else if (f.endsWith('.mjs') && !/^(calcLiquefaction.*|calcVerticalStress)\.mjs$/.test(f)) {
                r.push(p)
            }
        }
        return r
    }
    let files = listFiles(dirSrc)
    let sites = []
    for (let f of files) {
        for (let s of scanMsgSites(fs.readFileSync(f, 'utf8'))) {
            sites.push({ file: path.basename(f), ...s })
        }
    }

    //內插式之分類: 名稱、索引為允許(NAME_EXPRS, 各檔通用); 只在特定檔才是名稱或固定片語者限該檔(NAME_EXPRS_BY_FILE; 例: key在calcCptLayers為參數值, 在calcLayersByCompress為欄位名); 其餘視為帶值
    let NAME_EXPRS = new Set(['k', 'k - 1', 'keyDepth', 'keyDepthStart', 'keyDepthEnd', 'keyGroup', 'keyGSD', 'keyGSP', 'keySize', 'keyFraction'])
    let NAME_EXPRS_BY_FILE = {
        'calcClassifyUscs.mjs': ['key', 'msg', 'nm1', 'nm2', 'inv', 'tar', 'cErrLL', 'cErrPI'], //tar於key2為空時為ckJudge之固定界限值(0或100), 由下方「ckJudge之呼叫」案釘住
        'calcLayersByCompress.mjs': ['key'],
        'checkVerticalStress.mjs': ['lable'],
    }
    let valueExprsOf = (file, exprs) => {
        let ok = new Set(NAME_EXPRS_BY_FILE[file] ?? [])
        return exprs.filter((e) => !NAME_EXPRS.has(e) && !ok.has(e))
    }
    let valueExprs = (s) => valueExprsOf(s.file, s.exprs)

    //站點數: 逐檔釘住[throw, push, assign](檔名 -> 站數; 無站點之檔不列), 新增、消失或遷移皆須同步檢視
    let SITES_BY_FILE = {
        '_num.mjs': [1, 0, 0],
        '_soilGroup.mjs': [1, 0, 0],
        'buildInterpFun.mjs': [2, 0, 0],
        'buildSvsAndSvps.mjs': [1, 0, 0],
        'calcClassifyUscs.mjs': [2, 6, 0],
        'calcCpt.mjs': [2, 0, 0],
        'calcCptLayers.mjs': [9, 0, 0],
        'calcCptUnitWeight.mjs': [10, 0, 0],
        'calcDepthByDepthStartEnd.mjs': [2, 2, 0],
        'calcDepthStartEndByConnect.mjs': [3, 3, 0],
        'calcDepthStartEndByDepth.mjs': [7, 2, 0],
        'calcDepthStartEndByGroup.mjs': [4, 3, 0],
        'calcEstmVerticalStress.mjs': [4, 0, 0],
        'calcLayersByCompress.mjs': [7, 0, 0],
        'calcLayersByMerge.mjs': [1, 0, 0],
        'calcPropInterfaceFrictionAngle.mjs': [3, 0, 0],
        'checkDepth.mjs': [0, 2, 0],
        'checkDepthStartEnd.mjs': [0, 5, 0],
        'checkVerticalStress.mjs': [5, 0, 0],
        'complementDepthData.mjs': [5, 0, 0],
        'cutByDepthStartEnd.mjs': [3, 0, 0],
        'dtEstmOcr.mjs': [2, 0, 0],
        'dtEstmRelativeDensity.mjs': [3, 0, 0],
        'dtIntrpPsdBySize.mjs': [6, 0, 0],
        'dtIntrpPsdContentIso.mjs': [4, 0, 0],
        'dtIntrpPsdContentUscs.mjs': [4, 0, 0],
        'estmOcr.mjs': [2, 0, 0],
        'estmRelativeDensity.mjs': [6, 0, 0],
        'getCptDepthHcOpt.mjs': [2, 0, 0],
        'groupByDepthStartEnd.mjs': [6, 5, 0],
        'intrpDefParam.mjs': [2, 0, 0],
        'intrpPsdBySize.mjs': [5, 0, 0],
        'mergeByDepthStartEnd.mjs': [9, 0, 0],
        'relaPlasticity.mjs': [2, 0, 13],
        'relaPorous.mjs': [0, 0, 11], //含反算迴圈次數上限之err('反算未收斂', 不帶輸入值)
        'sepDepthStartEndByDepth.mjs': [3, 0, 0],
    }

    it('掃描範圍與站點數(逐檔釘住; 新增、消失或遷移皆須同步檢視)', function() {
        assert.strictEqual(files.length, 60, '掃描檔數')
        let got = {}
        for (let s of sites) {
            got[s.file] = got[s.file] || [0, 0, 0]
            got[s.file][['throw', 'push', 'assign'].indexOf(s.kind)]++
        }
        assert.deepStrictEqual(got, SITES_BY_FILE, '各檔站點數[throw, push, assign]')
        let cnt = (kind) => sites.filter((s) => s.kind === kind).length
        assert.deepStrictEqual([cnt('throw'), cnt('push'), cnt('assign')], [128, 28, 24], '站點總數[throw, push, assign]')
    })

    //ckJudge之key2、value2: 帶入訊息之tar於key2為空時取value2, 故須釘住每一處呼叫之第4、5引數皆為程式內字面值(`''`與0或100), 不得為輸入
    it('calcClassifyUscs之ckJudge呼叫: 第4、5引數為字面界限值(tar不會帶入輸入值)', function() {
        let src = fs.readFileSync(path.join(dirSrc, 'calcClassifyUscs.mjs'), 'utf8')
        let calls = [...src.matchAll(/\bckJudge\(([^)]*)\)/g)].map((m) => m[1]).filter((a) => !/^key1,/.test(a))
        assert.ok(calls.length >= 10, `ckJudge呼叫數[${calls.length}]`)
        for (let a of calls) {
            assert.ok(/^(?:'[A-Za-z]+'|key), [A-Za-z]+, '[<>]', '', (?:0|100)$/.test(a) || /^key, value, '[<>]', '', (?:0|100)$/.test(a), `ckJudge(${a})之第4、5引數須為''與0或100`)
        }
    })

    //V19/V20: 拋錯與錯誤陣列之訊息, 內插式只可為名稱、索引或固定片語
    it('throw與err.push之訊息, 內插式皆為名稱或索引(不帶輸入值)', function() {
        let bad = sites.filter((s) => s.kind !== 'assign' && valueExprs(s).length > 0)
        assert.deepStrictEqual(bad.map((s) => `${s.file}:${s.line} ${s.arg}`), [])
    })

    //本輪未改(A規則, 待裁示): 非拋錯之數值診斷訊息(kpErr), 內插值為有效數字(輸入或反算); 以各檔站數與式釘住
    it('kpErr指定之訊息: 帶值者僅限relaPlasticity與relaPorous之數值診斷(各檔站數與式釘住)', function() {
        let withValue = sites.filter((s) => s.kind === 'assign' && valueExprs(s).length > 0)
        let byFile = {}
        for (let s of withValue) {
            byFile[s.file] = byFile[s.file] || { n: 0, exprs: new Set() }
            byFile[s.file].n++
            for (let e of valueExprs(s)) {
                byFile[s.file].exprs.add(e)
            }
        }
        let out = {}
        for (let f of Object.keys(byFile)) {
            out[f] = { n: byFile[f].n, exprs: [...byFile[f].exprs].sort() }
        }
        assert.deepStrictEqual(out, {
            'relaPlasticity.mjs': { n: 10, exprs: ['LL', 'PI', 'PL', '_LL', '_PI', '_PL'] },
            'relaPorous.mjs': { n: 4, exprs: ['GS', '_GS', '_e', '_rd', '_rsat', 'e', 'rd', 'rsat'] },
        })
    })

    //V20: 拋錯之前一行不得為console(修前有31站), 受useShowLog守門者(dt*函數, 預設開啟)為既有之選項, 逐檔釘住
    it('throw之前一行不得為無條件之console; useShowLog守門之console逐檔釘住', function() {
        let throws = sites.filter((s) => s.kind === 'throw')
        let bare = throws.filter((s) => /^console\./.test(s.prev))
        assert.deepStrictEqual(bare.map((s) => `${s.file}:${s.line}`), [])
        let guarded = {}
        for (let s of throws.filter((x) => /^if \(useShowLog\) console\./.test(x.prev))) {
            guarded[s.file] = (guarded[s.file] || 0) + 1
        }
        assert.deepStrictEqual(guarded, {
            'dtEstmOcr.mjs': 2,
            'dtEstmRelativeDensity.mjs': 3,
            'dtIntrpPsdBySize.mjs': 6,
            'dtIntrpPsdContentIso.mjs': 1,
            'dtIntrpPsdContentUscs.mjs': 1,
        })
    })

    /* eslint-disable no-template-curly-in-string -- 掃描器自測之夾具為含${}之原始碼字串 */
    //盲點自測(§11): 註解、字串內之站點關鍵字不算; 字串內之//不是註解; 正規式字面值內之引號不影響其後解析; 巢狀樣板字串
    it('掃描器自測: 盲點寫法', function() {
        let fx = [
            '// throw new Error(`commented ${x}`)',
            '/* err.push(`block ${y}`) */',
            'let s = \'throw new Error(`in string ${z}`)\' // tail',
            'let u = "http://example.com/a"',
            'let re = /[\'"`]/g',
            'if (a) throw new Error(`invalid ${k}: must be ${a ? `x ${b}` : \'y\'}`)',
            'errs.push(`e1 ${k - 1}`) // trailing',
            'kpErr[\'q\'] = `v[${val}]`',
            'console.log(1)',
            'throw new Error(\'plain\')',
        ].join('\n')
        let r = scanMsgSites(fx)
        assert.deepStrictEqual(r.map((s) => [s.line, s.kind, s.exprs]), [
            [6, 'throw', ['k', 'a ? `x ${b}` : \'y\'']],
            [7, 'push', ['k - 1']],
            [8, 'assign', ['val']],
            [10, 'throw', []],
        ])
        assert.strictEqual(r[3].prev, 'console.log(1)')
        assert.strictEqual(r[0].prev, 'let re = /[\'"`]/g')
    })

    //正例自驗: 修前之寫法會被判為帶值(否則「0筆」可能只是掃不到)
    it('掃描器正例: 修前之帶值寫法被判為帶值, 條件式之索引不誤判', function() {
        let old = scanMsgSites('throw new Error(`rd[${rd}] is not a number`)\nthrow new Error(`${lable}[${v}](${unit}) < min[${vmin}]`)')
        assert.deepStrictEqual(old.map((s) => valueExprsOf('checkVerticalStress.mjs', s.exprs)), [['rd'], ['v', 'unit', 'vmin']])
        let fine = scanMsgSites('errs.push(`invalid rows[${k}].${keyDepth}: must be > rows[${k - 1}].${keyDepth}`)')
        assert.deepStrictEqual(fine.map((s) => valueExprsOf('checkDepth.mjs', s.exprs)), [[]])
    })

    //正例自驗(各檔之名稱限該檔): 把calcCptLayers之key(參數值)、calcClassifyUscs之tar移到他檔, 或把key於calcCptLayers改回帶值寫法, 皆須判為帶值
    it('掃描器正例: 名稱之白名單限定於各檔(同名之運算式於他檔視為帶值)', function() {
        let ic = scanMsgSites('throw new Error(`key[${key}] must be Ic or Icn`)')
        assert.deepStrictEqual(valueExprsOf('calcCptLayers.mjs', ic[0].exprs), ['key'], 'calcCptLayers之key為參數值')
        assert.deepStrictEqual(valueExprsOf('calcLayersByCompress.mjs', ic[0].exprs), [], 'calcLayersByCompress之key為欄位名')
        let tar = scanMsgSites('err.push(`invalid ${nm1}: must be ${inv} ${tar}`)')
        assert.deepStrictEqual(valueExprsOf('calcClassifyUscs.mjs', tar[0].exprs), [])
        assert.deepStrictEqual(valueExprsOf('relaPorous.mjs', tar[0].exprs), ['nm1', 'inv', 'tar'])
    })

    //mapE4(液化凍結測試與liqDuel於舊側輸出套用之訊息對映)自測: 逐規則之新舊句型, 一般文字不誤改, 並以凍結值釘住被改寫之範圍
    describe(`liqMsgMap: mapE4之範圍`, function() {

        it('逐規則: 舊句型 -> 新句型', function() {
            let T = [
                ['第 19 樣本結束深度depthEnd[30.26]不等於第 20 個樣本起始深度depthStart[30.63]', 'invalid rows[19].depthStart: must be equal to rows[18].depthEnd'],
                ['第 3 樣本結束深度depthEnd[5]大於第 4 個樣本起始深度depthStart[4]', 'invalid rows[3].depthStart: must be >= rows[2].depthEnd'],
                ['第 2 個樣本起始深度depthStart[7]大於結束深度depthEnd[3]', 'invalid rows[2].depthStart: must be <= rows[2].depthEnd'],
                ['第 5 樣本起始深度depthStart[abc]非有效數字', 'invalid rows[5].depthStart: must be a valid number'],
                ['第 5 樣本結束深度depthEnd[abc]非有效數字', 'invalid rows[5].depthEnd: must be a valid number'],
                ['svp[1](kPa) < min[2](kPa) in depth[3](m)', 'invalid svp: must be >= the minimum vertical stress at the depth'],
                ['sv[9](MPa) > max[2](MPa) in depth[3](m)', 'invalid sv: must be <= the maximum vertical stress at the depth'],
                ['乾單位重[10]<=水單位重[9.81]', '乾單位重<=水單位重'],
                ['飽和單位重[10]<=水單位重[9.81]', '飽和單位重<=水單位重'],
            ]
            for (let [o, n] of T) {
                assert.strictEqual(mapE4(`a;${o};b`), `a;${n};b`, o)
            }
        })

        it('一般文字、新句型、非字串皆不改寫(冪等)', function() {
            let same = ['', 'rd[1] is not a number', '第 1 樣本中點深度depth[x]非有效數字', 'invalid rows[1].depthStart: must be a valid number', '乾單位重<=水單位重', '深度[0-1]: invalid x', 'svp[1](kPa) < min[2](MPa) in depth[3](m)']
            for (let s of same) {
                assert.strictEqual(mapE4(s), s, s)
            }
            assert.strictEqual(mapE4(null), null)
            assert.strictEqual(mapE4(5), 5)
            let o = { a: 1 }
            assert.strictEqual(mapE4(o), o)
            let t = mapE4('第 1 樣本結束深度depthEnd[1]不等於第 2 個樣本起始深度depthStart[2]')
            assert.strictEqual(mapE4(t), t)
        })

        //凍結值(液化1.2.49之輸出)中被改寫者: 僅state、err、logs三欄中之下列片段; 其餘文字逐字不變
        it('對凍結值之改寫範圍: 7個欄位, 皆為接續檢核或最大值檢核之片段, 片段以外之文字不變', function() {
            let j = JSON.parse(fs.readFileSync(fileURLToPath(new URL('./unit-liquefactionFrozen.json', import.meta.url)), 'utf8'))
            let rxOld = /第 \d+ 樣本結束深度\w+\[[^\]]*\]不等於第 \d+ 個樣本起始深度\w+\[[^\]]*\]|\w+\[[^\]]*\]\((?:kPa|MPa)\) > max\[[^\]]*\]\((?:kPa|MPa)\) in depth\[[^\]]*\]\(m\)/g
            let rxNew = /invalid rows\[\d+\]\.\w+: must be equal to rows\[\d+\]\.\w+|invalid \w+: must be <= the maximum vertical stress at the depth/g
            let nField = 0
            let nFrag = 0
            for (let c of j.cases) {
                for (let f of ['state', 'err', 'logs']) {
                    let s = c[f]
                    if (typeof s !== 'string') {
                        continue
                    }
                    let t = mapE4(s)
                    //把舊句型與新句型各換成占位後須相同(即片段以外之文字不變)
                    assert.strictEqual(t.replace(rxNew, '\u0000'), s.replace(rxOld, '\u0000'), `${c.fn}#${c.seed}.${f}`)
                    if (t !== s) {
                        nField++
                        nFrag += (s.match(rxOld) ?? []).length
                    }
                }
            }
            assert.deepStrictEqual([nField, nFrag], [7, 50], '被改寫之欄位數與片段數')
        })

    })
    /* eslint-enable no-template-curly-in-string */

})


describe(`unit-messages: calcClassifyUscs 之錯誤記錄(B26)、輸入轉換(cvInput)與標記語意(M4)`, function() {

    let base = { ctGravel: 0, ctSand: 10, ctSilt: 60, ctClay: 30 }
    let MSG_LL = `invalid LL: must be a valid number, '-' or 'NP'`
    let MSG_PI = `invalid PI: must be a valid number, '-' or 'NP'`

    //B26: 修前ckJudge遇非有限數(含相加溢位成Infinity)經judge拋'invalid x1: must be a valid number', 整個函數拋錯而非回報err
    it('B26: 相加溢位成Infinity之細粒料含量, 回報err而不拋錯', function() {
        for (let sign of [1, -1]) {
            let r = null
            assert.doesNotThrow(() => {
                r = calcClassifyUscs({ ctGravel: 0, ctSand: 10, ctSilt: sign * 1e308, ctClay: sign * 1e308, LL: 40, PI: 10 })
            })
            assert.strictEqual(r.USCS, '')
            assert.deepStrictEqual(r.err, ['invalid rFineContent: must be a valid number']) //同一欄位只記一筆(外審F4: ckJudge0To100連呼兩次不重複)
            assert.strictEqual(r.msg, 'invalid rFineContent: must be a valid number')
        }
    })

    it('B26: 粗粒料含量溢位成Infinity, 回報err而不拋錯', function() {
        let r = null
        assert.doesNotThrow(() => {
            r = calcClassifyUscs({ ctGravel: 1e308, ctSand: 1e308, ctSilt: 10, ctClay: 10, LL: 40, PI: 10 })
        })
        assert.strictEqual(r.USCS, '')
        assert.deepStrictEqual(r.err, ['invalid rCoarseContent: must be a valid number'])
    })

    it('ckJudge: 範圍與數值之err為固定句型, 不含輸入值', function() {
        let r1 = calcClassifyUscs({ ctGravel: 0, ctSand: 10, ctSilt: 90, ctClay: 20, LL: 40, PI: 10 }) //細粒料110
        assert.deepStrictEqual(r1.err, ['invalid rFineContent: must be <= 100'])
        let r2 = calcClassifyUscs({ ctGravel: 0, ctSand: 10, ctSilt: -20, ctClay: 5, LL: 40, PI: 10 }) //細粒料-15
        assert.deepStrictEqual(r2.err, ['invalid rFineContent: must be >= 0'])
        let r3 = calcClassifyUscs({ ctGravel: 60, ctSand: 30, ctSilt: 3, ctClay: 2, Cu: -1, Cc: -2 })
        assert.deepStrictEqual(r3.err, ['invalid Cu: must be >= 0', 'invalid Cc: must be >= 0'])
        let r4 = calcClassifyUscs({ ctGravel: 60, ctSand: 30, ctSilt: 5, ctClay: 5, Cu: SENT, Cc: 1 })
        assert.deepStrictEqual(r4.err, ['invalid Cu: must be a valid number'])
        for (let r of [r1, r2, r3, r4]) {
            for (let s of ['110', '-15', '-1', '-2', SENT]) {
                assert.ok(!r.msg.includes(s), `msg不得含輸入值[${s}]`)
            }
        }
    })

    //2a E5: cvInput對null、陣列、布林、物件原樣視為非數字, 僅於分類需要該欄位時回報錯誤, 不拋錯
    it('cvInput: LL、PI為null、陣列、布林、物件時回報err(固定句型, 不含值), 不拋錯', function() {
        for (let bad of [null, [45], [SENT], true, false, {}, { v: SENT }]) {
            let rLL = null
            assert.doesNotThrow(() => {
                rLL = calcClassifyUscs({ ...base, LL: bad, PI: 10 })
            })
            assert.deepStrictEqual(rLL.err, [MSG_LL], `LL[${util.inspect(bad)}]`)
            assert.strictEqual(rLL.USCS, '')
            let rPI = null
            assert.doesNotThrow(() => {
                rPI = calcClassifyUscs({ ...base, LL: 45, PI: bad })
            })
            assert.deepStrictEqual(rPI.err, [MSG_PI], `PI[${util.inspect(bad)}]`)
            assert.ok(!rLL.msg.includes(SENT) && !rPI.msg.includes(SENT))
        }
    })

    it('cvInput: Cu、Cc為null、陣列、布林時回報err(非數字), 不拋錯', function() {
        for (let bad of [null, [1], true]) {
            let r = null
            assert.doesNotThrow(() => {
                r = calcClassifyUscs({ ctGravel: 60, ctSand: 30, ctSilt: 5, ctClay: 5, Cu: bad, Cc: 1 })
            })
            assert.deepStrictEqual(r.err, ['invalid Cu: must be a valid number'], `Cu[${util.inspect(bad)}]`)
        }
    })

    //M4: 標記'-'、'NP'(去頭尾空白、區分大小寫)代表非塑性, 計算A-line時LL視為40、PI視為0
    it('M4: 標記之LL視為40、PI視為0(以A-line分類鑑別, 非僅「不報錯」)', function() {
        let u = (dt) => calcClassifyUscs({ ...base, ...dt }).USCS
        //鑑別前提: LL=20或PI>=18.25時同組資料分類為CL, 才分得出標記代換之值
        assert.strictEqual(u({ LL: 20, PI: 10 }), 'CL')
        assert.strictEqual(u({ LL: 45, PI: 20 }), 'CL')
        //LL標記: 視為40(PI=10低於A-line之14.6, 為ML); 若視為20則為CL
        for (let m of ['NP', '-', ' NP ', ' - ']) {
            assert.strictEqual(u({ LL: m, PI: 10 }), 'ML', `LL[${m}]`)
        }
        //PI標記: 視為0(低於A-line, 為ML); 若視為A-line以上之值則為CL
        for (let m of ['NP', '-', ' NP ', ' - ']) {
            assert.strictEqual(u({ LL: 45, PI: m }), 'ML', `PI[${m}]`)
        }
        assert.strictEqual(u({ LL: 'NP', PI: 'NP' }), u({ LL: 40, PI: 0 }))
    })

    it('M4: 小寫np、空字串、其餘非數字字串不套用標記, 於需要處回報err', function() {
        for (let bad of ['np', 'Np', '', ' ', 'abc', SENT]) {
            let r1 = calcClassifyUscs({ ...base, LL: bad, PI: 10 })
            assert.deepStrictEqual(r1.err, [MSG_LL], `LL[${bad}]`)
            let r2 = calcClassifyUscs({ ...base, LL: 45, PI: bad })
            assert.deepStrictEqual(r2.err, [MSG_PI], `PI[${bad}]`)
        }
    })

})


describe(`unit-messages: calcCpt之sv、svp為null、dtIntrpPsdBySize與intrpPsdBySize之psizes與端點`, function() {

    //2a §5 第2項: 深度無效時內插函數回null, 修前以svsvp.sv取值拋TypeError
    it('stress: 深度無效時預設內插回null, sv、svp、u0記null而不拋錯', function() {
        let r = null
        assert.doesNotThrow(() => {
            r = stress([{ depth: 'abc', u2: 0.1 }])
        })
        assert.deepStrictEqual([r[0].sv, r[0].svp, r[0].u0], [null, null, null])
    })

    it('stress: 自訂intrpSv回傳null、undefined、無sv之物件, sv、svp記null而不拋錯', function() {
        for (let ret of [null, undefined, {}, 5, 'x']) {
            let r = null
            assert.doesNotThrow(() => {
                r = stress([{ depth: 1, u2: 0.1 }], { intrpSv: () => ret })
            }, `intrpSv回傳[${util.inspect(ret)}]`)
            assert.strictEqual(r[0].sv, null, `sv[${util.inspect(ret)}]`)
            assert.strictEqual(r[0].svp, null, `svp[${util.inspect(ret)}]`)
            assert.strictEqual(typeof r[0].u0, 'number')
        }
    })

    it('calcCpt: 深度無效之列不拋TypeError', function() {
        let r = null
        assert.doesNotThrow(() => {
            r = calcCpt([{ depth: 'abc', qc: 1, fs: 0.01, u2: 0.1, coe_a: 0.75 }, { depth: 1, qc: 1, fs: 0.01, u2: 0.1, coe_a: 0.75 }], { unitSvSvp: 'MPa' })
        })
        assert.ok(Array.isArray(r))
    })

    //K3: psizes為位置參數但無效(非有效數字亦非全為有效數字之非空陣列), 改用預設之ASTM篩孔, opt.debug為true時以固定句型提示
    describe(`dtIntrpPsdBySize: psizes無效改用預設`, function() {

        let dt = { GSD: [0.075, 4.75, 19], GSP: [20, 80, 100] }
        let optQ = { useShowLog: false }
        let dflt = dtIntrpPsdBySize(dt, undefined, optQ)

        it('預設為22個ASTM篩孔', function() {
            assert.strictEqual(dflt.length, 22)
            assert.deepStrictEqual([dflt[0].size, dflt[21].size], [101.6, 0.001])
        })

        it('無效之psizes(含陣列中混入無效元素)結果同未給psizes, 不拋錯', function() {
            for (let bad of [SENT, NaN, Infinity, '0x10', [1, SENT], [SENT], [], {}, true, [null], ['1', NaN]]) {
                let r = null
                assert.doesNotThrow(() => {
                    r = dtIntrpPsdBySize(dt, bad, optQ)
                }, `psizes[${util.inspect(bad)}]`)
                assert.deepStrictEqual(r, dflt, `psizes[${util.inspect(bad)}]`)
            }
        })

        //有效之psizes(數字、十進位字串、字串陣列)皆採用, 不退回預設; 內插之通過百分比以轉number後之值計算
        //(輸出之size欄位於陣列形式維持傳入之元素原樣, 本輪未改)
        it('有效之psizes(數字、十進位字串、字串陣列)採用而不退回預設', function() {
            let ref = dtIntrpPsdBySize(dt, [1, 5], optQ)
            assert.strictEqual(ref.length, 2)
            assert.notDeepStrictEqual(ref, dflt)
            assert.deepStrictEqual(dtIntrpPsdBySize(dt, ['1', ' 5 '], optQ).map((v) => v.fraction), ref.map((v) => v.fraction))
            assert.deepStrictEqual(dtIntrpPsdBySize(dt, ' 5 ', optQ), { size: 5, fraction: ref[1].fraction })
        })

        //警告每行程每tag與key只出一次(wsemi getOptReader之去重表, 全域): 本案先重設去重表, 使結果不依賴同一行程內他測試檔(mocha平行時同一worker依序載入多檔)是否已觸發同一警告
        it('opt.debug為true時提示一次(固定句型, 不含傳入之值); 未給或debug非true時不提示', function() {
            getOptReader.resetWarned()
            let msgs = []
            let funLog = (msg, info) => {
                msgs.push([msg, info])
            }
            //未給psizes(undefined、null)與debug非true: 不提示
            dtIntrpPsdBySize(dt, undefined, { ...optQ, debug: true, funLog })
            dtIntrpPsdBySize(dt, null, { ...optQ, debug: true, funLog })
            dtIntrpPsdBySize(dt, [1, SENT], { ...optQ, funLog })
            dtIntrpPsdBySize(dt, [1, SENT], { ...optQ, debug: 'true', funLog })
            assert.deepStrictEqual(msgs, [])
            //無效之psizes且debug為true: 提示
            dtIntrpPsdBySize(dt, [1, SENT], { ...optQ, debug: true, funLog })
            assert.strictEqual(msgs.length, 1, '警告筆數(同tag與key每行程一次)')
            //同一tag與key再觸發不再提示(去重之正向對照)
            dtIntrpPsdBySize(dt, [1, SENT], { ...optQ, debug: true, funLog })
            assert.strictEqual(msgs.length, 1, '去重: 第二次不再提示')
            assert.strictEqual(msgs[0][0], '[w-geo dtIntrpPsdBySize] invalid opt.psizes: must be a valid number or a non-empty array of valid numbers, using default the ASTM sieve sizes')
            assert.deepStrictEqual(msgs[0][1], { fn: 'w-geo dtIntrpPsdBySize', reason: 'invalid', key: 'psizes' })
            assert.ok(!msgs[0][0].includes(SENT))
        })

    })

    //2a §5 第3項: psizes陣列之各元素須為有效數字(位置參數, 無效即拒), 修前以Math.log(NaN)得null且console回顯
    describe(`intrpPsdBySize: psizes元素與端點`, function() {

        let pfss = [{ size: 10, fraction: 100 }, { size: 5, fraction: 50 }, { size: 1, fraction: 20 }]

        it('psizes陣列含無效元素即拒(訊息帶索引不帶值), 含Infinity、NaN、null、布林、空字串', function() {
            for (let [bad, k] of [[[2, SENT], 1], [[Infinity], 0], [[NaN, 2], 0], [[2, null], 1], [[2, true], 1], [[2, ''], 1], [['0x10'], 0]]) {
                let msg = tryRun(() => intrpPsdBySize(pfss, bad))
                assert.strictEqual(msg, `invalid psizes[${k}]: must be a valid number`, util.inspect(bad))
            }
        })

        it('psizes為有效數字字串之陣列, 轉number後內插, 結果同數字', function() {
            assert.deepStrictEqual(intrpPsdBySize(pfss, ['2', ' 7 ']), intrpPsdBySize(pfss, [2, 7]))
        })

        //2a §5 第9項: 端點列(最大、最小粒徑)直接回傳其通過百分比, 修前回傳原值(可為字串或非數字)
        it('端點: 通過百分比為字串之列轉為number回傳', function() {
            let rs = [{ size: '10', fraction: '100' }, { size: ' 1 ', fraction: ' 20 ' }]
            let top = intrpPsdBySize(rs, 20)
            let bottom = intrpPsdBySize(rs, 0.5)
            assert.strictEqual(top, 100)
            assert.strictEqual(bottom, 20)
            assert.deepStrictEqual(intrpPsdBySize(rs, [20, 0.5, 10, 1]), [100, 20, 100, 20])
        })

        it('端點: 通過百分比非有效數字之列整列剔除, 端點取下一個有效列', function() {
            //最小粒徑列之通過百分比為'abc': 剔除後最小有效粒徑為5
            let low = [{ size: 10, fraction: 100 }, { size: 5, fraction: 50 }, { size: 1, fraction: 'abc' }]
            let r1 = intrpPsdBySize(low, 0.5)
            assert.strictEqual(r1, 50)
            assert.strictEqual(typeof r1, 'number')
            //最大粒徑列之通過百分比為'Infinity'(首列須有效, 故置於後): 剔除後最大有效粒徑為5
            let high = [{ size: 1, fraction: 20 }, { size: 10, fraction: 'Infinity' }, { size: 5, fraction: 50 }]
            let r2 = intrpPsdBySize(high, 20)
            assert.strictEqual(r2, 50)
            assert.strictEqual(typeof r2, 'number')
            //剔除之列不影響內插(2介於1與5之間, 只用有效列)
            assert.strictEqual(intrpPsdBySize(high, 5), 50)
        })

        it('端點: 粒徑非正、通過百分比為負(未施篩孔之-1)之列整列剔除', function() {
            let rs = [{ size: 10, fraction: 100 }, { size: 5, fraction: 50 }, { size: 0.5, fraction: -1 }, { size: 0, fraction: 5 }, { size: -3, fraction: 5 }]
            assert.strictEqual(intrpPsdBySize(rs, 0.01), 50)
        })

    })

})


describe(`unit-messages: Number取代cdbl(isenum守門後之純轉換)`, function() {

    //規則: isenum為真之值, Number(v)與cdbl(v)逐位相同(含-0); isenum為假者不得改用Number(例: '1e400'經cdbl被截為MAX_VALUE)
    let corpus = [
        0, -0, 1, -1, 1.5, 0.1, 1e21, 1e-7, 123456789.12345679, Number.MAX_VALUE, Number.MIN_VALUE, -Number.MAX_VALUE, Number.EPSILON,
        '0', '-0', '+3', '1.5', ' 7 ', '\t8\n', '5e0', '5E+2', '.5', '5.', '-.5e-2', '1e308', '-1e308', '0.1', '000123', '1e21', '1e-7', '5e-324',
    ]

    it('isenum為真之值: Object.is(Number(v), cdbl(v))', function() {
        for (let v of corpus) {
            assert.ok(isenum(v), `語料[${util.inspect(v)}]須為有效數字(語料自驗)`)
            assert.ok(Object.is(Number(v), cdbl(v)), `Number與cdbl須逐位相同[${util.inspect(v)}]`)
        }
    })

    it('isenum為假而cdbl與Number相異之值(守門不可省)', function() {
        for (let v of ['1e400', '-1e400', 'Infinity', 'abc', '0x10', '1e-400']) {
            assert.ok(!isenum(v), `[${v}]非有效數字`)
        }
        //'1e400'經cdbl被截為MAX_VALUE, Number得Infinity: 兩者相異, 故僅限isenum守門後替換
        assert.ok(!Object.is(Number('1e400'), cdbl('1e400')))
        assert.ok(!Object.is(Number('abc'), cdbl('abc')))
    })

})
