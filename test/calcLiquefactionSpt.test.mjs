import fs from 'fs'
import assert from 'assert'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'


describe(`calcLiquefactionSpt`, function() {

    let j
    j = fs.readFileSync('./test/calcLiquefactionSpt-rowsIn1.json', 'utf8')
    let rowsIn1 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSpt-resOut1.json', 'utf8')
    let resOut1 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSpt-rowsIn2.json', 'utf8')
    let rowsIn2 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSpt-resOut2.json', 'utf8')
    let resOut2 = JSON.parse(j)

    let methods = [
        'sptHBF2017',
        'sptNJRA2017',
    ]

    let opt = {
        waterLevelUsual: 0.7,
        waterLevelDesign: 0.7,
        PGA: 0.32,
        Mw: 7.3,
        unitSvSvp: 'kPa',
    }

    // let gv = (ds) => {
    //     ds = _.map(ds, (v) => {
    //         let ks = [
    //             'sptHBF2012',
    //             'sptHBF2017',
    //             'sptNJRA1996',
    //             'sptNJRA2017',
    //             'sptNCEER',
    //             'sptSeed',
    //             'sptTY',
    //         ]
    //         let dt = {}
    //         _.each(ks, (k) => {
    //             dt[`${k}-FS`] = _.get(v, `${k}-FS`)
    //             dt[`${k}-stateFS`] = _.get(v, `${k}-stateFS`)
    //             dt[`${k}-stlTS`] = _.get(v, `${k}-stlTS`)
    //             dt[`${k}-stlIY`] = _.get(v, `${k}-stlIY`)
    //             dt[`${k}-H1`] = _.get(v, `${k}-H1`)
    //             dt[`${k}-H1PL`] = _.get(v, `${k}-H1PL`)
    //             dt[`${k}-err`] = _.get(v, `${k}-err`)
    //         })
    //         return dt
    //     })
    //     return ds
    // }

    //rowsIn1之第0層(0~2.025m)於地下水位0.7m處半乾半飽和而需乾單位重rd, 該檔只給rsat: 依R-LIQ-INTEG-01規則1, 缺rd之層與其下各層無法計算垂直應力(sv、svpUsual、svpDesign為空字串), 下個案驗此行為
    //本案(數值回歸)補第0層之rd='17'使13層皆可算: 舊版對缺rd之首層以其下層之重量估其上覆重量(2.025m x 18.64 = 37.75), rd='17'使該層重量(0.7 x 17 + 1.325 x 19.52 = 37.76)與之相近, resOut1與舊期望之安全係數相對差最大0.072%
    //resOut1以現行程式對補值後之輸入重產(產製法經舊版src對原輸入重現舊檔逐位元組相同驗證), 各層sv、svpUsual另以獨立算式逐層核對相同(誤差0)
    it(`should return resOut1 when calcLiquefactionSpt(rowsIn1 with rd of row 0, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let rowsIn1Fix = JSON.parse(JSON.stringify(rowsIn1))
        rowsIn1Fix[0].rd = '17'
        let r = calcLiquefactionSpt(rowsIn1Fix, methods, opt)
        let rr = resOut1
        // r = gv(r)
        // rr = gv(rr)
        assert.strict.deepStrictEqual(r, rr)
    })

    //R-LIQ-INTEG-01規則1(裁示D): rowsIn1原樣(第0層缺rd)時, 第0層記錄原因, 其下各層之sv、svpUsual、svpDesign為空字串且err記錄首個無法計算之層, 各方法之FS不使用缺少之應力(僅不使用應力之非液化判定仍得10)
    it(`rowsIn1 without rd of row 0: row 0 and the layers below have no stress, err names the first layer, FS is blank or 10`, function() {
        let r = calcLiquefactionSpt(rowsIn1, methods, opt)
        assert.strictEqual(r.ltdt.length, rowsIn1.length)
        assert.ok(/^Error: 第 0 樣本乾單位重\(rd\)非數值/.test(r.ltdt[0].err), `row 0 err: ${r.ltdt[0].err}`)
        for (let i = 0; i < r.ltdt.length; i++) {
            let v = r.ltdt[i]
            assert.strictEqual(v.sv, '', `row ${i} sv`)
            assert.strictEqual(v.svpUsual, '', `row ${i} svpUsual`)
            assert.strictEqual(v.svpDesign, '', `row ${i} svpDesign`)
            if (i >= 1) {
                assert.ok(v.err.indexOf(`invalid rows[${i}]: must be preceded only by layers with calculable vertical stress, but rows[0] is not`) >= 0, `row ${i} err: ${v.err}`)
            }
            for (let m of methods) {
                let fs = v[`${m}-FS`]
                assert.ok(fs === '' || fs === 10, `row ${i} ${m}-FS=${fs}`)
            }
        }
    })

    it(`should return resOut2 when calcLiquefactionSpt(rowsIn2, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let r = calcLiquefactionSpt(rowsIn2, methods, opt)
        let rr = resOut2
        // r = gv(r)
        // rr = gv(rr)
        assert.strict.deepStrictEqual(r, rr)
    })

})
