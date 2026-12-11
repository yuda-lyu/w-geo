import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import filter from 'lodash-es/filter.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import cstr from 'wsemi/src/cstr.mjs'
import judge from 'wsemi/src/judge.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


/**
 * 基於各樣本之起訖深度與指定欄位值進行合併，各樣本起訖深度不一定須為接合，預設合併成功取下方數據
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcLayersByMerge.test.js Github}
 * @memberOf w-geo
 * @param {Array} ltdt 輸入數據陣列，各數據為物件，至少需包含起始深度(keyDepthStart)與結束深度(keyDepthEnd)，深度單位為m。深度值須為有效數字(有限數或十進位字串), '0x10'、'Infinity'、'1e400'、±Infinity、NaN等視同非數字
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepth='depth'] 輸入欲儲存之中點深度欄位鍵值字串，預設'depth'
 * @param {String} [opt.keyDepthStart='depthStart'] 輸入欲儲存之起始深度欄位鍵值字串，預設'depthStart'
 * @param {String} [opt.keyDepthEnd='depthEnd'] 輸入欲儲存之結束深度欄位鍵值字串，預設'depthEnd'
 * @param {String} [opt.keyType='type'] 輸入指定偵測合併欄位鍵值字串，預設'type'
 * @param {Boolean} [opt.saveFromInds=false] 輸入是否儲存合併來源指標布林值，預設false
 * @param {String} [opt.keyInd='ind'] 輸入標記來源指標欄位字串，預設'ind'
 * @param {String} [opt.keyFromInds='fromInds'] 輸入儲存來源指標欄位字串，預設'fromInds'
 * @returns {Array} 回傳合併後的數據陣列
 * @example
 *
 * let ltdt
 * let r
 *
 * ltdt = [
 *     { depthStart: 0, depthEnd: 1, type: 'A' },
 *     { depthStart: 1, depthEnd: 2, type: 'A' },
 *     { depthStart: 2, depthEnd: 3, type: 'B' },
 * ]
 * r = calcLayersByMerge(ltdt)
 * console.log(r)
 * // => [
 * //     { depthStart: 0, depthEnd: 2, type: 'A', ind: 1, fromInds: [ 0, 1 ] },
 * //     { depthStart: 2, depthEnd: 3, type: 'B', ind: 2 }
 * // ]
 *
 */
function calcLayersByMerge(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcLayersByMerge', opt)

    //keyDepth, 讀而未用(舊版同), 僅供opt.debug提示
    ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //keyType
    let keyType = ro('keyType', 'type', isestr)

    //saveFromInds
    let saveFromInds = ro('saveFromInds', true, isbol)

    //keyInd
    let keyInd = ro('keyInd', 'ind', isestr)

    //keyFromInds
    let keyFromInds = ro('keyFromInds', 'fromInds', isestr)

    //cloneDeep
    let rs = cloneDeep(ltdt)

    //saveFromInds
    if (saveFromInds) {
        rs = map(rs, (v, k) => {
            if (!isenum(v[keyInd])) {
                v[keyInd] = k
            }
            return v
        })
    }

    //偵測各層
    each(rs, (v, k) => {

        //check
        if (k === 0) {
            return true //跳出換下一個
        }

        //check
        if (!iseobj(v)) {
            throw new Error(`ltdt[${k}] is not an object`)
        }

        //params
        let v0 = get(rs, k - 1)
        let v1 = v
        let t0 = get(v0, keyType, '')
        let de0 = get(v0, keyDepthEnd, '')
        let t1 = get(v1, keyType, '')
        let ds1 = get(v1, keyDepthStart, '')

        //check
        if (!isenum(de0) || !isenum(ds1)) {
            return true //跳出換下一個
        }

        //Number
        de0 = Number(de0)
        ds1 = Number(ds1)

        //check
        let b1a = isestr(t0)
        let b1b = isestr(t1)
        let b1 = b1a && b1b
        let b2a = isenum(t0)
        let b2b = isenum(t1)
        let b2 = b2a && b2b
        let b = false
        if (b1 || b2) {
            b = cstr(t0) === cstr(t1) && judge(de0, '===', ds1)
        }
        if (b) {

            //saveFromInds
            if (saveFromInds) {

                //check
                if (!isarr(rs[k - 1][keyFromInds])) {
                    rs[k - 1][keyFromInds] = [rs[k - 1][keyInd]]
                }

                //check
                if (!isarr(rs[k][keyFromInds])) {
                    rs[k][keyFromInds] = [rs[k][keyInd]]
                }

                //merge
                rs[k][keyFromInds] = [
                    ...rs[k - 1][keyFromInds],
                    ...rs[k][keyFromInds],
                ]

            }

            //合併深度
            rs[k][keyDepthStart] = rs[k - 1][keyDepthStart] //上層起始深度給下層

            //標注上層為null(待刪除)
            rs[k - 1] = null

        }

    })

    //filter
    rs = filter(rs, iseobj)

    return rs
}


export default calcLayersByMerge
