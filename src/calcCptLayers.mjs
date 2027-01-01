import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import isNumber from 'lodash-es/isNumber.js'
import dig from 'wsemi/src/dig.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import cint from 'wsemi/src/cint.mjs'
import haskey from 'wsemi/src/haskey.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { getIcInfor } from './_cpt.mjs'
import { getSoilGroupByKV, getSoilGroupsIc, getSoilGroupsIcn, getSoilGroupsT4, getSoilGroupsT6, getSoilGroupsT9 } from './_soilGroup.mjs'
import { simplifyRobertson1986, simplifyRobertson1990, simplifyRobertson2009, simplifyRamsey } from './calcCptClassify.mjs'
import calcDepthStartEndByDepth from './calcDepthStartEndByDepth.mjs'
import calcLayersByMerge from './calcLayersByMerge.mjs'


//soilGroupsIc, soilGroupsIcn, soilGroupsT4, soilGroupsT6, soilGroupsT9
let soilGroupsIc = getSoilGroupsIc()
let soilGroupsIcn = getSoilGroupsIcn()
let soilGroupsT4 = getSoilGroupsT4()
let soilGroupsT6 = getSoilGroupsT6()
let soilGroupsT9 = getSoilGroupsT9()


function getKpSoilGroupsTn() {
    return { soilGroupsIc, soilGroupsIcn, soilGroupsT4, soilGroupsT6, soilGroupsT9 }
}


function genLayer(ltdt, opt = {}) {

    //check ltdt
    if (size(ltdt) === 0) {
        return []
    }

    //ro
    let ro = getOptReader('w-geo genLayer', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //depthStartMin, 無效視為未給
    let depthStartMin = ro.num('depthStartMin', null)

    //depthEndMax, 無效視為未給
    let depthEndMax = ro.num('depthEndMax', null, { use: 'nonnegative' })

    //keyType
    let keyType = ro('keyType', 'type', isestr)

    //getType
    let getType = ro('getType', null, isfun)

    //keyInd
    let keyInd = ro('keyInd', 'ind', isestr)

    //calcDepthStartEndByDepth
    ltdt = calcDepthStartEndByDepth(ltdt, opt)

    //layers
    let layers = []
    each(ltdt, (v, k) => {

        //depthStart
        let depthStart = get(v, keyDepthStart, null)
        if (!isnum(depthStart)) {
            throw new Error(`invalid depthStart: must be a valid number`)
        }
        depthStart = cdbl(depthStart)

        //depthEnd
        let depthEnd = get(v, keyDepthEnd, null)
        if (!isnum(depthEnd)) {
            throw new Error(`invalid depthEnd: must be a valid number`)
        }
        depthEnd = cdbl(depthEnd)

        //check depthStartMin
        if (isNumber(depthStartMin)) {
            depthStart = Math.max(depthStart, depthStartMin)
        }

        //check depthEndMax
        if (isNumber(depthEndMax)) {
            depthEnd = Math.min(depthEnd, depthEndMax)
        }

        //depth
        let depth = (depthStart + depthEnd) / 2

        //type
        let type = get(v, keyType, null)
        // console.log(k, v, 'type1', type)

        //getType
        if (isfun(getType)) {
            type = getType(v, k)
        }
        // console.log(k, v, 'type2', type)

        //check
        if (isestr(type)) {

            //push
            layers.push({
                [keyDepth]: depth,
                [keyDepthStart]: depthStart,
                [keyDepthEnd]: depthEnd,
                [keyType]: type,
                [keyInd]: k,
            })

        }
        else {
            // console.log('no-type', k, v)
        }

    })

    return layers
}


function calcCptLayer(ltdt, method, opt = {}) {

    //ro, opt非一般物件時不得因展開而使其鍵生效
    let ro = getOptReader('w-geo calcCptLayer', opt)
    let optBase = ro.opt === 'object' ? opt : {}

    //gfIc
    let gfIc = (key) => {

        //icis
        let icis = getIcInfor()

        //check
        if (key !== 'Ic' && key !== 'Icn') {
            throw new Error(`invalid key: must be one of 'Ic', 'Icn'`)
        }

        //optGenLayer
        let optGenLayer = {
            ...optBase,
            getType: (dt, kdt) => {
                let Ic = get(dt, key, '')
                let type = ''
                if (!isenum(Ic)) {
                    return type //非有效數字(含null、空字串與未給)不歸入任何分類, 否則與門檻比較時會被當成0
                }
                each(icis, (ici) => {
                    if (Ic < ici.max) {
                        type = `${key}(${dig(ici.min, 2)}-${dig(ici.max, 2)})`
                        return false //跳出
                    }
                })
                return type
            },
        }

        //rs
        let rs = genLayer(ltdt, optGenLayer)

        return rs
    }

    //gfRobertson1986
    let gfRobertson1986 = (T) => {

        //check
        if (T !== 'T4' && T !== 'T6') {
            throw new Error(`invalid T: must be one of 'T4', 'T6'`)
        }

        //numOfType
        let n = T.replace('T', '')
        let numOfType = cint(n)

        //keyName
        let keyName = ''
        if (T === 'T4') {
            keyName = 'nameEngineeringEng'
        }
        else {
            keyName = 'nameEng'
        }

        //optGenLayer
        let optGenLayer = {
            ...optBase,
            getType: (dt, kdt) => {
                // console.log(dt, kdt)

                //iRobFrQt, iRobBqQt
                let iRobFrQt = get(dt, 'iRobFrQt', '')
                let iRobBqQt = get(dt, 'iRobBqQt', '')

                //type
                let type = ''
                try {

                    //simplifyRobertson1986
                    let engineeringSoilGroupKey = simplifyRobertson1986(iRobFrQt, iRobBqQt, { numOfType })

                    //nameEngineeringEng
                    type = getSoilGroupByKV('key', engineeringSoilGroupKey, keyName)

                }
                catch (err) {
                    console.log(err)
                }

                return type
            },
        }

        //rs
        let rs = genLayer(ltdt, optGenLayer)

        return rs
    }

    //gfRobertson1990
    let gfRobertson1990 = (T) => {

        //check
        if (T !== 'T4' && T !== 'T6') {
            throw new Error(`invalid T: must be one of 'T4', 'T6'`)
        }

        //numOfType
        let n = T.replace('T', '')
        let numOfType = cint(n)

        //keyName
        let keyName = ''
        if (T === 'T4') {
            keyName = 'nameEngineeringEng'
        }
        else {
            keyName = 'nameEng'
        }

        //optGenLayer
        let optGenLayer = {
            ...optBase,
            getType: (dt, kdt) => {
                // console.log(dt, kdt)

                //iRobFrQt, iRobBqQt
                let iRobFrQt = get(dt, 'iRobFrQt', '')
                let iRobBqQt = get(dt, 'iRobBqQt', '')

                //type
                let type = ''
                try {

                    //simplifyRobertson1990
                    let engineeringSoilGroupKey = simplifyRobertson1990(iRobFrQt, iRobBqQt, { numOfType })

                    //nameEngineeringEng
                    type = getSoilGroupByKV('key', engineeringSoilGroupKey, keyName)

                }
                catch (err) {
                    console.log(err)
                }

                return type
            },
        }

        //rs
        let rs = genLayer(ltdt, optGenLayer)

        return rs
    }

    //gfRobertson2009
    let gfRobertson2009 = (T) => {

        //check
        if (T !== 'T4' && T !== 'T6') {
            throw new Error(`invalid T: must be one of 'T4', 'T6'`)
        }

        //numOfType
        let n = T.replace('T', '')
        let numOfType = cint(n)

        //keyName
        let keyName = ''
        if (T === 'T4') {
            keyName = 'nameEngineeringEng'
        }
        else {
            keyName = 'nameEng'
        }

        //optGenLayer
        let optGenLayer = {
            ...optBase,
            getType: (dt, kdt) => {
                // console.log(dt, kdt)

                //iRobFrQtn, iRobBqQtn
                let iRobFrQtn = get(dt, 'iRobFrQtn', '')
                let iRobBqQtn = get(dt, 'iRobBqQtn', '')

                //type
                let type = ''
                try {

                    //simplifyRobertson2009
                    let engineeringSoilGroupKey = simplifyRobertson2009(iRobFrQtn, iRobBqQtn, { numOfType })

                    //nameEngineeringEng
                    type = getSoilGroupByKV('key', engineeringSoilGroupKey, keyName)

                }
                catch (err) {
                    console.log(err)
                }

                return type
            },
        }

        //rs
        let rs = genLayer(ltdt, optGenLayer)

        return rs
    }

    //gfRamsey
    let gfRamsey = (T) => {

        //check
        if (T !== 'T4' && T !== 'T6') {
            throw new Error(`invalid T: must be one of 'T4', 'T6'`)
        }

        //numOfType
        let n = T.replace('T', '')
        let numOfType = cint(n)

        //keyName
        let keyName = ''
        if (T === 'T4') {
            keyName = 'nameEngineeringEng'
        }
        else {
            keyName = 'nameEng'
        }

        //optGenLayer
        let optGenLayer = {
            ...optBase,
            getType: (dt, kdt) => {
                // console.log(dt, kdt)

                //iRamFrQt, iRamBqQt
                let iRamFrQt = get(dt, 'iRamFrQt', '')
                let iRamBqQt = get(dt, 'iRamBqQt', '')

                //type
                let type = ''
                try {

                    //simplifyRamsey
                    let engineeringSoilGroupKey = simplifyRamsey(iRamFrQt, iRamBqQt, { numOfType })

                    //nameEngineeringEng
                    type = getSoilGroupByKV('key', engineeringSoilGroupKey, keyName)

                }
                catch (err) {
                    console.log(err)
                }

                return type
            },
        }

        //rs
        let rs = genLayer(ltdt, optGenLayer)

        return rs
    }

    //kp
    let kp = {
        Ic: () => {
            return gfIc('Ic')
        },
        Icn: () => {
            return gfIc('Icn')
        },
        Robertson1986T6: () => {
            return gfRobertson1986('T6')
        },
        Robertson1986T4: () => {
            return gfRobertson1986('T4')
        },
        Robertson1990T6: () => {
            return gfRobertson1990('T6')
        },
        Robertson1990T4: () => {
            return gfRobertson1990('T4')
        },
        Robertson2009T6: () => {
            return gfRobertson2009('T6')
        },
        Robertson2009T4: () => {
            return gfRobertson2009('T4')
        },
        RamseyT6: () => {
            return gfRamsey('T6')
        },
        RamseyT4: () => {
            return gfRamsey('T4')
        },
    }

    //check
    if (!haskey(kp, method)) {
        throw new Error(`invalid method: must be a supported method name`)
    }

    //rs
    let gf = kp[method]
    let rs = gf()

    //calcLayersByMerge
    rs = calcLayersByMerge(rs, opt)

    return rs
}


function calcCptLayers(ltdt, methods, opt = {}) {

    //methods
    if (isestr(methods)) {
        methods = [methods]
    }
    if (!isearr(methods)) {
        throw new Error(`invalid methods: must be a method name or a non-empty array of method names`)
    }

    //rrs
    let rrs = map(methods, (method) => {
        let rs = calcCptLayer(ltdt, method, opt)
        return {
            method,
            ltdt: rs,
        }
    })
    // console.log('rrs', rrs)

    return rrs
}


export {
    getKpSoilGroupsTn,
    genLayer,
    calcLayersByMerge,
    calcCptLayer,
    calcCptLayers
}
export default { //整合輸出預設得要有default
    getKpSoilGroupsTn,
    genLayer,
    calcLayersByMerge,
    calcCptLayer,
    calcCptLayers,
}
