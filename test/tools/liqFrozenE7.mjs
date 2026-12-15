//凍結測試(unit-liquefactionFrozen)之例外E7(PL、H1PL遇無法計算FS之土層, ge1094c裁示8)之結構核對: calcLiquefactionSptForCriticalPga
//背景: 某方法於中點深度20m內有FS非數字之土層時, 該方法自該層起 -PL、-H1PL 輸出'';
//  calcLiquefactionSptForCriticalPga 讀最下列之 -H1PL, 不在['A','B1','B2','B3','C']者記state'錯誤'(1.2.49之該方法忽略無法計算之層, H1PL仍得A、B1…等值), 此為裁示8之下游影響
//期望不由現行程式導出: 以凍結值(1.2.49)為基準, 逐案核對「只有下列差異, 且差異符合規則」
//  ① args 與 out.ltdt 同凍結值; ltdtRes、ltdtResp 之列數相同
//  ② 各PGA之結果(ltdtRes[i]): 只有 '<方法>-H1PL-state、-failurePGA、-msg' 三欄可與凍結值不同; 其餘各欄逐位相同
//  ③ 該三欄是否改為「錯誤三欄」, 由獨立預言機(liqRefPl.mjs)依「同一輸入、同一PGA逐層之各方法FS欄」判定(returnLtdtForEachPga之輔助呼叫取得該PGA之各層列):
//     預言機判該方法最下列 -H1PL 為''者, 其三欄須為(state'錯誤', failurePGA為pgaMax, msg為固定句型); 其餘者三欄須同凍結值
//  ④ 彙總(ltdtResp[0]): 該方法於全部PGA皆為''者, 三欄須為錯誤三欄; 於全部PGA皆非''者, 同凍結值; 部分PGA為''者不在本核對涵蓋(回報違規, 須另行人工核對)
//  ⑤ 至少有一欄與凍結值不同(例外確實生效, 非虛設)
import calcLiquefactionSptForCriticalPga from '../../src/calcLiquefactionSptForCriticalPga.mjs'
import { parseSer } from './liqSerParse.mjs'
import { refH1PlCol } from './liqRefPl.mjs'
import * as G from './liqGen.mjs'


let same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
let reTriple = /^(.+)-H1PL-(state|failurePGA|msg)$/


//errTriple, 最下列 -H1PL 為''時之三欄(固定句型, 不內插輸入值之外之任何資料)
let errTriple = (m, pgaMax) => ({
    state: '錯誤',
    failurePGA: pgaMax,
    msg: `欄位(${m}-H1PL)的顯著液化破壞之可能性值()非['A','B1','B2','B3','C']`,
})


//checkE7Critical, 回傳違規清單(空陣列為符合)
let checkE7Critical = (seed, oldState, newState) => {
    let vio = []
    let po = parseSer(oldState)
    let pn = parseSer(newState)

    //① args、ltdt
    if (!same(po.args, pn.args)) {
        vio.push('args 與凍結值不同')
    }
    if (!same(po.out.ltdt, pn.out.ltdt)) {
        vio.push('out.ltdt 與凍結值不同')
    }
    let ro = po.out.ltdtRes
    let rn = pn.out.ltdtRes
    if (!Array.isArray(ro) || !Array.isArray(rn) || ro.length !== rn.length) {
        vio.push(`ltdtRes 列數不同 old=${ro && ro.length} new=${rn && rn.length}`)
        return vio
    }

    //輔助呼叫: 取得各PGA之各層列(新輸入, 與被核對之呼叫無關)
    let g = G.genCriticalPga(seed)
    let pgaMax = Number(g.args[2].pgaMax) > 0 ? Number(g.args[2].pgaMax) : 2
    let out2 = calcLiquefactionSptForCriticalPga(g.args[0], g.args[1], { ...g.args[2], returnLtdtForEachPga: true })
    let slices = out2.pgasLtdt
    if (!Array.isArray(slices) || slices.length !== rn.length) {
        vio.push(`輔助呼叫之各PGA層列數 ${slices && slices.length} 與 ltdtRes 列數 ${rn.length} 不同`)
        return vio
    }

    //各方法, 各PGA之最下列 -H1PL 是否為''(預言機)
    let lastH1PlBlank = (i, m) => {
        let col = refH1PlCol(slices[i].ltdt, m)
        return col[col.length - 1] === ''
    }

    //② ③ 逐PGA
    let nDiff = 0
    let blankCount = {}
    for (let i = 0; i < rn.length; i++) {
        if (!same(Object.keys(ro[i]), Object.keys(rn[i]))) {
            vio.push(`ltdtRes[${i}] 之鍵次序與凍結值不同`)
        }
        let keys = [...new Set([...Object.keys(ro[i]), ...Object.keys(rn[i])])]
        for (let x of keys) {
            let mm = reTriple.exec(x)
            let want = ro[i][x]
            if (mm !== null) {
                let m = mm[1]
                let blank = lastH1PlBlank(i, m)
                if (mm[2] === 'state') {
                    blankCount[m] = (blankCount[m] || 0) + (blank ? 1 : 0) //每PGA每方法只計一次(三欄同計一次)
                }
                if (blank) {
                    want = errTriple(m, pgaMax)[mm[2]]
                }
            }
            if (!same(want, rn[i][x])) {
                vio.push(`ltdtRes[${i}].${x}: 預期 ${JSON.stringify(want)} 實 ${JSON.stringify(rn[i][x])}`)
            }
            if (!same(ro[i][x], rn[i][x])) {
                nDiff++
            }
        }
    }

    //④ ltdtResp[0]
    let ps = po.out.ltdtResp[0]
    let ns = pn.out.ltdtResp[0]
    if (!same(Object.keys(ps), Object.keys(ns))) {
        vio.push('ltdtResp[0] 之鍵次序與凍結值不同')
    }
    for (let x of [...new Set([...Object.keys(ps), ...Object.keys(ns)])]) {
        let mm = reTriple.exec(x)
        let want = ps[x]
        if (mm !== null) {
            let m = mm[1]
            let c = blankCount[m] || 0
            if (c > 0 && c < rn.length) {
                vio.push(`${m} 僅於部分PGA(${c}/${rn.length})之 -H1PL 為'', ltdtResp 不在本核對涵蓋`)
                continue
            }
            if (c === rn.length) {
                want = errTriple(m, pgaMax)[mm[2]]
            }
        }
        if (!same(want, ns[x])) {
            vio.push(`ltdtResp[0].${x}: 預期 ${JSON.stringify(want)} 實 ${JSON.stringify(ns[x])}`)
        }
        if (!same(ps[x], ns[x])) {
            nDiff++
        }
    }

    //⑤
    if (nDiff === 0) {
        vio.push('與凍結值無任何差異: E7之例外未生效, 請自e7表移除')
    }
    return vio
}


export { checkE7Critical }
export default { checkE7Critical }
