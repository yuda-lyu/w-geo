import fs from 'fs'
import assert from 'assert'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import { stripDupErr } from './tools/liqKeptOwner.mjs'


//stripDup, 期望值之'<方法>-err'去除重複加註之最末層深度(帳本R-LIQ-OWNER-01〈已裁示之例外〉之「各層提示之彙總」), json不重產
let stripDup = (res, act) => {
    let r = JSON.parse(JSON.stringify(res))
    let walk = (o, p) => {
        for (let k of Object.keys(o)) {
            if (k.endsWith('-err')) {
                o[k] = stripDupErr(o[k], p?.[k])
            }
            else if (o[k] !== null && typeof o[k] === 'object') {
                walk(o[k], p?.[k])
            }
        }
    }
    walk(r, act)
    return r
}


//withErr, 期望值補上新增之err鍵(計算過程之錯誤, 帳本R-LIQ-OWNER-01〈已裁示之例外〉): 兩組輸入之計算皆未出錯, ltdtRes各列與ltdtResp皆為空字串; json不重產
let withErr = (res) => {
    return {
        ...res,
        ltdtRes: res.ltdtRes.map((v) => ({ ...v, err: '' })),
        ltdtResp: res.ltdtResp.map((v) => ({ ...v, err: '' })),
    }
}


describe(`calcLiquefactionSptForCriticalPga`, function() {

    let j
    j = fs.readFileSync('./test/calcLiquefactionSptForCriticalPga-rowsIn1.json', 'utf8')
    let rowsIn1 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSptForCriticalPga-resOut1.json', 'utf8')
    let resOut1 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSptForCriticalPga-rowsIn2.json', 'utf8')
    let rowsIn2 = JSON.parse(j)
    j = fs.readFileSync('./test/calcLiquefactionSptForCriticalPga-resOut2.json', 'utf8')
    let resOut2 = JSON.parse(j)

    let methods = [
        'sptHBF2017',
        'sptNJRA2017',
    ]

    let opt = {
        waterLevelUsual: 0,
        waterLevelDesign: 0,
        unitSvSvp: 'kPa',
        Mw: 6.8,
        pgaMax: 2,
        pgaSlice: 0.2,
        useFS: true,
        usePL: true,
        useStl: true,
        stlLims: [0.2, 0.3],
        useH1PL: true,
        keysPick: ['sampleId', 'depthStart', 'depthEnd', 'depth'],
        returnLtdtForEachPga: true,
    }

    it(`should return resOut1 when calcLiquefactionSptForCriticalPga(rowsIn1, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let r = calcLiquefactionSptForCriticalPga(rowsIn1, methods, opt)
        let rr = stripDup(withErr(resOut1), r)
        assert.strict.deepStrictEqual(r, rr)
    })

    it(`should return resOut2 when calcLiquefactionSptForCriticalPga(rowsIn2, ${JSON.stringify(methods)}), ${JSON.stringify(opt)})`, function() {
        let r = calcLiquefactionSptForCriticalPga(rowsIn2, methods, opt)
        let rr = stripDup(withErr(resOut2), r)
        assert.strict.deepStrictEqual(r, rr)
    })

})
