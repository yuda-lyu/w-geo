import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import filter from 'lodash-es/filter.js'
import size from 'lodash-es/size.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import buildInterpFun from './buildInterpFun.mjs'
import dtRelaPlasticity from './dtRelaPlasticity.mjs'
import addRowErr from './lib/_addRowErr.mjs'


function calcRelaPlasticity(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcRelaPlasticity', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyWc
    let keyWc = ro('keyWc', 'WC', isestr)

    //interpWc, 有些阿太堡沒給含水量, 用內插補可再多計算LI,CI
    let interpWc = null
    if (true) {

        //WCs
        let WCs = map(ltdt, keyWc)
        WCs = filter(WCs, (v) => isenum(v))

        //若ltdt內有部份提供WC, 則以此內插LI, CI
        if (size(WCs) > 0) {
            interpWc = buildInterpFun(ltdt, keyDepth, keyWc)
        }

    }

    //bInterpWc
    let bInterpWc = isfun(interpWc)

    //rs
    let rs = map(ltdt, (dt) => {

        //WC, 含水量(%)
        let WC = get(dt, keyWc)
        if (!isenum(WC)) {
            WC = null
        }

        //check
        if (!isnum(WC) && bInterpWc) {

            //depth
            let depth = get(dt, keyDepth)

            //check
            if (isenum(depth)) {

                //Number
                depth = Number(depth)

                //interpWc
                WC = interpWc(depth)

                //check
                if (!isnum(WC)) {
                    console.log('keyDepth', keyDepth)
                    console.log('keyWc', keyWc)
                    console.log('dt', dt)
                    console.log('計算阿太堡時無法內插含水量')
                }

            }

        }

        //merge
        dt = {
            ...dt,
            WC,
        }

        try {

            //dtRelaPlasticity
            let r = dtRelaPlasticity(dt, opt)

            //merge
            dt = {
                ...dt,
                ...r,
            }

        }
        catch (err) {
            dt = addRowErr(dt, err)
        }

        return dt
    })

    return rs
}


export default calcRelaPlasticity
