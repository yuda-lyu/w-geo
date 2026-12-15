//液化分析新舊對拍工具(Gitea #232): 以同一種子各自重建合成輸入, 分別交舊版與新版之公開函數計算, 比對
//  ①「呼叫後之輸入 + 輸出」之型別化序列化(鍵次序、-0/NaN/Infinity/undefined、原型、物件同一性與別名)
//  ②拋錯之名稱與訊息 ③console輸出(Error取名稱與訊息) ④輸入是否被修改
//用法(於本套件根目錄): node test/tools/liqDuel.mjs <舊版根> <新版根> <函數清單,逗號分隔> <每函數組數> [起始種子=1] [對映清單,逗號分隔: e4、e5]
//  e4: 舊版為批2b以前者, 其state、err、console之訊息文字先經test/tools/liqMsgMap.mjs之mapE4轉為新句型再比對(舊版為批2b以後者不給)
//  e5: 舊版為批3以前者, 其console先經liqMsgMap.mjs之rmE5去掉V20批3刪除之列再比對(舊版為批3以後者不給)
//  舊版根取法: git archive <基準commit> src | tar -x -C <暫存夾>(暫存夾須在本套件內, 以解析node_modules); 新版根通常為 .
//  函數: critical(calcLiquefactionSptForCriticalPga)、criticalNormal(同上, 只取前段可成功者, 半數為100個PGA)、spt(calcLiquefactionSpt)、calcSpt與calcCpt(calcLiquefaction.calc之SPT與CPT)、extractErr(calcLiquefactionExtractErr)、vstress(calcVerticalStress)、vsDirect(mLiques.VS三法對各列直接呼叫)、calcVs(calc之VS)
//最後一行: DUEL PASS 或 DUEL FAIL(離開碼 0 / 1)
import path from 'path'
import { pathToFileURL } from 'url'
import { runOne, firstDiff } from './liqSer.mjs'
import { mapE4, rmE5 } from './liqMsgMap.mjs'
import * as G from './liqGen.mjs'


let defs = {
    critical: { rel: 'src/calcLiquefactionSptForCriticalPga.mjs', gen: G.genCriticalPga, call: (f, a) => f(...a) },
    criticalNormal: { rel: 'src/calcLiquefactionSptForCriticalPga.mjs', gen: G.genCriticalPgaNormal, call: (f, a) => f(...a) },
    spt: { rel: 'src/calcLiquefactionSpt.mjs', gen: G.genSpt, call: (f, a) => f(...a) },
    calcSpt: { rel: 'src/calcLiquefaction.mjs', gen: G.genCalcSpt, call: (f, a) => f.calc(...a) },
    calcCpt: { rel: 'src/calcLiquefaction.mjs', gen: G.genCalcCpt, call: (f, a) => f.calc(...a) },
    extractErr: { rel: 'src/calcLiquefactionExtractErr.mjs', gen: G.genExtractErr, call: (f, a) => f(...a) },
    vstress: { rel: 'src/calcVerticalStress.mjs', gen: G.genVerticalStress, call: (f, a) => f(...a) },
    //vsDirect: mLiques.VS之三法對各列直接呼叫; calcVs: calc('VS')(ge1094c新增, 供共用前處理抽出前後之對拍)
    vsDirect: { rel: 'src/calcLiquefaction.mjs', gen: G.genVsDirect, call: (f, a) => a[0].map((row) => ['vsHBF', 'vsAndrus', 'vsNCEER'].map((m) => f.mLiques.VS[m](row))) },
    calcVs: { rel: 'src/calcLiquefaction.mjs', gen: G.genCalcVs, call: (f, a) => f.calc(...a) },
}


async function main() {
    let [rootOld, rootNew, fnList, nPer, seed0, mapName] = process.argv.slice(2)
    if (!rootOld || !rootNew || !fnList) {
        console.log('用法: node test/tools/liqDuel.mjs <舊版根> <新版根> <函數清單> <每函數組數> [起始種子]')
        process.exit(2)
    }
    nPer = Number(nPer || 10)
    seed0 = Number(seed0 || 1)
    let maps = String(mapName || '').split(',').filter((t) => t !== '')
    for (let t of maps) {
        if (t !== 'e4' && t !== 'e5') {
            console.log(`unknown map ${t}`)
            process.exit(2)
        }
    }
    let imp = async (root, rel) => {
        return (await import(pathToFileURL(path.resolve(root, rel)).href)).default
    }
    let allOk = true
    for (let name of fnList.split(',')) {
        let d = defs[name]
        if (!d) {
            console.log(`unknown fn ${name}`)
            process.exit(2)
        }
        let fOld = await imp(rootOld, d.rel)
        let fNew = await imp(rootNew, d.rel)
        let s = { n: 0, same: 0, diff: 0, threw: 0, modOld: 0, modNew: 0, logLines: 0, msOld: 0, msNew: 0, feat: {}, outcome: {}, firstDiffs: [], diffSeeds: [] }
        for (let i = 0; i < nPer; i++) {
            let seed = seed0 + i
            let g1 = d.gen(seed)
            let g2 = d.gen(seed)
            let ro = runOne(fOld, d.call, g1.args)
            let rn = runOne(fNew, d.call, g2.args)
            if (maps.includes('e5')) {
                ro.logs = rmE5(ro.logs)
            }
            if (maps.includes('e4')) {
                ro.state = mapE4(ro.state)
                ro.err = mapE4(ro.err)
                ro.logs = mapE4(ro.logs)
            }
            s.n++
            s.msOld += ro.ms
            s.msNew += rn.ms
            let ok = ro.state === rn.state && ro.err === rn.err && ro.logs === rn.logs && ro.modified === rn.modified
            if (ok) {
                s.same++
            }
            else {
                s.diff++
                s.diffSeeds.push(seed)
                if (s.firstDiffs.length < 3) {
                    let why = ro.state !== rn.state ? 'state ' + firstDiff(ro.state, rn.state) : ro.err !== rn.err ? `err old[${ro.err}] new[${rn.err}]` : ro.logs !== rn.logs ? 'logs ' + firstDiff(ro.logs, rn.logs) : 'modified'
                    s.firstDiffs.push({ seed, why })
                }
            }
            if (ro.err) {
                s.threw++
            }
            if (ro.modified) {
                s.modOld++
            }
            if (rn.modified) {
                s.modNew++
            }
            if (ro.logs) {
                s.logLines += ro.logs.split('\n').length
            }
            for (let k of Object.keys(g1.feat)) {
                s.feat[k] = (s.feat[k] || 0) + 1
            }
            //結果類別(以舊版結果判讀, 供確認對拍涵蓋之分支)
            let oc = {
                throw: !!ro.err,
                errMethod: ro.state.indexOf('func is not a function') >= 0,
                errDepth: ro.state.indexOf('不等於第') >= 0 || ro.state.indexOf('大於結束深度') >= 0 || ro.state.indexOf('must be equal to rows[') >= 0 || ro.state.indexOf('.depthStart: must be <= rows[') >= 0,
                errMw: ro.state.indexOf('Mw[') >= 0,
                errUnit: ro.state.indexOf('need kPa or MPa') >= 0,
                liq: ro.state.indexOf('已液化') >= 0 || ro.state.indexOf('具液化潛勢') >= 0,
                stl: ro.state.indexOf('具沉陷危害') >= 0,
                logs: ro.logs !== '',
            }
            for (let k of Object.keys(oc)) {
                if (oc[k]) {
                    s.outcome[k] = (s.outcome[k] || 0) + 1
                }
            }
        }
        if (s.diff > 0) {
            allOk = false
        }
        console.log(`${name}: n=${s.n} same=${s.same} diff=${s.diff} threw=${s.threw} inputModified old/new=${s.modOld}/${s.modNew} logLines=${s.logLines} ms old/new=${Math.round(s.msOld)}/${Math.round(s.msNew)}`)
        console.log(`  feat ${JSON.stringify(s.feat)}`)
        console.log(`  outcome ${JSON.stringify(s.outcome)}`)
        console.log(`  diffSeeds ${JSON.stringify(s.diffSeeds)}`) //有差異之全部種子, 供逐種子歸因(單項修法鏡像各跑一次, 取其差異種子集合之聯集與全部修法之差異種子集合比對)
        for (let fd of s.firstDiffs) {
            console.log(`  DIFF seed=${fd.seed} ${fd.why}`)
        }
    }
    console.log(allOk ? 'DUEL PASS' : 'DUEL FAIL')
    process.exit(allOk ? 0 : 1)
}
main()
