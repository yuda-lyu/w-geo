import isenum from 'wsemi/src/isenum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


function estmRelativeDensity(rd, rdMin, rdMax, opt = {}) {
    //rd, 乾單位重(kN/m3)

    //ro
    let ro = getOptReader('w-geo estmRelativeDensity', opt)

    //checkLimit
    let checkLimit = ro('checkLimit', true, isbol)

    //check rd
    if (!isenum(rd)) {
        throw new Error(`invalid rd: must be a valid number`)
    }
    rd = Number(rd)

    //check rdMin
    if (!isenum(rdMin)) {
        throw new Error(`invalid rdMin: must be a valid number`)
    }
    rdMin = Number(rdMin)

    //check rdMax
    if (!isenum(rdMax)) {
        throw new Error(`invalid rdMax: must be a valid number`)
    }
    rdMax = Number(rdMax)

    //check rdMin > rdMax
    if (checkLimit && rdMin > rdMax) {
        throw new Error(`invalid rdMin: must be <= rdMax`)
    }

    //check rd < rdMin
    if (checkLimit && rd < rdMin) {
        throw new Error(`invalid rd: must be >= rdMin`)
    }

    //check rd > rdMax
    if (checkLimit && rd > rdMax) {
        throw new Error(`invalid rd: must be <= rdMax`)
    }

    //dr1, dr2
    let dr1 = rdMax * (rd - rdMin)
    let dr2 = rd * (rdMax - rdMin)

    //Dr, 相對密度(%)
    let Dr = null
    if (dr2 > 0) {

        //Dr
        Dr = dr1 / dr2 * 100

        //因試驗誤差, 可能出現小於0或大於100
        Dr = Math.max(Dr, 0)
        Dr = Math.min(Dr, 100)

    }

    //r
    let r = {
        rd,
        rdMin,
        rdMax,
        Dr,
    }

    return r
}


export default estmRelativeDensity
