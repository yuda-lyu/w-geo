// 液化公式之獨立參考解(依文獻重寫, 不 import src 任何檔案; 供 unit-liqLit.test.mjs 以文獻值與逐式比對 vsAndrus、vsNCEER、cptShibata1988)
// 單位: 應力 kPa(Shibata 段內部換為 kgf/cm2, 1 kgf/cm2 = 98.0665 kPa), Vs m/s, PGA 以 g 計, 深度 m, qc MPa, D50 mm
//
// 出處(一手):
//  [Y01] Youd, T.L., et al. (2001) Liquefaction Resistance of Soils: Summary Report from the 1996 NCEER and 1998 NCEER/NSF Workshops
//        on Evaluation of Liquefaction Resistance of Soils. J. Geotech. Geoenviron. Eng. 127(10), 817-833. 式(1)CSR, 式(3)rd(Blake), 式(21)Vs1, 式(22)(23)CRR(Vs1)
//  [N97] Youd, T.L. & Idriss, I.M. (eds.) (1997) Proceedings of the NCEER Workshop on Evaluation of Liquefaction Resistance of Soils, Technical Report NCEER-97-0022.
//        Andrus & Stokoe 1997 之 Vs1c(FC<5%:220, 約20%:210, >35%:200)與 CRR 式; MSF 見 Mw<=7.5 之 (Mw/7.5)^-3.3(Seed & Idriss 1982 之 -2.56 用於 Mw>7.5)
//  [G03] Andrus, R.D., et al. (2003/2004) Guidelines for Evaluating Liquefaction Resistance Using Shear Wave Velocity Measurements and Simplified Procedures,
//        NIST GCR 03-854. 式(2.7)Vs1(Cvs<=1.4), 式(2.8)(2.11a-c)CRR 與 V*s1, §3.1 算例
//  [S88] Shibata, T. & Teparaksa, W. (1988) Evaluation of liquefaction potentials of soils using cone penetration tests. Soils and Foundations 28(2), 49-60.
//        式(1)qc1, 式(2)τ/σ0', 式(6)(qc1)cr, Table 1(現地案例)
//  [S87] 柴田徹, Teparaksa, W. (1987) 京大防災研年報 30 B-2: FS 之定義 Fl = (τ/σ0')l/(τ/σ0'), (τ/σ0')l = 0.1+0.2{(qc1/C2-50)/(250-qc1/C2)}

export const KGF = 98.0665 //kPa per kgf/cm2

//rd: Blake 有理式 [Y01]式(3)
export const rdBlake = (z) => (1 - 0.4113 * z ** 0.5 + 0.04052 * z + 0.001753 * z ** 1.5) / (1 - 0.4177 * z ** 0.5 + 0.05729 * z - 0.006205 * z ** 1.5 + 0.00121 * z ** 2)

//CSR [Y01]式(1): 0.65 (amax/g)(σvo/σ'vo) rd
export const csrOf = (pga, sv, svpDesign, rd) => 0.65 * pga * (sv / svpDesign) * rd

//Cvs 與 Vs1 [Y01]式(21), [G03]式(2.7): Vs1 = Vs·(Pa/σ'v)^0.25, Pa≈100kPa, Cvs<=1.4; σ'v 為 0 時取上限
export const cvsOf = (svpUsual) => (svpUsual > 0 ? Math.min((100 / svpUsual) ** 0.25, 1.4) : 1.4)
export const vs1Of = (Vs, svpUsual) => Vs * cvsOf(svpUsual)

//CRR7.5(Vs1) = a (Vs1/100)^2 + b [1/(V*-Vs1) - 1/V*], 僅 Vs1 < V* 有定義; Vs1 >= V* 文獻判為不液化(回 Infinity) [N97]p.21式(23), [G03]式(2.8)
export const crrVsLit = (Vs1, a, b, Vstar) => (Vs1 < Vstar ? a * (Vs1 / 100) ** 2 + b * (1 / (Vstar - Vs1) - 1 / Vstar) : Infinity)

//V*s1(Andrus & Stokoe 2000) [G03]式(2.11a-c)
export const vstarAndrus = (FC) => (FC <= 5 ? 215 : FC < 35 ? 215 - 0.5 * (FC - 5) : 200)

//Vs1c(NCEER-97-0022, Andrus & Stokoe 1997): 文獻只給 FC<5%、約20%、>35% 之 220、210、200; 中間 FC 之線性內插為本套件之選擇(過(5,220)(20,210)(35,200))
export const vstarNceer = (FC) => (FC <= 5 ? 220 : FC < 35 ? 220 - (FC - 5) * 2 / 3 : 200)

//MSF: (Mw/7.5)^n
export const msfOf = (Mw, n) => (Mw / 7.5) ** n

const finishFS = (CRR, CSR) => {
    let FS = CRR / CSR
    return Math.min(FS, 3)
}

//refVs, kind 為 'andrus' | 'nceer'; 回傳 { Vs1, Vstar, CRR75, MSF, CRR, CSR, FS, noliq }
export const refVs = (kind, { depth, Vs, FC, svpUsual, svpDesign, sv, PGA, Mw }) => {
    let Vs1 = vs1Of(Vs, svpUsual)
    let rd = rdBlake(depth)
    let CSR = svpDesign > 0 ? csrOf(PGA, sv, svpDesign, rd) : 1e20
    let Vstar = kind === 'andrus' ? vstarAndrus(FC) : vstarNceer(FC)
    let a = kind === 'andrus' ? 0.022 : 0.03
    let b = kind === 'andrus' ? 2.8 : 0.9
    let n = kind === 'andrus' ? -2.56 : (Mw <= 7.5 ? -3.3 : -2.56)
    let MSF = msfOf(Mw, n)
    let CRR75 = crrVsLit(Vs1, a, b, Vstar)
    if (!Number.isFinite(CRR75)) {
        return { Vs1, Vstar, CRR75: null, MSF, CRR: null, CSR: svpDesign > 0 ? null : 1e20, FS: svpDesign > 0 ? 3 : 0, noliq: true }
    }
    let CRR = CRR75 * MSF
    return { Vs1, Vstar, CRR75, MSF, CRR, CSR, FS: finishFS(CRR, CSR), noliq: false }
}


//vsHBF: 公式來源未確認(非文獻解); 此處之式抄自本輪前之實作, 只用於釘住「數值不變」(裁示4), 不代表其正確
export const refHbf = ({ depth, Vs, FC, svpDesign, sv, PGA, Mw }) => {
    let CSR = svpDesign > 0 ? csrOf(PGA, sv, svpDesign, rdBlake(depth)) : 1e20
    let Vs1 = Vs / Math.sqrt(svpDesign)
    let Kv = FC <= 10 ? 1 : 0.00029 * FC ** 2 - 0.00355 * FC + 1.00651
    let v = Math.min(Kv * (Vs1 - 100), 134.5)
    let CRR75 = Vs1 <= 100 ? 0.09 : 0.09 + 0.00022 * v / (1 - v / 135)
    let CRR = CRR75 * (Mw / 7.5) ** -3.3
    return { Vs1, CRR75, CRR, CSR, FS: Math.min(CRR / CSR, 3) }
}


//---- Shibata & Teparaksa ----
export const shQc1 = (qcKgf, s0pKgf) => 1.7 / (s0pKgf + 0.7) * qcKgf //[S88]式(1)
export const shT = (Mw, PGA, s0, s0p, z) => 0.1 * (Mw - 1) * PGA * (s0 / s0p) * (1 - 0.015 * z) //[S88]式(2), 無 MSF
export const shC2 = (D50) => (D50 >= 0.25 ? 1 : D50 / 0.25)
export const shQc1crOverC2 = (t) => 50 + 200 * (t - 0.1) / (t + 0.1) //[S88]式(6)
export const shTauL = (y) => (y < 250 ? 0.1 + 0.2 * (y - 50) / (250 - y) : Infinity) //[S87], y = qc1/C2

//refShibata, 輸入 qc(MPa)、應力(kPa)、D50(mm); 回傳 { qc1, t, C2, qc1C2, CRR, CSR, qc1cr(kgf/cm2), FS, noliq }
//kgf: 1 kgf/cm2 之 kPa 數; 定義值 98.0665(預設), 本套件以 g=9.81 換算(98.1, 見 src/cnst.mjs), 與本套件逐位比對時傳 98.1
export const refShibata = ({ depth, qc, svpUsual, svpDesign, sv, PGA, Mw, D50 }, kgf = KGF) => {
    let qcK = qc * 1000 / kgf
    let s0pK = svpUsual / kgf
    let qc1 = shQc1(qcK, s0pK)
    let C2 = shC2(D50)
    let y = qc1 / C2
    let t = shT(Mw, PGA, sv / kgf, svpDesign / kgf, depth)
    //qc1cr 只隨 t 與 C2([S88]式(6)), 與 qc1 無關, 故非液化(qc1/C2>=250)時亦有值; t<=0.06 為 null(輸出 '-'); svpDesign<=0 時 t 取極限(套件以 t=1e20 計)故為 250*C2
    let qc1cr = svpDesign > 0 ? (t > 0.06 ? C2 * shQc1crOverC2(t) : null) : 250 * C2 //kgf/cm2
    if (y >= 250) {
        return { qc1, t, C2, qc1C2: y, CRR: null, CSR: svpDesign > 0 ? null : t, qc1cr, FS: svpDesign > 0 ? 3 : 0, noliq: true }
    }
    let CRR = shTauL(y)
    return { qc1, t, C2, qc1C2: y, CRR, CSR: t, qc1cr, FS: Math.min(CRR / t, 3), noliq: false }
}


//[S88] Table 1(p.52、p.54, 現地案例; 只取有 αmax 者, 欄位依表抄錄, 數值為表上列印值):
//[地震, Mw, 場址, z(m), σ0(kgf/cm2), σ0'(kgf/cm2), qc(kgf/cm2), qc1(表), qc1/C2(表), αmax(g), τ/σ0'(表), D50(mm), 現地(1=液化, 0=未液化)]
export const shibataTable1 = [
    ['Niigata', 7.5, 'Kawagishi WT1.1', 2.8, 0.53, 0.36, 32.0, 51.2, 51.2, 0.16, 0.15, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT1.1', 4.6, 0.87, 0.52, 16.0, 22.2, 22.2, 0.16, 0.16, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT1.1', 5.2, 0.99, 0.58, 72.0, 95.8, 95.8, 0.16, 0.17, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT1.1', 8.0, 1.52, 0.83, 56.0, 62.2, 62.2, 0.16, 0.17, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT2.0', 4.8, 0.91, 0.63, 54.5, 69.6, 69.6, 0.16, 0.14, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT2.0', 6.7, 1.27, 0.80, 84.8, 96.1, 96.1, 0.16, 0.15, 0.33, 1],
    ['Niigata', 7.5, 'Kawagishi WT2.0', 11.1, 2.11, 1.20, 97.0, 86.8, 86.8, 0.16, 0.15, 0.33, 1],
    ['Niigata', 7.5, 'South Bank', 4.5, 0.86, 0.46, 80.0, 117.7, 117.7, 0.16, 0.19, 0.30, 0],
    ['Niigata', 7.5, 'South Bank', 5.0, 0.95, 0.50, 145.5, 206.1, 206.1, 0.16, 0.18, 0.30, 0],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.0', 3.1, 0.58, 0.48, 100.0, 144.7, 144.7, 0.23, 0.18, 0.32, 0],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.0', 3.8, 0.73, 0.54, 160.0, 218.6, 218.6, 0.23, 0.20, 0.32, 0],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.0', 5.0, 0.96, 0.65, 153.8, 193.2, 193.2, 0.23, 0.21, 0.32, 0],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.1', 2.8, 0.54, 0.46, 17.9, 26.1, 26.1, 0.23, 0.17, 0.32, 1],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.1', 3.4, 0.64, 0.52, 41.0, 57.4, 57.4, 0.23, 0.19, 0.32, 1],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.1', 5.1, 0.96, 0.67, 79.5, 99.0, 99.0, 0.23, 0.21, 0.32, 1],
    ['Nihonkai-chubu', 7.7, 'Noshiro WT2.1', 6.0, 1.14, 0.75, 89.7, 105.0, 105.0, 0.23, 0.22, 0.32, 1],
    ['Tangshan', 7.8, 'T-10', 3.0, 0.57, 0.42, 17.0, 25.8, 117.3, 0.40, 0.35, 0.06, 1],
    ['Tangshan', 7.8, 'T-10', 6.0, 1.14, 0.69, 94.0, 115.0, 115.0, 0.40, 0.41, 0.25, 1],
    ['Tangshan', 7.8, 'T-10', 7.8, 1.48, 0.85, 57.0, 62.5, 62.5, 0.40, 0.42, 0.25, 1],
    ['Tangshan', 7.8, 'T-10', 8.5, 1.62, 0.92, 76.0, 79.8, 79.8, 0.40, 0.42, 0.30, 1],
    ['Tangshan', 7.8, 'T-12', 2.0, 0.38, 0.34, 25.0, 40.9, 73.0, 0.40, 0.29, 0.14, 1],
    ['Tangshan', 7.8, 'T-14', 3.0, 0.57, 0.40, 90.0, 139.1, 139.1, 0.40, 0.37, 0.32, 1],
    ['Tangshan', 7.8, 'L-1', 6.9, 1.14, 0.58, 84.7, 112.5, 453.6, 0.20, 0.24, 0.062, 0],
    ['Tangshan', 7.8, 'L-2', 5.9, 1.21, 0.55, 24.8, 33.7, 135.9, 0.20, 0.25, 0.062, 1],
    ['Tangshan', 7.8, 'L-4', 11.1, 2.11, 1.08, 76.4, 73.0, 272.4, 0.20, 0.22, 0.067, 0],
    ['Vrancea', 7.2, 'Dimbovitza', 4.2, 0.80, 0.48, 52.2, 75.5, 94.4, 0.22, 0.21, 0.20, 1],
    ['Imperial Valley', 6.6, 'Heber A1', 1.8, 0.29, 0.29, 256.0, 439.6, 999.1, 0.80, 0.44, 0.11, 0],
    ['Imperial Valley', 6.6, 'Heber A2', 4.0, 0.64, 0.42, 24.8, 37.6, 85.4, 0.80, 0.64, 0.11, 1],
    ['Imperial Valley', 6.6, 'Heber A3', 3.0, 0.48, 0.36, 88.0, 141.1, 440.9, 0.80, 0.57, 0.08, 0],
]
