import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import isestr from 'wsemi/src/isestr.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import interp1 from 'wsemi/src/interp1.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readWaterLevels } from './lib/_num.mjs'
import buildSvsAndSvps from './buildSvsAndSvps.mjs'
import { intrpDefSvSvp } from './intrpDefParam.mjs'


function buildIntrpSvSvp(ed, depth) {

    //check depth=0
    let rsv0 = get(ed, 'svs.0', null)
    let dsv0 = get(rsv0, '0', null)
    if (dsv0 > 0) {
        ed.svs = [
            [0, 0],
            ...ed.svs,
        ]
    }
    let rsvp0 = get(ed, 'svps.0', null)
    let dsvp0 = get(rsvp0, '0', null)
    if (dsvp0 > 0) {
        ed.svps = [
            [0, 0],
            ...ed.svps,
        ]
    }

    //interp1
    let _sv = interp1(ed.svs, depth)

    //check
    if (get(_sv, 'err')) {
        console.log(_sv.err, 'depth', depth, 'ed.svs', ed.svs)
        throw new Error('無法建構內插垂直總應力函數')
    }

    //interp1
    let _svp = interp1(ed.svps, depth)

    //check
    if (get(_svp, 'err')) {
        console.log(_svp.err, 'depth', depth, 'ed.svps', ed.svps)
        throw new Error('無法建構內插垂直有效應力函數')
    }

    //interp1
    let _rd = interp1(ed.rds, depth)

    //check
    if (get(_rd, 'err')) {
        console.log(_rd.err, 'depth', depth, 'ed.rds', ed.rds)
        throw new Error('無法建構內插乾單位重函數')
    }

    //interp1
    let _rsat = interp1(ed.rsats, depth)

    //check
    if (get(_rsat, 'err')) {
        console.log(_rsat.err, 'depth', depth, 'ed.rsats', ed.rsats)
        throw new Error('無法建構內插乾單位重函數')
    }

    return {
        sv: _sv,
        svp: _svp,
        rd: _rd,
        rsat: _rsat,
    }
}


function calcEstmVerticalStress(ltdt, opt = {}) {

    //ro
    let ro = getOptReader('w-geo calcEstmVerticalStress', opt)

    //keyDepth
    let keyDepth = ro('keyDepth', 'depth', isestr)

    //keyDepthStart
    let keyDepthStart = ro('keyDepthStart', 'depthStart', isestr)

    //keyDepthEnd
    let keyDepthEnd = ro('keyDepthEnd', 'depthEnd', isestr)

    //keyRd
    let keyRd = ro('keyRd', 'rd', isestr)

    //keyRsat
    let keyRsat = ro('keyRsat', 'rsat', isestr)

    //waterLevelUsual, waterLevelDesign
    let { waterLevelUsual, waterLevelDesign } = readWaterLevels(ro)

    //buildSvsAndSvps
    let ed = buildSvsAndSvps(ltdt, {
        keyDepth,
        keyDepthStart,
        keyDepthEnd,
        keyRd,
        keyRsat,
        waterLevelUsual,
        waterLevelDesign,
    })
    // console.log('ed', ed)

    //intrp
    let intrp = (depth) => {
        if (iseobj(ed)) {
            return buildIntrpSvSvp(ed, depth)
        }
        else {
            let r = intrpDefSvSvp(depth)
            r = {
                ...r,
                [keyRd]: null,
                [keyRsat]: null,
            }
            return r
        }
    }

    //bIntrpSvSvp
    let bIntrpSvSvp = isfun(intrp)

    //rs
    let rs = map(ltdt, (dt) => {

        //rd(kN/m3)
        let rd = get(dt, keyRd)

        //rsat(kN/m3)
        let rsat = get(dt, keyRsat)

        //sv(kN/m2)
        let sv = get(dt, 'sv')

        //svp(kN/m2)
        let svp = get(dt, 'svp')

        //check
        if ((!isnum(sv) || !isnum(svp)) && bIntrpSvSvp) {

            //depth
            let depth = get(dt, keyDepth)

            //check
            if (isnum(depth)) {

                //cdbl
                depth = cdbl(depth)

                //intrp
                let r = intrp(depth)
                sv = r.sv
                svp = r.svp
                rd = r.rd
                rsat = r.rsat

                //check
                if (!isnum(sv)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插垂直總應力')
                }

                //check
                if (!isnum(svp)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插垂直有效應力')
                }

                //check
                if (!isnum(rd)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插乾單位重')
                }

                //check
                if (!isnum(rsat)) {
                    console.log('dt', dt)
                    console.log('keyDepth', keyDepth)
                    console.log('r', r)
                    console.log('無法內插飽和單位重')
                }

            }

        }

        //merge
        dt = {
            ...dt,
            [keyRd]: rd,
            [keyRsat]: rsat,
            sv,
            svp,
        }

        return dt
    })

    return rs
}


export { buildIntrpSvSvp } //內部函數, 只供單元測試, 不經WGeo.mjs公開
export default calcEstmVerticalStress
