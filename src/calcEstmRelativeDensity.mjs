import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import buildInterpFun from './buildInterpFun.mjs'
import dtEstmRelativeDensity from './dtEstmRelativeDensity.mjs'


function calcEstmRelativeDensity(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcEstmRelativeDensity', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyRd
    let keyRd = ro('keyRd', 'rd', isestr)

    //keyRdMin
    let keyRdMin = ro('keyRdMin', 'rdMin', isestr)

    //keyRdMax
    let keyRdMax = ro('keyRdMax', 'rdMax', isestr)

    //keyDr
    let keyDr = ro('keyDr', 'Dr', isestr)

    //checkLimit, 讀而未用(舊版同), 僅供opt.debug提示
    ro('checkLimit', true, isbol)

    //interpRd
    let interpRd = null
    if (true) {

        //rds
        let rds = []
        each(ltdt, (dt) => {
            let depth = get(dt, keyDepth)
            let rd = get(dt, keyRd)
            if (isenum(depth) && isenum(rd)) {
                depth = Number(depth)
                rd = Number(rd)
                rds.push({
                    [keyDepth]: depth,
                    [keyRd]: rd,
                })
            }
        })
        // console.log('rds', rds)

        //若ltdt內有部份提供depth與rd, 則以此內插rd
        if (size(rds) > 0) {

            let n = size(rds)

            //rd0
            let rd0 = get(rds, 0)

            //rdn
            let rdn = get(rds, n - 1)

            //擴充最淺與最深處rd避免外插問題
            rds = [
                {
                    ...rd0,
                    [keyDepth]: rd0[keyDepth] - 1e10,
                },
                ...rds,
                {
                    ...rdn,
                    [keyDepth]: rdn[keyDepth] + 1e10,
                },
            ]

            interpRd = buildInterpFun(rds, keyDepth, keyRd, { mode: 'linear' }) //內插rd使用線性內插
        }

    }

    //bInterpRd
    let bInterpRd = isfun(interpRd)

    //rs
    let rs = map(ltdt, (dt) => {

        //rd, 乾單位重(kN/m3)
        let rd = get(dt, keyRd)
        if (!isenum(rd)) {
            rd = null
        }

        //check
        if (!isnum(rd) && bInterpRd) {

            //depth
            let depth = get(dt, keyDepth)

            //check
            if (isenum(depth)) {

                //Number
                depth = Number(depth)

                //interpRd
                rd = interpRd(depth)

                //check
                if (!isnum(rd)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('keyRd', keyRd)
                    console.log('rd', rd)
                    console.log('計算相對密度時無法內插乾單位重')
                }

            }

        }

        //rdMin, 最小乾單位重(kN/m3)
        let rdMin = get(dt, keyRdMin)

        //rdMax, 最大乾單位重(kN/m3)
        let rdMax = get(dt, keyRdMax)

        //dtEstmRelativeDensity
        let r = {
            [keyRd]: rd,
            [keyRdMin]: rdMin,
            [keyRdMax]: rdMax,
            [keyDr]: null,
        }
        if (isnum(rd) && isenum(rdMin) && isenum(rdMax)) {
            r = dtEstmRelativeDensity(r, opt)
        }

        //merge
        dt = {
            ...dt,
            ...r,
        }

        return dt
    })

    return rs
}


export default calcEstmRelativeDensity
