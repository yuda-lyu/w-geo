//凍結測試(unit-liquefactionFrozen)之例外E6(垂直應力之錯誤列, 排程第1094項, 規則見sgud/rule/rulebook.md R-LIQ-INTEG-01規則1)之結構核對
//背景: 某層缺乾單位重rd或飽和單位重rsat而無法計算垂直應力時, 1.2.49之該層應力為空字串(其下各層以缺該層重量之累計值照算), 現該層與其下各層之sv、svpUsual、svpDesign皆為空字串且err記錄原因與首個無法計算之層, 液化各方法因缺應力而安全係數為空字串(不使用應力之非液化判定仍得10)
//期望不由現行程式導出: 以凍結值(1.2.49)為基準, 逐案核對「只有下列差異, 且差異符合規則」
//  ① 輸入(args)與列數相同
//  ② kBroken(首個因缺rd或rsat而無法計算之層, 由呼叫端依案列明)之上各層, 與凍結值逐鍵相同
//  ③ kBroken與其下各層: 只有下列鍵可與凍結值不同: sv、svp、svpUsual、svpDesign、err、各方法之輸出欄('<方法>-<欄>', 方法名以spt、cpt、vs起首); 且新值之sv、svpUsual、svpDesign為空字串; 各方法之FS為空字串或與凍結值相同(相同者為不使用應力之非液化判定, 如FS為10或3)
//  ④ kBroken層之err記錄缺值之原因(第N樣本乾單位重或飽和單位重非數值); 其下各層之err含「invalid rows[k]: must be preceded only by layers with calculable vertical stress, but rows[kBroken] is not」
//  ⑤ calcLiquefactionSpt之彙總列dtRes: 只有sv、svp、svpUsual、svpDesign與各方法之輸出欄可與凍結值不同(其值為各層之彙總, 隨其下各層之應力為空字串而變)
//  ⑥ 裁示8(ge1094c, PL、H1PL遇無法計算FS之土層): 各方法之 -PL、-H1PL 與各列 err 內之裁示8訊息, 以獨立預言機(liqRefPl.mjs, 依輸出列之FS欄推算)核對:
//     全部列(含kBroken之上)之 -PL、-H1PL 須等於預言機; kBroken之上之列, 預言機判為「該方法於該列尚無無法評估之層」者, -PL、-H1PL 與 err 須與凍結值逐字相同,
//     其餘者 err 須為「凍結值之err + 預言機之各方法訊息」; kBroken與其下之列, err 內各方法之裁示8訊息「有」與「無」須與預言機一致
//  輸入之列為同一物件(別名)者, 輸出之該列以#id再見, 結構核對略過該列(其物件之鍵已於首見處核對)
import { parseSer } from './liqSerParse.mjs'
import { refFirstBad, refPlCol, refH1PlCol, refPlMsg, refRowErr } from './liqRefPl.mjs'


let stressKeys = ['sv', 'svp', 'svpUsual', 'svpDesign']
let isMethodKey = (k) => /^(spt|cpt|vs)[A-Za-z0-9]*-/.test(k)
let same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
let isRef = (v) => v !== null && typeof v === 'object' && '$ref' in v
let isPlKey = (k) => isMethodKey(k) && /-(PL|H1PL)$/.test(k)

//methodsOf, 輸出列內有 -FS 欄之方法(依首見次序)
let methodsOf = (rows) => {
    let ms = []
    for (let r of rows) {
        for (let x of Object.keys(r)) {
            let m = /^(.+)-FS$/.exec(x)
            if (m !== null && isMethodKey(x) && !ms.includes(m[1])) {
                ms.push(m[1])
            }
        }
    }
    return ms
}


//rowsOf, 取輸出之列(陣列)與彙總列
let rowsOf = (fn, out) => {
    if (fn === 'spt') {
        return { rows: out.ltdt, sum: out.dtRes }
    }
    return { rows: out, sum: null }
}


//checkE6, 回傳違規清單(空陣列為符合)
let checkE6 = (fn, oldState, newState, kBroken) => {
    let vio = []
    let po = parseSer(oldState)
    let pn = parseSer(newState)

    //① args
    if (!same(po.args, pn.args)) {
        vio.push('args 與凍結值不同')
    }
    let o = rowsOf(fn, po.out)
    let n = rowsOf(fn, pn.out)
    if (!Array.isArray(o.rows) || !Array.isArray(n.rows) || o.rows.length !== n.rows.length) {
        vio.push(`列數不同 old=${o.rows && o.rows.length} new=${n.rows && n.rows.length}`)
        return vio
    }

    //⑥ 裁示8之預言機(輸出有別名列時預言機之列索引對不上, 不啟用, 此時裁示8之差異視為違規)
    let hasRef = n.rows.some((r) => isRef(r))
    let ms = hasRef ? [] : methodsOf(n.rows)
    let plCol = {}
    let h1Col = {}
    let bad = {}
    for (let m of ms) {
        plCol[m] = refPlCol(n.rows, m)
        h1Col[m] = refH1PlCol(n.rows, m)
        bad[m] = refFirstBad(n.rows, m)
    }

    //normR8, 將第k列(kBroken之上)之裁示8差異(受影響方法之 -PL、-H1PL 與 err)還原為凍結值後回傳, 還原前先核對其等於預言機之預期
    let normR8 = (ro, rn, k) => {
        let affected = ms.filter((m) => bad[m] >= 0 && bad[m] <= k)
        let o2 = {}
        for (let x of Object.keys(rn)) {
            let mm = /^(.+)-(?:PL|H1PL)$/.exec(x)
            if (mm !== null && isPlKey(x) && affected.includes(mm[1])) {
                o2[x] = x in ro ? ro[x] : rn[x]
                continue
            }
            if (x === 'err' && affected.length > 0) {
                let oldErr = typeof ro.err === 'string' ? ro.err : ''
                let expected = refRowErr(n.rows, k, ms, oldErr)
                if (rn.err !== expected) {
                    vio.push(`row ${k}(kBroken之上): err 與預言機不同: 實 ${JSON.stringify(rn.err)} 預言機 ${JSON.stringify(expected)}`)
                }
                if ('err' in ro) {
                    o2.err = ro.err
                }
                continue
            }
            o2[x] = rn[x]
        }
        return o2
    }

    //逐列
    let ownErrFirst = -1
    for (let k = 0; k < n.rows.length; k++) {
        let ro = o.rows[k]
        let rn = n.rows[k]
        if (isRef(ro) || isRef(rn)) {
            if (!same(ro, rn)) {
                vio.push(`row ${k}: 別名結構不同`)
            }
            continue
        }

        //⑥ 全部列: -PL、-H1PL 須等於預言機
        for (let m of ms) {
            for (let [kk, col] of [['PL', plCol], ['H1PL', h1Col]]) {
                let x = `${m}-${kk}`
                if (x in rn && !same(rn[x], col[m][k])) {
                    vio.push(`row ${k}: ${x} 與預言機不同: 實 ${JSON.stringify(rn[x])} 預言機 ${JSON.stringify(col[m][k])}`)
                }
            }
        }

        if (k < kBroken) {
            //② kBroken之上: 除裁示8之差異外逐鍵相同
            let rnNorm = normR8(ro, rn, k)
            if (!same(ro, rnNorm)) {
                let ks = [...new Set([...Object.keys(ro), ...Object.keys(rnNorm)])].filter((x) => !same(ro[x], rnNorm[x]))
                vio.push(`row ${k}(kBroken之上)與凍結值不同: ${ks.join(',')}`)
            }
            if (typeof rn.err === 'string' && /第 \d+ 樣本(乾|飽和)單位重/.test(rn.err)) {
                vio.push(`row ${k}(kBroken之上)出現缺rd/rsat之err: ${rn.err}`)
            }
            continue
        }

        //③ kBroken與其下: 只有允許之鍵可不同
        let ks = [...new Set([...Object.keys(ro), ...Object.keys(rn)])].filter((x) => !same(ro[x], rn[x]))
        for (let x of ks) {
            if (!(stressKeys.includes(x) || x === 'err' || isMethodKey(x))) {
                vio.push(`row ${k}: 不允許之鍵不同 ${x}`)
            }
        }
        for (let x of ['sv', 'svpUsual', 'svpDesign']) {
            if (rn[x] !== '') {
                vio.push(`row ${k}: ${x} 應為空字串, 實為 ${JSON.stringify(rn[x])}`)
            }
        }
        for (let x of Object.keys(rn)) {
            //安全係數: 空字串, 或與凍結值相同(不使用應力之非液化判定, 如FS為10或3); 不得變成另一個數值
            if (/-FS$/.test(x) && isMethodKey(x) && !(rn[x] === '' || same(rn[x], ro[x]))) {
                vio.push(`row ${k}: ${x} 應為空字串或與凍結值相同(${JSON.stringify(ro[x])}), 實為 ${JSON.stringify(rn[x])}`)
            }
        }

        //④ err
        let err = typeof rn.err === 'string' ? rn.err : ''
        if (k > kBroken && err.indexOf(`invalid rows[${k}]: must be preceded only by layers with calculable vertical stress, but rows[${kBroken}] is not`) < 0) {
            vio.push(`row ${k}: err 缺向下傳遞訊息: ${err}`)
        }
        //⑥ 各方法之裁示8訊息, 「有」與「無」須與預言機一致(該方法第一個無法評估之層索引 <= k 者才有)
        for (let m of ms) {
            let has = err.indexOf(refPlMsg(m)) >= 0
            let want = bad[m] >= 0 && bad[m] <= k
            if (has !== want) {
                vio.push(`row ${k}: err ${want ? '缺' : '不應有'} ${m} 之裁示8訊息`)
            }
        }
        if (/第 \d+ 樣本(乾|飽和)單位重/.test(err) && ownErrFirst < 0) {
            ownErrFirst = k
        }
    }
    if (ownErrFirst !== kBroken) {
        vio.push(`首個缺rd/rsat之層 實為 ${ownErrFirst}, 期望 ${kBroken}`)
    }

    //⑤ 彙總列
    if (n.sum !== null) {
        let ks = [...new Set([...Object.keys(o.sum), ...Object.keys(n.sum)])].filter((x) => !same(o.sum[x], n.sum[x]))
        for (let x of ks) {
            if (!(stressKeys.includes(x) || isMethodKey(x))) {
                vio.push(`dtRes: 不允許之鍵不同 ${x}`)
            }
        }
        //⑥ 彙總列之 -PL、-H1PL 為最下列之值(取自預言機)
        for (let m of ms) {
            for (let [kk, col] of [['PL', plCol], ['H1PL', h1Col]]) {
                let x = `${m}-${kk}`
                if (x in n.sum && !same(n.sum[x], col[m][col[m].length - 1])) {
                    vio.push(`dtRes: ${x} 與預言機不同: 實 ${JSON.stringify(n.sum[x])} 預言機 ${JSON.stringify(col[m][col[m].length - 1])}`)
                }
            }
        }
    }
    return vio
}


export { checkE6 }
export default { checkE6 }
