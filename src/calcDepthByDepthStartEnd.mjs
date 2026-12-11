import each from 'lodash-es/each.js'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import join from 'lodash-es/join.js'
import sortBy from 'lodash-es/sortBy.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


/**
 * 由樣本起訖深度反算中點深度
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcDepthByDepthStartEnd.test.js Github}
 * @memberOf w-geo
 * @param {Array} rows 輸入數據陣列，各數據為物件，至少需包含起始深度(depthStart)與結束深度(depthEnd)，深度單位為m。深度值須為有效數字(有限數或十進位字串), '0x10'、'Infinity'、'1e400'、±Infinity、NaN等視同非數字
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepthStart='depthStart'] 輸入起始深度欄位鍵值字串，預設'depthStart'
 * @param {String} [opt.keyDepthEnd='depthEnd'] 輸入結束深度欄位鍵值字串，預設'depthEnd'
 * @param {String} [opt.keyDepth='depth'] 輸入欲儲存之中點深度欄位鍵值字串，預設'depth'
 * @returns {Array} 回傳添加起訖深度的數據陣列
 * @example
 *
 * let rows
 * let rs
 *
 * rows = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 3,
 *     },
 *     {
 *         depthStart: 3,
 *         depthEnd: 13,
 *     },
 *     {
 *         depthStart: 13,
 *         depthEnd: 20,
 *     },
 * ]
 * rs = calcDepthByDepthStartEnd(rows)
 * console.log(rs)
 * // => [
 * //   { depthStart: 0, depthEnd: 3, depth: 1.5 },
 * //   { depthStart: 3, depthEnd: 13, depth: 8 },
 * //   { depthStart: 13, depthEnd: 20, depth: 16.5 }
 * // ]
 *
 * rows = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 3,
 *     },
 *     {
 *         depthStart: 13,
 *         depthEnd: 20,
 *     },
 * ]
 * rs = calcDepthByDepthStartEnd(rows)
 * console.log(rs)
 * // => [
 * //   { depthStart: 0, depthEnd: 3, depth: 1.5 },
 * //   { depthStart: 13, depthEnd: 20, depth: 16.5 }
 * // ]
 *
 * rows = [
 *     {
 *         ds: 0,
 *         de: 3,
 *     },
 *     {
 *         ds: 3,
 *         de: 13,
 *     },
 *     {
 *         ds: 13,
 *         de: 20,
 *     },
 * ]
 * rs = calcDepthByDepthStartEnd(rows, { keyDepthStart: 'ds', keyDepthEnd: 'de', keyDepth: 'dc' })
 * console.log(rs)
 * // => [
 * //   { ds: 0, de: 3, dc: 1.5 },
 * //   { ds: 3, de: 13, dc: 8 },
 * //   { ds: 13, de: 20, dc: 16.5 }
 * // ]
 *
 */
function calcDepthByDepthStartEnd(rows, opt = {}) {
    let errs = []

    //check
    if (!isearr(rows)) {
        throw new Error('無有效資料')
    }

    //ro
    let ro = getOptReader('w-geo calcDepthByDepthStartEnd', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //cloneDeep
    rows = cloneDeep(rows)

    //判斷起訖深度需為有效數字
    each(rows, (v, k) => {

        //ds
        let ds = get(v, keyDepthStart, null)

        //check
        if (!isenum(ds)) {
            errs.push(`invalid rows[${k}].${keyDepthStart}: must be a valid number`)
        }

        //de
        let de = get(v, keyDepthEnd, null)

        //check
        if (!isenum(de)) {
            errs.push(`invalid rows[${k}].${keyDepthEnd}: must be a valid number`)
        }

    })

    //check
    if (size(errs) > 0) {
        throw new Error(join(errs, '; '))
    }

    //sortBy
    rows = sortBy(rows, (v) => {
        return Number(v[keyDepthStart])
    })

    //計算中點深度
    each(rows, (v, k) => {

        //ds, de
        let ds = get(v, keyDepthStart, null)
        let de = get(v, keyDepthEnd, null)

        //Number
        ds = Number(ds)
        de = Number(de)

        //dc
        let dc = (ds + de) / 2

        //save
        v[keyDepth] = dc

    })

    return rows
}


export default calcDepthByDepthStartEnd
