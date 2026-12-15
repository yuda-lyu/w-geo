//liqSer.mjs 之 ser 輸出之剖析器(凍結測試之例外E6、E7以結構比對凍結值與現行輸出; 排程第1094項)
//ser之語法: u(undefined) n(null) T F fn 'N<數字>' 'S<JSON字串>' '#<id>'(再見之物件) '@<id><原型名>{"鍵":值,...}' '@<id><原型名>[值,...]+"額外鍵":值'
//parseSer(s) 回傳一般之JS值: undefined、null、布林、數字、字串、陣列、物件; 再見之物件以 { $ref: id } 表示; 'hole' 以 { $hole: true } 表示; 函數以 { $fn: true } 表示
//只供測試比對用, 不處理bigint與symbol之輸出(ser對其輸出非本檔涵蓋之格式時拋錯)


function parseSer(s) {
    let i = 0

    let fail = (msg) => {
        throw new Error(`parseSer: ${msg} at ${i}: ${s.slice(Math.max(0, i - 40), i + 40)}`)
    }

    //JSON字串字面(自i起, s[i]為雙引號)
    let readJsonString = () => {
        let j = i + 1
        while (j < s.length) {
            let c = s[j]
            if (c === '\\') {
                j += 2
                continue
            }
            if (c === '"') {
                break
            }
            j++
        }
        if (s[j] !== '"') {
            fail('unterminated string')
        }
        let lit = s.slice(i, j + 1)
        i = j + 1
        return JSON.parse(lit)
    }

    let readValue = () => {
        let c = s[i]
        if (c === 'u') {
            i++
            return undefined
        }
        if (c === 'n') {
            i++
            return null
        }
        if (c === 'T') {
            i++
            return true
        }
        if (c === 'F') {
            i++
            return false
        }
        if (c === 'f' && s.startsWith('fn', i)) {
            i += 2
            return { $fn: true }
        }
        if (c === 'h' && s.startsWith('hole', i)) {
            i += 4
            return { $hole: true }
        }
        if (c === 'N') {
            let j = i + 1
            while (j < s.length && ',]}'.indexOf(s[j]) < 0) {
                j++
            }
            let t = s.slice(i + 1, j)
            i = j
            if (t === '-0') {
                return -0
            }
            return Number(t)
        }
        if (c === 'S') {
            i++
            if (s[i] !== '"') {
                fail('S without string')
            }
            return readJsonString()
        }
        if (c === '#') {
            let j = i + 1
            while (j < s.length && s[j] >= '0' && s[j] <= '9') {
                j++
            }
            let id = Number(s.slice(i + 1, j))
            i = j
            return { $ref: id }
        }
        if (c === '@') {
            let j = i + 1
            while (j < s.length && s[j] >= '0' && s[j] <= '9') {
                j++
            }
            i = j
            //原型名: 至 { 或 [ 之前
            while (i < s.length && s[i] !== '{' && s[i] !== '[') {
                i++
            }
            if (s[i] === '{') {
                i++
                let o = {}
                while (s[i] !== '}') {
                    let k = readJsonString()
                    if (s[i] !== ':') {
                        fail('expect :')
                    }
                    i++
                    o[k] = readValue()
                    if (s[i] === ',') {
                        i++
                    }
                }
                i++
                return o
            }
            if (s[i] === '[') {
                i++
                let a = []
                while (s[i] !== ']') {
                    a.push(readValue())
                    if (s[i] === ',') {
                        i++
                    }
                }
                i++
                //額外鍵
                while (s[i] === '+') {
                    i++
                    let k = readJsonString()
                    if (s[i] !== ':') {
                        fail('expect : (extra)')
                    }
                    i++
                    a[k] = readValue()
                }
                return a
            }
            fail('object without { or [')
        }
        fail(`unknown token ${c}`)
    }

    let v = readValue()
    if (i !== s.length) {
        fail('trailing text')
    }
    return v
}


export { parseSer }
export default { parseSer }
