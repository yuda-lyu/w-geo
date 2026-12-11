import each from 'lodash-es/each.js'
import min from 'lodash-es/min.js'
import max from 'lodash-es/max.js'
import cdbl from 'wsemi/src/cdbl.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


function cutByDepthStartEnd(ltdt, depthStart, depthEnd, opt = {}) {

    //check depthStart
    if (!isnum(depthStart)) {
        throw new Error(`depthStart[${depthStart}] is not a number`)
    }
    depthStart = cdbl(depthStart)

    //check depthEnd
    if (!isnum(depthEnd)) {
        throw new Error(`depthEnd[${depthEnd}] is not a number`)
    }
    depthEnd = cdbl(depthEnd)

    //check depthStart<=depthEnd
    if (depthStart > depthEnd) {
        throw new Error(`depthStart[${depthStart}] > depthEnd[${depthEnd}]`)
    }

    //ro
    let ro = getOptReader('w-geo cutByDepthStartEnd', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //rs
    let rs = []
    each(ltdt, (v) => {

        //check
        if (!isnum(v[keyDepth])) {
            return true //跳出找下一個
        }

        //dc
        let dc = cdbl(v[keyDepth])
        let ds = cdbl(v[keyDepthStart])
        let de = cdbl(v[keyDepthEnd])

        //dmin, dmax
        let dmin = min([dc, ds, de])
        let dmax = max([dc, ds, de])

        //push
        if (dmin >= depthStart && dmax <= depthEnd) {
            rs.push(v)
        }

    })

    return rs
}


export default cutByDepthStartEnd
