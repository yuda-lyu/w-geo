import assert from 'assert'
import fs from 'fs'

//凍結比對用: 液化方法sptNJRA1996、sptNJRA2017更名為sptJRA1996、sptJRA2017(只改名稱, 公式與數值不變), 不認得之方法名改以固定句型指出; 凍結檔與標準答案檔皆不重產, 比對前於此換名
//  readRenamed(fp, n): 讀凍結檔, 舊方法名換為新名後解析, 並斷言換名之筆數恰為n(凍結檔被改動或已換名者即不符)
//  toOldNames(r): 把現行輸出之文字換回舊名與舊訊息, 供與凍結之序列化文字逐字比對, 並斷言現行輸出已無舊名


let readRenamed = (fp, n) => {
    let s = fs.readFileSync(fp, 'utf8')
    let ps = s.split('sptNJRA')
    assert.strictEqual(ps.length - 1, n, `${fp}之舊方法名筆數`)
    return JSON.parse(ps.join('sptJRA'))
}


let toOldText = (s) => {
    if (typeof s !== 'string') {
        return s
    }
    assert.ok(!s.includes('NJRA'), '現行輸出含舊方法名')
    return s
        .replace(/sptJRA(?=1996|2017)/g, 'sptNJRA')
        .replace(/invalid methods\[\d+\]: must be one of '\w+'(?:, '\w+')*/g, 'func is not a function')
}


let toOldNames = (r) => ({ ...r, state: toOldText(r.state), err: toOldText(r.err), logs: toOldText(r.logs) })


export { readRenamed, toOldNames }
export default { readRenamed, toOldNames }
