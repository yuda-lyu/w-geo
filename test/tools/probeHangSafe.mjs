//以子行程執行之探測腳本(供測試以逾時守住「不得懸置」): 載入指定之模組檔, 以JSON引數呼叫其預設匯出函數, 印出JSON結果
//用法: node test/tools/probeHangSafe.mjs <模組檔路徑> <函數路徑> <JSON引數陣列>
//  函數路徑: 'default' 取預設匯出; 'default.calc' 取預設匯出之calc成員
//  引數之特殊值: {"$num":"Infinity"|"-Infinity"|"NaN"} 還原為對應數值(JSON無法直接表示)
//輸出: 一行JSON; 數值之Infinity、NaN、-0 以 {"$num":...} 表示; undefined 以 {"$undef":true} 表示
//設計: 被測函數若懸置, 父行程以逾時終止本行程, 測試因此以失敗(非整個runner懸置)呈現
import path from 'path'
import { pathToFileURL } from 'url'


let rev = (k, v) => {
    if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.$num === 'string') {
        return Number(v.$num)
    }
    return v
}

let enc = (v) => {
    if (typeof v === 'number') {
        if (Number.isNaN(v)) {
            return { $num: 'NaN' }
        }
        if (v === Infinity) {
            return { $num: 'Infinity' }
        }
        if (v === -Infinity) {
            return { $num: '-Infinity' }
        }
        if (Object.is(v, -0)) {
            return { $num: '-0' }
        }
        return v
    }
    if (v === undefined) {
        return { $undef: true }
    }
    if (Array.isArray(v)) {
        return v.map(enc)
    }
    if (v !== null && typeof v === 'object') {
        let o = {}
        for (let k of Object.keys(v)) {
            o[k] = enc(v[k])
        }
        return o
    }
    return v
}

let reviveArgs = (a) => {
    if (Array.isArray(a)) {
        return a.map(reviveArgs)
    }
    if (a !== null && typeof a === 'object') {
        if (Object.keys(a).length === 1 && typeof a.$num === 'string') {
            return Number(a.$num)
        }
        let o = {}
        for (let k of Object.keys(a)) {
            o[k] = reviveArgs(a[k])
        }
        return o
    }
    return a
}

async function main() {
    let [file, fnPath, jsonArgs] = process.argv.slice(2)
    let mod = await import(pathToFileURL(path.resolve(file)).href)
    let f = mod.default
    if (fnPath && fnPath !== 'default') {
        for (let k of fnPath.split('.').slice(1)) {
            f = f[k]
        }
    }
    let args = reviveArgs(JSON.parse(jsonArgs || '[]', rev))
    let r = f(...args)
    process.stdout.write(JSON.stringify(enc(r)) + '\n')
}
main().catch((e) => {
    process.stdout.write(JSON.stringify({ $throw: String(e && e.message) }) + '\n')
})
