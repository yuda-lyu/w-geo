import assert from 'assert/strict'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import buildInterpFun from '../src/buildInterpFun.mjs'
import calcCptVelocityShear from '../src/calcCptVelocityShear.mjs'
import calcDepthStartEndByConnect from '../src/calcDepthStartEndByConnect.mjs'
import calcDepthStartEndByDepth from '../src/calcDepthStartEndByDepth.mjs'
import calcDepthStartEndByGroup from '../src/calcDepthStartEndByGroup.mjs'
import calcIntrpPsdContentIso from '../src/calcIntrpPsdContentIso.mjs'
import calcIntrpPsdContentUscs from '../src/calcIntrpPsdContentUscs.mjs'
import calcLayersByCompress from '../src/calcLayersByCompress.mjs'
import calcRelaPlasticity from '../src/calcRelaPlasticity.mjs'
import calcRelaPorous from '../src/calcRelaPorous.mjs'
import calcRelaPsdContent from '../src/calcRelaPsdContent.mjs'
import checkDepth from '../src/checkDepth.mjs'
import complementDepthData from '../src/complementDepthData.mjs'
import mergeByDepthStartEnd from '../src/mergeByDepthStartEnd.mjs'
import addRowErr from '../src/lib/_addRowErr.mjs'
import { calcCptLayer } from '../src/calcCptLayers.mjs'
import { calcDepthMaxCeil, calcDepthMinFloor } from '../src/calcDepthMaxMin.mjs'
import { simplifyRamsey, simplifyRobertson1986, simplifyRobertson1990 } from '../src/calcCptClassify.mjs'


//說明: 分層、補值、剪力波速與逐列計算失敗記錄之規格. 期望值由手算、獨立算式或性質(逐列恰一次、次序、層界一致)得出


//rng, 固定種子之亂數(mulberry32), 使隨機案可重現
let rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}


//near, 相對誤差1e-12內
let near = (a, b, msg) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(b), 1), `${msg}: ${a} !== ${b}`)


//renameKeys, 依對照表改鍵名, 未列者照舊
let renameKeys = (rows, kp) => rows.map((v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [Object.hasOwn(kp, k) ? kp[k] : k, x])))


describe('complementDepthData', function() {

    let mk = (qs) => qs.map((q, i) => ({ d: i / 10, q, f: i }))

    //spec: afterSearchMode為'no'時結束點即急墜點, 起點亦為'no'時無可處理之段, 各列原樣回傳
    for (let cmpMode of ['linear-fill', 'cut']) {
        it(`afterSearchMode 'no' returns the rows as they are (cmpMode ${cmpMode})`, function() {
            let rows = mk([1, 2, '', 3, '', '', 4])
            let r = complementDepthData(rows, 'd', 'q', ['q', 'f'], { afterSearchMode: 'no', cmpMode })
            assert.deepEqual(r, mk([1, 2, '', 3, '', '', 4]))
            assert.ok(r !== rows && r[0] !== rows[0], 'must be a copy')
        })
    }

    //spec: 起點往上提取而結束點為急墜點時, 仍處理該段. 急墜點k=3(值6), 其上k=2、k=1中最接近6者為k=1(值8), 故k=1~3由8線性至6
    it(`afterSearchMode 'no' still fills from the point found above`, function() {
        let opt = { beforeSearchMode: 'closed-value', afterSearchMode: 'no' }
        let r = complementDepthData(mk([10, 8, 20, 6, '', 5]), 'd', 'q', ['q'], opt)
        assert.deepEqual(r, mk([10, 8, 7, 6, '', 5]))
        let c = complementDepthData(mk([10, 8, 20, 6, '', 5]), 'd', 'q', ['q', 'f'], { ...opt, cmpMode: 'cut' })
        assert.deepEqual(c.map((v) => [v.q, v.f]), [[10, 0], ['', ''], ['', ''], ['', ''], ['', 4], [5, 5]])
    })

    //spec: 有多段急墜時由上而下逐段處理, 後一段以前段處理後之值為準
    //第一段急墜點k=0(值4), 其下最接近4者為k=4(值4), 故k=0~4皆為4(原值10者亦然); 第二段急墜點k=2, 現值為4, 其下最接近4者為k=3, 該段不變, 故k=5、6維持5、7
    //(若仍以原值10為準則會接到k=7, 使k=5、6成為7.6、8.8)
    it(`a later gap starts from the value already filled`, function() {
        let rows = mk([4, '', 10, '', 4, 5, 7, 10, 11])
        let r = complementDepthData(rows, 'd', 'q', ['q'], { searchLen: 2, afterSearchMode: 'closed-value' })
        assert.deepEqual(r, mk([4, 4, 4, 4, 4, 5, 7, 10, 11]))
    })

    //spec: 欄名含'.'或'[]'者以該欄名讀寫, 結果與改用一般欄名者逐列相同, 且不產生其他欄
    for (let [kd, kq, kf] of [['d.m', 'q.MPa', 'f.MPa'], ['d[m]', 'q[MPa]', 'f[MPa]']]) {
        it(`column names such as '${kq}' read and write the same column`, function() {
            let kp = { d: kd, q: kq, f: kf }
            let rows = mk([1, 2, '', '', 5, 6, 7])
            for (let cmpMode of ['linear-fill', 'cut']) {
                let want = complementDepthData(rows, 'd', 'q', ['q', 'f'], { cmpMode, afterSearchMode: 'closed-value' })
                let got = complementDepthData(renameKeys(rows, kp), kd, kq, [kq, kf], { cmpMode, afterSearchMode: 'closed-value' })
                assert.deepEqual(got, renameKeys(want, kp))
            }
            //急墜點k=1(值2), 其下最接近2者為k=4(值5): k=1~4由2線性至5, 即2,3,4,5
            let r = complementDepthData(renameKeys(rows, kp), kd, kq, [kq], { afterSearchMode: 'closed-value' })
            r.map((v) => v[kq]).forEach((v, i) => near(v, [1, 2, 3, 4, 5, 6, 7][i], `row ${i}`))
        })
    }

    //spec: 部分列缺該欄時, 補值寫入同名欄, 不另建巢狀欄
    it(`a row without the dotted column gets the same column`, function() {
        let rows = [1, 2, null, null, 5, 6, 7].map((q, i) => (q === null ? { 'd.m': i / 10 } : { 'd.m': i / 10, 'q.MPa': q }))
        let r = complementDepthData(rows, 'd.m', 'q.MPa', ['q.MPa'], { afterSearchMode: 'closed-value' })
        assert.deepEqual(Object.keys(r[2]), ['d.m', 'q.MPa'])
        near(r[2]['q.MPa'], 3, 'k=2')
        near(r[3]['q.MPa'], 4, 'k=3')
    })

    //spec: 欄名為巢狀物件之路徑者(各列皆無同名之直接欄)仍以路徑讀寫
    it(`a path into a nested object still works`, function() {
        let rows = [1, 2, '', '', 5, 6, 7].map((q, i) => ({ d: i / 10, a: { q } }))
        let r = complementDepthData(rows, 'd', 'a.q', ['a.q'], { afterSearchMode: 'closed-value' })
        r.forEach((v, i) => near(v.a.q, i + 1, `row ${i}`))
        assert.deepEqual(Object.keys(r[2]), ['d', 'a'])
    })

})


describe('calcLayersByCompress', function() {

    let ly = (ls) => ls.map(([depthStart, depthEnd, type]) => ({ depthStart, depthEnd, type }))

    //spec: baseOnOriginalLayers以原始列回傳並附所屬層號layer_no, 未合併之層照樣輸出, 次序同原始列
    for (let [name, types, nos] of [
        ['after the merged ones', 'AAB', [1, 1, 2]],
        ['before the merged ones', 'BAA', [1, 2, 2]],
        ['between merged ones', 'AABCC', [1, 1, 2, 3, 3]],
        ['only (nothing merged)', 'ABC', [1, 2, 3]],
        ['none (all merged)', 'AAA', [1, 1, 1]],
        ['a single row', 'A', [1]],
    ]) {
        it(`baseOnOriginalLayers keeps the unmerged layer: ${name}`, function() {
            let rows = ly([...types].map((t, i) => [i, i + 1, t]))
            let n = Math.max(...nos)
            let want = rows.map((v, i) => ({ ...v, ind: i, layer_no: nos[i], [`type_merge_${n}(40)`]: v.type }))
            assert.deepEqual(calcLayersByCompress(rows, { baseOnOriginalLayers: true }), want)
        })
    }

    //spec: 三層只合併兩層者得兩層
    it(`three rows with two merged give two layers`, function() {
        let rows = ly([[0, 1, 'A'], [1, 2, 'A'], [2, 5, 'B']])
        assert.deepEqual(calcLayersByCompress(rows).map((v) => [v.depthStart, v.depthEnd, v.type]), [[0, 2, 'A'], [2, 5, 'B']])
        assert.equal(new Set(calcLayersByCompress(rows, { baseOnOriginalLayers: true }).map((v) => v.layer_no)).size, 2)
    })

    //thin, 12層厚h(cm)之薄層(type4同)與1層厚逾4m者: 薄層併為1層, 共2層
    let thin = (h = 1) => [
        ...Array.from({ length: 12 }, (_, i) => ({ depthStart: i * h / 100, depthEnd: (i + 1) * h / 100, type: i % 2 ? 'B' : 'A', type4: 'X', typeIcn: 'I' })),
        { depthStart: 12 * h / 100, depthEnd: 5, type: 'C', type4: 'Y', typeIcn: 'J' },
    ]

    //spec: 來源超過10列時以數值次序回復原始列(不得為0,1,10,11,2)
    it(`baseOnOriginalLayers keeps the order with more than ten source rows`, function() {
        let r = calcLayersByCompress(thin(), { baseOnOriginalLayers: true, numMaxLayers: 2 })
        assert.deepEqual(r.map((v) => v.depthStart), thin().map((v) => v.depthStart))
        assert.deepEqual(r.map((v) => v.layer_no), [...Array(12).fill(1), 2])
        assert.deepEqual(r.map((v) => v.type), thin().map((v) => v.type))
    })

    //spec: 輸入列既有之指標欄不影響回復, 且照原值回傳
    it(`baseOnOriginalLayers does not rely on the index columns of the input`, function() {
        let rows = ly([[0, 1, 'A'], [1, 2, 'A'], [2, 5, 'B']]).map((v, i) => ({ ...v, ind: 100 - i, fromInds: [7, 8] }))
        let r = calcLayersByCompress(rows, { baseOnOriginalLayers: true })
        assert.deepEqual(r.map((v) => [v.depthStart, v.layer_no, v.ind, v.fromInds]), [[0, 1, 100, [7, 8]], [1, 1, 99, [7, 8]], [2, 2, 98, [7, 8]]])
    })

    //spec: saveFromInds為false時不輸出指標欄; 依原始層輸出者仍逐列回傳
    it(`saveFromInds false gives no index columns`, function() {
        let rows = ly([[0, 1, 'A'], [1, 2, 'A'], [2, 5, 'B']])
        let r = calcLayersByCompress(rows, { saveFromInds: false })
        assert.deepEqual(r, [{ depthStart: 0, depthEnd: 2, type: 'A' }, { depthStart: 2, depthEnd: 5, type: 'B' }])
        let b = calcLayersByCompress(rows, { saveFromInds: false, baseOnOriginalLayers: true })
        assert.deepEqual(b, rows.map((v, i) => ({ ...v, 'layer_no': [1, 1, 2][i], 'type_merge_2(40)': v.type })))
        let t = calcLayersByCompress(thin(), { saveFromInds: false, numMaxLayers: 2 })
        assert.equal(t.length, 2)
        assert.ok(t.every((v) => !('ind' in v) && !('fromInds' in v)), 'no index columns after thin layers merged')
        let bt = calcLayersByCompress(thin(), { saveFromInds: false, baseOnOriginalLayers: true, numMaxLayers: 2 })
        assert.deepEqual(bt.map((v) => v.layer_no), [...Array(12).fill(1), 2])
    })

    //kpKeys, 預設鍵名與自訂鍵名之對照
    let kpKeys = {
        depth: 'z',
        depthStart: 'zTop',
        depthEnd: 'zBot',
        thickness: 'h',
        type: 'soil',
        type4: 'soil4',
        typeIcn: 'soilIcn',
        ind: 'no',
        fromInds: 'src',
    }
    let optKeys = {
        keyDepth: 'z',
        keyDepthStart: 'zTop',
        keyDepthEnd: 'zBot',
        keyThickness: 'h',
        keyType: 'soil',
        keyMgType: 'soil',
        keyMgType4: 'soil4',
        keyMgTypeIcn: 'soilIcn',
        keyInd: 'no',
        keyFromInds: 'src',
    }

    //genRows, 隨機層: 層數2~60, 厚0.01~1.5m, type由5種取1
    let genRows = (rd) => {
        let n = 2 + Math.floor(rd() * 59)
        let d = 0
        return Array.from({ length: n }, () => {
            let i = Math.floor(rd() * 5)
            let h = rd() < 0.5 ? 1 + Math.floor(rd() * 9) : 10 + Math.floor(rd() * 140)
            let r = { depthStart: d / 100, depthEnd: (d + h) / 100, type: 'ABCDE'[i], type4: 'XXYYZ'[i], typeIcn: 'IJJKK'[i] }
            d += h
            return r
        })
    }

    //spec: 自訂鍵名者結果與預設鍵名者逐層相同
    it(`custom key names give the same layers as the default names`, function() {
        let rd = rng(1619)
        let merged = 0
        for (let i = 0; i < 60; i++) {
            let rows = genRows(rd)
            for (let o of [{}, { numMaxLayers: 5 }, { numMaxLayers: 5, saveFromInds: false }, { numMaxLayers: 5, baseOnOriginalLayers: true }, { baseOnOriginalLayers: true, saveFromInds: false }]) {
                let want = calcLayersByCompress(rows, o)
                let got = calcLayersByCompress(renameKeys(rows, kpKeys), { ...o, ...optKeys })
                assert.deepEqual(got, renameKeys(want, kpKeys), `case ${i} ${JSON.stringify(o)}`)
                merged += want.length < rows.length ? 1 : 0
            }
        }
        assert.ok(merged > 60, 'most cases must merge')
    })

    //spec: 自訂鍵名之手算例, 相接之同類兩層併為一層
    it(`custom depth keys merge touching layers of the same type`, function() {
        let r = calcLayersByCompress([{ zTop: 0, zBot: 1, soil: 7 }, { zTop: 1, zBot: 2, soil: 7 }, { zTop: 2, zBot: 5, soil: 'B' }], optKeys)
        assert.deepEqual(r, [{ zTop: 0, zBot: 2, soil: 7, no: 1, src: [0, 1] }, { zTop: 2, zBot: 5, soil: 'B', no: 2 }])
        let b = calcLayersByCompress([{ zTop: 0, zBot: 1, soil: '7' }, { zTop: 1, zBot: 2, soil: '7' }, { zTop: 2, zBot: 5, soil: 'B' }], { ...optKeys, baseOnOriginalLayers: true })
        assert.deepEqual(b.map((v) => v['type_merge_2(40)']), [7, 7, 'B'])
    })

    //spec: 依原始層輸出時, 每列恰出現一次且次序不變, 其層號與合併後各層之深度範圍一致
    it(`baseOnOriginalLayers is consistent with the merged layers`, function() {
        let rd = rng(26)
        for (let i = 0; i < 60; i++) {
            let rows = genRows(rd)
            for (let numMaxLayers of [3, 10, 40]) {
                let ls = calcLayersByCompress(rows, { numMaxLayers })
                let bs = calcLayersByCompress(rows, { numMaxLayers, baseOnOriginalLayers: true })
                assert.deepEqual(bs.map((v) => [v.depthStart, v.depthEnd, v.type]), rows.map((v) => [v.depthStart, v.depthEnd, v.type]), `case ${i}`)
                assert.deepEqual(
                    bs.map((v) => v.layer_no),
                    rows.map((v) => 1 + ls.findIndex((l) => l.depthStart <= v.depthStart && v.depthEnd <= l.depthEnd)),
                    `case ${i} numMaxLayers ${numMaxLayers}`
                )
            }
        }
    })

    //spec: 各級門檻含空位(稀疏)者視為未給, 取預設
    it(`a level list with a hole uses the default`, function() {
        //層厚0.03m: 預設門檻(至5.0001)會併薄層; 採用僅含0.001、0.002之清單則一層都不併
        let hole = [0.001, , 0.002] // eslint-disable-line no-sparse-arrays
        let count = (o) => calcLayersByCompress(thin(3), { numMaxLayers: 2, ...o }).length
        assert.equal(count({}), 2)
        assert.equal(count({ levelsForThicknessMax: [0.001, 0.002] }), 13)
        assert.equal(count({ levelsForThicknessMax: hole }), 2)
        assert.equal(count({ levelsForThicknessMax: [] }), 2)
    })

    //spec: 各級門檻清單無效者於opt.debug時逐鍵提示
    it(`a level list with a hole is reported with opt.debug`, function() {
        let hole = [0.2, , 0.3] // eslint-disable-line no-sparse-arrays
        for (let key of ['levelsForThicknessMax', 'levelsForMgValueIcnDiffMax']) {
            let logs = (v) => {
                getOptReader.resetWarned() //同一鍵每個行程只提示一次, 故先重設
                let msgs = []
                calcLayersByCompress(ly([[0, 1, 'A']]), { debug: true, funLog: (s) => msgs.push(s), [key]: v })
                return msgs
            }
            assert.deepEqual(logs([0.2, 0.3]), [], `${key}: a valid list`)
            assert.equal(logs(hole).length, 1, key)
            assert.ok(logs(hole)[0].startsWith(`[w-geo calcLayersByCompress] invalid opt.${key}[1]: must be `), logs(hole)[0])
        }
    })

})


describe('calcCptLayers', function() {

    //spec: 分類依據值非有效數字(null、空字串、NaN、未給等)之列不歸入任何土類, 該列不輸出(同其他方法無分區之列)
    for (let key of ['Ic', 'Icn']) {
        for (let v of [null, '', ' ', NaN, undefined, 'abc', '0x1', Infinity, true, []]) {
            it(`${key} ${typeof v === 'string' ? `'${v}'` : Array.isArray(v) ? '[]' : String(v)} belongs to no class`, function() {
                //深度1、2、3: 起訖為0~1.5、1.5~2.5、2.5~3; 1.5屬1.31~2.05, 3屬2.95~3.60
                let rows = [1.5, v, 3].map((x, i) => ({ depth: i + 1, [key]: x }))
                let r = calcCptLayer(rows, key)
                assert.deepEqual(r.map((x) => [x.type, x.depthStart, x.depthEnd, x.ind]), [[`${key}(1.31-2.05)`, 0, 1.5, 0], [`${key}(2.95-3.60)`, 2.5, 3, 2]])
            })
        }
        it(`${key} not given belongs to no class`, function() {
            assert.deepEqual(calcCptLayer([{ depth: 1 }, { depth: 2 }], key), [])
        })
        //spec: 0為有效之分類依據值, 歸入最低一級; 有效數字字串同number
        it(`${key} 0 and a decimal string are still classified`, function() {
            let r = calcCptLayer([0, '2.5'].map((x, i) => ({ depth: i + 1, [key]: x })), key)
            assert.deepEqual(r.map((x) => x.type), [`${key}(0.00-1.31)`, `${key}(2.05-2.60)`])
        })
    }

})


describe('calcCptVelocityShear', function() {

    //spec: Vs = a * qt^b * Ic^c * z^d * ASF(qt單位kPa); 期望以對數式獨立計算
    let ms = [
        ['Sinotech(2023) for sand', 2, 2.27, 0.451, 1.250, -0.103, 1],
        ['Sinotech(2023) for clay', 3, 2.27, 0.360, 1.992, -0.096, 1],
        ['Andrus(2007) for Holocene soil', 2, 2.27, 0.412, 0.989, 0.033, 1],
        ['Andrus(2007) for Pleistocene soil', 2, 2.62, 0.395, 0.912, 0.124, 1.115],
    ]
    for (let [method, ic, a, b, c, d, asf] of ms) {
        let run = (r) => calcCptVelocityShear([{ qt: 5, _Ic: ic, ...r }], { unitSvSvp: 'MPa', method })[0].vs

        it(`${method}: a positive depth is calculated`, function() {
            for (let depth of [0.01, 1, 2, 35.5, '2', ' 2 ']) {
                let want = Math.exp(Math.log(a * asf) + b * Math.log(5000) + c * Math.log(ic) + d * Math.log(Number(depth)))
                near(run({ depth }), want, `depth ${depth}`)
            }
        })

        //spec: 深度缺值或非正數者不計算, vs為null
        it(`${method}: no velocity without a positive depth`, function() {
            for (let depth of [0, -0, -1, '0', '-2', null, undefined, '', ' ', NaN, Infinity, -Infinity, 'abc', '0x10', true, []]) {
                assert.equal(run({ depth }), null, `depth ${String(depth)}`)
            }
            assert.equal(calcCptVelocityShear([{ qt: 5, _Ic: ic }], { unitSvSvp: 'MPa', method })[0].vs, null, 'depth not given')
        })

        //spec: 不輸出NaN與Infinity(錐尖阻抗為負者得NaN, 過大者溢位)
        it(`${method}: never gives NaN or Infinity`, function() {
            assert.equal(run({ depth: 2, qt: -1 }), null)
            assert.equal(run({ depth: 2, qt: 1e308 }), null)
        })
    }

    //spec: 不含深度項之八式亦同, 算得非有限數者vs為null; 每式先以有效輸入證明確有計算(期望以對數式獨立計算), 再給使其得NaN或Infinity之輸入; 大氣壓取本套件之101.39616 kPa
    let ln = Math.log
    let es = [
        ['Baldi(1989) for sand', 2, Math.exp(ln(17.48) + 0.13 * ln(5000) + 0.27 * ln(100)), [{ qc: -1 }, { _svp: -0.1 }, { qc: 1e308 }]],
        ['Hegazy and Mayne(1995) by svp for sand', 2, Math.exp(ln(13.18) + 0.192 * ln(5000) + 0.179 * ln(100)), [{ qc: -1 }, { _svp: -0.1 }]],
        ['Hegazy and Mayne(1995) by fs for sand', 2, Math.exp(ln(12.02) + 0.319 * ln(5000) - 0.0466 * ln(50)), [{ qc: -1 }, { fs: 0 }, { fs: -0.01 }]],
        ['Robertson(2009) for sand', 2, Math.sqrt(10 ** 2.78 * 4900 / 101.39616), [{ qnet: -1 }]],
        ['Hegazy and Mayne(1995) by fs for clay', 3, Math.exp(ln(3.18) + 0.549 * ln(5000) + 0.025 * ln(50)), [{ qc: -1 }, { fs: -0.01 }]],
        ['Mayne & Rix(1995) for clay', 3, Math.exp(ln(1.75) + 0.627 * ln(5000)), [{ qc: -1 }]],
        ['Mayne(2006) for clay', 3, 118.8 * ln(50) / ln(10) + 18.5, [{ fs: 0 }, { fs: -0.01 }]],
        ['Hegazy and Mayne(1995) for all', 2, Math.exp(1.67 * ln(10.1 * ln(5000) / ln(10) - 11.4) + 0.3 * ln(1)), [{ qc: 0.01 }, { fs: -0.01 }]],
    ]
    for (let [method, ic, want, bads] of es) {
        it(`${method}: a result that is not a finite number is null`, function() {
            let run = (r) => calcCptVelocityShear([{ qc: 5, qnet: 4.9, fs: 0.05, _svp: 0.1, _Ic: ic, ...r }], { unitSvSvp: 'MPa', method })[0].vs
            near(run({}), want, 'valid input')
            bads.forEach((r) => assert.equal(run(r), null, JSON.stringify(r)))
        })
    }

})


describe('mergeByDepthStartEnd', function() {

    //spec: 逐次合併(typeDetect為iterate)時funMerge於每次合併恰呼叫1次, 來源指標不重複
    it(`iterate: funMerge runs once for each merge and fromInds has no duplicates`, function() {
        let n = 0
        let rows = ['a', 'a', 'a', 'b'].map((value, i) => ({ depthStart: i, depthEnd: i + 1, value, w: 10 ** i }))
        let r = mergeByDepthStartEnd(rows, { typeDetect: 'iterate', saveFromInds: true, funMerge: (v0, v1) => ({ ...v0, ...v1, w: v0.w + v1.w, no: ++n }) })
        assert.equal(n, 2)
        assert.deepEqual(r, [
            { depthStart: 0, depthEnd: 3, value: 'a', w: 111, ind: 2, fromInds: [0, 1, 2], no: 2 },
            { depthStart: 3, depthEnd: 4, value: 'b', w: 1000, ind: 3 },
        ])
    })

    //spec: 隨機層, 以相鄰同值分段為獨立算法
    it(`iterate: random rows agree with a run-length grouping`, function() {
        let rd = rng(28)
        for (let i = 0; i < 100; i++) {
            let rows = Array.from({ length: 1 + Math.floor(rd() * 12) }, (_, k) => ({ depthStart: k, depthEnd: k + 1, value: 'ab'[Math.floor(rd() * 2)] }))
            let gs = []
            rows.forEach((v, k) => {
                let g = gs[gs.length - 1]
                if (g && g.value === v.value) {
                    g.inds.push(k)
                }
                else {
                    gs.push({ value: v.value, inds: [k] })
                }
            })
            for (let useFun of [true, false]) {
                let n = 0
                let funMerge = (v0, v1) => {
                    n++
                    return { ...v0, ...v1 }
                }
                let r = mergeByDepthStartEnd(rows, { typeDetect: 'iterate', saveFromInds: true, ...(useFun ? { funMerge } : {}) })
                assert.deepEqual(r.map((v) => [v.value, v.depthStart, v.depthEnd, v.fromInds ?? [v.ind]]), gs.map((g) => [g.value, g.inds[0], g.inds[g.inds.length - 1] + 1, g.inds]), `case ${i}`)
                assert.equal(n, useFun ? rows.length - gs.length : 0, `case ${i}`)
            }
        }
    })

})


describe('calcDepthMaxCeil, calcDepthMinFloor', function() {

    //spec: interval須為正之有效數字, 否則取0.1; 1.23以0.1為單位進位得1.3、捨去得1.2
    it(`interval that is not a positive number uses 0.1`, function() {
        for (let v of [0, -0, '0', -0.5, '-0.5', NaN, Infinity, -Infinity, '', null, undefined, 'abc', '0x1']) {
            near(calcDepthMaxCeil(1.23, v), 1.3, `ceil ${String(v)}`)
            near(calcDepthMinFloor(1.23, v), 1.2, `floor ${String(v)}`)
        }
    })

    it(`a positive interval is used`, function() {
        for (let v of [0.5, '0.5']) {
            assert.equal(calcDepthMaxCeil(1.23, v), 1.5)
            assert.equal(calcDepthMinFloor(1.23, v), 1)
        }
        assert.equal(calcDepthMaxCeil(1.23, 5), 5)
        assert.equal(calcDepthMinFloor(1.23, 5), 0)
    })

})


describe('buildInterpFun', function() {

    let rows = [{ d: 1, v: 10 }, { d: 3, v: 30 }]
    let at = (opt) => buildInterpFun(rows, 'd', 'v', opt)([1.5, 2.5])

    //spec: 給了而不在清單內者拋固定訊息, 不含所給之值
    it(`opt.mode outside the list is refused`, function() {
        for (let mode of ['Stairs', 'LINEAR', 'linear ', '', 'spline', 1, 0, NaN, true, false, {}, [], ['linear'], () => 'linear']) {
            assert.throws(() => buildInterpFun(rows, 'd', 'v', { mode }), (e) => e.message === `invalid opt.mode: must be one of 'linear', 'stairs', 'blocks'`, String(mode))
        }
    })

    //spec: 線性者1.5與2.5處為15與25; 階梯者以兩點中點2為界取最近點
    it(`opt.mode in the list is used and stairs is the default`, function() {
        assert.deepEqual(at({ mode: 'linear' }), [15, 25])
        assert.deepEqual(at({ mode: 'stairs' }), [10, 30])
        for (let opt of [undefined, null, {}, { mode: undefined }, { mode: null }, 'linear', 5, []]) {
            assert.deepEqual(at(opt), [10, 30], `opt ${JSON.stringify(opt)}`)
        }
    })

    it(`opt.mode 'blocks' is accepted`, function() {
        let r = buildInterpFun([{ d: 1, v: 10 }, { d: 3, v: 30 }], 'd', 'v', { mode: 'blocks' })
        assert.equal(typeof r, 'function')
    })

})


describe('simplify*: returnZone', function() {

    //spec: returnZone回傳實際採用之圖之分區, 故該分區單獨簡化後之分類須與未給returnZone者相同
    let fs = [['simplifyRamsey', simplifyRamsey, 9], ['simplifyRobertson1986', simplifyRobertson1986, 12], ['simplifyRobertson1990', simplifyRobertson1990, 9]]
    for (let [name, f, nz] of fs) {
        it(`${name}: the zone agrees with the returned class`, function() {
            let zs = [null, ...Array.from({ length: nz }, (_, i) => i + 1)]
            let n = 0
            for (let a of zs) {
                for (let b of zs) {
                    for (let numOfType of [3, 4, 5, 6]) {
                        for (let fsFirst of [true, false]) {
                            let msg = `${a},${b},${numOfType},${fsFirst}`
                            let c = f(a, b, { numOfType, fsFirst })
                            let z = f(a, b, { numOfType, fsFirst, returnZone: true })
                            if (c === '') {
                                assert.ok(z === null || f(z, null, { numOfType }) === '', msg)
                                continue
                            }
                            assert.ok(z === a || z === b, msg)
                            assert.equal(f(z, null, { numOfType }), c, msg)
                            n++
                        }
                    }
                }
            }
            assert.ok(n > 400, 'must cover the classified combinations')
        })
    }

    //spec: 僅有孔隙水壓圖之分區者回該分區; fsFirst為false且皆為砂性而分類不同者採孔隙水壓圖
    it(`simplifyRamsey: the pore pressure chart zone is returned when that chart is used`, function() {
        for (let z = 1; z <= 9; z++) {
            assert.equal(simplifyRamsey(null, z, { returnZone: true }), z)
            assert.equal(simplifyRamsey('', z, { returnZone: true }), z)
            assert.equal(simplifyRamsey(z, null, { returnZone: true }), z)
        }
        let o = { returnZone: true, fsFirst: false }
        assert.equal(simplifyRamsey(5, 9, { ...o, numOfType: 5 }), 9) //砂質粉砂與砂
        assert.equal(simplifyRamsey(9, 5, { ...o, numOfType: 5 }), 5)
        assert.equal(simplifyRamsey(5, 8, { ...o, numOfType: 6 }), 8)
        assert.equal(simplifyRamsey(5, 9, { ...o, numOfType: 5, fsFirst: true }), 5) //摩擦比圖優先
        assert.equal(simplifyRamsey(1, 6, { ...o, numOfType: 5 }), 1) //皆黏性採摩擦比圖
        assert.equal(simplifyRamsey(1, 9, { ...o, numOfType: 5 }), null) //一砂一黏無有效分類
        assert.equal(simplifyRamsey(null, null, { returnZone: true }), null)
    })

})


describe('column names containing a dot or brackets', function() {

    //spec: 相鄰兩列之深度檢測對含'.'或'[]'之欄名與一般欄名者相同(訊息內之欄名除外)
    let out = (f) => {
        try {
            return { ok: f() }
        }
        catch (e) {
            return { err: e.message }
        }
    }
    for (let [kd, ks, ke] of [['d.m', 's.m', 'e.m'], ['d[m]', 's[m]', 'e[m]']]) {

        it(`calcDepthStartEndByConnect: a gap and an overlap are found with '${ke}'`, function() {
            let run = (rows, a, b) => out(() => calcDepthStartEndByConnect(rows.map(([s, e]) => ({ [a]: s, [b]: e })), { keyDepthStart: a, keyDepthEnd: b }))
            for (let rows of [[[0, 1], [2, 3]], [[0, 1], [1, 3]], [[0, 2], [1, 3]], [[0, 1], [1.5, 2], [4, 5]]]) {
                let want = run(rows, 'depthStart', 'depthEnd')
                let got = run(rows, ks, ke)
                let back = got.ok ? { ok: renameKeys(got.ok, { [ks]: 'depthStart', [ke]: 'depthEnd' }) } : { err: got.err.replaceAll(ks, 'depthStart').replaceAll(ke, 'depthEnd') }
                assert.deepEqual(back, want, JSON.stringify(rows))
            }
            //間隔1~2以中點1.5相接
            assert.deepEqual(run([[0, 1], [2, 3]], ks, ke).ok.map((v) => [v[ks], v[ke]]), [[0, 1.5], [1.5, 3]])
        })

        it(`checkDepth, calcDepthStartEndByDepth and calcDepthStartEndByGroup find a repeated depth with '${kd}'`, function() {
            let rows = [{ [kd]: 1, group: 'a' }, { [kd]: 1, group: 'b' }, { [kd]: 2, group: 'b' }]
            assert.equal(checkDepth(rows, { keyDepth: kd }).length, 1)
            assert.ok(out(() => calcDepthStartEndByDepth(rows, { keyDepth: kd })).err, 'byDepth must throw')
            assert.ok(out(() => calcDepthStartEndByGroup(rows, { keyDepth: kd })).err, 'byGroup must throw')
            let good = [{ [kd]: 1, group: 'a' }, { [kd]: 2, group: 'b' }]
            assert.deepEqual(checkDepth(good, { keyDepth: kd }), [])
            assert.ok(out(() => calcDepthStartEndByDepth(good, { keyDepth: kd })).ok, 'byDepth must pass')
            assert.ok(out(() => calcDepthStartEndByGroup(good, { keyDepth: kd })).ok, 'byGroup must pass')
        })

    }

    //spec: 各處重複深度逐一列出, 不只列深度為0者
    for (let kd of ['depth', 'd.m', 'd[m]']) {
        it(`calcDepthStartEndByGroup lists every repeated depth with '${kd}'`, function() {
            let rows = [0, 0, 1, 1].map((d) => ({ [kd]: d, group: 'a' }))
            let want = `invalid rows[1].${kd}: must be > rows[0].${kd}; invalid rows[3].${kd}: must be > rows[2].${kd}`
            assert.deepEqual(out(() => calcDepthStartEndByGroup(rows, { keyDepth: kd })), { err: want })
        })
    }

})


describe('failure of a row is recorded in err', function() {

    //spec: 粒徑資料無法計算之列, 失敗原因記入err; 既有之err保留於前; 其餘列不受影響
    //第3列各界線粒徑皆為曲線上之點, 粗料(大於0.063或0.075mm)含量為100-40=60
    for (let [name, f, size, key] of [['calcIntrpPsdContentIso', calcIntrpPsdContentIso, 0.063, 'ctCoarseISO'], ['calcIntrpPsdContentUscs', calcIntrpPsdContentUscs, 0.075, 'ctCoarseUSCS']]) {
        it(`${name}: a row without size data`, function() {
            let rows = [{ id: 1 }, { id: 2, err: 'noted' }, { id: 3, GSD: `[100, 4.75, 2, ${size}, 0.005, 0.002, 0.001]`, GSP: '[100, 90, 80, 40, 20, 10, 0]' }]
            let r = f(rows, { useShowLog: false })
            assert.equal(r[0].id, 1)
            assert.equal(r[0].err, 'Error: invalid dt.GSD')
            assert.equal(r[1].err, 'noted, Error: invalid dt.GSD')
            assert.ok(!('err' in r[2]), 'a good row has no err')
            near(r[2][key], 60, key)
            assert.deepEqual(rows.slice(0, 2), [{ id: 1 }, { id: 2, err: 'noted' }], 'the input rows are not changed')
        })
    }

    //fault, 於判定特定數值時拋錯, 模擬逐列計算內部失敗(一般資料不致拋錯); 結束即還原
    let fault = (mark, f) => {
        let org = Number.isFinite
        Number.isFinite = (v) => {
            if (v === mark) {
                throw new Error('boom')
            }
            return org(v)
        }
        try {
            return f()
        }
        finally {
            Number.isFinite = org
        }
    }
    for (let [name, f, key, good] of [
        ['calcRelaPorous', calcRelaPorous, 'rd', { rd: 16, GS: 2.7 }],
        ['calcRelaPsdContent', calcRelaPsdContent, 'ctSand', { ctGravel: 0, ctSand: 60, ctSilt: 30, ctClay: 10 }],
        ['calcRelaPlasticity', calcRelaPlasticity, 'LL', { LL: 40, PL: 20 }],
    ]) {
        it(`${name}: an internal failure`, function() {
            let mark = 12.345678
            let rows = [{ id: 1, ...good, [key]: mark }, { id: 2, ...good }, { id: 3, ...good, [key]: mark, err: 'noted' }]
            let r = fault(mark, () => f(rows))
            assert.deepEqual([r[0].id, r[0].err, r[0][key]], [1, 'Error: boom', mark])
            assert.deepEqual([r[2].id, r[2].err], [3, 'noted, Error: boom'])
            assert.deepEqual(r[1], f([rows[1]])[0], 'the other row is not affected')
            assert.ok(!('err' in r[1]), 'a good row has no err')
            assert.deepEqual(rows[0], { id: 1, ...good, [key]: mark }, 'the input row is not changed')
        })
    }

    it(`addRowErr: joins with an existing err and does not repeat the same reason`, function() {
        let dt = { a: 1 }
        assert.deepEqual(addRowErr(dt, new Error('x')), { a: 1, err: 'Error: x' })
        assert.deepEqual(dt, { a: 1 })
        assert.deepEqual(addRowErr({ err: 'Error: w' }, new Error('x')), { err: 'Error: w, Error: x' })
        assert.deepEqual(addRowErr({ err: 'Error: x' }, new Error('x')), { err: 'Error: x' })
        for (let err of ['', null, undefined, 5, {}, []]) {
            assert.deepEqual(addRowErr({ err }, new TypeError('x')), { err: 'TypeError: x' })
        }
        for (let v of [null, undefined, 5]) {
            assert.deepEqual(addRowErr(v, new Error('x')), { err: 'Error: x' })
        }
    })

    it(`addRowErr: a row that cannot be copied keeps the reason`, function() {
        let bad = {
            get a() {
                throw new Error('getter')
            },
        }
        assert.deepEqual(addRowErr(bad, new Error('x')), { err: 'Error: x' })
        for (let f of [calcIntrpPsdContentIso, calcIntrpPsdContentUscs, calcRelaPorous]) {
            let r = f([bad], { useShowLog: false })
            assert.equal(r.length, 1)
            assert.match(r[0].err, /^Error: /)
        }
    })

})
