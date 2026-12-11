import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import get from 'lodash-es/get.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isNumber from 'lodash-es/isNumber.js'
import trim from 'lodash-es/trim.js'
import isstr from 'wsemi/src/isstr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isint from 'wsemi/src/isint.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import cint from 'wsemi/src/cint.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readUnitSvSvp } from './lib/_num.mjs'
import binarySearch from 'w-optimization/src/binarySearch.mjs'
import { pickData } from './_share.mjs'
import cnst from './cnst.mjs'
import { intrpDefPp, intrpDefSvSvp } from './intrpDefParam.mjs'
import smoothDepthByKey from './smoothDepthByKey.mjs'
import checkVerticalStress from './checkVerticalStress.mjs'
import { cptClassify } from './calcCptClassify.mjs'


//Pa, 大氣壓(MPa)
let Pa = cnst.Pa


function basic(ltdt, opt = {}) {

    //rs
    let rs = []
    each(ltdt, (v) => {

        //trim
        let t = {}
        each(v, (tv, tk) => {
            if (isstr(tv)) {
                tv = trim(tv)
            }
            t[tk] = tv
        })
        v = t

        //depth(m)
        let depth = pickData(v, 'depth')

        //qc(MPa), 錐尖阻抗
        let qc = pickData(v, 'qc')

        //fs(MPa), 袖管摩擦阻力
        let fs = pickData(v, 'fs')

        //u2(MPa), 錐體和摩擦袖管間孔隙水壓, 原數據已扣掉初始值(假設為靜水壓), 故視為超額孔隙水壓
        let u2 = pickData(v, 'u2')

        //push
        rs.push({
            ...v, //須保留原始數據其他欄位
            depth,
            qc,
            fs,
            u2,
        })

    })

    return rs
}


function smooth(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo smooth', opt)

    //ranger, 預設上下取0.25m共0.5m
    let ranger = ro('ranger', { depthHalf: 0.25 }, iseobj)

    //methodSmooth
    let methodSmooth = ro('methodSmooth', 'none', (v) => v === 'none' || v === 'average' || v === 'averageIn95')

    //smoothDepthByKey
    if (methodSmooth !== 'none') {
        ltdt = smoothDepthByKey(ltdt, 'qc', { ranger, methodSmooth })
        ltdt = smoothDepthByKey(ltdt, 'fs', { ranger, methodSmooth })
        ltdt = smoothDepthByKey(ltdt, 'u2', { ranger, methodSmooth })
    }

    return ltdt
}


function stress(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo stress', opt)

    //intrpSv
    let intrpSv = ro('intrpSv', (depth) => {
        return intrpDefSvSvp(depth, 'MPa')
    }, isfun)

    //intrpU0
    let intrpU0 = ro('intrpU0', (depth) => {
        return intrpDefPp(depth, 'MPa')
    }, isfun)

    //rs
    let rs = []
    each(ltdt, (v, k) => {

        //depth(m)
        let depth = pickData(v, 'depth')

        //sv(MPa), 總覆土應力(根據海床水平計算)
        let svsvp = intrpSv(depth, k, v, ltdt)
        let sv = svsvp.sv //MPa, 只取內插的垂直總應力(垂直有效應力是扣靜止水壓), 後續扣掉CPT的超額孔隙水壓u2與靜止水壓u0才能得到垂直有效應力
        if (isnum(sv)) {
            sv = cdbl(sv)
        }
        // console.log('sv', sv)

        //u0(MPa), 現地孔隙壓力(根據海床水平計算)
        let u0 = intrpU0(depth, k, v, ltdt)
        if (isnum(u0)) {
            u0 = cdbl(u0)
        }
        // console.log('u0', u0)

        //u2(MPa), 錐體和摩擦袖管間孔隙水壓, 原數據已扣掉初始值(假設為靜水壓), 故視為基於海床水平的孔隙水壓
        let u2 = pickData(v, 'u2')
        // console.log('u2', u2)

        //check
        if (u2 !== null) {
            if (u2 > 10) { //u2>10(MPa)視為異常值, 此點不列入有效數據, 2021/09/18
                return true //遇到異常值, 強制跳出處理下1筆
            }
        }

        //svp(MPa), 有效覆土應力(根據海床水平計算)
        let svp = null
        if (isNumber(sv) && isNumber(u0)) {
            svp = sv - u0 //svp是基於sv與u0計算而不是基於u2
            svp = Math.max(svp, 0)
        }
        // console.log('svp', svp)

        //push
        rs.push({
            ...v, //須保留原始數據其他欄位
            sv,
            svp,
            u0,
        })

    })

    return rs
}


function calcRobQtnAndIcn(svp, qnet, Qt, Fr, Ic, cfg = {}) {
    let err = null
    let n = null
    let Cn = null
    let Qtn = null
    let Icn = null

    //cfg, 由calcCptCore組裝之內部設定; 先鋪預設值再展開, 使解構只讀自有屬性
    let { methodIterate, useCnLeq, countMax } = { methodIterate: 'basic', useCnLeq: false, countMax: 1000, ...cfg }

    //methodIterate
    if (methodIterate !== 'basic' && methodIterate !== 'binarySearch') {
        methodIterate = 'basic'
    }

    //useCnLeq
    if (!isbol(useCnLeq)) {
        useCnLeq = false
    }

    //ret
    let ret = () => {
        return {
            n,
            Cn,
            Qtn,
            Icn,
            err,
        }
    }

    //check qnet
    if (!isnum(qnet)) {
        err = `qnet[${qnet}] is not a number`
        return ret()
    }
    else if (qnet <= 0) {
        err = `qnet[${qnet}] <= 0`
        return ret()
    }

    //check Fr
    if (!isnum(Fr)) {
        err = `Fr[${Fr}] is not a number`
        return ret()
    }
    else if (Fr <= 0) {
        err = `Fr[${Fr}] <= 0`
        return ret()
    }

    //check svp
    if (!isnum(svp)) {
        err = `svp[${svp}] is not a number`
        return ret()
    }
    else if (svp <= 0) {
        err = `svp[${svp}] <= 0`
        return ret()
    }

    //countMax, 主要給methodIterate=basic使用, 因可能n來回跳(0.3<>0.6)無法收斂
    if (!isint(countMax)) {
        countMax = 1000
    }
    countMax = cint(countMax)

    //core
    let core = (n) => {
        let Cn = (Pa / svp) ** n //Pa(MPa),svp(MPa)單位對消
        // console.log('Pa', Pa, 'svp', svp, 'n', n)
        // console.log('Cn', Cn)
        if (useCnLeq) {
            Cn = Math.min(Cn, 1.7)
        }
        let Qtn = Cn * qnet / Pa
        // console.log('qnet', qnet)
        // console.log('Qtn', Qtn, 'Fr', Fr)
        let Icn = null
        let nn = null
        try {
            Icn = Math.sqrt((3.47 - Math.log10(Qtn)) ** 2 + (Math.log10(Fr) + 1.22) ** 2)
            nn = 0.381 * Icn + 0.05 * (svp / Pa) - 0.15 //Pa,svp單位對消
        }
        catch (err) {
            console.log(err)
            throw new Error(`無法計算Icn與n`)
        }
        return {
            n, Cn, Qtn, Icn, nn
        }
    }

    //fun
    let fun = (n) => {
        let r = core(n)
        return Math.abs(r.n - r.nn) //for binarySearch
    }

    let r = null
    if (methodIterate === 'basic') {
        //一般迭代

        let dn = 0.01
        let n = 1
        let i = 0
        while (true) {
            i++
            // console.log(`迭代 ${i} 次`)

            //core
            r = core(n)
            // console.log(i, 'r', r, 'diff n', Math.abs(r.n - r.nn))

            //check 無法收斂
            if (r.nn > 1) {
                if (r.n !== 1) { //若原本n不是1則須重新計算
                    r = core(1) //若無法收斂則依照要求強制使用n=1 (2023/04/17)
                    // console.log('r(無法收斂則依照要求強制使用n=1)', r)
                }
                break
            }

            //check 收斂性, 記得要放在檢測無法收斂之後, 否則n>1也可能滿足前後n差值小於誤差值
            if (Math.abs(r.n - r.nn) <= dn) { //使用dn作為誤差門檻值
                // console.log('r(new)', r)
                break
            }

            //update n
            n = r.nn

            //check
            if (i >= countMax) {
                console.log(`超過迭代次數上限countMax[${countMax}]`, r, { qnet, Fr, svp })
                // throw new Error(`超過迭代次數上限countMax[${countMax}]`)
                break
            }

        }

    }
    else {
        //binarySearch

        // //test 0,1
        // let r0 = core(0)
        // let r1 = core(1)

        //binarySearch
        let bs = binarySearch(fun, 0, 1)
        let x = bs.x
        r = core(x)
        // console.log('r.n', r.n, 'r.nn', r.nn)

        //check 無法收斂
        if (r.nn > 1) {
            // throw new Error('無法收斂')
            r = core(1) //若無法收斂則依照要求強制使用n=1 (2023/04/17)
            // console.log('無法收斂', r, 'r0.nn', r0.nn, 'r1.nn', r1.nn)
        }

    }

    //b
    let b = false
    if (r.n > 1.0 || r.Icn > 2.6) {
        b = true
        n = 1.0
    }
    else if (r.n < 0.5) {
        b = true
        n = 0.5
    }

    //calc Cn, Qtn, Icn
    if (b) {
        Cn = (Pa / svp) ** n //Pa(MPa),svp(MPa)單位對消
        if (useCnLeq) {
            Cn = Math.min(Cn, 1.7)
        }
        Qtn = Cn * qnet / Pa
        Icn = Math.sqrt((3.47 - Math.log10(Qtn)) ** 2 + (Math.log10(Fr) + 1.22) ** 2)
    }

    //update
    if (b) {
        r.n = n
        r.Cn = Cn
        r.Qtn = Qtn
        r.Icn = Icn
    }

    //save
    n = get(r, 'n', null)
    Cn = get(r, 'Cn', null)
    Qtn = get(r, 'Qtn', null)
    Icn = get(r, 'Icn', null)

    // console.log('count', count)
    return ret()
}


function calcCptCore(dt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcCptCore', opt)

    //unitSvSvp
    let unitSvSvp = readUnitSvSvp(ro, { required: true })

    //gv
    let gv = (o, key) => {
        return get(o, `success.${key}`, null)
    }

    //depth(m)
    let depth = get(dt, 'depth')
    if (!isnum(depth)) {
        depth = null
    }
    else {
        depth = cdbl(depth)
    }

    //sv
    let sv = get(dt, 'sv')
    if (!isnum(sv)) {
        sv = null
    }
    else {
        sv = cdbl(sv)
    }

    //svp
    let svp = get(dt, 'svp')
    if (!isnum(svp)) {
        svp = null
    }
    else {
        svp = cdbl(svp)
    }

    //check sv, svp
    if (isNumber(sv)) {
        try {
            checkVerticalStress(sv, depth, unitSvSvp, 'sv')
        }
        catch (err) {
            console.log('偵測sv發現錯誤', err.toString(), dt)
        }
    }
    if (isNumber(svp)) {
        try {
            checkVerticalStress(svp, depth, unitSvSvp, 'svp')
        }
        catch (err) {
            console.log('偵測svp發現錯誤', err.toString(), dt)
        }
    }

    //sv, svp(MPa), 後續sv, svp採MPa進行分析
    if (unitSvSvp === 'kPa') {
        sv /= 1000
        svp /= 1000
    }

    //qc(MPa)
    let qc = get(dt, 'qc')
    if (!isnum(qc)) {
        qc = null
    }
    else {
        qc = cdbl(qc)
    }

    //fs(MPa)
    let fs = get(dt, 'fs')
    if (!isnum(fs)) {
        fs = null
    }
    else {
        fs = cdbl(fs)
    }

    //u0(MPa)
    let u0 = get(dt, 'u0')
    if (!isnum(u0)) {
        u0 = null
    }
    else {
        u0 = cdbl(u0)
    }

    //u2(MPa), 一般是孔隙水壓, 非超額孔隙水壓, 但因為數據已扣掉初始值(若初始值為靜水壓), 視為基於海床面的孔隙水壓
    let u2 = get(dt, 'u2')
    if (!isnum(u2)) {
        u2 = null
    }
    else {
        u2 = cdbl(u2)
    }

    //coe_a
    let coe_a = get(dt, 'coe_a')
    if (!isnum(coe_a)) {
        throw new Error(`coe_a[${coe_a}] is not a number`)
    }
    else {
        coe_a = cdbl(coe_a)
    }

    //useCnLeq
    let useCnLeq = ro('useCnLeq', false, isbol)

    //qt(MPa), 校正面積差異的錐尖阻抗, 軟弱之黏性土壤本身qc很低，而產生之超額孔隙水壓又很高，因之錐頭阻力之修正便非常重要，相反砂性土壤其qc較高，而超額孔隙水壓常與靜水壓相近，此時qc與qt之間便相差極小
    let qt = null
    if (isNumber(qc) && isNumber(u0) && isNumber(u2)) {
        qt = qc + u2 * (1 - coe_a) //許家維有提u2 = u0 + beta * deltau, beta: 作用在錐形肩台上的超額孔隙水壓與作用在感應器位置的壓力比
        qt = Math.max(qt, 0)
    }

    //qnet(MPa), 淨錐尖阻抗, 扣完總應力sv得視為無水壓影響
    let qnet = null
    if (isNumber(qt) && isNumber(sv)) {
        qnet = qt - sv //WPD報告 pp.307, 另外也有考慮K0版本: qt - K0 * sv, 可再討論修改
        qnet = Math.max(qnet, 0)
    }

    //Bq, 超額孔隙壓力比
    let Bq = null
    if (isNumber(qnet) && isNumber(u2)) {
        if (qnet > 0) {
            Bq = (u2 - u0) / qnet
            // Bq = Math.max(Bq, 0) //有負的超額孔隙水壓, 故不能取max 0
        }
    }

    //Rf(%), 摩擦比
    let Rf = null
    if (isNumber(qt) && isNumber(fs)) {
        if (qt > 0) {
            Rf = fs / qt * 100
            Rf = Math.max(Rf, 0)
        }
    }

    //Qt, 正規化錐尖阻抗
    let Qt = null
    if (isNumber(qnet) && isNumber(svp)) {
        if (svp > 0) {
            Qt = qnet / svp
            Qt = Math.max(Qt, 0)
        }
    }

    //Fr(%), 正規化摩擦比
    let Fr = null
    if (isNumber(qnet) && isNumber(fs)) {
        if (qnet > 0) {
            Fr = fs / qnet * 100
            Fr = Math.max(Fr, 0)
        }
    }

    //Ic, Ic = [ (3.47 − log10 𝑄𝑡 )^2 + (log10 𝐹𝑟 + 1.22)^2 ]^0.5
    let Ic = null
    if (isNumber(Qt) && isNumber(Fr)) {
        if (Qt > 0 && Fr > 0) {
            Ic = Math.sqrt((3.47 - Math.log10(Qt)) ** 2 + (Math.log10(Fr) + 1.22) ** 2)
        }
    }

    //n, Cn, Icn, Qtn, calcRobQtnAndIcn
    let t = calcRobQtnAndIcn(svp, qnet, Qt, Fr, Ic, { useCnLeq })
    let n = get(t, 'n', null)
    let Cn = get(t, 'Cn', null)
    let Icn = get(t, 'Icn', null)
    let Qtn = get(t, 'Qtn', null)

    //cptClassify
    let clsIc = cptClassify.csfIc(Ic)
    let clsIcn = cptClassify.csfIc(Icn)
    let clsRobBqqt = cptClassify.csfRobBqqt(Bq, qt)
    let clsRobRfqt = cptClassify.csfRobRfqt(Rf, qt)
    let clsRobBqQt = cptClassify.csfRobBqQt(Bq, Qt)
    let clsRobFrQt = cptClassify.csfRobFrQt(Fr, Qt)
    let clsRobBqQtn = cptClassify.csfRobBqQt(Bq, Qtn)
    let clsRobFrQtn = cptClassify.csfRobFrQt(Fr, Qtn)
    let clsRamBqQt = cptClassify.csfRamBqQt(Bq, Qt)
    let clsRamFrQt = cptClassify.csfRamFrQt(Fr, Qt)

    let iIc = gv(clsIc, 'int')
    let iIcn = gv(clsIcn, 'int')
    let iRobBqqt = gv(clsRobBqqt, 'int')
    let iRobRfqt = gv(clsRobRfqt, 'int')
    let iRobBqQt = gv(clsRobBqQt, 'int')
    let iRobFrQt = gv(clsRobFrQt, 'int')
    let iRobBqQtn = gv(clsRobBqQtn, 'int')
    let iRobFrQtn = gv(clsRobFrQtn, 'int')
    let iRamBqQt = gv(clsRamBqQt, 'int')
    let iRamFrQt = gv(clsRamFrQt, 'int')

    //r
    let r = {

        ...dt, //須保留原始數據其他欄位

        sv,
        svp,
        qc,
        fs,
        u0,
        u2,

        qt,
        qnet,
        Bq,
        Qt,

        //以下結果隨不同設定會有不同

        Qtn,
        Rf,
        Fr,
        Ic,
        Icn,
        n,
        Cn,

        iIc,
        iIcn,
        iRobBqqt,
        iRobRfqt,
        iRobBqQt,
        iRobFrQt,
        iRobBqQtn,
        iRobFrQtn,
        iRamBqQt,
        iRamFrQt,

    }
    // console.log(r)

    //unitSvSvp, 此處為MPa, 故指定為kPa才要轉
    if (unitSvSvp === 'kPa') {
        r.sv *= 1000
        r.svp *= 1000
    }

    return r
}


function calcCpt(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcCpt', opt)

    //unitSvSvp, 於任何計算前即拒絕無效值
    readUnitSvSvp(ro, { required: true })

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //basic
    ltdt = basic(ltdt, opt)

    //smooth
    ltdt = smooth(ltdt, opt)

    //stress
    ltdt = stress(ltdt, opt)

    //calcCptCore
    ltdt = map(ltdt, (v) => {
        return calcCptCore(v, opt)
    })

    //unitSvSvp已於calcCptCore處理轉換

    return ltdt
}


export {
    basic,
    smooth,
    stress,
    calcCpt,
    calcCptCore
}
export default { //整合輸出預設得要有default
    basic,
    smooth,
    stress,
    calcCpt,
    calcCptCore,
}
