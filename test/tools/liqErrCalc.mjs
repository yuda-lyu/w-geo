import assert from 'assert'
import calcLiquefactionSpt from '../../src/calcLiquefactionSpt.mjs'


//臨界PGA之ltdtRes各列與ltdtResp新增之err鍵(計算過程之錯誤, 帳本R-LIQ-OWNER-01〈已裁示之例外〉之「臨界PGA之計算錯誤」), 供既有期望值(無此鍵)之比對用: 先核對其值再移除, 其餘欄位仍由原測試逐一比對


//takeErrCalc, 取出並移除各列之err, 回傳[[各ltdtRes之PGA, err], ...]與ltdtResp之err; 各列須恰有此鍵且為字串
let takeErrCalc = (out) => {
    let take = (row) => {
        assert.ok(typeof row.err === 'string', `須有err且為字串`)
        let v = row.err
        delete row.err
        return v
    }
    return {
        res: out.ltdtRes.map((v) => [v.inputPGA, take(v)]),
        resp: out.ltdtResp.map(take),
    }
}


//checkErrCalc, 核對takeErrCalc所取之值: ltdtRes各列為calcLiquefactionSpt對同一輸入、該PGA之dtRes.err; 各PGA之錯誤皆同時, ltdtResp即該錯誤
let checkErrCalc = (errs, args) => {
    let [ltdt, methods, opt] = args
    let keep = { log: console.log, warn: console.warn }
    console.log = () => {}
    console.warn = () => {}
    let exp
    try {
        exp = errs.res.map(([PGA]) => [PGA, calcLiquefactionSpt(ltdt, methods, { ...opt, Mw: opt.Mw ?? 6.8, PGA }).dtRes.err])
    }
    finally {
        Object.assign(console, keep)
    }
    assert.deepStrictEqual(errs.res, exp, `ltdtRes之err與calcLiquefactionSpt之dtRes.err不同`)
    assert.ok(exp.length > 0 && exp.every((v) => v[1] === exp[0][1]), `前提: 各PGA之錯誤皆同`)
    assert.deepStrictEqual(errs.resp, [exp[0][1]], `ltdtResp之err不同`)
}


export { takeErrCalc, checkErrCalc }
export default { takeErrCalc, checkErrCalc }
