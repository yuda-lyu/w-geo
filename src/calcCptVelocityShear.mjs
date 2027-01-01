import map from 'lodash-es/map.js'
import get from 'lodash-es/get.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isenum from 'wsemi/src/isenum.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readUnitSvSvp, toFinNum } from './lib/_num.mjs'
import cnst from './cnst.mjs'


//Pa, 大氣壓(MPa)
let Pa = cnst.Pa


//isDepth, 含深度項之經驗式(Sinotech、Andrus)須有正之有效深度才可計算: 深度0代入負次方得Infinity, 負值得NaN; 不符者vs為null, 同其他輸入欄無效者
function isDepth(v) {
    return isenum(v, { use: 'positive' })
}


function calcCptVelocityShear(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcCptVelocityShear', opt)

    //method
    let method = ro('method', '', isestr)
    if (

        method !== 'Baldi(1989) for sand' &&
        method !== 'Hegazy and Mayne(1995) by svp for sand' &&
        method !== 'Hegazy and Mayne(1995) by fs for sand' &&
        method !== 'Robertson(2009) for sand' &&
        method !== 'Sinotech(2023) for sand' &&

        method !== 'Hegazy and Mayne(1995) by fs for clay' &&
        method !== 'Mayne & Rix(1995) for clay' &&
        method !== 'Mayne(2006) for clay' &&
        method !== 'Sinotech(2023) for clay' &&

        method !== 'Hegazy and Mayne(1995) for all' &&
        method !== 'Andrus(2007) for Holocene soil' &&
        method !== 'Andrus(2007) for Pleistocene soil' &&

        true
    ) {
        method = 'Hegazy and Mayne(1995) for all'
    }

    //unitSvSvp, 僅檢核, 本函數不依單位換算
    readUnitSvSvp(ro, { required: true })

    //keyDepth, keyDepthStart, keyDepthEnd, 讀而未用(舊版同), 僅供opt.debug提示
    ro('keyDepth', 'depth', isestr)
    ro('keyDepthStart', 'depthStart', isestr)
    ro('keyDepthEnd', 'depthEnd', isestr)

    //sepIc
    let sepIc = ro.num('sepIc', 2.6)

    //sepIcn
    let sepIcn = ro.num('sepIcn', 2.6)

    //cloneDeep
    ltdt = cloneDeep(ltdt)

    //計算vs
    ltdt = map(ltdt, (v) => {

        //vs(m/s), 剪力波速單位
        let vs = null

        if (method === 'Baldi(1989) for sand') {
            // let Ic = get(v, 'Ic', null)
            // let Ic = get(v, 'Icn', null) //bbb
            let Ic = get(v, '_Ic', null) //bbb
            let qc = get(v, 'qc', null)
            // let svp = get(v, 'svp', null)
            let svp = get(v, '_svp', null) //bbb
            if (isenum(Ic) && isenum(qc) && isenum(svp)) {
                Ic = Number(Ic)
                if (Ic <= sepIc) {
                    qc = Number(qc)
                    svp = Number(svp)
                    qc *= 1000 //MPa -> kPa
                    svp *= 1000 //MPa -> kPa
                    vs = 17.48 * (qc ** 0.13) * (svp ** 0.27)
                }
            }
        }
        else if (method === 'Hegazy and Mayne(1995) by svp for sand') {
            // let Ic = get(v, 'Ic', null)
            // let Ic = get(v, 'Icn', null) //bbb
            let Ic = get(v, '_Ic', null) //bbb
            let qc = get(v, 'qc', null)
            // let svp = get(v, 'svp', null)
            let svp = get(v, '_svp', null) //bbb
            if (isenum(Ic) && isenum(qc) && isenum(svp)) {
                Ic = Number(Ic)
                if (Ic <= sepIc) {
                    qc = Number(qc)
                    svp = Number(svp)
                    qc *= 1000 //MPa -> kPa
                    svp *= 1000 //MPa -> kPa
                    vs = 13.18 * (qc ** 0.192) * (svp ** 0.179)
                }
            }
        }
        else if (method === 'Hegazy and Mayne(1995) by fs for sand') {
            // let Ic = get(v, 'Ic', null)
            // let Ic = get(v, 'Icn', null) //bbb
            let Ic = get(v, '_Ic', null) //bbb
            let qc = get(v, 'qc', null)
            let fs = get(v, 'fs', null)
            if (isenum(Ic) && isenum(qc) && isenum(fs)) {
                Ic = Number(Ic)
                if (Ic <= sepIc) {
                    qc = Number(qc)
                    fs = Number(fs)
                    qc *= 1000 //MPa -> kPa
                    fs *= 1000 //MPa -> kPa
                    vs = 12.02 * (qc ** 0.319) * (fs ** (-0.0466))
                }
            }
        }
        else if (method === 'Robertson(2009) for sand') {
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let qnet = get(v, 'qnet', null)
            if (isenum(Icn) && isenum(qnet)) {
                Icn = Number(Icn)
                if (Icn <= sepIcn) {
                    qnet = Number(qnet)
                    qnet *= 1000 //MPa -> kPa
                    let Pat = Pa * 1000
                    let alpha_vs = 10 ** (0.55 * Icn + 1.68)
                    vs = Math.sqrt(alpha_vs * qnet / Pat) //注意單位qnet(kPa), Pa(kPa), 可不轉單位因分子分母會相消單位
                }
            }
        }
        else if (method === 'Sinotech(2023) for sand') {
            let qt = get(v, 'qt', null)
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let depth = get(v, 'depth', null)
            if (isenum(Icn) && isenum(qt) && isDepth(depth)) {
                Icn = Number(Icn)
                if (Icn <= sepIcn) {
                    qt = Number(qt)
                    Icn = Number(Icn)
                    depth = Number(depth)
                    qt *= 1000 //MPa -> kPa
                    let ASF = 1
                    vs = 2.27 * (qt ** 0.451) * (Icn ** 1.250) * (depth ** (-0.103)) * ASF
                }
            }
        }
        else if (method === 'Hegazy and Mayne(1995) by fs for clay') {
            // let Ic = get(v, 'Ic', null)
            // let Ic = get(v, 'Icn', null) //bbb
            let Ic = get(v, '_Ic', null) //bbb
            let qc = get(v, 'qc', null)
            let fs = get(v, 'fs', null)
            if (isenum(Ic) && isenum(qc) && isenum(fs)) {
                Ic = Number(Ic)
                if (Ic > sepIc) {
                    qc = Number(qc)
                    fs = Number(fs)
                    qc *= 1000 //MPa -> kPa
                    fs *= 1000 //MPa -> kPa
                    vs = 3.18 * (qc ** 0.549) * (fs ** 0.025)
                }
            }
        }
        else if (method === 'Mayne & Rix(1995) for clay') {
            // let Ic = get(v, 'Ic', null)
            // let Ic = get(v, 'Icn', null) //bbb
            let Ic = get(v, '_Ic', null) //bbb
            let qc = get(v, 'qc', null)
            if (isenum(Ic) && isenum(qc)) {
                Ic = Number(Ic)
                if (Ic > sepIc) {
                    qc = Number(qc)
                    qc *= 1000 //MPa -> kPa
                    vs = 1.75 * (qc ** 0.627)
                }
            }
        }
        else if (method === 'Mayne(2006) for clay') {
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let fs = get(v, 'fs', null)
            if (isenum(Icn) && isenum(fs)) {
                Icn = Number(Icn)
                if (Icn > sepIcn) {
                    fs = Number(fs)
                    fs *= 1000 //MPa -> kPa
                    vs = 118.8 * Math.log10(fs) + 18.5
                }
            }
        }
        else if (method === 'Sinotech(2023) for clay') {
            let qt = get(v, 'qt', null)
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let depth = get(v, 'depth', null)
            if (isenum(Icn) && isenum(qt) && isDepth(depth)) {
                Icn = Number(Icn)
                if (Icn > sepIcn) {
                    qt = Number(qt)
                    Icn = Number(Icn)
                    depth = Number(depth)
                    qt *= 1000 //MPa -> kPa
                    let ASF = 1
                    vs = 2.27 * (qt ** 0.360) * (Icn ** 1.992) * (depth ** (-0.096)) * ASF
                }
            }
        }
        else if (method === 'Hegazy and Mayne(1995) for all') {
            let qc = get(v, 'qc', null)
            let fs = get(v, 'fs', null)
            if (isenum(qc) && isenum(fs)) {
                qc = Number(qc)
                fs = Number(fs)
                qc *= 1000 //MPa -> kPa
                fs *= 1000 //MPa -> kPa
                if (qc > 0) {
                    vs = (10.1 * Math.log10(qc) - 11.4) ** 1.67 * (fs / qc * 100) ** 0.3
                }
            }
        }
        else if (method === 'Andrus(2007) for Holocene soil') {
            let qt = get(v, 'qt', null)
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let depth = get(v, 'depth', null)
            if (isenum(Icn) && isenum(qt) && isDepth(depth)) {
                Icn = Number(Icn)
                qt = Number(qt)
                Icn = Number(Icn)
                depth = Number(depth)
                qt *= 1000 //MPa -> kPa
                let ASF = 1
                vs = 2.27 * (qt ** 0.412) * (Icn ** 0.989) * (depth ** 0.033) * ASF
            }
        }
        else if (method === 'Andrus(2007) for Pleistocene soil') {
            let qt = get(v, 'qt', null)
            // let Icn = get(v, 'Icn', null)
            let Icn = get(v, '_Ic', null) //bbb
            let depth = get(v, 'depth', null)
            if (isenum(Icn) && isenum(qt) && isDepth(depth)) {
                qt = Number(qt)
                Icn = Number(Icn)
                depth = Number(depth)
                qt *= 1000 //MPa -> kPa
                let ASF = 1.115
                vs = 2.62 * (qt ** 0.395) * (Icn ** 0.912) * (depth ** 0.124) * ASF
            }
        }

        //save vs, 各式算得非有限數者(負值之非整數次方得NaN, 0之負次方與log10(0)得Infinity)為null, 同輸入欄無效者
        v.vs = toFinNum(vs)

        return v
    })
    // console.log('ltdt[0]', ltdt[0])

    return ltdt
}


export default calcCptVelocityShear
