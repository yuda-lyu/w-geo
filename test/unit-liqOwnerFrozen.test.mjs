import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import { ownerCases, runCase, pickCase, genHole, sameValue, SPT_METHODS } from './tools/liqGenReal.mjs'
import { readRenamed } from './tools/liqOldNames.mjs'


//規格(sgud/rule/rulebook.md R-LIQ-OWNER-01): 液化分析之計算邏輯依業主認可之版本(現為 1.2.78), 重構等改動之結果至多差浮點末位(相對差≤1e-9)
//凍結期望值: test/unit-liqOwnerFrozen.json, 由test/tools/liqOwnerFrozenMake.mjs以1.2.78發布版計算; 只能以業主認可之版本重產
//輸入: test/tools/liqGenReal.mjs之仿實務鑽孔合成資料(40孔給rd、40孔不給rd、5孔臨界PGA)
//比對欄位: 各方法之FS、PL、H1PL、H1、stlTS、stlIY、CRR、CSR與sv、svpUsual、svpDesign; 臨界PGA之各方法state與failurePGA

let frozen = readRenamed('test/unit-liqOwnerFrozen.json', 1480)
let mod = { calcLiquefaction, calcLiquefactionSptForCriticalPga }


describe(`unit-liqOwnerFrozen: 液化分析結果同業主認可之版本(${frozen.version}; 仿實務合成鑽孔)`, function() {

    for (let c of ownerCases()) {
        it(`${c.id}: ${c.kind} ${c.withRd ? '給' : '不給'}rd`, function() {
            let exp = frozen.cases[c.id]
            let got = pickCase(c, runCase(mod, c))
            assert.ok(exp, `缺凍結案 ${c.id}`)
            assert.deepStrictEqual(Object.keys(got).sort(), Object.keys(exp).sort(), '欄位集合')
            let bad = []
            for (let k of Object.keys(exp)) {
                assert.strictEqual(got[k].length, exp[k].length, `${k}列數`)
                exp[k].forEach((v, i) => {
                    if (!sameValue(v, got[k][i])) {
                        bad.push(`${k}[${i}]: 現行 ${JSON.stringify(got[k][i])} 凍結 ${JSON.stringify(v)}`)
                    }
                })
            }
            assert.strictEqual(bad.length, 0, `${bad.length} 處不同: ${bad.slice(0, 5).join('; ')}`)
        })
    }

})


describe(`unit-liqOwnerFrozen: 凍結案對還原之行為有鑑別力`, function() {

    //前提: 凍結值含本次回復之兩項行為之實例——缺rsat而無法計算應力之層其下仍照累計值計算; 20m內FS為''之層PL跳過(沿用其上之值), 其下仍繼續累加
    it(`含缺rsat而sv為''之層且其下層sv仍為數值; 含20m內FS為''之層PL沿用其上之值而其下再增加`, function() {
        let isNum = (v) => typeof v === 'number'
        let nMiss = 0
        let nSkip = 0
        for (let c of ownerCases().filter((x) => x.kind === 'calc')) {
            let rows = genHole(c.seed, { withRd: c.withRd })
            let cols = frozen.cases[c.id]
            if (rows.some((r, i) => r.rsat === '' && cols.sv[i] === '' && cols.sv.slice(i + 1).some(isNum))) {
                nMiss++
            }
            for (let m of SPT_METHODS) {
                let fsv = cols[`${m}-FS`]
                let pl = cols[`${m}-PL`]
                if (fsv.some((v, i) => i > 0 && v === '' && Number(rows[i].depthEnd) <= 20 && isNum(pl[i]) && pl[i] === pl[i - 1] && pl.slice(i + 1).some((x) => isNum(x) && x > pl[i]))) {
                    nSkip++
                }
            }
        }
        assert.ok(nMiss >= 5, `缺rsat而其下仍有應力之孔數 ${nMiss}`)
        assert.ok(nSkip >= 20, `PL跳過FS為''之層後再增加之(孔, 方法)數 ${nSkip}`)
    })

})
