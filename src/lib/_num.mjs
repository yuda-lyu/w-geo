//套件內部之opt讀取共用函數, 不由WGeo.mjs匯出


//MSG_UNIT_SVSVP, opt.unitSvSvp未給而必填、或給了而無效時之訊息
let MSG_UNIT_SVSVP = `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`


function isUnitSvSvp(v) {
    return v === 'kPa' || v === 'MPa'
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
    readUnitSvSvp,
    readWaterLevels
}
