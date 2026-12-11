import each from 'lodash-es/each.js'
import every from 'lodash-es/every.js'
import map from 'lodash-es/map.js'
import get from 'lodash-es/get.js'
import j2o from 'wsemi/src/j2o.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import intrpPsdBySize from './intrpPsdBySize.mjs'


//partseStrArray
let partseStrArray = (c) => {
    let r = j2o(c)
    if (!isearr(r)) {
        // console.log('c', c)
        // throw new Error('無法解析JSON字串型陣列')
        return null
    }
    return r
}


function dtIntrpPsdBySize(dt, psizes, opt = {}) {

    //ro
    let ro = getOptReader('w-geo dtIntrpPsdBySize', opt)

    //keyGSD
    let keyGSD = ro('keyGSD', 'GSD', isestr)

    //keyGSP
    let keyGSP = ro('keyGSP', 'GSP', isestr)

    //keySize
    let keySize = ro('keySize', 'size', isestr)

    //keyFraction
    let keyFraction = ro('keyFraction', 'fraction', isestr)

    //useShowLog
    let useShowLog = ro('useShowLog', true, isbol)

    //GSD
    let GSD = get(dt, keyGSD, '')
    if (!isestr(GSD) && !isearr(GSD)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error('invalid dt.GSD')
    }
    if (isestr(GSD)) {
        GSD = partseStrArray(GSD)
    }
    if (!isearr(GSD)) {
        if (useShowLog) console.log('dt', dt)
        if (useShowLog) console.log('dt[keyGSD]', dt[keyGSD])
        if (useShowLog) console.log('GSD', GSD)
        throw new Error('invalid dt.GSD')
    }
    // console.log('GSD', GSD)

    //GSP
    let GSP = get(dt, keyGSP, '')
    if (!isestr(GSP) && !isearr(GSP)) {
        if (useShowLog) console.log('dt', dt)
        throw new Error('invalid dt.GSP')
    }
    if (isestr(GSP)) {
        GSP = partseStrArray(GSP)
    }
    if (!isearr(GSP)) {
        if (useShowLog) console.log('dt', dt)
        if (useShowLog) console.log('dt[keyGSP]', dt[keyGSP])
        if (useShowLog) console.log('GSP', GSP)
        throw new Error('invalid dt.GSP')
    }
    // console.log('GSP', GSP)

    //one
    let one = false
    if (isenum(psizes)) {
        one = true
    }

    //psizes, 位置參數但未給時取預設(同opt之鍵, K2), 給了而無效(非有效數字, 亦非全為有效數字之陣列)者視為未給改用預設(K3), 於opt.debug為true時提示(不含傳入之值)
    if (isenum(psizes)) {
        psizes = [Number(psizes)]
    }
    else if (!(isearr(psizes) && every(psizes, isenum))) {
        if (psizes !== undefined && psizes !== null) {
            ro.warn('psizes', 'a valid number or a non-empty array of valid numbers', 'the ASTM sieve sizes')
        }
        //ASTM
        psizes = [
            101.6,
            76.2,
            50.8,
            25.4,
            19.0,
            9.5,
            4.75,
            2.0,
            0.85,
            0.425,
            0.25,
            0.15,
            0.106,
            0.075,
            0.034,
            0.022,
            0.013,
            0.009,
            0.007,
            0.005,
            0.003,
            0.001,
        ]
        // //ISO
        // psizes = [
        //     630,
        //     200,
        //     63,
        //     20,
        //     6.3,
        //     2,
        //     0.63,
        //     0.2,
        //     0.063,
        //     0.02,
        //     0.0063,
        //     0.002,
        // ]
    }

    //fss
    let fss = []
    each(GSD, (_v, k) => {
        let size = get(GSD, k, '')
        if (!isenum(size)) {
            if (useShowLog) console.log(k, 'size', size)
            throw new Error(`invalid dt.${keyGSD}[${k}]: must be a valid number`)
        }
        size = Number(size)
        let fraction = get(GSP, k, '')
        if (!isenum(fraction)) {
            if (useShowLog) console.log(k, 'fraction', fraction)
            throw new Error(`invalid dt.${keyGSP}[${k}]: must be a valid number`)
        }
        fraction = Number(fraction)
        fss.push({
            [keySize]: size,
            [keyFraction]: fraction,
        })
    })
    // console.log('fss', fss)

    //重算各size處之通過百分比
    let rts = intrpPsdBySize(fss, psizes, { keySize, keyFraction })
    rts = map(rts, (fraction, k) => {
        let size = get(psizes, k)
        return {
            [keySize]: size,
            [keyFraction]: fraction,
        }
    })
    // console.log('rts', rts)

    //r
    let r = rts
    if (one) {
        r = rts[0]
    }

    return r
}


export default dtIntrpPsdBySize
