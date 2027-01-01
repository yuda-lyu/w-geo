import map from 'lodash-es/map.js'
import dtIntrpPsdContentIso from './dtIntrpPsdContentIso.mjs'
import addRowErr from './lib/_addRowErr.mjs'


function calcIntrpPsdContentIso(ltdt, opt = {}) {

    let rs = map(ltdt, (dt) => {

        try {

            //dtIntrpPsdContentIso
            let r = dtIntrpPsdContentIso(dt, opt)

            //merge
            dt = {
                ...dt,
                ...r,
            }

        }
        catch (err) {
            dt = addRowErr(dt, err)
        }

        return dt
    })
    return rs
}


export default calcIntrpPsdContentIso
