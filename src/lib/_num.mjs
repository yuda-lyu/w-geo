//套件內部之opt讀取與數值判定共用函數, 不由WGeo.mjs匯出
import isenum from 'wsemi/src/isenum.mjs'
import isstr from 'wsemi/src/isstr.mjs'


//MSG_UNIT_SVSVP, opt.unitSvSvp未給而必填、或給了而無效時之訊息
let MSG_UNIT_SVSVP = `invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`


function isUnitSvSvp(v) {
    return v === 'kPa' || v === 'MPa'
}


//isFinNum, 有效數字之判定, 與wsemi之isenum(v)(未給範圍設定)等價: number時isenum即Number.isFinite(wsemi isenum之enumVal), 故number直接以Number.isFinite判定, 其餘交isenum
//供液化分析熱路徑之輸入判定(帳本R-LIQ-CLONE-01規則5: 熱路徑可寫原生寫法並註明等價), 判定為真者以Number轉值(與wsemi之cdbl同值, 見帳本R-NUM-JUDGE-01規則8)
function isFinNum(v) {
    return typeof v === 'number' ? Number.isFinite(v) : isenum(v)
}


//toFinNum, 位置參數與資料欄之數值判定: 有效數字(number或十進位字串, 見wsemi之isenum)回number, 否則回null
function toFinNum(v) {
    return isFinNum(v) ? Number(v) : null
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


//cvKpaToMpa、cvMpaToKpa, 應力sv、svp與孔隙水壓u0之單位換算: 非數字(null、'')原樣回傳, 避免乘除後變成0
function cvKpaToMpa(v) {
    return typeof v === 'number' ? v / 1000 : v
}
function cvMpaToKpa(v) {
    return typeof v === 'number' ? v * 1000 : v
}


//readUnitSvSvp, 讀opt.unitSvSvp(決定資料口徑之鍵): 給了而無效一律拋錯; 未給時required為true則拋錯, 否則取def(預設'kPa')
function readUnitSvSvp(ro, { required, def = 'kPa' }) {
    let unitSvSvp = ro.strict('unitSvSvp', null, isUnitSvSvp, `one of 'kPa', 'MPa'`)
    if (unitSvSvp === null) {
        if (required) {
            throw new Error(MSG_UNIT_SVSVP)
        }
        return def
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
    isFinNum,
    toFinNum,
    toNumOrMarker,
    cvKpaToMpa,
    cvMpaToKpa,
    readUnitSvSvp,
    readWaterLevels
}
