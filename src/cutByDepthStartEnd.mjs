import each from 'lodash-es/each.js'
import min from 'lodash-es/min.js'
import max from 'lodash-es/max.js'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { toFinNum } from './lib/_num.mjs'


function cutByDepthStartEnd(ltdt, depthStart, depthEnd, opt = {}) {

    //check depthStart
    if (!isenum(depthStart)) {
        throw new Error(`invalid depthStart: must be a valid number`)
    }
    depthStart = Number(depthStart)

    //check depthEnd
    if (!isenum(depthEnd)) {
        throw new Error(`invalid depthEnd: must be a valid number`)
    }
    depthEnd = Number(depthEnd)

    //check depthStart<=depthEnd
    if (depthStart > depthEnd) {
        throw new Error(`invalid depthStart: must be <= depthEnd`)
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
        if (!isenum(v[keyDepth])) {
            return true //跳出找下一個
        }

        //dc, ds與de非有效數字者(含未給)取0
        let dc = Number(v[keyDepth])
        let ds = toFinNum(v[keyDepthStart]) ?? 0
        let de = toFinNum(v[keyDepthEnd]) ?? 0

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
