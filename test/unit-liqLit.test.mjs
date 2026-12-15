import assert from 'assert'
import calcLiquefaction from '../src/calcLiquefaction.mjs'
import { KGF, KGF_PKG, vstarAndrus, vstarNceer, msfOf, refVs, refHbf, kvHbf, shQc1, shC2, refShibata, shibataTable1 } from './tools/liqRefLit.mjs'


//規則 R-LIQ-LIT-01(sgud/rule/rulebook.md): 三個Vs法(vsAndrus、vsNCEER、vsHBF)與cptShibata1988之公式依文獻定義
//期望值之來源: 文獻印出之數值(GCR 03-854 §3.1算例、Youd 2001 CRR7.5(Vs1=100)=0.033、Shibata & Teparaksa 1988 Table 1)
//與獨立參考解(test/tools/liqRefLit.mjs, 不引用src; 公式逐式註明出處), 二者皆不取自被測之src
//本套件以g=9.81換算kgf/cm2與kPa(src/cnst.mjs), 故與本套件逐位比對之Shibata參考解以98.1換算; 與文獻表比對者以定義值98.0665換算且容差涵蓋兩者之差(約0.03%)

const VS = calcLiquefaction.mLiques.VS
const CPT = calcLiquefaction.mLiques.CPT

//近似相等(相對容差)
const near = (a, b, rel = 1e-9) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b), 1e-300)

//sv=0等輸入會令共通欄位之偵測於console印出錯誤文字, 不影響回傳; 測試時靜音
const quiet = (fn) => {
    let o = { log: console.log, error: console.error, warn: console.warn }
    console.log = () => {}
    console.error = () => {}
    console.warn = () => {}
    try {
        return fn()
    }
    finally {
        console.log = o.log
        console.error = o.error
        console.warn = o.warn
    }
}

//失敗時才組訊息(大量格點時避免逐格JSON.stringify)
const check = (cond, what, row, r) => {
    if (!cond) {
        assert.fail(`${what}: row=${JSON.stringify(row)} result=${JSON.stringify(r)}`)
    }
}

//stateFS之「Vs1[<值>]>=<V*名>[<值>]」解析
const parseVsState = (s) => {
    let m = /^Vs1\[([^\]]+)\]>=(V\*|Vs1c)\[([^\]]+)\]$/.exec(s)
    return m ? { Vs1: Number(m[1]), name: m[2], Vstar: Number(m[3]) } : null
}

//Vs法之基準輸入: svpUsual=svpDesign=100使Cvs=1(Vs1=Vs), 便於以Vs直接指定Vs1
const vsRow = (o = {}) => ({ waterLevelDesign: 1, depth: 4.6, Vs: 150, FC: 10, svpUsual: 100, svpDesign: 100, sv: 160, PGA: 0.2, Mw: 7.5, ...o })

//Shibata之基準輸入(qc單位MPa, 應力kPa)
const shRow = (o = {}) => ({ waterLevelDesign: 0, depth: 5, coe_a: 0.8, qc: 5, fs: 0.05, u2: 0.1, sv: 95, svpUsual: 55.76, svpDesign: 55.76, PGA: 0.3, Mw: 7.5, D50: 0.3, ...o })
const callSh = (row) => quiet(() => CPT.cptShibata1988(row))


describe(`unit-liqLit: 文獻值(Vs法二式; 期望值為文獻印出之數值)`, function() {

    it(`vsAndrus: NIST GCR 03-854 §3.1 算例(Vs=134, σv=84.0, σ'v=52.7, amax=0.13g, Mw=7.0, FC=24, 深4.6m; 印出 Vs1 158, V* 206, CRR 0.119, CSR 0.131, Fs 0.91)之 FS 為 0.90±0.01`, function() {
        let r = VS.vsAndrus(vsRow({ depth: 4.6, Vs: 134, FC: 24, svpUsual: 52.7, svpDesign: 52.7, sv: 84.0, PGA: 0.13, Mw: 7.0 }))
        //CRR、CSR取三位小數印出值, 容差0.002(印出值捨入±0.0005, 文獻rd取0.97、本套件取Blake有理式0.968)
        assert.ok(Math.abs(r.CRR - 0.119) <= 0.002, `CRR[${r.CRR}]應約0.119`)
        assert.ok(Math.abs(r.CSR - 0.131) <= 0.002, `CSR[${r.CSR}]應約0.131`)
        assert.ok(Math.abs(r.FS - 0.90) <= 0.01, `FS[${r.FS}]應為0.90±0.01`)
        assert.strictEqual(r.err, '')
    })

    it(`vsAndrus: Youd 等(2001) p.825 CRR7.5(Vs1=100, FC<=5%)=0.033`, function() {
        //svpUsual=100使Vs1=Vs=100, Mw=7.5使MSF=1
        let r = VS.vsAndrus(vsRow({ Vs: 100, FC: 5, Mw: 7.5 }))
        assert.ok(Math.abs(r.CRR75 - 0.033) <= 0.0005, `CRR75[${r.CRR75}]應約0.033`)
        assert.strictEqual(r.CRR, r.CRR75, 'Mw=7.5時MSF=1')
    })

    it(`vsNCEER: NCEER-97-0022 式(23) CRR7.5 = 0.03(Vs1/100)^2 + 0.9[1/(Vs1c-Vs1) - 1/Vs1c], 手算 Vs1=100、Vs1c=220 得 0.033409`, function() {
        let hand = 0.03 * (100 / 100) ** 2 + 0.9 * (1 / (220 - 100) - 1 / 220) //=0.03+0.9*(0.0083333-0.0045455)
        assert.ok(Math.abs(hand - 0.033409) < 1e-6, '手算前提')
        let r = VS.vsNCEER(vsRow({ Vs: 100, FC: 5, Mw: 7.5 }))
        assert.ok(near(r.CRR75, hand, 1e-12), `CRR75[${r.CRR75}]應為${hand}`)
    })

})


describe(`unit-liqLit: Vs法二式逐式比對獨立參考解(格點; vsAndrus、vsNCEER)`, function() {

    let depths = [2.5, 4.6, 9.3, 15.7]
    let Vss = [80, 120, 150, 180, 200, 205, 210, 214, 230, 260]
    let FCs = [0, 5, 12.5, 20, 28, 35, 60]
    let svpUsuals = [0, 15, 35, 50, 100, 250] //含0與Cvs上限(<=26.03kPa時Cvs取1.4)之內外
    let svpDesigns = [30, 80]
    let PGAs = [0.1, 0.3]
    let Mws = [6, 7.5, 8.2]

    for (let [kind, m, nameV] of [['andrus', 'vsAndrus', 'V*'], ['nceer', 'vsNCEER', 'Vs1c']]) {
        it(`${m}: ${depths.length * Vss.length * FCs.length * svpUsuals.length * svpDesigns.length * PGAs.length * Mws.length}格(深度×Vs×FC×svpUsual×svpDesign×PGA×Mw)之 CRR75、CRR、CSR、FS 與參考解相對差<=1e-9; Vs1>=V*者為非液化(FS=3, CRR與CSR為'-', stateFS記Vs1與V*之值)`, function() {
            let n = { noliq: 0, capped: 0, low: 0, mid: 0 }
            for (let depth of depths) {
                for (let Vs of Vss) {
                    for (let FC of FCs) {
                        for (let svpUsual of svpUsuals) {
                            for (let svpDesign of svpDesigns) {
                                for (let PGA of PGAs) {
                                    for (let Mw of Mws) {
                                        let row = { waterLevelDesign: 1, depth, Vs, FC, svpUsual, svpDesign, sv: 1.6 * svpDesign, PGA, Mw }
                                        let ref = refVs(kind, row)
                                        let r = VS[m](row)
                                        if (ref.noliq) {
                                            n.noliq++
                                            let ps = parseVsState(r.stateFS)
                                            check(r.FS === 3 && r.CRR === '-' && r.CSR === '-' && r.err === '', '非液化之輸出', row, r)
                                            check(ps !== null && ps.name === nameV && near(ps.Vs1, ref.Vs1) && near(ps.Vstar, ref.Vstar), 'stateFS之Vs1與V*', row, r)
                                        }
                                        else {
                                            let raw = ref.CRR / ref.CSR
                                            check(near(r.CRR75, ref.CRR75) && near(r.CRR, ref.CRR) && near(r.CSR, ref.CSR), 'CRR75、CRR、CSR', row, r)
                                            if (raw > 3) {
                                                n.capped++
                                                check(r.FS === 3 && /^FS\[[^\]]+\]>3，強制改為3$/.test(r.stateFS), 'FS上限3', row, r)
                                            }
                                            else {
                                                if (raw < 1) {
                                                    n.low++
                                                }
                                                else {
                                                    n.mid++
                                                }
                                                check(near(r.FS, raw) && r.stateFS === '', 'FS=CRR/CSR', row, r)
                                            }
                                            check(r.err === '', 'err為空', row, r)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
            //鑑別力前提: 格點須同時涵蓋非液化、FS上限、FS<1、1<=FS<3
            assert.ok(n.noliq > 100 && n.capped > 100 && n.low > 100 && n.mid > 100, `格點應涵蓋四類結果: ${JSON.stringify(n)}`)
        })
    }

})


describe(`unit-liqLit: Vs法二式之斷點與邊界(兩側皆驗)`, function() {

    //Vs1>=V*之判定與V*之取值: 以stateFS內之V*值(非液化時才有)驗各FC之V*
    const vstarOf = (m, FC) => {
        let r = VS[m](vsRow({ Vs: 400, FC })) //Vs1=400遠大於各V*
        let ps = parseVsState(r.stateFS)
        assert.ok(ps !== null, `FC[${FC}]應判為非液化: ${r.stateFS}`)
        return ps.Vstar
    }

    it(`vsAndrus: V*(FC) = 215(FC<=5)、215-0.5(FC-5)(5<FC<35)、200(FC>=35), 斷點兩側`, function() {
        for (let FC of [0, 4.999, 5, 5.001, 12.5, 19.999, 20, 20.001, 34.999, 35, 35.001, 60]) {
            assert.ok(near(vstarOf('vsAndrus', FC), vstarAndrus(FC), 1e-12), `FC[${FC}]之V*應為${vstarAndrus(FC)}`)
        }
        //斷點三點之文獻值
        assert.strictEqual(vstarOf('vsAndrus', 5), 215)
        assert.strictEqual(vstarOf('vsAndrus', 35), 200)
        assert.strictEqual(vstarOf('vsAndrus', 20), 207.5)
    })

    it(`vsNCEER: Vs1c(FC) = 220(FC<=5)、220-(FC-5)*2/3(5<FC<35, 本套件之線性內插, 恰過文獻之FC=20→210)、200(FC>=35)(1997年版: FC=35取200), 斷點兩側`, function() {
        for (let FC of [0, 4.999, 5, 5.001, 12.5, 19.999, 20, 20.001, 34.999, 35, 35.001, 60]) {
            assert.ok(near(vstarOf('vsNCEER', FC), vstarNceer(FC), 1e-12), `FC[${FC}]之Vs1c應為${vstarNceer(FC)}`)
        }
        assert.strictEqual(vstarOf('vsNCEER', 5), 220)
        assert.ok(near(vstarOf('vsNCEER', 20), 210, 1e-12), 'FC=20文獻值210')
        assert.strictEqual(vstarOf('vsNCEER', 35), 200)
    })

    for (let [m, V, FC] of [['vsAndrus', 215, 5], ['vsAndrus', 207.5, 20], ['vsAndrus', 200, 35], ['vsNCEER', 220, 5], ['vsNCEER', 210, 20], ['vsNCEER', 200, 35]]) {
        it(`${m}: FC=${FC}之V*為${V}, Vs1=V*(含)判為非液化(CRR為'-'), Vs1略小於V*仍計CRR(數值, FS取上限3)`, function() {
            let at = VS[m](vsRow({ Vs: V, FC }))
            assert.strictEqual(at.CRR, '-', 'Vs1=V*: 非液化')
            assert.strictEqual(at.FS, 3)
            let above = VS[m](vsRow({ Vs: V * (1 + 1e-9), FC }))
            assert.strictEqual(above.CRR, '-', 'Vs1略大於V*: 非液化')
            let below = VS[m](vsRow({ Vs: V * (1 - 1e-9), FC }))
            assert.strictEqual(typeof below.CRR, 'number', `Vs1略小於V*: 式有定義[${below.CRR}]`)
            assert.ok(below.CRR > 1e6, 'CRR於V*附近發散')
            assert.strictEqual(below.FS, 3)
        })
    }

    it(`vsNCEER: MSF=(Mw/7.5)^-3.3(Mw<=7.5)、(Mw/7.5)^-2.56(Mw>7.5), 7.5之兩側與遠端`, function() {
        for (let Mw of [5.5, 6, 7, 7.4999, 7.5, 7.5001, 8, 8.5]) {
            let r = VS.vsNCEER(vsRow({ Vs: 150, FC: 10, Mw }))
            let n = Mw <= 7.5 ? -3.3 : -2.56
            assert.ok(near(r.CRR / r.CRR75, msfOf(Mw, n), 1e-12), `Mw[${Mw}]之MSF應取指數${n}`)
        }
        //前提: 7.5兩側之MSF在兩指數下不同(相對差大於容差), 否則兩側之案無鑑別力
        for (let Mw of [7.4999, 7.5001]) {
            assert.ok(Math.abs(msfOf(Mw, -3.3) / msfOf(Mw, -2.56) - 1) > 1e-6, '兩指數之MSF相對差須大於容差')
        }
    })

    it(`vsAndrus: MSF=(Mw/7.5)^-2.56(不分Mw大小, 與vsNCEER於Mw<=7.5之-3.3不同)`, function() {
        for (let Mw of [5.5, 6, 7, 7.4999, 7.5, 7.5001, 8, 8.5]) {
            let r = VS.vsAndrus(vsRow({ Vs: 150, FC: 10, Mw }))
            assert.ok(near(r.CRR / r.CRR75, msfOf(Mw, -2.56), 1e-12), `Mw[${Mw}]之MSF應取指數-2.56`)
        }
        assert.ok(Math.abs(msfOf(6, -3.3) / msfOf(6, -2.56) - 1) > 0.05, '前提: Mw=6時兩指數之MSF差異明顯')
    })

})


describe(`unit-liqLit: Vs法二式之應力角色(Vs1以svpUsual正規化, CSR以svpDesign)與Cvs上限`, function() {

    for (let m of ['vsAndrus', 'vsNCEER']) {

        it(`${m}: Vs1 = Cvs*Vs, Cvs=min((100/svpUsual)^0.25, 1.4); CRR只隨svpUsual、不隨svpDesign; CSR只隨svpDesign與sv、不隨svpUsual`, function() {
            //svpUsual=50(Cvs=1.189, 未達上限)
            let a = VS[m](vsRow({ Vs: 150, svpUsual: 50, svpDesign: 80, sv: 128 }))
            let b = VS[m](vsRow({ Vs: 150, svpUsual: 50, svpDesign: 30, sv: 48 })) //改svpDesign(sv同比例), CSR之sv/svp不變
            let c = VS[m](vsRow({ Vs: 150, svpUsual: 70, svpDesign: 80, sv: 128 })) //只改svpUsual
            assert.strictEqual(a.CRR, b.CRR, 'CRR不隨svpDesign')
            assert.strictEqual(a.CSR, c.CSR, 'CSR不隨svpUsual')
            assert.notStrictEqual(a.CRR, c.CRR, 'CRR隨svpUsual')
            //改sv/svpDesign之比值: CSR隨之成比例變, CRR不變
            let d = VS[m](vsRow({ Vs: 150, svpUsual: 50, svpDesign: 40, sv: 128 }))
            assert.strictEqual(a.CRR, d.CRR)
            assert.ok(near(d.CSR / a.CSR, 2, 1e-12), 'svpDesign減半則CSR加倍')
            //Vs1之值: 以非液化時stateFS內之Vs1驗(Vs=300、svpUsual=50)
            let nl = VS[m](vsRow({ Vs: 300, svpUsual: 50, svpDesign: 80, sv: 128 }))
            assert.ok(near(parseVsState(nl.stateFS).Vs1, 300 * (100 / 50) ** 0.25, 1e-12), 'Vs1=Vs*(100/svpUsual)^0.25')
        })

        it(`${m}: Cvs上限1.4: svpUsual<=26.03kPa(含0)時Vs1皆為1.4*Vs; svpUsual=26.5(未達上限)者小於1.4*Vs`, function() {
            //Vs=400使Vs1遠大於V*(Cvs最小取0.7), 以stateFS之Vs1值驗
            let vs1 = (svpUsual) => parseVsState(VS[m](vsRow({ Vs: 400, svpUsual })).stateFS).Vs1
            for (let su of [0, 1, 10, 20, 26]) {
                assert.ok(near(vs1(su), 560, 1e-12), `svpUsual[${su}]: Cvs取上限1.4`)
            }
            assert.ok(vs1(26.5) < 560 && near(vs1(26.5), 400 * (100 / 26.5) ** 0.25, 1e-12), 'svpUsual=26.5: Cvs=(100/26.5)^0.25<1.4')
            assert.ok(near(vs1(100), 400, 1e-12), 'svpUsual=100: Cvs=1')
            assert.ok(near(vs1(400), 400 * 0.25 ** 0.25, 1e-12), 'svpUsual=400: Cvs<1')
        })

        it(`${m}: svpUsual為0時Cvs取1.4(不為Infinity或NaN), 輸出無err`, function() {
            let r = VS[m](vsRow({ Vs: 120, svpUsual: 0 }))
            assert.strictEqual(r.err, '')
            assert.ok(Number.isFinite(r.FS) && Number.isFinite(r.CRR), 'FS與CRR為有限數')
        })

    }

})


describe(`unit-liqLit: Vs法二式之非液化、svpDesign=0 與 depth>20m 之先後`, function() {

    for (let [m, nameV] of [['vsAndrus', 'V*'], ['vsNCEER', 'Vs1c']]) {

        it(`${m}: Vs1>=${nameV} 為非液化: FS=3, CRR與CSR為'-', stateFS記Vs1與${nameV}之值(同sptHBF之N160cs>=39)`, function() {
            let r = VS[m](vsRow({ Vs: 260, FC: 10 }))
            assert.strictEqual(r.FS, 3)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.CSR, '-')
            assert.strictEqual(r.CRR75, '')
            assert.strictEqual(r.err, '')
            let ps = parseVsState(r.stateFS)
            assert.ok(ps !== null && ps.name === nameV && ps.Vs1 === 260, `stateFS[${r.stateFS}]`)
        })

        it(`${m}: svpDesign=0 時既有慣例(CSR=1e20, FS約0)優先於非液化判定: Vs1>=${nameV}者 CSR=1e20、CRR='-'、FS=0, stateFS記svpDesign=0且Vs1>=${nameV}`, function() {
            let r = VS[m](vsRow({ Vs: 260, FC: 10, svpDesign: 0, sv: 0 }))
            assert.strictEqual(r.CSR, 1e20)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.FS, 0)
            assert.ok(new RegExp(`^svpDesign\\[0\\]=0且Vs1\\[260\\]>=${nameV.replace('*', '\\*')}\\[[^\\]]+\\]，FS強制改為0$`).test(r.stateFS), `stateFS[${r.stateFS}]`)
            assert.strictEqual(r.err, '')
        })

        it(`${m}: svpDesign=0 且 Vs1<${nameV}: CSR=1e20、CRR為數值、FS約為0(CRR/1e20)`, function() {
            let r = VS[m](vsRow({ Vs: 150, FC: 10, svpDesign: 0, sv: 0 }))
            assert.strictEqual(r.CSR, 1e20)
            assert.strictEqual(typeof r.CRR, 'number')
            assert.ok(r.FS >= 0 && r.FS < 1e-15, `FS[${r.FS}]`)
        })

        it(`${m}: depth>20 時先判為非液化(FS=10、CRR與CSR為'-'), 不計Vs1與${nameV}之比較`, function() {
            let r = VS[m](vsRow({ depth: 25, Vs: 260 }))
            assert.strictEqual(r.FS, 10)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.stateFS, 'depth[25]>20')
        })

    }

})


describe(`unit-liqLit: FS 隨 Vs 單調`, function() {

    for (let m of ['vsAndrus', 'vsNCEER']) {
        it(`${m}: 於 FC、Mw、svpUsual 之各組合, Vs 增大則 FS 不減, 且 FS<3 時嚴格增大(含越過V*後之非液化取3)`, function() {
            let nStrict = 0
            let nNoliq = 0
            for (let FC of [0, 20, 35]) {
                for (let Mw of [6.5, 7.5, 8]) {
                    for (let svpUsual of [60, 100, 200]) {
                        let prev = null
                        for (let Vs = 60; Vs <= 280; Vs += 2) {
                            let row = vsRow({ Vs, FC, Mw, svpUsual, svpDesign: 80, sv: 128 })
                            let r = VS[m](row)
                            check(typeof r.FS === 'number', 'FS為數值', row, r)
                            if (r.CRR === '-') {
                                nNoliq++
                            }
                            if (prev !== null) {
                                check(r.FS >= prev, 'FS不減', row, { prev, FS: r.FS })
                                if (prev < 3) {
                                    check(r.FS > prev, 'FS<3時嚴格增大', row, { prev, FS: r.FS })
                                    nStrict++
                                }
                            }
                            prev = r.FS
                        }
                    }
                }
            }
            assert.ok(nStrict > 500 && nNoliq > 50, `前提: 嚴格增大之比較數[${nStrict}]與非液化格數[${nNoliq}]不足`)
        })
    }

})


//vsHBF(裁示 1～5, 第 1232 項): 李柏毅(2011)碩士論文§2.3.4 式(2-31)～(2-45)、圖 2-18; 原法為黃俊鴻、楊志文、陳正興(2005, 本套件未取得原文)
//  Vs1 = Vs·(1/σ'v)^0.25(σ'v: 常時有效垂直應力 svpUsual, kgf/cm2)、Kv(FC<=10 為 1; FC>10 為 0.00029FC^2-0.00355FC+1.0065)、(Vs100)cs=Kv(Vs1-100)>=135 不液化、
//  CRR75 = 0.09(Vs1<=100) 或 0.09+0.00022(Vs100)cs/(1-(Vs100)cs/135)、MSF=(Mw/7.5)^-2.56、CSR=0.65·PGA·(sv/svpDesign)·rd
//  手算值之基準: depth=0 使 rd=1、sv=200、svpDesign=100、PGA=0.2 使 CSR=0.65*0.2*2*1=0.26、Mw=7.5 使 MSF=1;
//  本套件以 g=9.81 換算 kgf/cm2(1 kgf/cm2=98.1 kPa): svpUsual=98.1 為 σ'v=1、6.13125 為 0.0625(其 0.25 次方倒數為 2)、1569.6 為 16(其 0.25 次方倒數為 0.5)
const hbfRow = (o = {}) => ({ waterLevelDesign: 0, depth: 0, Vs: 135, FC: 10, svpUsual: 98.1, svpDesign: 100, sv: 200, PGA: 0.2, Mw: 7.5, ...o })
const hbfShown = (r) => `CRR75[${r.CRR75}] CRR[${r.CRR}] CSR[${r.CSR}] FS[${r.FS}] stateFS[${r.stateFS}] err[${r.err}]`

describe(`unit-liqLit: vsHBF 手算值(論文式 2-31～2-45 與本套件之取法; 期望值為手算, 算式見各案)`, function() {

    it(`Vs1<=100: σ'v=1, Vs=90(Vs1=90): CRR75=0.09, CRR=0.09*MSF(=1)=0.09, FS=0.09/0.26=0.346154`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 90 }))
        assert.strictEqual(r.CRR75, 0.09, hbfShown(r))
        assert.ok(near(r.CRR, 0.09, 1e-12), hbfShown(r))
        assert.ok(near(r.CSR, 0.26, 1e-12), hbfShown(r))
        assert.ok(near(r.FS, 0.09 / 0.26, 1e-12), hbfShown(r))
        assert.strictEqual(r.err, '')
        assert.strictEqual(r.stateFS, '')
    })

    it(`Vs1 恰為 100(式之分界): σ'v=1, Vs=100: CRR75=0.09; σ'v=0.0625(Vs1=Vs*2, 0.25 次方), Vs=50: Vs1=100 亦為 0.09(Vs1>100 之第二分支於此亦趨近 0.09)`, function() {
        assert.strictEqual(VS.vsHBF(hbfRow({ Vs: 100 })).CRR75, 0.09)
        let r = VS.vsHBF(hbfRow({ Vs: 50, svpUsual: 6.13125 }))
        assert.ok(near(r.CRR75, 0.09, 1e-12), hbfShown(r))
    })

    it(`FC<=10 之第二分支: σ'v=1, Vs=135, FC=10(Kv=1): (Vs100)cs=1*(135-100)=35, CRR75=0.09+0.00022*35/(1-35/135)=0.09+0.0077*135/100=0.100395, FS=0.100395/0.26=0.386135; FC=0 同`, function() {
        for (let FC of [10, 0]) {
            let r = VS.vsHBF(hbfRow({ FC }))
            assert.ok(near(r.CRR75, 0.100395, 1e-12), `FC=${FC} ${hbfShown(r)}`)
            assert.ok(near(r.FS, 0.100395 / 0.26, 1e-12), `FC=${FC} ${hbfShown(r)}`)
        }
    })

    it(`FC>10: σ'v=1, Vs=135, FC=30: Kv=0.00029*900-0.00355*30+1.0065=0.261-0.1065+1.0065=1.161, (Vs100)cs=1.161*35=40.635, CRR75=0.09+0.00022*40.635/(1-40.635/135)=0.09+0.0089397/0.699=0.1027893, FS=0.1027893/0.26=0.395343`, function() {
        let r = VS.vsHBF(hbfRow({ FC: 30 }))
        assert.ok(near(r.CRR75, 0.10278927038626609, 1e-9), hbfShown(r))
        assert.ok(near(r.FS, 0.395343347639485, 1e-9), hbfShown(r))
    })

    it(`Vs1 之次方為 0.25(非論文圖 2-18 之平方根): σ'v=0.0625、Vs=60: Vs1=60*(1/0.0625)^0.25=60*2=120, (Vs100)cs=20, CRR75=0.09+0.0044/(1-20/135)=0.09+0.0044*135/115=0.0951652(平方根版為 Vs1=240、不液化); σ'v=16、Vs=400: Vs1=400*0.5=200, (Vs100)cs=100, CRR75=0.09+0.022*135/35=0.1748571(平方根版為 Vs1=100、0.09)`, function() {
        let a = VS.vsHBF(hbfRow({ Vs: 60, svpUsual: 6.13125 }))
        assert.ok(near(a.CRR75, 0.09516521739130435, 1e-9), hbfShown(a))
        assert.notStrictEqual(a.CRR, '-', hbfShown(a))
        let b = VS.vsHBF(hbfRow({ Vs: 400, svpUsual: 1569.6 }))
        assert.ok(near(b.CRR75, 0.17485714285714285, 1e-9), hbfShown(b))
        assert.ok(near(b.FS, 0.17485714285714285 / 0.26, 1e-9), hbfShown(b))
    })

    it(`單位: svpUsual 恰為 1 kgf/cm2(98.1 kPa)時 Vs1 等於 Vs(以 (Vs100)cs=Vs-100 驗: Vs=300、FC=10 得 200); 以 kPa 直接代入(Vs1=300*(1/98.1)^0.25=95.3)或換算 98.0665 皆不符`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 300, FC: 10, svpUsual: 98.1 }))
        assert.strictEqual(r.stateFS, 'Vs100cs[200]>=135', hbfShown(r))
        //svpUsual=196.2(σ'v=2): Vs=250 時 Vs1=250*(1/2)^0.25=210.22, (Vs100)cs=110.22, CRR75=0.09+0.00022*110.22/(1-110.22/135)
        let r2 = VS.vsHBF(hbfRow({ Vs: 250, FC: 10, svpUsual: 196.2 }))
        let V2 = 250 * 0.5 ** 0.25 - 100
        assert.ok(near(r2.CRR75, 0.09 + 0.00022 * V2 / (1 - V2 / 135), 1e-9), hbfShown(r2))
    })

    it(`MSF=(Mw/7.5)^-2.56(論文式(2-45)印為 (7.5/Mw) 為倒置之誤植, 依圖 2-18 之形): Mw=6, Vs=135, FC=10: MSF=0.8^-2.56=1.77047, CRR=0.100395*1.77047=0.177747, FS=0.177747/0.26=0.683641; 倒置式((7.5/6)^-2.56=0.5648, CRR=0.0567)與舊指數 -3.3(2.088)皆不符`, function() {
        let r = VS.vsHBF(hbfRow({ Mw: 6 }))
        assert.ok(near(r.CRR, 0.17774676993888316, 1e-9), hbfShown(r))
        assert.ok(near(r.FS, 0.6836414228418582, 1e-9), hbfShown(r))
        assert.ok(Math.abs(0.100395 * (7.5 / 6) ** -2.56 - r.CRR) > 0.05, '前提: 倒置式之 CRR 與採用者明顯不同')
        assert.ok(Math.abs(0.100395 * 0.8 ** -3.3 - r.CRR) > 0.02, '前提: 舊指數 -3.3 之 CRR 與採用者明顯不同')
    })

    it(`(Vs100)cs 不封頂(舊版 min(…,134.5)): σ'v=1, Vs=234.9, FC=10: (Vs100)cs=134.9, CRR75=0.09+0.00022*134.9/(1-134.9/135)=0.09+0.00022*134.9*1350=40.1553(封頂於 134.5 者為 8.0793)`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 234.9 }))
        assert.ok(near(r.CRR75, 40.1553, 1e-9), hbfShown(r))
        assert.ok(near(r.CRR, 40.1553, 1e-9), hbfShown(r))
        assert.strictEqual(r.FS, 3, '超過 3 者取 3')
    })

})


describe(`unit-liqLit: vsHBF (Vs100)cs>=135 不液化(含等號)與其下緣`, function() {

    it(`(Vs100)cs=135 恰為門檻(σ'v=1, Vs=235, FC=10): 不液化, FS=3, CRR 與 CSR 為 '-', CRR75 為 '', stateFS 為 Vs100cs[135]>=135, err 為空`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 235 }))
        assert.strictEqual(r.FS, 3, hbfShown(r))
        assert.strictEqual(r.CRR, '-', hbfShown(r))
        assert.strictEqual(r.CSR, '-', hbfShown(r))
        assert.strictEqual(r.CRR75, '', hbfShown(r))
        assert.strictEqual(r.stateFS, 'Vs100cs[135]>=135')
        assert.strictEqual(r.err, '')
    })

    it(`下緣: (Vs100)cs=134.999999(Vs=234.999999): 液化層(CRR75 為有限數且極大, CRR、CSR 為數值, stateFS 不含 Vs100cs), FS 取上限 3`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 234.999999 }))
        assert.strictEqual(typeof r.CRR75, 'number', hbfShown(r))
        assert.ok(Number.isFinite(r.CRR75) && r.CRR75 > 1e5, hbfShown(r))
        assert.strictEqual(typeof r.CRR, 'number')
        assert.ok(near(r.CSR, 0.26, 1e-12))
        assert.ok(!r.stateFS.includes('Vs100cs'), hbfShown(r))
        assert.strictEqual(r.FS, 3)
    })

    it(`數學上恰為 (Vs100)cs=135 而浮點算得 134.99999999999997 者(σ'v=(3/5)^4=0.1296 kgf/cm2 即 svpUsual=12.71376, Vs=141 使 Vs1=141/0.6=235; 外審指出): 可能走雙曲線分支(CRR 為極大值)而非 '-', FS 仍為 3、err 為空; 兩側 Vs=140.999999(液化層, CRR 極大)與 141.000001(不液化, CRR 為 '-')之 FS 亦為 3`, function() {
        let at = (Vs) => VS.vsHBF(hbfRow({ Vs, svpUsual: 12.71376, depth: 2, svpDesign: 20, sv: 40 }))
        let lo = at(140.999999)
        let eq = at(141)
        let hi = at(141.000001)
        for (let r of [lo, eq, hi]) {
            assert.strictEqual(r.FS, 3, hbfShown(r))
            assert.strictEqual(r.err, '', hbfShown(r))
        }
        //前提: 兩側各走預期之分支(下側為數值之極大 CRR, 上側為不液化)
        assert.ok(typeof lo.CRR === 'number' && lo.CRR > 1e5, hbfShown(lo))
        assert.strictEqual(hi.CRR, '-', hbfShown(hi))
        assert.strictEqual(hi.stateFS.slice(0, 7), 'Vs100cs', hbfShown(hi))
        //恰等者依浮點之結果走兩分支之一(CRR 為 '-' 或極大值), 兩者之 FS 皆為 3
        assert.ok(eq.CRR === '-' || (typeof eq.CRR === 'number' && eq.CRR > 1e10), hbfShown(eq))
    })

    it(`以 Kv 判:FC=30(Kv=1.161)時 (Vs100)cs=135 之 Vs1=100+135/1.161=216.2791: 其上不液化(stateFS 記值)、其下為液化層`, function() {
        let Vs1c = 100 + 135 / 1.161
        let up = VS.vsHBF(hbfRow({ FC: 30, Vs: Vs1c + 0.001 }))
        assert.strictEqual(up.CRR, '-', hbfShown(up))
        assert.ok(/^Vs100cs\[135\.0\d+\]>=135$/.test(up.stateFS), hbfShown(up))
        let dn = VS.vsHBF(hbfRow({ FC: 30, Vs: Vs1c - 0.001 }))
        assert.strictEqual(typeof dn.CRR, 'number', hbfShown(dn))
    })

    it(`svpDesign=0 之既有慣例優先(同 vsAndrus): (Vs100)cs>=135 且 svpDesign=0 者 CSR=1e20、CRR='-'、FS=0, stateFS 記 svpDesign[0]=0且Vs100cs[<值>]>=135，FS強制改為0`, function() {
        let r = VS.vsHBF(hbfRow({ Vs: 300, svpDesign: 0, sv: 0 }))
        assert.strictEqual(r.CSR, 1e20, hbfShown(r))
        assert.strictEqual(r.CRR, '-', hbfShown(r))
        assert.strictEqual(r.FS, 0, hbfShown(r))
        assert.strictEqual(r.stateFS, 'svpDesign[0]=0且Vs100cs[200]>=135，FS強制改為0')
        assert.strictEqual(r.err, '')
        //(Vs100)cs<135 且 svpDesign=0: CSR=1e20、CRR 為數值、FS 約 0
        let r2 = VS.vsHBF(hbfRow({ Vs: 150, svpDesign: 0, sv: 0 }))
        assert.strictEqual(r2.CSR, 1e20)
        assert.strictEqual(typeof r2.CRR, 'number')
        assert.ok(r2.FS >= 0 && r2.FS < 1e-15, hbfShown(r2))
    })

    it(`depth>20 與地下水位以上先於 (Vs100)cs 判定(FS=10, CRR 與 CSR 為 '-', stateFS 只記深度或水位, 不比較 (Vs100)cs)`, function() {
        let r = VS.vsHBF(hbfRow({ depth: 25, Vs: 400 }))
        assert.strictEqual(r.FS, 10)
        assert.strictEqual(r.CRR, '-')
        assert.strictEqual(r.stateFS, 'depth[25]>20')
        let r2 = VS.vsHBF(hbfRow({ depth: 1, waterLevelDesign: 3, Vs: 400 }))
        assert.strictEqual(r2.FS, 10)
        assert.strictEqual(r2.stateFS, 'depth[1]<waterLevelDesign[3]')
        assert.strictEqual(r2.err, '')
    })

    it(`svpUsual 之邊界: 為 0 時 Vs1=Infinity(Vs>0), 不液化(FS=3, stateFS 記 Vs100cs[Infinity]>=135, 無 NaN); Vs=0 且 svpUsual=0 時 Vs1 取 0(CRR75=0.09, FS 為有限數, 不得為 NaN)`, function() {
        let r = VS.vsHBF(hbfRow({ svpUsual: 0, Vs: 1 }))
        assert.strictEqual(r.FS, 3, hbfShown(r))
        assert.strictEqual(r.CRR, '-')
        assert.strictEqual(r.CSR, '-')
        assert.strictEqual(r.stateFS, 'Vs100cs[Infinity]>=135')
        assert.strictEqual(r.err, '')
        let z = VS.vsHBF(hbfRow({ svpUsual: 0, Vs: 0 }))
        assert.strictEqual(z.CRR75, 0.09, hbfShown(z))
        assert.ok(Number.isFinite(z.FS) && Number.isFinite(z.CRR) && Number.isFinite(z.CSR), hbfShown(z))
        assert.strictEqual(z.err, '')
        assert.ok(!/NaN/.test(hbfShown(z)))
    })

    it(`Vs 為 -0 或字串 '-0'(視同 0, 外審指出): svpUsual=0 與 98.1 時 Vs1 皆取 0, CRR75=0.09, FS=0.09/0.26(不得因 -0*Infinity 為 NaN 而使 CRR 與 FS 落為 0)`, function() {
        for (let Vs of [-0, '-0', ' -0 ']) {
            for (let svpUsual of [0, 98.1]) {
                let r = VS.vsHBF(hbfRow({ Vs, svpUsual }))
                assert.strictEqual(r.CRR75, 0.09, `Vs[${JSON.stringify(Vs)}] svpUsual[${svpUsual}] ${hbfShown(r)}`)
                assert.ok(near(r.CRR, 0.09, 1e-12), hbfShown(r))
                assert.ok(near(r.FS, 0.09 / 0.26, 1e-12), hbfShown(r))
                assert.strictEqual(r.err, '', hbfShown(r))
            }
        }
    })

    it(`極小之 svpUsual 與極小之 Vs 同時出現(σ'v^-0.25 有限而其倒數溢位者; 外審指出): svpUsual=1e-310、Vs=1e-80 之 Vs1=1e-80*(98.1/1e-310)^0.25=0.00995<100, CRR75=0.09, FS=0.09/0.26(不得因倒數溢位為 Infinity 而誤判不液化); 與參考解(冪次分別作用)相對差<=1e-9`, function() {
        let o = hbfRow({ svpUsual: 1e-310, Vs: 1e-80 })
        let r = VS.vsHBF(o)
        assert.strictEqual(r.CRR75, 0.09, hbfShown(r))
        assert.strictEqual(r.stateFS, '', hbfShown(r))
        assert.strictEqual(r.err, '', hbfShown(r))
        assert.ok(near(r.FS, 0.09 / 0.26, 1e-12), hbfShown(r))
        let ref = refHbf(o)
        assert.ok(near(ref.Vs1, 0.00995215776177, 1e-9), `前提: 參考解之 Vs1[${ref.Vs1}]`)
        assert.ok(near(r.FS, ref.FS, 1e-9), `${hbfShown(r)} 參考解 FS[${ref.FS}]`)
    })

    it(`極小之 svpUsual(1e-300、5e-324)與極大之 Vs(1e308): 不拋錯、無 NaN, 為不液化`, function() {
        for (let o of [{ svpUsual: 1e-300, Vs: 100 }, { svpUsual: 5e-324, Vs: 100 }, { svpUsual: 1e-300, Vs: 1e308 }, { svpUsual: 98.1, Vs: 1e308 }]) {
            let r = VS.vsHBF(hbfRow(o))
            assert.ok(!/NaN/.test(hbfShown(r)), hbfShown(r))
            assert.strictEqual(r.FS, 3, hbfShown(r))
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.err, '')
        }
    })

})


describe(`unit-liqLit: vsHBF Kv 於 FC=10 兩側連續(原式 1.0065, 論文改用之 0.9 不採)`, function() {

    it(`FC=10、10+1e-9、10+1e-6 之 CRR75 連續(Vs1=135, Kv 由 1 連續增為 1+0.00225*(FC-10)): 相鄰差 <= 1e-9; 0.9 版於 FC=10 跳為 0.8935 者(CRR75 約 0.0990)不符`, function() {
        let at = (FC) => VS.vsHBF(hbfRow({ FC })).CRR75
        let a = at(10)
        assert.ok(Math.abs(at(10 + 1e-9) - a) <= 1e-12, `10+1e-9: ${at(10 + 1e-9)} vs ${a}`)
        assert.ok(Math.abs(at(10 + 1e-6) - a) <= 1e-8, `10+1e-6: ${at(10 + 1e-6)} vs ${a}`)
        assert.ok(a - 0.09 > 0.0103, '前提: FC=10 之 CRR75 明顯大於 0.09(連續性才有鑑別力)')
    })

    it(`FC>10 時 Kv>=1(不使細粒料反降低強度; 論文改用 0.9 者於 FC 約 25.7 以下 Kv<1): FC 於 10～100 之 CRR75 不小於 FC=10 者, 含 FC=25.7 附近`, function() {
        let a = VS.vsHBF(hbfRow({ FC: 10 })).CRR75
        for (let FC of [10.5, 12, 15, 20, 25.7, 26, 30, 50, 100]) {
            let r = VS.vsHBF(hbfRow({ FC }))
            assert.ok(r.CRR75 >= a, `FC[${FC}]: CRR75[${r.CRR75}]應>=${a}`)
            assert.ok(kvHbf(FC) >= 1, `FC[${FC}]: Kv[${kvHbf(FC)}]`)
        }
    })

})


describe(`unit-liqLit: vsHBF 逐式比對獨立參考解(refHbf; 格點)`, function() {

    it(`Vs1、CRR75、CRR、CSR、FS、不液化判定與參考解相對差<=1e-12(依 Vs、FC、σ'v、Mw、svpDesign 之格點; 含不液化、低、中、高四類格數之前提斷言)`, function() {
        let n = { noliq: 0, low: 0, mid: 0, high: 0, all: 0 }
        for (let depth of [2.5, 9.3, 19.9]) {
            for (let Vs of [0, 80, 120, 150, 190, 230, 300, 600]) {
                for (let FC of [0, 10, 10.01, 25, 60]) {
                    for (let svpUsual of [0, 6.13125, 40, 98.1, 150, 1569.6]) {
                        for (let Mw of [6, 7.5, 8.3]) {
                            let svpDesign = 55.76
                            let row = { waterLevelDesign: 1, depth, Vs, FC, svpUsual, svpDesign, sv: 95, PGA: 0.3, Mw }
                            let ref = refHbf(row)
                            let r = VS.vsHBF(row)
                            check(r.err === '', 'err為空', row, r)
                            check(Number.isFinite(ref.Vs1) || ref.Vs1 === Infinity, 'ref之Vs1非NaN', row, ref)
                            n.all++
                            if (ref.noliq) {
                                n.noliq++
                                check(r.FS === 3 && r.CRR === '-' && r.CSR === '-' && r.CRR75 === '', '不液化', row, r)
                                check(/^Vs100cs\[[^\]]+\]>=135$/.test(r.stateFS), 'stateFS', row, r)
                                if (Number.isFinite(ref.Vs100cs)) {
                                    check(near(Number(/\[([^\]]+)\]/.exec(r.stateFS)[1]), ref.Vs100cs, 1e-12), 'stateFS之值', row, r)
                                }
                            }
                            else {
                                check(near(r.CRR75, ref.CRR75, 1e-12) && near(r.CRR, ref.CRR, 1e-12) && near(r.CSR, ref.CSR, 1e-12) && near(r.FS, ref.FS, 1e-12), 'vsHBF數值', row, r)
                                if (ref.Vs1 <= 100) {
                                    n.low++
                                }
                                else if (ref.Vs100cs < 100) {
                                    n.mid++
                                }
                                else {
                                    n.high++
                                }
                            }
                        }
                    }
                }
            }
        }
        assert.ok(n.noliq > 100 && n.low > 100 && n.mid > 100 && n.high > 30, `前提: 各類格數不足 ${JSON.stringify(n)}`)
    })

})


describe(`unit-liqLit: vsHBF 之應力角色(Vs1 以 svpUsual 正規化, CSR 以 svpDesign)與 FS 隨 Vs 單調`, function() {

    it(`只改 svpUsual: CRR 改變而 CSR 不變; 只改 svpDesign(sv 不變): CSR 改變(與 svpDesign 成反比)而 CRR 不變`, function() {
        let base = VS.vsHBF(hbfRow({ Vs: 120, svpUsual: 98.1, svpDesign: 80, sv: 128 }))
        let u = VS.vsHBF(hbfRow({ Vs: 120, svpUsual: 70, svpDesign: 80, sv: 128 }))
        assert.strictEqual(base.CSR, u.CSR, 'CSR不隨svpUsual')
        assert.notStrictEqual(base.CRR, u.CRR, 'CRR隨svpUsual')
        assert.ok(typeof base.CRR === 'number' && typeof u.CRR === 'number', '前提: 兩者皆為液化層')
        let d = VS.vsHBF(hbfRow({ Vs: 120, svpUsual: 98.1, svpDesign: 40, sv: 128 }))
        assert.strictEqual(base.CRR, d.CRR, 'CRR不隨svpDesign')
        assert.notStrictEqual(base.CSR, d.CSR, 'CSR隨svpDesign')
        assert.ok(near(d.CSR / base.CSR, 2, 1e-12), 'svpDesign減半則CSR加倍')
    })

    it(`FS 隨 Vs 不減(Vs 60～400 每 2): 於 FC、Mw、svpUsual 之各組合; Vs1>100 且 FS<3 時嚴格增大; 越過 (Vs100)cs=135 後取 3`, function() {
        let nStrict = 0
        let nNoliq = 0
        for (let FC of [0, 20, 35]) {
            for (let Mw of [6.5, 7.5, 8]) {
                for (let svpUsual of [60, 98.1, 200]) {
                    let prev = null
                    for (let Vs = 60; Vs <= 400; Vs += 2) {
                        let row = hbfRow({ Vs, FC, Mw, svpUsual, svpDesign: 80, sv: 128 })
                        let r = VS.vsHBF(row)
                        check(typeof r.FS === 'number', 'FS為數值', row, r)
                        let ref = refHbf(row)
                        check(near(r.FS, ref.FS, 1e-12), 'FS同參考解', row, { FS: r.FS, ref: ref.FS })
                        if (r.CRR === '-') {
                            nNoliq++
                        }
                        if (prev !== null) {
                            check(r.FS >= prev.FS, 'FS不減', row, { prev: prev.FS, FS: r.FS })
                            if (prev.FS < 3 && ref.Vs1 > 100 && prev.Vs1 > 100) {
                                check(r.FS > prev.FS, 'Vs1>100且FS<3時嚴格增大', row, { prev: prev.FS, FS: r.FS })
                                nStrict++
                            }
                        }
                        prev = { FS: r.FS, Vs1: ref.Vs1 }
                    }
                }
            }
        }
        assert.ok(nStrict > 300 && nNoliq > 100, `前提: 嚴格增大之比較數[${nStrict}]與非液化格數[${nNoliq}]不足`)
    })

    it(`一般輸入(depth=5、FC=15、σ'v=svpDesign=55.76 kPa、PGA=0.3、Mw=7.5)下 Vs 60～400 之 FS 至少取到 5 個相異值(不再與 Vs 無關; 舊版恆為一值)`, function() {
        let fss = new Set()
        for (let Vs = 60; Vs <= 400; Vs += 20) {
            fss.add(VS.vsHBF({ waterLevelDesign: 1, depth: 5, Vs, FC: 15, svpUsual: 55.76, svpDesign: 55.76, sv: 95, PGA: 0.3, Mw: 7.5 }).FS)
        }
        assert.ok(fss.size >= 5, `相異值數[${fss.size}]`)
    })

})


describe(`unit-liqLit: cptShibata1988 依 Shibata & Teparaksa(1988)式(1)(2)(6)與1987年報告之FS定義`, function() {

    it(`手算值: depth 5m、σv 95、σ'v 55.76 kPa、PGA 0.3g、Mw 7.5, qc=2、5、10、15MPa(D50=0.3)之 FS=(τ/σ0')l/(τ/σ0') 為 0.259、0.391、0.823、2.565, qc=10MPa、D50=0.2 為 1.318(文獻式手算, 容差0.3%涵蓋g=9.81與定義值98.0665之差)`, function() {
        let hand = [[2, 0.3, 0.2591], [5, 0.3, 0.3910], [10, 0.3, 0.8229], [15, 0.3, 2.5653], [10, 0.2, 1.3183]]
        for (let [qc, D50, FS] of hand) {
            let r = callSh(shRow({ qc, D50 }))
            assert.ok(Math.abs(r.FS / FS - 1) <= 0.003, `qc[${qc}] D50[${D50}]: FS[${r.FS}]應為${FS}`)
        }
    })

    it(`手算值: Mw 為 6、7、8(qc=5MPa、D50=0.3)之 FS 為 0.508、0.424、0.363(t用(Mw-1), 無MSF)`, function() {
        for (let [Mw, FS] of [[6, 0.5084], [7, 0.4236], [8, 0.3631]]) {
            let r = callSh(shRow({ Mw }))
            assert.ok(Math.abs(r.FS / FS - 1) <= 0.003, `Mw[${Mw}]: FS[${r.FS}]應為${FS}`)
        }
    })

    it(`單位與欄位: qc1(kgf/cm2)=1.7/(σ0'+0.7)*qc、CRR=(τ/σ0')l、CSR=t=(τ/σ0')、qc1cr(式(6), 輸出kPa)=C2*(50+200(t-0.1)/(t+0.1))換算、rrd=1-0.015*depth`, function() {
        let r = callSh(shRow())
        //手算: σ0'=55.76/98.1=0.568400 kgf/cm2, qc=5000/98.1=50.9684 kgf/cm2
        let s0p = 55.76 / 98.1
        let qc = 5000 / 98.1
        let qc1 = 1.7 / (s0p + 0.7) * qc
        let t = 0.1 * (7.5 - 1) * 0.3 * (95 / 55.76) * (1 - 0.015 * 5)
        assert.ok(near(r.qc1, qc1, 1e-12), `qc1[${r.qc1}]應為${qc1}`)
        assert.ok(near(r.CSR, t, 1e-12), `CSR[${r.CSR}]應為t=${t}`)
        assert.ok(near(r.CRR, 0.1 + 0.2 * ((qc1 - 50) / (250 - qc1)), 1e-12), 'CRR=(τ/σ0\')l')
        assert.ok(near(r.qc1cr, (50 + 200 * (t - 0.1) / (t + 0.1)) * 98.1, 1e-12), 'qc1cr以kPa輸出')
        assert.ok(near(r.rrd, 1 - 0.015 * 5, 1e-12), 'rrd=1-0.015z')
        assert.ok(near(r.FS, r.CRR / r.CSR, 1e-12), 'FS=CRR/CSR')
        assert.strictEqual(r.err, '')
    })

    it(`逐式比對: 格點(深度×qc×D50×svpUsual×svpDesign×PGA×Mw)之 qc1、CRR、CSR、qc1cr、FS 與參考解相對差<=1e-9; qc1/C2>=250 為非液化(FS=3, CRR與CSR為'-', stateFS記qc1/C2之值)`, function() {
        let depths = [2.5, 5, 9.3, 14, 19.5]
        let qcs = [0.3, 1, 2, 5, 10, 15, 25, 40]
        let D50s = [0.08, 0.2, 0.25, 0.3, 0.6]
        let svpUsuals = [20, 55.76, 120]
        let svpDesigns = [20, 55.76, 150]
        let PGAs = [0.1, 0.3, 0.6]
        let Mws = [6, 7.5, 8]
        let n = { noliq: 0, capped: 0, low: 0, mid: 0, qc1crDash: 0, qc1crNum: 0, noliqQc1crDash: 0, noliqQc1crNum: 0, liqQc1crDash: 0, liqQc1crNum: 0 }
        for (let depth of depths) {
            for (let qc of qcs) {
                for (let D50 of D50s) {
                    for (let svpUsual of svpUsuals) {
                        for (let svpDesign of svpDesigns) {
                            for (let PGA of PGAs) {
                                for (let Mw of Mws) {
                                    let row = shRow({ depth, qc, D50, svpUsual, svpDesign, sv: 18 * depth, PGA, Mw })
                                    let ref = refShibata(row, KGF_PKG)
                                    let r = callSh(row)
                                    check(near(r.qc1, ref.qc1), 'qc1', row, r)
                                    //qc1cr([S88]式(6))只隨t與C2、與qc1無關: 液化與非液化(qc1/C2>=250)兩分支皆輸出(t<=0.06為'-')
                                    if (ref.qc1cr === null) {
                                        n.qc1crDash++
                                        n[ref.noliq ? 'noliqQc1crDash' : 'liqQc1crDash']++
                                        check(r.qc1cr === '-', 'qc1cr為-(t<=0.06)', row, r)
                                    }
                                    else {
                                        n.qc1crNum++
                                        n[ref.noliq ? 'noliqQc1crNum' : 'liqQc1crNum']++
                                        check(near(r.qc1cr, ref.qc1cr * KGF_PKG), 'qc1cr(kPa)', row, r)
                                    }
                                    if (ref.noliq) {
                                        n.noliq++
                                        let m = /^qc1\/C2\[([^\]]+)\]>=250$/.exec(r.stateFS)
                                        check(r.FS === 3 && r.CRR === '-' && r.CSR === '-' && r.err === '', '非液化之輸出', row, r)
                                        check(m !== null && near(Number(m[1]), ref.qc1C2), 'stateFS之qc1/C2', row, r)
                                    }
                                    else {
                                        let raw = ref.CRR / ref.CSR
                                        check(near(r.CRR, ref.CRR) && near(r.CSR, ref.CSR), 'CRR與CSR', row, r)
                                        if (raw > 3) {
                                            n.capped++
                                            check(r.FS === 3 && /^FS\[[^\]]+\]>3，強制改為3$/.test(r.stateFS), 'FS上限3', row, r)
                                        }
                                        else {
                                            if (raw < 1) {
                                                n.low++
                                            }
                                            else {
                                                n.mid++
                                            }
                                            check(near(r.FS, raw) && r.stateFS === '', 'FS=CRR/CSR', row, r)
                                        }
                                        check(r.err === '', 'err為空', row, r)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        assert.ok(n.noliq > 100 && n.capped > 100 && n.low > 100 && n.mid > 100 && n.qc1crNum > 100 && n.noliqQc1crDash > 10 && n.noliqQc1crNum > 10 && n.liqQc1crDash > 10 && n.liqQc1crNum > 10, `格點應涵蓋各類結果(含非液化之qc1cr為數值與為'-'兩類): ${JSON.stringify(n)}`)
    })

    it(`Shibata & Teparaksa(1988) Table 1(29列有αmax者, 抄自文獻p.52、p.54): 以表列輸入重算, 液化/非液化(FS<1為液化)與現地相符者>=28列, qc1、τ/σ0'、qc1/C2 與表印出值於表之有效位數內相符`, function() {
        let nAgree = 0
        let nDiff = []
        for (let [eq, M, site, z, s0, s0p, qcKgf, qc1T, yT, amax, tT, D50, liq] of shibataTable1) {
            let row = shRow({ depth: z, qc: qcKgf * KGF / 1000, sv: s0 * KGF, svpUsual: s0p * KGF, svpDesign: s0p * KGF, PGA: amax, Mw: M, D50 })
            let tag = `${eq} ${site} z=${z}`
            let r = callSh(row)
            let ref = refShibata(row)
            //判定: FS<1為液化; 與獨立參考解之判定(qc1<(qc1)cr即液化, 式(6))一致
            let judge = r.FS < 1 ? 1 : 0
            assert.strictEqual(judge, ref.FS < 1 ? 1 : 0, `${tag}: FS<1之判定應等同qc1<(qc1)cr`)
            if (judge === liq) {
                nAgree++
            }
            else {
                nDiff.push(tag)
            }
            //qc1: 表印3位有效數字, σ0'印2位小數, 容差1%
            assert.ok(Math.abs(r.qc1 / qc1T - 1) <= 0.01, `${tag}: qc1[${r.qc1}]應約${qc1T}`)
            //qc1/C2: 由輸出反推(CRR或stateFS); 容差=1%加D50印出位數之半單位相對值(D50印2~3位小數, C2=D50/0.25隨之)
            let y = null
            if (r.CRR === '-') {
                y = Number(/^qc1\/C2\[([^\]]+)\]>=250$/.exec(r.stateFS)[1])
            }
            else {
                let q = (r.CRR - 0.1) / 0.2
                y = (50 + 250 * q) / (1 + q)
            }
            let dec = (String(D50).split('.')[1] || '').length
            let tolY = D50 >= 0.25 ? 0.01 : 0.01 + 0.5 * 10 ** -dec / D50
            assert.ok(Math.abs(y / yT - 1) <= tolY, `${tag}: qc1/C2[${y}]應約${yT}(容差${tolY})`)
            //τ/σ0'=t: 表印2位小數; σ0、σ0'、αmax各印2位, 容差0.0125. L-2(z=5.9)之σ0印為1.21, 大於同場址較深之z=6.0列之1.14(原表前後不一致, 該列重算t=0.273而表印0.25), 該列不驗t
            let t = r.CSR === '-' ? ref.t : r.CSR
            if (!(site === 'L-2' && z === 5.9)) {
                assert.ok(Math.abs(t - tT) <= 0.0125, `${tag}: t[${t}]應約${tT}`)
            }
        }
        assert.strictEqual(shibataTable1.length, 29)
        assert.ok(nAgree >= 28, `判定與現地相符僅${nAgree}/29, 不符者: ${nDiff.join('; ')}`)
    })

    it(`qc1/C2 之 250 斷點: 恰於250(含)以上為非液化(CRR與CSR為'-', FS=3), 略小於250仍計CRR(式之分母趨零, FS取上限3)`, function() {
        for (let D50 of [0.3, 0.1]) {
            let svpUsual = 55.76
            let C2 = shC2(D50)
            //反推qc使qc1/C2=y: qc1=y*C2, qc(kgf)=qc1*(σ0'+0.7)/1.7
            let qcOf = (y) => y * C2 * (svpUsual / KGF_PKG + 0.7) / 1.7 * KGF_PKG / 1000
            let hi = callSh(shRow({ D50, qc: qcOf(250 * (1 + 1e-9)) }))
            assert.strictEqual(hi.CRR, '-')
            assert.strictEqual(hi.CSR, '-')
            assert.strictEqual(hi.FS, 3)
            let lo = callSh(shRow({ D50, qc: qcOf(250 * (1 - 1e-9)) }))
            assert.strictEqual(typeof lo.CRR, 'number', 'y略小於250: 式有定義')
            assert.ok(lo.CRR > 1e7, 'CRR於250附近發散')
            assert.strictEqual(lo.FS, 3)
            //前提: 建構之y確在斷點兩側
            assert.ok(near(shQc1(qcOf(250) * 1000 / KGF_PKG, svpUsual / KGF_PKG) / C2, 250, 1e-12), '前提: 反推之qc使qc1/C2=250')
        }
    })

    it(`qc1/C2 恰為 250(等號): 判為非液化(CRR與CSR為'-', FS=3, stateFS記qc1/C2[250]>=250); 以 > 取代 >= 者之CRR為Infinity(式之分母為0)而被擋下`, function() {
        //反推之 qc 使浮點運算之 qc1/C2 恰為 250(前提以 stateFS 內之值斷言); D50=0.1 時 C2=0.4
        let r = callSh(shRow({ qc: 7.319411764705882, svpUsual: 55.76, D50: 0.1 }))
        assert.strictEqual(r.stateFS, 'qc1/C2[250]>=250', '前提: qc1/C2 恰為250')
        assert.strictEqual(r.CRR, '-')
        assert.strictEqual(r.CSR, '-')
        assert.strictEqual(r.FS, 3)
        assert.strictEqual(r.err, '')
    })

    it(`qc1cr 與 qc1 無關(只隨 t 與 C2): 非液化(qc1/C2>=250)時亦輸出 qc1cr(t>0.06 為數值kPa, t<=0.06 為'-'), 與同列改小 qc 之液化列相同`, function() {
        //t>0.06: 以式(6)由 t 與 C2 手算(kgf/cm2 換算為 kPa)
        let t = 0.1 * (7.5 - 1) * 0.3 * (95 / 55.76) * (1 - 0.015 * 5)
        let nl = callSh(shRow({ qc: 25, D50: 0.3 }))
        assert.strictEqual(nl.CRR, '-', '前提: 為非液化')
        assert.ok(t > 0.06, '前提: t>0.06')
        assert.ok(near(nl.qc1cr, (50 + 200 * (t - 0.1) / (t + 0.1)) * 98.1, 1e-12), `非液化之qc1cr[${nl.qc1cr}]`)
        assert.strictEqual(nl.qc1cr, callSh(shRow({ qc: 5, D50: 0.3 })).qc1cr, '與液化列(qc=5)之qc1cr相同')
        //C2=D50/0.25(D50<0.25): qc1cr 亦乘 C2
        let nl2 = callSh(shRow({ qc: 25, D50: 0.1 }))
        assert.strictEqual(nl2.CRR, '-', '前提: 為非液化')
        assert.ok(near(nl2.qc1cr, 0.4 * (50 + 200 * (t - 0.1) / (t + 0.1)) * 98.1, 1e-12), `C2=0.4之非液化qc1cr[${nl2.qc1cr}]`)
        //t<=0.06: '-'
        let nl3 = callSh(shRow({ qc: 25, PGA: 0.03 }))
        assert.strictEqual(nl3.CRR, '-', '前提: 為非液化')
        assert.strictEqual(nl3.qc1cr, '-')
        //svpDesign=0(CSR=t=1e20, FS=0優先): qc1cr 取 t 趨近無限大之值 250*C2(輸出kPa)
        let z = callSh(shRow({ svpDesign: 0, qc: 30 }))
        assert.strictEqual(z.CRR, '-', '前提: 為非液化')
        assert.ok(near(z.qc1cr, 250 * 1 * 98.1, 1e-12), `svpDesign=0之qc1cr[${z.qc1cr}]`)
    })

    it(`t 恰為 0.06(等號): qc1cr 為'-'(t>0.06 方有意義); 以 >= 取代 > 者輸出趨近0之負值而被擋下`, function() {
        //depth 8、sv 100、svpDesign 50、Mw 7.5, 反推 PGA 使浮點運算之 t 恰為 0.06(前提以 CSR 斷言)
        let r = callSh(shRow({ depth: 8, sv: 100, svpDesign: 50, svpUsual: 50, Mw: 7.5, PGA: 0.05244755244755244 }))
        assert.strictEqual(r.CSR, 0.06, '前提: t恰為0.06')
        assert.strictEqual(r.qc1cr, '-')
        assert.strictEqual(typeof r.CRR, 'number')
    })

    it(`svpDesign=0 時既有慣例(CSR=1e20, FS約0)優先於非液化判定: qc1/C2>=250者 CSR=1e20(=t)、CRR='-'、FS=0, stateFS記svpDesign=0且qc1/C2>=250; 數值者FS約0`, function() {
        let nl = callSh(shRow({ svpDesign: 0, qc: 30 }))
        assert.strictEqual(nl.CSR, 1e20)
        assert.strictEqual(nl.CRR, '-')
        assert.strictEqual(nl.FS, 0)
        assert.ok(/^svpDesign\[0\]=0且qc1\/C2\[[^\]]+\]>=250，FS強制改為0$/.test(nl.stateFS), `stateFS[${nl.stateFS}]`)
        let num = callSh(shRow({ svpDesign: 0, qc: 5 }))
        assert.strictEqual(num.CSR, 1e20)
        assert.strictEqual(typeof num.CRR, 'number')
        assert.ok(num.FS >= 0 && num.FS < 1e-15, `FS[${num.FS}]`)
    })

    it(`t<=0(PGA、sv為0, Mw<=1)依「PGA為0」慣例: FS取3, stateFS記明因子, CRR仍計, qc1cr為'-'`, function() {
        for (let [o, text] of [[{ PGA: 0 }, 'PGA[0]=0，FS強制改為3'], [{ sv: 0 }, 'sv[0]=0，FS強制改為3'], [{ Mw: 1 }, 'Mw[1]<=1，FS強制改為3'], [{ Mw: 0.5 }, 'Mw[0.5]<=1，FS強制改為3']]) {
            let r = callSh(shRow(o))
            assert.strictEqual(r.FS, 3, JSON.stringify(o))
            assert.strictEqual(r.stateFS, text)
            assert.strictEqual(typeof r.CRR, 'number')
            assert.ok(r.CSR <= 0 && /^CSR\[[^\]]+\]<=0$/.test(r.err), `CSR[${r.CSR}] err[${r.err}]`)
            assert.strictEqual(r.qc1cr, '-')
        }
    })

    it(`qc1cr(式(6)): t<=0.06 時其值<=0而無意義故為'-', t略大於0.06 時為數值(輸出kPa); 斷點兩側`, function() {
        //以PGA調t: t = 0.1(Mw-1)*PGA*(sv/svpDesign)*(1-0.015z)
        let k = 0.1 * (7.5 - 1) * (95 / 55.76) * (1 - 0.015 * 5)
        let lo = callSh(shRow({ PGA: 0.06 * (1 - 1e-9) / k }))
        assert.strictEqual(lo.qc1cr, '-')
        let hi = callSh(shRow({ PGA: 0.06 * (1 + 1e-9) / k }))
        assert.strictEqual(typeof hi.qc1cr, 'number')
        assert.ok(hi.qc1cr >= 0 && hi.qc1cr < 1e-4, `qc1cr[${hi.qc1cr}]於t=0.06處趨近0`)
        let mid = callSh(shRow({ PGA: 0.07 / k }))
        assert.ok(near(mid.qc1cr, (50 + 200 * (0.07 - 0.1) / (0.07 + 0.1)) * 98.1, 1e-9), 't=0.07: qc1cr=14.7kgf/cm2')
    })

    it(`C2=1(D50>=0.25)或D50/0.25: D50=0.25與0.6之輸出逐位相同, D50=0.125者之qc1/C2為D50=0.25者之2倍(以反推y驗)`, function() {
        let a = callSh(shRow({ D50: 0.25 }))
        let b = callSh(shRow({ D50: 0.6 }))
        assert.strictEqual(a.FS, b.FS)
        assert.strictEqual(a.CRR, b.CRR)
        assert.strictEqual(a.qc1cr, b.qc1cr)
        let yOf = (r) => {
            let q = (r.CRR - 0.1) / 0.2
            return (50 + 250 * q) / (1 + q)
        }
        let h = callSh(shRow({ D50: 0.125 }))
        assert.ok(near(yOf(h), 2 * yOf(a), 1e-9), 'C2=D50/0.25=0.5使qc1/C2加倍')
    })

    it(`FS 隨 qc 單調: qc 增大則 FS 不減, 且 FS<3 時嚴格增大(含越過 qc1/C2=250 後之非液化取3)`, function() {
        let nStrict = 0
        let nNoliq = 0
        for (let D50 of [0.08, 0.3]) {
            for (let Mw of [6, 7.5, 8]) {
                for (let svpUsual of [30, 55.76, 150]) {
                    let prev = null
                    for (let qc = 0.2; qc <= 40; qc += 0.2) {
                        let row = shRow({ qc, D50, Mw, svpUsual })
                        let r = callSh(row)
                        check(typeof r.FS === 'number', 'FS為數值', row, r)
                        if (r.CRR === '-') {
                            nNoliq++
                        }
                        if (prev !== null) {
                            check(r.FS >= prev, 'FS不減', row, { prev, FS: r.FS })
                            if (prev < 3) {
                                check(r.FS > prev, 'FS<3時嚴格增大', row, { prev, FS: r.FS })
                                nStrict++
                            }
                        }
                        prev = r.FS
                    }
                }
            }
        }
        assert.ok(nStrict > 300 && nNoliq > 50, `前提: 嚴格增大之比較數[${nStrict}]與非液化格數[${nNoliq}]不足`)
    })

    it(`應力角色: qc1與CRR只隨svpUsual、不隨svpDesign; t(CSR、qc1cr)只隨svpDesign與sv、不隨svpUsual`, function() {
        let a = callSh(shRow({ svpUsual: 55.76, svpDesign: 55.76 }))
        let b = callSh(shRow({ svpUsual: 55.76, svpDesign: 40, sv: 95 * 40 / 55.76 })) //改svpDesign, sv/svpDesign不變
        let c = callSh(shRow({ svpUsual: 80, svpDesign: 55.76 })) //只改svpUsual
        assert.strictEqual(a.qc1, b.qc1)
        assert.strictEqual(a.CRR, b.CRR)
        assert.strictEqual(a.CSR, c.CSR)
        assert.strictEqual(a.qc1cr, c.qc1cr)
        assert.notStrictEqual(a.qc1, c.qc1)
        assert.notStrictEqual(a.CRR, c.CRR)
        let d = callSh(shRow({ svpUsual: 55.76, svpDesign: 111.52 })) //svpDesign加倍: t減半
        assert.ok(near(d.CSR, a.CSR / 2, 1e-12))
        assert.strictEqual(d.CRR, a.CRR)
    })

    it(`svp有給時複寫svpUsual與svpDesign(二者同值)`, function() {
        let a = callSh(shRow({ svpUsual: 80, svpDesign: 40, svp: 55.76 }))
        let b = callSh(shRow({ svpUsual: 55.76, svpDesign: 55.76 }))
        assert.strictEqual(a.FS, b.FS)
        assert.strictEqual(a.CRR, b.CRR)
        assert.strictEqual(a.CSR, b.CSR)
    })

    it(`depth>20 時先判為非液化(FS=10, stateFS記depth>20): 原式適用深度<25m之警示不可達(depth>20已先判定), 以案釘住`, function() {
        for (let depth of [20.5, 24, 26, 40]) {
            let r = callSh(shRow({ depth }))
            assert.strictEqual(r.FS, 10, `depth[${depth}]`)
            assert.strictEqual(r.CRR, '-')
            assert.strictEqual(r.stateFS, `depth[${depth}]>20`)
            assert.strictEqual(r.err, '')
        }
    })

    it(`D50=0: C2=0 使qc1/C2於qc>0時為Infinity(視為>=250而非液化, FS=3), qc=0時為NaN(式無定義, FS為空且err記FS非數字); 本輪之設計決定, 以案釘住`, function() {
        let a = callSh(shRow({ D50: 0, qc: 5 }))
        assert.strictEqual(a.FS, 3)
        assert.strictEqual(a.CRR, '-')
        assert.strictEqual(a.stateFS, 'qc1/C2[Infinity]>=250')
        let b = callSh(shRow({ D50: 0, qc: 0 }))
        assert.strictEqual(b.FS, '')
        assert.ok(/FS.*非數字/.test(b.err), `err[${b.err}]`)
    })

})
