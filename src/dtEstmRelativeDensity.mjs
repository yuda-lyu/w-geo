import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import estmRelativeDensity from './estmRelativeDensity.mjs'


function dtEstmRelativeDensity(dt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo dtEstmRelativeDensity', opt)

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

    //useShowLog
    let useShowLog = ro('useShowLog', true, isbol)

    //rd, rdMin, rdMax
    let rd = get(dt, keyRd, null)
    let rdMin = get(dt, keyRdMin, null)
    let rdMax = get(dt, keyRdMax, null)

    //check
    if (!isnum(rd)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`rd[${rd}] is not a number`)
    }
    if (!isnum(rdMin)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`rdMin[${rdMin}] is not a number`)
    }
    if (!isnum(rdMax)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`rdMax[${rdMax}] is not a number`)
    }

    //estmRelativeDensity
    let r = estmRelativeDensity(rd, rdMin, rdMax, opt)
    r = {
        ...dt,
        [keyRd]: rd,
        [keyRdMin]: rdMin,
        [keyRdMax]: rdMax,
        [keyDr]: r.Dr,
    }

    return r
}


export default dtEstmRelativeDensity
