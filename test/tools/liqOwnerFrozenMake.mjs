//產製unit-liqOwnerFrozen.test.mjs之凍結期望值
//期望值只能以業主認可之版本(現為 1.2.78)產生; 業主要求改變時, 先於帳本 R-LIQ-OWNER-01〈已裁示之例外〉登記
//用法(於本套件根目錄): node test/tools/liqOwnerFrozenMake.mjs <1.2.78發布包解開之 dist/w-geo.umd.js> [輸出檔=./test/unit-liqOwnerFrozen.json]
//  取法: npm pack w-geo@1.2.78 後解開, 指向其 package/dist/w-geo.umd.js
//  本程式核對該發布包之 package.json 版本, 不符即停(改用其他版本須先依帳本登記, 並一併改 OWNER_VERSION)
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { ownerCases, runCase, pickCase } from './liqGenReal.mjs'


let OWNER_VERSION = '1.2.78'


function main() {
    let [fpDist, fpOut] = process.argv.slice(2)
    if (!fpDist) {
        console.log('用法: node test/tools/liqOwnerFrozenMake.mjs <w-geo.umd.js> [輸出檔]')
        process.exit(2)
    }
    fpOut = fpOut || './test/unit-liqOwnerFrozen.json'
    let dist = path.resolve(fpDist)
    let pk = JSON.parse(fs.readFileSync(path.resolve(path.dirname(dist), '..', 'package.json'), 'utf8'))
    if (pk.name !== 'w-geo' || pk.version !== OWNER_VERSION) {
        console.log(`停止: 須為 w-geo ${OWNER_VERSION} 之發布包, 得 ${pk.name} ${pk.version}`)
        process.exit(2)
    }
    let mod = createRequire(import.meta.url)(dist)
    let cases = {}
    for (let c of ownerCases()) {
        cases[c.id] = pickCase(c, runCase(mod, c))
    }
    let out = {
        note: `以w-geo ${OWNER_VERSION}發布版對test/tools/liqGenReal.mjs之合成資料計算所得; 由test/tools/liqOwnerFrozenMake.mjs產製, 只能以業主認可之版本重產(帳本R-LIQ-OWNER-01)`,
        version: OWNER_VERSION,
        node: process.version,
        cases,
    }
    fs.writeFileSync(fpOut, JSON.stringify(out), 'utf8')
    console.log(`寫出 ${path.resolve(fpOut)} 共 ${Object.keys(cases).length} 案, ${fs.statSync(fpOut).size} bytes`)
}
main()
