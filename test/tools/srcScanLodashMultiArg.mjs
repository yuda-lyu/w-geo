// 原始碼掃描工具: 找出以多個引數呼叫 lodash 之 max、min、sum、mean 之站點(守門測試 unit-srcLodashMultiArg.test.mjs 用; 規則 R-LIQ-LIT-01 之「禁止 max(a, b) 之寫法」)
//
// 背景: lodash 之 max、min、sum、mean 只收「一個陣列」引數; max(a, b) 回傳 undefined(而非較大者), 於 JavaScript 不會報錯,
//       曾於 vsAndrus 之 max(CRR75, 0.1) 使下限靜默失效。取兩數之較大或較小者須用 Math.max、Math.min。
//
// 掃描方式: 以 acorn 解析為 AST(非正規式), 找出
//   (1) 由 lodash 或 lodash-es 匯入之 max、min、sum、mean(含 'lodash-es/max.js' 之單函數匯入、{ max as m } 之別名、整體匯入之 _.max 與 _['max'])
//   (2) 其 CallExpression 之引數個數 >= 2、或含展開(...x)、或以 .call/.apply/.bind 呼叫者, 記為違規; 單一非展開引數之呼叫記為合法站點(供各檔數釘住)
// 已知盲點(於 header 明列, 並於自測以夾具驗其餘寫法皆抓得到):
//   - 不追蹤動態 import()、require、經物件欄位或函式回傳取得之 lodash 函式
//   - 別名只追蹤「const f = max」之單層簡單別名(迭代至不動點), 不追蹤經解構、條件式或函式包裝之別名
//   - 不做作用域分析: 區域變數或參數與匯入同名者亦視為該函式(偏向多報, 不漏報)
//   - 不分析 Vue 模板(本套件 src 無 .vue)
import fs from 'fs'
import path from 'path'
import { parse } from 'acorn'

const NAMES = new Set(['max', 'min', 'sum', 'mean'])
const RE_SINGLE = /^lodash(-es)?\/(max|min|sum|mean)(\.js)?$/
const RE_WHOLE = /^lodash(-es)?$/

//走訪 AST: 逐一取子節點(陣列與物件), 不依賴 acorn-walk
const walk = (node, fn) => {
    if (Array.isArray(node)) {
        for (let n of node) {
            walk(n, fn)
        }
        return
    }
    if (node === null || typeof node !== 'object') {
        return
    }
    if (typeof node.type === 'string') {
        fn(node)
    }
    for (let k of Object.keys(node)) {
        if (k === 'loc' || k === 'start' || k === 'end') {
            continue
        }
        let v = node[k]
        if (v !== null && typeof v === 'object') {
            walk(v, fn)
        }
    }
}

//屬性名(非計算之Identifier, 或計算之字串Literal)
const propName = (m) => {
    if (m.computed !== true && m.property.type === 'Identifier') {
        return m.property.name
    }
    if (m.computed === true && m.property.type === 'Literal' && typeof m.property.value === 'string') {
        return m.property.value
    }
    return null
}

/**
 * 掃描單一原始碼字串
 * @param {String} code 原始碼
 * @returns {Object} { bound, spaces, sites, violations }; sites與violations之元素為{ line, fn, argc, why }
 */
export const scanSource = (code) => {
    let ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true })

    //1. 匯入: bound為「本地名 -> 函式名」, spaces為整體匯入之本地名
    let bound = new Map()
    let spaces = new Set()
    for (let n of ast.body) {
        if (n.type !== 'ImportDeclaration') {
            continue
        }
        let src = n.source.value
        let mSingle = RE_SINGLE.exec(src)
        if (mSingle) {
            for (let s of n.specifiers) {
                if (s.type === 'ImportDefaultSpecifier' || (s.type === 'ImportSpecifier' && s.imported.name === 'default')) {
                    bound.set(s.local.name, mSingle[2])
                }
            }
        }
        else if (RE_WHOLE.test(src)) {
            for (let s of n.specifiers) {
                if (s.type === 'ImportSpecifier') {
                    if (NAMES.has(s.imported.name)) {
                        bound.set(s.local.name, s.imported.name)
                    }
                }
                else {
                    spaces.add(s.local.name) //預設匯入或整體匯入(import _ from、import * as _ from)
                }
            }
        }
    }

    //2. 單層簡單別名(const f = max), 迭代至不動點
    for (;;) {
        let added = false
        walk(ast, (node) => {
            if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init && node.init.type === 'Identifier' && bound.has(node.init.name) && !bound.has(node.id.name)) {
                bound.set(node.id.name, bound.get(node.init.name))
                added = true
            }
        })
        if (!added) {
            break
        }
    }

    //3. 呼叫站點
    let sites = []
    let violations = []
    walk(ast, (node) => {
        if (node.type !== 'CallExpression') {
            return
        }
        let c = node.callee
        let fn = null
        let how = null //'direct'(直接呼叫)或'method'(.call、.apply、.bind)
        if (c.type === 'Identifier' && bound.has(c.name)) {
            fn = bound.get(c.name)
            how = 'direct'
        }
        else if (c.type === 'MemberExpression') {
            let name = propName(c)
            if (c.object.type === 'Identifier' && spaces.has(c.object.name) && NAMES.has(name)) {
                fn = name
                how = 'direct'
            }
            else if (c.object.type === 'Identifier' && bound.has(c.object.name) && (name === 'call' || name === 'apply' || name === 'bind')) {
                fn = bound.get(c.object.name)
                how = 'method'
            }
            else if (c.object.type === 'MemberExpression' && c.object.object.type === 'Identifier' && spaces.has(c.object.object.name) && NAMES.has(propName(c.object)) && (name === 'call' || name === 'apply' || name === 'bind')) {
                fn = propName(c.object)
                how = 'method'
            }
        }
        if (fn === null) {
            return
        }
        let argc = node.arguments.length
        let spread = node.arguments.some((a) => a.type === 'SpreadElement')
        let site = { line: node.loc.start.line, fn, argc, why: '' }
        if (how === 'method') {
            site.why = `以.${propName(c)}呼叫`
        }
        else if (argc >= 2) {
            site.why = `${argc}個引數(lodash ${fn} 只收一個陣列)`
        }
        else if (spread) {
            site.why = '展開引數'
        }
        if (site.why !== '') {
            violations.push(site)
        }
        sites.push(site)
    })

    return { bound: [...bound.keys()].sort(), spaces: [...spaces].sort(), sites, violations }
}

//列出資料夾下全部檔案(遞迴), 回傳相對於root之路徑(以/分隔)
export const listFiles = (root) => {
    let out = []
    let rec = (dir) => {
        for (let d of fs.readdirSync(dir, { withFileTypes: true })) {
            let p = path.join(dir, d.name)
            if (d.isDirectory()) {
                rec(p)
            }
            else {
                out.push(path.relative(root, p).split(path.sep).join('/'))
            }
        }
    }
    rec(root)
    return out.sort()
}

/**
 * 掃描資料夾下全部 .mjs
 * @param {String} root 資料夾(絕對路徑)
 * @returns {Object} { files(掃描之.mjs相對路徑), others(非.mjs之檔), byFile(檔 -> { sites, violations, bound }) }
 */
export const scanDir = (root) => {
    let all = listFiles(root)
    let files = all.filter((f) => f.endsWith('.mjs'))
    let others = all.filter((f) => !f.endsWith('.mjs'))
    let byFile = {}
    for (let f of files) {
        let code = fs.readFileSync(path.join(root, f), 'utf8')
        try {
            byFile[f] = scanSource(code)
        }
        catch (err) {
            throw new Error(`掃描 ${f} 失敗: ${err.message}`)
        }
    }
    return { files, others, byFile }
}
