import assert from 'assert/strict'
import fs from 'fs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'


//規格: sgud/rule/rulebook.md R-LIQ-METHOD-01(液化方法之名稱與不認得之方法名)


let silent = (f) => {
    let keep = console.log
    console.log = () => {}
    try {
        return f()
    }
    finally {
        console.log = keep
    }
}

let rows = () => ([
    { depthStart: 0, depthEnd: 2, soilClassification: 'SM', N60: 8, FC: 20, PI: 5, D50: 0.2, D10: 0.02, rsat: 19, rd: 17 },
    { depthStart: 2, depthEnd: 4, soilClassification: 'SM', N60: 12, FC: 15, PI: 4, D50: 0.2, D10: 0.02, rsat: 19.5, rd: 17.5 },
])
let rowsOf = {
    SPT: rows,
    CPT: () => rows().map((v) => ({ ...v, coe_a: 0.85, qc: 4, fs: 0.03, u2: 0.05 })),
    VS: () => rows().map((v) => ({ ...v, Vs: 160 })),
}
let opt = { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 }
let names = {
    SPT: ['sptSeed', 'sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptJRA1996', 'sptJRA2017', 'sptTY'],
    CPT: Object.keys(calcLiquefaction.mLiques.CPT),
    VS: Object.keys(calcLiquefaction.mLiques.VS),
}
let msgOf = (kind, i) => `invalid methods[${i}]: must be one of ${names[kind].map((v) => `'${v}'`).join(', ')}`


describe(`unit-liqMethods: 液化方法之名稱`, function() {

    it(`SPT之方法名為固定7種, 各法皆可計算且輸出欄以方法名起首`, function() {
        assert.deepEqual(Object.keys(calcLiquefaction.mLiques.SPT), names.SPT)
        let r = silent(() => calcLiquefaction.calc('SPT', rows(), opt))
        for (let m of names.SPT) {
            assert.ok(Number.isFinite(r[1][`${m}-FS`]), m)
        }
        assert.deepEqual(Object.keys(r[1]).filter((k) => k.includes('NJRA')), [])
    })

    it(`未給Mw: JRA兩法不拋錯而原因記於dtRes.err, 其餘各法拋錯`, function() {
        for (let m of names.SPT) {
            let f = () => silent(() => calcLiquefactionSpt(rows(), [m], { ...opt, Mw: undefined }))
            if (m === 'sptJRA1996' || m === 'sptJRA2017') {
                assert.equal(f().dtRes.err, 'Error: rows[0].Mw or opt.Mw is not a number', m)
            }
            else {
                assert.throws(f, { message: `use method[${m}] but Mw is not a number` })
            }
        }
    })

    it(`src內沒有舊方法名`, function() {
        let fs1 = fs.readdirSync('./src').filter((f) => f.endsWith('.mjs'))
        assert.ok(fs1.length > 50)
        assert.deepEqual(fs1.filter((f) => fs.readFileSync(`./src/${f}`, 'utf8').includes('NJRA')), [])
    })

})


describe(`unit-liqMethods: 不認得之方法名`, function() {

    for (let kind of ['SPT', 'CPT', 'VS']) {
        it(`calc('${kind}'): 指出其序號並列出可用之方法名, 不回顯輸入; 原型鏈上之鍵名亦不認`, function() {
            for (let bad of ['sptNJRA2017', '', 'toString', 'constructor', '__proto__', 'a.b', null, 5]) {
                assert.throws(() => silent(() => calcLiquefaction.calc(kind, rowsOf[kind](), { ...opt, methods: [bad] })), { message: msgOf(kind, 0) }, String(bad))
            }
            assert.throws(() => silent(() => calcLiquefaction.calc(kind, rowsOf[kind](), { ...opt, methods: [names[kind][0], 'x'] })), { message: msgOf(kind, 1) })
        })
    }

    it(`calcLiquefactionSpt: 記於dtRes.err而不拋錯`, function() {
        let r = silent(() => calcLiquefactionSpt(rows(), ['sptNJRA2017'], opt))
        assert.equal(r.dtRes.err, `Error: ${msgOf('SPT', 0)}`)
    })

    it(`calcLiquefactionSptForCriticalPga: 記於ltdtRes各列與ltdtResp之err`, function() {
        let r = silent(() => calcLiquefactionSptForCriticalPga(rows(), ['sptHBF2017', 'sptNJRA2017'], { pgaMax: 0.4, pgaSlice: 0.2 }))
        let s = `Error: ${msgOf('SPT', 1)}`
        assert.deepEqual(r.ltdtRes.map((v) => v.err), [s, s])
        assert.equal(r.ltdtResp[0].err, s)
    })

})
