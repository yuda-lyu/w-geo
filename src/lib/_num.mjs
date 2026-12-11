//套件內部之opt讀取與數值判定共用函數, 不由WGeo.mjs匯出
import isenum from 'wsemi/src/isenum.mjs'
import isstr from 'wsemi/src/isstr.mjs'


//MSG_UNIT_SVSVP, opt.unitSvSvp未給而必填、或給了而無效時之訊息
let MSG_UNIT_SVSVP = `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`


function isUnitSvSvp(v) {
    return v === 'kPa' || v === 'MPa'
}


//toFinNum, 位置參數與資料欄之數值判定: 有效數字(number或十進位字串, 見wsemi之isenum)回number, 否則回null
function toFinNum(v) {
    return isenum(v) ? Number(v) : null
}


//toNumOrMarker, 同時收數值與字串標記(如'NP')之欄位: 有效數字回{ num }, 其餘字串原樣回{ marker }, 其他回null
function toNumOrMarker(v) {
    let num = toFinNum(v)
    if (num !== null) {
        return { num }
    }
    if (isstr(v)) {
        return { marker: v }
    }
    return null
}


//readUnitSvSvp, 讀opt.unitSvSvp(決定資料口徑之鍵): 給了而無效一律拋錯; 未給時required為true則拋錯, 否則取'kPa'
function readUnitSvSvp(ro, { required }) {
    let unitSvSvp = ro.strict('unitSvSvp', null, isUnitSvSvp, `one of 'kPa', 'MPa'`)
    if (unitSvSvp === null) {
        if (required) {
            throw new Error(MSG_UNIT_SVSVP)
        }
        return 'kPa'
    }
    return unitSvSvp
}


//readWaterLevels, 讀opt.waterLevelUsual與opt.waterLevelDesign(m): 未給或非有效數字取0, 有效者轉數值
function readWaterLevels(ro) {
    let waterLevelUsual = ro.num('waterLevelUsual', 0)
    let waterLevelDesign = ro.num('waterLevelDesign', 0)
    return {
        waterLevelUsual,
        waterLevelDesign,
    }
}


export {
    toFinNum,
    toNumOrMarker,
    readUnitSvSvp,
    readWaterLevels
}
