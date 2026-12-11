import each from 'lodash-es/each.js'
import get from 'lodash-es/get.js'
import sortBy from 'lodash-es/sortBy.js'
import isestr from 'wsemi/src/isestr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import judge from 'wsemi/src/judge.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { toFinNum } from './lib/_num.mjs'


/**
 * 檢核樣本數據內起訖深度是否有效與連續
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/checkDepthStartEnd.test.js Github}
 * @memberOf w-geo
 * @param {Array} rows 輸入數據陣列，各數據為物件，至少需包含起始深度(depthStart)與結束深度(depthEnd)，深度單位為m。深度值須為有效數字(有限數或十進位字串), '0x10'、'Infinity'、'1e400'、±Infinity、NaN等視同非數字
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepthStart='depthStart'] 輸入起始深度欄位鍵值字串，預設'depthStart'
 * @param {String} [opt.keyDepthEnd='depthEnd'] 輸入結束深度欄位鍵值字串，預設'depthEnd'
 * @returns {Array} 回傳錯誤訊息陣列
 * @example
 *
 * let rows
 * let errs
 *
 * rows = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 10,
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *     },
 * ]
 * errs = checkDepthStartEnd(rows)
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *     },
 * ]
 * errs = checkDepthStartEnd(rows)
 * console.log(errs)
 * // => [ 'invalid rows[1].depthStart: must be equal to rows[0].depthEnd' ]
 *
 * rows = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *     },
 * ]
 * errs = checkDepthStartEnd(rows, { stateConn: 'overlap' })
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depthStart: '0',
 *         depthEnd: '5',
 *     },
 *     {
 *         depthStart: '5',
 *         depthEnd: '10',
 *     },
 * ]
 * errs = checkDepthStartEnd(rows)
 * console.log(errs)
 * // => []
 *
 * rows = [
 *     {
 *         depthStart: '0',
 *         depthEnd: 'abc',
 *     },
 *     {
 *         depthStart: 'abc',
 *         depthEnd: '10',
 *     },
 * ]
 * errs = checkDepthStartEnd(rows)
 * console.log(errs)
 * // => [
 * //     'invalid rows[0].depthEnd: must be a valid number',
 * //     'invalid rows[1].depthStart: must be a valid number'
 * // ]
 *
 * rows = [
 *     {
 *         top_depth: 0,
 *         bottom_depth: 5,
 *     },
 *     {
 *         top_depth: 5,
 *         bottom_depth: 10,
 *     },
 * ]
 * errs = checkDepthStartEnd(rows, { keyDepthStart: 'top_depth', keyDepthEnd: 'bottom_depth' })
 * console.log(errs)
 * // => []
 *
 */
function checkDepthStartEnd(rows, opt = {}) {
    let errs = []

    //check
    if (!isearr(rows)) {
        return errs
    }

    //ro
    let ro = getOptReader('w-geo checkDepthStartEnd', opt)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //stateConn
    let stateConn = ro('stateConn', 'conn', (v) => v === 'conn' || v === 'overlap')

    //判斷各樣本起訖深度需為有效數字
    each(rows, (v, k) => {

        //ds, de
        let ds = get(v, keyDepthStart, null)
        let de = get(v, keyDepthEnd, null)

        //check
        if (!isenum(ds)) {
            errs.push(`invalid rows[${k}].${keyDepthStart}: must be a valid number`)
        }
        if (!isenum(de)) {
            errs.push(`invalid rows[${k}].${keyDepthEnd}: must be a valid number`)
        }

    })

    //以下排序與比對沿用: 非有效數字者(已記錯誤)以0計

    //sortBy
    rows = sortBy(rows, (v) => {
        return toFinNum(v[keyDepthStart]) ?? 0
    })

    //each
    each(rows, (v, k) => {

        //ds1, de1
        let ds1 = get(v, keyDepthStart, null)
        let de1 = get(v, keyDepthEnd, null)
        ds1 = toFinNum(ds1) ?? 0
        de1 = toFinNum(de1) ?? 0

        //比較起始深度是否大於結束深度
        if (judge(ds1, '>', de1)) {
            errs.push(`invalid rows[${k}].${keyDepthStart}: must be <= rows[${k}].${keyDepthEnd}`)
        }

        if (k === 0) {
            return true
        }

        //v0
        let v0 = get(rows, k - 1)

        //ds0, de0
        // let ds0 = get(v0, keyDepthStart, null)
        let de0 = get(v0, keyDepthEnd, null)
        // ds0 = cdbl(ds0)
        de0 = toFinNum(de0) ?? 0

        if (stateConn === 'conn') {
            //比較「上層結束深度」與「下層起始深度」是否相同
            if (judge(de0, '!==', ds1)) {
                errs.push(`invalid rows[${k}].${keyDepthStart}: must be equal to rows[${k - 1}].${keyDepthEnd}`)
            }
        }
        else if (stateConn === 'overlap') {
            //比較「上層結束深度」是否超過「下層起始深度」
            if (judge(de0, '>', ds1)) {
                errs.push(`invalid rows[${k}].${keyDepthStart}: must be >= rows[${k - 1}].${keyDepthEnd}`)
            }
        }

    })

    return errs
}


export default checkDepthStartEnd
