import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import filter from 'lodash-es/filter.js'
import map from 'lodash-es/map.js'
import maxBy from 'lodash-es/maxBy.js'
import minBy from 'lodash-es/minBy.js'
import isenum from 'wsemi/src/isenum.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import interp1DupX from './lib/_interp1DupX.mjs'
import { toFinNum } from './lib/_num.mjs'


function intrpPsdBySize(pfss, psizes, opt = {}) {

    //ro
    let ro = getOptReader('w-geo intrpPsdBySize', opt)

    //keySize
    let keySize = ro('keySize', 'size', isestr)

    //keyFraction
    let keyFraction = ro('keyFraction', 'fraction', isestr)

    //check
    let pfs0 = get(pfss, 0)
    let size0 = get(pfs0, keySize, '')
    let fraction0 = get(pfs0, keyFraction, '')
    if (!isenum(size0)) {
        throw new Error(`pfssp[0][${keySize}] is not an effective number`)
    }
    if (!isenum(fraction0)) {
        throw new Error(`fraction0[0][${keyFraction}] is not an effective number`)
    }

    //check
    if (!isenum(psizes) && !isearr(psizes)) {
        throw new Error('psizes is not a number or an effective array')
    }

    //one
    let one = false
    if (isenum(psizes)) {
        one = true
        psizes = [Number(psizes)]
    }
    else {
        //陣列之各元素須為有效數字(位置參數, 無效即拒, 訊息帶索引不帶值), 轉為number後使用
        psizes = map(psizes, (v, k) => {
            if (!isenum(v)) {
                throw new Error(`invalid psizes[${k}]: must be a valid number`)
            }
            return Number(v)
        })
    }

    //取粒徑size與fraction為有效數字, 且size大於0(因要轉log內插), fraction要大於等於0, 且無施篩孔時值為-1亦須剔除; 非有效數字者(含'abc'、'Infinity')整列剔除, 使端點列回傳之值必為有效數字
    let rs = filter(pfss, (v) => {
        let s = toFinNum(v[keySize])
        let f = toFinNum(v[keyFraction])
        let bs = s !== null && s > 0
        let bf = f !== null && f >= 0
        // console.log('bs', bs, v[keySize])
        // console.log('bf', bf, v[keyFraction])
        return bs && bf
    })
    // console.log('rs', rs)

    //check
    if (size(rs) === 0) {
        throw new Error(`invalid rs`)
    }

    //rls, 粒徑取log, 通過百分比轉為number(檢測之值即使用之值)
    let rls = map(rs, (v) => {
        let vlog = Math.log(Number(v[keySize]))
        // v[keySize] = Math.log(v[keySize]) //因取filter再Math.log, 實際會造成對外部陣列物件修改, 得要用{...}或cloneDeep脫勾
        return {
            ...v,
            [keySize]: vlog,
            [keyFraction]: Number(v[keyFraction]),
        }
    })

    //sizeLogMax, sizeLogMin
    let sizeLogMax = maxBy(rls, keySize)
    let sizeLogMin = minBy(rls, keySize)

    //rts
    let rts = map(psizes, (psize) => {

        //sizeLog
        let sizeLog = Math.log(psize)
        // console.log('psize', psize)
        // console.log('sizeLog', sizeLog)

        //check
        if (sizeLog >= sizeLogMax[keySize]) {
            return sizeLogMax[keyFraction]
        }
        if (sizeLog <= sizeLogMin[keySize]) {
            return sizeLogMin[keyFraction]
        }

        //interp1, 曲線可有重複粒徑
        let optP = {
            keyX: keySize,
            keyY: keyFraction,
        }
        let pfraction = interp1DupX(rls, sizeLog, optP)
        // console.log('pfraction', pfraction)

        //check
        if (get(pfraction, 'err')) {
            console.log('rls', rls)
            console.log('sizeLog', sizeLog)
            console.log('optP', optP)
            console.log('pfraction', pfraction)
            return null
        }

        return pfraction
    })
    // console.log('rts', rts)

    //r
    let r = rts
    if (one) {
        r = rts[0]
    }

    return r
}


export default intrpPsdBySize
