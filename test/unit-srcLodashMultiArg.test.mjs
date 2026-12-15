import assert from 'assert'
import path from 'path'
import { fileURLToPath } from 'url'
import { scanSource, scanDir } from './tools/srcScanLodashMultiArg.mjs'


//規則 R-LIQ-LIT-01(sgud/rule/rulebook.md): src內不得以多個引數呼叫 lodash 之 max、min、sum、mean
//(這四者只收一個陣列, max(a, b) 回傳 undefined 而不報錯; 取兩數較大或較小者須用 Math.max、Math.min)
//掃描工具 test/tools/srcScanLodashMultiArg.mjs(acorn 解析, 盲點與已知限制見其檔頭); 本檔先以夾具驗工具抓得到各寫法, 再掃 src

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src')

const lines = (...ls) => ls.join('\n')
const viol = (code) => scanSource(code).violations


describe(`unit-srcLodashMultiArg: 掃描工具之盲點自測(正例須抓得到, 反例不得誤報)`, function() {

    let positives = [
        ['單函數匯入(lodash-es/max.js)之 max(a, b)', lines(`import max from 'lodash-es/max.js'`, `let x = max(CRR75, 0.1)`)],
        ['lodash(非es)之單函數匯入', lines(`import min from 'lodash/min'`, `let x = min(a, b)`)],
        ['sum 三個引數', lines(`import sum from 'lodash-es/sum.js'`, `let x = sum(a, b, c)`)],
        ['mean 兩個引數', lines(`import mean from 'lodash-es/mean.js'`, `let x = mean(a, b)`)],
        ['具名匯入之別名({ max as mx })', lines(`import { max as mx } from 'lodash-es'`, `let x = mx(1, 2)`)],
        ['預設整體匯入之 _.min(a, b)', lines(`import _ from 'lodash-es'`, `let x = _.min(1, 2)`)],
        ['命名空間匯入之 _[\'sum\'](a, b)', lines(`import * as _ from 'lodash'`, `let x = _['sum'](1, 2)`)],
        ['展開引數 mean(...xs)', lines(`import mean from 'lodash-es/mean.js'`, `let x = mean(...xs)`)],
        ['.apply 呼叫', lines(`import max from 'lodash-es/max.js'`, `let x = max.apply(null, [1, 2])`)],
        ['.call 呼叫(整體匯入)', lines(`import _ from 'lodash-es'`, `let x = _.max.call(null, 1, 2)`)],
        ['單層別名 const f = max', lines(`import max from 'lodash-es/max.js'`, `const f = max`, `let x = f(1, 2)`)],
        ['二層別名', lines(`import max from 'lodash-es/max.js'`, `const f = max`, `const g = f`, `let x = g(1, 2)`)],
        ['巢於箭頭函式與樣板字串之內', lines(`import max from 'lodash-es/max.js'`, `let f = (a, b) => \`\${max(a, b)}\``)],
        ['預設參數內', lines(`import max from 'lodash-es/max.js'`, `function f(a, b = max(1, 2)) { return a + b }`)],
        ['選用鏈呼叫 max?.(a, b)', lines(`import max from 'lodash-es/max.js'`, `let x = max?.(1, 2)`)],
        ['行尾為 CRLF 之檔', ['import max from \'lodash-es/max.js\'', 'let x = max(1, 2)'].join('\r\n')],
    ]
    for (let [name, code] of positives) {
        it(`抓得到: ${name}`, function() {
            assert.strictEqual(viol(code).length, 1, JSON.stringify(scanSource(code)))
        })
    }

    let negatives = [
        ['單一陣列引數 max([a, b])(合法站點)', lines(`import max from 'lodash-es/max.js'`, `let x = max([a, b])`)],
        ['Math.max(a, b)', lines(`import max from 'lodash-es/max.js'`, `let x = Math.max(a, b) + max(xs)`)],
        ['未自 lodash 匯入之同名區域函式', lines(`function max(a, b) { return a > b ? a : b }`, `let x = max(1, 2)`)],
        ['自他模組匯入之同名函式', lines(`import max from './max.mjs'`, `let x = max(1, 2)`)],
        ['maxBy(a, f)(lodash 之 By 系列本就收兩個引數)', lines(`import maxBy from 'lodash-es/maxBy.js'`, `let x = maxBy(xs, f)`)],
        ['整體匯入之 _.maxBy(a, f)', lines(`import _ from 'lodash-es'`, `let x = _.maxBy(xs, f)`)],
        ['註解與字串內之 max(1, 2)', lines(`import max from 'lodash-es/max.js'`, `// max(1, 2)`, `/* max(3, 4) */`, `let s = 'max(5, 6)'`, `let t = \`max(7, 8)\``)],
        ['無引數呼叫', lines(`import max from 'lodash-es/max.js'`, `let x = max()`)],
    ]
    for (let [name, code] of negatives) {
        it(`不誤報: ${name}`, function() {
            assert.deepStrictEqual(viol(code), [], JSON.stringify(scanSource(code)))
        })
    }

    it(`合法站點(單一陣列引數)有被計入 sites(掃描器看得到呼叫, 非「掃描回空」)`, function() {
        let r = scanSource(lines(`import max from 'lodash-es/max.js'`, `import min from 'lodash-es/min.js'`, `let x = max(a) + min(b) + Math.max(c, d)`))
        assert.deepStrictEqual(r.sites.map((s) => `${s.fn}/${s.argc}`), ['max/1', 'min/1'])
        assert.deepStrictEqual(r.violations, [])
    })

    it(`違規站點記行號與原因`, function() {
        let r = scanSource(lines(`import max from 'lodash-es/max.js'`, ``, `let x = max(CRR75, 0.1)`))
        assert.strictEqual(r.violations.length, 1)
        assert.strictEqual(r.violations[0].line, 3)
        assert.strictEqual(r.violations[0].fn, 'max')
        assert.strictEqual(r.violations[0].argc, 2)
    })

})


describe(`unit-srcLodashMultiArg: src 內無以多個引數呼叫 lodash 之 max、min、sum、mean`, function() {

    let scan = scanDir(srcRoot)

    it(`掃描範圍: src 下之 .mjs 檔數>=60、且無 .mjs 以外之檔(否則範圍壞了或有未掃之檔型)`, function() {
        assert.ok(scan.files.length >= 60, `掃描檔數[${scan.files.length}]`)
        assert.deepStrictEqual(scan.others, [])
    })

    it(`無違規站點`, function() {
        let all = []
        for (let [f, r] of Object.entries(scan.byFile)) {
            for (let v of r.violations) {
                all.push(`${f}:${v.line} ${v.fn}() ${v.why}`)
            }
        }
        assert.deepStrictEqual(all, [])
    })

    it(`合法站點(單一陣列引數)以各檔數釘住: 新增或消失皆須同步更新本表`, function() {
        let got = {}
        for (let [f, r] of Object.entries(scan.byFile)) {
            if (r.sites.length > 0) {
                let c = {}
                for (let s of r.sites) {
                    c[s.fn] = (c[s.fn] || 0) + 1
                }
                got[f] = c
            }
        }
        assert.deepStrictEqual(got, {
            'calcLiquefaction.mjs': { max: 3, min: 3 },
            'calcPropInterfaceFrictionAngle.mjs': { max: 1, min: 1, mean: 1, sum: 2 },
            'cutByDepthStartEnd.mjs': { max: 1, min: 1 },
            'getCptDepthHcOpt.mjs': { max: 4 },
        })
    })

})
