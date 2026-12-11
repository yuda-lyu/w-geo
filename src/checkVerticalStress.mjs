import isenum from 'wsemi/src/isenum.mjs'
import isestr from 'wsemi/src/isestr.mjs'


function checkVerticalStress(v, depth, unit, lable = '') {

    //check v
    if (!isenum(v)) {
        throw new Error(`invalid v: must be a valid number`)
    }
    v = Number(v)

    //check depth
    if (!isenum(depth)) {
        throw new Error(`invalid depth: must be a valid number`)
    }
    depth = Number(depth)

    //check unit
    if (unit !== 'kPa' && unit !== 'MPa') {
        throw new Error(`invalid unit: must be one of 'kPa', 'MPa'`)
    }

    //最大最小單位重
    let rmin = 2 //kN/m3, 若最小飽和單位重12, 扣水單位重9.81, 最小乾單位重至少要低於2
    let rmax = 25 //kN/m3

    //最大最小應力
    let vmin = rmin * depth //kPa
    let vmax = rmax * depth //kPa

    //unit
    if (unit === 'MPa') {
        vmin /= 1000
        vmax /= 1000
    }

    //lable
    if (!isestr(lable)) {
        lable = `v`
    }

    //check
    if (v < vmin) {
        throw new Error(`invalid ${lable}: must be >= the minimum vertical stress at the depth`)
    }
    if (v > vmax) {
        throw new Error(`invalid ${lable}: must be <= the maximum vertical stress at the depth`)
    }

}


export default checkVerticalStress
