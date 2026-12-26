
import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import keys from 'lodash-es/keys.js'
import filter from 'lodash-es/filter.js'
import size from 'lodash-es/size.js'
import times from 'lodash-es/times.js'
import uniq from 'lodash-es/uniq.js'
import pull from 'lodash-es/pull.js'
import isNumber from 'lodash-es/isNumber.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import dtmapping from 'wsemi/src/dtmapping.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import { isFinNum, readUnitSvSvp, readWaterLevels } from './lib/_num.mjs'
import calcLiquefactionSptAddPropsBasic from './calcLiquefactionSptAddPropsBasic.mjs'
import { calcLiquefactionSptCore, calcLiquefactionSptByPrepared } from './calcLiquefactionSpt.mjs'
import calcLiquefactionExtractErr from './calcLiquefactionExtractErr.mjs'


function pickCols(ltdt, keyIdentifier) {
    //挑選指定結尾字串的欄位
    let dt0 = get(ltdt, 0)
    let ks = keys(dt0)
    ks = filter(ks, (k) => {
        return k.indexOf(keyIdentifier) >= 0
    })
    return ks
}


function ckFS(ltdt, keyFS) {
    //判識rows的液化狀態與訊息, 由上往下判斷第1個出現液化土層即跳出
    let state = '未液化'
    let msg = '無'
    let FSmin = 1e20
    let failurePGA = ''
    each(ltdt, (v) => {
        let FS = get(v, keyFS, '')
        if (!isNumber(FS)) {
            // console.log(`欄位(${keyFS})的安全係數值(${FS})非數字`)
            return true //無FS跳出換下一個
        }
        if (FS <= 1) {
            state = '已液化'
            msg = `深度(${v.depthStart}-${v.depthEnd}m)發生液化(FS=${FS}<=1)`
            failurePGA = v.PGA
            return false //跳出
        }
        else {
            FSmin = Math.min(FSmin, FS)
        }
    })
    if (state === '未液化') {
        msg = `最小安全係數值(${FSmin})`
    }
    return {
        state,
        failurePGA,
        msg,
    }
}


function ckPL(ltdt, keyPL) {
    let state = '未有液化潛勢'
    let msg = '無'
    let failurePGA = ''

    //j, 最下列的指標
    let j = size(ltdt) - 1

    //取得最下列
    let rowEnd = get(ltdt, j)

    let PL = get(rowEnd, keyPL, '')
    if (!isNumber(PL)) {
        state = '錯誤'
        msg = `欄位(${keyPL})的液化潛勢值(${PL})非數字`
    }
    else if (PL >= 15) {
        state = '具液化潛勢'
        msg = `超過指定液化潛勢值(${PL}>=15)`
        failurePGA = rowEnd.PGA
    }
    else {
        msg = `液化潛勢值(${PL})`
    }

    return {
        state,
        failurePGA,
        msg,
    }
}


function ckStl(ltdt, keyStl, stlLim) {
    let state = '未有沉陷危害'
    let msg = '無'
    let failurePGA = ''

    //j, 最下列的指標
    let j = size(ltdt) - 1

    //取得最下列
    let rowEnd = get(ltdt, j)

    let Stl = get(rowEnd, keyStl, '')
    if (!isNumber(Stl)) {
        state = '錯誤'
        msg = `欄位(${keyStl})的沉陷值(${Stl})非數字`
    }
    else if (Stl >= stlLim) {
        state = '具沉陷危害'
        msg = `超過指定沉陷值(${Stl}>=${stlLim}m)`
        failurePGA = rowEnd.PGA
    }
    else {
        msg = `沉陷(${Stl}m)`
    }

    return {
        state,
        failurePGA,
        msg,
    }
}


function ckH1PL(ltdt, keyH1PL) {
    let state = '未有高可能性的顯著液化破壞'
    let msg = '無'
    let failurePGA = ''

    //j, 最下列的指標
    let j = size(ltdt) - 1

    //取得最下列
    let rowEnd = get(ltdt, j)

    let H1PL = get(rowEnd, keyH1PL, '')
    if (H1PL !== 'A' && H1PL !== 'B1' && H1PL !== 'B2' && H1PL !== 'B3' && H1PL !== 'C') {
        state = '錯誤'
        msg = `欄位(${keyH1PL})的顯著液化破壞之可能性值(${H1PL})非['A','B1','B2','B3','C']`
    }
    else if (H1PL === 'C') {
        state = '具液化潛勢'
        msg = `已達高可能性的顯著液化破壞(${H1PL})`
        failurePGA = rowEnd.PGA
    }
    else {
        msg = `顯著液化破壞之可能性值(${H1PL})`
    }

    return {
        state,
        failurePGA,
        msg,
    }
}


function calcCriticalPga(ltdt, PGA, methods, cfg, cap) {

    //check, PGA為呼叫端之計算所得((v + 1) * pgaSlice), 判定不改(帳本R-NUM-JUDGE-01刻意不套)
    if (!isnum(PGA)) {
        throw new Error(`PGA is not a number`)
    }
    PGA = cdbl(PGA)

    //methods
    if (!isearr(methods)) {
        throw new Error(`methods[${methods}] is not an effective array`)
    }

    //cfg, 由calcLiquefactionSptForCriticalPga組裝, 各值已於該處判定
    let { Mw, waterLevelUsual, waterLevelDesign, unitSvSvp, pgaMax, useFS, usePL, useStl, stlLims, useH1PL } = cfg

    //calcLiquefactionSpt, 各PGA之ltdt、methods與設定皆同而僅PGA不同: 首次照原流程計算並以cap擷取與PGA無關之中間結果, 其後只改寫PGA重算其餘步驟, 結果與逐次呼叫calcLiquefactionSpt相同(Gitea #232)
    let r
    if (cap.prepared !== undefined && PGA >= 0) {
        r = calcLiquefactionSptByPrepared(cap, PGA)
    }
    else {
        r = calcLiquefactionSptCore(ltdt, methods, { PGA, Mw, waterLevelUsual, waterLevelDesign, unitSvSvp }, cap)
    }
    let ltdtTemp = r.ltdt
    let dtRes = r.dtRes
    // console.log('r.ltdt[sptNJRA2017-FS]', map(r.ltdt, 'sptNJRA2017-FS'))
    // console.log('ltdt[sptNJRA2017-FS]', map(ltdt, 'sptNJRA2017-FS')) //測試calcLiq無法修改原始ltdt, 裡面會沒有液化分析結果, 故無法使用記憶體共享加速
    // console.log('r.dtRes', r.dtRes)

    //要等液化分析完才有欄位
    let ksFS = pickCols(ltdtTemp, '-FS')
    let ksPL = pickCols(ltdtTemp, '-PL')
    let ksStlTS = pickCols(ltdtTemp, '-stlTS')
    let ksStlIY = pickCols(ltdtTemp, '-stlIY')
    let ksH1PL = pickCols(ltdtTemp, '-H1PL')

    //gPGA
    let gPGA = (v) => {
        if (isnum(v)) {
            return v
        }
        return pgaMax
    }

    //useFS
    if (useFS) {
        each(ksFS, (k) => {
            let r = ckFS(ltdtTemp, k)
            dtRes[`${k}-state`] = r.state
            dtRes[`${k}-failurePGA`] = gPGA(r.failurePGA)
            dtRes[`${k}-msg`] = r.msg
        })
    }

    //usePL
    if (usePL) {
        each(ksPL, (k) => {
            let r = ckPL(ltdtTemp, k)
            dtRes[`${k}-state`] = r.state
            dtRes[`${k}-failurePGA`] = gPGA(r.failurePGA)
            dtRes[`${k}-msg`] = r.msg
        })
    }

    //useStl
    if (useStl) {
        each(stlLims, (stlLim) => {
            each(ksStlTS, (k) => {
                let r = ckStl(ltdtTemp, k, stlLim)
                dtRes[`${k}${stlLim}-state`] = r.state
                dtRes[`${k}${stlLim}-failurePGA`] = gPGA(r.failurePGA)
                dtRes[`${k}${stlLim}-msg`] = r.msg
            })
            each(ksStlIY, (k) => {
                let r = ckStl(ltdtTemp, k, stlLim)
                dtRes[`${k}${stlLim}-state`] = r.state
                dtRes[`${k}${stlLim}-failurePGA`] = gPGA(r.failurePGA)
                dtRes[`${k}${stlLim}-msg`] = r.msg
            })
        })
    }

    //useH1PL
    if (useH1PL) {
        each(ksH1PL, (k) => {
            let r = ckH1PL(ltdtTemp, k)
            dtRes[`${k}-state`] = r.state
            dtRes[`${k}-failurePGA`] = gPGA(r.failurePGA)
            dtRes[`${k}-msg`] = r.msg
        })
    }

    return {
        ltdt: ltdtTemp,
        dtRes,
    }
}


//mergeErrsCalc, 合併各PGA之計算錯誤(calcLiquefactionSpt之dtRes.err, 以'; '分隔), 依次序去重; 不屬任何一層故不加註深度, 且不截斷以免失去錯誤原因
function mergeErrsCalc(errs) {
    let es = []
    each(errs, (err) => {
        if (isestr(err)) {
            es.push(...err.split('; '))
        }
    })
    return uniq(es).join('; ')
}


/**
 * SPT液化分析之臨界PGA：自pgaSlice起逐次增加pgaSlice計算至不超過pgaMax者(pgaMax為pgaSlice之整數倍時含pgaMax；兩者之比值低於整數不到相對1e-9者視為整數倍，故最後一個PGA可因浮點末位而略大於pgaMax)，求各方法首次達到各判定條件之PGA
 *
 * 資料欄與設定之數值鍵之判定、各法內插失敗時之訊息皆同calcLiquefactionSpt
 *
 * 回傳之錯誤與提示分三種：err為計算過程之錯誤，為空字串即計算未出錯，計算出錯之PGA無各判定結果(空字串)而原因見此欄(輸入列若已帶前次分析之'<方法>-FS'等結果欄位，出錯時之判定會取自該等舊值，重新分析前須先移除)；pgaMax小於pgaSlice而無任何PGA可計算者，ltdtRes為空陣列，ltdtResp各欄皆為空字串；errLayers為各層提示之彙總，須以keysPick取出；'<方法>-err'為該方法於各層之提示。三者皆只加註提示所屬層之深度，計算過程之錯誤不屬任何一層，不加註深度
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-geo/blob/master/test/calcLiquefactionSptForCriticalPga.test.mjs Github}
 * @memberOf w-geo
 * @param {Array} ltdt 輸入各土層數據陣列，各數據為物件，欄位同calcLiquefactionSpt；會就地補齊FC、rd、rsat、N60、soilClassification
 * @param {Array} methods 輸入方法名稱字串陣列，例如['sptHBF2017','sptNJRA2017']
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {Number} [opt.Mw=6.8] 輸入地震矩規模數字，未給取6.8，給了而非有效數字即拋錯，預設6.8
 * @param {Number} [opt.waterLevelUsual=0] 輸入常時地下水位數字，單位m，未給或非有效數字取0，預設0
 * @param {Number} [opt.waterLevelDesign=0] 輸入設計地下水位數字，單位m，未給或非有效數字取0，預設0
 * @param {String} [opt.unitSvSvp='kPa'] 輸入應力單位字串，可選'kPa'或'MPa'，給了其他值即拋錯，預設'kPa'
 * @param {Number} [opt.pgaMax=2] 輸入PGA上限數字，單位g，須為正數，預設2
 * @param {Number} [opt.pgaSlice=0.02] 輸入PGA間隔數字，單位g，須為正數，預設0.02
 * @param {Boolean} [opt.useFS=true] 輸入是否以安全係數判定布林值，預設true
 * @param {Boolean} [opt.usePL=true] 輸入是否以液化潛勢值判定布林值，預設true
 * @param {Boolean} [opt.useStl=true] 輸入是否以沉陷判定布林值，預設true
 * @param {Array} [opt.stlLims=[0.3]] 輸入容許沉陷量正數陣列，單位m，預設[0.3]
 * @param {Boolean} [opt.useH1PL=true] 輸入是否以顯著液化破壞之可能性判定布林值，預設true
 * @param {Array} [opt.keysPick=[]] 輸入另自各PGA之calcLiquefactionSpt之dtRes取出之欄位名稱陣列，可含'errLayers'(各層提示之彙總)，ltdtResp者取自最後一個PGA，預設[]
 * @param {Boolean} [opt.returnLtdtForEachPga=false] 輸入是否另回傳各PGA之各層結果布林值，預設false
 * @returns {Object} 回傳物件，ltdt為輸入之各土層數據，ltdtRes為各PGA之結果陣列(inputPGA為該次之PGA，err為該次計算過程之錯誤，同calcLiquefactionSpt之dtRes.err)，ltdtResp為彙整後之結果陣列(僅1筆，err為各PGA之計算錯誤去重後以'; '合併)；returnLtdtForEachPga為true時另有pgasLtdt
 */
function calcLiquefactionSptForCriticalPga(ltdt, methods, opt = {}) {

    //check
    if (!isearr(ltdt)) {
        throw new Error(`ltdt is not an effective array`)
    }

    //methods
    if (!isearr(methods)) {
        throw new Error(`methods[${methods}] is not an effective array`)
    }

    //ro
    let ro = getOptReader('w-geo calcLiquefactionSptForCriticalPga', opt)

    //waterLevelUsual, waterLevelDesign, 未給或非有效數字取0(K3, opt.debug時警告)
    let { waterLevelUsual, waterLevelDesign } = readWaterLevels(ro)

    //unitSvSvp, 未給取'kPa', 給了而無效拋錯; 先於Mw之檢查(同calcLiquefactionSpt)
    let unitSvSvp = readUnitSvSvp(ro, { required: false })

    //Mw, 未給(undefined、null)取6.8; 給了須為有效數字, 無效(含'abc'、''、'0x10'、'Infinity')即拋錯(主控裁示E甲), 訊息沿用液化分析getMw之字面(本輪不改)
    let Mw = ro.read('Mw')
    if (Mw === undefined || Mw === null) {
        Mw = 6.8
    }
    else if (!isFinNum(Mw)) {
        throw new Error(`rows[0].Mw or opt.Mw is not a number`)
    }
    Mw = Number(Mw)

    //pgaMax, PGA極限值給2g
    let pgaMax = ro.num('pgaMax', 2, { use: 'positive' })

    //pgaSlice, 切細至0.02g
    let pgaSlice = ro.num('pgaSlice', 0.02, { use: 'positive' })

    //useFS
    let useFS = ro('useFS', true, isbol)

    //usePL
    let usePL = ro('usePL', true, isbol)

    //useStl
    let useStl = ro('useStl', true, isbol)

    //stlLims, 各容許沉陷量須為正數, 任一不合即整鍵視為未給
    let stlLims = ro('stlLims', [0.3], (v) => isearr(v) && v.every((x) => isenum(x, { use: 'positive' })))

    //useH1PL
    let useH1PL = ro('useH1PL', true, isbol)

    //keysPick, 各鍵名須為非空字串, 任一不合即整鍵視為未給; 空陣列即預設, 屬有效
    let keysPick = ro('keysPick', [], (v) => Array.isArray(v) && v.every(isestr))

    //returnLtdtForEachPga
    let returnLtdtForEachPga = ro('returnLtdtForEachPga', false, isbol)

    //calcLiquefactionSptAddPropsBasic, 先擴充供液化分析之欄位, 即便液化分析會再重新偵測擴充, 主要是須更新原始數據之用
    ltdt = calcLiquefactionSptAddPropsBasic(ltdt)
    // console.log('calcLiquefactionSptAddPropsBasic layers', layers)

    //pgaTests, 乘(1 + 1e-9)使pgaMax為pgaSlice整數倍而相除之浮點值略小於整數者(如0.6/0.2)仍計入上限; 比值低於整數不到相對1e-9者皆視為整數倍, 其他組合次數不變(帳本R-LIQ-OWNER-01〈已裁示之例外〉)
    let pgaTests = times(pgaMax / pgaSlice * (1 + 1e-9))
    // console.log('pgaTests', pgaTests)

    //cap, 供各PGA共用與PGA無關之液化分析中間結果(見calcCriticalPga)
    let cap = {}

    //ltdtRes
    let pgasLtdt = []
    let ltdtRes = []
    each(pgaTests, (v) => {
        // console.log(v, 'PGA', (v + 1) * pgaSlice)

        //PGA
        let PGA = (v + 1) * pgaSlice
        // console.log('PGA', PGA)

        //calcCriticalPga
        let optCalcCriticalPga = {
            Mw,
            waterLevelUsual,
            waterLevelDesign,
            unitSvSvp,
            pgaMax,
            useFS,
            usePL,
            useStl,
            stlLims,
            useH1PL,
        }
        let r = calcCriticalPga(ltdt, PGA, methods, optCalcCriticalPga, cap)
        let ltdtTemp = r.ltdt
        let dtRes = r.dtRes

        //add inputPGA
        dtRes.inputPGA = PGA

        //push
        if (returnLtdtForEachPga) {
            pgasLtdt.push({
                PGA,
                ltdt: ltdtTemp,
            })
        }
        ltdtRes.push(dtRes)

    })
    // console.log('pgasLtdt', pgasLtdt)
    // console.log('ltdtRes', ltdtRes)

    //errsCalc, 各PGA之計算錯誤, 未出錯者為空字串
    let errsCalc = map(ltdtRes, 'err')

    //calcLiquefactionExtractErr, 合併各PGA下各液化方法的err
    ltdtRes = calcLiquefactionExtractErr(ltdtRes, { mergeTo: 'last', returnLastone: false })

    //還原各PGA之計算錯誤, 其不屬任何一層, 不採用上列加註最下層深度並併入最後1個PGA之結果
    each(ltdtRes, (dtRes, k) => {
        dtRes.err = errsCalc[k]
    })

    //取最後1個, 無任何PGA可計算(pgaMax小於pgaSlice)時為空物件, 其後各欄位皆為空字串
    let res = cloneDeep(get(ltdtRes, size(ltdtRes) - 1, {}))

    //save err
    res.err = mergeErrsCalc(errsCalc)

    //searchLimit
    let searchLimit = (ksState, stateTar) => {
        each(ksState, (k) => {
            each(ltdtRes, (dtRes) => {
                if (dtRes[k] === stateTar) {

                    //kpga, kmsg
                    let kpga = k.replace('-state', '-failurePGA')
                    let kmsg = k.replace('-state', '-msg')

                    //save
                    res[k] = stateTar
                    res[kpga] = dtRes.PGA
                    res[kmsg] = dtRes[kmsg]

                    return false //跳出
                }
            })
        })
    }

    //searchLimit
    if (useFS) {

        //ksFSState
        let ksFSState = pickCols(ltdtRes, '-FS-state')
        searchLimit(ksFSState, '已液化')

    }
    if (usePL) {

        //ksPLState
        let ksPLState = pickCols(ltdtRes, '-PL-state')
        searchLimit(ksPLState, '具液化潛勢')

    }
    if (useStl) {

        each(stlLims, (stlLim) => {

            //ksStlTSState
            let ksStlTSState = pickCols(ltdtRes, `-stlTS${stlLim}-state`)
            searchLimit(ksStlTSState, '具沉陷危害')

            //ksStlIYstate
            let ksStlIYstate = pickCols(ltdtRes, `-stlIY${stlLim}-state`)
            searchLimit(ksStlIYstate, '具沉陷危害')

        })

    }
    if (useH1PL) {

        //ksH1PLState
        let ksH1PLState = pickCols(ltdtRes, '-H1PL-state')
        searchLimit(ksH1PLState, '具液化潛勢')

    }

    //ts
    let ts = []
    if (useFS) {
        ts.push('-FS')
    }
    if (usePL) {
        ts.push('-PL')
    }
    if (useStl) {
        each(stlLims, (stlLim) => {
            ts.push(`-stlTS${stlLim}`)
            ts.push(`-stlIY${stlLim}`)
        })
    }
    if (useH1PL) {
        ts.push('-H1PL')
    }

    //afts
    let afts = [
        '-state',
        '-failurePGA',
        '-msg',
    ]

    //ks
    let ks = [
        // 'keyProjHole',
        // 'projectNumber',
        // 'holeId',
        ...keysPick,
        'inputPGA',
    ]

    //add ks
    each(methods, (m) => {
        each(ts, (t) => {
            each(afts, (aft) => {
                let k = `${m}${t}${aft}`
                ks.push(k)
            })
        })
        ks.push(`${m}-err`) //儲存各液化方法的(各層累計提取)err, 代表各液化方法於全部分層所出現的錯誤
    })
    ks.push('err') //計算過程之錯誤, 為空字串即計算未出錯

    //重排欄位 ltdtRes
    ltdtRes = map(ltdtRes, (v, k) => {

        //dtmapping
        let dt = dtmapping(v, ks)

        return dt
    })

    //modify ks, ltdtResp內為彙整各pga條件下結果, 故不需要inputPGA
    pull(ks, 'inputPGA')

    //重排欄位 ltdtResp
    let ltdtResp = [res]
    ltdtResp = map(ltdtResp, (v, k) => {

        //dtmapping
        let dt = dtmapping(v, ks)

        return dt
    })

    //r
    let r = {
        ltdt,
        ltdtRes,
        ltdtResp,
    }
    if (returnLtdtForEachPga) {
        r.pgasLtdt = pgasLtdt
    }

    return r
}


export default calcLiquefactionSptForCriticalPga
