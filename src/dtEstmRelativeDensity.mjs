import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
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
    if (!isenum(rd)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`invalid rd: must be a valid number`)
    }
    if (!isenum(rdMin)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`invalid rdMin: must be a valid number`)
    }
    if (!isenum(rdMax)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error(`invalid rdMax: must be a valid number`)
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
