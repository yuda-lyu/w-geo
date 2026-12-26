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

    //resOut1為業主認可版本(1.2.78)之輸出(帳本R-LIQ-OWNER-01); 第0層缺rd, 該層應力為空字串而其下各層照累計值計算
    //與該版之唯一差異: 本版保留該層之err(1.2.78丟棄), 不改任何數值與空字串位置
    it(`should return resOut1 when calcLiquefactionSpt(rowsIn1, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let r = calcLiquefactionSpt(rowsIn1, methods, opt)
        let rr = JSON.parse(JSON.stringify(resOut1))
        rr.ltdt[0].err = 'Error: 第 0 樣本乾單位重(rd)非數值: '
        rr.dtRes.errLayers = 'depth[0.000-2.025]: Error: 第 0 樣本乾單位重(rd)非數值:' //各層提示之彙總(帳本R-LIQ-OWNER-01〈已裁示之例外〉)
        // r = gv(r)
        // rr = gv(rr)
        assert.strict.deepStrictEqual(r, rr)
    })

    it(`should return resOut2 when calcLiquefactionSpt(rowsIn2, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let r = calcLiquefactionSpt(rowsIn2, methods, opt)
        let rr = JSON.parse(JSON.stringify(resOut2))
        rr.dtRes.errLayers = '' //各層提示之彙總(帳本R-LIQ-OWNER-01〈已裁示之例外〉)
        // r = gv(r)
        // rr = gv(rr)
        assert.strict.deepStrictEqual(r, rr)
    })

})
