import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import interp1 from 'wsemi/src/interp1.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readWaterLevels } from './lib/_num.mjs'
import cnst from './cnst.mjs'
import buildSvsAndSvps from './buildSvsAndSvps.mjs'
import { intrpDefSvSvp } from './intrpDefParam.mjs'


function buildIntrpSvSvp(ed, depth) {

    //check depth=0
    let rsv0 = get(ed, 'svs.0', null)
    let dsv0 = get(rsv0, '0', null)
    if (dsv0 > 0) {
        ed.svs = [
            [0, 0],
            ...ed.svs,
        ]
    }
    let rsvp0 = get(ed, 'svps.0', null)
    let dsvp0 = get(rsvp0, '0', null)
    if (dsvp0 > 0) {
        ed.svps = [
            [0, 0],
            ...ed.svps,
        ]
    }

    //interp1
    let _sv = interp1(ed.svs, depth)

    //check
    if (get(_sv, 'err')) {
        throw new Error('無法建構內插垂直總應力函數')
    }

    //interp1
    let _svp = interp1(ed.svps, depth)

    //check
    if (get(_svp, 'err')) {
        throw new Error('無法建構內插垂直有效應力函數')
    }

    //interp1
    let _rd = interp1(ed.rds, depth)

    //check
    if (get(_rd, 'err')) {
        throw new Error('無法建構內插乾單位重函數')
    }

    //interp1
    let _rsat = interp1(ed.rsats, depth)

    //check
    if (get(_rsat, 'err')) {
        throw new Error('無法建構內插乾單位重函數')
    }

    return {
        sv: _sv,
        svp: _svp,
        rd: _rd,
        rsat: _rsat,
    }
}


/**
 * 推估各樣本中點深度之垂直總應力(sv)與垂直有效應力(svp)，單位為kPa
 *
 * sv與svp皆給者照用；皆未給者由各樣本之乾、飽和單位重推估(全部樣本皆無單位重時以預設單位重推估)
 *
 * 只給sv或只給svp者，保留所給之值(轉為數字)，另一值以靜水壓補足：u = max(depth - min(waterLevelUsual, waterLevelDesign), 0) * 9.81，svp = max(sv - u, 0)或sv = svp + u。水位取常時與設計之較淺者，是與皆未給時之推估(取兩水位所得有效應力之較小者)一致。補出之有效應力較小，但液化分析之安全係數不一定較小(有效應力較小時打擊數之修正倍率較大)；須採用特定水位之有效應力者，請sv與svp皆給
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcEstmVerticalStress.test.mjs Github}
 * @memberOf w-geo
 * @param {Array} ltdt 輸入數據陣列，各數據為物件，可含中點深度(depth，單位m)、乾單位重(rd，單位kN/m3)、飽和單位重(rsat，單位kN/m3)、垂直總應力(sv，單位kPa)與垂直有效應力(svp，單位kPa)；sv、svp非有效數字者視為未給，中點深度非有效數字之樣本不推估亦不補足
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyDepth='depth'] 輸入中點深度欄位鍵值字串，預設'depth'
 * @param {String} [opt.keyDepthStart='depthStart'] 輸入推估時內部所用之起始深度欄位鍵值字串，預設'depthStart'
 * @param {String} [opt.keyDepthEnd='depthEnd'] 輸入推估時內部所用之結束深度欄位鍵值字串，預設'depthEnd'
 * @param {String} [opt.keyRd='rd'] 輸入乾單位重欄位鍵值字串，預設'rd'
 * @param {String} [opt.keyRsat='rsat'] 輸入飽和單位重欄位鍵值字串，預設'rsat'
 * @param {Number} [opt.waterLevelUsual=0] 輸入常時地下水位數字，單位m，負值為地表以上，預設0
 * @param {Number} [opt.waterLevelDesign=0] 輸入設計地下水位數字，單位m，負值為地表以上，預設0
 * @returns {Array} 回傳數據陣列，各數據加入或更新sv、svp與乾、飽和單位重
 * @example
 *
 * let rows = [
 *     { depth: 1, rd: 17.5, rsat: 18.5 },
 *     { depth: 3, rd: 18, rsat: 19, sv: 60 },
 * ]
 *
 * console.log(calcEstmVerticalStress(rows, { waterLevelUsual: 2, waterLevelDesign: 1 })[1])
 * // => { depth: 3, rd: 18, rsat: 19, sv: 60, svp: 40.379999999999995 }
 *
 */
function calcEstmVerticalStress(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcEstmVerticalStress', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //keyRd
    let keyRd = ro('keyRd', 'rd', isestr)

    //keyRsat
    let keyRsat = ro('keyRsat', 'rsat', isestr)

    //waterLevelUsual, waterLevelDesign
    let { waterLevelUsual, waterLevelDesign } = readWaterLevels(ro)

    //buildSvsAndSvps
    let ed = buildSvsAndSvps(ltdt, {
        keyDepth,
        keyDepthStart,
        keyDepthEnd,
        keyRd,
        keyRsat,
        waterLevelUsual,
        waterLevelDesign,
    })
    // console.log('ed', ed)

    //intrp
    let intrp = (depth) => {
        if (iseobj(ed)) {
            return buildIntrpSvSvp(ed, depth)
        }
        else {
            let r = intrpDefSvSvp(depth)
            r = {
                ...r,
                [keyRd]: null,
                [keyRsat]: null,
            }
            return r
        }
    }

    //bIntrpSvSvp
    let bIntrpSvSvp = isfun(intrp)

    //calcPp, 靜水壓(kPa), 供只給sv或只給svp者補足另一值; 水位取常時與設計之較淺者, 與buildSvsAndSvps取兩水位所得有效應力之較小者一致(帳本R-LIQ-OWNER-01〈已裁示之例外〉)
    let calcPp = (depth) => {
        return Math.max(depth - Math.min(waterLevelUsual, waterLevelDesign), 0) * cnst.rw
    }

    //rs
    let rs = map(ltdt, (dt) => {

        //rd(kN/m3)
        let rd = get(dt, keyRd)

        //rsat(kN/m3)
        let rsat = get(dt, keyRsat)

        //sv(kN/m2)
        let sv = get(dt, 'sv')

        //svp(kN/m2)
        let svp = get(dt, 'svp')

        //check
        if ((!isenum(sv) || !isenum(svp)) && bIntrpSvSvp) {

            //depth
            let depth = get(dt, keyDepth)

            //check
            if (isenum(depth)) {

                //Number
                depth = Number(depth)

                //intrp
                let r = intrp(depth)
                if (isenum(sv)) { //只給sv
                    sv = Number(sv)
                    svp = Math.max(sv - calcPp(depth), 0)
                }
                else if (isenum(svp)) { //只給svp
                    svp = Number(svp)
                    sv = svp + calcPp(depth)
                }
                else {
                    sv = r.sv
                    svp = r.svp
                }
                rd = r.rd
                rsat = r.rsat

                //check
                if (!isnum(sv)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插垂直總應力')
                }

                //check
                if (!isnum(svp)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插垂直有效應力')
                }

                //check
                if (!isnum(rd)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插乾單位重')
                }

                //check
                if (!isnum(rsat)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插飽和單位重')
                }

            }

        }

        //merge
        dt = {
            ...dt,
            [keyRd]: rd,
            [keyRsat]: rsat,
            sv,
            svp,
        }

        return dt
    })

    return rs
}


export { buildIntrpSvSvp } //內部函數, 只供單元測試, 不經WGeo.mjs公開
export default calcEstmVerticalStress
