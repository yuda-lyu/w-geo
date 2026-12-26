import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import cstr from 'wsemi/src/cstr.mjs'


function calcLiquefactionAddErr(dt, err) {

    //to string
    if (!isstr(err)) {
        try {
            err = err.toString()
        }
        catch (e) {}
    }
    if (!isstr(err)) {
        try {
            err = cstr(err)
        }
        catch (e) {}
    }

    //check
    if (!isestr(err)) {
        dt.err = ''
        return dt
    }

    //_err, 既有之err非文字且非陣列者視為空字串, 同液化分析對輸入列err之處置(帳本R-LIQ-OWNER-01〈已裁示之例外〉)
    let _err = get(dt, 'err', '')
    if (!isstr(_err) && !Array.isArray(_err)) {
        _err = ''
    }

    //merge
    if (_err === '') {
        _err = err
    }
    else {
        _err += `; ${err}`
    }

    //save
    dt.err = _err

    return dt
}


export default calcLiquefactionAddErr
