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
import { checkE6 } from './tools/liqFrozenE6.mjs'
import { checkE7Critical } from './tools/liqFrozenE7.mjs'
import * as G from './tools/liqGen.mjs'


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
//  E6(排程第1094項, 規則見sgud/rule/rulebook.md R-LIQ-INTEG-01規則1) 土層缺rd或rsat而無法計算垂直應力時: 1.2.49之該層應力為空字串而其下各層以缺該層重量之累計值照算, 現該層與其下各層之sv、svpUsual、svpDesign皆為空字串, err記錄原因與首個無法計算之層, 液化各方法因缺應力而安全係數為空字串(不使用應力之非液化判定之安全係數不變)
//      期望不由現行程式導出: 下列e6表逐案列明「首個無法計算之層」(1.2.49之輸入與凍結值可核), 由test/tools/liqFrozenE6.mjs之checkE6以結構核對(該層之上各層逐鍵同凍結值; 該層與其下只有應力、err與各方法輸出欄可不同, 且應力為空字串、FS為空字串或同凍結值; err含原因與向下傳遞訊息; spt之彙總列只有應力與各方法輸出欄可不同), 並要求拋錯與console與「輸入是否被修改」同凍結值, 且現行輸出確實與凍結值不同(例外生效, 非虛設),
//      現行輸出之sha256另列於e6表, 防止結構核對未涵蓋之值(彙總列之數值)無聲漂移(同pgaBad之作法, 換引擎致末位不同時比照上文以重現後重定)
//      E6之觸及全集: 不在e6表之案一律須逐字相同(下列S1), 故表缺案即紅; 表內11案皆屬裁示D(calcVerticalStress之錯誤列), 凍結值之合成輸入未觸及裁示E(SPT、VS只給sv、svp)、C、D2、F, 此四者由unit-liqIntegration.test.mjs之單元案涵蓋
//  E7(ge1094c 裁示8, 規則見sgud/rule/rulebook.md R-LIQ-LIT-01之PL、H1PL條) 某方法於中點深度20m內有FS非數字之土層時, 自該層起該方法之 -PL、-H1PL 為空字串(1.2.49忽略該層而照常累計), 各列err追加每方法一則固定訊息;
//      期望不由現行程式導出, 由獨立預言機test/tools/liqRefPl.mjs依輸出列之FS欄推算: (a) E6之案(spt、calcSpt, 土層缺rd或rsat)之結構核對(checkE6)併核對 -PL、-H1PL 與裁示8之err訊息(全部列、彙總列); kBroken之上之列, 預言機判為無影響者仍須逐字同凍結值
//      (b) 下列e7表之案(critical, 目前僅seed 5): 臨界PGA讀最下列之 -H1PL, 為''者state記'錯誤'(下游影響), 由test/tools/liqFrozenE7.mjs之checkE7Critical逐PGA核對(只有該方法之 -H1PL-state、-failurePGA、-msg 三欄可不同, 且須等於預言機之預期), 並要求拋錯、console與「輸入是否被修改」同凍結值
//      E7之觸及全集: 不在e6、e7表之案一律須逐字相同(下列S1), 故表缺案即紅; 表內之案須確實與凍結值不同(例外生效)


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

//E6, 鍵為'<函數>:<種子>', kBroken為首個缺rd或rsat而無法計算垂直應力之層(0起算之列索引), sha為現行輸出(序列化之呼叫後輸入與輸出)之sha256
let e6 = {
    'spt:6': { kBroken: 3, sha: '79eed2d267a3927a00824ff772f9b234343b04b4d4efda8edbf4b3f6471ccf1e' },
    'spt:8': { kBroken: 0, sha: '502fe94966deb2eb1548b9cfe170be3f029e8e2d5073fc08192e01f6a4289543' }, //ge1094c: 併入裁示8(-PL、-H1PL為'', err追加訊息)後重定
    'spt:64': { kBroken: 1, sha: '2adc12404a50691e14eab68ae186c7ef21160a715151ef160ca3c0a564c8512b' },
    'calcSpt:3': { kBroken: 2, sha: 'cad4b91841fc72bb1edaf3682a0576036966e9640c9b877c1355141a40520167' }, //ge1094c: 同上(kBroken之上第1列亦因其FS為''而受裁示8影響)
    'calcSpt:6': { kBroken: 2, sha: '324785591cf499d26359acf07de7878b3de3d80be8073c7f37659ce643306043' },
    'vstress:1': { kBroken: 1, sha: 'efcb031cae50d6380e789d9ccb64a3e6d9227a45ce9e0e5f20c94f31128d8336' },
    'vstress:2': { kBroken: 0, sha: 'c53b6cec0f306b1d037e4c632f9095c53a91d52455b546f7ff5bc3542fae8612' },
    'vstress:4': { kBroken: 3, sha: '83a791664ca2e0edf211a127eb2817bc4a8f8d924f3a5f08d26e8265418cf617' },
    'vstress:5': { kBroken: 0, sha: 'e6b110fff1e0a9475733464575bce3cc4078d3d626bb9bdeb2ba72ffd5518fe3' },
    'vstress:9': { kBroken: 0, sha: 'b19324794f3aa32bfcae038036bbcee9a844c821bf5250095a3cd0e493ff408c' },
    'vstress:10': { kBroken: 2, sha: 'f5e50ffd416d653f8c3f67fb50ac4773798ee22322b4fb7b1ec7fe2458521b79' },
}

//E7, 鍵為'<函數>:<種子>'; 見檔頭E7
let e7 = {
    'critical:5': {},
}


let defs = {
    critical: { f: calcLiquefactionSptForCriticalPga, gen: G.genCriticalPga, call: (f, a) => f(...a) },
    spt: { f: calcLiquefactionSpt, gen: G.genSpt, call: (f, a) => f(...a) },
    calcSpt: { f: calcLiquefaction, gen: G.genCalcSpt, call: (f, a) => f.calc(...a) },
    calcCpt: { f: calcLiquefaction, gen: G.genCalcCpt, call: (f, a) => f.calc(...a) },
    extractErr: { f: calcLiquefactionExtractErr, gen: G.genExtractErr, call: (f, a) => f(...a) },
    vstress: { f: calcVerticalStress, gen: G.genVerticalStress, call: (f, a) => f(...a) },
}


describe(`液化分析之結果與1.2.49凍結值逐字相同`, function() {

    let fz = JSON.parse(fs.readFileSync('./test/unit-liquefactionFrozen.json', 'utf8'))

    it(`凍結值涵蓋各函數(每函數至少1案)`, function() {
        for (let k of Object.keys(defs)) {
            assert.ok(fz.cases.some((c) => c.fn === k), `凍結值缺函數 ${k}`)
        }
    })

    for (let c of fz.cases) {
        let d = defs[c.fn]
        it(`${c.fn} seed=${c.seed} [${c.covers.join(' ')}]`, function() {
            let g = d.gen(c.seed)

            //E2: unitSvSvp無效於入口拋固定訊息
            if (c.fn === 'critical' && unitBad.includes(c.seed)) {
                assert.ok(g.args[2].unitSvSvp === 'xx', `seed ${c.seed} 之輸入unitSvSvp不是'xx', unitBad清單失效`)
                let r = runOne(d.f, d.call, g.args)
                assert.ok(r.err === msgUnitSvSvp, `拋錯不符: ${r.err}`)
                assert.ok(r.logs === '', `console應無輸出`)
                assert.ok(r.modified === false, `拋錯前不應修改輸入`)
                return
            }

            //E3: 非正之pgaMax、pgaSlice視同未給, 跑完才刪該鍵再序列化, 應與1.2.49跑刪鍵後之輸入逐字相同
            if (c.fn === 'critical' && pgaBad[c.seed]) {
                let e = pgaBad[c.seed]
                assert.ok(!(Number(g.args[2][e.key]) > 0) && g.args[2][e.key] !== undefined, `seed ${c.seed} 之${e.key}不是非正值, pgaBad清單失效`)
                let r = runOne(d.f, (f, a) => {
                    let out = f(...a)
                    delete a[2][e.key]
                    return out
                }, g.args)
                assert.ok(r.err === null, `不應拋錯: ${r.err}`)
                assert.ok(sha(r.state) === e.state, `輸出或呼叫後之輸入與1.2.49(刪鍵後)不同`)
                assert.ok(sha(r.logs) === e.logs, `console輸出與1.2.49(刪鍵後)不同`)
                return
            }

            let r = runOne(d.f, d.call, g.args)
            let logs = mapE4(rmE5(rmV20(c.logs)))
            let cstate = mapE4(c.state)
            let cerr = mapE4(c.err)

            //E6: 土層缺rd或rsat之錯誤列, 結構核對取代逐字相同(拋錯、console與輸入是否被修改仍須同凍結值)
            let e6c = e6[`${c.fn}:${c.seed}`]
            if (e6c !== undefined) {
                assert.ok(r.state !== cstate, `E6之例外已不生效(輸出與凍結值逐字相同), 請自e6表移除 ${c.fn}:${c.seed}`)
                let vio = checkE6(c.fn, cstate, r.state, e6c.kBroken)
                assert.deepStrictEqual(vio, [], `E6結構核對不符: ${vio.slice(0, 5).join(' | ')}`)
                assert.ok(sha(r.state) === e6c.sha, `E6之輸出與e6表登錄之sha256不同(結構核對未涵蓋之值有變)`)
                assert.ok(r.err === cerr, `拋錯與1.2.49不同: 1.2.49[${c.err}] 現[${r.err}]`)
                assert.ok(r.logs === logs, `console輸出與1.2.49不同 ${r.logs === logs ? '' : firstDiff(logs, r.logs)}`)
                assert.ok(r.modified === c.modified, `輸入是否被修改與1.2.49不同: 1.2.49[${c.modified}] 現[${r.modified}]`)
                if (c.fn !== 'critical') {
                    assert.ok(r.modified === false, `${c.fn} 修改了呼叫端之輸入`)
                }
                return
            }

            //E7: 臨界PGA之 -H1PL 欄因裁示8而變, 結構核對取代逐字相同(拋錯、console與輸入是否被修改仍須同凍結值)
            if (e7[`${c.fn}:${c.seed}`] !== undefined) {
                assert.ok(r.state !== cstate, `E7之例外已不生效(輸出與凍結值逐字相同), 請自e7表移除 ${c.fn}:${c.seed}`)
                let vio = checkE7Critical(c.seed, cstate, r.state)
                assert.deepStrictEqual(vio, [], `E7結構核對不符: ${vio.slice(0, 5).join(' | ')}`)
                assert.ok(r.err === cerr, `拋錯與1.2.49不同: 1.2.49[${c.err}] 現[${r.err}]`)
                assert.ok(r.logs === logs, `console輸出與1.2.49不同 ${r.logs === logs ? '' : firstDiff(logs, r.logs)}`)
                assert.ok(r.modified === c.modified, `輸入是否被修改與1.2.49不同: 1.2.49[${c.modified}] 現[${r.modified}]`)
                return
            }

            //S1: 輸出(與呼叫後之輸入)逐字相同(E4之訊息文字除外)
            assert.ok(r.state === cstate, `輸出或呼叫後之輸入與1.2.49不同 ${r.state === cstate ? '' : firstDiff(cstate, r.state)}`)

            //S1: 拋錯之名稱與訊息相同(E4之訊息文字除外)
            assert.ok(r.err === cerr, `拋錯與1.2.49不同: 1.2.49[${c.err}] 現[${r.err}]`)

            //S1: console輸出相同(E1之4種列除外)
            assert.ok(r.logs === logs, `console輸出與1.2.49不同 ${r.logs === logs ? '' : firstDiff(logs, r.logs)}`)

            //S2: 輸入是否被修改與1.2.49相同, 且除calcLiquefactionSptForCriticalPga外皆不修改輸入
            assert.ok(r.modified === c.modified, `輸入是否被修改與1.2.49不同: 1.2.49[${c.modified}] 現[${r.modified}]`)
            if (c.fn !== 'critical') {
                assert.ok(r.modified === false, `${c.fn} 修改了呼叫端之輸入`)
            }
        })
    }

})
