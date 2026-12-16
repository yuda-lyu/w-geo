// 獨立預言機: 由輸出列之各方法 FS 欄與深度欄, 另行推算 -PL、-H1PL(不 import src, 不呼叫被測函數)
//
// 規格(sgud/rule/rulebook.md R-LIQ-OWNER-01, 原設計之 PL): 某方法之 FS 非數字(無法計算, 輸出為'')之土層, 不入累積(跳過),
//   其下各層照累計, 不輸出''、不追加 err 訊息.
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

//-PL 欄之預期值(陣列, 數字)
export const refPlCol = (rows, m) => {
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
        out.push(sum)
    }
    return out
}

//-H1PL 欄之預期值(陣列); H1 取自輸出之 `${m}-H1` 欄
export const refH1PlCol = (rows, m) => {
    let pl = refPlCol(rows, m)
    return rows.map((r, i) => {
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
