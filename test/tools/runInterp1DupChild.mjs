//子行程入口: 跑完interp1DupCases之案例, 以標記行輸出JSON{ rs: { [name]: { v, logs } }, spy }
//用法: node --import ./test/tools/registerWsemiDupStrict.mjs ./test/tools/runInterp1DupChild.mjs
import { getCases, runQuiet, fmt } from './interp1DupCases.mjs'


const MARK = '@@interp1DupChild@@'

let rs = {}
for (let c of getCases()) {
    try {
        let r = runQuiet(c.run)
        rs[c.name] = { v: fmt(r.v), logs: r.logs }
    }
    catch (err) {
        rs[c.name] = { v: 'THROW ' + String(err), logs: '' }
    }
}
process.stdout.write(MARK + JSON.stringify({ rs, spy: globalThis.__interp1DupSpy || null }) + '\n')
