import map from 'lodash-es/map.js'
import get from 'lodash-es/get.js'
import sortBy from 'lodash-es/sortBy.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import size from 'lodash-es/size.js'
import join from 'lodash-es/join.js'
import isearr from 'wsemi/src/isearr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { isFinNum, readUnitSvSvp, readWaterLevels } from './lib/_num.mjs'
import cnst from './cnst.mjs'
import checkDepthStartEnd from './checkDepthStartEnd.mjs'


//rw, 水單位重(kN/m3)
let rw = cnst.rw


function core(ltdt, waterLevel, cfg) {

    //cfg, 由calcVerticalStress組裝, 各鍵已於該處判定
    let { keyDepth, keyDepthStart, keyDepthEnd, keyRd, keyRsat } = cfg

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //ces, 各樣本於本次計算所記之錯誤訊息('' 表無錯誤), 由calcVerticalStress合併常時與設計兩次計算之結果
    let ces = []

    //each
    let sv_bottom = 0
    ltdt = map(ltdt, (v, k) => {

        //ce
        let ce = ''

        //ds, de
        let ds = get(v, keyDepthStart, null)
        let de = get(v, keyDepthEnd, null)

        try {

            //check, 各值取自輸入, 以有效數字判定且其後只用轉換值(帳本R-NUM-JUDGE-01; dspec K4); 訊息字面本輪不改
            if (!isFinNum(ds)) {
                throw new Error(`第 ${k} 樣本起始深度(${keyDepthStart})非數值: ${ds}`)
            }
            if (!isFinNum(de)) {
                throw new Error(`第 ${k} 樣本結束深度(${keyDepthEnd})非數值: ${de}`)
            }
            ds = Number(ds)
            de = Number(de)

            //depth, 土層中點深度(m)
            v[keyDepth] = (de + ds) / 2

            //rT, 使用單位重(kN/m3), rsat與rd於判定後轉為數值才參與運算(舊版rsat與全乾之rd以原值運算, 有效數字以乘法隱式轉值所得相同)
            let rT = null
            if (ds < waterLevel && de > waterLevel) { //樣本半乾半飽和
                let rsat = get(v, keyRsat, null) //飽和單位重(kN/m3)
                if (!isFinNum(rsat)) {
                    throw new Error(`第 ${k} 樣本飽和單位重(rsat)非數值: ${rsat}`)
                }
                rsat = Number(rsat)
                let rd = get(v, keyRd, null) //乾單位重(kN/m3)
                if (!isFinNum(rd)) {
                    throw new Error(`第 ${k} 樣本乾單位重(rd)非數值: ${rd}`)
                }
                rd = Number(rd)
                let u = waterLevel - ds
                let d = de - waterLevel
                rT = (u * rd + d * rsat) / (u + d) //平均單位重
            }
            else if (de <= waterLevel) { //樣本結束深度小於等於地下水位, 代表整個樣本都在水上, 全乾
                let rd = get(v, keyRd, null) //乾單位重(kN/m3)
                if (!isFinNum(rd)) {
                    throw new Error(`第 ${k} 樣本乾單位重(rd)非數值: ${rd}`)
                }
                rT = Number(rd)
            }
            else if (ds >= waterLevel) { //樣本起始深度大於等於地下水位, 代表整個樣本都在水裡, 飽和
                let rsat = get(v, keyRsat, null)
                if (!isFinNum(rsat)) {
                    throw new Error(`第 ${k} 樣本飽和單位重(rsat)非數值: ${rsat}`)
                }
                rT = Number(rsat)
            }
            else {
                throw new Error('深度條件出現非預期情形')
            }

            //層厚度(m)
            let dd = (de - ds)

            //check sv_bottom
            if (sv_bottom === 0 && ds > 0) {
                //若第1筆數據深度>0, 則sv_bottom得要暴力計算基礎值, 否則會缺覆土應力
                sv_bottom = ds * rT
            }

            //sv(kN/m2), 土層中點深度之垂直總應力
            let dsv = dd * rT
            let sv = sv_bottom + dsv / 2
            v.sv = sv
            // console.log('sv', sv)
            // if (de <= 0.011) {
            //     console.log('dd', dd, 'rT', rT, 'sv_bottom', sv_bottom, 'sv', sv)
            // }

            //更新土層底部之垂直總應力
            sv_bottom += dsv

            //dpp(m), 土層中點深度之水頭高
            let dpp = Math.max(((ds + de) / 2 - waterLevel), 0)
            // console.log('dpp', dpp)
            // if (de <= 0.011) {
            //     console.log('ds', ds, 'de', de, 'waterLevel', waterLevel, 'dpp', dpp)
            // }

            //pp(kN/m2), 土層中點深度之水壓
            let pp = dpp * rw
            // console.log('pp', pp)

            //svp(kN/m2), 土層中點深度之垂直有效應力
            v.svp = Math.max(sv - pp, 0)
            // console.log('svp', v.svp)
            // if (de <= 0.011) {
            //     console.log('v.sv', v.sv, 'pp', pp, v.svp, 'v.svp')
            // }

        }
        catch (e) {
            ce = e.toString()
            v.sv = ''
            v.svp = ''
        }

        //save, map依序逐樣本呼叫, 故ces[k]即第k樣本
        ces.push(ce)

        return v
    })

    return { ltdt, ces }
}


//addErr, 於err字串之後以', '接上msg(msg已存在者不重複); err非字串視為無
let addErr = (err, msg) => {
    if (!isestr(err)) {
        return msg
    }
    if (err.indexOf(msg) >= 0) {
        return err
    }
    return `${err}, ${msg}`
}


/**
 * 計算樣本數據垂直總應力與有效應力
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcVerticalStress.test.js Github}
 * @memberOf w-geo
 * @param {Array} ltdt 輸入數據陣列，各數據為物件，至少需包含起始深度(depthStart，單位m)與結束深度(depthEnd，單位m)，位於地下水位以上之樣本需提供乾單位重(rd，單位kN/m3)，位於地下水位以下之樣本需提供飽和單位重(rsat，單位kN/m3)，若地下水位位於該樣本起訖深度內，則需同時提供乾單位重與飽和單位重
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} opt.unitSvSvp 輸入應力單位字串，必給，僅'kPa'或'MPa'；未給或給了其他值皆拋錯 invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'
 * @param {String} [opt.keyDepth='depth'] 輸入中點深度欄位鍵值字串，預設'depth'
 * @param {String} [opt.keyDepthStart='depthStart'] 輸入起始深度欄位鍵值字串，預設'depthStart'
 * @param {String} [opt.keyDepthEnd='depthEnd'] 輸入結束深度欄位鍵值字串，預設'depthEnd'
 * @param {Number} [opt.waterLevelUsual=0] 輸入常時地下水位數字，單位m，預設0
 * @param {Number} [opt.waterLevelDesign=0] 輸入設計地下水位數字，單位m，預設0
 * @returns {Array} 回傳計算後數據陣列；某樣本無法計算(如該樣本需要之rd或rsat非數值)時，該樣本之err欄記錄訊息(輸入已有之err保留於前，常時與設計水位之計算訊息同則僅記一次)，該樣本(首個無法計算之層，常時或設計水位任一計算失敗者)之sv、svpUsual、svpDesign一律為空字串；該樣本以下各層因缺其重量，sv、svpUsual、svpDesign亦一律為空字串，err另加`invalid rows[k]: must be preceded only by layers with calculable vertical stress, but rows[n] is not`(k為該層序號，n為首個無法計算之層序號)；該樣本以上各層不受影響；單位為MPa時空字串維持空字串
 * @example
 *
 * let waterLevelUsual
 * let waterLevelDesign
 * let ltdt
 * let rowsNew
 *
 * waterLevelUsual = 0
 * waterLevelDesign = 0
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *         rsat: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 10,
 *         rsat: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *         rsat: 18, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, (18 - 9.81) * 15) //地下 15(m) 處之垂直有效應力為 122.85(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 5,
 * //     rsat: 18,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 45,
 * //     svpUsual: 20.474999999999998,
 * //     svpDesign: 20.474999999999998,
 * //     depth: 2.5
 * //   },
 * //   {
 * //     depthStart: 5,
 * //     depthEnd: 10,
 * //     rsat: 18,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 135,
 * //     svpUsual: 61.425,
 * //     svpDesign: 61.425,
 * //     depth: 7.5
 * //   },
 * //   {
 * //     depthStart: 10,
 * //     depthEnd: 20,
 * //     rsat: 18,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 270,
 * //     svpUsual: 122.85,
 * //     svpDesign: 122.85,
 * //     depth: 15
 * //   }
 * // ] 122.85
 *
 * waterLevelUsual = 0
 * waterLevelDesign = 0
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *         rsat: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 10,
 *         rsat: 19, //kN/m3
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *         rsat: 20, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, (19 - 9.81) * 15) //地下 15(m) 處之垂直有效應力為 137.85(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 5,
 * //     rsat: 18,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 45,
 * //     svpUsual: 20.474999999999998,
 * //     svpDesign: 20.474999999999998,
 * //     depth: 2.5
 * //   },
 * //   {
 * //     depthStart: 5,
 * //     depthEnd: 10,
 * //     rsat: 19,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 137.5,
 * //     svpUsual: 63.925,
 * //     svpDesign: 63.925,
 * //     depth: 7.5
 * //   },
 * //   {
 * //     depthStart: 10,
 * //     depthEnd: 20,
 * //     rsat: 20,
 * //     waterLevelUsual: 0,
 * //     waterLevelDesign: 0,
 * //     sv: 285,
 * //     svpUsual: 137.85,
 * //     svpDesign: 137.85,
 * //     depth: 15
 * //   }
 * // ] 137.85
 *
 * waterLevelUsual = 20
 * waterLevelDesign = 20
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 5,
 *         rd: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 10,
 *         rd: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 10,
 *         depthEnd: 20,
 *         rd: 18, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, (18) * 15) //地下 15(m) 處之垂直總應力與垂直有效應力為 270(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 5,
 * //     rd: 18,
 * //     waterLevelUsual: 20,
 * //     waterLevelDesign: 20,
 * //     sv: 45,
 * //     svpUsual: 45,
 * //     svpDesign: 45,
 * //     depth: 2.5
 * //   },
 * //   {
 * //     depthStart: 5,
 * //     depthEnd: 10,
 * //     rd: 18,
 * //     waterLevelUsual: 20,
 * //     waterLevelDesign: 20,
 * //     sv: 135,
 * //     svpUsual: 135,
 * //     svpDesign: 135,
 * //     depth: 7.5
 * //   },
 * //   {
 * //     depthStart: 10,
 * //     depthEnd: 20,
 * //     rd: 18,
 * //     waterLevelUsual: 20,
 * //     waterLevelDesign: 20,
 * //     sv: 270,
 * //     svpUsual: 270,
 * //     svpDesign: 270,
 * //     depth: 15
 * //   }
 * // ] 270
 *
 * waterLevelUsual = 3
 * waterLevelDesign = 3
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 3,
 *         rd: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 3,
 *         depthEnd: 11,
 *         rsat: 20, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, 18 * 3 + (20 * 4 - 9.81 * 4)) //地下 7(m) 處之垂直有效應力為 94.76(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 3,
 * //     rd: 18,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 3,
 * //     sv: 27,
 * //     svpUsual: 27,
 * //     svpDesign: 27,
 * //     depth: 1.5
 * //   },
 * //   {
 * //     depthStart: 3,
 * //     depthEnd: 11,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 3,
 * //     sv: 134,
 * //     svpUsual: 94.75999999999999,
 * //     svpDesign: 94.75999999999999,
 * //     depth: 7
 * //   }
 * // ] 94.75999999999999
 *
 * waterLevelUsual = 3
 * waterLevelDesign = 3
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 1,
 *         rd: 18, //kN/m3
 *     },
 *     {
 *         depthStart: 1,
 *         depthEnd: 5,
 *         rd: 18, //kN/m3
 *         rsat: 20, //kN/m3
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 9,
 *         rsat: 20, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, 18 * 3 + (20 * 4 - 9.81 * 4)) //地下 7(m) 處之垂直有效應力為 94.76(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 1,
 * //     rd: 18,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 3,
 * //     sv: 9,
 * //     svpUsual: 9,
 * //     svpDesign: 9,
 * //     depth: 0.5
 * //   },
 * //   {
 * //     depthStart: 1,
 * //     depthEnd: 5,
 * //     rd: 18,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 3,
 * //     sv: 56,
 * //     svpUsual: 56,
 * //     svpDesign: 56,
 * //     depth: 3
 * //   },
 * //   {
 * //     depthStart: 5,
 * //     depthEnd: 9,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 3,
 * //     sv: 134,
 * //     svpUsual: 94.75999999999999,
 * //     svpDesign: 94.75999999999999,
 * //     depth: 7
 * //   }
 * // ] 94.75999999999999
 *
 * waterLevelUsual = 3
 * waterLevelDesign = 0
 * ltdt = [
 *     {
 *         depthStart: 0,
 *         depthEnd: 1,
 *         rd: 18, //kN/m3
 *         rsat: 20, //kN/m3
 *     },
 *     {
 *         depthStart: 1,
 *         depthEnd: 5,
 *         rd: 18, //kN/m3
 *         rsat: 20, //kN/m3
 *     },
 *     {
 *         depthStart: 5,
 *         depthEnd: 9,
 *         rsat: 20, //kN/m3
 *     },
 * ]
 * rowsNew = calcVerticalStress(ltdt, { waterLevelUsual, waterLevelDesign, unitSvSvp: 'kPa' })
 * console.log(rowsNew, 18 * 3 + (20 * 4 - 9.81 * 4), (20 - 9.81) * 7) //地下 7(m) 處之常時垂直有效應力為 94.76(kN/m2), 設計垂直有效應力為 71.33(kN/m2)
 * // => [
 * //   {
 * //     depthStart: 0,
 * //     depthEnd: 1,
 * //     rd: 18,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 0,
 * //     sv: 9,
 * //     svpUsual: 9,
 * //     svpDesign: 5.095,
 * //     depth: 0.5
 * //   },
 * //   {
 * //     depthStart: 1,
 * //     depthEnd: 5,
 * //     rd: 18,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 0,
 * //     sv: 56,
 * //     svpUsual: 56,
 * //     svpDesign: 30.57,
 * //     depth: 3
 * //   },
 * //   {
 * //     depthStart: 5,
 * //     depthEnd: 9,
 * //     rsat: 20,
 * //     waterLevelUsual: 3,
 * //     waterLevelDesign: 0,
 * //     sv: 134,
 * //     svpUsual: 94.75999999999999,
 * //     svpDesign: 71.33,
 * //     depth: 7
 * //   }
 * // ] 94.75999999999999 71.33
 *
 */
function calcVerticalStress(ltdt, opt = {}) {

    //check
    if (!isearr(ltdt)) {
        throw new Error(`無有效數據`)
    }

    //ro
    let ro = getOptReader('w-geo calcVerticalStress', opt)

    //unitSvSvp
    let unitSvSvp = readUnitSvSvp(ro, { required: true })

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

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //checkDepthStartEnd
    let ckds = checkDepthStartEnd(ltdt, opt)
    if (size(ckds) > 0) {
        throw new Error(join(ckds, '; '))
    }

    //sortBy
    ltdt = sortBy(ltdt, (v) => {
        return Number(v[keyDepthStart]) //已由checkDepthStartEnd判定為有效數字, Number與cdbl同值
    })

    //waterLevelUsual, waterLevelDesign
    let { waterLevelUsual, waterLevelDesign } = readWaterLevels(ro)

    //usual
    let { ltdt: rowsUsual, ces: cesUsual } = core(ltdt, waterLevelUsual, { keyDepth, keyDepthStart, keyDepthEnd, keyRd, keyRsat })
    // console.log('rowsUsual[0]', rowsUsual[0])

    //design
    let { ltdt: rowsDesign, ces: cesDesign } = core(ltdt, waterLevelDesign, { keyDepth, keyDepthStart, keyDepthEnd, keyRd, keyRsat })
    // console.log('rowsDesign[0]', rowsDesign[0])

    //kBroken, 首個無法計算之層(常時或設計任一計算失敗者, 無則-1); 該層之重量未計入土層底部之垂直總應力, 其下各層之應力皆缺此層之重量, 故其下各層一律視為無法計算
    let kBroken = -1
    for (let k = 0; k < size(ltdt); k++) {
        if (cesUsual[k] !== '' || cesDesign[k] !== '') {
            kBroken = k
            break
        }
    }

    //each
    ltdt = map(ltdt, (v, k) => {

        //save water
        v.waterLevelUsual = waterLevelUsual
        v.waterLevelDesign = waterLevelDesign

        //bBroken, 是否為首個無法計算之層或其下之層(應力一律為空字串; 該層僅常時或僅設計水位計算失敗者, 另一水位之應力亦不給); bBelow, 是否為其下之層(另記向下傳遞訊息)
        let bBroken = kBroken >= 0 && k >= kBroken
        let bBelow = kBroken >= 0 && k > kBroken

        //sv, svpUsual, svpDesign(kN/m2)
        let vUsual = rowsUsual[k]
        let vDesign = rowsDesign[k]
        if (bBroken) {
            v.sv = ''
            v.svpUsual = ''
            v.svpDesign = ''
        }
        else {
            v.sv = vUsual.sv //地下水位差異僅影響垂直有效應力, 故垂直總應力使用常時資料
            v.svpUsual = vUsual.svp //主要是給液化分析時CN與CRR使用, 其需使用鑽探時地下水位所計算得垂直有效應力
            v.svpDesign = vDesign.svp
        }
        v[keyDepth] = vUsual[keyDepth] //重算中點深度

        //err, 保留輸入列既有之err, 其後依序接常時, 設計之計算訊息(同訊息不重複)與向下傳遞訊息
        let msgs = [cesUsual[k], cesDesign[k]]
        if (bBelow) {
            msgs.push(`invalid rows[${k}]: must be preceded only by layers with calculable vertical stress, but rows[${kBroken}] is not`)
        }
        msgs = msgs.filter((m) => {
            return m !== ''
        })
        if (size(msgs) > 0) {
            let err = get(v, 'err', '')
            for (let m of msgs) {
                err = addErr(err, m)
            }
            v.err = err
        }

        return v
    })

    //unitSvSvp, 此處限制用kPa, 故指定為輸出MPa才要轉MPa, 僅數字換算('' 維持 '', 不被除法轉為0)
    if (unitSvSvp === 'MPa') {
        let toMPa = (x) => {
            return typeof x === 'number' ? x / 1000 : x
        }
        ltdt = map(ltdt, (v) => {
            v.sv = toMPa(v.sv)
            v.svpUsual = toMPa(v.svpUsual)
            v.svpDesign = toMPa(v.svpDesign)
            return v
        })
    }

    return ltdt
}


export default calcVerticalStress
