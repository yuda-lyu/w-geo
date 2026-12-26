import fs from 'fs'
import assert from 'assert'
import crypto from 'crypto'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionExtractErr from '../src/calcLiquefactionExtractErr.mjs'
import calcVerticalStress from '../src/calcVerticalStress.mjs'
import { runOne, firstDiff } from './tools/liqSer.mjs'
import { mapE4, rmE5 } from './tools/liqMsgMap.mjs'
import { restoreVsKept } from './tools/liqKeptVs.mjs'
import { stripDupState, takeErrLayers, isShortPga, withoutLastPga } from './tools/liqKeptOwner.mjs'
import { takeErrCalc, checkErrCalc } from './tools/liqErrCalc.mjs'
import * as G from './tools/liqGen.mjs'
import { toOldNames } from './tools/liqOldNames.mjs'


//規格(Gitea #232, 加速calcLiquefactionSptForCriticalPga之內部複製與共用計算):
//  S1 同一輸入, 各公開函數之輸出與1.2.49逐字相同(鍵次序、浮點值、訊息字串), 拋錯之名稱與訊息、console輸出亦同
//  S2 公開函數不修改呼叫端之輸入; 唯calcLiquefactionSptForCriticalPga於1.2.49即會就地補齊各層之FC、rd、rsat、N60、soilClassification且回傳之ltdt即呼叫端之層物件, 此行為不變(與1.2.49之呼叫後狀態逐字相同)
//期望值: test/unit-liquefactionFrozen.json, 以1.2.49之src對test/tools/liqGen.mjs之合成輸入(固定種子)計算後凍結(test/tools/liqFrozenMake.mjs), 非以改後之程式碼產製
//比對: 序列化「呼叫後之輸入 + 輸出」(test/tools/liqSer.mjs之ser), 含物件同一性, 故輸出與輸入是否共用物件亦在比對內
//注意: 浮點冪運算(**)之末位依JS引擎而定, 凍結值所用之Node版本記於JSON之node欄; 換引擎後若僅末位不同, 以1.2.49之src於新引擎重產(勿以改後之程式碼重產; 下列pgaBad之雜湊亦同)
//
//例外(裁示之行為改變, 排程第1070項b輪批1; 期望值由凍結值或1.2.49之src導出, json不重產):
//  E1(V20) getMw、getPGA於拋錯前不再console.log輸入值: 期望console=凍結值去掉此4種列
//  E2(K3例外) unitSvSvp給了而無效即於入口拋錯: 下列unitBad之種子其輸入unitSvSvp='xx', 期望拋固定訊息、無console、不修改輸入
//  E3(K3) pgaMax、pgaSlice非正數視同未給: 下列pgaBad之種子, 期望=1.2.49之src跑「刪除該鍵之同一輸入」所得(state與console之sha256, console再依E1去列)
//  E4(V19/V20, 排程第1070項b輪批2b) 非液化函數之錯誤訊息改為固定句型且不帶輸入值, 其文字傳遞進液化之輸出(state、err、console)隨之改變, 數值與其餘文字不變; 期望由凍結值依test/tools/liqMsgMap.mjs之mapE4導出(對應之訊息見該檔檔頭), json不重產
//  E5(V20, 排程第1070項b輪批3) calcLiquefaction指定不存在之方法時, 拋錯前不再console.log回顯分析種類與方法名: 期望console=凍結值經liqMsgMap.mjs之rmE5去掉該列(拋錯本身不變); pgaBad種子12之console雜湊同此改為去列後之值(見下)
//比對前之還原(非例外, 全部案一律適用): calcVerticalStress無法計算之層, 本版保留其err且MPa輸出之''維持'', 此兩項以test/tools/liqKeptVs.mjs自現行輸出還原後, 與凍結值逐字比對(數值與''之位置同1.2.49); 各案還原之筆數以下列nKept釘住
//使用者2026-12-26核准之改動(帳本R-LIQ-OWNER-01〈已裁示之例外〉, json不重產): dtRes新增errLayers、臨界PGA之提示不重複加註深度、臨界PGA之上限, 以test/tools/liqKeptOwner.mjs還原或由凍結值導出後逐字比對; 各案筆數以下列nOwner釘住

//臨界PGA之新增鍵err(使用者2026-12-26, 帳本R-LIQ-OWNER-01〈已裁示之例外〉; 1.2.49無此鍵, json不重產): ltdtRes各列與ltdtResp之err以test/tools/liqErrCalc.mjs核對其值後移除, 其餘仍與凍結值逐字比對


let rmV20 = (s) => s.split('\n').filter((l) => !/^log:('rows\[0\]\.PGA' |'opt\.PGA' |'rows\[0\]\.Mw' |'opt\.Mw' )/.test(l)).join('\n')

let sha = (s) => crypto.createHash('sha256').update(s).digest('hex')

let msgUnitSvSvp = `Error:invalid opt.unitSvSvp: must be one of 'kPa', 'MPa'`

let unitBad = [1, 6, 11, 13, 18, 24]

let pgaBad = {
    4: { key: 'pgaSlice', state: '95347fc8949758a0559434696b2b91edef607d19ceb6b94b461460c31b21c24a', logs: 'ca808f3b3417dc4bd57762006843eb12447544954f75e82485cd6b5bfb2ee613' },
    10: { key: 'pgaMax', state: '5d9bda433b93c21330f03267d243ec8ffb229f3c79dad97ca57ba05490d20766', logs: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
    //種子12之logs(E5): 原凍結雜湊為8b0b9e884366681e0f45d882e9609eafedccb14e332b5c6c239fae2ab88943b8(200列, 其中100列為E5之列); 以批3前之src重現該雜湊相同後, 經rmE5去列所得之雜湊如下(批3)
    12: { key: 'pgaSlice', state: '097b2a553663cd4b767c3edc0ad051841e01abccc9b7a6c72c86a80776163d31', logs: 'de1613f4c3575a66cddb1eda2e1cc25589f20f84a181c600d0ff6ab2262676b0' },
}


let defs = {
    critical: { f: calcLiquefactionSptForCriticalPga, gen: G.genCriticalPga, call: (f, a) => f(...a) },
    spt: { f: calcLiquefactionSpt, gen: G.genSpt, call: (f, a) => f(...a) },
    calcSpt: { f: calcLiquefaction, gen: G.genCalcSpt, call: (f, a) => f.calc(...a) },
    calcCpt: { f: calcLiquefaction, gen: G.genCalcCpt, call: (f, a) => f.calc(...a) },
    extractErr: { f: calcLiquefactionExtractErr, gen: G.genExtractErr, call: (f, a) => f(...a) },
    vstress: { f: calcVerticalStress, gen: G.genVerticalStress, call: (f, a) => f(...a) },
}


//各案由liqKeptVs還原之筆數[移除err訊息之層數, ''改為0之欄數]; 未列之案須為[0, 0](不經任何還原)
//保留項若退化(MPa之錯誤層由''變回0、err訊息消失)或還原到他處, 還原後仍可能與凍結值相同, 故以筆數擋
let nKept = {
    'spt:6': [3, 0],
    'spt:8': [2, 0],
    'spt:64': [3, 0],
    'calcSpt:3': [8, 0],
    'calcSpt:6': [5, 0],
    'vstress:1': [2, 0],
    'vstress:2': [10, 0],
    'vstress:4': [1, 3],
    'vstress:5': [1, 2],
    'vstress:9': [9, 25],
    'vstress:10': [1, 0],
}


//臨界PGA各案[凍結值去除重複深度之筆數, 是否以略小之上限執行]; 未列之案須為[0, false]
let nOwner = {
    2: [0, true],
    5: [2, false],
    9: [6, false],
    15: [2, true],
    16: [0, true],
    29: [0, true],
}


describe(`液化分析之結果與1.2.49凍結值逐字相同`, function() {

    let fz = JSON.parse(fs.readFileSync('./test/unit-liquefactionFrozen.json', 'utf8'))

    it(`凍結值涵蓋各函數(每函數至少1案)`, function() {
        for (let k of Object.keys(defs)) {
            assert.ok(fz.cases.some((c) => c.fn === k), `凍結值缺函數 ${k}`)
        }
        for (let k of Object.keys(nKept)) {
            assert.ok(fz.cases.some((c) => `${c.fn}:${c.seed}` === k), `nKept之 ${k} 不在凍結值`)
        }
    })

    for (let c of fz.cases) {
        let d = defs[c.fn]
        it(`${c.fn} seed=${c.seed} [${c.covers.join(' ')}]`, function() {
            let g = d.gen(c.seed)

            //E2: unitSvSvp無效於入口拋固定訊息
            if (c.fn === 'critical' && unitBad.includes(c.seed)) {
                assert.ok(g.args[2].unitSvSvp === 'xx', `seed ${c.seed} 之輸入unitSvSvp不是'xx', unitBad清單失效`)
                let r = toOldNames(runOne(d.f, d.call, g.args))
                assert.ok(r.err === msgUnitSvSvp, `拋錯不符: ${r.err}`)
                assert.ok(r.logs === '', `console應無輸出`)
                assert.ok(r.modified === false, `拋錯前不應修改輸入`)
                return
            }

            //E3: 非正之pgaMax、pgaSlice視同未給, 跑完才刪該鍵再序列化, 應與1.2.49跑刪鍵後之輸入逐字相同
            if (c.fn === 'critical' && pgaBad[c.seed]) {
                let e = pgaBad[c.seed]
                assert.ok(!(Number(g.args[2][e.key]) > 0) && g.args[2][e.key] !== undefined, `seed ${c.seed} 之${e.key}不是非正值, pgaBad清單失效`)
                let errs = null
                let r = toOldNames(runOne(d.f, (f, a) => {
                    let out = f(...a)
                    delete a[2][e.key]
                    errs = takeErrCalc(out)
                    return out
                }, g.args))
                assert.ok(r.err === null, `不應拋錯: ${r.err}`)
                checkErrCalc(errs, d.gen(c.seed).args)
                assert.ok(sha(r.state) === e.state, `輸出或呼叫後之輸入與1.2.49(刪鍵後)不同`)
                assert.ok(sha(r.logs) === e.logs, `console輸出與1.2.49(刪鍵後)不同`)
                return
            }

            let tally = { err: 0, zero: 0, dup: 0 }
            let short = c.fn === 'critical' && isShortPga(g.args[2].pgaMax, g.args[2].pgaSlice)
            let errs = null
            let r = toOldNames(runOne(d.f, (f, a) => {
                let out = short ? withoutLastPga((t) => d.call(f, t), a) : d.call(f, a)
                if (c.fn === 'spt') {
                    assert.ok(typeof takeErrLayers(out.dtRes) === 'string', `dtRes須有errLayers`)
                }
                if (c.fn === 'critical') {
                    errs = takeErrCalc(out)
                }
                return restoreVsKept(c.fn, a, out, tally)
            }, g.args))
            if (errs !== null) {
                checkErrCalc(errs, d.gen(c.seed).args)
            }
            let logs = mapE4(rmE5(rmV20(c.logs)))
            let cstate = mapE4(c.state)
            if (c.fn === 'critical') {
                cstate = stripDupState(cstate, r.state, tally)
                assert.deepStrictEqual([tally.dup, short], nOwner[c.seed] || [0, false], `導出之筆數不符: dup=${tally.dup} short=${short}`)
            }
            let cerr = mapE4(c.err)

            //S1: 輸出(與呼叫後之輸入)逐字相同(E4之訊息文字除外)
            assert.ok(r.state === cstate, `輸出或呼叫後之輸入與1.2.49不同 ${r.state === cstate ? '' : firstDiff(cstate, r.state)}`)

            //S1: 拋錯之名稱與訊息相同(E4之訊息文字除外)
            assert.ok(r.err === cerr, `拋錯與1.2.49不同: 1.2.49[${c.err}] 現[${r.err}]`)

            //S1: console輸出相同(E1之4種列除外)
            assert.ok(r.logs === logs, `console輸出與1.2.49不同 ${r.logs === logs ? '' : firstDiff(logs, r.logs)}`)

            //還原之筆數: 保留項只在此11案出現, 且各案之數量固定
            assert.deepStrictEqual([tally.err, tally.zero], nKept[`${c.fn}:${c.seed}`] || [0, 0], `還原之筆數不符: err=${tally.err} zero=${tally.zero}`)

            //S2: 輸入是否被修改與1.2.49相同, 且除calcLiquefactionSptForCriticalPga外皆不修改輸入
            assert.ok(r.modified === c.modified, `輸入是否被修改與1.2.49不同: 1.2.49[${c.modified}] 現[${r.modified}]`)
            if (c.fn !== 'critical') {
                assert.ok(r.modified === false, `${c.fn} 修改了呼叫端之輸入`)
            }
        })
    }

})
