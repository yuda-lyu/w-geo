import assert from 'assert'
import dtIntrpPsdBySize from '../src/dtIntrpPsdBySize.mjs'
import calcIntrpPsdContentIso from '../src/calcIntrpPsdContentIso.mjs'
import calcIntrpPsdContentUscs from '../src/calcIntrpPsdContentUscs.mjs'
import buildSvsAndSvps from '../src/buildSvsAndSvps.mjs'
import calcEstmVerticalStress from '../src/calcEstmVerticalStress.mjs'
import * as mEstmVs from '../src/calcEstmVerticalStress.mjs'
import buildInterpFun from '../src/buildInterpFun.mjs'
import smoothDepthByKey from '../src/smoothDepthByKey.mjs'
import { calcCpt } from '../src/calcCpt.mjs'
import calcPropInterfaceFrictionAngle from '../src/calcPropInterfaceFrictionAngle.mjs'
import calcClassifyUscs from '../src/calcClassifyUscs.mjs'
import relaPlasticity from '../src/relaPlasticity.mjs'
import relaPorous from '../src/relaPorous.mjs'


//給了opt卻不生效之修正(D-GE02~D-GE05)、位置參數檢測與點數不足(D-GE06、D-GE07)、標記去空白(D-GE10)、自動清除(D-GE14)、svps首點(D-GE17)
//各案之期望值取自「同一函數以預設鍵名或未給該值」之結果或獨立之算式, 不取修前之輸出


//cloneJson, 測試資料只含原始型別
let cloneJson = (v) => JSON.parse(JSON.stringify(v))


//approxEq, 平均值之浮點加總次序可能不同, 以相對1e-9比對
let approxEq = (a, b) => {
    return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))
}


describe(`unit-optApplied`, function() {

    describe(`D-GE02 dtIntrpPsdBySize 讀 opt.keyGSP`, function() {

        let GSD = '[101.6, 76.2, 50.8, 25.4, 19.0, 9.5, 4.75, 2.0, 0.85, 0.425, 0.25, 0.15, 0.106, 0.075, 0.027, 0.018, 0.011, 0.008, 0.006, 0.003, 0.001, 0.0, 0.0, 0.0]'
        let GSP = '[100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, -1.0, 100.0, 99.0, 96.0, 86.0, 74.0, 61.0, 51.0, 32.0, 16.0, 0.0, 0.0, 0.0]'
        let GSPDecoy = '[100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0, 100.0]'
        let opt = { keyGSP: 'myGSP', useShowLog: false }

        //預設鍵名之結果(正向對照, 修前修後皆綠)
        let rDef = dtIntrpPsdBySize({ GSD, GSP }, undefined, { useShowLog: false })

        it(`預設鍵名(GSD、GSP)可算出各粒徑之通過百分比(正向對照)`, function() {
            assert.ok(Array.isArray(rDef) && rDef.length === 22, 'default keys should give 22 sizes')
        })

        it(`opt.keyGSP 指定之欄位與預設鍵名同值時, 結果與預設鍵名相同`, function() {
            //規格: opt.keyGSP 為通過百分比之欄位名
            let r = dtIntrpPsdBySize({ GSD, myGSP: GSP }, undefined, opt)
            assert.strict.deepStrictEqual(r, rDef)
        })

        it(`opt.keyGSP 指定時讀該欄位, 不讀同列之 GSP 欄位`, function() {
            //規格: 有 opt.keyGSP 即以其欄位為準
            let r = dtIntrpPsdBySize({ GSD, GSP: GSPDecoy, myGSP: GSP }, undefined, opt)
            let rDecoy = dtIntrpPsdBySize({ GSD, GSP: GSPDecoy }, undefined, { useShowLog: false })
            assert.ok(JSON.stringify(rDecoy) !== JSON.stringify(rDef), 'precondition: decoy must give a different result')
            assert.strict.deepStrictEqual(r, rDef)
        })

        it(`opt.keyGSP 指定之欄位不存在時拋 invalid dt.GSP(不退回讀 GSP 欄位)`, function() {
            //規格: 通過百分比為必要資料, 指定欄位缺漏即錯誤
            assert.throws(() => dtIntrpPsdBySize({ GSD, GSP }, undefined, opt), (e) => {
                return e instanceof Error && e.message === 'invalid dt.GSP'
            })
        })

        it(`opt.keyGSD 與 opt.keyGSP 皆指定時, 結果與預設鍵名相同`, function() {
            let r = dtIntrpPsdBySize({ myGSD: GSD, myGSP: GSP }, undefined, { keyGSD: 'myGSD', keyGSP: 'myGSP', useShowLog: false })
            assert.strict.deepStrictEqual(r, rDef)
        })

        it(`calcIntrpPsdContentIso 給 opt.keyGSP 時該列有結果, 與預設鍵名相同`, function() {
            //規格: 經 calcIntrpPsdContent* 之路徑亦生效, 不因讀錯欄位而靜默無結果
            let a = calcIntrpPsdContentIso([{ GSD, GSP }], { useShowLog: false })[0]
            let b = calcIntrpPsdContentIso([{ GSD, myGSP: GSP }], opt)[0]
            assert.ok(a.ctClayISO !== undefined, 'precondition: default keys should give ISO contents')
            delete a.GSP
            delete b.myGSP
            assert.strict.deepStrictEqual(b, a)
        })

        it(`calcIntrpPsdContentUscs 給 opt.keyGSP 時該列有結果, 與預設鍵名相同`, function() {
            let a = calcIntrpPsdContentUscs([{ GSD, GSP }], { useShowLog: false })[0]
            let b = calcIntrpPsdContentUscs([{ GSD, myGSP: GSP }], opt)[0]
            assert.ok(Object.keys(a).length > 2, 'precondition: default keys should give USCS contents')
            delete a.GSP
            delete b.myGSP
            assert.strict.deepStrictEqual(b, a)
        })

    })

    describe(`D-GE03 buildSvsAndSvps、calcEstmVerticalStress 轉傳深度鍵名`, function() {

        let rows = [
            { depth: 1.2, rd: 16.1, rsat: 19.2 },
            { depth: 3.7, rd: 16.6, rsat: 19.7 },
            { depth: 6.1, rd: 17.3, rsat: 20.4 },
        ]
        let rowsDc = rows.map((v) => {
            return { dc: v.depth, rd: v.rd, rsat: v.rsat }
        })

        it(`buildSvsAndSvps 給 opt.keyDepth='dc' 時, 結果與預設鍵名相同`, function() {
            //規格: opt.keyDepth 為樣本深度之欄位名, 結果之數值不因鍵名而異
            let rDef = buildSvsAndSvps(cloneJson(rows))
            let r = buildSvsAndSvps(cloneJson(rowsDc), { keyDepth: 'dc' })
            assert.ok(rDef && rDef.svs.length === 5, 'precondition: default keys should give 5 nodes')
            assert.strict.deepStrictEqual(r, rDef)
        })

        it(`buildSvsAndSvps 給 opt.keyDepthStart、opt.keyDepthEnd 時, 結果與預設鍵名相同`, function() {
            //規格: 起訖深度鍵名須一路轉傳至反算起訖深度與計算應力
            let rDef = buildSvsAndSvps(cloneJson(rows))
            let r = buildSvsAndSvps(cloneJson(rows), { keyDepthStart: 'ds', keyDepthEnd: 'de' })
            assert.strict.deepStrictEqual(r, rDef)
        })

        it(`buildSvsAndSvps 之 rds、rsats 之深度取自 opt.keyDepth`, function() {
            let r = buildSvsAndSvps(cloneJson(rowsDc), { keyDepth: 'dc' })
            let ds = r.rds.map((v) => v[0])
            assert.strict.deepStrictEqual(ds, [0, 1.2, 3.7, 6.1, 12.2])
            assert.strict.deepStrictEqual(r.rsats.map((v) => v[0]), ds)
        })

        it(`calcEstmVerticalStress 給 opt.keyDepth='dc' 時, 各列之 sv、svp、rd、rsat 與預設鍵名相同`, function() {
            //規格: 以 calcEstmVerticalStress 給 opt.keyDepth:'dc' 驗證
            let pick = (v) => {
                return { sv: v.sv, svp: v.svp, rd: v.rd, rsat: v.rsat }
            }
            let rDef = calcEstmVerticalStress(cloneJson(rows)).map(pick)
            let r = calcEstmVerticalStress(cloneJson(rowsDc), { keyDepth: 'dc' }).map(pick)
            assert.ok(rDef.every((v) => typeof v.sv === 'number' && v.sv > 0), 'precondition: default keys should give sv')
            assert.strict.deepStrictEqual(r, rDef)
        })

    })

    describe(`D-GE04 buildInterpFun 之 stairs 範圍上限進位至 0.1m`, function() {

        let rows = [
            { depth: 0.5, v: 11 },
            { depth: 1.2, v: 22 },
            { depth: 2.03, v: 33 },
        ]

        it(`範圍內之內插不變(正向對照)`, function() {
            let fun = buildInterpFun(rows, 'depth', 'v')
            assert.strict.deepStrictEqual(fun([0.5, 1.0, 2.03]), [11, 22, 33])
        })

        it(`最深樣本 2.03m, 內插 2.05m 與 2.1m 得最深樣本之值`, function() {
            //規格: buildInterpFun 呼叫 calcDepthMax 時之本意為進位(以 0.1m 為單位取較大值)
            let fun = buildInterpFun(rows, 'depth', 'v')
            assert.strict.deepStrictEqual(fun([2.05, 2.1]), [33, 33])
        })

        it(`超過進位後之上限(2.11m)仍為超出範圍`, function() {
            let fun = buildInterpFun(rows, 'depth', 'v')
            let r = fun(2.11)
            assert.ok(r !== null && typeof r === 'object' && r.err === 'out of x-range', 'should be out of x-range')
        })

        it(`最深樣本恰在 0.1m 格點(2.0m)時上限即 2.0m, 2.05m 為超出範圍`, function() {
            let fun = buildInterpFun([{ depth: 0.5, v: 11 }, { depth: 2.0, v: 33 }], 'depth', 'v')
            assert.strict.deepStrictEqual(fun(2.0), 33)
            let r = fun(2.05)
            assert.ok(r !== null && typeof r === 'object' && r.err === 'out of x-range', 'should be out of x-range')
        })

        it(`linear 模式不使用範圍上限, 2.05m 仍為超出範圍(正向對照)`, function() {
            let fun = buildInterpFun(rows, 'depth', 'v', { mode: 'linear' })
            let r = fun(2.05)
            assert.ok(r !== null && typeof r === 'object' && r.err === 'out of x-range', 'should be out of x-range')
        })

    })

    describe(`D-GE05 smoothDepthByKey 窗形之優先序與不改呼叫端物件`, function() {

        //深度間距 0.03m(上下 8 點在 0.25m 內), 值逐筆相異
        let n = 30
        let mkRows = (keyDepth) => {
            let rs = []
            for (let i = 0; i < n; i++) {
                rs.push({
                    [keyDepth]: Number((1 + i * 0.03).toFixed(2)),
                    v: Number((1 + ((i * 7) % 11) * 0.37 + i * 0.013).toFixed(3)),
                })
            }
            return rs
        }
        let rows = mkRows('depth')

        //oracleDepth, 與自身深度差小於 h 之全部點之平均
        let oracleDepth = (rs, h) => {
            return rs.map((r) => {
                let vs = rs.filter((t) => Math.abs(t.depth - r.depth) < h).map((t) => t.v)
                return vs.reduce((a, b) => a + b, 0) / vs.length
            })
        }

        //oracleCount, 上下各 c 點(含自身)之平均
        let oracleCount = (rs, c) => {
            return rs.map((r, k) => {
                let vs = rs.slice(Math.max(0, k - c), Math.min(rs.length - 1, k + c) + 1).map((t) => t.v)
                return vs.reduce((a, b) => a + b, 0) / vs.length
            })
        }

        let check = (rs, expect, key = 'v') => {
            assert.ok(rs.length === expect.length, 'length should match')
            rs.forEach((r, k) => {
                assert.ok(approxEq(r[key], expect[k]), `row ${k} should match`)
            })
        }

        it(`前提: 深度窗 0.25m 與點數窗 5 之結果至少一處不同`, function() {
            let a = oracleDepth(rows, 0.25)
            let b = oracleCount(rows, 5)
            assert.ok(a.some((v, k) => Math.abs(v - b[k]) > 1e-6), 'oracles must differ')
        })

        it(`只給 ranger.depthHalf 時用深度窗`, function() {
            //規格: countHalf 未給, depthHalf 給了而有效 → 深度窗
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { depthHalf: 0.25 } }), oracleDepth(rows, 0.25))
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { depthHalf: '0.1' } }), oracleDepth(rows, 0.1))
        })

        it(`ranger.countHalf 無效而 ranger.depthHalf 有效時用深度窗`, function() {
            for (let c of [-1, 1.5, 'abc', null]) {
                check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: c, depthHalf: 0.1 } }), oracleDepth(rows, 0.1))
            }
        })

        it(`ranger.countHalf 為 Infinity 或 '0x10' 時視為無效, ranger.depthHalf 有效即用深度窗`, function() {
            //規格: countHalf 須為非負之有效整數(wsemi iseint 之 count), Infinity 與 16 進位字串無效 → 退至 depthHalf
            for (let c of [Infinity, '0x10']) {
                check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: c, depthHalf: 0.1 } }), oracleDepth(rows, 0.1))
            }
        })

        it(`只給 ranger.countHalf 時用點數窗(正向對照)`, function() {
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: 2 } }), oracleCount(rows, 2))
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: 0 } }), oracleCount(rows, 0))
        })

        it(`ranger.countHalf 與 ranger.depthHalf 皆給時用點數窗(明給之點數優先)`, function() {
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: 2, depthHalf: 0.25 } }), oracleCount(rows, 2))
        })

        it(`兩者皆未給或皆無效時用點數窗 5(維持直接呼叫者之預設)`, function() {
            check(smoothDepthByKey(cloneJson(rows), 'v'), oracleCount(rows, 5))
            check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: {} }), oracleCount(rows, 5))
            for (let h of [0, -0.1, 'abc', Infinity, null]) {
                check(smoothDepthByKey(cloneJson(rows), 'v', { ranger: { countHalf: 'x', depthHalf: h } }), oracleCount(rows, 5))
            }
        })

        it(`不改寫呼叫端 rows 之物件(深度字串不被改為數字)`, function() {
            //規格: 先複製再寫入, 不改呼叫端物件
            let rs = rows.map((v) => {
                return { depth: String(v.depth), v: v.v }
            })
            let bak = cloneJson(rs)
            let r = smoothDepthByKey(rs, 'v', { ranger: { countHalf: 2 } })
            assert.strict.deepStrictEqual(rs, bak)
            assert.ok(r.every((v) => typeof v.depth === 'number'), 'output depth should be number')
            check(r, oracleCount(rows, 2))
        })

        it(`key 值以 get 讀取(含繼承自原型之屬性)者, 複本仍帶該值, 結果與一般物件相同`, function() {
            //規格: 平滑之值取自 get(row, key), 複製後須寫入複本(修前為就地寫入 v[key])
            let rsI = rows.map((r) => {
                let o = Object.create({ v: r.v })
                o.depth = r.depth
                return o
            })
            check(smoothDepthByKey(rsI, 'v', { ranger: { countHalf: 2 } }), oracleCount(rows, 2))
        })

        it(`calcCpt 之 methodSmooth='average' 未給 ranger 時以預設 depthHalf=0.25 用深度窗`, function() {
            //規格: calcCpt.smooth 之預設 ranger 只給 depthHalf: 0.25
            let rs = rows.map((v, k) => {
                return { depth: v.depth, qc: v.v, fs: Number((0.02 + k * 0.001).toFixed(4)), u2: Number((0.01 + (k % 5) * 0.002).toFixed(4)), coe_a: 0.8 }
            })
            let r = calcCpt(cloneJson(rs), { unitSvSvp: 'MPa', methodSmooth: 'average' })
            check(r, oracleDepth(rows, 0.25), 'qc')
        })

        it(`calcCpt 之 ranger 給 countHalf 時用點數窗(正向對照)`, function() {
            let rs = rows.map((v, k) => {
                return { depth: v.depth, qc: v.v, fs: Number((0.02 + k * 0.001).toFixed(4)), u2: 0.01, coe_a: 0.8 }
            })
            let r = calcCpt(cloneJson(rs), { unitSvSvp: 'MPa', methodSmooth: 'average', ranger: { countHalf: 3 } })
            check(r, oracleCount(rows, 3), 'qc')
        })

    })

    describe(`D-GE06 calcPropInterfaceFrictionAngle 之 xMeanTarget 須為有效數字`, function() {

        let ps = [
            { x: 1, y: 30 },
            { x: 2, y: 32 },
            { x: 3.5, y: 33.4 },
            { x: 5, y: 36.1 },
        ]
        let msg = 'invalid xMeanTarget: must be a valid number'

        it(`數字與數字字串之結果相同(正向對照)`, async function() {
            let a = await calcPropInterfaceFrictionAngle(ps, 2.5)
            let b = await calcPropInterfaceFrictionAngle(ps, '2.5')
            let c = await calcPropInterfaceFrictionAngle(ps, ' 2.5 ')
            assert.ok(typeof a.BE === 'number' && Number.isFinite(a.BE), 'BE should be finite')
            assert.strict.deepStrictEqual(b, a)
            assert.strict.deepStrictEqual(c, a)
        })

        it(`opt.useRegIntercept=false 時迴歸不取截距(b=0), 結果與預設不同(正向對照)`, async function() {
            //規格: JSDoc opt.useRegIntercept 決定迴歸是否使用截距, 本輪調整入口後仍須轉交 regLine
            let a = await calcPropInterfaceFrictionAngle(ps, 2.5)
            let b = await calcPropInterfaceFrictionAngle(ps, 2.5, { useRegIntercept: false })
            assert.ok(a.rgl.b !== 0, 'precondition: data has a nonzero intercept')
            assert.ok(b.rgl.b === 0, 'no intercept when useRegIntercept is false')
            assert.ok(Math.abs(a.BE - b.BE) > 1e-6, 'BE should differ')
        })

        it(`非有效數字者 reject, 訊息固定且不含輸入值`, async function() {
            //規格: K2 一般參數必給、isenum 判定、V19 固定訊息、V20 不回顯
            let vs = [undefined, null, '0x10', Infinity, -Infinity, NaN, 'abc', '', '1e400', true, [], {}]
            for (let v of vs) {
                await assert.rejects(calcPropInterfaceFrictionAngle(ps, v), (e) => {
                    return e instanceof Error && e.message === msg
                })
            }
        })

    })

    describe(`D-GE07 calcPropInterfaceFrictionAngle 有效點數不足 3 點時之錯誤`, function() {

        let msg = 'invalid ltdt: must be an array of at least 3 points with valid x and y'

        it(`有效點數 1、2 時 reject Error, 訊息固定`, async function() {
            //規格: 信賴區間之 t 分布自由度為點數-2, 點數不足時給明確錯誤
            let cases = [
                [{ x: 1, y: 30 }],
                [{ x: 1, y: 30 }, { x: 2, y: 32 }],
                [{ x: 1, y: 30 }, { x: 'abc', y: 31 }, { x: 2, y: 32 }],
            ]
            for (let ps of cases) {
                for (let useRegIntercept of [true, false]) {
                    await assert.rejects(calcPropInterfaceFrictionAngle(ps, 1.5, { useRegIntercept }), (e) => {
                        return e instanceof Error && e.message === msg
                    })
                }
            }
        })

        it(`有效點數 0(空陣列、全為無效點)時 reject Error, 訊息固定(維持既有分支)`, async function() {
            //規格: 有效點數為 0 時維持既有之 'no effective data' 錯誤, 不落入點數不足 3 之訊息
            let cases = [
                [],
                [{ x: 'abc', y: 30 }, { x: 2, y: null }],
            ]
            let logBak = console.log
            console.log = () => {} //該分支既有之 console.log 不屬本輪, 測試時靜音
            try {
                for (let ps of cases) {
                    await assert.rejects(calcPropInterfaceFrictionAngle(ps, 1.5), (e) => {
                        return e instanceof Error && e.message === 'no effective data'
                    })
                }
            }
            finally {
                console.log = logBak
            }
        })

        it(`有效點數 3 時可算出 BE、UE、LE(正向對照)`, async function() {
            let r = await calcPropInterfaceFrictionAngle([{ x: 1, y: 30 }, { x: 2, y: 32 }, { x: 3, y: 33 }], 1.5)
            assert.ok([r.BE, r.UE, r.LE].every((v) => Number.isFinite(v)), 'BE, UE, LE should be finite')
            assert.ok(r.LE < r.BE && r.BE < r.UE, 'LE < BE < UE')
        })

    })

    describe(`D-GE10 calcClassifyUscs 之 LL、PI 標記比對先去頭尾空白`, function() {

        let base = { LL: '27', PI: '11', Cu: '-', Cc: '-', ctClay: '13', ctSilt: '27', ctSand: '60', ctGravel: '0' }

        it(`' NP'、' NP '、' - ' 與 'NP'、'-' 之結果相同`, function() {
            //規格: dspec §3.2 標記比對一律先去頭尾空白(與 calcLiquefaction 一致)
            let rNP = calcClassifyUscs({ ...base, LL: 'NP', PI: 'NP' })
            let rEmpty = calcClassifyUscs({ ...base, LL: '-', PI: '-' })
            assert.ok(rNP.USCS !== '' && rNP.err === undefined, 'precondition: NP should be accepted')
            assert.strict.deepStrictEqual(calcClassifyUscs({ ...base, LL: ' NP', PI: ' NP ' }), rNP)
            assert.strict.deepStrictEqual(calcClassifyUscs({ ...base, LL: ' - ', PI: '-\t' }), rEmpty)
        })

        it(`標記區分大小寫, 'np' 仍為錯誤(正向對照)`, function() {
            let r = calcClassifyUscs({ ...base, LL: 'np', PI: 'NP' })
            assert.ok(r.USCS === '' && Array.isArray(r.err) && r.err.length === 1, 'np should be an error')
        })

        it(`LL、PI 為非字串之非數字(null、undefined、true、物件)時仍為錯誤(正向對照)`, function() {
            //規格: 只有數字與標記('-'、'NP')為有效值; 去空白只作用於字串
            for (let v of [null, undefined, true, {}]) {
                let r1 = calcClassifyUscs({ ...base, LL: v })
                let r2 = calcClassifyUscs({ ...base, PI: v })
                assert.ok(r1.USCS === '' && Array.isArray(r1.err) && r1.err.length === 1, 'invalid LL should be an error')
                assert.ok(r2.USCS === '' && Array.isArray(r2.err) && r2.err.length === 1, 'invalid PI should be an error')
            }
        })

    })

    describe(`D-GE14 relaPlasticity、relaPorous 之 <=0 值自動清除`, function() {

        let pickP = (r) => {
            return { LL: r.LL, PL: r.PL, PI: r.PI, WC: r.WC, LI: r.LI, CI: r.CI }
        }
        let pickR = (r) => {
            return { rd: r.rd, rsat: r.rsat, GS: r.GS, e: r.e }
        }

        it(`relaPlasticity 有效值不受影響(正向對照)`, function() {
            let r = relaPlasticity(24, 14, 10)
            assert.strict.deepStrictEqual(pickP(r), { LL: 24, PL: 10, PI: 14, WC: null, LI: null, CI: null })
            assert.ok(r.err === undefined, 'no err')
        })

        it(`relaPlasticity 之 LL、PL、PI <=0 時清除且不參與反算, 訊息不含值`, function() {
            //規格: 訊息說「自動清除」即清除; 結果與未給該值相同
            let cases = [
                [[-5, 14, 10], [null, 14, 10], '液限為數字但<=0，自動清除'],
                [[0, 14, 10], [null, 14, 10], '液限為數字但<=0，自動清除'],
                [[-5, 10, null], [null, 10, null], '液限為數字但<=0，自動清除'],
                [[24, 14, -3], [24, 14, null], '塑限為數字但<=0，自動清除'],
                [[24, -2, 10], [24, null, 10], '塑性指數為數字但<=0，自動清除'],
            ]
            for (let [inp, ref, msg] of cases) {
                let r = relaPlasticity(...inp)
                let rr = relaPlasticity(...ref)
                assert.ok(rr.err === undefined, 'precondition: reference has no err')
                assert.strict.deepStrictEqual(pickP(r), pickP(rr))
                assert.strict.deepStrictEqual(r.err, msg)
            }
        })

        it(`relaPorous 之 rd、rsat、GS、e <=0 時清除且不參與反算, 訊息不含值`, function() {
            let rsat = 18.776129032258066
            let rd = 14.240322580645163
            let cases = [
                [[-5, rsat, 2.7, null], [null, rsat, 2.7, null], '乾單位重為數字但<=0，自動清除'],
                [[0, rsat, 2.7, null], [null, rsat, 2.7, null], '乾單位重為數字但<=0，自動清除'],
                [[rd, -1, 2.7, null], [rd, null, 2.7, null], '飽和單位重為數字但<=0，自動清除'],
                [[rd, null, -2.7, 0.86], [rd, null, null, 0.86], '比重為數字但<=0，自動清除'],
                [[rd, null, 2.7, -0.86], [rd, null, 2.7, null], '孔隙比為數字但<=0，自動清除'],
            ]
            for (let [inp, ref, msg] of cases) {
                let r = relaPorous(...inp)
                let rr = relaPorous(...ref)
                assert.ok(rr.err === undefined, 'precondition: reference has no err')
                assert.strict.deepStrictEqual(pickR(r), pickR(rr))
                assert.strict.deepStrictEqual(r.err, msg)
            }
        })

        it(`relaPorous 之 rd 介於 0 與水單位重之間時保留其值並維持原訊息(正向對照)`, function() {
            let r = relaPorous(5, null, 2.7, null)
            assert.ok(r.rd === 5, 'rd kept')
            assert.ok(typeof r.err === 'string' && r.err.indexOf('<=水單位重') >= 0, 'keeps the water unit weight message')
        })

        it(`relaPorous 之 rd、rsat 恰等於水單位重時保留其值並維持原訊息(界線之正向對照)`, function() {
            //規格: >0 且 <=水單位重者保留並提示(含等號), 不清除
            let rw = 9.81 //cnst.rw
            let r1 = relaPorous(rw, null, 2.7, null)
            assert.ok(r1.rd === rw, 'rd kept')
            assert.ok(typeof r1.err === 'string' && r1.err.indexOf('<=水單位重') >= 0, 'rd keeps the water unit weight message')
            let r2 = relaPorous(null, rw, 2.7, null)
            assert.ok(r2.rsat === rw, 'rsat kept')
            assert.ok(typeof r2.err === 'string' && r2.err.indexOf('<=水單位重') >= 0, 'rsat keeps the water unit weight message')
        })

    })

    describe(`D-GE17 calcEstmVerticalStress 之 svps 首點深度取自 svps`, function() {

        let fn = mEstmVs.buildIntrpSvSvp

        it(`內部函數 buildIntrpSvSvp 可供單元測試`, function() {
            assert.ok(typeof fn === 'function', 'buildIntrpSvSvp should be exported')
        })

        it(`svs 首點為 0 而 svps 首點 >0 時, svps 補 [0,0] 後可內插`, function() {
            //規格: dsvp0 應取 svps 首點之深度
            let ed = {
                svs: [[0, 0], [10, 200]],
                svps: [[1, 0], [10, 90]],
                rds: [[0, 16], [10, 16]],
                rsats: [[0, 19], [10, 19]],
            }
            let r = fn(ed, 0.5)
            assert.strict.deepStrictEqual(ed.svps[0], [0, 0])
            assert.strict.deepStrictEqual(ed.svs.length, 2)
            assert.strict.deepStrictEqual([r.sv, r.svp], [10, 0])
        })

        it(`svs 首點 >0 而 svps 首點為 0 時, 只有 svs 補 [0,0]`, function() {
            let ed = {
                svs: [[1, 10], [10, 200]],
                svps: [[0, 0], [10, 90]],
                rds: [[0, 16], [10, 16]],
                rsats: [[0, 19], [10, 19]],
            }
            let r = fn(ed, 0.5)
            assert.strict.deepStrictEqual(ed.svs[0], [0, 0])
            assert.strict.deepStrictEqual(ed.svps.length, 2)
            assert.strict.deepStrictEqual([r.sv, r.svp], [5, 4.5])
        })

    })

})
