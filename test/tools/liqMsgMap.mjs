//液化分析對拍用之訊息對應(V19/V20, 排程第1070項b輪批2b): 非液化函數之錯誤訊息改為固定句型且不帶輸入值, 其文字傳遞進液化之輸出(state、err、console)隨之改變
//舊版(批2b以前)輸出之文字經 mapE4 轉為新句型後, 才與新版逐字比對; 數值與其餘文字不變
//對應只涵蓋下列訊息(皆為輸入值有關之非液化函數訊息; 每條對應之來源與新句型見src內各函數之throw/err站點):
//  checkDepthStartEnd之接續檢核  「第A樣本結束深度depthEnd[x]不等於第B個樣本起始深度depthStart[y]」(A、B為1起算) -> 「invalid rows[B-1].depthStart: must be equal to rows[A-1].depthEnd」
//  checkDepthStartEnd之重疊檢核  「第A樣本結束深度depthEnd[x]大於第B個樣本起始深度depthStart[y]」 -> 「invalid rows[B-1].depthStart: must be >= rows[A-1].depthEnd」
//  checkDepthStartEnd之起訖檢核  「第K個樣本起始深度depthStart[x]大於結束深度depthEnd[y]」 -> 「invalid rows[K].depthStart: must be <= rows[K].depthEnd」
//  checkDepthStartEnd之數字檢核  「第K樣本起始深度depthStart[x]非有效數字」(結束深度同) -> 「invalid rows[K].depthStart: must be a valid number」
//  checkVerticalStress之範圍檢核 「<名>[x](<單位>) < min[y](<單位>) in depth[z](m)」 -> 「invalid <名>: must be >= the minimum vertical stress at the depth」, 「> max」同理 -> 「must be <= the maximum vertical stress at the depth」
//  relaPorous之單位重檢核        「乾單位重[x]<=水單位重[y]」 -> 「乾單位重<=水單位重」, 「飽和單位重[x]<=水單位重[y]」 -> 「飽和單位重<=水單位重」


let mapE4 = (s) => {
    if (typeof s !== 'string') {
        return s
    }
    return s
        .replace(/第 (\d+) 樣本結束深度(\w+)\[[^\]]*\]不等於第 (\d+) 個樣本起始深度(\w+)\[[^\]]*\]/g, (m, a, ke, b, ks) => `invalid rows[${Number(b) - 1}].${ks}: must be equal to rows[${Number(a) - 1}].${ke}`)
        .replace(/第 (\d+) 樣本結束深度(\w+)\[[^\]]*\]大於第 (\d+) 個樣本起始深度(\w+)\[[^\]]*\]/g, (m, a, ke, b, ks) => `invalid rows[${Number(b) - 1}].${ks}: must be >= rows[${Number(a) - 1}].${ke}`)
        .replace(/第 (\d+) 個樣本起始深度(\w+)\[[^\]]*\]大於結束深度(\w+)\[[^\]]*\]/g, (m, k, ks, ke) => `invalid rows[${k}].${ks}: must be <= rows[${k}].${ke}`)
        .replace(/第 (\d+) 樣本(起始|結束)深度(\w+)\[[^\]]*\]非有效數字/g, (m, k, se, key) => `invalid rows[${k}].${key}: must be a valid number`)
        .replace(/(\w+)\[[^\]]*\]\((kPa|MPa)\) < min\[[^\]]*\]\(\2\) in depth\[[^\]]*\]\(m\)/g, (m, nm) => `invalid ${nm}: must be >= the minimum vertical stress at the depth`)
        .replace(/(\w+)\[[^\]]*\]\((kPa|MPa)\) > max\[[^\]]*\]\(\2\) in depth\[[^\]]*\]\(m\)/g, (m, nm) => `invalid ${nm}: must be <= the maximum vertical stress at the depth`)
        .replace(/(乾單位重|飽和單位重)\[[^\]]*\]<=水單位重\[[^\]]*\]/g, (m, nm) => `${nm}<=水單位重`)
}


//rmE5(V20, 排程第1070項b輪批3): calcLiquefaction指定不存在之方法時, 拋錯(func is not a function)前不再以console.log回顯分析種類、方法名與方法清單; 舊版輸出之console去掉該列(一次呼叫一列, liqSer之格式為log:'kind' '<種類>' 'method' ...)後才與新版比對, 拋錯本身不變
let rmE5 = (s) => {
    if (typeof s !== 'string') {
        return s
    }
    return s.split('\n').filter((l) => !/^log:'kind' '(SPT|CPT|VS)' 'method' /.test(l)).join('\n')
}


export { mapE4, rmE5 }
export default { mapE4, rmE5 }
