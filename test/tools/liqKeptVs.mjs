//凍結比對用: calcVerticalStress無法計算之層, 本版與1.2.49尚有兩項保留之不同(規則見sgud/rule/rulebook.md R-LIQ-INTEG-01), 比對前自現行輸出還原
//  (1) 該層之err保留原因訊息(1.2.49丟棄)
//  (2) calcVerticalStress輸出單位為MPa時, 該層之''維持''(1.2.49以''除以1000得0)
//只處理帶calcVerticalStress固定字樣訊息之層, 只移除該等字樣; 兩項皆不涉及數值計算, 其餘欄位與各層之sv、svpUsual、svpDesign仍逐字比對
//還原之筆數記於tally{err: 移除訊息之層數, zero: ''改為0之欄數}, 供呼叫端逐案釘住: MPa之''退化為0、或移除到他處之訊息時, 還原後仍與凍結值相同, 只有筆數看得出


let reVsErr = /(^|, )Error: 第 \d+ 樣本(起始深度\([^)]*\)|結束深度\([^)]*\)|乾單位重\(rd\)|飽和單位重\(rsat\))非數值: [^,]*/g


let restoreRow = (row, bMPa, tally) => {
    if (row === null || typeof row !== 'object' || typeof row.err !== 'string') {
        return
    }
    let rest = row.err.replace(reVsErr, '')
    if (rest === row.err) {
        return
    }
    tally.err += 1
    if (rest === '') {
        delete row.err
    }
    else {
        row.err = rest
    }
    if (bMPa) {
        for (let k of ['sv', 'svpUsual', 'svpDesign']) {
            if (row[k] === '') {
                row[k] = 0
                tally.zero += 1
            }
        }
    }
}


//restoreVsKept, fn為凍結案之函數名, args為其引數, out為其回傳值(原地還原後回傳), tally累計還原之筆數
let restoreVsKept = (fn, args, out, tally) => {
    if (fn === 'spt') {
        for (let row of out.ltdt) {
            restoreRow(row, false, tally)
        }
        restoreRow(out.dtRes, false, tally)
    }
    else if (fn === 'calcSpt' || fn === 'calcCpt') {
        for (let row of out) {
            restoreRow(row, false, tally)
        }
    }
    else if (fn === 'vstress') {
        let bMPa = args[1].unitSvSvp === 'MPa'
        for (let row of out) {
            restoreRow(row, bMPa, tally)
        }
    }
    return out
}


export { restoreVsKept }
export default { restoreVsKept }
