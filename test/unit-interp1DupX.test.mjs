import assert from 'assert'
import { spawnSync } from 'child_process'
import { fileURLToPath, pathToFileURL } from 'url'
import { dirname, resolve } from 'path'
import { getCases, runQuiet, fmt } from './tools/interp1DupCases.mjs'


//規則帳本R-INTERP1-DUPX-01: 交給wsemi interp1之資料不得含相鄰重複x, 重複x沿用wsemi 1.9.108之取值, {err}依各站點既有之通道回報
//前段以現裝之wsemi斷言各站點之輸出; 後段於子行程把src對wsemi interp1之引用導向「重複x即拒收」之替身(test/tools/wsemiInterp1DupStrict.mjs)

const dirTest = dirname(fileURLToPath(import.meta.url))
const MARK = '@@interp1DupChild@@'


function runChild(stub) {
    let args = ['--import', pathToFileURL(resolve(dirTest, 'tools/registerWsemiDupStrict.mjs')).href, resolve(dirTest, 'tools/runInterp1DupChild.mjs')]
    let env = { ...process.env }
    delete env.W_GEO_WSEMI_STUB
    if (stub) {
        env.W_GEO_WSEMI_STUB = stub
    }
    let p = spawnSync(process.execPath, args, { env, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, timeout: 150000 })
    let line = String(p.stdout).split('\n').find((s) => s.startsWith(MARK))
    if (!line) {
        throw new Error(`child failed: status=${p.status}, stderr=${String(p.stderr).slice(0, 2000)}`)
    }
    return JSON.parse(line.slice(MARK.length))
}


describe(`interp1 with duplicate x`, function() {
    let cases = getCases()

    describe(`outputs under installed wsemi`, function() {
        for (let c of cases) {
            it(`should keep the output: ${c.name}`, function() {
                let { v } = runQuiet(c.run)
                assert.strict.deepStrictEqual(v, c.exp)
            })
        }
    })

    describe(`under a wsemi stand-in rejecting duplicate x`, function() {
        let strict
        let datasetErr

        before(function() {
            this.timeout(360000)
            strict = runChild()
            datasetErr = runChild('datasetErr')
        })

        it(`should never hand adjacent duplicate x to wsemi interp1`, function() {
            assert.strict.ok(strict.spy && strict.spy.calls > 100, `stand-in must be used, calls=${strict.spy && strict.spy.calls}`)
            assert.strict.deepStrictEqual(strict.spy.dupPs, [])
        })

        it(`should keep every output when wsemi rejects duplicate x`, function() {
            assert.strict.equal(Object.keys(strict.rs).length, cases.length)
            for (let c of cases) {
                assert.strict.equal(strict.rs[c.name].v, fmt(c.exp), c.name)
            }
        })

        it(`should report a whole err from wsemi through the channel of each site`, function() {
            let o = datasetErr.rs
            let e = `{ err: 'invalid ps: stand-in dataset error' }`
            //buildInterpFun: 原樣回傳{ err }
            assert.strict.equal(o['buildInterpFun stairs, no duplicate depth'].v, `[ ${e}, ${e}, ${e}, ${e} ]`)
            //intrpPsdBySize: console.log後回null(端點不經內插)
            let psd = o['intrpPsdBySize, no duplicate size']
            assert.strict.equal(psd.v, `[ 2, null, null, null ]`)
            assert.strict.ok(psd.logs.includes('invalid ps: stand-in dataset error'))
            //TS法: 記入err清單, vstr為''
            assert.strict.equal(o['TS volumetric strain, CSR>0 (no duplicate x)'].v, `{ err: [ 'invalid ps: stand-in dataset error' ], vstr: '' }`)
        })
    })

})
