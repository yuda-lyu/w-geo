//仿實務鑽孔之合成資料(固定種子, 不含任何實際鑽孔), 與 unit-liqOwnerFrozen 之案例定義、輸出欄位抽取
//資料形態: 有效值為主、少量缺值; 分類含 USCS 各類、回填(頂部)、岩石(底部)、空白; 部分孔之分析模式為 classic
//注意: unit-liqOwnerFrozen 之凍結期望值以本檔之產出為輸入, 改動產生邏輯即須以業主認可之版本重產期望值(liqOwnerFrozenMake.mjs)
import { rngOf } from './liqGen.mjs'

let CLS = [['SM', 25], ['ML', 15], ['CL', 15], ['SP', 8], ['SC', 5], ['SM-ML', 5], ['CL-ML', 4], ['GP', 4], ['GW', 2], ['SW', 3], ['MH', 2], ['CH', 3], ['', 2]]

function pickW(r, arr) {
    let t = arr.reduce((s, x) => s + x[1], 0)
    let u = r.f() * t
    for (let [k, w] of arr) {
        if ((u -= w) < 0) {
            return k
        }
    }
    return arr[arr.length - 1][0]
}

let fx = (v, d) => String(Number(v.toFixed(d)))

//genHole, opt.rsatMiss: 各層缺 rsat 之機率(預設 0.02); opt.withRd: 是否給 rd(乾單位重, 預設 true)
export function genHole(seed, opt = {}) {
    let rsatMiss = opt.rsatMiss ?? 0.02
    let withRd = opt.withRd ?? true
    let r = rngOf(seed * 7919 + 17)
    let n = r.int(10, 25)
    let wlu = r.num(0, 6, 1)
    let wld = r.p(0.8) ? wlu : r.num(0, wlu, 1)
    let PGA = r.num(0.15, 0.5, 2)
    let Mw = r.num(6.0, 7.6, 1)
    let hasFill = r.p(0.25)
    let hasRock = r.p(0.12)
    let classic = r.p(0.33)
    let rows = []
    let ds = 0
    for (let i = 0; i < n; i++) {
        let th = r.num(0.8, 2.0, 2)
        let de = Number((ds + th).toFixed(3))
        let c = pickW(r, CLS)
        if (hasFill && i < 2) {
            c = '回填'
        }
        if (hasRock && i >= n - 2) {
            c = '岩石'
        }
        let k = c === '回填' ? 'fill' : c === '岩石' ? 'rock' : c[0] === 'G' ? 'gravel' : c === '' ? 'sand' : (c[0] === 'S' ? 'sand' : (c[0] === 'C' || c === 'MH') ? 'clay' : 'silt')
        let N = { sand: r.num(3, 40, 0), silt: r.num(2, 25, 0), clay: r.num(2, 20, 0), gravel: r.num(10, 60, 0), rock: r.p(0.7) ? r.num(50, 100, 0) : r.num(25, 49, 0), fill: r.num(3, 25, 0) }[k]
        let FC = { sand: c === 'SM' || c === 'SM-ML' ? r.num(12, 50, 1) : r.num(3, 45, 1), silt: r.num(50, 95, 1), clay: r.num(50, 99, 1), gravel: r.num(0, 15, 1), rock: r.num(5, 60, 1), fill: r.num(10, 60, 1) }[k]
        let fcMiss = { fill: 0.4, rock: 0.7 }[k] ?? 0.08
        let PI = k === 'clay' ? r.num(8, 30, 0) : k === 'silt' ? r.num(0, 10, 0) : ''
        let rsat = r.num(17.5, 21, 2)
        let row = {
            depthStart: fx(ds, 3),
            depthEnd: fx(de, 3),
            waterLevelUsual: String(wlu),
            waterLevelDesign: String(wld),
            soilClassification: c,
            N60: r.p(0.03) ? '' : String(N),
            FC: r.p(fcMiss) ? '' : String(FC),
            rsat: r.p(rsatMiss) ? '' : String(rsat),
            PI: PI === '' || r.p(0.3) ? '' : String(PI),
            D50: (k === 'sand' && r.p(0.5)) ? String(r.num(0.1, 1, 3)) : (k === 'gravel' && r.p(0.5)) ? String(r.num(2, 20, 2)) : '',
            D10: (k === 'sand' && r.p(0.5)) ? String(r.num(0.01, 0.1, 3)) : (k === 'gravel' && r.p(0.5)) ? String(r.num(0.2, 2, 2)) : '',
            PGA: String(PGA),
            Mw: String(Mw),
        }
        if (withRd) {
            row.rd = String(Number((rsat - 3.5).toFixed(2)))
        }
        if (classic) {
            row.noLiqueMode = 'classic'
        }
        rows.push(row)
        ds = de
    }
    return rows
}


export let SPT_METHODS = ['sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptNJRA1996', 'sptNJRA2017', 'sptSeed', 'sptTY']

let range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

//ownerCases, 40孔給rd、40孔不給rd、5孔臨界PGA
export function ownerCases() {
    return [
        ...range(1, 40).map((s) => ({ id: `rd-${s}`, kind: 'calc', seed: s, withRd: true })),
        ...range(1001, 1040).map((s) => ({ id: `nord-${s}`, kind: 'calc', seed: s, withRd: false })),
        ...range(2001, 2005).map((s) => ({ id: `crit-${s}`, kind: 'critical', seed: s, withRd: s % 3 !== 0 })),
    ]
}

//runCase, 以mod(w-geo發布版或src之匯出物件)計算, 期間靜音console
export function runCase(mod, c) {
    let rows = genHole(c.seed, { withRd: c.withRd })
    let keep = { log: console.log, warn: console.warn, error: console.error, info: console.info }
    console.log = console.warn = console.error = console.info = () => {}
    try {
        if (c.kind === 'calc') {
            return mod.calcLiquefaction.calc('SPT', rows, { unitSvSvp: 'kPa' })
        }
        return mod.calcLiquefactionSptForCriticalPga(rows, SPT_METHODS, { unitSvSvp: 'kPa', pgaMax: 1, pgaSlice: 0.1, useFS: true, usePL: true, useH1PL: true })
    }
    finally {
        Object.assign(console, keep)
    }
}

//norm, 凍結值之正規化: 有限數取12位有效數字(四捨五入之誤差≤5e-12, 遠小於比對容許值), 非有限數與undefined以'#'起首之字串記之(與同字樣之字串、null分開)
let norm = (v) => {
    if (typeof v === 'number') {
        return Number.isFinite(v) ? Number(v.toPrecision(12)) : `#${v}`
    }
    return v === undefined ? '#undefined' : v
}

let FIELDS = ['FS', 'PL', 'H1PL', 'H1', 'stlTS', 'stlIY', 'CRR', 'CSR']

//pickCase, 抽取比對欄位為{欄名: [各列值]}; calc取sv、svpUsual、svpDesign與各方法之FIELDS, critical取各方法之state與failurePGA(結果列與各PGA列)
export function pickCase(c, out) {
    let cols = {}
    let add = (name, rows, key) => {
        cols[name] = rows.map((r) => norm(r[key]))
    }
    if (c.kind === 'calc') {
        for (let k of ['sv', 'svpUsual', 'svpDesign']) {
            add(k, out, k)
        }
        for (let m of SPT_METHODS) {
            for (let f of FIELDS) {
                add(`${m}-${f}`, out, `${m}-${f}`)
            }
        }
        return cols
    }
    for (let part of ['ltdtResp', 'ltdtRes']) {
        let rows = out[part]
        let keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => k === 'inputPGA' || /-(state|failurePGA)$/.test(k))
        for (let k of keys) {
            add(`${part}.${k}`, rows, k)
        }
    }
    return cols
}

//sameValue, 凍結值與現行原值(不取位)之比對: 有限數值容許相對差1e-9, 其他(''、字串、null、'#'記號)須相同
export function sameValue(frozen, v) {
    if (typeof frozen === 'number' && typeof v === 'number' && Number.isFinite(v)) {
        return Math.abs(frozen - v) <= 1e-9 * Math.max(Math.abs(frozen), Math.abs(v))
    }
    return Object.is(frozen, norm(v))
}
