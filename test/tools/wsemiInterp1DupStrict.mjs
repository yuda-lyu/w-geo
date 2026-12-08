//wsemi interp1「重複x即拒收」之替身(測試用, 不隨套件發布)
//有效資料點(x、y皆為有效數字, 至少2點)有相鄰兩點x相同者, 整組回{ err: 'invalid ps[<i>]: must have a distinct x' }; 其餘委由已安裝之wsemi interp1
//變體(環境變數W_GEO_WSEMI_STUB)'datasetErr': 一律回整組{ err: 'invalid ps: stand-in dataset error' }, 用以驗證各站點如何回報
//偵測紀錄寫入globalThis.__interp1DupSpy: calls呼叫次數, dupPs收到之ps含相鄰重複x者[{ call, i }]
import get from 'lodash-es/get.js'
import realInterp1 from 'wsemi/src/interp1.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isestr from 'wsemi/src/isestr.mjs'


//濾除無效點後第1個與前點x相同者之索引, 無者回-1
function findAdjDupX(ps, keyX, keyY) {
    if (!Array.isArray(ps)) {
        return -1
    }
    let xs = []
    ps.forEach((p) => {
        let isPair = Array.isArray(p) && p.length >= 2
        let x = isPair ? p[0] : get(p, keyX)
        let y = isPair ? p[1] : get(p, keyY)
        if (isenum(x) && isenum(y)) {
            xs.push(Number(x))
        }
    })
    return xs.findIndex((x, i) => i > 0 && x === xs[i - 1])
}


function interp1DupStrict(ps, px, opt = {}) {
    if (!globalThis.__interp1DupSpy) {
        globalThis.__interp1DupSpy = { calls: 0, dupPs: [] }
    }
    let spy = globalThis.__interp1DupSpy
    let call = spy.calls
    spy.calls++

    let keyX = get(opt, 'keyX')
    let keyY = get(opt, 'keyY')
    let i = findAdjDupX(ps, isestr(keyX) ? keyX : 'x', isestr(keyY) ? keyY : 'y')
    if (i >= 0) {
        spy.dupPs.push({ call, i })
    }

    if (process.env.W_GEO_WSEMI_STUB === 'datasetErr') {
        return { err: 'invalid ps: stand-in dataset error' }
    }
    if (i >= 0) {
        return { err: `invalid ps[${i}]: must have a distinct x` }
    }
    return realInterp1(ps, px, opt)
}


export default interp1DupStrict
