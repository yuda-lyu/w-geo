import each from 'lodash-es/each.js'
import size from 'lodash-es/size.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import cdbl from 'wsemi/src/cdbl.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { isFinNum, readUnitSvSvp, readWaterLevels } from './lib/_num.mjs'
import { liquefactionCore } from './calcLiquefaction.mjs'
import calcLiquefactionClearStress from './calcLiquefactionClearStress.mjs'
import calcLiquefactionSptAddPropsBasic from './calcLiquefactionSptAddPropsBasic.mjs'
import calcLiquefactionSptAddPropsAdv from './calcLiquefactionSptAddPropsAdv.mjs'
import { calcLiquefactionExtractErrLastone, joinErrLayers } from './calcLiquefactionExtractErr.mjs'
import calcLiquefactionAddErr from './calcLiquefactionAddErr.mjs'


//methodsNoMw, 公式不用Mw之方法, 未給Mw時不於此拋錯
let methodsNoMw = ['sptJRA1996', 'sptJRA2017']


//buildDtRes, 由液化分析後之各列組成彙總列dtRes: 最下列加上各層錯誤欄位之合併
//dtRes.errLayers: 各層提示(各列之err, 含輸入所帶者)加註深度後之彙總, 無提示則為空字串; dtRes.err: 只於計算過程有錯(errTemp非空字串)時有內容, 為各層提示與該錯誤之合併, 否則為空字串
function buildDtRes(ltdt, errTemp) {

    //calcLiquefactionExtractErr, 合併各液化方法的err
    let dtRes = calcLiquefactionExtractErrLastone(ltdt)

    //calcLiquefactionAddErr, 若液化運算有非預期錯誤也要合併err
    dtRes = calcLiquefactionAddErr(dtRes, errTemp)

    //errLayers
    dtRes.errLayers = joinErrLayers(ltdt)

    return dtRes
}


//calcLiquefactionSptCore, cap為內部用(不對外): 給予物件時擷取與PGA無關之中間結果供calcLiquefactionSptByPrepared重算其他PGA, 公開之calcLiquefactionSpt固定cap為null
//cap.preCalc: 液化分析前之各列(複製後清除應力並擴充欄位與PGA、Mw、地下水位), 液化分析拋錯時即回傳之ltdt
//cap.prepared: 液化分析之liqParams結果(深度、孔隙參數、垂直應力、Mw、振動形式等, 皆不讀PGA), 只於liqParams成功時存在
//cap.optLiq: 液化分析之設定
function calcLiquefactionSptCore(ltdt, methods, opt, cap) {

    //methods
    if (size(ltdt) === 0) {
        throw new Error(`invalid ltdt`)
    }

    //check, 因要自動偵測是否有提供PGA與Mw, 故須指定methods
    if (size(methods) === 0) {
        throw new Error(`invalid methods`)
    }

    //ro
    let ro = getOptReader('w-geo calcLiquefactionSptCore', opt)

    //unitSvSvp, 未給取'kPa', 給了而無效拋錯; 先於PGA與Mw之檢查
    let unitSvSvp = readUnitSvSvp(ro, { required: false })

    //PGA
    let PGA = ro.read('PGA') ?? ''

    //Mw, 僅未給(undefined)取'', 明給null者照原樣(僅JRA方法時Mw原樣帶入各列, 與舊版相同)
    let Mw = ro.read('Mw')
    if (Mw === undefined) {
        Mw = ''
    }

    //check
    let needPga = false
    let cneedPga = ''
    let needMw = false
    let cneedMw = ''
    each(methods, (m) => {
        if (!methodsNoMw.includes(m)) {
            needMw = true
            cneedMw = m
        }
        needPga = true //各方法皆需要pga
        cneedPga = m
    })
    //PGA、Mw以有效數字判定, 給了而無效(含'0x10'、'Infinity')即拋錯(主控裁示E甲; 訊息字面本輪不改); 通過者原值寫入各列, 液化分析之getPGA、getMw再轉為數值(與舊版相同, 有效之字串輸入其各列輸出不變)
    if (needPga && !isFinNum(PGA)) {
        throw new Error(`use method[${cneedPga}] but PGA is not a number`)
    }
    if (needMw && !isFinNum(Mw)) {
        throw new Error(`use method[${cneedMw}] but Mw is not a number`)
    }

    //waterLevelUsual, waterLevelDesign, 未給或非有效數字取0(K3, opt.debug時警告)
    let { waterLevelUsual, waterLevelDesign } = readWaterLevels(ro)

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //calcLiquefactionClearStress
    ltdt = calcLiquefactionClearStress(ltdt)

    //calcLiquefactionSptAddPropsBasic
    ltdt = calcLiquefactionSptAddPropsBasic(ltdt)
    // console.log('calcLiquefactionSptAddPropsBasic layers', layers)

    //calcLiquefactionSptAddPropsAdv
    ltdt = calcLiquefactionSptAddPropsAdv(ltdt, PGA, Mw, waterLevelUsual, waterLevelDesign)
    // console.log('ltdtIn', ltdt)

    //optLiq
    let optLiq = {
        unitSvSvp,
        methods,
    }

    //ctrl, 擷取中間結果; 液化分析入口會先複製輸入, 故cap.preCalc不被液化分析修改
    let ctrl = null
    if (cap !== null) {
        cap.preCalc = ltdt
        cap.optLiq = optLiq
        delete cap.prepared
        ctrl = {
            onPrepared: (rows) => {
                cap.prepared = rows
            },
        }
    }

    let errTemp = ''
    try {

        //calcLiquefaction.calc
        ltdt = liquefactionCore('SPT', ltdt, optLiq, ctrl)
        // console.log('ltdt', ltdt)

        // //downloadExcelFileFromData
        // w.downloadExcelFileFromData(`./ltdt.xlsx`, 'data', ltdt)

    }
    catch (e) {
        console.log(e)
        errTemp = e.toString()
    }

    //buildDtRes
    let dtRes = buildDtRes(ltdt, errTemp)

    return {
        ltdt,
        dtRes,
    }
}


//calcLiquefactionSptByPrepared, 內部用: 以calcLiquefactionSptCore對同一ltdt、methods與設定(僅PGA不同)所擷取之cap, 求另一PGA之結果, 與calcLiquefactionSpt(ltdt, methods, { ...opt, PGA })相同
//依據: 液化分析至liqParams止皆不讀PGA(liqParams之getPGA除外, 其值即各列之PGA), 故只須把cap.prepared各列之PGA改為本次之值; 其後各步與calcLiquefactionSptCore相同
//前提: cap.prepared存在, PGA為有效數字且不小於0(呼叫端須先確認, 否則改呼叫calcLiquefactionSptCore)
function calcLiquefactionSptByPrepared(cap, PGA) {

    //PGA, calcLiquefactionSptAddPropsAdv寫入各列之值為PGA, liqParams之getPGA再寫入cdbl(PGA); PGA為呼叫端之計算所得(pgaSlice之倍數), 判定與轉值不改(帳本R-NUM-JUDGE-01刻意不套)
    let PGAliq = cdbl(PGA)

    //改寫PGA, 液化分析之liqFS會逐列先複製才寫入, 故cap.prepared其餘欄位不被修改
    each(cap.prepared, (v) => {
        v.PGA = PGAliq
    })

    let ltdt = null
    let errTemp = ''
    try {

        //calcLiquefaction.calc
        ltdt = liquefactionCore('SPT', cap.prepared, cap.optLiq, { usePrepared: true })

    }
    catch (e) {
        console.log(e)
        errTemp = e.toString()

        //液化分析拋錯時回傳液化分析前之各列, 須為獨立複本且PGA為本次之值
        ltdt = cloneDeep(cap.preCalc)
        each(ltdt, (v) => {
            v.PGA = PGA
        })

    }

    //buildDtRes
    let dtRes = buildDtRes(ltdt, errTemp)

    return {
        ltdt,
        dtRes,
    }
}


/**
 * SPT液化分析
 *
 * 各層之N60(SPTN)、FC(ctFine、ctSilt+ctClay)、rd(Gt_dry)、rsat(Gt_sat)與設定之數值鍵只認有效數字(有限數或去頭尾空白後為十進位之字串)，'0x10'、'Infinity'、'1e400'、±Infinity與非數字同；各層之PGA、Mw一律以設定之值覆寫，層內之值不採用
 *
 * 各層輸入之err為文字者，該層之提示以', '附加於後，為陣列者於該層另有提示時以其內容之文字附加、否則視為空字串，其他型別(null、數字、布林、物件)視為空字串。各法內插(含沉陷之體積應變曲線)失敗時，提示為wsemi之interp1之原訊息
 *
 * 回傳之dtRes內錯誤與提示分三種：err只於計算過程有錯時有內容(各層提示與該錯誤之合併)，為空字串即計算未出錯；errLayers為各層err之彙總，不論計算是否出錯，無提示為空字串，計算出錯者只含輸入所帶之文字(前處理之提示隨該次計算中止而不存在)；'<方法>-err'為該方法於各層之提示之彙總。各層提示皆加註所屬層之深度'depth[起始-結束]: '
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcLiquefactionSpt.test.mjs Github}
 * @memberOf w-geo
 * @param {Array} ltdt 輸入各土層數據陣列，各數據為物件，可含起始深度(depthStart，單位m)、結束深度(depthEnd，單位m)、土壤分類(soilClassification)、N60、FC、PI、D50、D10、乾單位重(rd，單位kN/m3)、飽和單位重(rsat，單位kN/m3)等；不修改輸入
 * @param {Array} methods 輸入方法名稱字串陣列，例如['sptHBF2017','sptJRA2017']
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Number} opt.PGA 輸入設計地表最大水平加速度數字，單位g，必給，未給或非有效數字即拋錯
 * @param {Number} [opt.Mw=''] 輸入地震矩規模數字，所選方法含非JRA者時必給，未給或非有效數字即拋錯；只含JRA者未給時不拋錯，但仍無法計算而原因記於dtRes.err，預設''
 * @param {Number} [opt.waterLevelUsual=0] 輸入常時地下水位數字，單位m，未給或非有效數字取0，預設0
 * @param {Number} [opt.waterLevelDesign=0] 輸入設計地下水位數字，單位m，未給或非有效數字取0，預設0
 * @param {String} [opt.unitSvSvp='kPa'] 輸入應力單位字串，可選'kPa'或'MPa'，給了其他值即拋錯，預設'kPa'
 * @returns {Object} 回傳物件，ltdt為各土層之計算結果陣列，dtRes為彙總物件(最下層之結果加上err、errLayers與各'<方法>-err'；errLayers與'<方法>-err'逾1000字截斷)
 */
function calcLiquefactionSpt(ltdt, methods, opt = {}) {
    return calcLiquefactionSptCore(ltdt, methods, opt, null)
}


export { calcLiquefactionSptCore, calcLiquefactionSptByPrepared } //內部用(calcLiquefactionSptForCriticalPga.mjs), 不由WGeo.mjs匯出


export default calcLiquefactionSpt
