import fs from 'fs'
import util from 'util'
import assert from 'assert'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import buildInterpFun from '../src/buildInterpFun.mjs'
import buildSvsAndSvps from '../src/buildSvsAndSvps.mjs'
import { smooth, stress, calcCpt, calcCptCore } from '../src/calcCpt.mjs'
import { simplifyRobertson1986, simplifyRobertson1990, simplifyRamsey } from '../src/calcCptClassify.mjs'
import { genLayer, calcCptLayer } from '../src/calcCptLayers.mjs'
import calcCptUnitWeight from '../src/calcCptUnitWeight.mjs'
import calcCptVelocityShear from '../src/calcCptVelocityShear.mjs'
import calcDepthByDepthStartEnd from '../src/calcDepthByDepthStartEnd.mjs'
import calcDepthMaxMin from '../src/calcDepthMaxMin.mjs'
import calcDepthStartEndByConnect from '../src/calcDepthStartEndByConnect.mjs'
import calcDepthStartEndByDepth from '../src/calcDepthStartEndByDepth.mjs'
import calcDepthStartEndByGroup from '../src/calcDepthStartEndByGroup.mjs'
import calcEstmOcr from '../src/calcEstmOcr.mjs'
import calcEstmRelativeDensity from '../src/calcEstmRelativeDensity.mjs'
import calcEstmVerticalStress from '../src/calcEstmVerticalStress.mjs'
import calcLayersByCompress from '../src/calcLayersByCompress.mjs'
import calcLayersByMerge from '../src/calcLayersByMerge.mjs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionExtractErr from '../src/calcLiquefactionExtractErr.mjs'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import calcPropInterfaceFrictionAngle from '../src/calcPropInterfaceFrictionAngle.mjs'
import calcRelaPlasticity from '../src/calcRelaPlasticity.mjs'
import calcVerticalStress from '../src/calcVerticalStress.mjs'
import checkDepth from '../src/checkDepth.mjs'
import checkDepthStartEnd from '../src/checkDepthStartEnd.mjs'
import complementDepthData from '../src/complementDepthData.mjs'
import cutByDepthStartEnd from '../src/cutByDepthStartEnd.mjs'
import dtEstmOcr from '../src/dtEstmOcr.mjs'
import dtEstmRelativeDensity from '../src/dtEstmRelativeDensity.mjs'
import dtIntrpPsdBySize from '../src/dtIntrpPsdBySize.mjs'
import dtIntrpPsdContentIso from '../src/dtIntrpPsdContentIso.mjs'
import dtIntrpPsdContentUscs from '../src/dtIntrpPsdContentUscs.mjs'
import estmRelativeDensity from '../src/estmRelativeDensity.mjs'
import getCptDepthHcOpt from '../src/getCptDepthHcOpt.mjs'
import groupByDepthStartEnd from '../src/groupByDepthStartEnd.mjs'
import intrpPsdBySize from '../src/intrpPsdBySize.mjs'
import mergeByDepthStartEnd from '../src/mergeByDepthStartEnd.mjs'
import relaPorous from '../src/relaPorous.mjs'
import sepDepthStartEndByDepth from '../src/sepDepthStartEndByDepth.mjs'
import smoothDepthByKey from '../src/smoothDepthByKey.mjs'


//spec: opt只讀自有屬性且每鍵一次, 非一般物件視為未給, 無效值視為未給取預設(K3, V4); K3例外之鍵(unitSvSvp, buildInterpFun之mode)給了而無效即throw, 訊息固定不含值(V19, V20)


let readJson = (fn) => JSON.parse(fs.readFileSync(`./test/${fn}`, 'utf8'))


//ser, 序列化供比對(區分undefined, NaN, Infinity, 函數)
let ser = (v) => util.inspect(v, { depth: Infinity, maxArrayLength: Infinity, maxStringLength: Infinity, breakLength: Infinity, compact: true })


//run, 擲錯亦納入結果以供比對
let run = async (f) => {
    try {
        return ser(await f())
    }
    catch (err) {
        return `THROW:${err.message}`
    }
}


//withInherited, 暫時於Object.prototype掛鍵, 模擬原型污染(一般物件即繼承得到該鍵)
let withInherited = async (key, val, f) => {
    assert.ok(Object.getOwnPropertyDescriptor(Object.prototype, key) === undefined, `precondition: Object.prototype has no ${key}`)
    // eslint-disable-next-line no-extend-native -- 刻意模擬原型污染, finally即刪
    Object.defineProperty(Object.prototype, key, { value: val, configurable: true, writable: true, enumerable: false })
    try {
        return await f()
    }
    finally {
        delete Object.prototype[key]
    }
}


//silent, 受測函數既有之console輸出不干擾測試輸出
let silent = async (f) => {
    let log = console.log
    console.log = () => {}
    try {
        return await f()
    }
    finally {
        console.log = log
    }
}


//logsOf, 蒐集console.log
let logsOf = async (f) => {
    let log = console.log
    let ls = []
    console.log = (...args) => {
        ls.push(args.map((a) => util.format('%o', a)).join(' '))
    }
    try {
        try {
            await f()
        }
        catch (err) {
            ls.push(`THROW:${err.message}`)
        }
        return ls
    }
    finally {
        console.log = log
    }
}


//silentSync, 同步版之silent
let silentSync = (f) => {
    let log = console.log
    console.log = () => {}
    try {
        return f()
    }
    finally {
        console.log = log
    }
}


//資料(各列之值逐筆相異)
let rowsDc = () => [{ depth: 1, dc: 11 }, { depth: 3, dc: 13 }, { depth: 7, dc: 17 }]
let rowsSE = () => [{ depthStart: 0, depthEnd: 2, ds: 10, de: 12, value: 'a' }, { depthStart: 2, depthEnd: 5, ds: 12, de: 19, value: 'a' }, { depthStart: 6, depthEnd: 9, ds: 19, de: 23, value: 'b' }]
let rowsInterp = () => [{ depth: 0, value: 1, ds: 0, de: 1 }, { depth: 1, value: 2, ds: 1, de: 3 }, { depth: 3, value: 3, ds: 3, de: 10 }, { depth: 10, value: 4, ds: 40, de: 30 }]
let rowsC = () => [{ depthStart: 0, depthEnd: 2, ds: 0, de: 4, value: 'a', v2: 'p', type: 'a', kind: 'x' }, { depthStart: 2, depthEnd: 5, ds: 4, de: 9, value: 'a', v2: 'q', type: 'a', kind: 'y' }, { depthStart: 5, depthEnd: 9, ds: 9, de: 11, value: 'b', v2: 'q', type: 'b', kind: 'z' }]
let rowsMin = () => [{ depthStart: 5, depthEnd: 9, ds: 7, de: 1 }, { depthStart: 9, depthEnd: 12, ds: 8, de: 3 }]
let rowsCut = () => [{ depth: 1, depthStart: 0, depthEnd: 2, ds: -5, de: 12 }, { depth: 3, depthStart: 2, depthEnd: 4, ds: 2, de: 4 }]
let rowsGap = () => {
    let r = []
    for (let i = 0; i < 40; i++) {
        let qc = 3 + Math.sin(i / 2) + i * 0.05
        //缺漏段短於searchLen預設0.5, 使往後搜尋於範圍內找得到點
        let g = (i >= 12 && i <= 14)
        r.push({ depth: Math.round(i * 10) / 100, qc: g ? null : qc, fs: g ? null : qc / 50, u2: g ? null : qc / 90 })
    }
    return r
}
let rowsVs = () => [{ depth: 1, rd: 17.5, rsat: 18.5, rdB: 14, rsatB: 15 }, { depth: 3, rd: 18, rsat: 19, rdB: 15, rsatB: 16 }, { depth: 6, rd: 18.5, rsat: 19.5, rdB: 16, rsatB: 17 }]
let rowsVsSE = () => [{ depthStart: 0, depthEnd: 2, ds: 0, de: 4, rd: 17.5, rsat: 18.5, rdB: 14, rsatB: 15 }, { depthStart: 2, depthEnd: 5, ds: 4, de: 9, rd: 18, rsat: 19, rdB: 15, rsatB: 16 }]
let rowsDr = () => [{ depth: 1, rd: 16.5, rdMin: 16, rdMax: 17, rd2: 16.2, mn: 15, mx: 18, depth2: 5 }, { depth: 3, rdMin: 16.6, rdMax: 18, rd2: 17.9, mn: 16, mx: 19, depth2: 2 }, { depth: 5, rd: 17.8, rdMin: 17, rdMax: 19, rd2: 18.2, mn: 17, mx: 20, depth2: 9 }]
let rowsOcr = () => [{ compressiveStrength: 3.6, cs2: 7.2, svp: 10 }]
let psd = () => {
    let sizes = [101.6, 76.2, 50.8, 25.4, 19, 9.5, 4.75, 2, 0.85, 0.425, 0.25, 0.15, 0.106, 0.075, 0.027, 0.018, 0.011, 0.008, 0.006, 0.003, 0.001]
    let fr = [100, 100, 100, 100, 99, 97, 95, 92, 90, 88, 85, 80, 75, 70, 55, 45, 36, 28, 20, 12, 6]
    return sizes.map((s, i) => ({ size: s, fraction: fr[i], sz2: s * 2, fr2: fr[i] / 2 }))
}
let dtPsd = () => {
    let sizes = [101.6, 76.2, 50.8, 25.4, 19, 9.5, 4.75, 2, 0.85, 0.425, 0.25, 0.15, 0.106, 0.075, 0.027, 0.018, 0.011, 0.008, 0.006, 0.003, 0.001]
    let fr = [100, 100, 100, 100, 99, 97, 95, 92, 90, 88, 85, 80, 75, 70, 55, 45, 36, 28, 20, 12, 6]
    return {
        GSD: JSON.stringify(sizes),
        GSP: JSON.stringify(fr),
        gsd2: JSON.stringify(sizes.map((s) => s * 2)),
        gsp2: JSON.stringify(fr.map((v) => v / 2)),
    }
}
let rowsUw = readJson('calcCptUnitWeight-rowsIn.json').slice(0, 60)
let rowsCpt = readJson('calcCpt-rowsIn1.json').slice(0, 40)
let rowsLayers = readJson('calcCptLayers-rowsIn.json').slice(0, 60)
let rowsCompress = readJson('calcLayersByCompress-rowsIn.json').slice(0, 400)
let rowsCpga = readJson('calcLiquefactionSptForCriticalPga-rowsIn1.json').slice(0, 5)
let rowsSpt = () => rowsCpga.map((v) => ({ ...v, waterLevelUsual: undefined, waterLevelDesign: undefined, Mw: undefined, PGA: undefined }))

//各函數之基本opt
let optUw = { unitSvSvp: 'MPa' }
let optCpt = { unitSvSvp: 'MPa' }
let optCpga = { Mw: 6.8, unitSvSvp: 'kPa', pgaMax: 0.4, pgaSlice: 0.2, returnLtdtForEachPga: true }
let optSptM = { Mw: 6.8, PGA: 0.3 }


//rowsUwOut, calcCptUnitWeight結果供calcCptVelocityShear使用
let rowsUwOut = () => calcCptUnitWeight(rowsUw, optUw)


//rowsVsIc, calcCptVelocityShear各method所讀之_Ic與_svp欄
let rowsVsIc = () => rowsUwOut().map((v) => ({ ...v, _Ic: v.Ic, _svp: v.svp }))


//rowsLayerType, 供calcCptLayers之genLayer(需depth與type)
let rowsTyped = () => rowsLayers.slice(0, 8).map((v, i) => ({ depth: v.depth, depthStart: v.depthStart, depthEnd: v.depthEnd, type: i < 4 ? 'sand' : 'clay', kind: i < 6 ? 'x' : 'y', ds: v.depthStart + 1, de: v.depthEnd + 1, dd: v.depth + 5 }))


//compressUw, calcLayersByCompress之前置
let compressUw = null
let rowsCompressUw = () => {
    if (compressUw === null) {
        let r = calcCptUnitWeight(rowsCompress, { ...optUw, method: 'Lunne(1997) for Robertson stress exponent' })
        r = calcCpt(r, { ...optCpt, methodSmooth: 'none' })
        compressUw = r.map((v) => ({
            ...v,
            type: simplifyRobertson1990(v.iRobFrQtn, v.iRobBqQtn),
            thickness: 0.02,
        }))
    }
    return compressUw.map((v) => ({ ...v, tp2: v.depth > 4 ? 'm' : 'n', icnB: v.Icn }))
}


//rowsLy, calcLayersByCompress之合成薄層資料, 各列厚0.02且連續
let rowsLy = (types = ['a', 'a', 'a', 'b', 'a', 'a', 'c', 'c', 'c', 'd', 'd', 'd']) => types.map((t, i) => ({
    depth: (i * 2 + 1) / 100,
    depthStart: (i * 2) / 100,
    depthEnd: (i * 2 + 2) / 100,
    thickness: 0.02,
    type: t,
    type4: t === 'b' ? 'a' : t,
    typeIcn: t,
    tp2: i < 6 ? 'm' : 'n',
    Icn: 2 + i * 0.01,
}))
//20層交錯, 層數大於'0x10'且小於預設40
let rowsLyMany = () => rowsLy(Array.from({ length: 20 }, (v, i) => (i % 2 ? 'b' : 'a')))


//wiring, 每個改用getOptReader之函數之各鍵: {n: 函數名, f: (opt)=>結果, b: 基本opt, k: 鍵, v: 改變輸出之值}
let wiring = []
let add = (n, f, kvs, b = {}) => {
    for (let [k, v] of kvs) {
        wiring.push({ n, f, b, k, v })
    }
}


add('buildInterpFun', (o) => buildInterpFun(rowsInterp(), 'depth', 'value', o)([0.5, 4, 12, 40]), [['mode', 'linear'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('buildSvsAndSvps', (o) => {
    return buildSvsAndSvps(rowsVs().map((v) => ({ ...v, d2: v.depth + 1 })), o)
}, [['keyDepth', 'd2'], ['keyRd', 'rdB'], ['keyRsat', 'rsatB']])
add('buildSvsAndSvps(waterLevelUsual)', (o) => buildSvsAndSvps(rowsVs(), o), [['waterLevelUsual', 2]], { waterLevelDesign: 8 })
add('buildSvsAndSvps(waterLevelDesign)', (o) => buildSvsAndSvps(rowsVs(), o), [['waterLevelDesign', 8]], { waterLevelUsual: 5 })
add('buildSvsAndSvps(keyDepthStart,keyDepthEnd)', (o) => silent(() => buildSvsAndSvps(rowsVs(), o)), [['keyDepthStart', 'rd'], ['keyDepthEnd', 'rsat']])
add('smooth(calcCpt)', (o) => silent(() => smooth(rowsCpt, o)), [['ranger', { depthHalf: 0.1 }]], { methodSmooth: 'average' })
add('smooth(calcCpt) methodSmooth', (o) => silent(() => smooth(rowsCpt, o)), [['methodSmooth', 'average']])
add('stress(calcCpt)', (o) => stress(rowsCpt.slice(0, 5), o), [['intrpSv', () => ({ sv: 0.5 })], ['intrpU0', () => 0.25]])
add('calcCptCore', (o) => silent(() => calcCptCore({ ...rowsCpt[20], u0: 0.002, svp: 0.001, sv: 0.003 }, o)), [['useCnLeq', true]], { unitSvSvp: 'MPa' })
add('calcCptCore', (o) => silent(() => calcCptCore({ ...rowsCpt[20] }, o)), [['unitSvSvp', 'MPa']])
add('calcCpt', (o) => silent(() => calcCpt(rowsCpt.slice(0, 5), o)), [['unitSvSvp', 'MPa']])
add('simplifyRobertson1986', (o) => simplifyRobertson1986(5, 5, o), [['numOfType', 4], ['funAdjust', () => 3], ['returnZone', true]])
add('simplifyRobertson1986', (o) => simplifyRobertson1986(3, 9, o), [['fsFirst', false]])
add('simplifyRobertson1990', (o) => simplifyRobertson1990(5, 5, o), [['numOfType', 4], ['funAdjust', () => 3], ['returnZone', true]])
add('simplifyRobertson1990', (o) => simplifyRobertson1990(3, 9, o), [['fsFirst', false]])
add('simplifyRamsey', (o) => simplifyRamsey(5, 5, o), [['numOfType', 5], ['returnZone', true]])
add('simplifyRamsey', (o) => simplifyRamsey(3, 9, o), [['fsFirst', false]])
add('genLayer(calcCptLayers)', (o) => genLayer(rowsTyped(), o), [['depthStartMin', 0.05], ['depthEndMax', 0.05], ['keyType', 'kind'], ['getType', (v) => `t${v.depth}`], ['keyInd', 'i2']])
add('genLayer(calcCptLayers) keyDepth', (o) => genLayer(rowsTyped().map((v) => ({ depth: v.depth, dd: v.dd, type: v.type })), o), [['keyDepth', 'dd']])
add('genLayer(calcCptLayers) keyDepthStart,End', (o) => genLayer(rowsTyped(), o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('calcCptUnitWeight', (o) => silent(() => calcCptUnitWeight(rowsUw, o)), [['method', 'Lunne(1997)'], ['waterLevel', 0.5], ['rdiff', 2], ['rsatIni', 17], ['ratio', 0.2], ['countMax', 1]], optUw)
add('calcCptUnitWeight(unitSvSvp)', (o) => silent(() => calcCptUnitWeight(rowsUw, o)), [['unitSvSvp', 'kPa']], optUw)
add('calcCptUnitWeight keys', (o) => silent(() => calcCptUnitWeight(rowsUw.slice(0, 10).map((v) => ({ ...v, dc2: Number(v.depth) + 1 })), o)), [['keyDepth', 'dc2']], optUw)
add('calcCptUnitWeight keyDepthStart,End', (o) => silent(() => calcCptUnitWeight(rowsUw.slice(0, 10).map(({ depth, ...v }) => ({ ...v, depthStart: Number(depth), depthEnd: Number(depth) + 0.02, ds2: Number(depth) + 1, de2: Number(depth) + 1.02 })), o)), [['keyDepthStart', 'ds2'], ['keyDepthEnd', 'de2']], optUw)
add('calcCptVelocityShear', (o) => silent(() => calcCptVelocityShear(rowsVsIc(), o)), [['method', 'Baldi(1989) for sand']], optUw)
add('calcCptVelocityShear sepIc', (o) => silent(() => calcCptVelocityShear(rowsVsIc(), o)), [['sepIc', 1.2]], { ...optUw, method: 'Hegazy and Mayne(1995) by fs for sand' })
add('calcCptVelocityShear sepIcn', (o) => silent(() => calcCptVelocityShear(rowsVsIc(), o)), [['sepIcn', 1.2]], { ...optUw, method: 'Sinotech(2023) for sand' })
add('calcCptVelocityShear(unitSvSvp)', (o) => silent(() => calcCptVelocityShear(rowsVsIc(), o)), [['unitSvSvp', 'MPa']])
add('calcDepthByDepthStartEnd', (o) => calcDepthByDepthStartEnd(rowsSE(), o), [['keyDepth', 'dcx'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('calcDepthMaxMin.calcDepthMax', (o) => calcDepthMaxMin.calcDepthMax(rowsDc().map((v) => ({ depth: v.depth, dc: v.dc })), o), [['keyDepth', 'dc']])
add('calcDepthMaxMin.calcDepthMax SE', (o) => calcDepthMaxMin.calcDepthMax(rowsSE(), o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('calcDepthMaxMin.calcDepthMax approximate', (o) => calcDepthMaxMin.calcDepthMax([{ depth: 1.23 }], o), [['approximate', true]])
add('calcDepthMaxMin.calcDepthMin', (o) => calcDepthMaxMin.calcDepthMin(rowsDc(), o), [['keyDepth', 'dc']])
add('calcDepthMaxMin.calcDepthMin SE', (o) => calcDepthMaxMin.calcDepthMin(rowsMin(), o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('calcDepthMaxMin.calcDepthMin approximate', (o) => calcDepthMaxMin.calcDepthMin([{ depth: 1.23 }], o), [['approximate', true]])
add('calcDepthMaxMin.calcDepthMaxMin', (o) => calcDepthMaxMin.calcDepthMaxMin(rowsDc(), o), [['keyDepth', 'dc']])
add('calcDepthMaxMin.calcDepthMaxMin SE', (o) => calcDepthMaxMin.calcDepthMaxMin(rowsSE(), o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('calcDepthMaxMin.calcDepthMaxMin approximate', (o) => calcDepthMaxMin.calcDepthMaxMin([{ depth: 1.23 }], o), [['approximate', true]])
add('calcDepthStartEndByConnect', (o) => calcDepthStartEndByConnect(rowsSE(), o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de'], ['depthEndMax', 30]])
add('calcDepthStartEndByDepth', (o) => calcDepthStartEndByDepth(rowsDc(), o), [['keyDepth', 'dc'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de'], ['depthEndMax', 30]])
add('calcDepthStartEndByGroup', (o) => calcDepthStartEndByGroup(rowsDc().map((v, i) => ({ ...v, group: 'a', g2: `g${i}` })), o), [['keyDepth', 'dc'], ['keyGroup', 'g2'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de'], ['depthEndMax', 30]])
add('calcEstmOcr', (o) => calcEstmOcr(rowsOcr(), o), [['keyCompressiveStrength', 'cs2']])
add('dtEstmOcr', (o) => silent(() => dtEstmOcr(rowsOcr()[0], o)), [['keyCompressiveStrength', 'cs2'], ['keyOcr', 'o2']])
add('calcEstmRelativeDensity', (o) => silent(() => calcEstmRelativeDensity(rowsDr(), o)), [['keyDepth', 'depth2'], ['keyRd', 'rd2'], ['keyRdMin', 'mn'], ['keyRdMax', 'mx'], ['keyDr', 'Dr2']])
add('calcEstmRelativeDensity checkLimit', (o) => silent(() => calcEstmRelativeDensity([{ depth: 1, rd: 18, rdMin: 16, rdMax: 17 }], o)), [['checkLimit', false]])
add('dtEstmRelativeDensity', (o) => silent(() => dtEstmRelativeDensity(rowsDr()[0], o)), [['keyRd', 'rd2'], ['keyRdMin', 'mn'], ['keyRdMax', 'mx'], ['keyDr', 'Dr2']])
add('dtEstmRelativeDensity checkLimit', (o) => silent(() => dtEstmRelativeDensity({ rd: 18, rdMin: 16, rdMax: 17 }, o)), [['checkLimit', false]])
add('estmRelativeDensity', (o) => estmRelativeDensity(18, 16, 17, o), [['checkLimit', false]])
add('calcEstmVerticalStress', (o) => silent(() => calcEstmVerticalStress(rowsVs().map((v) => ({ ...v, d2: v.depth + 1 })), o)), [['keyDepth', 'd2'], ['keyRsat', 'rsatB']])
add('calcEstmVerticalStress keyRd', (o) => silent(() => calcEstmVerticalStress(rowsVs(), o)), [['keyRd', 'rdB']], { waterLevelUsual: 4, waterLevelDesign: 4 })
add('calcEstmVerticalStress waterLevelUsual', (o) => silent(() => calcEstmVerticalStress(rowsVs(), o)), [['waterLevelUsual', 2]], { waterLevelDesign: 8 })
add('calcEstmVerticalStress waterLevelDesign', (o) => silent(() => calcEstmVerticalStress(rowsVs(), o)), [['waterLevelDesign', 8]], { waterLevelUsual: 5 })
add('calcEstmVerticalStress keyDepthStart,End', (o) => silent(() => calcEstmVerticalStress(rowsVs(), o)), [['keyDepthStart', 'rd'], ['keyDepthEnd', 'rsat']])
add('calcVerticalStress', (o) => silent(() => calcVerticalStress(rowsVsSE(), o)), [['unitSvSvp', 'kPa']])
add('calcVerticalStress keys', (o) => silent(() => calcVerticalStress(rowsVsSE(), o)), [['keyDepth', 'd2'], ['keyRsat', 'rsatB'], ['waterLevelUsual', 2], ['waterLevelDesign', 2]], { unitSvSvp: 'kPa' })
add('calcVerticalStress keyRd', (o) => silent(() => calcVerticalStress(rowsVsSE(), o)), [['keyRd', 'rdB']], { unitSvSvp: 'kPa', waterLevelUsual: 4, waterLevelDesign: 4 })
add('calcVerticalStress SE keys', (o) => silent(() => calcVerticalStress(rowsVsSE(), o)), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']], { unitSvSvp: 'kPa' })
add('checkDepth', (o) => silent(() => checkDepth([{ depth: 1, dc: 5 }, { depth: 3, dc: 5 }], o)), [['keyDepth', 'dc']])
add('checkDepthStartEnd', (o) => silent(() => checkDepthStartEnd(rowsSE(), o)), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('checkDepthStartEnd stateConn', (o) => silent(() => checkDepthStartEnd([{ depthStart: 0, depthEnd: 2 }, { depthStart: 3, depthEnd: 5 }], o)), [['stateConn', 'overlap']])
add('complementDepthData', (o) => silent(() => complementDepthData(rowsGap(), 'depth', 'qc', ['qc', 'fs', 'u2'], o)), [['cmpMode', 'cut'], ['searchLen', 0.1], ['beforeSearchMode', 'all'], ['afterSearchMode', 'no']])
add('cutByDepthStartEnd', (o) => cutByDepthStartEnd(rowsDc(), 0, 9, o), [['keyDepth', 'dc']])
add('cutByDepthStartEnd SE', (o) => cutByDepthStartEnd(rowsCut(), 0, 9, o), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('dtIntrpPsdBySize', (o) => silent(() => dtIntrpPsdBySize(dtPsd(), [0.063, 0.02], o)), [['keyGSD', 'gsd2'], ['keyGSP', 'gsp2'], ['keySize', 'sz'], ['keyFraction', 'fq']])
add('dtIntrpPsdContentIso', (o) => silent(() => dtIntrpPsdContentIso(dtPsd(), o)), [['keyGSD', 'gsd2'], ['keyGSP', 'gsp2']])
add('dtIntrpPsdContentUscs', (o) => silent(() => dtIntrpPsdContentUscs(dtPsd(), o)), [['keyGSD', 'gsd2'], ['keyGSP', 'gsp2']])
add('intrpPsdBySize', (o) => silent(() => intrpPsdBySize(psd(), 0.063, o)), [['keySize', 'sz2'], ['keyFraction', 'fr2']])
add('groupByDepthStartEnd', (o) => silent(() => groupByDepthStartEnd(rowsDc(), rowsC(), o)), [['keyDepth', 'dc'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('mergeByDepthStartEnd', (o) => silent(() => mergeByDepthStartEnd(rowsC(), o)), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de'], ['keyValue', 'v2'], ['saveFromInds', true], ['typeMerge', 'up'], ['funMerge', (a, b) => ({ ...b, merged: true })]])
add('mergeByDepthStartEnd keys', (o) => silent(() => mergeByDepthStartEnd(rowsC(), o)), [['keyInd', 'i2'], ['keyFromInds', 'f2']], { saveFromInds: true })
//funMerge回傳value改為'a', 迭代偵測會再併第1層, 一次性偵測不會
add('mergeByDepthStartEnd typeDetect', (o) => silent(() => mergeByDepthStartEnd([{ depthStart: 0, depthEnd: 1, value: 'a' }, { depthStart: 1, depthEnd: 2, value: 'b' }, { depthStart: 2, depthEnd: 3, value: 'b' }], o)), [['typeDetect', 'iterate']], { funMerge: (a) => ({ ...a, value: 'a' }) })
add('relaPorous', (o) => relaPorous(null, null, null, null, o), [['returnFuncs', true]])
add('sepDepthStartEndByDepth', (o) => silent(() => sepDepthStartEndByDepth(rowsC(), [{ depth: 1, dc: 3 }], o)), [['keyDepth', 'dc'], ['keyDepthStart', 'ds'], ['keyDepthEnd', 'de']])
add('smoothDepthByKey', (o) => silent(() => smoothDepthByKey(rowsCpt, 'qc', o)), [['methodSmooth', 'maxCount'], ['ranger', { countHalf: 1 }]])
add('smoothDepthByKey keyDepth', (o) => silent(() => smoothDepthByKey(rowsCpt.map((v, i) => ({ ...v, dc2: i * 5 })), 'qc', o)), [['keyDepth', 'dc2']])
add('calcLiquefactionExtractErr', (o) => calcLiquefactionExtractErr([{ err: 'a1' }, { err: 'b2' }], o), [['mergeTo', 'first'], ['returnLastone', false]])
add('calcRelaPlasticity', (o) => silent(() => calcRelaPlasticity([{ depth: 1, dc: 1, LL: 24, PL: 10, WC: 15, w2: 33 }, { depth: 2, dc: 8, LL: 30, PL: 12 }, { depth: 9, dc: 9, LL: 28, PL: 11, WC: 25, w2: 44 }], o)), [['keyDepth', 'dc'], ['keyWc', 'w2']])
add('calcLayersByMerge', (o) => silent(() => calcLayersByMerge(rowsC(), o)), [['keyDepthStart', 'ds'], ['keyDepthEnd', 'de'], ['keyType', 'kind'], ['saveFromInds', false], ['keyInd', 'i2'], ['keyFromInds', 'f2']])
add('calcPropInterfaceFrictionAngle', (o) => silent(() => calcPropInterfaceFrictionAngle([{ x: 1, y: 2, x2: 3, y2: 9 }, { x: 4, y: 5, x2: 8, y2: 14 }, { x: 7, y: 9, x2: 11, y2: 21 }], 2, o)), [['keyX', 'x2'], ['keyY', 'y2'], ['useRegIntercept', false]])
add('calcLayersByCompress numMaxLayers', (o) => silent(() => calcLayersByCompress(rowsLy(), o)), [['numMaxLayers', 2]])
add('calcLayersByCompress keys', (o) => silent(() => calcLayersByCompress(rowsLy(), o)), [['keyDepth', 'dcx'], ['keyType', 'tp2'], ['keyMgType', 'tp2'], ['saveFromInds', false], ['keyInd', 'i2'], ['keyFromInds', 'f2'], ['levelsForThicknessMax', [0.0201]], ['baseOnOriginalLayers', true]], { numMaxLayers: 2 })
add('calcLayersByCompress keys(cpt rows)', (o) => silent(() => calcLayersByCompress(rowsCompressUw(), o)), [['numMaxLayers', 3]])
add('calcLiquefactionSpt', (o) => silent(() => calcLiquefactionSpt(rowsSpt(), ['sptHBF2017'], o)), [['PGA', 0.45], ['Mw', 5], ['waterLevelUsual', 3], ['waterLevelDesign', 3], ['unitSvSvp', 'MPa']], optSptM)
add('calcLiquefactionSptForCriticalPga', (o) => silent(() => calcLiquefactionSptForCriticalPga(rowsSpt(), ['sptHBF2017'], o)), [['Mw', 5], ['waterLevelUsual', 3], ['waterLevelDesign', 3], ['unitSvSvp', 'MPa'], ['pgaMax', 0.6], ['pgaSlice', 0.1], ['useFS', false], ['usePL', false], ['useStl', false], ['stlLims', [0.05]], ['useH1PL', false], ['keysPick', ['N60']], ['returnLtdtForEachPga', true]], optCpga)
add('getCptDepthHcOpt', (o) => getCptDepthHcOpt(rowsCpt, 'Rf', o), [['xLabelPre', 'P'], ['useXLabelChtAndEng', false], ['useXYLabelEng', false], ['useYLabel', false], ['yLabelCht', 'Y'], ['yLabelEng', 'Z'], ['yLabelTextSizeCht', 20], ['yLabelTextSizeEng', 21], ['yUnit', 'ft'], ['yLimMax', 5]])


describe(`opt reading(getOptReader)`, function() {

    describe(`wiring: only own keys of opt are read`, function() {

        for (let c of wiring) {
            it(`${c.n}: opt.${c.k}`, async function() {
                //b0不含受測鍵, 否則自有值蓋過繼承值而測不出
                let b0 = { ...c.b }
                delete b0[c.k]
                //前提: 自有鍵給值之輸出須異於未給, 否則本案無鑑別力
                let rDef = await run(() => c.f({ ...b0 }))
                let rOwn = await run(() => c.f({ ...b0, [c.k]: c.v }))
                assert.ok(rOwn !== rDef, 'precondition: own value must change the output')
                //spec: 繼承之鍵視為未給
                let rInh = await withInherited(c.k, c.v, () => run(() => c.f({ ...b0 })))
                assert.ok(rInh === rDef, 'inherited opt key must be ignored')
            })
        }

        it(`calcDepthStartEndByDepth: opt that is not a plain object is treated as not given`, async function() {
            //spec: V4, opt須一般物件
            let rows = [{ dc: 1 }, { dc: 2 }]
            let rDef = await run(() => calcDepthStartEndByDepth(rows))
            let rObj = await run(() => calcDepthStartEndByDepth(rows, Object.create({ keyDepth: 'dc' })))
            assert.ok(rObj === rDef, 'inherited opt key must be ignored')
        })

        it(`smoothDepthByKey: opt.ranger reads only own countHalf and depthHalf`, async function() {
            let rows = rowsCpt
            let rDef = await run(() => silent(() => smoothDepthByKey(rows, 'qc', { ranger: {} })))
            let rOwn = await run(() => silent(() => smoothDepthByKey(rows, 'qc', { ranger: { countHalf: 1 } })))
            assert.ok(rOwn !== rDef, 'precondition: own value must change the output')
            let rInh = await withInherited('countHalf', 1, () => run(() => silent(() => smoothDepthByKey(rows, 'qc', { ranger: {} }))))
            assert.ok(rInh === rDef, 'inherited opt key must be ignored')
            let rInh2 = await withInherited('depthHalf', 0.01, () => run(() => silent(() => smoothDepthByKey(rows, 'qc', { ranger: {} }))))
            assert.ok(rInh2 === rDef, 'inherited opt key must be ignored')
        })

    })

    describe(`invalid values use the default`, function() {

        //eqDef, 修前(依方案)與修後皆應成立之性質: 無效值與未給同
        let eqDef = async (f, bads, base = {}) => {
            let rDef = await run(() => silent(() => f({ ...base })))
            for (let [k, v] of bads) {
                let r = await run(() => silent(() => f({ ...base, [k]: v })))
                assert.ok(r === rDef, `invalid opt.${k} must behave as not given`)
            }
        }

        it(`calcDepthStartEndByDepth: depthEndMax that is not a nonnegative number is ignored`, async function() {
            //B20, B21
            let rows = [{ depth: 1 }, { depth: 2 }, { depth: 4 }]
            await eqDef((o) => calcDepthStartEndByDepth(rows, o), [['depthEndMax', '0x10'], ['depthEndMax', Infinity], ['depthEndMax', -1], ['depthEndMax', 'abc'], ['depthEndMax', true]])
        })

        it(`calcDepthStartEndByConnect and ByGroup: depthEndMax that is not a nonnegative number is ignored`, async function() {
            await eqDef((o) => calcDepthStartEndByConnect(rowsSE(), o), [['depthEndMax', '0x10'], ['depthEndMax', Infinity], ['depthEndMax', -1]])
            await eqDef((o) => calcDepthStartEndByGroup(rowsDc().map((v) => ({ ...v, group: 'a' })), o), [['depthEndMax', '0x10'], ['depthEndMax', Infinity], ['depthEndMax', -1]])
        })

        it(`genLayer: depthEndMax and depthStartMin that are not numbers are ignored`, async function() {
            await eqDef((o) => genLayer(rowsTyped(), o), [['depthEndMax', '0x10'], ['depthEndMax', Infinity], ['depthEndMax', -1], ['depthStartMin', '0x10'], ['depthStartMin', Infinity]])
        })

        it(`calcDepthStartEndByDepth: valid depthEndMax strings keep their effect`, async function() {
            //正向對照: 修前修後皆綠
            let rows = [{ depth: 1 }, { depth: 2 }, { depth: 4 }]
            let a = await run(() => calcDepthStartEndByDepth(rows, { depthEndMax: 16 }))
            let b = await run(() => calcDepthStartEndByDepth(rows, { depthEndMax: ' 16 ' }))
            let c = await run(() => calcDepthStartEndByDepth(rows, { depthEndMax: '1.6e1' }))
            assert.ok(a === b && a === c, 'decimal strings must equal numbers')
            assert.ok(a !== await run(() => calcDepthStartEndByDepth(rows)), 'precondition')
        })

        it(`calcDepthStartEndByDepth: does not read an inherited keyDepth`, async function() {
            //B24
            let r = await run(() => calcDepthStartEndByDepth([{ dc: 1 }, { dc: 2 }], Object.create({ keyDepth: 'dc' })))
            let rDef = await run(() => calcDepthStartEndByDepth([{ dc: 1 }, { dc: 2 }]))
            assert.ok(r === rDef, 'inherited opt key must be ignored')
        })

        it(`calcCptUnitWeight: waterLevel and rdiff that are not numbers use the default`, async function() {
            await eqDef((o) => calcCptUnitWeight(rowsUw, o), [['waterLevel', '0x10'], ['waterLevel', Infinity], ['rdiff', '0x10'], ['rdiff', Infinity]], optUw)
        })

        it(`calcCptUnitWeight: countMax below 1 or not an integer uses the default`, async function() {
            //B23
            await eqDef((o) => calcCptUnitWeight(rowsUw, o), [['countMax', 0], ['countMax', -1], ['countMax', '0x10'], ['countMax', 1.5], ['countMax', Infinity]], optUw)
        })

        it(`calcCptUnitWeight: countMax accepts a decimal string`, async function() {
            //正向對照
            let a = await run(() => silent(() => calcCptUnitWeight(rowsUw, { ...optUw, countMax: 1 })))
            let b = await run(() => silent(() => calcCptUnitWeight(rowsUw, { ...optUw, countMax: '1' })))
            assert.ok(a === b, 'decimal strings must equal numbers')
            assert.ok(a !== await run(() => silent(() => calcCptUnitWeight(rowsUw, optUw))), 'precondition')
        })

        it(`calcCptUnitWeight: ratio outside (0, 1] or not a number uses the default instead of throwing`, async function() {
            //B31
            await eqDef((o) => calcCptUnitWeight(rowsUw, o), [['ratio', 2], ['ratio', 0], ['ratio', -0.5], ['ratio', '0x10'], ['ratio', 'abc'], ['ratio', Infinity]], optUw)
        })

        it(`calcCptUnitWeight: ratio 1 stays valid`, async function() {
            //countMax:1使ratio之取值反映於結果, 否則迭代收斂後無差
            let base = { ...optUw, countMax: 1 }
            let a = await run(() => silent(() => calcCptUnitWeight(rowsUw, { ...base, ratio: 1 })))
            assert.ok(!a.startsWith('THROW:'), 'ratio 1 must be valid')
            assert.ok(a !== await run(() => silent(() => calcCptUnitWeight(rowsUw, base))), 'ratio 1 must be applied')
        })

        it(`calcCptUnitWeight: rsatIni that is not a positive number uses the default instead of throwing`, async function() {
            //B32
            await eqDef((o) => calcCptUnitWeight(rowsUw, o), [['rsatIni', -1], ['rsatIni', 0], ['rsatIni', '0x10'], ['rsatIni', Infinity], ['rsatIni', 'abc']], optUw)
        })

        it(`calcCptVelocityShear: sepIc and sepIcn that are not numbers use the default`, async function() {
            //_Ic跨越預設分界2.6, 否則放大分界不改變輸出
            let rows = () => rowsUwOut().map((v, i) => ({ ...v, _Ic: i % 2 ? 1.5 : 3.2, _svp: v.svp }))
            await eqDef((o) => calcCptVelocityShear(rows(), o), [['sepIc', '0x10'], ['sepIc', Infinity]], { ...optUw, method: 'Hegazy and Mayne(1995) by fs for sand' })
            await eqDef((o) => calcCptVelocityShear(rows(), o), [['sepIcn', '0x10'], ['sepIcn', Infinity]], { ...optUw, method: 'Sinotech(2023) for sand' })
        })

        it(`complementDepthData: searchLen that is not a number uses the default`, async function() {
            await eqDef((o) => complementDepthData(rowsGap(), 'depth', 'qc', ['qc', 'fs', 'u2'], o), [['searchLen', '0x10'], ['searchLen', Infinity]])
        })

        it(`calcLiquefactionSptForCriticalPga: pgaMax and pgaSlice that are not positive numbers use the default`, async function() {
            //B22
            let f = (o) => calcLiquefactionSptForCriticalPga(rowsSpt(), ['sptHBF2017'], o)
            let base = { Mw: 6.8, unitSvSvp: 'kPa', returnLtdtForEachPga: true }
            await eqDef(f, [['pgaSlice', 0], ['pgaSlice', -0.1], ['pgaSlice', '0x10'], ['pgaSlice', Infinity], ['pgaMax', 0], ['pgaMax', -1], ['pgaMax', '0x10'], ['pgaMax', Infinity]], base)
        })

        it(`calcLiquefactionSptForCriticalPga: stlLims with a non positive or non number element uses [0.3]`, async function() {
            //B33
            let f = (o) => calcLiquefactionSptForCriticalPga(rowsSpt(), ['sptHBF2017'], o)
            await eqDef(f, [['stlLims', ['a']], ['stlLims', ['0x10']], ['stlLims', [-1]], ['stlLims', [0]], ['stlLims', [0.1, null]], ['stlLims', []]], optCpga)
        })

        it(`calcLiquefactionSptForCriticalPga: keysPick with a non string element uses []`, async function() {
            //B34
            let f = (o) => calcLiquefactionSptForCriticalPga(rowsSpt(), ['sptHBF2017'], o)
            await eqDef(f, [['keysPick', [1, {}]], ['keysPick', ['N60', 1]], ['keysPick', ['']]], optCpga)
        })

        it(`calcLayersByCompress: numMaxLayers below 1 or not an integer uses the default`, async function() {
            await eqDef((o) => calcLayersByCompress(rowsLyMany(), o), [['numMaxLayers', 0], ['numMaxLayers', -1], ['numMaxLayers', 1.5], ['numMaxLayers', '0x10']])
        })

        it(`calcLayersByCompress: level lists with an invalid element use the default`, async function() {
            await eqDef((o) => calcLayersByCompress(rowsLy(), o), [['levelsForThicknessMax', ['a']], ['levelsForThicknessMax', [0.5, null]], ['levelsForThicknessMax', [0.0201, '0x10']]], { numMaxLayers: 2 })
        })

        it(`calcLayersByCompress: keyMg* that is not a non empty string uses the default key`, async function() {
            await eqDef((o) => calcLayersByCompress(rowsLy(), o), [['keyMgType', ''], ['keyMgType', 1]], { numMaxLayers: 2 })
        })

        it(`simplifyRobertson1986: numOfType other than 3~6 uses 3 without printing`, async function() {
            //B27
            let ls = await logsOf(() => assert.ok(simplifyRobertson1986(5, 5) === 'silt', 'default is 3 types'))
            assert.ok(ls.length === 0, 'must not print')
            let ls2 = await logsOf(() => assert.ok(simplifyRobertson1986(5, 5, { numOfType: 9 }) === 'silt', 'invalid is default'))
            assert.ok(ls2.length === 0, 'must not print')
            await eqDef((o) => [simplifyRobertson1990(5, 5, o), simplifyRamsey(5, 5, o)], [['numOfType', 9], ['numOfType', '7'], ['numOfType', '0x4'], ['numOfType', 4.5]])
        })

        it(`simplifyRobertson1986: numOfType accepts a decimal string`, async function() {
            //B28
            assert.strictEqual(simplifyRobertson1986(5, 5, { numOfType: '4' }), simplifyRobertson1986(5, 5, { numOfType: 4 }))
            assert.strictEqual(simplifyRobertson1990(5, 5, { numOfType: '4' }), simplifyRobertson1990(5, 5, { numOfType: 4 }))
            assert.strictEqual(simplifyRamsey(5, 5, { numOfType: '5' }), simplifyRamsey(5, 5, { numOfType: 5 }))
        })

        it(`getCptDepthHcOpt: values of the wrong kind use the default`, async function() {
            let f = (o) => getCptDepthHcOpt(rowsCpt, 'qc', o)
            await eqDef(f, [['marginTop', 'x'], ['marginLeft', '0x10'], ['xTickLabelFontSize', {}], ['yLabelFontSize', 'a'], ['useLegend', 'yes'], ['useTooltip', 0], ['condenseYLabel', 1], ['dataPointsMultiSeries', 'a'], ['useXYLabelEng', 0], ['useYLabel', 0], ['yUnit', 3], ['yLabelCht', 3], ['displayDataMode', 'bad'], ['displayDataMode', 1], ['useAutoXSoftMax', 0], ['ratioAutoXSoftMax', 'x'], ['yLimMax', 'x'], ['xLabelPre', 5]])
        })

        it(`getCptDepthHcOpt: empty yLabelCht and yLabelEng still hide the label`, async function() {
            //正向對照: 空字串仍為有效值
            let r = await getCptDepthHcOpt(rowsCpt, 'qc', { yLabelCht: '', yLabelEng: '' })
            //圖表之x、y軸互換, 深度標題在xAxis
            assert.ok(r.xAxis.title.text === '', 'empty labels must be kept')
        })

        it(`getCptDepthHcOpt: a revoked proxy as opt does not throw`, async function() {
            let { proxy, revoke } = Proxy.revocable({}, {})
            revoke()
            let ok = true
            try {
                await getCptDepthHcOpt(rowsCpt, 'qc', proxy)
            }
            catch (err) {
                ok = false
            }
            assert.ok(ok, 'must not throw')
        })

    })

    describe(`unitSvSvp is a strict key`, function() {

        let msg = `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`

        let throwsFixed = (f) => {
            let got = null
            try {
                silentSync(f)
            }
            catch (err) {
                got = err.message
            }
            assert.ok(got === msg, 'must throw the fixed message')
        }

        let targets = [
            ['calcCptCore', (o) => calcCptCore({ ...rowsCpt[20] }, o)],
            ['calcCpt', (o) => calcCpt(rowsCpt.slice(0, 3), o)],
            ['calcCptUnitWeight', (o) => calcCptUnitWeight(rowsUw.slice(0, 10), o)],
            ['calcCptVelocityShear', (o) => calcCptVelocityShear([{ depth: 1 }], o)],
            ['calcVerticalStress', (o) => calcVerticalStress(rowsVsSE(), o)],
        ]
        for (let [n, f] of targets) {
            it(`${n}: missing or invalid unitSvSvp throws the fixed message`, function() {
                //B29, D乙: 未給即throw, 給了而無效亦throw
                throwsFixed(() => f({}))
                for (let v of ['xx', '', 1, 'KPA', null, ['kPa']]) {
                    throwsFixed(() => f({ unitSvSvp: v }))
                }
            })
        }

        let targetsSpt = [
            ['calcLiquefactionSpt', (o) => calcLiquefactionSpt(rowsSpt(), ['sptHBF2017'], o), optSptM],
            ['calcLiquefactionSptForCriticalPga', (o) => calcLiquefactionSptForCriticalPga(rowsSpt(), ['sptHBF2017'], o), optCpga],
        ]
        for (let [n, f, base] of targetsSpt) {
            it(`${n}: invalid unitSvSvp throws at the entry, missing uses kPa`, async function() {
                //B30, D乙
                let b = { ...base }
                delete b.unitSvSvp
                for (let v of ['xx', '', 1, 'KPA', ['kPa']]) {
                    throwsFixed(() => f({ ...b, unitSvSvp: v }))
                }
                let rMissing = await run(() => silent(() => f(b)))
                let rNull = await run(() => silent(() => f({ ...b, unitSvSvp: null })))
                let rKpa = await run(() => silent(() => f({ ...b, unitSvSvp: 'kPa' })))
                assert.ok(rMissing === rKpa && rNull === rKpa, 'missing must equal kPa')
                assert.ok(!rKpa.startsWith('THROW:'), 'precondition')
            })
        }

        it(`calcLiquefactionSpt: opt.unitSvSvp is checked before PGA and Mw`, function() {
            //D乙: 給了而無效一律throw固定訊息, 不被PGA與Mw之檢查搶先; 非一般物件之opt亦同
            throwsFixed(() => calcLiquefactionSpt(rowsSpt(), ['sptHBF2017'], { unitSvSvp: 'xx' }))
            assert.throws(() => silentSync(() => calcLiquefactionSpt(rowsSpt(), ['sptHBF2017'], [])), { message: 'invalid opt: must be a readable object' })
        })

        it(`calcLiquefactionSptForCriticalPga: invalid unitSvSvp does not modify the input rows`, function() {
            let rows = rowsSpt()
            let before = JSON.stringify(rows)
            throwsFixed(() => calcLiquefactionSptForCriticalPga(rows, ['sptHBF2017'], { ...optCpga, unitSvSvp: 'xx' }))
            assert.ok(JSON.stringify(rows) === before, 'input must not be modified')
        })

    })

    describe(`no input is echoed to console`, function() {

        it(`calcPropInterfaceFrictionAngle: prints nothing before rejecting`, async function() {
            //B35
            let ls = await logsOf(() => calcPropInterfaceFrictionAngle([{ x: 'a', y: 'secret' }], 1))
            assert.deepStrictEqual(ls, ['THROW:no effective data'])
        })

        it(`calcPropInterfaceFrictionAngle: prints nothing for no data`, async function() {
            //ge1070a §9第7條
            let ls = await logsOf(() => calcPropInterfaceFrictionAngle([], 1))
            assert.ok(ls.length <= 1, 'no print before the rejection')
        })

        it(`calcLiquefaction: invalid PGA prints no input`, async function() {
            //B36
            let rows = readJson('calcLiquefaction-spt-rowsIn1.json')
            let ls = await logsOf(() => calcLiquefaction.calc('SPT', rows.map((v) => ({ ...v, PGA: -0.5 })), { unitSvSvp: 'kPa' }))
            assert.ok(ls.length >= 1 && ls[ls.length - 1].startsWith('THROW:PGA['), 'precondition: throws on PGA')
            assert.ok(!ls.some((s) => s.includes('rows[0].PGA') || s.includes('opt.PGA')), 'must not print the input')
        })

        it(`calcLiquefaction: invalid Mw prints no input`, async function() {
            let rows = readJson('calcLiquefaction-spt-rowsIn1.json')
            let ls = await logsOf(() => calcLiquefaction.calc('SPT', rows.map((v) => ({ ...v, Mw: -0.5, PGA: 0.3 })), { unitSvSvp: 'kPa' }))
            assert.ok(ls.length >= 1 && ls[ls.length - 1].startsWith('THROW:Mw['), 'precondition: throws on Mw')
            assert.ok(!ls.some((s) => s.includes('rows[0].Mw') || s.includes('opt.Mw')), 'must not print the input')
        })

    })

    describe(`dtIntrpPsdContent: custom keySize and keyFraction work`, function() {

        //ge1070a §9第1條: 原寫死讀'size'鍵
        for (let [n, f] of [['dtIntrpPsdContentIso', dtIntrpPsdContentIso], ['dtIntrpPsdContentUscs', dtIntrpPsdContentUscs]]) {
            it(`${n}: keySize and keyFraction do not change the content`, async function() {
                let a = await run(() => silent(() => f(dtPsd())))
                let b = await run(() => silent(() => f(dtPsd(), { keySize: 'sz', keyFraction: 'fq' })))
                assert.ok(!a.startsWith('THROW:'), 'precondition')
                assert.ok(a === b, 'custom keys must give the same content')
            })
        }

    })

    //預設值表: 各鍵未給時之值(JSDoc所載); 同鍵於個別函數之預設不同者列於defaultsOf
    let defaults = {
        keyDepth: 'depth',
        keyDepthStart: 'depthStart',
        keyDepthEnd: 'depthEnd',
        keyRd: 'rd',
        keyRsat: 'rsat',
        keyRdMin: 'rdMin',
        keyRdMax: 'rdMax',
        keyDr: 'Dr',
        keyType: 'type',
        keyInd: 'ind',
        keyFromInds: 'fromInds',
        keySize: 'size',
        keyFraction: 'fraction',
        keyGSD: 'GSD',
        keyGSP: 'GSP',
        keyX: 'x',
        keyY: 'y',
        keyWc: 'WC',
        keyGroup: 'group',
        keyValue: 'value',
        keyCompressiveStrength: 'compressiveStrength',
        keyOcr: 'ocr',
        keyMgType: 'type',
        mode: 'stairs',
        numOfType: 3,
        fsFirst: true,
        returnZone: false,
        rdiff: 3,
        ratio: 0.8,
        rsatIni: 19.5,
        countMax: 100,
        numMaxLayers: 40,
        approximate: false,
        stateConn: 'conn',
        searchLen: 0.5,
        beforeSearchMode: 'no',
        afterSearchMode: 'all',
        cmpMode: 'linear-fill',
        typeDetect: 'sequence',
        typeMerge: 'down',
        useCnLeq: false,
        mergeTo: 'last',
        returnLastone: true,
        checkLimit: true,
        useRegIntercept: true,
        returnFuncs: false,
        sepIc: 2.6,
        sepIcn: 2.6,
        pgaMax: 2,
        pgaSlice: 0.02,
        useFS: true,
        usePL: true,
        useStl: true,
        useH1PL: true,
        stlLims: [0.3],
        keysPick: [],
        returnLtdtForEachPga: false,
        baseOnOriginalLayers: false,
        waterLevel: 0,
        waterLevelUsual: 0,
        waterLevelDesign: 0,
        xLabelPre: '',
        useXLabelChtAndEng: true,
        useXYLabelEng: true,
        useYLabel: true,
        yLabelCht: '深度',
        yLabelEng: 'Depth',
        yLabelTextSizeCht: 12,
        yLabelTextSizeEng: 10,
        yUnit: 'm',
    }
    let defaultsOf = {
        'smooth(calcCpt)': { ranger: { depthHalf: 0.25 } },
        'smooth(calcCpt) methodSmooth': { methodSmooth: 'none' },
        'smoothDepthByKey': { methodSmooth: 'average' },
        'calcCptUnitWeight': { method: 'Robertson(1986)' },
        'calcCptVelocityShear': { method: 'Hegazy and Mayne(1995) for all' },
        'calcLayersByCompress keys': { saveFromInds: true },
        'calcLayersByMerge': { saveFromInds: true },
        'mergeByDepthStartEnd': { saveFromInds: false },
    }
    let defaultOf = (c) => {
        let o = defaultsOf[c.n]
        if (o !== undefined && c.k in o) {
            return o[c.k]
        }
        return defaults[c.k]
    }


    //tagOf, 各案警告訊息之函數標籤
    let tagOf = (n) => {
        let kp = {
            simplifyRobertson1986: 'simplifyRobertson1986Core',
            simplifyRobertson1990: 'simplifyRobertson1990And2009Core',
            simplifyRamsey: 'simplifyRamseyCore',
            calcLiquefactionSpt: 'calcLiquefactionSptCore',
        }
        let m = n.match(/^calcDepthMaxMin\.([A-Za-z]+)/)
        if (m !== null) {
            return m[1]
        }
        let h = n.match(/^[A-Za-z0-9]+/)[0]
        return kp[h] || h
    }


    //warnsOf, 以opt.debug蒐集警告訊息; 每次重設「每鍵一次」之紀錄
    let warnsOf = async (c, v) => {
        getOptReader.resetWarned()
        let msgs = []
        let b0 = { ...c.b }
        delete b0[c.k]
        let r = await run(() => c.f({ ...b0, [c.k]: v, debug: true, funLog: (s) => msgs.push(String(s)) }))
        return { r, msgs }
    }


    describe(`not given equals the documented default, and the default raises no warning`, function() {
        for (let c of wiring) {
            if (defaultOf(c) === undefined) {
                continue
            }
            it(`${c.n}: opt.${c.k}`, async function() {
                let b0 = { ...c.b }
                delete b0[c.k]
                let rDef = await run(() => c.f({ ...b0 }))
                let { r, msgs } = await warnsOf(c, defaultOf(c))
                assert.ok(r === rDef, 'the documented default must equal not given')
                assert.ok(!msgs.some((s) => s.includes(`invalid opt.${c.k}:`)), 'a valid value must not warn')
            })
        }
    })

    //tagsByKey, 由子函數讀取之鍵: 警告標籤為實際讀取該鍵之函數, 兩處讀取者兩者皆須警告
    let tagsByKey = (c) => {
        if (c.n.startsWith('calcCptUnitWeight')) {
            let kp = {
                method: ['estUnitWeightCore'],
                ratio: ['estUnitWeightCore'],
                rdiff: ['stress', 'estUnitWeightCore'],
                waterLevel: ['stress'],
                countMax: ['estUnitWeight'],
            }
            if (c.k in kp) {
                return kp[c.k]
            }
        }
        if (c.n.startsWith('simplify') && (c.k === 'fsFirst' || c.k === 'returnZone')) {
            return [c.n === 'simplifyRobertson1990' ? 'simplifyRobertson1990And2009' : c.n]
        }
        return [tagOf(c.n)]
    }

    let warnsTags = (msgs, c) => tagsByKey(c).every((t) => msgs.some((s) => s.startsWith(`[w-geo ${t}] invalid opt.${c.k}: must be `)))

    describe(`opt.debug: an invalid value warns with the function tag`, function() {
        //unitSvSvp與buildInterpFun之mode給無效值即throw; 液化SPT之PGA, Mw, waterLevel*與smoothDepthByKey之ranger以ro.read取原值另行判定, 不經警告
        let noWarn = (c) => c.k === 'unitSvSvp' ||
            (c.n === 'buildInterpFun' && c.k === 'mode') ||
            (c.n.startsWith('calcLiquefactionSpt') && ['PGA', 'Mw', 'waterLevelUsual', 'waterLevelDesign'].includes(c.k)) ||
            (c.n === 'smoothDepthByKey' && c.k === 'ranger')
        for (let c of wiring) {
            if (noWarn(c)) {
                continue
            }
            it(`${c.n}: opt.${c.k}`, async function() {
                let { msgs } = await warnsOf(c, Symbol('invalid'))
                assert.ok(warnsTags(msgs, c), 'must warn with the tag and the key')
            })
        }
    })

    describe(`getCptDepthHcOpt: not given equals the previous default`, function() {
        //行為保持: 本輪改讀法前各鍵之預設值
        let prev = [['marginTop', 70], ['marginBottom', 10], ['marginLeft', 90], ['marginRight', 1], ['xLabelFontSize', 12], ['xTickLabelFontSize', 12], ['yLabelFontSize', 12], ['yTickLabelFontSize', 12], ['useAutoXSoftMax', true], ['ratioAutoXSoftMax', 1.5], ['useAutoYSoftMax', true], ['ratioAutoYSoftMax', 1.1], ['yLimMin', 0], ['displayDataMode', 'line'], ['condenseYLabel', false], ['useLegend', false], ['useTooltip', true], ['addStaticPP', false], ['addFS1', false], ['addIcRanges', false], ['dataPointsMultiSeries', false]]
        let f = (o) => getCptDepthHcOpt(rowsCpt, 'qc', o)
        for (let [k, v] of prev) {
            it(`opt.${k}`, async function() {
                let rDef = await run(() => f({}))
                assert.ok(!rDef.startsWith('THROW:'), 'precondition')
                assert.ok(await run(() => f({ [k]: v })) === rDef, 'not given must equal the previous default')
            })
        }

        it(`every supported displayDataMode is applied`, async function() {
            let rDef = await run(() => f({}))
            for (let m of ['line(grey)', 'marker', 'markers', 'dot point', 'small point', 'marker point']) {
                assert.ok(await run(() => f({ displayDataMode: m })) !== rDef, `${m} must be applied`)
            }
        })

        it(`dataPointsMultiSeries true is applied`, async function() {
            assert.ok(await run(() => f({ dataPointsMultiSeries: true })) !== await run(() => f({})), 'must change the series')
        })

        it(`the value axis label keeps the font sizes 14, 12 and 10`, async function() {
            let r = await f({ xLabelPre: 'PRE' })
            //圖表之x、y軸互換, 數值軸標題在yAxis
            let s = r.yAxis.title.text
            assert.ok(/font-size:14pt;">PRE</.test(s), 'xLabelPre uses 14')
            assert.ok(/font-size:12pt;">錐尖阻抗/.test(s), 'the Chinese label uses 12')
            assert.ok(/font-size:10pt;">Cone resistance/.test(s), 'the English label uses 10')
        })

    })

    describe(`lookups and logs touched by this change`, function() {

        it(`dtIntrpPsdContentIso and Uscs take the fractions at their own sizes`, async function() {
            //dtPsd於2mm之通過百分比為92, 4.75mm為95, 0.002mm介於0.001mm之6與0.003mm之12
            let a = await silent(() => dtIntrpPsdContentIso(dtPsd()))
            let b = await silent(() => dtIntrpPsdContentUscs(dtPsd()))
            assert.ok(Number(a.ctGravelISO) === 8, 'gravel is 100 - passing 2mm')
            assert.ok(Number(a.ctClayISO) > 6 && Number(a.ctClayISO) < 12, 'clay is passing 0.002mm')
            assert.ok(Number(a.ctSandISO) > 22 && Number(a.ctSandISO) < 37, 'sand is passing 2mm minus passing 0.063mm')
            assert.ok(Number(b.ctGravelUSCS) === 5, 'gravel is 100 - passing 4.75mm')
        })

        it(`dtEstmRelativeDensity: useShowLog false prints nothing before throwing`, async function() {
            let f = (o) => logsOf(() => dtEstmRelativeDensity({ rd: 'x', rdMin: 16, rdMax: 17 }, o))
            let a = await f({})
            let b = await f({ useShowLog: false })
            assert.ok(a.length === 2 && a[1].startsWith('THROW:'), 'precondition: the default prints the row')
            assert.ok(b.length === 1 && b[0] === a[1], 'only the error')
        })

        it(`calcLiquefactionSpt: an inherited required is not read`, async function() {
            let f = () => silent(() => calcLiquefactionSpt(rowsSpt(), ['sptHBF2017'], { ...optSptM }))
            let rDef = await run(f)
            assert.ok(!rDef.startsWith('THROW:'), 'precondition')
            assert.ok(await withInherited('required', true, () => run(f)) === rDef, 'inherited required must be ignored')
        })

        it(`complementDepthData: the point before a gap is searched backwards`, async function() {
            let rows = () => {
                let r = []
                for (let i = 0; i < 30; i++) {
                    let g = (i >= 12 && i <= 13)
                    let qc = i < 12 ? 2 + i * 0.1 : 6 - i * 0.05
                    r.push({ depth: Math.round(i * 10) / 100, qc: g ? null : qc, fs: g ? null : qc / 50 })
                }
                return r
            }
            for (let m of ['all', 'closed-value', 'half-closed-value', 'double-closed-value']) {
                let r = await silent(() => complementDepthData(rows(), 'depth', 'qc', ['qc', 'fs'], { beforeSearchMode: m }))
                assert.ok(Array.isArray(r) && [12, 13].every((i) => Number(r[i].qc) > 3 && Number(r[i].qc) < 5.5), `${m}: the gap is filled between both sides`)
            }
        })

    })

    describe(`boundaries, forwarding and internal settings`, function() {

        let eqDefAll = async (f, bads) => {
            let rDef = await run(() => silent(() => f({})))
            for (let [k, v] of bads) {
                let r = await run(() => silent(() => f({ [k]: v })))
                assert.ok(r === rDef, `invalid opt.${k} must behave as not given`)
            }
        }

        it(`numOfType below 3 behaves as not given`, async function() {
            await eqDefAll((o) => [simplifyRobertson1986(5, 5, o), simplifyRobertson1990(5, 5, o), simplifyRamsey(5, 5, o)], [['numOfType', 2], ['numOfType', 1], ['numOfType', 0], ['numOfType', -3]])
        })

        it(`simplifyRamsey: not given means 3 types`, function() {
            let pairs = []
            for (let ir = 1; ir <= 9; ir++) {
                for (let ib = 1; ib <= 9; ib++) {
                    pairs.push([ir, ib])
                }
            }
            let f = (o) => pairs.map(([ir, ib]) => simplifyRamsey(ir, ib, o)).join('|')
            assert.ok(f({ numOfType: 3 }) !== f({ numOfType: 4 }), 'precondition: 3 and 4 types differ')
            assert.ok(f() === f({ numOfType: 3 }), 'default is 3 types')
        })

        it(`smooth(calcCpt): an unknown methodSmooth behaves as not given, averageIn95 is applied`, async function() {
            let f = (o) => silent(() => smooth(rowsCpt, o))
            let rDef = await run(() => f({}))
            for (let v of ['xx', '', 'maxCount', 1]) {
                assert.ok(await run(() => f({ methodSmooth: v })) === rDef, 'invalid methodSmooth must behave as not given')
            }
            assert.ok(await run(() => f({ methodSmooth: 'averageIn95' })) !== rDef, 'averageIn95 must be applied')
        })

        it(`calcCptCore: inherited methodIterate and countMax are not read`, async function() {
            let f = () => silent(() => rowsCpt.map((v) => calcCptCore({ ...v, u0: 0.002, svp: 0.01, sv: 0.02 }, { unitSvSvp: 'MPa' })))
            let rDef = await run(f)
            assert.ok(await withInherited('methodIterate', 'binarySearch', () => run(f)) === rDef, 'inherited methodIterate must be ignored')
            assert.ok(await withInherited('countMax', 1, () => run(f)) === rDef, 'inherited countMax must be ignored')
        })

        it(`calcCpt: unitSvSvp is checked at the entry even without rows`, async function() {
            let msg = `THROW:invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`
            assert.ok(await run(() => silent(() => calcCpt([], {}))) === msg, 'missing must throw')
            assert.ok(await run(() => silent(() => calcCpt([], { unitSvSvp: 'xx' }))) === msg, 'invalid must throw')
            assert.ok(await run(() => silent(() => calcCpt([], { unitSvSvp: 'MPa' }))) === '[]', 'precondition')
        })

        let methodsLayer = ['Ic', 'Icn', 'Robertson1986T6', 'Robertson1986T4', 'Robertson1990T6', 'Robertson1990T4', 'Robertson2009T6', 'Robertson2009T4', 'RamseyT6', 'RamseyT4']
        for (let m of methodsLayer) {
            it(`calcCptLayer(${m}): own keys of opt reach the layers, inherited keys do not`, async function() {
                let v = Number(rowsLayers[rowsLayers.length - 1].depthEnd) - 0.005
                let f = (o) => silent(() => calcCptLayer(rowsLayers, m, o))
                let rDef = await run(() => f({}))
                assert.ok(!rDef.startsWith('THROW:'), 'precondition')
                assert.ok(await run(() => f({ depthEndMax: v })) !== rDef, 'depthEndMax must be applied')
                assert.ok(await withInherited('depthEndMax', v, () => run(() => f({}))) === rDef, 'inherited depthEndMax must be ignored')
            })
        }

        it(`calcCptUnitWeight: the custom keyDepth reaches the vertical stress`, function() {
            //method取只由fs估單位重者, 使rsat與應力無關; 總應力sv只由深度欄與單位重決定
            let o = { ...optUw, method: 'Mayne(2014)' }
            let a = rowsUw.slice(0, 10).map((v) => ({ ...v, depth: Number(v.depth) * 2 }))
            let b = a.map((v) => ({ ...v, dc2: v.depth, depth: v.depth / 2 }))
            let ra = silentSync(() => calcCptUnitWeight(a, o))
            let rb = silentSync(() => calcCptUnitWeight(b, { ...o, keyDepth: 'dc2' }))
            assert.ok(ra.every((v) => v.sv > 0), 'precondition')
            assert.deepStrictEqual(rb.map((v) => v.sv), ra.map((v) => v.sv))
        })

        it(`calcCptUnitWeight: the custom keyDepthStart and keyDepthEnd reach the vertical stress`, function() {
            //method取只由fs估單位重者; 起訖深度欄改自訂名時, 應力須與預設欄名之結果相同(opt轉傳至垂直應力)
            let o = { ...optUw, method: 'Mayne(2014)' }
            let a = rowsUw.slice(0, 10)
            let ra = silentSync(() => calcCptUnitWeight(a, o))
            let rb = silentSync(() => calcCptUnitWeight(a, { ...o, keyDepthStart: 'top', keyDepthEnd: 'bot' }))
            assert.ok(ra.every((v) => v.sv > 0), 'precondition')
            assert.deepStrictEqual(rb.map((v) => v.sv), ra.map((v) => v.sv))
        })

        it(`calcDepthStartEndByGroup: a negative depthEndMax warns with its own tag`, async function() {
            //下層calcDepthStartEndByDepth亦檢查非負, 本層之非負僅能由警告觀察
            getOptReader.resetWarned()
            let msgs = []
            await run(() => calcDepthStartEndByGroup([{ depth: 1, group: 'a' }, { depth: 3, group: 'a' }], { depthEndMax: -1, debug: true, funLog: (s) => msgs.push(String(s)) }))
            assert.ok(msgs.some((s) => s.startsWith('[w-geo calcDepthStartEndByGroup] invalid opt.depthEndMax: must be ')), 'must warn with the tag')
        })

        it(`calcCptUnitWeight: unitSvSvp changes the unit of the stresses only`, function() {
            let a = silentSync(() => calcCptUnitWeight(rowsUw, { unitSvSvp: 'MPa' }))
            let b = silentSync(() => calcCptUnitWeight(rowsUw, { unitSvSvp: 'kPa' }))
            assert.ok(a.every((v, i) => v.rsat === b[i].rsat && v.rd === b[i].rd), 'unit weights must not depend on the unit')
            assert.ok(a.every((v, i) => v.sv > 0 && Math.abs(b[i].sv / v.sv - 1000) < 1e-6 && Math.abs(b[i].svp / v.svp - 1000) < 1e-6), 'stresses must differ by 1000')
        })

        it(`countMax and numMaxLayers beyond the count range of wsemi are invalid`, async function() {
            //wsemi之use:'count'不含Number.MAX_SAFE_INTEGER
            for (let n of ['calcCptUnitWeight', 'calcLayersByCompress numMaxLayers']) {
                let c = wiring.find((x) => x.n === n && (x.k === 'countMax' || x.k === 'numMaxLayers'))
                let { r, msgs } = await warnsOf(c, Number.MAX_SAFE_INTEGER)
                assert.ok(warnsTags(msgs, c), 'must be reported as invalid')
                assert.ok(r === await run(() => c.f({ ...c.b })), 'must behave as not given')
            }
        })

        it(`calcDepthStartEndBy*: a negative depthEndMax is ignored even for negative depths`, async function() {
            let fs = [
                (o) => calcDepthStartEndByDepth([{ depth: -5 }, { depth: -3 }], o),
                (o) => calcDepthStartEndByConnect([{ depthStart: -6, depthEnd: -4 }, { depthStart: -4, depthEnd: -2 }], o),
                (o) => calcDepthStartEndByGroup([{ depth: -5, group: 'a' }, { depth: -3, group: 'a' }], o),
            ]
            for (let f of fs) {
                await eqDefAll(f, [['depthEndMax', -1]])
            }
        })

        it(`calcLiquefactionSpt: without Mw, the JRA rows carry an empty Mw`, function() {
            let rows = readJson('calcLiquefactionSpt-rowsIn1.json').slice(0, 5).map((v) => ({ ...v, Mw: undefined, PGA: undefined }))
            let r = silentSync(() => calcLiquefactionSpt(rows, ['sptJRA2017'], { PGA: 0.3 }))
            assert.ok(r.ltdt.length === 5 && r.ltdt.every((v) => v.Mw === ''), 'Mw must be an empty string')
        })

    })

})
