import assert from 'assert'
import interp1 from 'wsemi/src/interp1.mjs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'


//規格(Gitea #339): 各法內插失敗時, err之內插訊息為wsemi之interp1之原訊息, 不另改寫(不以字串比對改寫成其他訊息)
//觸發: 給定sv極大、svpDesign極小, 使CSR非有限, 各體積應變曲線內插時ps無任何有效點


describe(`unit-liqInterpErr: 液化分析內插失敗時, err之訊息為wsemi interp1之原訊息`, function() {

    //wsemi於ps無有效點時之訊息(以wsemi匯出之函數算得, 不抄字面)
    let msgPs = interp1([{ x: '', y: '' }], 0).err

    let row = () => ({ depth: 5, N60: 10, FC: 10, PI: 5, D50: 0.2, D10: 0.05, sv: 1e308, svpUsual: 50, svpDesign: 1e-10, PGA: 0, Mw: 7, waterLevelDesign: 0, soilClassification: 'SM', vibrationType: 1 })

    //前提只要求訊息非空且不含漢字, 不抄wsemi之字句
    it(`前提: wsemi之訊息為非空字串, 且其本身即非中文`, function() {
        assert.ok(typeof msgPs === 'string' && msgPs.length > 0)
        assert.ok(!/\p{Script=Han}/u.test(msgPs), msgPs)
    })

    for (let m of ['sptSeed', 'sptHBF2012', 'sptHBF2017', 'sptNCEER', 'sptTY']) {
        it(`mLiques.SPT.${m}: 兩體積應變曲線內插失敗時, err為wsemi之原訊息(冠以曲線名)`, function() {
            let r = calcLiquefaction.mLiques.SPT[m](row())
            let parts = String(r.err).split('; ')
            for (let name of ['Tokimatsu And Seed', 'Ishihara And Yoshimine']) {
                assert.ok(parts.includes(`Volumetric Strain(${name}): ${msgPs}`), `err: ${r.err}`)
            }
        })
    }

})
