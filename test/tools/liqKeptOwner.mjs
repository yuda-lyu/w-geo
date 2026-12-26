//凍結比對用: 使用者已核准之兩項改動(帳本R-LIQ-OWNER-01〈已裁示之例外〉之「各層提示之彙總」「臨界PGA之上限」)與1.2.49之不同, 比對前還原或由凍結值導出; 皆不涉及數值計算, 其餘仍逐字比對
//  (1) calcLiquefactionSpt之dtRes新增errLayers: takeErrLayers自現行輸出移除
//  (2) 臨界PGA之'<方法>-err'不再重複加註深度: stripDupErr由凍結值去除緊接實際深度標示之最末層標示後再去重
//  (3) 臨界PGA之計算上限: 上限為間隔之整數倍而相除之浮點值略小於整數者(如0.6/0.1)現多計算上限一次; withoutLastPga以略小之上限執行(次數同1.2.49), 再把輸出與輸入內之該值換回


let rxDup = /^depth\[[^[\]]*\]: (?=depth\[[^[\]]*-[^[\]]*\]: )/


//stripDupErr, 由凍結之提示s導出現行期望; s逾1000字而截斷者末段不完整, 只能導出其前綴, 故以現行值act是否以該前綴起首且其後另有內容(截斷處之後原本即有內容, 去除標示後須補回)、長度合於截斷規則判定: 是則回傳act(視為相符), 否則回傳前綴(比對即不符)
let stripDupErr = (s, act) => {
    if (typeof s !== 'string' || !rxDup.test(s)) {
        return s
    }
    let ps = s.split('; ')
    let cut = s.length === 1003 && s.endsWith('...')
    if (cut) {
        ps.pop()
    }
    let t = [...new Set(ps.map((p) => p.replace(rxDup, '')))].join('; ')
    if (!cut) {
        return t
    }
    let ok = typeof act === 'string' && act.startsWith(t) && act.length > t.length && (act.length <= 1000 || (act.length === 1003 && act.endsWith('...')))
    return ok ? act : `${t}(其後應有內容)`
}


//stripDupState, 凍結之序列化文字(liqSer之ser)內之'<方法>-err'逐一導出, act為現行輸出之序列化文字(依出現次序對應), tally.dup累計筆數
let stripDupState = (state, act, tally) => {
    let rx = /(-err":S)("(?:[^"\\]|\\.)*")/g
    let acts = [...act.matchAll(rx)].map((m) => JSON.parse(m[2]))
    let i = -1
    return state.replace(rx, (m, a, b) => {
        i += 1
        let s = JSON.parse(b)
        let t = stripDupErr(s, acts[i])
        if (t === s) {
            return m
        }
        tally.dup += 1
        return a + JSON.stringify(t)
    })
}


//takeErrLayers, 取出並移除dtRes.errLayers
let takeErrLayers = (dtRes) => {
    let v = dtRes.errLayers
    delete dtRes.errLayers
    return v
}


//isShortPga, 是否屬(3)
let isShortPga = (pgaMax, pgaSlice) => Math.floor(pgaMax / pgaSlice * (1 + 1e-9)) > Math.floor(pgaMax / pgaSlice)


//withoutLastPga, 以略小之上限執行f(args), 再把args與輸出內之該上限值換回
let withoutLastPga = (f, args) => {
    let pgaMax = args[2].pgaMax
    let less = Number(pgaMax) * (1 - 1e-6)
    args[2].pgaMax = less
    let out
    try {
        out = f(args)
    }
    finally {
        args[2].pgaMax = pgaMax
    }
    let seen = new Set()
    let walk = (o) => {
        if (o === null || typeof o !== 'object' || seen.has(o)) {
            return
        }
        seen.add(o)
        for (let k of Object.keys(o)) {
            if (o[k] === less) {
                o[k] = Number(pgaMax)
            }
            else {
                walk(o[k])
            }
        }
    }
    walk(out)
    return out
}


export { stripDupErr, stripDupState, takeErrLayers, isShortPga, withoutLastPga }
export default { stripDupErr, stripDupState, takeErrLayers, isShortPga, withoutLastPga }
