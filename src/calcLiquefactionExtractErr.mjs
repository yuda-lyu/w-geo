import size from 'lodash-es/size.js'
import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import keys from 'lodash-es/keys.js'
import filter from 'lodash-es/filter.js'
import uniq from 'lodash-es/uniq.js'
import join from 'lodash-es/join.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import trim from 'lodash-es/trim.js'
import isestr from 'wsemi/src/isestr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import sep from 'wsemi/src/sep.mjs'
import dig from 'wsemi/src/dig.mjs'
import strleft from 'wsemi/src/strleft.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


//rxDepthTag, mergeErrs所加註之深度標示, 即'depth[起始-結束]: '; 各法之訊息亦有以'depth['起首者(如'depth[-1]<0'), 故須比對整個標示
let rxDepthTag = /^depth\[[^[\]]*-[^[\]]*\]: /


//calcLiquefactionExtractErr, 合併各列之錯誤欄位(首列之鍵含'-err'者與'err')並加註該列深度, 存於最下列(opt.mergeTo為'last', 預設)或最上列('first'); 欄位值非有效字串者不採計
//已以深度標示'depth[起始-結束]: '起首者視為已彙總之結果(如calcLiquefactionSpt之dtRes), 原樣合併而不重複加註, 供calcLiquefactionSptForCriticalPga合併各PGA之結果
function calcLiquefactionExtractErr(ltdt, opt = {}) {

    //keyDepthStart, 計算核心複雜不提供更換鍵名
    // let keyDepthStart = get(opt, 'keyDepthStart')
    // if (!isestr(keyDepthStart)) {
    //     keyDepthStart = 'depthStart'
    // }
    let keyDepthStart = 'depthStart'

    //keyDepthEnd, 計算核心複雜不提供更換鍵名
    // let keyDepthEnd = get(opt, 'keyDepthEnd')
    // if (!isestr(keyDepthEnd)) {
    //     keyDepthEnd = 'depthEnd'
    // }
    let keyDepthEnd = 'depthEnd'

    // //preTag
    // let preTag = get(opt, 'preTag', null)
    // if (preTag === null) {
    //     preTag = 'depth'
    // }

    //ro
    let ro = getOptReader('w-geo calcLiquefactionExtractErr', opt)

    //mergeTo
    let mergeTo = ro('mergeTo', 'last', isestr)

    //returnLastone
    let returnLastone = ro('returnLastone', true, isbol)

    //check
    if (size(ltdt) === 0) {
        return ltdt
    }

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //ub, 最下列的指標
    let ub = size(ltdt) - 1

    //mergeErrs, 各列可為已彙總之結果, 故凡已有深度標示者皆不重複加註
    mergeErrs(ltdt, keyDepthStart, keyDepthEnd, (msg) => rxDepthTag.test(msg), (k, cers) => {

        //save
        if (mergeTo === 'last') {
            ltdt[ub][k] = cers
        }
        else { //first
            ltdt[0][k] = cers
        }

    })

    if (returnLastone) {
        let r = get(ltdt, ub) //取得最下列
        return r
    }
    return ltdt
}


//getDepthTag, 取該列之深度標示, 樣式須與rxDepthTag一致
function getDepthTag(dt, keyDepthStart, keyDepthEnd) {

    //ds, de
    let ds = get(dt, keyDepthStart, '')
    let de = get(dt, keyDepthEnd, '')

    //ds
    if (isenum(ds)) {
        ds = Number(ds)
        ds = dig(ds, 3)
    }

    //de
    if (isenum(de)) {
        de = Number(de)
        de = dig(de, 3)
    }

    return `depth[${ds}-${de}]: `
}


//cutErrs, 逾1000字者截斷並加上'...', json可輸出全文字但xlsx不行, 故得限制最大長度
function cutErrs(msg) {
    return size(msg) > 1000 ? strleft(msg, 1000) + '...' : msg
}


//joinErrLayers, 內部用: 各列之err加註該列深度後以'; '合併, 逾1000字截斷, 無任何文字則為空字串; 以本列之深度標示起首者不重複加註
//各列之err去頭尾空白後整段保留, 不如mergeErrs以'; '切開後去重: 1層之err可含多則以'; '分隔之提示, 切開去重會使兩層相同之提示只留第1層者
function joinErrLayers(ltdt) {
    let ers = []
    each(ltdt, (dt) => {
        if (!isestr(dt.err)) {
            return true //跳出換下一個
        }
        let tag = getDepthTag(dt, 'depthStart', 'depthEnd')
        ers.push(trim(dt.err.startsWith(tag) ? dt.err : `${tag}${dt.err}`))
    })
    return cutErrs(join(ers, '; '))
}


//mergeErrs, 提取rows各列之錯誤欄位(首列之鍵含'-err'者與'err'), 加註深度後合併, 逐鍵交save(k, cers)儲存; 只讀rows不修改, save所寫之鍵不再被讀取
//isTagged(msg, tag), 判定訊息是否已加註深度, tag為該列之深度標示; 已加註者原樣合併
function mergeErrs(ltdt, keyDepthStart, keyDepthEnd, isTagged, save) {

    //ks
    let row0 = get(ltdt, 0)
    let ks = keys(row0)
    ks = filter(ks, (k) => {
        return k.indexOf('-err') >= 0 //提取各液化方法儲存錯誤欄位
    })
    ks = [...ks, 'err']

    //merge
    each(ks, (k) => {

        //ers
        let ers = []
        each(ltdt, (dt) => {

            //check
            if (!isestr(dt[k])) {
                return true //跳出換下一個
            }

            // if (isestr(preTag)) {
            //     if (preTag === 'depth') {
            //         ers.push(`深度[${dt.depthStart}-${dt.depthEnd}]: ${dt[k]}`)
            //     }
            //     else {
            //         ers.push(`${preTag}: ${dt[k]}`)
            //     }
            // }
            // else if (isfun(preTag)) {
            //     let t = preTag(dt)
            //     if (isestr(t)) {
            //         ers.push(`${t}: ${dt[k]}`)
            //     }
            // }
            // else {
            //     ers.push(dt[k])
            // }

            //tag
            let tag = getDepthTag(dt, keyDepthStart, keyDepthEnd)

            //push
            ers.push(isTagged(dt[k], tag) ? dt[k] : `${tag}${dt[k]}`)

        })

        //check
        if (size(ers) > 0) {

            //cers
            let cers = join(ers, '; ')
            cers = sep(cers, '; ') //假設各row會有重複err得剔除
            cers = uniq(cers)
            cers = join(cers, '; ')
            // cers = replace(cers, ', ', '; ') //多錯誤是用英文逗號分隔故一律取代為分號, 已於前處理取代
            // cers = replace(cers, ',', ';') //若非預期出現英文逗號則一律取代為分號, 已於前處理取代

            //save
            save(k, cutErrs(cers))

        }

    })

}


//calcLiquefactionExtractErrLastone, 內部用: 結果與calcLiquefactionExtractErr(ltdt, { returnLastone: true })相同(mergeTo為'last'), 但只複製回傳之最下列而非整個ltdt(Gitea #232)
//唯一不同處: 本函數之各列恆為分層而非已彙總之結果, 故只有以本層之深度標示起首者不重複加註; 輸入列之err以他層之深度標示起首者仍加註本層深度, 使提示不被歸於錯誤之層
//等價依據: mergeErrs只讀各列, 寫入之鍵不再被讀取, 故自原ltdt讀取與自其複製讀取所得相同; 回傳物件為最下列之cloneDeep並寫入合併結果, 與整體複製後取最下列相同
function calcLiquefactionExtractErrLastone(ltdt) {

    //check
    if (size(ltdt) === 0) {
        return ltdt
    }

    //ub, 最下列的指標
    let ub = size(ltdt) - 1

    //rowLast
    let rowLast = cloneDeep(get(ltdt, ub))

    //mergeErrs, 計算核心複雜不提供更換鍵名
    mergeErrs(ltdt, 'depthStart', 'depthEnd', (msg, tag) => msg.startsWith(tag), (k, cers) => {
        rowLast[k] = cers
    })

    return rowLast
}


export { calcLiquefactionExtractErrLastone, joinErrLayers } //內部用(calcLiquefactionSpt.mjs), 不由WGeo.mjs匯出


export default calcLiquefactionExtractErr

