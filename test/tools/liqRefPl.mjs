// 獨立預言機: 由輸出列之各方法 FS 欄與深度欄, 另行推算 -PL、-H1PL 與其 err 訊息(不 import src, 不呼叫被測函數)
//
// 規格(ge1094c 裁示8): 某方法於中點深度 20m 內之土層若 FS 非數字(無法計算, 輸出為''),
//   則自該層起(含該層)該方法之 -PL、-H1PL 輸出'', 其上各層不變; 該層起各列 err 追加固定訊息(不內插任何值).
//   中點深度大於 20m 之土層本即視為非液化(F=0, 不入累積), 其 FS 非數字不影響.
// PL = Σ F·W·Δz, F = 1 − min(max(FS,0),1), W = 10 − 0.5·z(z 為中點深度); 只對 kind 'SPT' 輸出.
// H1PL: H1 <= 3 → PL>=5 為 C 否則 B3; H1 <= 5 → PL>=5 為 B2 否則 B1; 其餘為 A.

const toFin = (x) => {
    if (typeof x === 'number') {
        return Number.isFinite(x) ? x : NaN
    }
    if (typeof x === 'string' && x.trim() !== '') {
        let n = Number(x)
        return Number.isFinite(n) ? n : NaN
    }
    return NaN
}

//該方法之 FS 是否為數字(輸出欄只會是數字或'')
const isFsNum = (v) => typeof v === 'number' && !Number.isNaN(v)

//固定訊息(規格: 不內插值, 只含方法名)
export const refPlMsg = (m) => `invalid ${m}-FS: must be a number in every row within 20 m depth, otherwise ${m}-PL and ${m}-H1PL are empty from that row downward`

//第一個無法評估之層之索引, 無則 -1
export const refFirstBad = (rows, m) => {
    for (let i = 0; i < rows.length; i++) {
        let z = toFin(rows[i].depth)
        if (!isFsNum(rows[i][`${m}-FS`]) && !(Number.isFinite(z) && z > 20)) {
            return i
        }
    }
    return -1
}

//-PL 欄之預期值(陣列, 數字或'')
export const refPlCol = (rows, m) => {
    let bad = refFirstBad(rows, m)
    let out = []
    let sum = 0
    for (let i = 0; i < rows.length; i++) {
        let r = rows[i]
        let zs = toFin(r.depthStart)
        let ze = toFin(r.depthEnd)
        let z = toFin(r.depth)
        let fs = r[`${m}-FS`]
        if (Number.isFinite(zs) && Number.isFinite(ze) && Number.isFinite(z) && isFsNum(fs)) {
            let F = 1 - Math.min(Math.max(fs, 0), 1)
            sum += F * (10 - 0.5 * z) * (ze - zs)
        }
        out.push(bad >= 0 && i >= bad ? '' : sum)
    }
    return out
}

//-H1PL 欄之預期值(陣列); H1 取自輸出之 `${m}-H1` 欄(H1 不在裁示8範圍)
export const refH1PlCol = (rows, m) => {
    let pl = refPlCol(rows, m)
    return rows.map((r, i) => {
        if (pl[i] === '') {
            return ''
        }
        let H1 = toFin(r[`${m}-H1`])
        if (!Number.isFinite(H1)) {
            return '-'
        }
        if (H1 <= 3) {
            return pl[i] >= 5 ? 'C' : 'B3'
        }
        if (H1 <= 5) {
            return pl[i] >= 5 ? 'B2' : 'B1'
        }
        return 'A'
    })
}

//第 i 列之預期 err: 於原 err(errBase, 可為'')之後, 依方法順序追加各方法之固定訊息(該方法之第一個無法評估層索引 <= i 者)
export const refRowErr = (rows, i, ms, errBase = '') => {
    let err = errBase
    for (let m of ms) {
        let bad = refFirstBad(rows, m)
        if (bad >= 0 && bad <= i) {
            let msg = refPlMsg(m)
            if (err === '') {
                err = msg
            }
            else if (err.indexOf(msg) < 0) {
                err = `${err}, ${msg}`
            }
        }
    }
    return err
}
