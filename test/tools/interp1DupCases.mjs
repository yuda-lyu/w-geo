//重複x之案例與期望值(規則帳本R-INTERP1-DUPX-01), 供unit-interp1DupX.test.mjs於本行程與子行程共用
//期望值之來源: 改版前之src搭wsemi 1.9.108實跑之輸出(2026-12-08), 本套件須保持之
import { inspect } from 'util'
import buildInterpFun from '../../src/buildInterpFun.mjs'
import calcRelaPlasticity from '../../src/calcRelaPlasticity.mjs'
import calcEstmRelativeDensity from '../../src/calcEstmRelativeDensity.mjs'
import intrpPsdBySize from '../../src/intrpPsdBySize.mjs'
import calcLiquefaction from '../../src/calcLiquefaction.mjs'


let fmt = (v) => inspect(v, { depth: null, breakLength: Infinity, maxArrayLength: null, maxStringLength: null })


//執行fn並收集console.log, 回傳{ v, logs }
function runQuiet(fn) {
    let logs = []
    let logOrig = console.log
    console.log = (...a) => logs.push(a.map(fmt).join(' '))
    try {
        let v = fn()
        return { v, logs: logs.join('\n') }
    }
    finally {
        console.log = logOrig
    }
}


let TS = (N160, CSR) => calcLiquefaction.mSettls.SPT.sptVolumetricStrainTokimatsuAndSeed(N160, CSR)

//同深度多筆樣本
let ltMid = [{ depth: 1.5, WC: 20 }, { depth: 3, WC: 25 }, { depth: 3, WC: 30 }, { depth: 4.5, WC: 35 }]
let ltStart = [{ depth: 1, WC: 10 }, { depth: 1, WC: 20 }, { depth: 2, WC: 30 }]
let psMid = [{ x: 1.5, y: 20 }, { x: 3, y: 25 }, { x: 3, y: 30 }, { x: 4.5, y: 35 }]
let psStart = [{ x: 1, y: 10 }, { x: 1, y: 20 }, { x: 2, y: 30 }]
let outOfRange = (ps, x) => ({ err: 'out of x-range', msg: 'invalid px: must be within the x range of ps', data: { ps, x, xmin: ps[0].x, xmax: ps[ps.length - 1].x } })

//同粒徑兩筆
let psdAsc = () => [{ size: 0.001, fraction: 2 }, { size: 0.075, fraction: 30 }, { size: 0.075, fraction: 40 }, { size: 2, fraction: 80 }, { size: 19, fraction: 100 }]
let psizes = [0.001, 0.005, 0.075, 0.1, 2, 4.75]

//PGA=0之兩層, 使CSR=0
let rowsPga0 = () => [
    { depthStart: 0, depthEnd: 2, depth: 1, soilClassification: 'SM', N60: 8, FC: 20, rsat: 19.5, PI: 0, D50: 0.2, D10: 0.02, PGA: 0, Mw: 7.5, waterLevelUsual: 0, waterLevelDesign: 0 },
    { depthStart: 2, depthEnd: 4, depth: 3, soilClassification: 'SP', N60: 15, FC: 2, rsat: 20, PI: 0, D50: 0.2, D10: 0.02, PGA: 0, Mw: 7.5, waterLevelUsual: 0, waterLevelDesign: 0 },
]
let methods = ['sptSeed', 'sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptNJRA1996', 'sptNJRA2017', 'sptTY']
let msgTS = (N160) => `CSR[0]<=0; Volumetric Strain(Tokimatsu And Seed): 出現外插情形 N160=${N160} > N160Max=0，依照CSR=0並給予最小體積應變vstr=0.1%`
let expPga0 = (stl, N160Std, N160Jp, errSeed = '') => Object.fromEntries(methods.map((m) => {
    let N160 = m.startsWith('sptNJRA') || m === 'sptTY' ? N160Jp : N160Std
    return [m, [0.1, stl, (m === 'sptSeed' ? errSeed : '') + msgTS(N160)]]
}))


function getCases() {
    let cs = []
    let add = (name, run, exp) => {
        cs.push({ name, run, exp })
    }

    //buildInterpFun, 查詢深度含重複值本身
    let q = [0, 1.5, 2.25, 3, 3.5, 4.5]
    let qs = [0, 1, 1.5, 2]
    add('buildInterpFun stairs, duplicate depth in middle', () => buildInterpFun(ltMid, 'depth', 'WC')(q), [20, 20, 20, 25, 30, 35])
    add('buildInterpFun stairs, duplicate depth at start', () => buildInterpFun(ltStart, 'depth', 'WC')(qs), [10, 10, 20, 30])
    add('buildInterpFun linear, duplicate depth in middle', () => buildInterpFun(ltMid, 'depth', 'WC', { mode: 'linear' })(q), [outOfRange(psMid, 0), 20, 22.5, 25, 31.666666666666668, 35])
    add('buildInterpFun linear, duplicate depth at start', () => buildInterpFun(ltStart, 'depth', 'WC', { mode: 'linear' })(qs), [outOfRange(psStart, 0), NaN, 25, 30])
    add('buildInterpFun blocks, duplicate depth in middle', () => buildInterpFun(ltMid, 'depth', 'WC', { mode: 'blocks' })(q), [outOfRange(psMid, 0), 25, 25, 25, 35, 35])
    add('buildInterpFun blocks, duplicate depth at start', () => buildInterpFun(ltStart, 'depth', 'WC', { mode: 'blocks' })(qs), [outOfRange(psStart, 0), 20, 30, 30])

    //經buildInterpFun之兩函數
    let ltRp = () => [{ depth: 1.5, WC: 20, LL: 45, PL: 20 }, { depth: 3, WC: 25, LL: 45, PL: 20 }, { depth: 3, WC: 30, LL: 45, PL: 20 }, { depth: 3, LL: 45, PL: 20 }, { depth: 2, LL: 45, PL: 20 }, { depth: 4, LL: 45, PL: 20 }]
    add('calcRelaPlasticity, duplicate depth', () => calcRelaPlasticity(ltRp()).map((v) => [v.WC, v.LI]), [[20, 0], [25, 0.2], [30, 0.4], [25, 0.2], [20, 0], [30, 0.4]])
    let ltRd = () => [{ depth: 1, rd: 14, rdMin: 13, rdMax: 19 }, { depth: 1, rd: 15.5, rdMin: 13, rdMax: 19 }, { depth: 1, rdMin: 13, rdMax: 19 }, { depth: 2, rdMin: 13, rdMax: 19 }, { depth: 3, rd: 16, rdMin: 13, rdMax: 19 }]
    add('calcEstmRelativeDensity, duplicate depth', () => calcEstmRelativeDensity(ltRd()).map((v) => [v.rd, v.Dr]), [[14, 22.61904761904762], [15.5, 51.075268817204304], [14, 22.61904761904762], [15.75, 55.29100529100529], [16, 59.375]])

    //intrpPsdBySize
    add('intrpPsdBySize, duplicate size', () => intrpPsdBySize(psdAsc(), psizes), [2, 12.437611028243037, 30, 43.50466973870346, 79.99999999999999, 87.68445421443832])
    add('intrpPsdBySize, duplicate size, single query', () => intrpPsdBySize(psdAsc(), 0.075), 30)
    //遞減且含重複粒徑者, 中間點於改版前即超出範圍而回null
    add('intrpPsdBySize, duplicate size in descending data', () => intrpPsdBySize(psdAsc().reverse(), psizes), [2, null, null, null, null, null])

    //無重複x之對照
    add('buildInterpFun stairs, no duplicate depth', () => buildInterpFun([{ depth: 1, WC: 10 }, { depth: 2, WC: 20 }, { depth: 3, WC: 30 }], 'depth', 'WC')([0, 1.4, 1.6, 3]), [10, 10, 20, 30])
    add('intrpPsdBySize, no duplicate size', () => intrpPsdBySize([{ size: 0.001, fraction: 2 }, { size: 0.075, fraction: 30 }, { size: 2, fraction: 80 }, { size: 19, fraction: 100 }], [0.001, 0.005, 0.1, 4.75]), [2, 12.437611028243037, 34.380837173379334, 87.68445421443832])

    //TS法體積應變, CSR=0時各曲線之N160皆為0
    let msg = (N160) => [`出現外插情形 N160=${N160} > N160Max=0，依照CSR=0並給予最小體積應變vstr=0.1%`]
    add('TS volumetric strain, CSR=0 gives 0.1%', () => TS(10, 0), { err: msg(10), vstr: 0.1 })
    add('TS volumetric strain, CSR=0 and N160=36.7', () => TS(36.7, 0), { err: msg(36.7), vstr: 0.1 })
    //以下兩值為改版前之既有輸出(N160不大於0之退化情形)
    add('TS volumetric strain, CSR=0 and N160=0', () => TS(0, 0), { err: [], vstr: NaN })
    add('TS volumetric strain, CSR=0 and N160<0', () => TS(-5, 0), { err: ['出現外插情形 N160=-5 < N160Min=0，依照CSR=0並依據最近2點外插體積應變vstr=Infinity%'], vstr: Infinity })
    add('TS volumetric strain, CSR>0 (no duplicate x)', () => TS(10, 0.2), { err: [], vstr: 2.5954951176950654 })
    add('TS volumetric strain, CSR at curve end', () => TS(40, 0.6), { err: ['出現外插情形 N160=40 > N160Max=36.7，依照CSR=0.6並給予最小體積應變vstr=0.1%'], vstr: 0.1 })

    //整流程, PGA=0
    add('calcLiquefaction SPT, PGA=0 settlement by TS', () => calcLiquefaction.calc('SPT', rowsPga0(), { unitSvSvp: 'kPa' }).map((v) => Object.fromEntries(methods.map((m) => [m, [v[`${m}-vstrTS`], v[`${m}-stlTS`], v[`${m}-err`]]]))), [
        expPga0(0.002, 13.6, 17.06613125862718),
        expPga0(0.004, 25.5, 25.610123531184094, '出現外插情形 FC=2 < FCMin=5，依據最近2點外插CRR75=0; '),
    ])

    return cs
}


export { getCases, runQuiet, fmt }
