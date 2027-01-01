import each from 'lodash-es/each.js'
import isenum from 'wsemi/src/isenum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


function calcDepthMaxCeil(depth, interval) {

    //interval, 須為正之有效數字(有限數或十進位字串, 轉number使用), 否則取0.1
    if (isenum(interval, { use: 'positive' })) {
        interval = Number(interval)
    }
    else {
        interval = 0.1
    }

    //ceil
    depth = Math.ceil(depth / interval) * interval //以 interval(m)為單位, 取較大數值

    return depth
}


function calcDepthMinFloor(depth, interval) {

    //interval, 須為正之有效數字(有限數或十進位字串, 轉number使用), 否則取0.1
    if (isenum(interval, { use: 'positive' })) {
        interval = Number(interval)
    }
    else {
        interval = 0.1
    }

    //floor
    depth = Math.floor(depth / interval) * interval //以 interval(m)為單位, 取較小數值

    return depth
}


function calcDepthMax(ltdt, opt = {}) {
    //取數據列最大深度

    //ro
    let ro = getOptReader('w-geo calcDepthMax', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //approximate
    let approximate = ro('approximate', false, isbol)

    //r
    let r = -1e20
    each(ltdt, (v) => {
        if (isenum(v[keyDepthStart])) {
            r = Math.max(r, Number(v[keyDepthStart]))
        }
        if (isenum(v[keyDepthEnd])) {
            r = Math.max(r, Number(v[keyDepthEnd]))
        }
        if (isenum(v[keyDepth])) {
            r = Math.max(r, Number(v[keyDepth]))
        }
    })

    //approximate
    if (approximate) {

        //calcDepthMaxCeil
        r = calcDepthMaxCeil(r)

    }

    return r
}


function calcDepthMin(ltdt, opt = {}) {
    //取數據列最小深度

    //ro
    let ro = getOptReader('w-geo calcDepthMin', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //approximate
    let approximate = ro('approximate', false, isbol)

    //r
    let r = 1e20
    each(ltdt, (v) => {
        if (isenum(v[keyDepthStart])) {
            r = Math.min(r, Number(v[keyDepthStart]))
        }
        if (isenum(v[keyDepthEnd])) {
            r = Math.min(r, Number(v[keyDepthEnd]))
        }
        if (isenum(v[keyDepth])) {
            r = Math.min(r, Number(v[keyDepth]))
        }
    })

    //approximate
    if (approximate) {

        //calcDepthMinFloor
        r = calcDepthMinFloor(r)

    }

    return r
}


function calcDepthMaxMin(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcDepthMaxMin', opt)

    //keyDepth, keyDepthStart, keyDepthEnd, approximate, 本層讀而未用(舊版同, 由下層各自取用), 僅供opt.debug提示
    ro('keyDepth', 'depth', isestr)
    ro('keyDepthStart', 'depthStart', isestr)
    ro('keyDepthEnd', 'depthEnd', isestr)
    ro('approximate', false, isbol)

    //calcDepthMax
    let depthMax = calcDepthMax(ltdt, opt)

    //calcDepthMin
    let depthMin = calcDepthMin(ltdt, opt)

    return {
        depthMax,
        depthMin,
    }
}


export {
    calcDepthMaxCeil,
    calcDepthMinFloor,
    calcDepthMax,
    calcDepthMin,
    calcDepthMaxMin
}
export default { //整合輸出預設得要有default
    calcDepthMaxCeil,
    calcDepthMinFloor,
    calcDepthMax,
    calcDepthMin,
    calcDepthMaxMin
}
