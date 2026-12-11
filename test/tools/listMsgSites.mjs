//列出src下「錯誤訊息站點」(throw new Error、err/errs.push、kpErr[...]=字面值), 每站一行: 檔:行 \t 種類 \t 訊息運算式 \t 插值運算式
//用法: node test/tools/listMsgSites.mjs [src目錄, 預設./src] [--all(含液化與垂直應力, 預設排除)]
//供規則帳本R-MSG-V19-01之盤點: 訊息不得帶輸入值(插值僅限名稱或索引, 見test/unit-messages.test.mjs之NAME_EXPRS)
import fs from 'fs'
import path from 'path'
import { scanMsgSites } from './scanThrowMsg.mjs'


let args = process.argv.slice(2)
let all = args.includes('--all')
let dir = args.find((v) => !v.startsWith('--')) || 'src'
let excl = /^(calcLiquefaction.*|calcVerticalStress)\.mjs$/

let nFiles = 0
let nSites = 0
let walk = (d) => {
    for (let f of fs.readdirSync(d).sort()) {
        let p = path.join(d, f)
        if (fs.statSync(p).isDirectory()) {
            walk(p)
        }
        else if (f.endsWith('.mjs') && (all || !excl.test(f))) {
            nFiles++
            let src = fs.readFileSync(p, 'utf8')
            for (let s of scanMsgSites(src)) {
                nSites++
                console.log(`${path.relative('.', p).replace(/\\/g, '/')}:${s.line}\t${s.kind}\t${s.arg.replace(/\s+/g, ' ')}\t${JSON.stringify(s.exprs)}`)
            }
        }
    }
}
walk(dir)
console.log(`files ${nFiles} sites ${nSites}`)
