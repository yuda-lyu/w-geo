import each from 'lodash-es/each.js'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import sortBy from 'lodash-es/sortBy.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import judge from 'wsemi/src/judge.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


/**
 * 檢核樣本數據內深度是否有效與連續
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/checkDepth.test.js Github}
 * @memberOf w-geo
 * @param {Array} rows 輸入數據陣列，各數據為物件，至少需包含起始深度(depthStart)與結束深度(depthEnd)，深度單位為m。深度值須為有效數字(有限數或十進位字串), '0x10'、'Infinity'、'1e400'、±Infinity、NaN等視同非數字
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepth='depth'] 輸入深度欄位鍵值字串，預設'depth'
 * @returns {Array} 回傳錯誤訊息陣列
 * @example
 *
 * let rows
 * let errs
 *
 * rows = [
 *     {
 *         depth: 0,
 *     },
 *     {
 *         depth: 5,
 *     },
 *     {
 *         depth: 10,
 *     },
 * ]
 * errs = checkDepth(rows)
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depth: 0,
 *     },
 *     {
 *         depth: 10,
 *     },
 * ]
 * errs = checkDepth(rows)
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depth: '0',
 *     },
 *     {
 *         depth: '5',
 *     },
 * ]
 * errs = checkDepth(rows)
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depth: '0',
 *     },
 *     {
 *         depth: 'abc',
 *     },
 * ]
 * errs = checkDepth(rows)
 * console.log(errs)
 * // => [ 'invalid rows[1].depth: must be a valid number' ]
 *
 * rows = [
 *     {
 *         center_depth: 0,
 *     },
 *     {
 *         center_depth: 5,
 *     },
 * ]
 * errs = checkDepth(rows, { keyDepth: 'center_depth' })
 * console.log(errs)
 * // => []
 *
 */
function checkDepth(rows, opt = {}) {
    let errs = []

    //check
    if (!isearr(rows)) {
        return errs
    }

    //ro
    let ro = getOptReader('w-geo checkDepth', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //cloneDeep
    rows = cloneDeep(rows)

    //判斷深度(例如中點)需為有效數字
    each(rows, (v, k) => {

        //dc
        let dc = get(v, keyDepth, null)

        //check
        if (!isenum(dc)) {
            errs.push(`invalid rows[${k}].${keyDepth}: must be a valid number`)
        }

    })

    //check
    if (size(errs) > 0) {
        return errs
    }

    //sortBy
    rows = sortBy(rows, (v) => {
        return Number(v[keyDepth])
    })

    //check, 排序後仍可能有同值, 故仍需檢核
    each(rows, (v, k) => {
        if (k === 0) {
            return true
        }

        //dc0, dc1
        let dc0 = get(rows, `${k - 1}.${keyDepth}`, null)
        let dc1 = get(v, keyDepth, null)
        dc0 = Number(dc0)
        dc1 = Number(dc1)

        //check
        if (judge(dc0, '>=', dc1)) {
            errs.push(`invalid rows[${k}].${keyDepth}: must be > rows[${k - 1}].${keyDepth}`)
        }

    })

    return errs
}


export default checkDepth
