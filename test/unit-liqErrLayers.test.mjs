import assert from 'assert/strict'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import calcLiquefactionSpt from '../src/calcLiquefactionSpt.mjs'
import calcLiquefactionSptForCriticalPga from '../src/calcLiquefactionSptForCriticalPga.mjs'
import calcLiquefactionExtractErr from '../src/calcLiquefactionExtractErr.mjs'
import calcLiquefactionAddErr from '../src/calcLiquefactionAddErr.mjs'


//輸入列之err、各層提示之彙總與臨界PGA之計算次數(規格: sgud/rule/rulebook.md R-LIQ-OWNER-01〈已裁示之例外〉之「err非文字」「臨界PGA之上限」「各層提示之彙總」「臨界PGA之計算錯誤」)
//  A 各層之err為非文字且非陣列者視為空字串, 文字、陣列、未給者不變
//  B dtRes.errLayers為各層提示之彙總, dtRes.err只於計算過程有錯時有內容; 已加註深度之提示不重複加註
//  C 臨界PGA之計算次數以pgaMax / pgaSlice * (1 + 1e-9)取整
//  D 臨界PGA之ltdtRes各列與ltdtResp恆有err: ltdtRes各列為該PGA之calcLiquefactionSpt之dtRes.err, ltdtResp為各PGA者去重後合併; 只於計算過程有錯時有內容, 不加註深度, 不截斷


//silent, 執行期間不印console
let silent = (fn) => {
    let ol = console.log
    let ow = console.warn
    console.log = () => {}
    console.warn = () => {}
    try {
        return fn()
    }
    finally {
        console.log = ol
        console.warn = ow
    }
}


let method = 'sptHBF2017'
let msgGS = '比重為數字但<=0，自動清除' //relaPorous對GS=-1之提示, rd、rsat不受影響
let optLiq = { unitSvSvp: 'kPa', PGA: 0.3, Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1 }

//rowsSpt, 第2層帶提示, dt為第2層之附加欄位
let rowsSpt = (dt = {}) => ([
    { depthStart: 0, depthEnd: 2, soilClassification: 'SM', N60: 8, FC: 20, PI: 5, rsat: 19, rd: 17 },
    { depthStart: 2, depthEnd: 4, soilClassification: 'SM', N60: 12, FC: 15, PI: 4, rsat: 19.5, rd: 17.5, GS: -1, ...dt },
    { depthStart: 4, depthEnd: 6, soilClassification: 'SM', N60: 9, FC: 10, PI: 6, rsat: 18.8, rd: 16.8 },
])
let rowsOf = {
    SPT: (dt) => rowsSpt(dt),
    CPT: (dt) => rowsSpt(dt).map((v) => ({ ...v, coe_a: 0.85, qc: 4, fs: 0.03, u2: 0.05 })),
    VS: (dt) => rowsSpt(dt).map((v) => ({ ...v, Vs: 160 })),
}
let keyFS = { SPT: 'sptHBF2017-FS', CPT: 'cptHBF2017-FS', VS: 'vsHBF-FS' }

//notText, 非文字且非陣列之err
let notText = [
    ['null', null],
    ['數字5', 5],
    ['數字0', 0],
    ['NaN', NaN],
    ['true', true],
    ['false', false],
    ['物件', { a: 1 }],
]


describe(`unit-liqErrLayers: A 輸入列之err非文字且非陣列者視為空字串`, function() {

    for (let kind of ['SPT', 'CPT', 'VS']) {

        it(`calc('${kind}'): 有提示之層給非文字之err, 全部結果與給空字串相同`, function() {
            let ref = silent(() => calcLiquefaction.calc(kind, rowsOf[kind]({ err: '' }), optLiq))
            assert.equal(ref[1].err, msgGS) //前提: 該層有提示
            assert.ok(Number.isFinite(ref[1][keyFS[kind]]), '前提: 該層算得FS')
            for (let [tag, v] of notText) {
                let r = silent(() => calcLiquefaction.calc(kind, rowsOf[kind]({ err: v }), optLiq))
                assert.deepEqual(r, ref, tag)
            }
        })

        it(`calc('${kind}'): 文字附加於後, 陣列合併其內容, 未給與undefined只有提示`, function() {
            let errOf = (dt) => silent(() => calcLiquefaction.calc(kind, rowsOf[kind](dt), optLiq))[1].err
            assert.equal(errOf({ err: '註記' }), `註記, ${msgGS}`)
            assert.equal(errOf({ err: `註記, ${msgGS}` }), `註記, ${msgGS}`) //已含該提示者不重複
            assert.equal(errOf({ err: ['a', 'b'] }), `a,b, ${msgGS}`)
            assert.equal(errOf({}), msgGS)
            assert.equal(errOf({ err: undefined }), msgGS)
        })

    }

    it(`calcLiquefactionSpt: 有提示之層給非文字之err, 結果與給空字串相同且dtRes.err為空字串`, function() {
        let ref = silent(() => calcLiquefactionSpt(rowsSpt({ err: '' }), [method], optLiq))
        assert.ok(Number.isFinite(ref.ltdt[1][`${method}-FS`]), '前提: 該層算得FS')
        for (let [tag, v] of notText) {
            let r = silent(() => calcLiquefactionSpt(rowsSpt({ err: v }), [method], optLiq))
            assert.deepEqual(r, ref, tag)
            assert.equal(r.dtRes.err, '', tag)
        }
    })

    it(`calcLiquefactionSptForCriticalPga: 有提示之層給非文字之err, 判定與給空字串相同`, function() {
        let opt = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, pgaMax: 0.4, pgaSlice: 0.2 }
        let ref = silent(() => calcLiquefactionSptForCriticalPga(rowsSpt({ err: '' }), [method], opt))
        assert.equal(ref.ltdtResp[0][`${method}-FS-state`], '已液化') //前提: 有判定
        for (let [tag, v] of notText) {
            let r = silent(() => calcLiquefactionSptForCriticalPga(rowsSpt({ err: v }), [method], opt))
            assert.deepEqual([r.ltdtRes, r.ltdtResp], [ref.ltdtRes, ref.ltdtResp], tag)
        }
    })

    it(`該層無其他提示時, 非文字之err亦為空字串, 全部結果與給空字串相同`, function() {
        for (let kind of ['SPT', 'CPT', 'VS']) {
            let ref = silent(() => calcLiquefaction.calc(kind, rowsOf[kind]({ GS: undefined, err: '' }), optLiq))
            assert.equal(ref[1].err, '') //前提: 該層無提示
            assert.ok(Number.isFinite(ref[1][keyFS[kind]]), '前提: 該層算得FS')
            for (let [tag, v] of notText) {
                assert.deepEqual(silent(() => calcLiquefaction.calc(kind, rowsOf[kind]({ GS: undefined, err: v }), optLiq)), ref, `${kind} ${tag}`)
            }
        }
        let r = silent(() => calcLiquefactionSpt(rowsSpt({ GS: undefined, err: 5 }), [method], optLiq))
        assert.equal(r.ltdt[1].err, '')
        assert.deepEqual([r.dtRes.err, r.dtRes.errLayers], ['', ''])
    })

    it(`陣列之err於該層無其他提示時為空字串`, function() {
        let r = silent(() => calcLiquefactionSpt(rowsSpt({ GS: undefined, err: ['a', 'b'] }), [method], optLiq))
        assert.equal(r.ltdt[1].err, '')
        assert.equal(r.dtRes.errLayers, '')
    })

    it(`calcLiquefactionAddErr: dt.err非文字且非陣列者視為空字串, 文字、陣列、未給者不變`, function() {
        for (let [tag, v] of notText) {
            assert.deepEqual(calcLiquefactionAddErr({ err: v }, 'E'), { err: 'E' }, tag)
        }
        assert.deepEqual(calcLiquefactionAddErr({ err: '註記' }, 'E'), { err: '註記; E' })
        assert.deepEqual(calcLiquefactionAddErr({ err: ['a', 'b'] }, 'E'), { err: 'a,b; E' })
        assert.deepEqual(calcLiquefactionAddErr({}, 'E'), { err: 'E' })
        assert.deepEqual(calcLiquefactionAddErr({ err: '' }, 'E'), { err: 'E' })
    })

    it(`calcLiquefactionSpt: 最下列之err為null而計算有錯, dtRes.err只有該錯誤`, function() {
        //PGA為負時液化分析拋錯, 該錯誤併入dtRes.err
        let rows = rowsSpt()
        rows[2].err = null
        let r = silent(() => calcLiquefactionSpt(rows, [method], { ...optLiq, PGA: -0.5 }))
        assert.match(r.dtRes.err, /^Error: PGA\[/)
    })

})


describe(`unit-liqErrLayers: B 各層提示之彙總errLayers與深度標示`, function() {

    let run = (rows, opt = optLiq) => silent(() => calcLiquefactionSpt(rows, [method], opt)).dtRes

    it(`dtRes.errLayers為各層提示加註深度後之彙總, dtRes.err於無計算錯誤時為空字串`, function() {
        let rows = rowsSpt()
        rows[2].err = '註記'
        let dtRes = run(rows)
        assert.equal(dtRes.errLayers, `depth[2.000-4.000]: ${msgGS}; depth[4.000-6.000]: 註記`)
        assert.equal(dtRes.err, '')
    })

    it(`各層皆無提示時dtRes.errLayers為空字串`, function() {
        let rows = rowsSpt()
        delete rows[1].GS
        let dtRes = run(rows)
        assert.equal(dtRes.errLayers, '')
        assert.equal(dtRes.err, '')
    })

    it(`最下列之err非文字時不帶入dtRes.errLayers`, function() {
        for (let [tag, v] of [...notText, ['陣列', ['a']]]) {
            let rows = rowsSpt()
            delete rows[1].GS
            rows[2].err = v
            assert.equal(run(rows).errLayers, '', tag)
        }
    })

    it(`計算有錯時dtRes.err含該錯誤, dtRes.errLayers只含各層提示`, function() {
        let rows = rowsSpt()
        rows[0].err = '註記'
        let dtRes = run(rows, { ...optLiq, PGA: -0.5 })
        assert.match(dtRes.err, /^depth\[0\.000-2\.000\]: 註記; Error: PGA\[/)
        assert.equal(dtRes.errLayers, 'depth[0.000-2.000]: 註記')
    })

    it(`計算有錯時前處理之提示不存在, dtRes.errLayers只含輸入所帶之文字`, function() {
        let dtRes = run(rowsSpt({ err: '註記' }), { ...optLiq, PGA: -0.5 }) //該層另有GS之提示
        assert.equal(dtRes.errLayers, 'depth[2.000-4.000]: 註記')
    })

    it(`一層有多則以分號分隔之提示者整段保留, 他層有相同之提示亦不去除`, function() {
        let rows = rowsSpt()
        delete rows[1].GS
        rows[0].err = 'x; y'
        rows[1].err = 'x; y'
        rows[2].err = 'y'
        assert.equal(run(rows).errLayers, 'depth[0.000-2.000]: x; y; depth[2.000-4.000]: x; y; depth[4.000-6.000]: y')
    })

    it(`逾1000字截斷並加上'...', 恰1000字者不截斷`, function() {
        let of = (n) => {
            let rows = rowsSpt()
            delete rows[1].GS
            rows[2].err = 'a'.repeat(n - 'depth[4.000-6.000]: '.length)
            return run(rows).errLayers
        }
        assert.equal(of(1000), `depth[4.000-6.000]: ${'a'.repeat(980)}`)
        assert.equal(of(1001), `depth[4.000-6.000]: ${'a'.repeat(980)}...`)
    })

    it(`輸入列之同名欄位errLayers不影響彙總`, function() {
        let rows = rowsSpt()
        rows[2].errLayers = 'x'
        assert.equal(run(rows).errLayers, `depth[2.000-4.000]: ${msgGS}`)
    })

    it(`err以本層之深度標示起首者不重複加註, 以他層或非深度標示之depth[起首者保留文字並加註本層深度`, function() {
        let of = (err) => {
            let rows = rowsSpt()
            delete rows[1].GS
            rows[2].err = err
            return run(rows).errLayers
        }
        assert.equal(of('depth[4.000-6.000]: 註記'), 'depth[4.000-6.000]: 註記')
        assert.equal(of('depth[0.000-2.000]: 註記'), 'depth[4.000-6.000]: depth[0.000-2.000]: 註記')
        assert.equal(of('depth[abc]非數字'), 'depth[4.000-6.000]: depth[abc]非數字')
    })

    it(`臨界PGA: <方法>-err之各提示只加註所屬層之深度`, function() {
        //第2層缺N60, 該層之方法訊息於各PGA皆出現
        let rows = rowsSpt()
        rows[1].N60 = ''
        let ref = silent(() => calcLiquefactionSpt(rowsSpt().map((v, k) => (k === 1 ? { ...v, N60: '' } : v)), [method], { ...optLiq, PGA: 0.4 })).dtRes[`${method}-err`]
        assert.match(ref, /^depth\[2\.000-4\.000\]: /) //前提: 該層有方法訊息
        let r = silent(() => calcLiquefactionSptForCriticalPga(rows, [method], { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, pgaMax: 0.4, pgaSlice: 0.2 }))
        assert.equal(r.ltdtResp[0][`${method}-err`], ref)
        assert.equal(r.ltdtRes[1][`${method}-err`], ref)
    })

    it(`臨界PGA: keysPick給'errLayers'時ltdtRes各列與ltdtResp皆有各層提示, 未給時無此欄`, function() {
        let opt = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, pgaMax: 0.4, pgaSlice: 0.2 }
        let r = silent(() => calcLiquefactionSptForCriticalPga(rowsSpt(), [method], { ...opt, keysPick: ['errLayers'] }))
        let s = `depth[2.000-4.000]: ${msgGS}`
        assert.deepEqual(r.ltdtRes.map((v) => v.errLayers), [s, s])
        assert.equal(r.ltdtResp[0].errLayers, s)
        let r2 = silent(() => calcLiquefactionSptForCriticalPga(rowsSpt(), [method], opt))
        assert.equal('errLayers' in r2.ltdtResp[0], false)
    })

    it(`calcLiquefactionExtractErr: 已加註深度之彙總原樣合併, 其餘(含以depth[起首之方法訊息)加註該列深度`, function() {
        let rows = [
            { 'depthStart': 4, 'depthEnd': 6, 'm-err': 'depth[0.000-2.000]: a; depth[2.000-4.000]: b' },
            { 'depthStart': 4, 'depthEnd': 6, 'm-err': 'depth[0.000-2.000]: a; depth[2.000-4.000]: c' },
        ]
        assert.equal(calcLiquefactionExtractErr(rows)['m-err'], 'depth[0.000-2.000]: a; depth[2.000-4.000]: b; depth[2.000-4.000]: c')
        for (let msg of ['depth[-1]<0', 'depth[Infinity]非數字', 'depth[1-2]a', 'x depth[0.000-2.000]: a']) {
            assert.equal(calcLiquefactionExtractErr([{ 'depthStart': 4, 'depthEnd': 6, 'm-err': msg }])['m-err'], `depth[4.000-6.000]: ${msg}`)
        }
        //起訖深度為負值、空值或非數字時之標示亦可辨識
        for (let tag of ['depth[-2.000--1.000]: ', 'depth[-]: ', 'depth[a-5.000]: ']) {
            assert.equal(calcLiquefactionExtractErr([{ 'depthStart': 4, 'depthEnd': 6, 'm-err': `${tag}a` }])['m-err'], `${tag}a`)
        }
    })

})


describe(`unit-liqErrLayers: C 臨界PGA之計算次數含上限`, function() {

    let pgasOf = (pgaMax, pgaSlice) => {
        let opt = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, pgaMax, pgaSlice, usePL: false, useStl: false, useH1PL: false }
        return silent(() => calcLiquefactionSptForCriticalPga(rowsSpt(), [method], opt)).ltdtRes.map((v) => v.inputPGA)
    }

    //cs, [pgaMax, pgaSlice, 次數, 是否為相除之浮點值略小於整數者]
    let cs = [
        [0.6, 0.2, 3, true],
        [0.3, 0.1, 3, true],
        [0.6, 0.1, 6, true],
        [0.6, 0.05, 12, true],
        [0.58, 0.02, 29, true],
        [0.4, 0.2, 2, false],
        [0.5, 0.2, 2, false], //非整數倍, 不計算超過上限者
        [0.59, 0.2, 2, false],
        [2, 0.2, 10, false],
        [2, 0.02, 100, false],
    ]
    for (let [pgaMax, pgaSlice, n, b] of cs) {
        it(`pgaMax ${pgaMax}、pgaSlice ${pgaSlice}: 計算${n}次, 最後一個PGA不超過上限`, function() {
            assert.equal(Math.floor(pgaMax / pgaSlice) < n, b) //前提: 是否屬浮點值略小於整數者
            let pgas = pgasOf(pgaMax, pgaSlice)
            assert.equal(pgas.length, n)
            assert.ok(pgas[n - 1] <= pgaMax * (1 + 1e-9))
        })
    }

    it(`比值低於整數不到相對1e-9者視為整數倍, 逾此者不計入`, function() {
        assert.equal(pgasOf(0.5999999999, 0.2).length, 3)
        assert.equal(pgasOf(0.599999998, 0.2).length, 2)
    })

    it(`只有上限那一次才達門檻者, 判為已達且臨界PGA為上限`, function() {
        let opt = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, usePL: false, useStl: false, useH1PL: false }
        let crit = (pgaMax, pgaSlice) => silent(() => calcLiquefactionSptForCriticalPga(rowsSpt(), [method], { ...opt, pgaMax, pgaSlice }))
        let fine = crit(1, 0.001).ltdtResp[0][`${method}-FS-failurePGA`] //門檻所在
        assert.ok(fine > 0.03 && fine < 1, '前提: 門檻於範圍內')
        //取間隔使門檻落於第2次與第3次之間, 且3倍間隔相除之浮點值略小於3
        let slice = null
        for (let i = 0; i < 1000 && slice === null; i += 1) {
            let s = Number((fine / 2.5 + i * 1e-5).toFixed(5))
            let m = Number((s * 3).toFixed(5))
            if (m / s < 3 && s * 2 < fine - 0.001 && m > fine) {
                slice = [m, s]
            }
        }
        assert.ok(slice !== null, '前提: 有此間隔')
        let r = crit(...slice)
        assert.deepEqual(r.ltdtRes.map((v) => v[`${method}-FS-state`] === '已液化'), [false, false, true])
        assert.equal(r.ltdtResp[0][`${method}-FS-state`], '已液化')
        assert.ok(Math.abs(r.ltdtResp[0][`${method}-FS-failurePGA`] - slice[0]) < 1e-9)
    })

})


describe(`unit-liqErrLayers: D 臨界PGA之計算錯誤err`, function() {

    let optC = { Mw: 7, waterLevelUsual: 1, waterLevelDesign: 1, pgaMax: 0.6, pgaSlice: 0.2 }
    let msgGap = 'Error: invalid rows[1].depthStart: must be equal to rows[0].depthEnd'

    //rowsGap, 第2層之起始深度與第1層之結束深度不連續, 液化分析拋錯
    let rowsGap = () => {
        let rows = rowsSpt()
        delete rows[1].GS
        rows[1].depthStart = 2.5
        return rows
    }

    let crit = (rows, opt = {}, ms = [method]) => silent(() => calcLiquefactionSptForCriticalPga(rows, ms, { ...optC, ...opt }))

    //errSpt, 各PGA直接呼叫calcLiquefactionSpt所得之dtRes.err
    let errSpt = (rows, pgas) => pgas.map((PGA) => silent(() => calcLiquefactionSpt(rows, [method], { ...optC, PGA })).dtRes.err)

    //withStub, 於fn執行期間將SPT之方法sptHBF2017換為替身, 依PGA拋出指定之錯誤(errs依PGA由小到大, ''為不拋錯)
    let withStub = (errs, fn) => {
        let kp = calcLiquefaction.mLiques.SPT
        let orig = kp[method]
        kp[method] = (row) => {
            let e = errs[Math.round(row.PGA / optC.pgaSlice) - 1]
            if (e !== '') {
                throw new Error(e)
            }
            return orig(row)
        }
        try {
            return fn()
        }
        finally {
            kp[method] = orig
        }
    }

    it(`計算過程有錯: ltdtRes各列與ltdtResp之err皆為該錯誤, 同calcLiquefactionSpt之dtRes.err, 不加註深度`, function() {
        let r = crit(rowsGap())
        let pgas = r.ltdtRes.map((v) => v.inputPGA)
        assert.equal(pgas.length, 3)
        assert.deepEqual(r.ltdtRes.map((v) => v.err), [msgGap, msgGap, msgGap])
        assert.deepEqual(r.ltdtRes.map((v) => v.err), errSpt(rowsGap(), pgas))
        assert.deepEqual(r.ltdtResp.map((v) => v.err), [msgGap])
        assert.equal(r.ltdtResp[0][`${method}-FS-state`], '') //該孔無判定, 原因由err得知
    })

    it(`計算過程有錯且各層有註記: err為各層註記(只加註所屬層之深度)與該錯誤, errLayers只含各層註記`, function() {
        for (let [k, tag] of [[0, 'depth[0.000-2.000]: '], [2, 'depth[4.000-6.000]: ']]) {
            let rows = rowsGap()
            rows[k].err = '註記'
            let r = crit(rows, { keysPick: ['errLayers'] })
            for (let v of [...r.ltdtRes, ...r.ltdtResp]) {
                assert.equal(v.err, `${tag}註記; ${msgGap}`)
                assert.equal(v.errLayers, `${tag}註記`)
            }
        }
    })

    it(`計算未出錯: err為空字串, 各層提示仍在errLayers與<方法>-err`, function() {
        let rows = rowsSpt()
        rows[2].N60 = ''
        let r = crit(rows, { keysPick: ['errLayers'] })
        for (let v of [...r.ltdtRes, ...r.ltdtResp]) {
            assert.equal(v.err, '')
            assert.match(v.errLayers, /^depth\[2\.000-4\.000\]: /)
        }
        assert.match(r.ltdtResp[0][`${method}-err`], /^depth\[4\.000-6\.000\]: /)
    })

    it(`各PGA之錯誤不同: ltdtRes各列只有該PGA之錯誤, ltdtResp依PGA次序合併且同文字者只取一次`, function() {
        let of = (errs) => {
            let r = withStub(errs, () => crit(rowsSpt()))
            return [r.ltdtRes.map((v) => v.err), r.ltdtResp[0].err]
        }
        assert.deepEqual(of(['e1', 'e2', 'e3']), [['Error: e1', 'Error: e2', 'Error: e3'], 'Error: e1; Error: e2; Error: e3'])
        assert.deepEqual(of(['e1', 'e2', 'e1']), [['Error: e1', 'Error: e2', 'Error: e1'], 'Error: e1; Error: e2'])
        //最後一個PGA未出錯時其列為空字串, ltdtResp仍有先前之錯誤
        assert.deepEqual(of(['e1', '', '']), [['Error: e1', '', ''], 'Error: e1'])
        assert.deepEqual(of(['', '', 'e3']), [['', '', 'Error: e3'], 'Error: e3'])
        assert.deepEqual(of(['', '', '']), [['', '', ''], ''])
    })

    it(`各PGA之錯誤不同且各層有註記: ltdtResp之註記只取一次`, function() {
        let rows = rowsSpt()
        rows[0].err = '註記'
        let r = withStub(['e1', 'e2', 'e2'], () => crit(rows))
        assert.equal(r.ltdtResp[0].err, 'depth[0.000-2.000]: 註記; Error: e1; Error: e2')
    })

    it(`各層註記逾1000字時, err仍保有錯誤原因`, function() {
        let rows = rowsGap()
        rows[0].err = 'a'.repeat(2000)
        let r = crit(rows)
        let e = errSpt(rows, [0.6])[0]
        assert.ok(e.length > 1000 && e.endsWith(`; ${msgGap}`)) //前提
        assert.deepEqual([...r.ltdtRes, ...r.ltdtResp].map((v) => v.err), [e, e, e, e])
    })

    it(`keysPick含'err': 值相同且只有一欄, 位置依keysPick; 未含者置於最後`, function() {
        let r = crit(rowsGap(), { keysPick: ['err', 'depthEnd'] })
        for (let v of [...r.ltdtRes, ...r.ltdtResp]) {
            assert.equal(v.err, msgGap)
            assert.deepEqual(Object.keys(v).slice(0, 2), ['err', 'depthEnd'])
        }
        let r2 = crit(rowsGap(), { keysPick: ['depthEnd'] })
        for (let v of [...r2.ltdtRes, ...r2.ltdtResp]) {
            assert.equal(Object.keys(v).at(-1), 'err')
        }
    })

    it(`除err外, ltdtRes與ltdtResp之欄位與keysPick未含err者同, 各旗標皆關閉時亦有err`, function() {
        let off = { useFS: false, usePL: false, useStl: false, useH1PL: false }
        let r = crit(rowsGap(), off)
        assert.deepEqual(Object.keys(r.ltdtRes[0]), ['inputPGA', `${method}-err`, 'err'])
        assert.deepEqual(r.ltdtResp, [{ [`${method}-err`]: '', 'err': msgGap }])
    })

    it(`pgaMax小於pgaSlice而無任何計算者, ltdtRes為空陣列, ltdtResp為各欄皆為空字串之一列(含err)`, function() {
        let r = crit(rowsSpt(), { pgaMax: 0.1, pgaSlice: 0.2 })
        let ref = crit(rowsSpt(), { pgaMax: 0.2, pgaSlice: 0.2 })
        assert.deepEqual(r.ltdtRes, [])
        assert.equal(r.ltdtResp.length, 1)
        assert.deepEqual(Object.keys(r.ltdtResp[0]), Object.keys(ref.ltdtResp[0]))
        assert.ok(Object.keys(r.ltdtResp[0]).includes('err'))
        assert.ok(Object.values(r.ltdtResp[0]).every((v) => v === ''))
    })

})
