//scanThrowMsg, 掃描原始碼中「拋錯／記錄錯誤」之訊息站點(守門測試用, 見skill[role-coder-for-test] §11)
//
//範圍: 站點寫法為 throw new Error(<訊息>)、err.push(<訊息>)、errs.push(<訊息>)、kpErr[<鍵>] = <訊息>
//方法: 專案無直接相依之JS解析器(只直接相依wsemi), 故以詞法掃描: 逐字元切出註解、字串、樣板字串與正規式字面值,
//      站點之關鍵字只在「程式碼」處比對(註解與字串內者不算), 再以括號配對自原文取出各站點之引數, 抽出其中全部${...}內插式
//已知盲點(偏向多報而非漏報):
//  1. 訊息先存入變數再拋出者(如 let msg = `...`; throw new Error(msg))不被掃到, 站點以各檔數釘住, 新增此寫法須同步檢視
//  2. 正規式字面值以簡化規則判定(前一個非空白字元為 = ( , : [ ! & | ? { } ; 或在檔首時視為正規式起點), 極少見之寫法可能判錯
//  3. 以字串拼接(+)組成之訊息不抽內插式, 只回傳引數文字供人工檢視
//自測: 見 unit-messages.test.mjs 之盲點自測案


//lex, 回傳 { code, mask }: code為去註解後之原文(註解換成空白, 換行保留), mask為同長度之遮罩(字串、樣板字串、正規式之整段與註解皆換成空白)
function lex(src) {
    let n = src.length
    let code = ''
    let mask = ''
    let lastSig = ''
    let blank = (s) => s.replace(/[^\n]/g, ' ')
    let isRegexStart = () => lastSig === '' || '=(,:[!&|?{};'.includes(lastSig)
    let emit = (s, masked) => {
        code += s
        mask += masked ? blank(s) : s
    }
    let skipTpl = (i) => { //i為起首反引號, 回傳結尾反引號之索引(含${}巢狀)
        i++
        while (i < n && src[i] !== '`') {
            if (src[i] === '\\') {
                i += 2
                continue
            }
            if (src[i] === '$' && src[i + 1] === '{') {
                let dd = 0
                for (; i < n; i++) {
                    if (src[i] === '{') {
                        dd++
                    }
                    else if (src[i] === '}') {
                        dd--
                        if (dd === 0) {
                            break
                        }
                    }
                    else if (src[i] === '`') {
                        i = skipTpl(i)
                    }
                    else if (src[i] === '\'' || src[i] === '"') {
                        let q = src[i]
                        i++
                        while (i < n && src[i] !== q) {
                            if (src[i] === '\\') {
                                i++
                            }
                            i++
                        }
                    }
                }
                i++
                continue
            }
            i++
        }
        return i
    }
    let i = 0
    while (i < n) {
        let c = src[i]
        let d = src[i + 1]
        if (c === '/' && d === '/') {
            let j = i
            while (j < n && src[j] !== '\n') {
                j++
            }
            let s = src.slice(i, j)
            code += blank(s)
            mask += blank(s)
            i = j
            continue
        }
        if (c === '/' && d === '*') {
            let j = src.indexOf('*/', i + 2)
            j = j < 0 ? n : j + 2
            let s = src.slice(i, j)
            code += blank(s)
            mask += blank(s)
            i = j
            continue
        }
        if (c === '\'' || c === '"') {
            let j = i + 1
            while (j < n && src[j] !== c) {
                if (src[j] === '\\') {
                    j++
                }
                j++
            }
            emit(src.slice(i, j + 1), true)
            i = j + 1
            lastSig = c
            continue
        }
        if (c === '`') {
            let j = skipTpl(i)
            emit(src.slice(i, j + 1), true)
            i = j + 1
            lastSig = '`'
            continue
        }
        if (c === '/' && isRegexStart()) {
            let j = i + 1
            let inClass = false
            while (j < n && (src[j] !== '/' || inClass) && src[j] !== '\n') {
                if (src[j] === '\\') {
                    j++
                }
                else if (src[j] === '[') {
                    inClass = true
                }
                else if (src[j] === ']') {
                    inClass = false
                }
                j++
            }
            while (j < n && src[j] === '/') {
                j++
            }
            while (j < n && /[a-z]/.test(src[j])) { //旗標
                j++
            }
            emit(src.slice(i, j), true)
            i = j
            lastSig = '/'
            continue
        }
        emit(c, false)
        if (!/\s/.test(c)) {
            lastSig = c
        }
        i++
    }
    return { code, mask }
}


//matchEnd, 自開括號位置(含)於原文配對至對應之右括號, 回傳其索引; 略過字串與樣板字串
function matchEnd(s, i0) {
    let depth = 0
    let n = s.length
    for (let i = i0; i < n; i++) {
        let c = s[i]
        if (c === '\'' || c === '"') {
            i++
            while (i < n && s[i] !== c) {
                if (s[i] === '\\') {
                    i++
                }
                i++
            }
            continue
        }
        if (c === '`') {
            i++
            while (i < n && s[i] !== '`') {
                if (s[i] === '\\') {
                    i += 2
                    continue
                }
                if (s[i] === '$' && s[i + 1] === '{') {
                    let dd = 0
                    for (; i < n; i++) {
                        if (s[i] === '{') {
                            dd++
                        }
                        else if (s[i] === '}') {
                            dd--
                            if (dd === 0) {
                                break
                            }
                        }
                    }
                }
                i++
            }
            continue
        }
        if (c === '(') {
            depth++
        }
        else if (c === ')') {
            depth--
            if (depth === 0) {
                return i
            }
        }
    }
    return -1
}


//getExprs, 取出樣板字串內全部${...}之表達式原文(最外層)
function getExprs(arg) {
    let exprs = []
    let n = arg.length
    for (let i = 0; i < n; i++) {
        if (arg[i] === '$' && arg[i + 1] === '{') {
            let dd = 0
            let j = i + 1
            for (; j < n; j++) {
                if (arg[j] === '{') {
                    dd++
                }
                else if (arg[j] === '}') {
                    dd--
                    if (dd === 0) {
                        break
                    }
                }
            }
            exprs.push(arg.slice(i + 2, j).trim())
            i = j
        }
    }
    return exprs
}


//readTemplateOrString, 自原文索引i(須為引號或反引號)取出整個字串或樣板字串字面值
function readLiteral(code, i) {
    let q = code[i]
    let n = code.length
    let j = i + 1
    while (j < n && code[j] !== q) {
        if (code[j] === '\\') {
            j++
        }
        else if (q === '`' && code[j] === '$' && code[j + 1] === '{') {
            let dd = 0
            for (; j < n; j++) {
                if (code[j] === '{') {
                    dd++
                }
                else if (code[j] === '}') {
                    dd--
                    if (dd === 0) {
                        break
                    }
                }
            }
        }
        j++
    }
    return code.slice(i, j + 1)
}


//scanMsgSites, 回傳 [{ line, kind, arg, exprs, prev }], kind為'throw'、'push'或'assign', prev為站點之前一個非空白行(去註解後, 供判定拋錯前緊接之陳述式)
function scanMsgSites(src) {
    let { code, mask } = lex(src)
    let sites = []
    let lineOf = (idx) => {
        let c = 1
        for (let i = 0; i < idx; i++) {
            if (code[i] === '\n') {
                c++
            }
        }
        return c
    }
    let prevLine = (idx) => {
        let lines = code.slice(0, idx).split('\n')
        lines.pop() //站點所在行之前綴
        while (lines.length > 0 && lines[lines.length - 1].trim() === '') {
            lines.pop()
        }
        return lines.length > 0 ? lines[lines.length - 1].trim() : ''
    }
    //呼叫型: throw new Error( / err.push( / errs.push(
    let reCall = /(throw new Error|\berrs?\.push)\s*\(/g
    let m
    while ((m = reCall.exec(mask)) !== null) {
        let open = m.index + m[0].length - 1
        let end = matchEnd(code, open)
        let arg = end < 0 ? '' : code.slice(open + 1, end)
        sites.push({ line: lineOf(m.index), kind: m[1] === 'throw new Error' ? 'throw' : 'push', arg: arg.trim(), exprs: getExprs(arg), prev: prevLine(m.index) })
    }
    //指定型: kpErr['x'] = `...`
    let reAssign = /\bkpErr\s*\[[^\]]*\]\s*=/g
    while ((m = reAssign.exec(mask)) !== null) {
        let i = m.index + m[0].length
        while (i < code.length && /\s/.test(code[i])) { //遮罩已把字面值換成空白, 故空白須於原文跳過
            i++
        }
        if (code[i] === '`' || code[i] === '\'' || code[i] === '"') {
            let lit = readLiteral(code, i)
            sites.push({ line: lineOf(m.index), kind: 'assign', arg: lit, exprs: getExprs(lit), prev: prevLine(m.index) })
        }
    }
    sites.sort((a, b) => a.line - b.line)
    return sites
}


export { lex, scanMsgSites }
