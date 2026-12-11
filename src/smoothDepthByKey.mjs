import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import sortBy from 'lodash-es/sortBy.js'
import arrAt from 'wsemi/src/arrAt.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import cint from 'wsemi/src/cint.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import arrAverage from 'w-statistic/src/arrAverage.mjs'
import arrStd from 'w-statistic/src/arrStd.mjs'
import arrCount from 'w-statistic/src/arrCount.mjs'


/**
 * 平滑化含深度與指定欄位之樣本陣列
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcDepthStartEndByConnect.test.js Github}
 * @memberOf w-geo
 * @param {Array} rows 輸入物件陣列
 * @param {String} key 輸入欲平滑之欄位鍵名稱字串
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepth='depth'] 輸入深度欄位鍵名稱字串，預設'depth'
 * @param {String} [opt.methodSmooth='average'] 輸入平滑化方法字串，可選'average'、'averageIn95'、'maxCount'，預設'average'
 * @param {Object} [opt.ranger={}] 輸入提取窗形方式之設定物件，窗形之優先序：ranger.countHalf給了而有效(非負之有效整數，0至4294967295，Infinity、'0x10'等無效)則用點數窗；否則ranger.depthHalf給了而有效(正數)則用深度窗；兩者皆未給或皆無效則用點數窗且countHalf=5；兩者皆給且皆有效則用點數窗(明給之點數優先)，預設{}
 * @param {Integer} [opt.ranger.countHalf=5] 輸入提取上下點數整數，例如給予5代表上下取5點加自己共11點，未給或無效時改看ranger.depthHalf，兩者皆未給或皆無效時為5
 * @param {Number} [opt.ranger.depthHalf] 輸入提取上下距離正數，單位m，例如給予0.25代表取與自身深度差小於0.25m之點(共約0.5m)，僅於ranger.countHalf未給或無效時使用，預設未給
 * @returns {Array} 回傳平滑化後陣列，各列為新物件(深度欄位轉為數字)，不修改輸入rows之物件
 * @example
 * 待補充
 */
function smoothDepthByKey(rows, key, opt = {}) {

    //check
    if (size(rows) === 0) {
        return []
    }
    if (!isestr(key)) {
        return []
    }

    //ro
    let ro = getOptReader('w-geo smoothDepthByKey', opt)

    //countHalf, depthHalf, 窗形之優先序: countHalf給了而有效 > depthHalf給了而有效 > 預設點數窗countHalf=5
    let rr = getOptReader('w-geo smoothDepthByKey', ro.read('ranger')) //ranger非一般物件者其子鍵視為未給
    let countHalf = rr.read('countHalf')
    let depthHalf = rr.read('depthHalf')
    if (iseint(countHalf, { use: 'count' })) { //非負之有效整數(0~4294967295), Infinity、'0x10'等無效
        countHalf = cint(countHalf)
        depthHalf = null
    }
    else if (isenum(depthHalf, { use: 'positive' })) {
        countHalf = null
        depthHalf = cdbl(depthHalf) //取與自身深度差小於depthHalf之點
    }
    else {
        countHalf = 5 //上下取5點加自己共11點
        depthHalf = null
    }

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //methodSmooth
    let methodSmooth = ro('methodSmooth', 'average', (v) => v === 'average' || v === 'averageIn95' || v === 'maxCount')

    //ltdtEff
    let ltdtEff = []
    each(rows, (v) => {
        let d = get(v, keyDepth)
        let r = get(v, key)
        if (isnum(d) && (isestr(r) || isnum(r))) { //key值允許字串或數字
            ltdtEff.push({
                ...v,
                [keyDepth]: cdbl(d),
                [key]: r,
            }) //先複製再寫入, 不修改呼叫端之物件
        }
    })

    //check
    if (size(ltdtEff) === 0) {
        return []
    }

    //sortBy
    ltdtEff = sortBy(ltdtEff, keyDepth)

    //up
    let up = size(ltdtEff) - 1

    //rs
    let rs = []
    each(ltdtEff, (v, k) => {

        //ks, ke
        let ks = k
        let ke = k
        if (countHalf !== null) {
            ks = Math.max(k - countHalf, 0)
            ke = Math.min(k + countHalf, up)
        }
        else if (depthHalf !== null) {

            //calc ks
            for (let i = k; i >= 0; i--) {
                let depthDiff = Math.abs(ltdtEff[i][keyDepth] - v[keyDepth])
                if (depthDiff < depthHalf) {
                    ks = i
                }
                else {
                    break
                }
            }

            //calc ke
            for (let i = k; i <= up; i++) {
                let depthDiff = Math.abs(ltdtEff[i][keyDepth] - v[keyDepth])
                if (depthDiff < depthHalf) {
                    ke = i
                }
                else {
                    break
                }
            }

        }

        //arrAt
        let ltdtTemp = arrAt(ltdtEff, ks, ke)

        //p
        let p = null
        if (methodSmooth === 'average') {

            //arr
            let arr = map(ltdtTemp, key)

            //arrAverage
            let avg = arrAverage(arr)

            //save
            p = {
                [key]: avg,
            }

        }
        else if (methodSmooth === 'averageIn95') {

            //arr
            let arr = map(ltdtTemp, key)

            //arrAverage
            let a = arrAverage(arr)

            //arrStd
            let s = arrStd(arr)

            //ts
            let _ts = []
            let ts = []
            each(ltdtTemp, (v) => {
                let t = get(v, key)
                if (isnum(t)) {
                    t = cdbl(t)
                    _ts.push(t)
                    if (t >= a - 2 * s && t <= a + 2 * s) {
                        ts.push(t) //介於平均值2倍標準差內數字才儲存
                    }
                }
            })
            // console.log('_ts', _ts)
            // console.log('ts', ts)

            //avg
            let avg = arrAverage(ts)
            // console.log('avg', avg)

            //save
            p = {
                [key]: avg,
            }

        }
        else if (methodSmooth === 'maxCount') {

            //arr
            let arr = map(ltdtTemp, key)

            //arrCount
            let q = arrCount(arr)

            //取第1個的key, 也就是最多的
            let rk = get(q, `0.key`, '')
            let rc = get(q, `0.count`, '')

            //save
            p = {
                [key]: rk,
                count: rc,
            }

        }

        //s
        let s = {
            ...v,
            ...p,
        }

        //push
        rs.push(s)

    })

    return rs
}


export default smoothDepthByKey
