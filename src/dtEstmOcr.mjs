import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import estmOcr from './estmOcr.mjs'


function dtEstmOcr(dt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo dtEstmOcr', opt)

    //keyCompressiveStrength
    let keyCompressiveStrength = ro('keyCompressiveStrength', 'compressiveStrength', isestr)

    // //keySvp, svp的key不提供修改
    // let keySvp = get(opt, 'keySvp')
    // if (!isestr(keySvp)) {
    //     keySvp = 'svp'
    // }

    //keyOcr
    let keyOcr = ro('keyOcr', 'ocr', isestr)

    //useShowLog
    let useShowLog = ro('useShowLog', true, isbol)

    //compressiveStrength, svp
    let compressiveStrength = get(dt, keyCompressiveStrength, null)
    let svp = get(dt, 'svp', null) //svp的key不提供修改

    //check
    if (!isnum(compressiveStrength)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`compressiveStrength[${compressiveStrength}] is not a number`)
    }
    if (!isnum(svp)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`svp[${svp}] is not a number`)
    }

    //estmOcr
    let r = estmOcr(compressiveStrength, svp, opt)
    r = {
        ...dt,
        [keyCompressiveStrength]: r.compressiveStrength,
        svp: r.svp, //svp的key不提供修改
        [keyOcr]: r.ocr,
    }

    return r
}


export default dtEstmOcr
