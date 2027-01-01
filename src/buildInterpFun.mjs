import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import sortBy from 'lodash-es/sortBy.js'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { calcDepthMax } from './calcDepthMaxMin.mjs'
import interp1DupX from './lib/_interp1DupX.mjs'


function buildInterpFun(ltdt, keyDepth, keyTarget, opt = {}) {

    //check keyDepth
    if (!isestr(keyDepth)) {
        throw new Error('invalid keyDepth')
    }

    //check keyTarget
    if (!isestr(keyTarget)) {
        throw new Error('invalid keyTarget')
    }

    //ro
    let ro = getOptReader('w-geo buildInterpFun', opt)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //mode, 預設stairs為每點為bar中心點向上下擴散; 決定內插所得之值, 故給了而不在清單內者拋錯, 不改用預設(opt非一般物件者同其餘各鍵視為未給)
    let mode = ro.opt === 'object' ? ro.strictEnum('mode', 'stairs', ['linear', 'stairs', 'blocks']) : 'stairs'

    //ps, 提取數據
    let ps = []
    each(ltdt, (v) => {

        //depth
        let depth = get(v, keyDepth, null)

        //tar
        let tar = get(v, keyTarget, null)

        //push
        if (isenum(depth) && isenum(tar)) {
            depth = Number(depth)
            tar = Number(tar)
            ps.push({
                x: depth,
                y: tar,
            })
        }

    })

    //sortBy
    ps = sortBy(ps, 'x') //深度已變更為x
    // console.log('ps', ps)

    //calcDepthMax, 最大深度以0.1m為單位進位, 作為stairs之範圍上限(calcDepthMax之進位選項為approximate)
    let depthMax = calcDepthMax(ltdt, {
        keyDepth,
        keyDepthStart,
        keyDepthEnd,
        approximate: true,
    })

    //optInp
    let optInp = {
        mode,
        xMin: 0,
        xMax: depthMax,
    }

    //interpFun
    let interpFun = (x) => {
        let one = false
        if (isenum(x)) {
            one = true
            x = Number(x)
            x = [x]
        }
        let r = map(x, (v) => {
            return interp1DupX(ps, v, optInp) //同深度之多筆樣本使x重複
        })
        if (one) {
            r = r[0]
        }
        return r
    }

    return interpFun
}


export default buildInterpFun
