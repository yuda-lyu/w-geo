//套件內部之逐列計算失敗記錄函數, 不由WGeo.mjs匯出
import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'


//addRowErr, 某列計算拋錯時, 回傳該列之複本並於err欄記入失敗原因(不改傳入之列)
//原因取String(e), 字面與垂直應力計算記入err者同(如'Error: invalid PSD'); 該列已有之err(非空字串)保留於前並以', '相接, 已含相同原因者不重複
function addRowErr(dt, e) {

    //r, 欄位讀取即拋錯之列無法複製, 只留失敗原因
    let r = null
    try {
        r = { ...dt }
    }
    catch (err) {
        r = {}
    }

    //err
    let msg = String(e)
    let err0 = get(r, 'err')
    if (!isestr(err0)) {
        r.err = msg
    }
    else if (!err0.includes(msg)) {
        r.err = `${err0}, ${msg}`
    }

    return r
}


export default addRowErr
